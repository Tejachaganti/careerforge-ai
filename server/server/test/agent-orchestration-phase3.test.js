"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("crypto");

const {
  agentRegistry,
  AgentRegistry,
  AgentOrchestrator,
  AGENTS,
  ToolRegistry,
  validateToolOutput,
  sanitizeLogMeta,
  sanitizeLogMessage,
} = require("../agent");
const { AssistantService } = require("../services/assistant/assistant.service");
const { requestIdMiddleware } = require("../middleware/requestId");
const assistantController = require("../controllers/assistantController");
const workflowController = require("../controllers/workflowController");
const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const { WorkflowService, WorkflowWorker, WorkflowRecoveryService } = require("../workflows");

test("Phase 3.1: Malformed and unavailable tool outputs are rejected and valid empty/partial outputs remain distinct", async () => {
  // Unit validator assertions
  assert.equal(validateToolOutput("job_search", null).status, "malformed");
  assert.equal(validateToolOutput("job_search", "oops").status, "malformed");
  assert.equal(validateToolOutput("job_search", {}).status, "malformed");
  assert.equal(validateToolOutput("job_search", { jobs: "bad" }).status, "malformed");
  assert.equal(validateToolOutput("career_web_search", { available: false, code: "RESEARCH_PROVIDER_NOT_CONFIGURED", results: [] }).status, "unavailable");
  assert.equal(validateToolOutput("resume_analysis", { hasResume: true }).status, "malformed");

  const validEmptyJobs = validateToolOutput("job_search", { count: 0, jobs: [] });
  assert.equal(validEmptyJobs.valid, true);
  assert.equal(validEmptyJobs.status, "empty");
  assert.equal(validEmptyJobs.isEmpty, true);

  const validEmptyResume = validateToolOutput("resume_analysis", { hasResume: false });
  assert.equal(validEmptyResume.valid, true);
  assert.equal(validEmptyResume.status, "empty");

  const validPartialCtx = validateToolOutput("career_context", { userId: "u1", profile: { exists: false }, resume: { exists: false } });
  assert.equal(validPartialCtx.valid, true);
  assert.equal(validPartialCtx.status, "partial");

  // Orchestrator must not mark malformed/unavailable outputs successful, and preserves valid steps on AI synthesis failure
  const userId = "507f1f77bcf86cd799439011";
  const tools = new ToolRegistry([]);
  tools.register({
    id: "career_context",
    name: "Context",
    owningAgent: AGENTS.CAREER,
    execute: async () => ({ userId, profile: { exists: true }, resume: { exists: true }, skills: ["Python"] }),
  });
  tools.register({
    id: "job_search",
    name: "Search",
    owningAgent: AGENTS.JOBS,
    execute: async () => ({ jobs: "corrupted-payload" }),
  });
  tools.register({
    id: "career_web_search",
    name: "Web Search",
    owningAgent: AGENTS.RESEARCH,
    execute: async () => ({ available: false, code: "RESEARCH_PROVIDER_NOT_CONFIGURED", results: [], message: "Provider missing." }),
  });

  const reg = new AgentRegistry([]);
  reg.register({
    id: AGENTS.CAREER,
    name: "Career",
    allowedTools: ["career_context", "job_search", "career_web_search"],
  });

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "phase3_validation",
        agent: AGENTS.CAREER,
        agentName: "Career",
        confidence: 0.95,
        executionPlan: [
          { step: 1, tool: "career_context" },
          { step: 2, tool: "job_search" },
          { step: 3, tool: "career_web_search" },
        ],
      }),
    },
    registry: reg,
    tools,
    agentSettings: { getSettings: async () => ({ autonomyLevel: "assisted", permissions: { find_jobs: "ALLOWED" } }) },
    ai: { generate: async () => { throw new Error("Provider 429"); } },
  });

  const res = await orchestrator.orchestrate({ userId, question: "Run validation test" });
  assert.equal(res.stepResults[0].status, "success");
  assert.ok(res.stepResults[0].provenance, "Valid step output survives synthesis failure with provenance");
  assert.equal(res.stepResults[1].status, "failed");
  assert.equal(res.stepResults[1].code, "MALFORMED_TOOL_OUTPUT");
  assert.equal(res.stepResults[2].status, "failed");
  assert.equal(res.stepResults[2].code, "RESEARCH_PROVIDER_NOT_CONFIGURED");
  assert.ok(res.answer.length > 0, "Deterministic fallback summary preserves valid outputs");
});

test("Phase 3.2: Valid empty results remain distinguishable and pass orchestration", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const tools = new ToolRegistry([]);
  tools.register({
    id: "job_search",
    name: "Search",
    owningAgent: AGENTS.JOBS,
    execute: async () => ({ query: "RareRole", count: 0, jobs: [] }),
  });

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "job_search",
        agent: AGENTS.JOBS,
        agentName: "Jobs Agent",
        confidence: 0.95,
        executionPlan: [{ step: 1, tool: "job_search" }],
      }),
    },
    registry: agentRegistry,
    tools,
    agentSettings: { getSettings: async () => ({ autonomyLevel: "assisted", permissions: { find_jobs: "ALLOWED" } }) },
    ai: { generate: async () => "No listings found." },
  });

  const res = await orchestrator.orchestrate({ userId, question: "Find RareRole jobs" });
  assert.equal(res.stepResults[0].status, "success");
  assert.equal(res.stepResults[0].provenance.outputStatus, "empty");
  assert.deepEqual(res.stepResults[0].data.jobs, []);
});

test("Phase 3.3 & 3.4: AgentSettings loaded once per run, DISABLED blocks, APPROVAL_REQUIRED pauses, client overrides ignored", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let settingsLoads = 0;
  let searchCalls = 0;
  let notifCalls = 0;

  const mockSettings = {
    getSettings: async () => {
      settingsLoads += 1;
      return {
        autonomyLevel: "assisted",
        maxApplicationsPerDay: 5,
        minMatchScore: 70,
        permissions: {
          find_jobs: "DISABLED",
          send_notifications: "APPROVAL_REQUIRED",
        },
      };
    },
  };

  const tools = new ToolRegistry([]);
  tools.register({ id: "career_context", name: "Context", owningAgent: AGENTS.CAREER, execute: async () => ({ userId, skills: ["JS"] }) });
  tools.register({ id: "job_search", name: "Search", owningAgent: AGENTS.JOBS, execute: async () => { searchCalls += 1; return { jobs: [] }; } });
  tools.register({ id: "notification_create", name: "Notify", owningAgent: AGENTS.NOTIFICATION, execute: async () => { notifCalls += 1; return { created: true }; } });

  const reg = new AgentRegistry([]);
  reg.register({
    id: AGENTS.CAREER,
    name: "Career",
    allowedTools: ["career_context", "job_search", "notification_create"],
  });

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "policy_check",
        agent: AGENTS.CAREER,
        agentName: "Career",
        confidence: 0.95,
        executionPlan: [
          { step: 1, tool: "career_context" },
          { step: 2, tool: "job_search" },
          { step: 3, tool: "notification_create" },
        ],
      }),
    },
    registry: reg,
    tools,
    agentSettings: mockSettings,
    ai: { generate: async () => "Done" },
  });

  // Client attempts to override permissions and approval via userContext
  const res = await orchestrator.orchestrate({
    userId,
    question: "Search and notify",
    userContext: {
      permissions: { find_jobs: "ALLOWED", send_notifications: "ALLOWED" },
      requiresApproval: false,
      bypassApproval: true,
      skipApproval: true,
    },
  });

  assert.equal(settingsLoads, 1, "AgentSettings must load at most once per run");
  assert.equal(searchCalls, 0, "DISABLED permission must block tool execution despite client override");
  assert.equal(notifCalls, 0, "APPROVAL_REQUIRED non-draft action must pause before execution");
  assert.equal(res.stepResults[0].status, "success");
  assert.equal(res.stepResults[1].status, "failed");
  assert.equal(res.stepResults[1].code, "POLICY_PERMISSION_DISABLED");
  assert.equal(res.stepResults[2].status, "awaiting_approval");
  assert.equal(res.requiresApproval, true);
});

test("Phase 3.5: maxApplicationsPerDay and minMatchScore enforce trusted server limits in Orchestrator and WorkflowWorker", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let prepExecutions = 0;

  const tools = new ToolRegistry([]);
  tools.register({
    id: "job_matching",
    name: "Match",
    owningAgent: AGENTS.JOB_MATCHING,
    execute: async () => ({
      matchedCount: 1,
      results: [{ jobId: "j-1", title: "Engineer", company: "Acme", score: 50, matchScore: 50, status: "calculated", eligible: true }],
    }),
  });
  tools.register({
    id: "application_prepare",
    name: "Prepare",
    owningAgent: AGENTS.APPLICATION,
    sideEffect: "draft_creation",
    requiresApproval: true,
    execute: async () => {
      prepExecutions += 1;
      return { status: "ready_for_review", requiresApproval: true, application: { id: "app-1" } };
    },
  });

  const reg = new AgentRegistry([]);
  reg.register({ id: AGENTS.APPLICATION, name: "Application", allowedTools: ["job_matching", "application_prepare"] });

  const todayStamp = new Date();
  const mockAppRepo = {
    listByUser: async () => [
      { createdAt: todayStamp },
      { createdAt: todayStamp },
    ],
  };

  // Case A: Daily cap reached (2 today >= maxApplicationsPerDay: 2), despite client passing maxApplicationsPerDay: 99
  const orchestratorCap = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "match_and_apply",
        agent: AGENTS.APPLICATION,
        agentName: "Application",
        confidence: 0.95,
        requiresApproval: true,
        executionPlan: [
          { step: 1, tool: "job_matching" },
          { step: 2, tool: "application_prepare" },
        ],
      }),
    },
    registry: reg,
    tools,
    agentSettings: {
      getSettings: async () => ({ autonomyLevel: "autonomous", maxApplicationsPerDay: 2, minMatchScore: 40, permissions: { prepare_applications: "APPROVAL_REQUIRED" } }),
    },
    applicationRepo: mockAppRepo,
    ai: { generate: async () => "Blocked" },
  });

  const capRes = await orchestratorCap.orchestrate({
    userId,
    question: "Prepare application",
    userContext: { maxApplicationsPerDay: 99 },
  });
  assert.equal(capRes.stepResults[1].status, "failed");
  assert.equal(capRes.stepResults[1].code, "DAILY_APPLICATION_LIMIT_REACHED");
  assert.equal(prepExecutions, 0);

  // Case B: WorkflowWorker enforces daily cap and APPROVAL_REQUIRED even if step.requiresApproval was false
  const wfId = `wf_policy_${randomUUID().slice(0, 6)}`;
  const doc = {
    workflowId: wfId,
    userId,
    title: "Policy Workflow",
    type: "application_preparation",
    status: "queued",
    currentStepIndex: 0,
    steps: [
      { stepId: "s1", name: "Prepare", tool: "application_prepare", agent: AGENTS.APPLICATION, status: "pending", requiresApproval: false, maxRetries: 0, params: { requiresApproval: false, maxApplicationsPerDay: 50 } },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  Workflow.findOne = async () => doc;
  WorkflowEvent.record = async () => ({});

  try {
    // Under cap (maxApplicationsPerDay: 5, daily=2), tampered step.requiresApproval=false STILL pauses due to AgentSettings APPROVAL_REQUIRED
    const workerPaused = new WorkflowWorker({
      registry: tools,
      agents: reg,
      agentSettings: {
        getSettings: async () => ({ autonomyLevel: "assisted", maxApplicationsPerDay: 5, minMatchScore: 70, permissions: { prepare_applications: "APPROVAL_REQUIRED" } }),
      },
      applicationRepo: mockAppRepo,
    });
    const pauseOut = await workerPaused.processWorkflow(wfId);
    assert.equal(pauseOut.status, "awaiting_approval");
    assert.equal(prepExecutions, 0);

    // After approval, daily cap exceeded -> blocked before execution
    doc.status = "queued";
    doc.approvalDetails = { stepId: "s1", status: "approved" };
    const workerCap = new WorkflowWorker({
      registry: tools,
      agents: reg,
      agentSettings: {
        getSettings: async () => ({ autonomyLevel: "autonomous", maxApplicationsPerDay: 2, minMatchScore: 40, permissions: { prepare_applications: "APPROVAL_REQUIRED" } }),
      },
      applicationRepo: mockAppRepo,
    });
    const capOut = await workerCap.processWorkflow(wfId);
    assert.equal(capOut.status, "failed");
    assert.equal(capOut.code, "DAILY_APPLICATION_LIMIT_REACHED");
    assert.equal(prepExecutions, 0);
  } finally {
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 3.6 & 3.7: Provenance survives persistence/handoffs and requestId propagates cleanly through WorkflowEvent", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const reqId = `req-corr-${randomUUID().slice(0, 8)}`;
  const wfId = `wf_prov_${randomUUID().slice(0, 6)}`;
  let downstreamSawProvenance = null;
  const recordedEvents = [];

  const tools = new ToolRegistry([]);
  tools.register({
    id: "job_search",
    name: "Search",
    owningAgent: AGENTS.JOBS,
    execute: async () => ({
      query: "Backend",
      count: 1,
      jobs: [{ id: "job-9", title: "Backend Dev", company: "Calpion" }],
    }),
  });
  tools.register({
    id: "job_matching",
    name: "Match",
    owningAgent: AGENTS.JOB_MATCHING,
    execute: async ({ context }) => {
      downstreamSawProvenance = context.handoff.upstreamProvenance;
      return {
        matchedCount: 1,
        results: [{ jobId: "job-9", title: "Backend Dev", company: "Calpion", score: 85 }],
      };
    },
  });

  const reg = new AgentRegistry([]);
  reg.register({ id: AGENTS.JOBS, name: "Jobs", allowedTools: ["job_search"] });
  reg.register({ id: AGENTS.JOB_MATCHING, name: "Matching", allowedTools: ["job_matching"] });

  const doc = {
    workflowId: wfId,
    userId,
    title: "Provenance & RequestId Flow",
    type: "job_search_and_match",
    status: "queued",
    currentStepIndex: 0,
    metadata: { requestId: reqId },
    steps: [
      { stepId: "s1", name: "Search", tool: "job_search", agent: AGENTS.JOBS, status: "pending", maxRetries: 0, params: {} },
      { stepId: "s2", name: "Match", tool: "job_matching", agent: AGENTS.JOB_MATCHING, status: "pending", maxRetries: 0, params: {} },
    ],
    output: {},
    save: async function () { return this; },
  };

  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  Workflow.findOne = async () => doc;
  WorkflowEvent.record = async (evt) => {
    const wrapped = await origRecord.call(WorkflowEvent, evt);
    recordedEvents.push({ type: evt.type, metadata: wrapped.metadata, payload: wrapped.payload });
    return wrapped;
  };

  try {
    const worker = new WorkflowWorker({
      registry: tools,
      agents: reg,
      agentSettings: { getSettings: async () => ({ autonomyLevel: "assisted", permissions: { find_jobs: "ALLOWED", filter_jobs: "ALLOWED" } }) },
    });
    const out = await worker.processWorkflow(wfId);
    assert.equal(out.status, "completed");

    // Step provenance stored directly & inside compacted result
    assert.equal(doc.steps[0].provenance.tool, "job_search");
    assert.equal(doc.steps[0].provenance.agentId, AGENTS.JOBS);
    assert.equal(doc.steps[0].provenance.isFallback, false);
    assert.equal(doc.steps[0].provenance.model, undefined, "No fabricated model metadata");
    assert.equal(doc.steps[0].result._provenance.tool, "job_search");

    // Downstream handoff received upstream provenance, and step 2 provenance records upstreamArtifacts
    assert.ok(Array.isArray(downstreamSawProvenance) && downstreamSawProvenance.length === 1);
    assert.equal(downstreamSawProvenance[0].tool, "job_search");
    assert.deepEqual(doc.steps[1].provenance.upstreamArtifacts, ["job_search"]);

    // Every emitted WorkflowEvent carries requestId
    assert.ok(recordedEvents.length >= 4);
    for (const evt of recordedEvents) {
      assert.equal(evt.metadata.requestId, reqId, `Event ${evt.type} must carry requestId`);
    }

    // Verify requestId propagation across AssistantController -> AssistantService -> AgentOrchestrator
    let orchReqId = null;
    const svc = new AssistantService({
      repository: {
        getSession: async () => null,
        appendMessage: async (_u, _s, m) => ({ messages: [m] }),
        updateSummary: async () => {},
      },
      orchestrator: {
        orchestrate: async ({ requestId }) => {
          orchReqId = requestId;
          return {
            answer: "Ok",
            intent: "career_readiness",
            agent: AGENTS.CAREER,
            agentName: "Career",
            confidence: 0.9,
            requestId,
            stepResults: [],
          };
        },
      },
    });
    const askRes = await svc.ask({ userId, question: "Evaluate my career gaps", requestId: reqId });
    assert.equal(orchReqId, reqId);
    assert.equal(askRes.requestId, reqId);

    // Verify requestIdMiddleware generates & sets X-Request-ID and WorkflowService propagates requestId on retry
    const reqObj = { headers: { "x-request-id": reqId } };
    const headers = {};
    requestIdMiddleware(reqObj, { setHeader: (k, v) => { headers[k] = v; } }, () => {});
    assert.equal(reqObj.id, reqId);
    assert.equal(headers["X-Request-ID"], reqId);
    assert.equal(typeof assistantController.ask, "function");
    assert.equal(typeof workflowController.createWorkflow, "function");

    doc.status = "failed";
    doc.currentStepIndex = 1;
    const wfSvc = new WorkflowService();
    await wfSvc.retryWorkflow(userId, wfId, { requestId: `${reqId}-retry` });
    const retryEvt = recordedEvents.find((e) => e.type === "workflow.step.retrying");
    assert.equal(retryEvt.metadata.requestId, `${reqId}-retry`);

    // Verify WorkflowRecoveryService propagates workflow requestId
    doc.status = "running";
    doc.steps[1].retryCount = 0;
    doc.steps[1].maxRetries = 2;
    doc.heartbeatAt = new Date(Date.now() - 10 * 60 * 1000);
    const origFind = Workflow.find;
    Workflow.find = async () => [doc];
    try {
      const recovery = new WorkflowRecoveryService();
      await recovery.recoverStaleWorkflows({ staleThresholdMs: 60_000 });
      const recEvt = recordedEvents.find((e) => e.type === "workflow.recovered");
      assert.equal(recEvt.metadata.requestId, reqId);
    } finally {
      Workflow.find = origFind;
    }
  } finally {
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 3.8: Secret scrubbing and log sanitization redact JWTs, API keys, Bearer tokens, and raw prompts/resumes", async () => {
  const evt = await WorkflowEvent.record({
    workflowId: "wf_scrub_1",
    userId: "507f1f77bcf86cd799439011",
    type: "workflow.failed",
    payload: {
      apiKey: "secret-api-key",
      token: "my-secret-token",
      extractedText: "Candidate full resume text",
      error: "Failed with Bearer abc.def.ghi and key sk-or-v1-1234567890abcdef and jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig12345",
    },
    metadata: {
      requestId: "req-safe-1",
      authorization: "Bearer should-be-redacted",
    },
  });

  assert.equal(evt.payload.apiKey, "[REDACTED]");
  assert.equal(evt.payload.token, "[REDACTED]");
  assert.equal(evt.payload.extractedText, "[REDACTED]");
  assert.equal(evt.metadata.authorization, "[REDACTED]");
  assert.equal(evt.metadata.requestId, "req-safe-1");
  assert.ok(!evt.payload.error.includes("abc.def.ghi"));
  assert.ok(!evt.payload.error.includes("sk-or-v1-1234567890abcdef"));
  assert.ok(!evt.payload.error.includes("eyJhbGciOiJIUzI1NiJ9"));

  const sanitizedMeta = sanitizeLogMeta({
    requestId: "req-1",
    prompt: "Confidential prompt",
    resumeText: "Private resume",
    jwt: "eyJhbGciOiJIUzI1NiJ9.a.b",
    nested: { message: sanitizeLogMessage("Auth: Bearer secretToken123") },
  });
  assert.equal(sanitizedMeta.requestId, "req-1");
  assert.equal(sanitizedMeta.prompt, "[REDACTED]");
  assert.equal(sanitizedMeta.resumeText, "[REDACTED]");
  assert.equal(sanitizedMeta.jwt, "[REDACTED]");
  assert.equal(sanitizedMeta.nested.message, "Auth: Bearer [REDACTED]");
});
