"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("crypto");

const {
  agentRegistry,
  AgentRegistry,
  agentOrchestrator,
  AgentOrchestrator,
  AgentRouter,
  AGENTS,
  ToolRegistry,
} = require("../agent");
const { TOTAL_ORCHESTRATION_TIMEOUT_MS } = require("../agent/agent.orchestrator");
const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const {
  WORKFLOW_TEMPLATES,
  validateWorkflowDefinition,
  authorizeWorkflowStep,
  WorkflowValidationError,
  WorkflowWorker,
  WorkflowRecoveryService,
  workflowService,
} = require("../workflows");

test("Phase 1.1: All 11 workflow templates + custom pass Workflow Mongoose schema validation", () => {
  const templateKeys = Object.keys(WORKFLOW_TEMPLATES);
  assert.equal(templateKeys.length, 11);

  const enumValues = Workflow.schema.path("type").enumValues;
  for (const key of [...templateKeys, "custom"]) {
    assert.ok(enumValues.includes(key), `Workflow.type enum must include '${key}'`);
    const doc = new Workflow({
      workflowId: `wf_schema_${key}_${randomUUID().slice(0, 6)}`,
      userId: "507f1f77bcf86cd799439011",
      title: `Schema Check: ${key}`,
      type: key,
      steps: [
        {
          stepId: "s1",
          name: "Step 1",
          tool: "career_context",
          agent: AGENTS.CAREER,
        },
      ],
    });
    const validationError = doc.validateSync();
    assert.equal(validationError, undefined, `Expected zero schema errors for type '${key}'`);
  }

  const badDoc = new Workflow({
    workflowId: `wf_bad_${randomUUID().slice(0, 6)}`,
    userId: "507f1f77bcf86cd799439011",
    title: "Invalid Type",
    type: "unknown_legacy_type",
  });
  const badError = badDoc.validateSync();
  assert.ok(badError?.errors?.type, "Unknown workflow type must fail Mongoose enum validation");
});

test("Phase 1.2: Every step in all 11 WORKFLOW_TEMPLATES uses an allowlisted agent/tool pair", () => {
  assert.ok(agentRegistry.isToolAllowed(AGENTS.CAREER, "practice_questions"));
  assert.ok(agentRegistry.isToolAllowed(AGENTS.PROFILE_INTELLIGENCE, "career_evidence"));

  for (const [templateKey, template] of Object.entries(WORKFLOW_TEMPLATES)) {
    for (const step of template.steps) {
      assert.ok(
        agentRegistry.isToolAllowed(step.agent, step.tool),
        `Template '${templateKey}' step '${step.stepId}' (${step.agent} -> ${step.tool}) must be allowlisted`
      );
    }

    const input = templateKey === "youtube_learning_workflow"
      ? { url: "https://www.youtube.com/watch?v=A9SavjIHNPo" }
      : templateKey === "application_preparation"
      ? { jobTitle: "Backend Developer" }
      : {};

    const validation = validateWorkflowDefinition({
      type: templateKey,
      title: template.title,
      input,
    });
    assert.equal(validation.valid, true);
  }
});

test("Phase 1.3: validateWorkflowDefinition strictly rejects invalid agent/tool combinations on new workflows", () => {
  assert.throws(
    () =>
      validateWorkflowDefinition({
        type: "custom",
        title: "Unauthorized Cross-Agent Assignment",
        steps: [
          {
            stepId: "s1",
            name: "Illegal Prepare",
            tool: "application_prepare",
            agent: AGENTS.CODING,
            params: { jobTitle: "Engineer" },
          },
        ],
      }),
    (err) => {
      assert.ok(err instanceof WorkflowValidationError);
      assert.equal(err.statusCode, 400);
      assert.ok(
        err.details.some((d) => d.includes("application_prepare") && d.includes(AGENTS.CODING)),
        `Expected allowlist mismatch detail, got: ${JSON.stringify(err.details)}`
      );
      return true;
    }
  );
});

test("Phase 1.4: Historical persisted workflow compatibility is preserved across lifecycle methods", async () => {
  const wfId = `wf_hist_${randomUUID().slice(0, 6)}`;
  const userId = "507f1f77bcf86cd799439011";
  const calls = [];

  const mockTools = new ToolRegistry([]);
  mockTools.register({
    id: "career_context",
    name: "Career Context",
    owningAgent: AGENTS.CAREER,
    execute: async ({ args }) => {
      calls.push(args);
      return { careerGoal: "Platform Engineer", skills: ["Node.js"] };
    },
  });
  const testAgents = new AgentRegistry([]);
  testAgents.register({ id: AGENTS.CAREER, name: "Career Agent", allowedTools: ["career_context"] });

  // Historical workflow doc: step 1 completed without agent field, step 2 had failed and is retried
  const historicalDoc = {
    workflowId: wfId,
    userId,
    title: "Historical Resume Flow",
    type: "job_search_and_match",
    status: "failed",
    currentStepIndex: 1,
    steps: [
      { stepId: "s1", name: "Old Step 1", tool: "career_context", status: "completed", result: { ok: true } },
      { stepId: "s2", name: "Old Step 2", tool: "career_context", status: "failed", retryCount: 2, maxRetries: 2, params: {} },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origGetWorkflow = workflowService.getWorkflow;
  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  workflowService.getWorkflow = async () => historicalDoc;
  Workflow.findOne = async () => historicalDoc;
  WorkflowEvent.record = async () => ({});

  try {
    const retried = await workflowService.retryWorkflow(userId, wfId);
    assert.equal(retried.status, "queued");
    assert.equal(historicalDoc.steps[1].status, "pending");

    const worker = new WorkflowWorker({ registry: mockTools, agents: testAgents });
    const processed = await worker.processWorkflow(wfId);
    assert.equal(processed.status, "completed");
    assert.equal(calls.length, 1, "Completed historical step 1 must not re-execute");
  } finally {
    workflowService.getWorkflow = origGetWorkflow;
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 1.5 & 1.6: WorkflowWorker executes via ToolRegistry.executeTool, propagates requestId, and enforces tool timeouts", async () => {
  const wfId = `wf_exec_${randomUUID().slice(0, 6)}`;
  const executeCalls = [];
  const recordedEvents = [];
  let slowTimer = null;

  const customRegistry = new ToolRegistry([]);
  customRegistry.register({
    id: "fast_echo",
    name: "Fast Echo",
    owningAgent: AGENTS.CAREER,
    timeoutMs: 200,
    execute: async ({ userId, args, context }) => {
      return { userId, requestId: context.requestId, hasPrior: Boolean(args.priorOutputs) };
    },
  });
  customRegistry.register({
    id: "slow_timeout_tool",
    name: "Slow Tool",
    owningAgent: AGENTS.CAREER,
    timeoutMs: 30,
    execute: () =>
      new Promise((resolve) => {
        slowTimer = setTimeout(() => resolve({ late: true }), 200);
      }),
  });

  const customAgents = new AgentRegistry([]);
  customAgents.register({
    id: AGENTS.CAREER,
    name: "Career Test Agent",
    allowedTools: ["fast_echo", "slow_timeout_tool"],
  });

  const origExecuteTool = customRegistry.executeTool.bind(customRegistry);
  customRegistry.executeTool = async (toolId, payload) => {
    executeCalls.push({ toolId, requestId: payload.context?.requestId, userId: payload.userId });
    return origExecuteTool(toolId, payload);
  };

  const doc = {
    workflowId: wfId,
    userId: "507f1f77bcf86cd799439011",
    title: "Timeout & Correlation Flow",
    type: "custom",
    status: "queued",
    currentStepIndex: 0,
    input: { requestId: "req-corr-99" },
    metadata: { requestId: "req-corr-99" },
    steps: [
      { stepId: "s1", name: "Fast Step", tool: "fast_echo", agent: AGENTS.CAREER, status: "pending", retryCount: 0, maxRetries: 0, params: {} },
      { stepId: "s2", name: "Slow Step", tool: "slow_timeout_tool", agent: AGENTS.CAREER, status: "pending", retryCount: 0, maxRetries: 0, params: {} },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  Workflow.findOne = async () => doc;
  WorkflowEvent.record = async (evt) => {
    recordedEvents.push(evt);
    return evt;
  };

  try {
    const worker = new WorkflowWorker({ registry: customRegistry, agents: customAgents });
    const result = await worker.processWorkflow(wfId);

    assert.equal(executeCalls.length, 2, "Both steps must route through ToolRegistry.executeTool");
    assert.equal(executeCalls[0].requestId, "req-corr-99");
    assert.equal(executeCalls[1].requestId, "req-corr-99");
    assert.equal(doc.steps[0].status, "completed");
    assert.equal(doc.steps[0].result.requestId, "req-corr-99");

    assert.equal(result.status, "failed");
    assert.equal(result.code, "TOOL_TIMEOUT");
    assert.equal(doc.status, "failed");
    assert.equal(doc.steps[1].status, "failed");
    assert.equal(doc.steps[1].error.code, "TOOL_TIMEOUT");
    assert.notEqual(doc.status, "completed");
    assert.ok(recordedEvents.some((e) => e.type === "workflow.failed" && e.metadata?.requestId === "req-corr-99"));
  } finally {
    if (slowTimer) clearTimeout(slowTimer);
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 1.7: WorkflowWorker prevents duplicate concurrent execution and skips tool re-run after cancellation", async () => {
  const wfId = `wf_dup_${randomUUID().slice(0, 6)}`;
  let runs = 0;
  let releaseTool = null;

  const customRegistry = new ToolRegistry([]);
  customRegistry.register({
    id: "gated_tool",
    name: "Gated Tool",
    owningAgent: AGENTS.CAREER,
    timeoutMs: 1000,
    execute: () =>
      new Promise((resolve) => {
        runs += 1;
        releaseTool = () => resolve({ ok: true });
      }),
  });

  const customAgents = new AgentRegistry([]);
  customAgents.register({ id: AGENTS.CAREER, name: "Career Test Agent", allowedTools: ["gated_tool"] });

  const doc = {
    workflowId: wfId,
    userId: "507f1f77bcf86cd799439011",
    title: "Concurrency Guard Flow",
    type: "custom",
    status: "queued",
    currentStepIndex: 0,
    steps: [
      { stepId: "s1", name: "Gated Step", tool: "gated_tool", agent: AGENTS.CAREER, status: "pending", retryCount: 0, maxRetries: 1, params: {} },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  Workflow.findOne = async () => doc;
  WorkflowEvent.record = async () => ({});

  try {
    const worker = new WorkflowWorker({ registry: customRegistry, agents: customAgents });
    const firstPromise = worker.processWorkflow(wfId);
    // Allow microtasks until gated_tool is active
    await new Promise((r) => setTimeout(r, 15));
    const duplicate = await worker.processWorkflow(wfId);
    assert.equal(duplicate.status, "running");
    assert.equal(runs, 1, "Same worker must not execute workflow twice concurrently");

    // Simulate user cancellation while tool is in flight
    doc.status = "cancelled";
    releaseTool();
    const finished = await firstPromise;
    assert.equal(finished.status, "cancelled");
    assert.notEqual(doc.steps[0].status, "completed");
  } finally {
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 1.8: AgentOrchestrator enforces total time budget, preserves completed outputs, and marks unfinished steps timed_out", async () => {
  assert.equal(TOTAL_ORCHESTRATION_TIMEOUT_MS, 25000);

  let aiSynthesisCalls = 0;
  let step3Executed = false;
  let slowTimer = null;

  const mockTools = {
    get: () => ({ sideEffect: "read_only", requiresApproval: false }),
    executeTool: async (toolId) => {
      if (toolId === "career_context") {
        return { careerGoal: "Backend Engineer", skills: ["Node.js", "PostgreSQL"] };
      }
      if (toolId === "job_search") {
        return await new Promise((resolve) => {
          slowTimer = setTimeout(() => resolve({ count: 1, jobs: [] }), 250);
        });
      }
      step3Executed = true;
      return { ok: true };
    },
  };

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "compound_budget_test",
        agent: AGENTS.CAREER,
        agentName: "Career Intelligence Agent",
        confidence: 0.95,
        reasoning: "Evaluates budget enforcement across 3 steps.",
        requiresClarification: false,
        executionPlan: [
          { step: 1, tool: "career_context", description: "Load context" },
          { step: 2, tool: "job_search", description: "Slow job search" },
          { step: 3, tool: "career_intelligence", description: "Analyze fit" },
        ],
      }),
    },
    tools: mockTools,
    ai: {
      generate: async () => {
        aiSynthesisCalls += 1;
        return "Should not be called after timeout";
      },
    },
    totalTimeoutMs: 60,
  });

  try {
    const result = await orchestrator.orchestrate({
      userId: "user-budget-1",
      question: "Find Backend Engineer jobs and evaluate readiness",
    });

    assert.equal(step3Executed, false, "Step 3 must not run after budget expires");
    assert.equal(aiSynthesisCalls, 0, "AI synthesis must be skipped when budget expires");
    assert.equal(result.stepResults.length, 3);
    assert.equal(result.stepResults[0].status, "success");
    assert.equal(result.stepResults[0].data.careerGoal, "Backend Engineer");
    assert.equal(result.stepResults[1].status, "timed_out");
    assert.equal(result.stepResults[2].status, "timed_out");
    assert.match(result.answer, /Backend Engineer/);
    assert.match(result.answer, /Did not finish within orchestration time budget/i);
  } finally {
    if (slowTimer) clearTimeout(slowTimer);
  }
});

test("Phase 1.9: AgentOrchestrator skips AI synthesis after a terminal provider error in a tool step", async () => {
  let aiSynthesisCalls = 0;

  const mockTools = {
    get: () => ({ sideEffect: "read_only", requiresApproval: false }),
    executeTool: async (toolId) => {
      if (toolId === "career_context") {
        return { careerGoal: "Data Engineer", skills: ["Python", "SQL"] };
      }
      const err = new Error("Free-tier daily quota exhausted.");
      err.code = "AI_DAILY_QUOTA_EXHAUSTED";
      err.status = 429;
      throw err;
    },
  };

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "terminal_error_test",
        agent: AGENTS.CAREER,
        agentName: "Career Intelligence Agent",
        confidence: 0.95,
        reasoning: "Tests zero follow-up AI calls after terminal error.",
        requiresClarification: false,
        executionPlan: [
          { step: 1, tool: "career_context", description: "Load context" },
          { step: 2, tool: "career_intelligence", description: "Run intelligence" },
        ],
      }),
    },
    tools: mockTools,
    ai: {
      generate: async () => {
        aiSynthesisCalls += 1;
        return "Should not invoke AI synthesis after terminal error";
      },
    },
  });

  const result = await orchestrator.orchestrate({
    userId: "user-quota-1",
    question: "Analyze my career readiness",
  });

  assert.equal(aiSynthesisCalls, 0, "Must not make additional AI synthesis call after terminal provider error");
  assert.equal(result.stepResults[0].status, "success");
  assert.equal(result.stepResults[1].status, "failed");
  assert.equal(result.stepResults[1].code, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.match(result.answer, /Data Engineer/);
});

test("Phase 1.10: Default AgentOrchestrator export preserves 25000ms budget and existing approval behavior", async () => {
  assert.equal(agentOrchestrator.totalTimeoutMs, 25000);
  const router = new AgentRouter();
  const classification = router.classify("Write a tailored cover letter for Backend Engineer at Acme");
  assert.equal(classification.agent, AGENTS.APPLICATION);
  assert.equal(classification.requiresApproval, true);
  assert.ok(classification.tools.includes("application_prepare"));
});

test("Phase 1.1.1: Shared authorizeWorkflowStep handles valid historical steps (omitted agent) and rejects unauthorized pairs", () => {
  const validHistorical = authorizeWorkflowStep({ tool: "career_context" });
  assert.equal(validHistorical.authorized, true);
  assert.equal(validHistorical.agent, AGENTS.CAREER);

  const unauthorizedCanonical = authorizeWorkflowStep({ tool: "application_prepare", agent: AGENTS.CODING });
  assert.equal(unauthorizedCanonical.authorized, false);
  assert.equal(unauthorizedCanonical.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");

  const dynamicTools = new ToolRegistry([]);
  dynamicTools.register({
    id: "dynamic_unlisted_tool",
    name: "Dynamic Unlisted Tool",
    owningAgent: AGENTS.CAREER,
    execute: async () => ({ ok: true }),
  });
  const unauthorizedDynamic = authorizeWorkflowStep(
    { tool: "dynamic_unlisted_tool", agent: AGENTS.CAREER },
    { agents: agentRegistry, tools: dynamicTools }
  );
  assert.equal(unauthorizedDynamic.authorized, false);
  assert.equal(unauthorizedDynamic.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");
});

test("Phase 1.1.2: WorkflowWorker rejects persisted unauthorized agent/tool and dynamic unlisted tools with zero tool invocations", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let spyCalls = 0;
  const recordedEvents = [];

  const testTools = new ToolRegistry([]);
  testTools.register({
    id: "application_prepare",
    name: "Prepare Application",
    owningAgent: AGENTS.APPLICATION,
    execute: async () => {
      spyCalls += 1;
      return { drafted: true };
    },
  });
  testTools.register({
    id: "dynamic_unlisted_tool",
    name: "Dynamic Unlisted Tool",
    owningAgent: AGENTS.CAREER,
    execute: async () => {
      spyCalls += 1;
      return { executed: true };
    },
  });

  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  WorkflowEvent.record = async (evt) => {
    recordedEvents.push(evt);
    return evt;
  };

  try {
    // Case A: Persisted workflow with unauthorized agent/tool pair (coding_agent -> application_prepare)
    const docA = {
      workflowId: `wf_unauth_a_${randomUUID().slice(0, 6)}`,
      userId,
      title: "Tampered Persisted Workflow",
      type: "custom",
      status: "queued",
      currentStepIndex: 0,
      input: { apiKey: "secret-should-not-leak" },
      metadata: { requestId: "req-auth-fail-1" },
      steps: [
        {
          stepId: "s1",
          name: "Illegal Prepare Step",
          tool: "application_prepare",
          agent: AGENTS.CODING,
          status: "pending",
          requiresApproval: true,
          sideEffect: "approval_required",
          retryCount: 0,
          maxRetries: 2,
          params: {},
        },
      ],
      output: {},
      save: async function () { return this; },
    };
    Workflow.findOne = async () => docA;

    const worker = new WorkflowWorker({ registry: testTools, agents: agentRegistry });
    const resA = await worker.processWorkflow(docA.workflowId);

    assert.equal(spyCalls, 0, "Tool must never be invoked for unauthorized agent/tool assignment");
    assert.equal(resA.status, "failed");
    assert.equal(resA.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");
    assert.equal(docA.status, "failed");
    assert.equal(docA.steps[0].status, "failed");
    assert.equal(docA.steps[0].error.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");

    const stepFailEvt = recordedEvents.find((e) => e.type === "workflow.step.failed");
    const wfFailEvt = recordedEvents.find((e) => e.type === "workflow.failed");
    assert.ok(stepFailEvt);
    assert.ok(wfFailEvt);
    assert.equal(stepFailEvt.payload.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");
    assert.equal(wfFailEvt.metadata.requestId, "req-auth-fail-1");

    // Case B: Dynamically registered tool missing from AgentRegistry allowlist must not be bypassed
    const docB = {
      workflowId: `wf_unauth_b_${randomUUID().slice(0, 6)}`,
      userId,
      title: "Dynamic Bypass Attempt",
      type: "custom",
      status: "queued",
      currentStepIndex: 0,
      steps: [
        {
          stepId: "s1",
          name: "Dynamic Tool Step",
          tool: "dynamic_unlisted_tool",
          agent: AGENTS.CAREER,
          status: "pending",
          retryCount: 0,
          maxRetries: 2,
          params: {},
        },
      ],
      output: {},
      save: async function () { return this; },
    };
    Workflow.findOne = async () => docB;

    const resB = await worker.processWorkflow(docB.workflowId);
    assert.equal(spyCalls, 0, "Dynamically registered unlisted tool must not execute");
    assert.equal(resB.status, "failed");
    assert.equal(resB.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");
  } finally {
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 1.1.3: Retry and stale recovery paths enforce allowlist check and cannot execute unauthorized tools", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let spyCalls = 0;

  const testTools = new ToolRegistry([]);
  testTools.register({
    id: "application_prepare",
    name: "Prepare Application",
    owningAgent: AGENTS.APPLICATION,
    execute: async () => {
      spyCalls += 1;
      return { drafted: true };
    },
  });

  const wfId = `wf_recov_unauth_${randomUUID().slice(0, 6)}`;
  const doc = {
    workflowId: wfId,
    userId,
    title: "Stale Unauthorized Recovery",
    type: "custom",
    status: "running",
    currentStepIndex: 0,
    heartbeatAt: new Date(Date.now() - 10 * 60 * 1000),
    steps: [
      {
        stepId: "s1",
        name: "Unauthorized Step",
        tool: "application_prepare",
        agent: AGENTS.CODING,
        status: "pending",
        retryCount: 0,
        maxRetries: 3,
        params: {},
      },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFind = Workflow.find;
  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  Workflow.find = async () => [doc];
  Workflow.findOne = async () => doc;
  WorkflowEvent.record = async () => ({});

  try {
    // 1. Recovery requeues the stale running workflow
    const recovery = new WorkflowRecoveryService();
    const recResult = await recovery.recoverStaleWorkflows({ staleThresholdMs: 60_000 });
    assert.equal(recResult.recoveredCount, 1);
    assert.equal(doc.status, "queued");

    // 2. Worker picks up recovered workflow -> must STILL reject before executing
    const worker = new WorkflowWorker({ registry: testTools, agents: agentRegistry });
    const runResult = await worker.processWorkflow(wfId);
    assert.equal(runResult.status, "failed");
    assert.equal(runResult.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");
    assert.equal(spyCalls, 0);

    // 3. Explicit user retryWorkflow re-queues -> Worker must STILL reject before executing
    await workflowService.retryWorkflow(userId, wfId);
    assert.equal(doc.status, "queued");
    const retryResult = await worker.processWorkflow(wfId);
    assert.equal(retryResult.status, "failed");
    assert.equal(retryResult.code, "UNAUTHORIZED_TOOL_ASSIGNMENT");
    assert.equal(spyCalls, 0);
  } finally {
    Workflow.find = origFind;
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});
