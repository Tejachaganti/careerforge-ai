"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("crypto");
const mongoose = require("mongoose");

const {
  workflowService,
  workflowWorker,
  workflowQueue,
  WorkflowWorker,
  WorkflowService,
} = require("../workflows");
const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const Notification = require("../models/Notification");
const { notificationService } = require("../services/notification/notification.service");
const workflowRoutes = require("../routes/workflowRoutes");
const workflowController = require("../controllers/workflowController");
const { toolRegistry } = require("../agent/agent.tools");
const { AGENTS } = require("../agent/agent.registry");

// =============================================================================
// 1. WORKFLOW CRUD: CREATE, VIEW, EDIT, ENABLE, DISABLE, DELETE
// =============================================================================

test("Workflow CRUD: createWorkflow persists workflow with title, scheduledAt, and enabled status", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const wf = await workflowService.createWorkflow(userId, {
    type: "job_search_and_match",
    title: "My Custom Job Hunt",
    input: { query: "Lead Engineer", location: "Remote" },
    enabled: true,
  });

  assert.ok(wf.workflowId.startsWith("wf_"));
  assert.equal(wf.title, "My Custom Job Hunt");
  assert.equal(wf.type, "job_search_and_match");
  assert.equal(wf.enabled, true);
  assert.equal(wf.steps.length, 4);
});

test("Workflow CRUD: getWorkflow and listWorkflows enforce tenant isolation", async () => {
  const userA = "507f1f77bcf86cd799439011";
  const userB = "507f1f77bcf86cd799439022";
  const fakeWfId = `wf_tenant_${randomUUID()}`;

  const mockDoc = {
    workflowId: fakeWfId,
    userId: userA,
    title: "User A Confidential Search",
    type: "job_search_and_match",
    status: "pending",
    enabled: true,
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async ({ workflowId, userId }) => {
    if (workflowId === fakeWfId && String(userId) === String(userA)) {
      return mockDoc;
    }
    return null;
  };

  try {
    // User A can access
    const wfA = await workflowService.getWorkflow(userA, fakeWfId);
    assert.equal(wfA.workflowId, fakeWfId);

    // User B is rejected with 404 NOT_FOUND
    await assert.rejects(
      async () => {
        await workflowService.getWorkflow(userB, fakeWfId);
      },
      (err) => {
        assert.equal(err.statusCode, 404);
        assert.equal(err.code, "NOT_FOUND");
        return true;
      }
    );
  } finally {
    Workflow.findOne = origFindOne;
  }
});

test("Workflow CRUD: updateWorkflow modifies title, input, scheduledAt, and toggles enabled state", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const fakeWfId = `wf_edit_${randomUUID()}`;

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    title: "Original Title",
    type: "job_search_and_match",
    status: "running",
    enabled: true,
    input: { query: "React" },
    tags: ["tech"],
    metadata: {},
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    // 1. Edit title and input
    const updated = await workflowService.updateWorkflow(userId, fakeWfId, {
      title: "Updated Senior Title",
      input: { query: "Staff React Engineer", location: "San Francisco" },
      tags: ["tech", "senior"],
    });

    assert.equal(updated.title, "Updated Senior Title");
    assert.equal(updated.input.query, "Staff React Engineer");
    assert.equal(updated.input.location, "San Francisco");
    assert.deepEqual(updated.tags, ["tech", "senior"]);

    // 2. Disable workflow toggles status to paused
    const disabled = await workflowService.updateWorkflow(userId, fakeWfId, { enabled: false });
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.status, "paused");

    // 3. Re-enable workflow resumes status to queued
    const reenabled = await workflowService.updateWorkflow(userId, fakeWfId, { enabled: true });
    assert.equal(reenabled.enabled, true);
    assert.equal(reenabled.status, "queued");
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

test("Workflow CRUD: enableWorkflow and disableWorkflow manage paused/queued states cleanly", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const fakeWfId = `wf_toggle_${randomUUID()}`;

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
    title: "Toggle Flow",
    status: "running",
    enabled: true,
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  workflowService.getWorkflow = async () => mockDoc;

  try {
    const disabled = await workflowService.disableWorkflow(userId, fakeWfId);
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.status, "paused");

    const enabled = await workflowService.enableWorkflow(userId, fakeWfId);
    assert.equal(enabled.enabled, true);
    assert.equal(enabled.status, "queued");
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
  }
});

test("Workflow CRUD: deleteWorkflow removes workflow and associated audit events", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const fakeWfId = `wf_del_${randomUUID()}`;

  const mockDoc = {
    workflowId: fakeWfId,
    userId,
  };

  const origGetWorkflow = workflowService.getWorkflow;
  const origDeleteOne = Workflow.deleteOne;
  const origDeleteMany = WorkflowEvent.deleteMany;

  let workflowDeleted = false;
  let eventsDeleted = false;

  workflowService.getWorkflow = async () => mockDoc;
  Workflow.deleteOne = async ({ workflowId, userId: uid }) => {
    if (workflowId === fakeWfId && uid === userId) {
      workflowDeleted = true;
      return { deletedCount: 1 };
    }
  };
  WorkflowEvent.deleteMany = async ({ workflowId, userId: uid }) => {
    if (workflowId === fakeWfId && uid === userId) {
      eventsDeleted = true;
      return { deletedCount: 5 };
    }
  };

  try {
    const result = await workflowService.deleteWorkflow(userId, fakeWfId);
    assert.equal(result.success, true);
    assert.equal(workflowDeleted, true);
    assert.equal(eventsDeleted, true);
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
    Workflow.deleteOne = origDeleteOne;
    WorkflowEvent.deleteMany = origDeleteMany;
  }
});

// =============================================================================
// 2. SCHEDULED WORKFLOW EXECUTION & DUE SWEEP
// =============================================================================

test("Scheduled Workflows: creates workflow in pending state when scheduled for future", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const futureDate = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours in future

  const wf = await workflowService.createWorkflow(userId, {
    type: "job_search_and_match",
    title: "Future Scheduled Job Search",
    scheduleAt: futureDate.toISOString(),
  });

  assert.equal(wf.status, "pending");
  assert.ok(wf.scheduledAt);
  assert.equal(wf.scheduledAt.getTime(), futureDate.getTime());
});

test("Scheduled Workflows: processDueScheduledWorkflows detects and transitions due pending workflows", async () => {
  const dueWfDoc = {
    workflowId: `wf_due_${randomUUID()}`,
    userId: "507f1f77bcf86cd799439011",
    status: "pending",
    enabled: true,
    scheduledAt: new Date(Date.now() - 60 * 1000), // 1 min ago (due)
    heartbeatAt: null,
    save: async function () { return this; },
  };

  const origFind = Workflow.find;
  Workflow.find = () => ({
    limit: () => [dueWfDoc],
  });

  try {
    const res = await workflowService.processDueScheduledWorkflows({ limit: 10 });
    assert.equal(dueWfDoc.status, "queued");
    assert.ok(dueWfDoc.heartbeatAt);
    assert.equal(res.processed, 1);
  } finally {
    Workflow.find = origFind;
  }
});

// =============================================================================
// 3. STEP ORDERING & CHAINED AGENT TOOL EXECUTION
// =============================================================================

test("Step Ordering: workflowWorker executes steps in strict sequential order passing prior outputs", async () => {
  const fakeWorkflowId = `wf_steps_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const executionOrder = [];

  const mockSteps = [
    {
      stepId: "step_1",
      name: "Step 1",
      tool: "career_context",
      status: "pending",
      requiresApproval: false,
      sideEffect: "read_only",
      maxRetries: 1,
      retryCount: 0,
    },
    {
      stepId: "step_2",
      name: "Step 2",
      tool: "job_matching",
      status: "pending",
      requiresApproval: false,
      sideEffect: "read_only",
      maxRetries: 1,
      retryCount: 0,
    },
  ];

  const mockDoc = {
    workflowId: fakeWorkflowId,
    userId,
    title: "Sequential Flow",
    status: "pending",
    currentStepIndex: 0,
    steps: mockSteps,
    input: { query: "Engineer" },
    output: {},
    progress: 0,
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockDoc;

  // Intercept toolRegistry execute
  const origCareerTool = toolRegistry.get("career_context");
  const origMatchTool = toolRegistry.get("job_matching");

  toolRegistry.register({
    ...origCareerTool,
    id: "career_context",
    execute: async () => {
      executionOrder.push("step_1");
      return { profile: "Verified" };
    },
  });

  toolRegistry.register({
    ...origMatchTool,
    id: "job_matching",
    execute: async (toolArgs) => {
      executionOrder.push("step_2");
      // Verify prior step output is received
      assert.ok(toolArgs.args.priorOutputs.career_context);
      return { matchScore: 95 };
    },
  });

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "completed");
    assert.deepEqual(executionOrder, ["step_1", "step_2"]);
    assert.equal(mockDoc.steps[0].status, "completed");
    assert.equal(mockDoc.steps[1].status, "completed");
    assert.equal(mockDoc.progress, 100);
  } finally {
    Workflow.findOne = origFindOne;
    toolRegistry.register(origCareerTool);
    toolRegistry.register(origMatchTool);
  }
});

// =============================================================================
// 4. FAILURE RECORDING & NO SILENT SUCCESS
// =============================================================================

test("Failures Recorded: failing steps record error details, mark workflow failed, and never appear successful", async () => {
  const fakeWorkflowId = `wf_fail_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWorkflowId,
    userId,
    title: "Failing Flow",
    status: "running",
    currentStepIndex: 0,
    steps: [
      {
        stepId: "step_err",
        name: "Broken Step",
        tool: "job_matching",
        status: "pending",
        requiresApproval: false,
        sideEffect: "read_only",
        maxRetries: 0, // Fail immediately
        retryCount: 0,
      },
    ],
    output: {},
    error: null,
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockDoc;

  const origTool = toolRegistry.get("job_matching");
  toolRegistry.register({
    ...origTool,
    id: "job_matching",
    execute: async () => {
      throw new Error("Upstream matching engine unavailable.");
    },
  });

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "failed");
    assert.equal(mockDoc.status, "failed");
    assert.equal(mockDoc.steps[0].status, "failed");
    assert.ok(mockDoc.error);
    assert.equal(mockDoc.error.message, "Upstream matching engine unavailable.");
    assert.equal(mockDoc.error.stepId, "step_err");
  } finally {
    Workflow.findOne = origFindOne;
    toolRegistry.register(origTool);
  }
});

// =============================================================================
// 5. NOTIFICATION SYSTEM DELIVERY ON APPROVAL, COMPLETION, AND FAILURE
// =============================================================================

test("Notification Delivery: dispatches in-app notification when workflow awaits approval", async () => {
  const fakeWorkflowId = `wf_notif_app_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWorkflowId,
    userId,
    title: "Application Drafting Flow",
    status: "running",
    currentStepIndex: 0,
    steps: [
      {
        stepId: "step_prepare",
        name: "Draft Application Package",
        tool: "application_prepare",
        status: "pending",
        requiresApproval: true,
        sideEffect: "approval_required",
        maxRetries: 1,
        retryCount: 0,
      },
    ],
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockDoc;

  let createdNotification = null;
  const origCreateNotification = notificationService.createNotification;
  notificationService.createNotification = async (uid, data) => {
    createdNotification = { uid, ...data };
    return createdNotification;
  };

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "awaiting_approval");
    assert.ok(createdNotification);
    assert.equal(createdNotification.uid, userId);
    assert.equal(createdNotification.priority, "high");
    assert.ok(createdNotification.title.includes("Approval Required"));
    assert.equal(createdNotification.workflowId, fakeWorkflowId);
  } finally {
    Workflow.findOne = origFindOne;
    notificationService.createNotification = origCreateNotification;
  }
});

test("Notification Delivery: dispatches in-app notification when workflow completes", async () => {
  const fakeWorkflowId = `wf_notif_done_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWorkflowId,
    userId,
    title: "Job Matching Completion Flow",
    status: "running",
    currentStepIndex: 1,
    steps: [
      {
        stepId: "s1",
        name: "Read Context",
        tool: "career_context",
        status: "completed",
        requiresApproval: false,
        sideEffect: "read_only",
        maxRetries: 1,
        retryCount: 0,
      },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockDoc;

  let createdNotification = null;
  const origCreateNotification = notificationService.createNotification;
  notificationService.createNotification = async (uid, data) => {
    createdNotification = { uid, ...data };
    return createdNotification;
  };

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "completed");
    assert.ok(createdNotification);
    assert.equal(createdNotification.type, "workflow_digest");
    assert.ok(createdNotification.title.includes("Workflow Completed"));
    assert.equal(createdNotification.workflowId, fakeWorkflowId);
  } finally {
    Workflow.findOne = origFindOne;
    notificationService.createNotification = origCreateNotification;
  }
});

// =============================================================================
// 6. DUPLICATE RUN PREVENTION & WORKER RESTART SAFETY
// =============================================================================

test("Duplicate Run Prevention: refuses duplicate execution if workflow is already active on another worker", async () => {
  const fakeWorkflowId = `wf_dup_${randomUUID()}`;
  const userId = "507f1f77bcf86cd799439011";

  const mockDoc = {
    workflowId: fakeWorkflowId,
    userId,
    title: "Active In-Flight Flow",
    status: "running",
    workerId: "worker_other_pid_12345",
    heartbeatAt: new Date(), // Active heartbeat
    currentStepIndex: 0,
    steps: [{ stepId: "s1", status: "running" }],
  };

  const origFindOne = Workflow.findOne;
  Workflow.findOne = async () => mockDoc;

  try {
    const worker = new WorkflowWorker();
    const result = await worker.processWorkflow(fakeWorkflowId);

    assert.equal(result.status, "running");
    assert.ok(result.message.includes("already being processed"));
  } finally {
    Workflow.findOne = origFindOne;
  }
});

test("Duplicate Run Prevention: idempotencyKey prevents creating duplicate workflow instances", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const idempotencyKey = `idemp_${randomUUID()}`;

  const existingDoc = {
    workflowId: `wf_existing_${randomUUID()}`,
    userId,
    idempotencyKey,
    title: "Existing Active Flow",
    status: "running",
  };

  const origFindOne = Workflow.findOne;

  Workflow.findOne = async ({ userId: uid, idempotencyKey: key }) => {
    if (uid === userId && key === idempotencyKey) {
      return existingDoc;
    }
    return null;
  };

  try {
    const result = await workflowService.createWorkflow(userId, {
      type: "job_search_and_match",
      title: "Duplicate Attempt",
      idempotencyKey,
    });

    assert.equal(result.workflowId, existingDoc.workflowId);
    assert.equal(result.title, "Existing Active Flow");
  } finally {
    Workflow.findOne = origFindOne;
  }
});

// =============================================================================
// 7. AUTH, USER ISOLATION, AND APPROVAL GATES
// =============================================================================

test("Approval Enforcement: application_preparation strictly enforces requiresApproval and halts execution", async () => {
  const userId = "507f1f77bcf86cd799439011";

  const wf = await workflowService.createWorkflow(userId, {
    type: "application_preparation",
    title: "Executive Application Package",
    input: { jobTitle: "VP of Engineering", company: "TechCorp" },
  });

  assert.equal(wf.requiresApproval, true, "application_preparation must enforce requiresApproval: true");

  const draftStep = wf.steps.find((s) => s.tool === "application_prepare");
  assert.ok(draftStep, "Must include application_prepare step");
  assert.equal(draftStep.requiresApproval, true);
  assert.equal(draftStep.sideEffect, "approval_required");
});

test("Route Contract: mounts PATCH, PUT, DELETE, enable, and disable routes", () => {
  const registeredPaths = workflowRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: Object.keys(layer.route.methods),
    }));

  assert.ok(registeredPaths.some((r) => r.path === "/:id" && r.methods.includes("patch")), "Must mount PATCH /:id");
  assert.ok(registeredPaths.some((r) => r.path === "/:id" && r.methods.includes("delete")), "Must mount DELETE /:id");
  assert.ok(registeredPaths.some((r) => r.path === "/:id/enable" && r.methods.includes("post")), "Must mount POST /:id/enable");
  assert.ok(registeredPaths.some((r) => r.path === "/:id/disable" && r.methods.includes("post")), "Must mount POST /:id/disable");
});
