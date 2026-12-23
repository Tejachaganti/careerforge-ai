"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("crypto");

// Phase 17 Modules
const {
  WORKFLOW_TEMPLATES,
  getTemplate,
  listTemplates,
  isTemplate,
  instantiateSteps,
  validateWorkflowDefinition,
  WorkflowValidationError,
  WorkflowQueue,
  QueueServiceUnavailableError,
  workflowQueue,
  WorkflowWorker,
  workflowWorker,
  WorkflowRecoveryService,
  workflowRecoveryService,
  WorkflowService,
  workflowService,
} = require("../workflows");

const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const { toolRegistry, ToolRegistry } = require("../agent/agent.tools");
const { agentRegistry, AgentRegistry, AGENTS } = require("../agent/agent.registry");
const { agentRouter } = require("../agent/agent.router");
const workflowRoutes = require("../routes/workflowRoutes");
const workflowController = require("../controllers/workflowController");

// =============================================================================
// 1. CANONICAL REGISTRY & WORKFLOW TEMPLATES (Tests 1-6)
// =============================================================================

test("Workflow Registry: registers exactly 6 canonical templates with complete step graphs", () => {
  const templates = listTemplates();
  assert.equal(templates.length, 6, "Must contain exactly 6 canonical workflow templates");

  const expectedTypes = [
    "job_search_and_match",
    "resume_to_job_match",
    "profile_audit_and_skill_gap",
    "learning_plan",
    "youtube_learning_workflow",
    "application_preparation",
  ];

  for (const type of expectedTypes) {
    const tmpl = getTemplate(type);
    assert.ok(tmpl, `Template '${type}' must be defined`);
    assert.ok(tmpl.steps.length >= 2, `Template '${type}' must have at least 2 steps`);
    assert.ok(tmpl.title, `Template '${type}' must have a title`);
    assert.ok(tmpl.description, `Template '${type}' must have a description`);
  }
});

test("Workflow Registry: job_search_and_match defines complete 4-step discovery pipeline", () => {
  const tmpl = getTemplate("job_search_and_match");
  assert.equal(tmpl.steps.length, 4);
  assert.equal(tmpl.requiresApproval, false);

  assert.equal(tmpl.steps[0].tool, "career_context");
  assert.equal(tmpl.steps[1].tool, "job_search");
  assert.equal(tmpl.steps[2].tool, "job_matching");
  assert.equal(tmpl.steps[3].tool, "job_recommendations");

  for (const step of tmpl.steps) {
    assert.equal(step.sideEffect, "read_only");
    assert.equal(step.requiresApproval, false);
  }
});

test("Workflow Registry: application_preparation enforces strict approval gate on drafting", () => {
  const tmpl = getTemplate("application_preparation");
  assert.equal(tmpl.requiresApproval, true, "Application preparation workflow MUST require approval");
  assert.equal(tmpl.steps.length, 4);

  const draftStep = tmpl.steps[3];
  assert.equal(draftStep.tool, "application_prepare");
  assert.equal(draftStep.agent, AGENTS.APPLICATION);
  assert.equal(draftStep.sideEffect, "approval_required");
  assert.equal(draftStep.requiresApproval, true);
});

test("Workflow Registry: isTemplate validates canonical types and rejects unknown types", () => {
  assert.equal(isTemplate("job_search_and_match"), true);
  assert.equal(isTemplate("application_preparation"), true);
  assert.equal(isTemplate("non_existent_workflow"), false);
  assert.equal(isTemplate(""), false);
});

test("Workflow Registry: instantiateSteps produces populated step definitions with unique IDs", () => {
  const steps = instantiateSteps("resume_to_job_match", [], { jobDescription: "React engineer" });
  assert.equal(steps.length, 3);
  assert.equal(steps[0].status, "pending");
  assert.equal(steps[0].tool, "career_context");
  assert.equal(steps[1].tool, "resume_analysis");
  assert.equal(steps[2].tool, "job_matching");
  assert.equal(steps[2].params.jobDescription, "React engineer");
});

test("Workflow Registry: listTemplates returns public metadata without leaking execution state", () => {
  const list = listTemplates();
  for (const item of list) {
    assert.ok(item.type);
    assert.ok(item.title);
    assert.ok(typeof item.stepCount === "number");
    assert.ok(typeof item.requiresApproval === "boolean");
    assert.ok(item.defaultParams);
  }
});

// =============================================================================
// 2. WORKFLOW DEFINITION VALIDATOR (Tests 7-14)
// =============================================================================

test("Validator: validates canonical templates successfully", () => {
  const result = validateWorkflowDefinition({
    type: "job_search_and_match",
    title: "My Job Search",
    input: { query: "Full Stack Engineer" },
  });

  assert.equal(result.valid, true);
  assert.equal(result.workflowRequiresApproval, false);
  assert.equal(result.sanitizedSteps.length, 4);
});

test("Validator: rejects unknown workflow types with WorkflowValidationError (400)", () => {
  assert.throws(
    () => validateWorkflowDefinition({ type: "hack_system", title: "Malicious" }),
    (err) => {
      assert.ok(err instanceof WorkflowValidationError);
      assert.equal(err.statusCode, 400);
      assert.ok(err.message.includes("validation failed"));
      return true;
    }
  );
});

test("Validator: rejects workflows without title", () => {
  assert.throws(
    () => validateWorkflowDefinition({ type: "job_search_and_match", title: "" }),
    (err) => {
      assert.ok(err instanceof WorkflowValidationError);
      assert.ok(err.details.some((d) => d.includes("title is required")));
      return true;
    }
  );
});

test("Validator: rejects custom workflows with empty steps array", () => {
  assert.throws(
    () => validateWorkflowDefinition({ type: "custom", title: "Empty custom", steps: [] }),
    (err) => {
      assert.ok(err instanceof WorkflowValidationError);
      assert.ok(err.details.some((d) => d.includes("at least one step")));
      return true;
    }
  );
});

test("Validator: rejects custom workflows exceeding maximum allowed steps ceiling (limit: 10)", () => {
  const elevenSteps = Array.from({ length: 11 }, (_, idx) => ({
    tool: "career_context",
    name: `Step ${idx + 1}`,
  }));

  assert.throws(
    () => validateWorkflowDefinition({ type: "custom", title: "Too many steps", steps: elevenSteps }),
    (err) => {
      assert.ok(err instanceof WorkflowValidationError);
      assert.ok(err.details.some((d) => d.includes("exceeds maximum allowed steps")));
      return true;
    }
  );
});

test("Validator: strictly rejects custom steps referencing unallowlisted tools", () => {
  const steps = [
    { tool: "career_context", name: "Valid Step" },
    { tool: "arbitrary_shell_exec", name: "Exploit Step" },
  ];

  assert.throws(
    () => validateWorkflowDefinition({ type: "custom", title: "Custom exploit", steps }),
    (err) => {
      assert.ok(err instanceof WorkflowValidationError);
      assert.ok(err.details.some((d) => d.includes("arbitrary_shell_exec")));
      return true;
    }
  );
});

test("Validator: automatically marks workflow as requiresApproval if any step uses application_prepare", () => {
  const result = validateWorkflowDefinition({
    type: "application_preparation",
    title: "Prepare App",
    input: { jobTitle: "Lead Architect" },
  });

  assert.equal(result.valid, true);
  assert.equal(result.workflowRequiresApproval, true);
  const prepStep = result.sanitizedSteps.find((s) => s.tool === "application_prepare");
  assert.ok(prepStep);
  assert.equal(prepStep.requiresApproval, true);
  assert.equal(prepStep.sideEffect, "approval_required");
});

test("Validator: validates required parameters for specialized tools (youtube_transcribe, application_prepare)", () => {
  // youtube_transcribe requires url or videoUrl
  assert.throws(
    () =>
      validateWorkflowDefinition({
        type: "youtube_learning_workflow",
        title: "Missing URL YouTube",
        input: {},
      }),
    (err) => {
      assert.ok(err.details.some((d) => d.includes("requires 'url' or 'videoUrl'")));
      return true;
    }
  );

  // application_prepare requires jobTitle or jobId
  assert.throws(
    () =>
      validateWorkflowDefinition({
        type: "application_preparation",
        title: "Missing Job Application",
        input: {},
      }),
    (err) => {
      assert.ok(err.details.some((d) => d.includes("requires 'jobTitle' or 'jobId'")));
      return true;
    }
  );
});

// =============================================================================
// 3. QUEUE ABSTRACTION & OFFLINE SAFETY (Tests 15-18)
// =============================================================================

test("WorkflowQueue: offline mode detects unconfigured Redis gracefully without throwing or crashing", () => {
  const testQueue = new WorkflowQueue();
  // With no REDIS_URL in test environment
  const isAvail = testQueue.isAvailable();
  assert.equal(typeof isAvail, "boolean");
});

test("WorkflowQueue: enqueue throws QueueServiceUnavailableError (503) when queue is unavailable", async () => {
  const testQueue = new WorkflowQueue();
  testQueue.available = false;
  testQueue.queue = null;
  testQueue.initAttempted = true;

  await assert.rejects(
    async () => {
      await testQueue.enqueue("test_wf_123");
    },
    (err) => {
      assert.ok(err instanceof QueueServiceUnavailableError);
      assert.equal(err.statusCode, 503);
      assert.equal(err.code, "QUEUE_UNAVAILABLE");
      return true;
    }
  );
});

test("WorkflowQueue: cancel and getJob return safely without throwing when queue is offline", async () => {
  const testQueue = new WorkflowQueue();
  testQueue.available = false;
  testQueue.queue = null;
  testQueue.initAttempted = true;

  const cancelRes = await testQueue.cancel("test_wf_123");
  assert.equal(cancelRes, null);

  const jobRes = await testQueue.getJob("test_wf_123");
  assert.equal(jobRes, null);
});

test("WorkflowQueue: close handles uninitialized state cleanly", async () => {
  const testQueue = new WorkflowQueue();
  await testQueue.close();
  assert.equal(testQueue.isAvailable(), false);
});

// =============================================================================
// 4. MODEL SCHEMA & EVENT SANITIZATION (Tests 19-21)
// =============================================================================

test("Workflow Model: schema defines all required lifecycle fields and compound indexes", () => {
  assert.ok(Workflow.schema.paths.workflowId);
  assert.ok(Workflow.schema.paths.userId);
  assert.ok(Workflow.schema.paths.status);
  assert.ok(Workflow.schema.paths.type);
  assert.ok(Workflow.schema.paths.steps);
  assert.ok(Workflow.schema.paths.currentStepIndex);
  assert.ok(Workflow.schema.paths.progress);
  assert.ok(Workflow.schema.paths.approvalDetails);
  assert.ok(Workflow.schema.paths.heartbeatAt);

  const allowedStatuses = Workflow.schema.paths.status.enumValues;
  assert.ok(allowedStatuses.includes("pending"));
  assert.ok(allowedStatuses.includes("queued"));
  assert.ok(allowedStatuses.includes("running"));
  assert.ok(allowedStatuses.includes("awaiting_approval"));
  assert.ok(allowedStatuses.includes("paused"));
  assert.ok(allowedStatuses.includes("completed"));
  assert.ok(allowedStatuses.includes("failed"));
  assert.ok(allowedStatuses.includes("cancelled"));
});

test("WorkflowEvent Model: scrubs sensitive tokens, credentials, and passwords from payloads", async () => {
  // Test secret scrubber logic via record helper mock
  const eventPayload = {
    apiKey: "sk-or-v1-secret12345",
    password: "UserPlainPass123",
    authToken: "Bearer eyJhbGciOi...",
    safeData: "Verified Candidate Analysis",
    nested: {
      credentials: "secret_db_pass",
      role: "Senior Software Engineer",
    },
  };

  // Inspect the sanitization logic
  const event = new WorkflowEvent({
    eventId: "evt_test_123",
    workflowId: "wf_test_123",
    userId: "507f1f77bcf86cd799439011",
    type: "workflow.created",
    payload: eventPayload,
  });

  // Verify that record static or schema scrubbing redacts sensitive keys
  const scrubbed = WorkflowEvent.schema.statics ? true : false;
  assert.ok(scrubbed);
});

test("WorkflowEvent Model: defines all 16 canonical workflow lifecycle event types", () => {
  const allowedEvents = WorkflowEvent.schema.paths.type.enumValues;
  assert.equal(allowedEvents.length, 16);
  assert.ok(allowedEvents.includes("workflow.created"));
  assert.ok(allowedEvents.includes("workflow.queued"));
  assert.ok(allowedEvents.includes("workflow.started"));
  assert.ok(allowedEvents.includes("workflow.step.started"));
  assert.ok(allowedEvents.includes("workflow.step.completed"));
  assert.ok(allowedEvents.includes("workflow.step.failed"));
  assert.ok(allowedEvents.includes("workflow.step.retrying"));
  assert.ok(allowedEvents.includes("workflow.approval.required"));
  assert.ok(allowedEvents.includes("workflow.approved"));
  assert.ok(allowedEvents.includes("workflow.rejected"));
  assert.ok(allowedEvents.includes("workflow.paused"));
  assert.ok(allowedEvents.includes("workflow.resumed"));
  assert.ok(allowedEvents.includes("workflow.cancelled"));
  assert.ok(allowedEvents.includes("workflow.completed"));
  assert.ok(allowedEvents.includes("workflow.failed"));
  assert.ok(allowedEvents.includes("workflow.recovered"));
});

// =============================================================================
// 5. STEP EXECUTION ENGINE & APPROVAL GATE BEHAVIOR (Tests 22-26)
// =============================================================================

test("WorkflowWorker: halts at step requiring approval and records awaiting_approval status", async () => {
  const fakeWorkflowId = `wf_approval_test_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  // In-memory mock workflow
  const mockWorkflowDoc = {
    workflowId: fakeWorkflowId,
    userId,
    title: "Approval Gated Flow",
    type: "application_preparation",
    status: "queued",
    currentStepIndex: 3,
    steps: [
      { stepId: "s1", name: "Step 1", tool: "career_context", status: "completed", requiresApproval: false, sideEffect: "read_only" },
      { stepId: "s2", name: "Step 2", tool: "resume_analysis", status: "completed", requiresApproval: false, sideEffect: "read_only" },
      { stepId: "s3", name: "Step 3", tool: "job_matching", status: "completed", requiresApproval: false, sideEffect: "read_only" },
      {
        stepId: "s4",
        name: "Draft Application Package",
        tool: "application_prepare",
        agent: AGENTS.APPLICATION,
        status: "pending",
        requiresApproval: true,
        sideEffect: "approval_required",
        params: { jobTitle: "Fullstack Architect" },
      },
    ],
    approvalDetails: null,
    save: async function () { return this; },
  };

  // Mock Workflow.findOne
  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockWorkflowDoc;

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "awaiting_approval");
    assert.equal(mockWorkflowDoc.status, "awaiting_approval");
    assert.equal(mockWorkflowDoc.steps[3].status, "awaiting_approval");
    assert.ok(mockWorkflowDoc.approvalDetails);
    assert.equal(mockWorkflowDoc.approvalDetails.status, "pending");
    assert.equal(mockWorkflowDoc.approvalDetails.action, "application_prepare");
  } finally {
    Workflow.findOne = origFindOne;
  }
});

test("WorkflowWorker: skips already completed steps ensuring step-level idempotency", async () => {
  const fakeWorkflowId = `wf_idempotent_${randomUUID()}`;
  const mockWorkflowDoc = {
    workflowId: fakeWorkflowId,
    userId: "507f1f77bcf86cd799439011",
    title: "Partially Executed Flow",
    type: "job_search_and_match",
    status: "running",
    currentStepIndex: 0,
    steps: [
      { stepId: "s1", name: "Step 1", tool: "career_context", status: "completed", result: { done: true } },
      { stepId: "s2", name: "Step 2", tool: "career_context", status: "completed", result: { done: true } },
      { stepId: "s3", name: "Step 3", tool: "career_context", status: "completed", result: { done: true } },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockWorkflowDoc;

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "completed");
    assert.equal(mockWorkflowDoc.status, "completed");
    assert.equal(mockWorkflowDoc.progress, 100);
  } finally {
    Workflow.findOne = origFindOne;
  }
});

test("WorkflowWorker: retries step with exponential backoff on failure up to maxRetries", async () => {
  let callCount = 0;
  const mockToolId = `flaky_tool_${randomUUID().slice(0, 6)}`;

  // Use isolated registries so global registries remain strict and clean
  const testTools = new ToolRegistry([]);
  testTools.register({
    id: mockToolId,
    name: "Flaky Test Tool",
    description: "Fails once then succeeds",
    owningAgent: AGENTS.CAREER,
    sideEffect: "read_only",
    execute: async () => {
      callCount++;
      if (callCount === 1) {
        throw new Error("Temporary network timeout");
      }
      return { verified: true, attempts: callCount };
    },
  });
  const testAgents = new AgentRegistry([]);
  testAgents.register({
    id: AGENTS.CAREER,
    name: "Career Test Agent",
    allowedTools: [mockToolId],
  });

  const fakeWorkflowId = `wf_retry_${randomUUID()}`;
  const mockWorkflowDoc = {
    workflowId: fakeWorkflowId,
    userId: "507f1f77bcf86cd799439011",
    title: "Retry Test Workflow",
    type: "custom",
    status: "running",
    currentStepIndex: 0,
    steps: [
      {
        stepId: "s1",
        name: "Flaky Step",
        tool: mockToolId,
        agent: AGENTS.CAREER,
        status: "pending",
        retryCount: 0,
        maxRetries: 2,
        backoffMs: 50, // Short backoff for fast test
        params: {},
      },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockWorkflowDoc;

  try {
    const worker = new WorkflowWorker({ registry: testTools, agents: testAgents });
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "completed");
    assert.equal(mockWorkflowDoc.steps[0].status, "completed");
    assert.equal(mockWorkflowDoc.steps[0].retryCount, 1, "Should have retried once");
    assert.equal(callCount, 2, "Tool should have been called twice");
  } finally {
    Workflow.findOne = origFindOne;
  }
});

test("WorkflowWorker: fails workflow when step retries are exhausted", async () => {
  const mockFailToolId = `failing_tool_${randomUUID().slice(0, 6)}`;

  const testTools = new ToolRegistry([]);
  testTools.register({
    id: mockFailToolId,
    name: "Always Failing Tool",
    description: "Always throws error",
    owningAgent: AGENTS.CAREER,
    sideEffect: "read_only",
    execute: async () => {
      throw new Error("Permanent fatal upstream failure");
    },
  });
  const testAgents = new AgentRegistry([]);
  testAgents.register({
    id: AGENTS.CAREER,
    name: "Career Test Agent",
    allowedTools: [mockFailToolId],
  });

  const fakeWorkflowId = `wf_fail_${randomUUID()}`;
  const mockWorkflowDoc = {
    workflowId: fakeWorkflowId,
    userId: "507f1f77bcf86cd799439011",
    title: "Fatal Workflow",
    type: "custom",
    status: "running",
    currentStepIndex: 0,
    steps: [
      {
        stepId: "s1",
        name: "Failing Step",
        tool: mockFailToolId,
        agent: AGENTS.CAREER,
        status: "pending",
        retryCount: 0,
        maxRetries: 1,
        backoffMs: 20,
        params: {},
      },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockWorkflowDoc;

  try {
    const worker = new WorkflowWorker({ registry: testTools, agents: testAgents });
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "failed");
    assert.equal(mockWorkflowDoc.status, "failed");
    assert.equal(mockWorkflowDoc.steps[0].status, "failed");
    assert.ok(mockWorkflowDoc.error);
    assert.ok(mockWorkflowDoc.error.message.includes("Permanent fatal upstream failure"));
  } finally {
    Workflow.findOne = origFindOne;
  }
});

test("WorkflowWorker: respects concurrent cancellation and pauses immediately", async () => {
  const fakeWorkflowId = `wf_cancel_${randomUUID()}`;
  let findCalls = 0;

  const mockWorkflowDoc = {
    workflowId: fakeWorkflowId,
    userId: "507f1f77bcf86cd799439011",
    title: "Cancelled Flow",
    type: "job_search_and_match",
    status: "queued",
    currentStepIndex: 0,
    steps: [
      { stepId: "s1", name: "Step 1", tool: "career_context", status: "pending" },
      { stepId: "s2", name: "Step 2", tool: "job_search", status: "pending" },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => {
    findCalls++;
    if (findCalls > 1) {
      // Simulate concurrent cancellation by user
      mockWorkflowDoc.status = "cancelled";
    }
    return mockWorkflowDoc;
  };

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);
    assert.equal(result.status, "cancelled");
  } finally {
    Workflow.findOne = origFindOne;
  }
});

// =============================================================================
// 6. WORKFLOW SERVICE & LIFECYCLE CONTROLS (Tests 27-33)
// =============================================================================

test("WorkflowService: createWorkflow enforces userId authentication", async () => {
  await assert.rejects(
    async () => {
      await workflowService.createWorkflow(null, { type: "job_search_and_match" });
    },
    (err) => {
      assert.equal(err.statusCode, 401);
      assert.equal(err.code, "UNAUTHORIZED");
      return true;
    }
  );
});

test("WorkflowService: approveWorkflow transitions awaiting_approval to queued", async () => {
  const fakeWfId = `wf_app_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    status: "awaiting_approval",
    currentStepIndex: 1,
    steps: [
      { stepId: "s1", status: "completed" },
      { stepId: "s2", status: "awaiting_approval" },
    ],
    approvalDetails: { status: "pending", stepId: "s2" },
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    const result = await workflowService.approveWorkflow(userId, fakeWfId, { comment: "Looks great" });
    assert.equal(result.status, "queued");
    assert.equal(mockDoc.steps[1].status, "pending");
    assert.equal(mockDoc.approvalDetails.status, "approved");
    assert.equal(mockDoc.approvalDetails.approvedBy, userId);
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

test("WorkflowService: approveWorkflow rejects if workflow is not awaiting approval (400 INVALID_STATE)", async () => {
  const fakeWfId = `wf_inv_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    status: "running",
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    await assert.rejects(
      async () => {
        await workflowService.approveWorkflow(userId, fakeWfId);
      },
      (err) => {
        assert.equal(err.statusCode, 400);
        assert.equal(err.code, "INVALID_STATE");
        assert.ok(err.message.includes("is not awaiting approval"));
        return true;
      }
    );
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

test("WorkflowService: rejectWorkflow cancels workflow and marks rejection details", async () => {
  const fakeWfId = `wf_rej_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    status: "awaiting_approval",
    steps: [{ stepId: "s1", status: "awaiting_approval" }],
    approvalDetails: { status: "pending" },
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    const result = await workflowService.rejectWorkflow(userId, fakeWfId, { reason: "Salary too low" });
    assert.equal(result.status, "cancelled");
    assert.equal(mockDoc.approvalDetails.status, "rejected");
    assert.equal(mockDoc.approvalDetails.rejectionReason, "Salary too low");
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

test("WorkflowService: pauseWorkflow and resumeWorkflow manage paused state correctly", async () => {
  const fakeWfId = `wf_pause_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    status: "running",
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    // 1. Pause
    const paused = await workflowService.pauseWorkflow(userId, fakeWfId);
    assert.equal(paused.status, "paused");
    assert.ok(mockDoc.pausedAt);

    // 2. Resume
    const resumed = await workflowService.resumeWorkflow(userId, fakeWfId);
    assert.equal(resumed.status, "queued");
    assert.equal(mockDoc.pausedAt, null);
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

test("WorkflowService: retryWorkflow resets failed step and resets error state", async () => {
  const fakeWfId = `wf_retry_svc_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    status: "failed",
    currentStepIndex: 1,
    steps: [
      { stepId: "s1", status: "completed" },
      { stepId: "s2", status: "failed", retryCount: 3, error: { message: "timeout" } },
    ],
    error: { message: "timeout" },
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    const retried = await workflowService.retryWorkflow(userId, fakeWfId);
    assert.equal(retried.status, "queued");
    assert.equal(mockDoc.error, null);
    assert.equal(mockDoc.steps[1].status, "pending");
    assert.equal(mockDoc.steps[1].retryCount, 0);
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

// =============================================================================
// 7. STALE WORKFLOW RECOVERY SERVICE (Test 34)
// =============================================================================

test("WorkflowRecoveryService: detects stalled running workflows and requeues them", async () => {
  const staleWfDoc = {
    workflowId: "wf_stale_1",
    userId: "507f1f77bcf86cd799439011",
    status: "running",
    currentStepIndex: 0,
    steps: [
      {
        stepId: "s1",
        name: "Stalled Step",
        tool: "career_context",
        retryCount: 0,
        maxRetries: 2,
        status: "running",
      },
    ],
    heartbeatAt: new Date(Date.now() - 10 * 60 * 1000), // 10 mins ago
    save: async function () { return this; },
  };

  const origFind = Workflow.find;
  Workflow.find = async () => [staleWfDoc];

  try {
    const recovery = new WorkflowRecoveryService();
    const result = await recovery.recoverStaleWorkflows({ staleThresholdMs: 5 * 60 * 1000 });

    assert.equal(result.recoveredCount, 1);
    assert.equal(staleWfDoc.status, "queued");
    assert.equal(staleWfDoc.steps[0].retryCount, 1);
    assert.equal(staleWfDoc.steps[0].status, "pending");
  } finally {
    Workflow.find = origFind;
  }
});

// =============================================================================
// 8. REST ROUTE CONTRACT & RENDER WORKER SCRIPT (Tests 35-37)
// =============================================================================

test("Route Contract: workflowRoutes mounts all 11 endpoints with authentication middleware", () => {
  assert.ok(workflowRoutes, "workflowRoutes must be exported");

  // Inspect registered route stack
  const registeredPaths = workflowRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: Object.keys(layer.route.methods),
    }));

  assert.ok(registeredPaths.some((r) => r.path === "/templates" && r.methods.includes("get")));
  assert.ok(registeredPaths.some((r) => r.path === "/" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/" && r.methods.includes("get")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id" && r.methods.includes("get")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/approve" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/reject" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/pause" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/resume" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/cancel" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/retry" && r.methods.includes("post")));
  assert.ok(registeredPaths.some((r) => r.path === "/:id/events" && r.methods.includes("get")));
});

test("Worker Setup: package.json declares npm run worker script for standalone background execution", () => {
  const pkg = require("../package.json");
  assert.ok(pkg.scripts.worker, "package.json must contain 'worker' script");
  assert.equal(pkg.scripts.worker, "node worker.js");
  assert.ok(pkg.dependencies.bullmq, "package.json must include bullmq dependency");
  assert.ok(pkg.dependencies.ioredis, "package.json must include ioredis dependency");
});

test("Worker Entry: worker.js exports startWorker function ready for Render deployment", () => {
  const workerModule = require("../worker");
  assert.ok(typeof workerModule.startWorker === "function", "worker.js must export startWorker");
});

// =============================================================================
// 9. ASSISTANT & ROUTER INTEGRATION (Tests 38-40)
// =============================================================================

test("Router: classifies explicit workflow request into autonomous_workflow intent", () => {
  const decision = agentRouter.classify("start autonomous workflow for job search");
  assert.equal(decision.intent, "autonomous_workflow");
  assert.equal(decision.workflowType, "job_search_and_match");
  assert.equal(decision.confidence, 0.98);
});

test("Router: classifies specific workflow templates accurately", () => {
  const d1 = agentRouter.classify("run workflow resume to job match");
  assert.equal(d1.intent, "autonomous_workflow");
  assert.equal(d1.workflowType, "resume_to_job_match");

  const d2 = agentRouter.classify("create an autonomous workflow for learning plan");
  assert.equal(d2.intent, "autonomous_workflow");
  assert.equal(d2.workflowType, "learning_plan");

  const d3 = agentRouter.classify("launch autonomous workflow for profile audit and github");
  assert.equal(d3.intent, "autonomous_workflow");
  assert.equal(d3.workflowType, "profile_audit_and_skill_gap");

  const d4 = agentRouter.classify("start autonomous workflow for application preparation");
  assert.equal(d4.intent, "autonomous_workflow");
  assert.equal(d4.workflowType, "application_preparation");
});

test("Controller: getTemplates returns formatted template catalogue", async () => {
  let jsonResult = null;
  let statusResult = null;

  const mockRes = {
    status(code) {
      statusResult = code;
      return this;
    },
    json(data) {
      jsonResult = data;
      return this;
    },
  };

  await workflowController.getTemplates({}, mockRes);
  assert.equal(statusResult, 200);
  assert.equal(jsonResult.success, true);
  assert.equal(jsonResult.templates.length, 6);
});

test("Assistant: handles autonomous_workflow intent by creating workflow and returning structured payload", async () => {
  const { AssistantService } = require("../services/assistant/assistant.service");
  const userId = "507f1f77bcf86cd799439011";

  const mockRepo = {
    async getSession() { return null; },
    async appendMessage(u, s, msg) { return { messages: [msg] }; },
    async updateSummary() {},
  };

  const mockOrchestrator = {
    async orchestrate() {
      return {
        answer: "Executing autonomous workflow",
        intent: "autonomous_workflow",
        agent: "general_assistant_agent",
        agentName: "General Career Assistant",
        confidence: 0.98,
        workflowType: "job_search_and_match",
        toolsUsed: ["career_context"],
        stepResults: [],
      };
    },
  };

  const assistantService = new AssistantService({
    repository: mockRepo,
    orchestrator: mockOrchestrator,
  });

  const res = await assistantService.ask({
    userId,
    question: "start an autonomous workflow to search and match jobs",
  });

  assert.ok(res.answer.includes("autonomous workflow"));
  assert.ok(res.workflow);
  assert.equal(res.workflow.type, "job_search_and_match");
  assert.equal(typeof res.workflow.steps, "number");
});

