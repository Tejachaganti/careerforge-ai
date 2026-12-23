"use strict";

const { Worker } = require("bullmq");
const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const Workflow = require("../../models/Workflow");
const WorkflowEvent = require("../../models/WorkflowEvent");
const { toolRegistry } = require("../../agent/agent.tools");
const { agentRegistry } = require("../../agent/agent.registry");
const {
  createCareerContextSnapshot,
  createArtifactStore,
  compactArtifactForPersistence,
  resolveStepHandoff,
} = require("../../agent/agent.handoff");
const {
  createAgentSettingsSnapshot,
  countUserApplicationsToday,
  evaluateToolPolicy,
  stripClientPolicyOverrides,
  validateToolOutput,
  buildStepProvenance,
  sanitizeLogMeta,
  sanitizeLogMessage,
} = require("../../agent/agent.policy");
const { careerContextService } = require("../../services/career/careerContext.service");
const { agentSettingsService } = require("../../services/career/agentSettings.service");
const logger = require("../../ai/utils/logger");
const { authorizeWorkflowStep } = require("../workflow.validator");
const { QUEUE_NAME, workflowQueue, resolveBullmqPrefix } = require("../queue/workflow.queue");

class WorkflowWorker {
  constructor({ registry = toolRegistry, agents = agentRegistry, careerContext = null, agentSettings = null, applicationRepo = null } = {}) {
    this.worker = null;
    this.tools = registry;
    this.agents = agents;
    this.careerContext = careerContext;
    this.agentSettings = agentSettings;
    this.applicationRepo = applicationRepo;
    this.workerId = `worker_${process.pid}_${randomUUID().slice(0, 8)}`;
    this.isRunning = false;
    this.activeWorkflowRuns = new Set();
  }

  /**
   * Fail workflow and step cleanly on terminal authorization rejection without invoking tools.
   */
  async rejectUnauthorizedStep(workflow, step, auth, eventMetadata = {}) {
    const safeMessage = String(auth.message || "Unauthorized agent/tool assignment.").slice(0, 300);
    const code = auth.code || "UNAUTHORIZED_TOOL_ASSIGNMENT";
    const now = new Date();

    step.status = "failed";
    step.error = {
      message: safeMessage,
      code,
      at: now,
    };

    workflow.status = "failed";
    workflow.error = {
      message: safeMessage,
      code,
      stepId: step.stepId,
      failedAt: now,
    };
    workflow.heartbeatAt = now;
    await workflow.save();

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.step.failed",
      stepId: step.stepId,
      payload: {
        name: step.name,
        tool: auth.tool || step.tool || null,
        agent: auth.agent || step.agent || null,
        code,
        error: safeMessage,
      },
      metadata: eventMetadata,
    });

    await WorkflowEvent.record({
      workflowId: workflow.workflowId,
      userId: workflow.userId,
      type: "workflow.failed",
      stepId: step.stepId,
      payload: {
        stepId: step.stepId,
        tool: auth.tool || step.tool || null,
        agent: auth.agent || step.agent || null,
        code,
        error: safeMessage,
      },
      metadata: eventMetadata,
    });

    return {
      status: "failed",
      stepId: step.stepId,
      code,
      error: safeMessage,
    };
  }

  /**
   * Core step execution loop for a workflow.
   * Can be called by BullMQ worker or directly in test / offline environments.
   */
  async processWorkflow(workflowId) {
    if (this.activeWorkflowRuns.has(workflowId)) {
      return {
        status: "running",
        message: `Workflow '${workflowId}' is already executing on this worker.`,
      };
    }

    const workflow = await Workflow.findOne({ workflowId });
    if (!workflow) {
      throw new Error(`Workflow '${workflowId}' not found.`);
    }

    // Guard terminal, paused, or disabled states
    if (["completed", "failed", "cancelled", "paused"].includes(workflow.status) || workflow.enabled === false) {
      return { status: workflow.status, message: `Workflow is already in ${workflow.status} state.` };
    }

    // Guard awaiting_approval state
    if (workflow.status === "awaiting_approval") {
      return { status: "awaiting_approval", message: "Workflow is awaiting user approval." };
    }

    // Guard duplicate concurrent run: if another worker is actively executing with a fresh heartbeat
    if (workflow.status === "running" && workflow.workerId && workflow.workerId !== this.workerId) {
      const activeCutoffMs = 3 * 60 * 1000;
      const lastBeatMs = workflow.heartbeatAt ? new Date(workflow.heartbeatAt).getTime() : 0;
      if (Date.now() - lastBeatMs < activeCutoffMs) {
        return {
          status: "running",
          message: `Workflow is already being processed by worker '${workflow.workerId}'.`,
        };
      }
    }

    this.activeWorkflowRuns.add(workflowId);
    const uid = String(workflow.userId);
    const requestId = workflow.metadata?.requestId || workflow.input?.requestId || null;
    const eventMetadata = requestId ? { requestId } : {};

    const contextSnapshot = createCareerContextSnapshot({
      userId: uid,
      loadContext: (targetUid) =>
        this.careerContext
          ? this.careerContext.getContext(targetUid)
          : careerContextService.getContext(targetUid),
    });
    const settingsSnapshot = createAgentSettingsSnapshot({
      userId: uid,
      loadSettings: (targetUid) =>
        this.agentSettings
          ? this.agentSettings.getSettings(targetUid)
          : agentSettingsService.getSettings(targetUid),
    });
    const getDailyAppCount = () =>
      countUserApplicationsToday({
        userId: uid,
        ...(this.applicationRepo ? { repository: this.applicationRepo } : {}),
      });
    const artifactStore = createArtifactStore({
      userId: uid,
      initialSteps: workflow.steps,
      initialOutputs: workflow.output,
    });

    logger.info(
      "Workflow plan started",
      sanitizeLogMeta({
        requestId,
        workflowId: workflow.workflowId,
        type: workflow.type,
        stepCount: workflow.steps.length,
        currentStepIndex: workflow.currentStepIndex,
      })
    );

    try {
      // Transition to running if pending or queued (or reclaiming from another worker)
      if (["pending", "queued"].includes(workflow.status) || workflow.status === "running") {
        workflow.status = "running";
        workflow.startedAt = workflow.startedAt || new Date();
        workflow.workerId = this.workerId;
        workflow.heartbeatAt = new Date();
        await workflow.save();

        await WorkflowEvent.record({
          workflowId: workflow.workflowId,
          userId: workflow.userId,
          type: "workflow.started",
          payload: { title: workflow.title, type: workflow.type, stepCount: workflow.steps.length },
          metadata: eventMetadata,
        });
      }

      const totalSteps = workflow.steps.length;

      for (let i = workflow.currentStepIndex; i < totalSteps; i++) {
        // Refresh workflow state to detect concurrent cancellation or pause
        const freshWf = await Workflow.findOne({ workflowId });
        if (!freshWf || ["cancelled", "paused"].includes(freshWf.status) || freshWf.enabled === false) {
          return { status: freshWf ? freshWf.status : "cancelled" };
        }

        const step = workflow.steps[i];

        // Step-level idempotency check: already completed steps are skipped
        if (step.status === "completed") {
          const stepKey = step.stepId || `step_${i + 1}_${step.tool}`;
          const hydratedData =
            step.result !== undefined && step.result !== null
              ? step.result
              : workflow.output?.[step.stepId] ?? workflow.output?.[step.tool];
          if (!artifactStore.getByStepId(stepKey) && hydratedData !== undefined && hydratedData !== null) {
            artifactStore.recordSuccess({
              stepId: stepKey,
              stepIndex: i,
              tool: step.tool,
              data: hydratedData,
              ownerUserId: hydratedData?.userId || uid,
            });
          }
          if (hydratedData !== undefined && hydratedData !== null) {
            if (!workflow.output || typeof workflow.output !== "object") {
              workflow.output = {};
            }
            if (workflow.output[step.tool] === undefined || workflow.output[stepKey] === undefined) {
              workflow.output[step.tool] = hydratedData;
              workflow.output[stepKey] = hydratedData;
              if (typeof workflow.markModified === "function") {
                workflow.markModified("output");
              }
            }
          }
          workflow.currentStepIndex = i + 1;
          continue;
        }

        // 0. Runtime allowlist authorization gate (covers persisted/historical/recovered steps)
        const preAuth = authorizeWorkflowStep(step, { agents: this.agents, tools: this.tools });
        if (!preAuth.authorized) {
          logger.warn(
            "Workflow step rejected by allowlist",
            sanitizeLogMeta({ requestId, workflowId: workflow.workflowId, stepId: step.stepId, tool: step.tool, code: preAuth.code })
          );
          return await this.rejectUnauthorizedStep(workflow, step, preAuth, eventMetadata);
        }

        // 1. Check AgentSettings Policy & Approval Gate (cannot be overridden by client params)
        const isApproved =
          workflow.approvalDetails &&
          workflow.approvalDetails.stepId === step.stepId &&
          workflow.approvalDetails.status === "approved";

        const runSettings = await settingsSnapshot.get(uid);
        const dailyAppCount = step.tool === "application_prepare" ? await getDailyAppCount() : 0;
        const prePolicy = evaluateToolPolicy({
          toolId: step.tool,
          toolDef: this.tools.get(step.tool),
          step,
          settings: runSettings,
          isApproved,
          dailyApplicationCount: dailyAppCount,
          mode: "worker",
        });

        if (!prePolicy.allowed && prePolicy.action === "block") {
          logger.warn(
            "Workflow step blocked by AgentSettings policy",
            sanitizeLogMeta({ requestId, workflowId: workflow.workflowId, stepId: step.stepId, tool: step.tool, code: prePolicy.code })
          );
          return await this.rejectUnauthorizedStep(
            workflow,
            step,
            { code: prePolicy.code, message: prePolicy.message, tool: step.tool, agent: preAuth.agent },
            eventMetadata
          );
        }

        if ((step.requiresApproval || step.sideEffect === "approval_required" || prePolicy.action === "awaiting_approval") && !isApproved) {
          step.status = "awaiting_approval";
          workflow.status = "awaiting_approval";
          workflow.currentStepIndex = i;
          workflow.heartbeatAt = new Date();
          workflow.approvalDetails = {
            stepId: step.stepId,
            action: step.tool,
            prompt: `Approval required before executing step: ${step.name}`,
            data: {
              stepId: step.stepId,
              tool: step.tool,
              params: stripClientPolicyOverrides(step.params),
            },
            requestedAt: new Date(),
            status: "pending",
          };
          await workflow.save();

          logger.info(
            "Workflow paused awaiting user approval",
            sanitizeLogMeta({ requestId, workflowId: workflow.workflowId, stepId: step.stepId, tool: step.tool })
          );

          await WorkflowEvent.record({
            workflowId: workflow.workflowId,
            userId: workflow.userId,
            type: "workflow.approval.required",
            stepId: step.stepId,
            payload: {
              stepId: step.stepId,
              name: step.name,
              tool: step.tool,
              action: step.tool,
            },
            metadata: eventMetadata,
          });

          // Dispatch in-app notification for human approval
          try {
            const { notificationService } = require("../../services/notification/notification.service");
            await notificationService.createNotification(String(workflow.userId), {
              type: "reminder",
              category: "applications",
              priority: "high",
              title: `Approval Required: ${workflow.title}`,
              message: `Step "${step.name}" requires your authorization before proceeding.`,
              workflowId: workflow.workflowId,
              metadata: {
                workflowId: workflow.workflowId,
                stepId: step.stepId,
                action: step.tool,
              },
              idempotencyKey: `wf_approval_${workflow.workflowId}_${step.stepId}`,
            });
          } catch (_) {}

          return {
            status: "awaiting_approval",
            stepId: step.stepId,
            message: `Execution halted. Workflow is awaiting user approval for step '${step.name}'.`,
          };
        }

        // 2. Execute Step via canonical ToolRegistry.executeTool (enforces timeout & ownership)
        let executedSuccessfully = false;

        while (!executedSuccessfully && (step.retryCount || 0) <= (step.maxRetries ?? 0)) {
          const preAttemptWf = await Workflow.findOne({ workflowId });
          if (!preAttemptWf || ["cancelled", "paused"].includes(preAttemptWf.status) || preAttemptWf.enabled === false) {
            return { status: preAttemptWf ? preAttemptWf.status : "cancelled" };
          }
          if (step.status === "completed") {
            workflow.currentStepIndex = i + 1;
            executedSuccessfully = true;
            break;
          }

          step.status = "running";
          step.startedAt = step.startedAt || new Date();
          workflow.status = "running";
          workflow.heartbeatAt = new Date();
          await workflow.save();

          await WorkflowEvent.record({
            workflowId: workflow.workflowId,
            userId: workflow.userId,
            type: "workflow.step.started",
            stepId: step.stepId,
            payload: { name: step.name, tool: step.tool, retryCount: step.retryCount },
            metadata: eventMetadata,
          });

          try {
            // Enforce allowlist authorization immediately prior to every attempt (including retries/recovery)
            const attemptAuth = authorizeWorkflowStep(step, { agents: this.agents, tools: this.tools });
            if (!attemptAuth.authorized) {
              return await this.rejectUnauthorizedStep(workflow, step, attemptAuth, eventMetadata);
            }

            // Resolve structured handoff arguments and validate dependencies prior to execution
            const baseStepArgs = {
              ...stripClientPolicyOverrides(workflow.input || {}),
              ...stripClientPolicyOverrides(step.params || {}),
              ...(requestId ? { requestId } : {}),
            };
            const handoff = await resolveStepHandoff({
              step,
              stepIndex: i,
              planSteps: workflow.steps,
              artifactStore,
              baseArgs: baseStepArgs,
              contextSnapshot,
              userId: uid,
            });
            if (!handoff.ok) {
              return await this.rejectUnauthorizedStep(
                workflow,
                step,
                { code: handoff.code, message: handoff.error, tool: step.tool, agent: attemptAuth.agent },
                eventMetadata
              );
            }

            // Re-check AgentSettings policy with resolved handoff & trusted server daily counts
            const attemptSettings = await settingsSnapshot.get(uid);
            const attemptDailyCount = step.tool === "application_prepare" ? await getDailyAppCount() : 0;
            const attemptPolicy = evaluateToolPolicy({
              toolId: step.tool,
              toolDef: this.tools.get(step.tool),
              step,
              settings: attemptSettings,
              isApproved,
              handoffMeta: handoff.meta,
              dailyApplicationCount: attemptDailyCount,
              mode: "worker",
            });
            if (!attemptPolicy.allowed) {
              return await this.rejectUnauthorizedStep(
                workflow,
                step,
                { code: attemptPolicy.code, message: attemptPolicy.message, tool: step.tool, agent: attemptAuth.agent },
                eventMetadata
              );
            }

            const mergedPriorOutputs = {
              ...(workflow.output || {}),
              ...handoff.priorOutputs,
            };

            const attemptStartedAt = Date.now();
            logger.info(
              "Workflow step executing",
              sanitizeLogMeta({
                requestId,
                workflowId: workflow.workflowId,
                stepId: step.stepId,
                tool: step.tool,
                agent: attemptAuth.agent,
                retryCount: step.retryCount,
              })
            );

            const stepResult = await this.tools.executeTool(step.tool, {
              userId: uid,
              args: {
                ...handoff.args,
                priorOutputs: mergedPriorOutputs,
              },
              context: {
                workflowId: workflow.workflowId,
                stepId: step.stepId,
                priorOutputs: mergedPriorOutputs,
                artifacts: artifactStore.snapshot(),
                handoff: handoff.meta,
                getCareerContext: contextSnapshot.get,
                getAgentSettings: settingsSnapshot.get,
                getDailyApplicationCount: getDailyAppCount,
                authenticatedUserId: uid,
                ...(requestId ? { requestId } : {}),
              },
            });

            // Re-check concurrent cancel/pause before persisting completion
            const postAttemptWf = await Workflow.findOne({ workflowId });
            if (!postAttemptWf || ["cancelled", "paused"].includes(postAttemptWf.status) || postAttemptWf.enabled === false) {
              return { status: postAttemptWf ? postAttemptWf.status : "cancelled" };
            }

            // Validate output before recording step success
            const validation = validateToolOutput(step.tool, stepResult);
            if (!validation.valid) {
              logger.warn(
                `Workflow step output validation failed: ${sanitizeLogMessage(validation.reason)}`,
                sanitizeLogMeta({ requestId, workflowId: workflow.workflowId, stepId: step.stepId, tool: step.tool, code: validation.code })
              );
              return await this.rejectUnauthorizedStep(
                workflow,
                step,
                { code: validation.code, message: validation.reason, tool: step.tool, agent: attemptAuth.agent },
                eventMetadata
              );
            }

            const provenance = buildStepProvenance({
              toolId: step.tool,
              agentId: attemptAuth.agent,
              stepResult,
              handoffMeta: handoff.meta,
              validation,
            });

            // Keep full run-scoped artifact in memory for downstream steps, persist compact output + provenance in DB
            artifactStore.recordSuccess({
              stepId: step.stepId || `step_${i + 1}_${step.tool}`,
              stepIndex: i,
              tool: step.tool,
              data: stepResult,
              ownerUserId: uid,
              provenance,
            });
            const persistedResult = compactArtifactForPersistence(step.tool, stepResult, provenance);

            // Success handling
            step.status = "completed";
            step.completedAt = new Date();
            step.result = persistedResult;
            step.provenance = provenance;
            step.error = null;

            if (!workflow.output || typeof workflow.output !== "object") {
              workflow.output = {};
            }
            workflow.output[step.tool] = persistedResult;
            workflow.output[step.stepId] = persistedResult;
            if (typeof workflow.markModified === "function") {
              workflow.markModified("output");
            }

            workflow.currentStepIndex = i + 1;
            workflow.progress = Math.round(((i + 1) / totalSteps) * 100);
            workflow.heartbeatAt = new Date();
            await workflow.save();

            await WorkflowEvent.record({
              workflowId: workflow.workflowId,
              userId: workflow.userId,
              type: "workflow.step.completed",
              stepId: step.stepId,
              payload: {
                name: step.name,
                tool: step.tool,
                progress: workflow.progress,
                provenance,
              },
              metadata: eventMetadata,
            });

            logger.info(
              "Workflow step completed",
              sanitizeLogMeta({
                requestId,
                workflowId: workflow.workflowId,
                stepId: step.stepId,
                tool: step.tool,
                outputStatus: validation.status,
                isFallback: provenance.isFallback,
                durationMs: Date.now() - attemptStartedAt,
              })
            );

            executedSuccessfully = true;
          } catch (err) {
            const postErrorWf = await Workflow.findOne({ workflowId });
            if (!postErrorWf || ["cancelled", "paused"].includes(postErrorWf.status) || postErrorWf.enabled === false) {
              return { status: postErrorWf ? postErrorWf.status : "cancelled" };
            }

            logger.warn(
              `Workflow step ${step.stepId} (${step.tool}) error: ${sanitizeLogMessage(err.message)}`,
              sanitizeLogMeta({ requestId, workflowId: workflow.workflowId, stepId: step.stepId, tool: step.tool, code: err.code || "EXECUTION_ERROR" })
            );

            const errorDetails = {
              message: err.message || "Step execution error",
              stack: err.stack,
              code: err.code || "EXECUTION_ERROR",
              at: new Date(),
            };
            step.error = errorDetails;

            if ((step.retryCount || 0) < (step.maxRetries ?? 0)) {
              step.retryCount = (step.retryCount || 0) + 1;
              const backoffMs = (step.backoffMs || 1000) * Math.pow(2, step.retryCount - 1);

              await WorkflowEvent.record({
                workflowId: workflow.workflowId,
                userId: workflow.userId,
                type: "workflow.step.retrying",
                stepId: step.stepId,
                payload: {
                  name: step.name,
                  tool: step.tool,
                  retryCount: step.retryCount,
                  maxRetries: step.maxRetries,
                  backoffMs,
                  code: err.code || "EXECUTION_ERROR",
                  error: err.message,
                },
                metadata: eventMetadata,
              });

              // Backoff delay before retry
              await new Promise((resolve) => setTimeout(resolve, Math.min(backoffMs, 5000)));
            } else {
              // Retries exhausted -> Step and Workflow fail
              step.status = "failed";
              workflow.status = "failed";
              workflow.error = {
                message: err.message,
                code: err.code || "EXECUTION_ERROR",
                stepId: step.stepId,
                stack: err.stack,
                failedAt: new Date(),
              };
              workflow.heartbeatAt = new Date();
              await workflow.save();

              await WorkflowEvent.record({
                workflowId: workflow.workflowId,
                userId: workflow.userId,
                type: "workflow.step.failed",
                stepId: step.stepId,
                payload: {
                  name: step.name,
                  tool: step.tool,
                  code: err.code || "EXECUTION_ERROR",
                  error: err.message,
                },
                metadata: eventMetadata,
              });

              await WorkflowEvent.record({
                workflowId: workflow.workflowId,
                userId: workflow.userId,
                type: "workflow.failed",
                payload: {
                  stepId: step.stepId,
                  code: err.code || "EXECUTION_ERROR",
                  error: err.message,
                },
                metadata: eventMetadata,
              });

              // Dispatch in-app notification on workflow failure
              try {
                const { notificationService } = require("../../services/notification/notification.service");
                await notificationService.createNotification(String(workflow.userId), {
                  type: "reminder",
                  category: "tasks",
                  priority: "high",
                  title: `Workflow Failed: ${workflow.title}`,
                  message: `Workflow "${workflow.title}" failed on step "${step.name}": ${err.message}`,
                  workflowId: workflow.workflowId,
                  metadata: {
                    workflowId: workflow.workflowId,
                    stepId: step.stepId,
                    status: "failed",
                    error: err.message,
                  },
                  idempotencyKey: `wf_failed_${workflow.workflowId}_${step.stepId}`,
                });
              } catch (_) {}

              return {
                status: "failed",
                stepId: step.stepId,
                code: err.code || "EXECUTION_ERROR",
                error: err.message,
              };
            }
          }
        }
      }

      // All steps completed
      workflow.status = "completed";
      workflow.progress = 100;
      workflow.completedAt = new Date();
      workflow.heartbeatAt = new Date();
      if (workflow.output && typeof workflow.markModified === "function") {
        workflow.markModified("output");
      }
      await workflow.save();

      await WorkflowEvent.record({
        workflowId: workflow.workflowId,
        userId: workflow.userId,
        type: "workflow.completed",
        payload: { title: workflow.title, totalSteps },
        metadata: eventMetadata,
      });

      // Dispatch in-app notification on workflow completion
      try {
        const { notificationService } = require("../../services/notification/notification.service");
        await notificationService.createNotification(String(workflow.userId), {
          type: "workflow_digest",
          category: "tasks",
          priority: "normal",
          title: `Workflow Completed: ${workflow.title}`,
          message: `Your autonomous workflow has completed successfully (${totalSteps} steps).`,
          workflowId: workflow.workflowId,
          metadata: {
            workflowId: workflow.workflowId,
            status: "completed",
            stepCount: totalSteps,
          },
          idempotencyKey: `wf_completed_${workflow.workflowId}`,
        });
      } catch (_) {}

      return {
        status: "completed",
        workflowId: workflow.workflowId,
        progress: 100,
      };
    } finally {
      this.activeWorkflowRuns.delete(workflowId);
    }
  }

  /**
   * Start BullMQ worker process if Redis is available.
   */
  start() {
    if (this.isRunning) return;

    const prefix = resolveBullmqPrefix();

    if (!workflowQueue.isAvailable()) {
      if (process.env.NODE_ENV !== "test") {
        console.warn("[WorkflowWorker] REDIS_URL not available. BullMQ worker listener skipped; worker will service direct jobs.");
      }
      return;
    }

    try {
      this.worker = new Worker(
        QUEUE_NAME,
        async (job) => {
          const { workflowId, metadata } = job.data;
          if (metadata && metadata.type === "scheduled_notification") {
            const notificationId = metadata.notificationId || workflowId;
            const { notificationService } = require("../../services/notification/notification.service");
            return await notificationService.executeNotification(notificationId);
          }
          return await this.processWorkflow(workflowId);
        },
        {
          connection: workflowQueue.connection,
          prefix,
          concurrency: Number(process.env.WORKFLOW_CONCURRENCY) || 3,
        }
      );

      this.worker.on("completed", (job) => {
        if (process.env.AI_DIAGNOSTICS === "true") {
          console.log(`[WorkflowWorker] Job ${job.id} completed for workflow: ${job.data.workflowId}`);
        }
      });

      this.worker.on("failed", (job, err) => {
        console.error(`[WorkflowWorker] Job ${job?.id} failed:`, err.message);
      });

      this.isRunning = true;
    } catch (err) {
      console.warn("[WorkflowWorker] Failed to start BullMQ worker listener:", err.message);
    }
  }

  async stop() {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    this.isRunning = false;
  }
}

const workflowWorker = new WorkflowWorker();

module.exports = {
  workflowWorker,
  WorkflowWorker,
};

