"use strict";

const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const { getTemplate, isTemplate } = require("./workflow.registry");
const { validateWorkflowDefinition } = require("./workflow.validator");
const { workflowQueue } = require("./queue/workflow.queue");
const { workflowWorker } = require("./worker/workflow.worker");

function sanitizeUserId(userId) {
  if (!userId) {
    const err = new Error("Authentication required: userId is missing.");
    err.statusCode = 401;
    err.code = "UNAUTHORIZED";
    throw err;
  }
  return String(userId);
}

function resolveEventMetadata(workflow, options = {}) {
  const reqId = options?.requestId || workflow?.metadata?.requestId || workflow?.input?.requestId || null;
  return reqId ? { requestId: reqId } : {};
}

class WorkflowService {
  /**
   * Create and persist a new autonomous workflow.
   */
  async createWorkflow(userId, data = {}) {
    const uid = sanitizeUserId(userId);
    const {
      type = "job_search_and_match",
      title,
      steps = [],
      input = {},
      idempotencyKey,
      scheduleAt,
      tags = [],
      metadata = {},
      requestId = null,
    } = data;

    const resolvedRequestId = requestId || metadata?.requestId || input?.requestId || null;
    const eventMetadata = resolvedRequestId ? { requestId: resolvedRequestId } : {};

    // 1. Idempotency Check
    if (idempotencyKey) {
      if (mongoose.connection.readyState === 1 || Workflow.findOne !== mongoose.Model.findOne || process.env.NODE_ENV === "test") {
        const existing = await Workflow.findOne({
          userId: uid,
          idempotencyKey,
          status: { $in: ["pending", "queued", "running", "awaiting_approval"] },
        });
        if (existing) {
          return existing;
        }
      }
    }

    // 2. Validate Workflow Definition & Steps
    const template = getTemplate(type);
    const resolvedTitle = title || (template ? template.title : `Autonomous Workflow: ${type}`);
    const validation = validateWorkflowDefinition({
      type,
      title: resolvedTitle,
      steps,
      input,
    });

    const resolvedSchedule = scheduleAt || data.scheduledAt;
    const isScheduled = resolvedSchedule && new Date(resolvedSchedule) > new Date();
    const workflowId = `wf_${randomUUID()}`;

    const workflowData = {
      workflowId,
      userId: uid,
      title: resolvedTitle,
      type,
      status: isScheduled ? "pending" : (workflowQueue.isAvailable() ? "queued" : "pending"),
      input,
      output: {},
      steps: validation.sanitizedSteps,
      currentStepIndex: 0,
      progress: 0,
      requiresApproval: validation.workflowRequiresApproval,
      approvalDetails: null,
      idempotencyKey: idempotencyKey || null,
      scheduledAt: isScheduled ? new Date(resolvedSchedule) : null,
      enabled: data.enabled !== false,
      tags: Array.isArray(tags) ? tags : [],
      metadata: {
        ...metadata,
        ...(resolvedRequestId ? { requestId: resolvedRequestId } : {}),
        scheduledAt: isScheduled ? new Date(resolvedSchedule) : null,
      },
    };

    const workflow = (mongoose.connection.readyState !== 1)
      ? new Workflow(workflowData)
      : await Workflow.create(workflowData);

    // 4. Record Workflow Created Event
    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.created",
      payload: {
        title: workflow.title,
        type: workflow.type,
        stepCount: workflow.steps.length,
        requiresApproval: workflow.requiresApproval,
      },
      metadata: eventMetadata,
    });

    // 5. Enqueue if queue available
    if (isScheduled && workflowQueue.isAvailable()) {
      const delayMs = Math.max(0, new Date(scheduleAt).getTime() - Date.now());
      await workflowQueue.enqueue(workflow.workflowId, { delayMs });
      workflow.status = "queued";
      await workflow.save();

      await WorkflowEvent.record({
        workflowId: workflow.workflowId,
        userId: workflow.userId,
        type: "workflow.queued",
        payload: { delayMs, scheduledFor: scheduleAt },
        metadata: eventMetadata,
      });
    } else if (!isScheduled && workflowQueue.isAvailable()) {
      await workflowQueue.enqueue(workflow.workflowId);
      workflow.status = "queued";
      await workflow.save();

      await WorkflowEvent.record({
        workflowId: workflow.workflowId,
        userId: workflow.userId,
        type: "workflow.queued",
        metadata: eventMetadata,
      });
    }

    return workflow;
  }

  /**
   * Retrieve workflow with tenant isolation.
   */
  async getWorkflow(userId, workflowId) {
    const uid = sanitizeUserId(userId);
    const workflow = await Workflow.findOne({ workflowId, userId: uid });
    if (!workflow) {
      const err = new Error(`Workflow '${workflowId}' was not found.`);
      err.statusCode = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    return workflow;
  }

  /**
   * List workflows with filtering and pagination.
   */
  async listWorkflows(userId, query = {}) {
    const uid = sanitizeUserId(userId);
    const filter = { userId: uid };

    if (query.status) {
      filter.status = query.status;
    }
    if (query.type) {
      filter.type = query.type;
    }
    if (query.tag) {
      filter.tags = query.tag;
    }

    const limit = Math.min(Math.max(1, Number(query.limit) || 20), 100);
    const skip = Math.max(0, Number(query.skip) || 0);

    const [workflows, total] = await Promise.all([
      Workflow.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Workflow.countDocuments(filter),
    ]);

    return {
      workflows,
      total,
      limit,
      skip,
      hasMore: skip + workflows.length < total,
    };
  }

  /**
   * Approve a workflow step awaiting approval.
   */
  async approveWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (workflow.status !== "awaiting_approval") {
      const err = new Error(`Workflow '${workflowId}' is not awaiting approval (current status: '${workflow.status}').`);
      err.statusCode = 400;
      err.code = "INVALID_STATE";
      throw err;
    }

    const currentStep = workflow.steps[workflow.currentStepIndex];

    workflow.status = "queued";
    if (currentStep) {
      currentStep.status = "pending";
    }
    workflow.approvalDetails = {
      ...(workflow.approvalDetails || {}),
      status: "approved",
      approvedBy: uid,
      respondedAt: new Date(),
    };
    workflow.heartbeatAt = new Date();
    await workflow.save();

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.approved",
      stepId: currentStep ? currentStep.stepId : null,
      payload: { comment: options.comment || "Approved by user." },
      metadata: resolveEventMetadata(workflow, options),
    });

    if (workflowQueue.isAvailable()) {
      await workflowQueue.enqueue(workflow.workflowId);
    }

    return workflow;
  }

  /**
   * Reject a workflow step awaiting approval.
   */
  async rejectWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (workflow.status !== "awaiting_approval") {
      const err = new Error(`Workflow '${workflowId}' is not awaiting approval (current status: '${workflow.status}').`);
      err.statusCode = 400;
      err.code = "INVALID_STATE";
      throw err;
    }

    const reason = options.reason || "Rejected by user.";
    workflow.status = "cancelled";
    workflow.cancelledAt = new Date();
    workflow.approvalDetails = {
      ...(workflow.approvalDetails || {}),
      status: "rejected",
      rejectionReason: reason,
      respondedAt: new Date(),
    };
    await workflow.save();

    const eventMetadata = resolveEventMetadata(workflow, options);

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.rejected",
      payload: { reason },
      metadata: eventMetadata,
    });

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.cancelled",
      payload: { reason: `Workflow rejected: ${reason}` },
      metadata: eventMetadata,
    });

    return workflow;
  }

  /**
   * Pause an in-flight or queued workflow.
   */
  async pauseWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (["completed", "failed", "cancelled"].includes(workflow.status)) {
      const err = new Error(`Cannot pause workflow in terminal state '${workflow.status}'.`);
      err.statusCode = 400;
      err.code = "INVALID_STATE";
      throw err;
    }

    if (workflow.status === "paused") {
      return workflow;
    }

    workflow.status = "paused";
    workflow.pausedAt = new Date();
    await workflow.save();

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.paused",
      metadata: resolveEventMetadata(workflow, options),
    });

    return workflow;
  }

  /**
   * Resume a paused workflow.
   */
  async resumeWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (workflow.status !== "paused") {
      const err = new Error(`Cannot resume workflow with status '${workflow.status}'. Only paused workflows can be resumed.`);
      err.statusCode = 400;
      err.code = "INVALID_STATE";
      throw err;
    }

    workflow.status = "queued";
    workflow.pausedAt = null;
    workflow.heartbeatAt = new Date();
    await workflow.save();

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.resumed",
      metadata: resolveEventMetadata(workflow, options),
    });

    if (workflowQueue.isAvailable()) {
      await workflowQueue.enqueue(workflow.workflowId);
    }

    return workflow;
  }

  /**
   * Cancel a workflow.
   */
  async cancelWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (["completed", "failed", "cancelled"].includes(workflow.status)) {
      return workflow;
    }

    workflow.status = "cancelled";
    workflow.cancelledAt = new Date();
    await workflow.save();

    await workflowQueue.cancel(workflow.workflowId);

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.cancelled",
      payload: { reason: options.reason || "Cancelled by user." },
      metadata: resolveEventMetadata(workflow, options),
    });

    return workflow;
  }

  /**
   * Retry a failed workflow from its failed step.
   */
  async retryWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (workflow.status !== "failed") {
      const err = new Error(`Only failed workflows can be retried (current status: '${workflow.status}').`);
      err.statusCode = 400;
      err.code = "INVALID_STATE";
      throw err;
    }

    // Reset current failed step
    const currentStep = workflow.steps[workflow.currentStepIndex];
    if (currentStep) {
      currentStep.status = "pending";
      currentStep.retryCount = 0;
      currentStep.error = null;
    }

    workflow.status = "queued";
    workflow.error = null;
    workflow.heartbeatAt = new Date();
    await workflow.save();

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.step.retrying",
      stepId: currentStep ? currentStep.stepId : null,
      payload: { reason: "User initiated workflow retry." },
      metadata: resolveEventMetadata(workflow, options),
    });

    if (workflowQueue.isAvailable()) {
      await workflowQueue.enqueue(workflow.workflowId);
    }

    return workflow;
  }

  /**
   * Retrieve event stream for a workflow.
   */
  async getWorkflowEvents(userId, workflowId) {
    const uid = sanitizeUserId(userId);
    // Verify tenant ownership of the workflow first
    await this.getWorkflow(uid, workflowId);

    return await WorkflowEvent.find({ workflowId, userId: uid }).sort({ createdAt: 1 });
  }

  /**
   * Update / edit an existing workflow.
   */
  async updateWorkflow(userId, workflowId, updateData = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    // If workflow is terminal, restrict editable fields to title, tags, metadata
    const isTerminal = ["completed", "failed", "cancelled"].includes(workflow.status);

    if (updateData.title && typeof updateData.title === "string") {
      workflow.title = updateData.title.trim();
    }
    if (Array.isArray(updateData.tags)) {
      workflow.tags = updateData.tags;
    }
    if (updateData.metadata && typeof updateData.metadata === "object") {
      workflow.metadata = { ...(workflow.metadata || {}), ...updateData.metadata };
    }

    if (!isTerminal) {
      if (updateData.input && typeof updateData.input === "object") {
        workflow.input = { ...(workflow.input || {}), ...updateData.input };
      }
      if (updateData.scheduleAt || updateData.scheduledAt) {
        const newSched = new Date(updateData.scheduleAt || updateData.scheduledAt);
        if (!isNaN(newSched.getTime())) {
          workflow.scheduledAt = newSched;
          workflow.metadata = { ...(workflow.metadata || {}), scheduledAt: newSched };
          if (newSched > new Date()) {
            workflow.status = "pending";
          }
        }
      }
      if (typeof updateData.enabled === "boolean") {
        workflow.enabled = updateData.enabled;
        if (!workflow.enabled && ["running", "queued", "pending"].includes(workflow.status)) {
          workflow.status = "paused";
          workflow.pausedAt = new Date();
          if (workflowQueue.isAvailable()) {
            await workflowQueue.cancel(workflow.workflowId);
          }
        } else if (workflow.enabled && workflow.status === "paused") {
          workflow.status = "queued";
          workflow.pausedAt = null;
          workflow.heartbeatAt = new Date();
          if (workflowQueue.isAvailable()) {
            await workflowQueue.enqueue(workflow.workflowId);
          }
        }
      }
    }

    await workflow.save();
    return workflow;
  }

  /**
   * Delete a workflow and associated audit events.
   */
  async deleteWorkflow(userId, workflowId) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    if (workflowQueue.isAvailable()) {
      try {
        await workflowQueue.cancel(workflow.workflowId);
      } catch (_) {}
    }

    await WorkflowEvent.deleteMany({ workflowId: workflow.workflowId, userId: uid });
    await Workflow.deleteOne({ workflowId: workflow.workflowId, userId: uid });

    return {
      success: true,
      workflowId: workflow.workflowId,
      message: `Workflow '${workflowId}' deleted successfully.`,
    };
  }

  /**
   * Enable a disabled/paused workflow.
   */
  async enableWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    workflow.enabled = true;
    if (workflow.status === "paused") {
      workflow.status = "queued";
      workflow.pausedAt = null;
      workflow.heartbeatAt = new Date();
      await workflow.save();

      await WorkflowEvent.record({
        workflowId: workflow.workflowId,
        userId: workflow.userId,
        type: "workflow.resumed",
        payload: { action: "enabled" },
        metadata: resolveEventMetadata(workflow, options),
      });

      if (workflowQueue.isAvailable()) {
        await workflowQueue.enqueue(workflow.workflowId);
      }
    } else {
      await workflow.save();
    }

    return workflow;
  }

  /**
   * Disable an active or queued workflow.
   */
  async disableWorkflow(userId, workflowId, options = {}) {
    const uid = sanitizeUserId(userId);
    const workflow = await this.getWorkflow(uid, workflowId);

    workflow.enabled = false;
    if (["running", "queued", "pending"].includes(workflow.status)) {
      workflow.status = "paused";
      workflow.pausedAt = new Date();
      await workflow.save();

      if (workflowQueue.isAvailable()) {
        await workflowQueue.cancel(workflow.workflowId);
      }

      await WorkflowEvent.record({
        workflowId: workflow.workflowId,
        userId: workflow.userId,
        type: "workflow.paused",
        payload: { action: "disabled" },
        metadata: resolveEventMetadata(workflow, options),
      });
    } else {
      await workflow.save();
    }

    return workflow;
  }

  /**
   * Scan and trigger due scheduled workflows.
   */
  async processDueScheduledWorkflows({ limit = 20 } = {}) {
    if (mongoose.connection.readyState !== 1 && Workflow.find === mongoose.Model.find && process.env.NODE_ENV !== "test") {
      return { processed: 0 };
    }

    const now = new Date();
    const dueWorkflows = await Workflow.find({
      status: "pending",
      enabled: { $ne: false },
      $or: [
        { scheduledAt: { $ne: null, $lte: now } },
        { "metadata.scheduledAt": { $ne: null, $lte: now } },
      ],
    }).limit(limit);

    let processedCount = 0;

    for (const wf of dueWorkflows) {
      wf.status = "queued";
      wf.heartbeatAt = now;
      await wf.save();

      await WorkflowEvent.record({
        workflowId: wf.workflowId,
        userId: wf.userId,
        type: "workflow.queued",
        payload: { scheduledTrigger: true, triggeredAt: now },
      });

      if (workflowQueue.isAvailable()) {
        try {
          await workflowQueue.enqueue(wf.workflowId);
        } catch (_) {}
      }

      processedCount++;
    }

    return { processed: processedCount };
  }
}

const workflowService = new WorkflowService();

module.exports = {
  workflowService,
  WorkflowService,
};
