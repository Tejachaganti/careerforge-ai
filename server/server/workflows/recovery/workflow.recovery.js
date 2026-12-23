"use strict";

const Workflow = require("../../models/Workflow");
const WorkflowEvent = require("../../models/WorkflowEvent");
const { workflowQueue } = require("../queue/workflow.queue");

class WorkflowRecoveryService {
  constructor() {
    this.intervalHandle = null;
  }

  /**
   * Scans for running workflows that have lost heartbeat beyond staleThresholdMs.
   */
  async recoverStaleWorkflows(options = {}) {
    const { staleThresholdMs = 5 * 60 * 1000 } = options;
    const cutoff = new Date(Date.now() - staleThresholdMs);

    const staleWorkflows = await Workflow.find({
      status: "running",
      $or: [
        { heartbeatAt: { $lt: cutoff } },
        { heartbeatAt: null, updatedAt: { $lt: cutoff } },
      ],
    });

    const recovered = [];

    for (const wf of staleWorkflows) {
      const currentStep = wf.steps[wf.currentStepIndex];
      const reqId = wf.metadata?.requestId || wf.input?.requestId || null;
      const eventMetadata = reqId ? { requestId: reqId } : {};

      // If current step retry count is within limits and it is safe to retry
      if (currentStep && currentStep.retryCount < currentStep.maxRetries) {
        currentStep.retryCount++;
        currentStep.status = "pending";
        wf.status = "queued";
        wf.heartbeatAt = new Date();
        await wf.save();

        await WorkflowEvent.record({
          workflowId: wf.workflowId,
          userId: wf.userId,
          type: "workflow.recovered",
          stepId: currentStep.stepId,
          payload: {
            reason: "heartbeat_timeout",
            stepName: currentStep.name,
            retryCount: currentStep.retryCount,
          },
          metadata: eventMetadata,
        });

        // Re-enqueue if queue is active
        if (workflowQueue.isAvailable()) {
          try {
            await workflowQueue.enqueue(wf.workflowId);
          } catch (_) {}
        }

        recovered.push({ workflowId: wf.workflowId, action: "requeued" });
      } else {
        // Exceeded retries or no step -> mark failed
        wf.status = "failed";
        wf.error = {
          message: "Worker heartbeat timed out. Workflow stalled and retries exhausted.",
          stepId: currentStep ? currentStep.stepId : null,
          failedAt: new Date(),
        };
        wf.heartbeatAt = new Date();
        await wf.save();

        await WorkflowEvent.record({
          workflowId: wf.workflowId,
          userId: wf.userId,
          type: "workflow.failed",
          payload: {
            reason: "heartbeat_timeout_exhausted",
            error: wf.error.message,
          },
          metadata: eventMetadata,
        });

        recovered.push({ workflowId: wf.workflowId, action: "failed" });
      }
    }

    return {
      recoveredCount: recovered.length,
      recovered,
    };
  }

  startRecoveryCron(options = {}) {
    if (this.intervalHandle) return;
    const { intervalMs = 60 * 1000, staleThresholdMs = 5 * 60 * 1000 } = options;

    this.intervalHandle = setInterval(async () => {
      try {
        await this.recoverStaleWorkflows({ staleThresholdMs });
      } catch (err) {
        console.warn("[WorkflowRecoveryService] Error during recovery check:", err.message);
      }
    }, intervalMs);

    if (this.intervalHandle.unref) {
      this.intervalHandle.unref();
    }
  }

  stopRecoveryCron() {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }
}

const workflowRecoveryService = new WorkflowRecoveryService();

module.exports = {
  workflowRecoveryService,
  WorkflowRecoveryService,
};

