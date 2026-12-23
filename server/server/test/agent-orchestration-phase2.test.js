"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("crypto");

const {
  agentRegistry,
  AgentRegistry,
  AgentOrchestrator,
  AGENTS,
  toolRegistry,
  ToolRegistry,
  compactArtifactForPersistence,
  createArtifactStore,
  createCareerContextSnapshot,
  resolveStepHandoff,
} = require("../agent");
const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const { WorkflowWorker, WorkflowRecoveryService, workflowService } = require("../workflows");
const { careerContextService } = require("../services/career/careerContext.service");
const { jobSearchService } = require("../services/jobs/jobSearch.service");
const { resumeRepository } = require("../repositories/resume.repository");
const { jobApplicationService } = require("../services/jobs/jobApplication.service");
const { agentSettingsService } = require("../services/career/agentSettings.service");

function makeFakeCareerContext(userId, version = 1, extra = {}) {
  return {
    userId: String(userId),
    careerGoal: "Backend Python Engineer",
    targetRole: "Backend Python Engineer",
    targetRoleSource: "profile",
    profile: {
      exists: true,
      personal: { name: "Teja Candidate", location: "Hyderabad" },
      skills: ["Python", "SQL", "FastAPI"],
      links: { github: "https://github.com/teja", linkedin: null, portfolio: null },
      careerGoal: "Backend Python Engineer",
      targetRole: "Backend Python Engineer",
      targetRoleSource: "profile",
    },
    resume: {
      exists: true,
      id: "507f1f77bcf86cd799439022",
      documentId: "doc-res-1",
      title: "Backend Resume",
      version,
      ats: { score: 82, targetRole: "Backend Python Engineer" },
    },
    jobs: { count: 0, items: [] },
    declaredEvidence: { skills: ["Python", "SQL", "FastAPI"], targetRole: "Backend Python Engineer" },
    verifiedEvidence: { github: null, linkedin: null, portfolio: null },
    performance: {
      practice: { available: false, score: null, attempts: 0, details: { largeBlob: "x".repeat(500) } },
      interview: { available: false, score: null, attempts: 0 },
      coding: { available: false, score: null, attempts: 0 },
      learning: { available: false, score: null, attempts: 0 },
      communication: { available: false, score: null, attempts: 0 },
    },
    practice: { available: false, score: null, attempts: 0 },
    interview: { available: false, score: null, attempts: 0 },
    coding: { available: false, score: null, attempts: 0 },
    learning: { available: false, score: null, attempts: 0 },
    communication: { available: false, score: null, attempts: 0 },
    evidenceGraph: { giantNodes: Array(50).fill("node") },
    completeness: { completed: 5, total: 6, percentage: 83 },
    snapshotVersion: version,
    ...extra,
  };
}

test("Phase 2.1: One CareerContextService.getContext call per orchestration run across multiple tools", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let contextLoadCount = 0;

  const origGetContext = careerContextService.getContext;
  const origGetLatestResume = resumeRepository.getLatestResume;

  careerContextService.getContext = async (uid) => {
    contextLoadCount += 1;
    return makeFakeCareerContext(uid, contextLoadCount);
  };
  resumeRepository.getLatestResume = async () => ({
    _id: "507f1f77bcf86cd799439022",
    userId,
    parsedData: { skills: ["Python", "Docker"] },
  });

  try {
    const router = {
      classify: () => ({
        intent: "profile_compound_workflow",
        agent: AGENTS.CAREER,
        agentName: "Career Agent",
        confidence: 0.95,
        reasoning: "Multi-step context reuse check",
        executionPlan: [
          { step: 1, tool: "career_context", description: "Load career context" },
          { step: 2, tool: "career_intelligence", description: "Analyze readiness and skill gaps" },
        ],
      }),
    };

    const orchestrator = new AgentOrchestrator({
      router,
      registry: agentRegistry,
      tools: toolRegistry,
      ai: { generate: async () => "Grounded career synthesis." },
    });

    const out = await orchestrator.orchestrate({
      userId,
      question: "Check my profile and analyze my skill gaps",
    });

    assert.equal(contextLoadCount, 1, "CareerContextService.getContext must be loaded at most once per run");
    assert.equal(out.stepResults.length, 2);
    assert.equal(out.stepResults[0].status, "success");
    assert.equal(out.stepResults[1].status, "success");
    assert.equal(out.stepResults[0].data.snapshotVersion, 1);
  } finally {
    careerContextService.getContext = origGetContext;
    resumeRepository.getLatestResume = origGetLatestResume;
  }
});

test("Phase 2.2: Separate requests never share snapshots and cross-user context access is forbidden", async () => {
  const userA = "507f1f77bcf86cd799439011";
  const userB = "507f1f77bcf86cd799439099";
  let versionCounter = 0;

  const mockCareerContext = {
    getContext: async (uid) => {
      versionCounter += 1;
      return makeFakeCareerContext(uid, versionCounter);
    },
  };

  const router = {
    classify: () => ({
      intent: "career_readiness",
      agent: AGENTS.CAREER,
      agentName: "Career Agent",
      confidence: 0.95,
      executionPlan: [{ step: 1, tool: "career_context", description: "Get snapshot" }],
    }),
  };

  const orchestrator = new AgentOrchestrator({
    router,
    registry: agentRegistry,
    tools: toolRegistry,
    careerContext: mockCareerContext,
    ai: { generate: async () => "Done" },
  });

  const run1 = await orchestrator.orchestrate({ userId: userA, question: "My career status" });
  const run2 = await orchestrator.orchestrate({ userId: userA, question: "My career status again" });
  const runB = await orchestrator.orchestrate({ userId: userB, question: "User B career status" });

  assert.equal(run1.stepResults[0].data.snapshotVersion, 1);
  assert.equal(run2.stepResults[0].data.snapshotVersion, 2, "Separate requests must not reuse stale snapshot");
  assert.equal(runB.stepResults[0].data.userId, userB);
  assert.equal(runB.stepResults[0].data.snapshotVersion, 3);

  // Direct cross-user access against a run snapshot must throw 403
  const snapA = createCareerContextSnapshot({
    userId: userA,
    loadContext: async (uid) => makeFakeCareerContext(uid, 1),
  });
  await assert.rejects(
    async () => snapA.get(userB),
    (err) => err.code === "CROSS_USER_CONTEXT_FORBIDDEN" && err.statusCode === 403
  );
});

test("Phase 2.3: job_search output reaches job_matching without repeating search and honors valid empty search", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let searchCalls = 0;

  const origSearch = jobSearchService.search;
  const origGetContext = careerContextService.getContext;
  const origGetLatestResume = resumeRepository.getLatestResume;

  careerContextService.getContext = async (uid) => makeFakeCareerContext(uid, 1);
  resumeRepository.getLatestResume = async () => ({
    _id: "507f1f77bcf86cd799439022",
    userId,
    parsedData: { skills: ["Python", "SQL"] },
  });

  try {
    // Case A: Non-empty job_search flows directly into job_matching
    jobSearchService.search = async () => {
      searchCalls += 1;
      return {
        total: 1,
        jobs: [
          {
            id: "ext-job-42",
            title: "Backend Python Engineer",
            company: { display_name: "Calpion" },
            location: { display_name: "Hyderabad" },
            description: "Looking for Python and SQL developer.",
            redirect_url: "https://example.com/jobs/42",
          },
        ],
      };
    };

    const router = {
      classify: () => ({
        intent: "compound_search_and_skill_gap",
        agent: AGENTS.JOB_MATCHING,
        agentName: "Job Matching Agent",
        confidence: 0.96,
        executionPlan: [
          { step: 1, tool: "job_search", description: "Search jobs" },
          { step: 2, tool: "job_matching", description: "Match upstream jobs" },
        ],
      }),
    };

    const orchestrator = new AgentOrchestrator({
      router,
      registry: agentRegistry,
      tools: toolRegistry,
      ai: { generate: async () => "Matched jobs summary." },
    });

    const resA = await orchestrator.orchestrate({
      userId,
      question: "Find Backend Python Engineer jobs and match my skills",
    });

    assert.equal(searchCalls, 1, "job_matching must not repeat job_search");
    assert.equal(resA.stepResults[0].status, "success");
    assert.equal(resA.stepResults[1].status, "success");
    assert.equal(resA.stepResults[1].data.matchedCount, 1);
    assert.equal(resA.stepResults[1].data.results[0].jobId, "ext-job-42");
    assert.equal(resA.stepResults[1].data.results[0].company, "Calpion");
    assert.ok(Number.isFinite(resA.stepResults[1].data.results[0].score));

    // Case B: Valid empty job_search -> job_matching succeeds with 0 matches and emptyUpstream flag
    jobSearchService.search = async () => {
      searchCalls += 1;
      return { total: 0, jobs: [] };
    };

    const resB = await orchestrator.orchestrate({
      userId,
      question: "Find Underwater Basket Weaver jobs and match",
    });

    assert.equal(searchCalls, 2, "Must only call job_search once per run");
    assert.equal(resB.stepResults[1].status, "success");
    assert.equal(resB.stepResults[1].data.matchedCount, 0);
    assert.equal(resB.stepResults[1].data.emptyUpstream, true);
  } finally {
    jobSearchService.search = origSearch;
    careerContextService.getContext = origGetContext;
    resumeRepository.getLatestResume = origGetLatestResume;
  }
});

test("Phase 2.4: career_intelligence skill gaps reach learning_resources and targetRole fallback runs only when gaps are empty", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let mockGaps = [{ skill: "Docker", priority: "HIGH" }, { skill: "Kubernetes", priority: "MEDIUM" }];
  let mockTargetRole = "Cloud Backend Engineer";

  const fakeTools = new ToolRegistry([]);
  fakeTools.register({
    id: "career_intelligence",
    name: "Analyze Career Readiness",
    owningAgent: AGENTS.CAREER,
    execute: async () => ({
      userId,
      targetRole: mockTargetRole,
      analysis: {
        topSkillGaps: mockGaps,
        skillGaps: mockGaps,
      },
    }),
  });
  fakeTools.register(toolRegistry.get("learning_resources"));

  const router = {
    classify: () => ({
      intent: "profile_compound_workflow",
      agent: AGENTS.LEARNING,
      agentName: "Learning Agent",
      confidence: 0.95,
      executionPlan: [
        { step: 1, tool: "career_intelligence" },
        { step: 2, tool: "learning_resources" },
      ],
    }),
  };

  const testAgents = new AgentRegistry([]);
  testAgents.register({
    id: AGENTS.LEARNING,
    name: "Learning Test Agent",
    allowedTools: ["career_intelligence", "learning_resources"],
  });

  const orchestrator = new AgentOrchestrator({
    router,
    registry: testAgents,
    tools: fakeTools,
    ai: { generate: async () => "Learning plan ready." },
  });

  // Case A: Verified skill gaps exist -> use verified gaps, not targetRole
  const resWithGaps = await orchestrator.orchestrate({
    userId,
    question: "Analyze gaps and suggest learning resources",
  });
  assert.equal(resWithGaps.stepResults[1].status, "success");
  assert.deepEqual(resWithGaps.stepResults[1].data.skills, ["Docker", "Kubernetes"]);
  assert.equal(resWithGaps.stepResults[1].data.usedTargetRoleFallback, false);
  assert.ok(resWithGaps.stepResults[1].data.resourcesCount > 0);

  // Case B: Verified skill gaps are genuinely empty -> fall back to targetRole
  mockGaps = [];
  const resEmptyGaps = await orchestrator.orchestrate({
    userId,
    question: "Analyze gaps and suggest learning resources",
  });
  assert.equal(resEmptyGaps.stepResults[1].status, "success");
  assert.deepEqual(resEmptyGaps.stepResults[1].data.skills, ["Cloud Backend Engineer"]);
  assert.equal(resEmptyGaps.stepResults[1].data.usedTargetRoleFallback, true);

  // Case C: Both gaps and targetRole empty -> honest empty result without fabrication
  mockTargetRole = null;
  const resNothing = await orchestrator.orchestrate({
    userId,
    question: "Analyze gaps and suggest learning resources",
  });
  assert.equal(resNothing.stepResults[1].status, "success");
  assert.equal(resNothing.stepResults[1].data.resourcesCount, 0);
  assert.deepEqual(resNothing.stepResults[1].data.skills, []);
});

test("Phase 2.5: job_matching output reaches application_prepare, ignores client matchScore, enforces server threshold & approval", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let seenJobArg = null;
  let seenSettings = { autonomyLevel: "autonomous", minMatchScore: 75, permissions: { prepare_applications: "APPROVAL_REQUIRED" } };

  const origPrepare = jobApplicationService.prepareApplication;
  const origGetSettings = agentSettingsService.getSettings;

  agentSettingsService.getSettings = async () => seenSettings;
  jobApplicationService.prepareApplication = async (params) => {
    seenJobArg = params.job;
    return {
      applicationId: "app-draft-1",
      status: "ready_for_review",
      job: params.job,
      match: { score: 88 },
    };
  };

  try {
    let upstreamScore = 40; // Below server minMatchScore 75
    const testTools = new ToolRegistry([]);
    testTools.register({
      id: "job_matching",
      name: "Match Jobs",
      owningAgent: AGENTS.JOB_MATCHING,
      execute: async () => ({
        matchedCount: 1,
        results: [
          {
            jobId: "real-job-77",
            title: "Staff Python Architect",
            company: "Calpion Inc",
            location: "Remote",
            description: "Build distributed Python agents.",
            score: upstreamScore,
            matchScore: upstreamScore,
            status: "calculated",
            eligible: true,
          },
        ],
      }),
    });
    testTools.register(toolRegistry.get("application_prepare"));

    const testAgents = new AgentRegistry([]);
    testAgents.register({
      id: AGENTS.APPLICATION,
      name: "Application Agent",
      allowedTools: ["job_matching", "application_prepare"],
    });

    const orchestrator = new AgentOrchestrator({
      router: {
        classify: () => ({
          intent: "match_and_apply",
          agent: AGENTS.APPLICATION,
          agentName: "Application Agent",
          confidence: 0.95,
          requiresApproval: true,
          executionPlan: [
            { step: 1, tool: "job_matching" },
            { step: 2, tool: "application_prepare" },
          ],
        }),
      },
      registry: testAgents,
      tools: testTools,
      ai: { generate: async () => "Application drafted." },
    });

    // Attempt with spoofed client matchScore: 99 when server-computed score is 40 (< 75)
    const blockedRes = await orchestrator.orchestrate({
      userId,
      question: "Match and prepare application",
      userContext: { matchScore: 99, score: 100 },
    });
    assert.equal(blockedRes.stepResults[1].status, "failed");
    assert.equal(blockedRes.stepResults[1].code, "MATCH_THRESHOLD_NOT_MET");
    assert.equal(seenJobArg, null, "prepareApplication must not execute when server threshold fails");

    // Server score 88 >= 75 passes, strips client spoofed score, and preserves approval flag
    upstreamScore = 88;
    const okRes = await orchestrator.orchestrate({
      userId,
      question: "Match and prepare application",
      userContext: { matchScore: 100, job: { matchScore: 100 } },
    });
    assert.equal(okRes.requiresApproval, true);
    assert.equal(okRes.stepResults[1].status, "success");
    assert.equal(okRes.stepResults[1].data.status, "ready_for_review");
    assert.equal(okRes.stepResults[1].data.requiresApproval, true);
    assert.equal(seenJobArg.id, "real-job-77");
    assert.equal(seenJobArg.company, "Calpion Inc");
    assert.equal(seenJobArg.matchScore, undefined, "Client matchScore must never survive onto prepared job");
  } finally {
    jobApplicationService.prepareApplication = origPrepare;
    agentSettingsService.getSettings = origGetSettings;
  }
});

test("Phase 2.6: Missing and malformed upstream outputs never allow downstream steps to succeed", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let downstreamCalls = 0;

  let mode = "failed_search";
  const testTools = new ToolRegistry([]);
  testTools.register({
    id: "job_search",
    name: "Search Jobs",
    owningAgent: AGENTS.JOBS,
    execute: async () => {
      if (mode === "failed_search") throw new Error("Adzuna rate limit 429");
      if (mode === "malformed_non_array") return { jobs: "bad-string" };
      return { jobs: [{ title: "" }] };
    },
  });
  testTools.register({
    id: "job_matching",
    name: "Match Jobs",
    owningAgent: AGENTS.JOB_MATCHING,
    execute: async () => {
      downstreamCalls += 1;
      return { matchedCount: 1, results: [{ title: "Fake" }] };
    },
  });

  const testAgents = new AgentRegistry([]);
  testAgents.register({
    id: AGENTS.JOB_MATCHING,
    name: "Matching Agent",
    allowedTools: ["job_search", "job_matching"],
  });

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "compound_search_and_skill_gap",
        agent: AGENTS.JOB_MATCHING,
        agentName: "Matching Agent",
        confidence: 0.9,
        executionPlan: [
          { step: 1, tool: "job_search" },
          { step: 2, tool: "job_matching", dependsOn: ["job_search"] },
        ],
      }),
    },
    registry: testAgents,
    tools: testTools,
    ai: { generate: async () => "Summary" },
  });

  for (const [m, expectedStep1Status, expectedStep2Codes] of [
    ["failed_search", "failed", ["MISSING_UPSTREAM_DEPENDENCY"]],
    ["malformed_non_array", "failed", ["MISSING_UPSTREAM_DEPENDENCY", "INVALID_HANDOFF_PAYLOAD"]],
    ["malformed_entry", "failed", ["MISSING_UPSTREAM_DEPENDENCY", "INVALID_HANDOFF_PAYLOAD"]],
  ]) {
    mode = m;
    const out = await orchestrator.orchestrate({ userId, question: "Search and match" });
    assert.equal(out.stepResults[0].status, expectedStep1Status, `Mode '${m}' must reject malformed upstream step 1`);
    assert.equal(out.stepResults[1].status, "failed", `Mode '${m}' must fail downstream step`);
    assert.ok(expectedStep2Codes.includes(out.stepResults[1].code), `Unexpected code: ${out.stepResults[1].code}`);
  }
  assert.equal(downstreamCalls, 0, "Downstream job_matching must never execute on missing/malformed upstream");
});

test("Phase 2.7: Cross-user resume and artifact references are rejected cleanly", async () => {
  const ownerA = "507f1f77bcf86cd799439011";
  const attackerB = "507f1f77bcf86cd799439099";
  const foreignResumeId = "507f1f77bcf86cd799439055";

  const origFindById = resumeRepository.findById;
  const origGetLatest = resumeRepository.getLatestResume;
  resumeRepository.findById = async (id, uid) => (String(uid) === ownerA && id === foreignResumeId ? { _id: foreignResumeId, userId: ownerA } : null);
  resumeRepository.getLatestResume = async () => ({ _id: "res-b", userId: attackerB, parsedData: { skills: ["Java"] } });

  try {
    // 1. Direct resume_analysis tool must reject foreign resumeId instead of falling back to attacker's latest
    const resumeTool = toolRegistry.get("resume_analysis");
    await assert.rejects(
      async () => resumeTool.execute({ userId: attackerB, args: { resumeId: foreignResumeId } }),
      (err) => err.statusCode === 403 && err.code === "UNAUTHORIZED_RESUME_ACCESS"
    );

    // 2. Artifact store rejects cross-user artifact registration & resolveStepHandoff rejects foreign artifact
    const storeB = createArtifactStore({ userId: attackerB });
    assert.throws(
      () => storeB.recordSuccess({ stepId: "s1", stepIndex: 0, tool: "resume_analysis", data: { hasResume: true, resumeId: foreignResumeId, userId: ownerA } }),
      (err) => err.code === "CROSS_USER_ARTIFACT_FORBIDDEN" && err.statusCode === 403
    );

    // Direct tampering check via custom artifact store containing foreign resume_analysis userId
    const tamperedStore = {
      getByTool: (t) => (t === "resume_analysis" ? { status: "completed", data: { hasResume: true, resumeId: foreignResumeId, userId: ownerA } } : null),
      getByStepId: () => null,
      getByType: () => null,
      getFailure: () => null,
      toPriorOutputsMap: () => ({}),
    };
    const handoffRes = await resolveStepHandoff({
      step: { tool: "job_matching" },
      stepIndex: 1,
      planSteps: [{ tool: "resume_analysis" }, { tool: "job_matching" }],
      artifactStore: tamperedStore,
      userId: attackerB,
    });
    assert.equal(handoffRes.ok, false);
    assert.equal(handoffRes.code, "CROSS_USER_ARTIFACT_FORBIDDEN");
  } finally {
    resumeRepository.findById = origFindById;
    resumeRepository.getLatestResume = origGetLatest;
  }
});

test("Phase 2.8 & 2.9: WorkflowWorker reuses CareerContext, resolves handoffs, compacts outputs, and does not duplicate upstream work on retry/recovery", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const wfId = `wf_phase2_${randomUUID().slice(0, 6)}`;
  let contextLoads = 0;
  let searchExecutions = 0;
  let matchAttempts = 0;

  const customTools = new ToolRegistry([]);
  customTools.register({
    id: "career_context",
    name: "Get Career Context",
    owningAgent: AGENTS.CAREER,
    execute: async ({ userId: uid, context }) => context.getCareerContext(uid),
  });
  customTools.register({
    id: "job_search",
    name: "Search Jobs",
    owningAgent: AGENTS.JOBS,
    execute: async () => {
      searchExecutions += 1;
      return {
        query: "Python Engineer",
        count: 1,
        jobs: [{ id: "j-101", title: "Python Engineer", company: "Calpion", description: "Python & SQL", requiredSkills: ["Python", "SQL"] }],
      };
    },
  });
  customTools.register({
    id: "job_matching",
    name: "Match Jobs",
    owningAgent: AGENTS.JOB_MATCHING,
    execute: async ({ userId: uid, args, context }) => {
      matchAttempts += 1;
      const ctx = await context.getCareerContext(uid);
      assert.equal(context.handoff.sourceTool, "job_search");
      assert.equal(args.jobs.length, 1);
      assert.equal(args.jobs[0].id, "j-101");
      if (matchAttempts === 1) {
        throw new Error("Transient matching error");
      }
      return {
        matchedCount: 1,
        results: [{ jobId: args.jobs[0].id, title: args.jobs[0].title, score: ctx.profile.skills.includes("Python") ? 90 : 40 }],
      };
    },
  });

  const customAgents = new AgentRegistry([]);
  customAgents.register({ id: AGENTS.CAREER, name: "Career", allowedTools: ["career_context"] });
  customAgents.register({ id: AGENTS.JOBS, name: "Jobs", allowedTools: ["job_search"] });
  customAgents.register({ id: AGENTS.JOB_MATCHING, name: "Matching", allowedTools: ["job_matching"] });

  const doc = {
    workflowId: wfId,
    userId,
    title: "Phase 2 Handoff & Retry Flow",
    type: "job_search_and_match",
    status: "queued",
    currentStepIndex: 0,
    steps: [
      { stepId: "s1", name: "Context", tool: "career_context", agent: AGENTS.CAREER, status: "pending", retryCount: 0, maxRetries: 0, params: {} },
      { stepId: "s2", name: "Search", tool: "job_search", agent: AGENTS.JOBS, status: "pending", retryCount: 0, maxRetries: 0, params: {} },
      { stepId: "s3", name: "Match", tool: "job_matching", agent: AGENTS.JOB_MATCHING, status: "pending", retryCount: 0, maxRetries: 0, params: {} },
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
    const worker = new WorkflowWorker({
      registry: customTools,
      agents: customAgents,
      careerContext: {
        getContext: async (uid) => {
          contextLoads += 1;
          return makeFakeCareerContext(uid, 1);
        },
      },
    });

    // Run 1: s1 (career_context) and s2 (job_search) succeed; s3 (job_matching) fails on attempt 1
    const firstRun = await worker.processWorkflow(wfId);
    assert.equal(firstRun.status, "failed");
    assert.equal(contextLoads, 1, "Initial run must load CareerContext once");
    assert.equal(searchExecutions, 1);
    assert.equal(doc.steps[0].status, "completed");
    assert.equal(doc.steps[1].status, "completed");
    assert.equal(doc.steps[2].status, "failed");
    // Compacted persistence verification: heavy evidenceGraph and performance.details must not bloat saved workflow output
    assert.equal(doc.steps[0].result.evidenceGraph, undefined);
    assert.equal(doc.steps[0].result.performance.practice.details, undefined);

    // Retry + Recovery: reset via retryWorkflow, then simulate stale worker requiring recovery -> upstream s1 & s2 must NOT re-run
    await workflowService.retryWorkflow(userId, wfId);
    assert.equal(doc.status, "queued");
    doc.steps[2].maxRetries = 2;
    doc.status = "running";
    doc.heartbeatAt = new Date(Date.now() - 10 * 60 * 1000);
    const recovery = new WorkflowRecoveryService();
    const rec = await recovery.recoverStaleWorkflows({ staleThresholdMs: 60_000 });
    assert.equal(rec.recoveredCount, 1);
    assert.equal(rec.recovered[0].action, "requeued");
    assert.equal(doc.status, "queued");

    const secondRun = await worker.processWorkflow(wfId);
    assert.equal(secondRun.status, "completed");
    assert.equal(searchExecutions, 1, "Completed upstream job_search must not duplicate on retry/recovery");
    assert.equal(matchAttempts, 2);
    assert.equal(doc.steps[2].result.results[0].score, 90);

    // Verify resume_analysis compaction drops raw extractedText/rawText
    const compactedResume = compactArtifactForPersistence("resume_analysis", {
      hasResume: true,
      resumeId: "res-1",
      documentId: "doc-1",
      atsScore: 85,
      skills: ["Python"],
      extractedText: "VERY LARGE TEXT ".repeat(100),
    });
    assert.equal(compactedResume.extractedText, undefined);
    assert.equal(compactedResume.resumeId, "res-1");
    assert.equal(compactedResume.documentId, "doc-1");
  } finally {
    Workflow.find = origFind;
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});

test("Phase 5 regression: WorkflowWorker marks Mixed output modified so step outputs and provenance persist across save/reload and recovery", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const wfId = `wf_output_persist_${randomUUID().slice(0, 6)}`;

  const customTools = new ToolRegistry([]);
  customTools.register({
    id: "career_context",
    name: "Get Career Context",
    owningAgent: AGENTS.CAREER,
    execute: async ({ userId: uid }) => makeFakeCareerContext(uid, 1),
  });
  customTools.register({
    id: "job_search",
    name: "Search Jobs",
    owningAgent: AGENTS.JOBS,
    execute: async () => ({
      query: "Python Engineer",
      count: 1,
      jobs: [{ id: "j-202", title: "Python Engineer", company: "Calpion", description: "Python" }],
    }),
  });

  const customAgents = new AgentRegistry([]);
  customAgents.register({ id: AGENTS.CAREER, name: "Career", allowedTools: ["career_context"] });
  customAgents.register({ id: AGENTS.JOBS, name: "Jobs", allowedTools: ["job_search"] });

  const baseDoc = new Workflow({
    workflowId: wfId,
    userId,
    title: "Mixed Output Persistence Check",
    type: "job_search_and_match",
    status: "queued",
    currentStepIndex: 0,
    steps: [
      { stepId: "step_1_context", name: "Context", tool: "career_context", agent: AGENTS.CAREER, status: "pending", maxRetries: 0, params: {} },
      { stepId: "step_2_search", name: "Search", tool: "job_search", agent: AGENTS.JOBS, status: "pending", maxRetries: 0, params: {} },
    ],
    output: {},
  });

  // Hydrate as a persisted Mongoose document (isNew === false) and honor modifiedPaths() strictly on save()
  let storedSnapshot = JSON.parse(JSON.stringify(baseDoc.toObject({ depopulate: true })));
  const realDoc = Workflow.hydrate(JSON.parse(JSON.stringify(storedSnapshot)));
  let sawOutputModifiedOnSave = false;

  const attachDirtyAwareSave = (doc) => {
    doc.save = async function () {
      const dirty = this.modifiedPaths();
      if (dirty.includes("output")) {
        sawOutputModifiedOnSave = true;
      }
      const raw = JSON.parse(JSON.stringify(this.toObject({ depopulate: true })));
      for (const pathKey of dirty) {
        const topKey = pathKey.split(".")[0];
        storedSnapshot[topKey] = raw[topKey];
      }
      this.$__.activePaths.clear("modify");
      for (const sub of this.steps || []) {
        sub.$__?.activePaths?.clear("modify");
      }
      return this;
    };
    return doc;
  };
  attachDirtyAwareSave(realDoc);

  const origFindOne = Workflow.findOne;
  const origRecord = WorkflowEvent.record;
  let activeDoc = realDoc;
  Workflow.findOne = async () => activeDoc;
  WorkflowEvent.record = async () => ({});

  try {
    const worker = new WorkflowWorker({
      registry: customTools,
      agents: customAgents,
      careerContext: { getContext: async (uid) => makeFakeCareerContext(uid, 1) },
    });

    const runRes = await worker.processWorkflow(wfId);
    assert.equal(runRes.status, "completed");
    assert.equal(sawOutputModifiedOnSave, true, "WorkflowWorker must mark Mixed output field modified before saving");

    // Reload from stored snapshot via Workflow.hydrate
    const reloaded = Workflow.hydrate(JSON.parse(JSON.stringify(storedSnapshot)));
    assert.equal(reloaded.status, "completed");
    assert.ok(reloaded.output.career_context, "Top-level output must retain career_context tool key");
    assert.ok(reloaded.output.step_1_context, "Top-level output must retain step_1_context key");
    assert.ok(reloaded.output.job_search, "Top-level output must retain job_search tool key");
    assert.ok(reloaded.output.step_2_search, "Top-level output must retain step_2_search key");
    assert.equal(reloaded.output.job_search.count, 1);
    assert.equal(reloaded.steps[0].result.targetRole, "Backend Python Engineer");
    assert.equal(reloaded.steps[1].result.jobs[0].id, "j-202");
    assert.equal(reloaded.steps[1].provenance.tool, "job_search");

    // Verify recovery path also backfills empty Mixed output from completed step.result and marks modified
    const legacyBase = new Workflow({
      workflowId: `${wfId}_legacy`,
      userId,
      title: "Legacy Empty Output Recovery",
      type: "job_search_and_match",
      status: "queued",
      currentStepIndex: 0,
      steps: [
        {
          stepId: "step_1_context",
          name: "Context",
          tool: "career_context",
          agent: AGENTS.CAREER,
          status: "completed",
          result: { userId, targetRole: "Recovered Role" },
          provenance: { tool: "career_context", agentId: AGENTS.CAREER },
        },
        {
          stepId: "step_2_search",
          name: "Search",
          tool: "job_search",
          agent: AGENTS.JOBS,
          status: "pending",
          maxRetries: 0,
        },
      ],
      output: {},
    });
    storedSnapshot = JSON.parse(JSON.stringify(legacyBase.toObject({ depopulate: true })));
    const legacyWf = Workflow.hydrate(JSON.parse(JSON.stringify(storedSnapshot)));
    attachDirtyAwareSave(legacyWf);
    activeDoc = legacyWf;

    const recoveredRun = await worker.processWorkflow(`${wfId}_legacy`);
    assert.equal(recoveredRun.status, "completed");
    const reloadedLegacy = Workflow.hydrate(JSON.parse(JSON.stringify(storedSnapshot)));
    assert.equal(reloadedLegacy.output.career_context.targetRole, "Recovered Role");
    assert.equal(reloadedLegacy.output.step_1_context.targetRole, "Recovered Role");
    assert.equal(reloadedLegacy.output.job_search.count, 1);
  } finally {
    Workflow.findOne = origFindOne;
    WorkflowEvent.record = origRecord;
  }
});
