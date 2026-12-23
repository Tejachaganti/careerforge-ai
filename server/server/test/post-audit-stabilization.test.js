"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const Profile = require("../models/Profile");
const profileController = require("../controllers/profileController");
const codingController = require("../controllers/codingController");
const { codingProblemService } = require("../services/coding/codingProblem.service");
const resumeIntelligenceController = require("../controllers/resumeIntelligenceController");
const { resumeIntelligenceService } = require("../services/resume/resumeIntelligence.service");
const { JobTrackingService } = require("../services/jobs/jobTracking.service");
const { JobAgentService } = require("../services/jobs/jobAgent.service");
const { AgentRouter, agentRouter } = require("../agent/agent.router");
const { AgentOrchestrator } = require("../agent/agent.orchestrator");
const { AGENTS, agentRegistry } = require("../agent/agent.registry");

function createResRecorder() {
  const headers = {};
  const recorder = {
    statusCode: 200,
    headers,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
  return recorder;
}

test("Stabilization P3.1: Profile model includes targetRole and saveProfile strips mass-assignment fields [MOCKED DB]", async () => {
  assert.ok(Profile.schema.path("targetRole"), "Profile schema must define targetRole");

  const origFindOneAndUpdate = Profile.findOneAndUpdate;
  let capturedFilter = null;
  let capturedUpdate = null;
  let capturedOpts = null;

  Profile.findOneAndUpdate = async (filter, update, opts) => {
    capturedFilter = filter;
    capturedUpdate = update;
    capturedOpts = opts;
    return { userId: filter.userId, ...(update.$set || {}) };
  };

  try {
    const req = {
      user: { _id: "user-p3-1" },
      body: {
        fullName: "Teja Chaganti",
        targetRole: "Backend AI Engineer",
        skills: ["Node.js", "Python"],
        userId: "attacker-id",
        role: "admin",
        _id: "000000000000000000000000",
        __v: 99,
      },
    };
    const res = createResRecorder();

    await profileController.saveProfile(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(capturedFilter, { userId: "user-p3-1" });
    assert.equal(capturedUpdate.$set.userId, "user-p3-1");
    assert.equal(capturedUpdate.$set.targetRole, "Backend AI Engineer");
    assert.equal(capturedUpdate.$set.skills, "Node.js, Python");
    assert.equal(capturedUpdate.$set.role, undefined);
    assert.equal(capturedUpdate.$set._id, undefined);
    assert.equal(capturedUpdate.$set.__v, undefined);
    assert.equal(capturedOpts.runValidators, true);
  } finally {
    Profile.findOneAndUpdate = origFindOneAndUpdate;
  }
});

test("Stabilization P3.2: Custom Coding Problem controller allowlists fields and injects owner userId [MOCKED SERVICE]", async () => {
  const origCreate = codingProblemService.createCustomProblem;
  let receivedArgs = null;

  codingProblemService.createCustomProblem = async (args) => {
    receivedArgs = args;
    return { _id: "prob-1", ...args, isCustom: true };
  };

  try {
    const req = {
      user: { _id: "coder-123" },
      body: {
        title: "Merge Intervals",
        description: "Merge overlapping intervals.",
        difficulty: "Medium",
        topic: "Arrays",
        supportedLanguages: ["javascript", "python"],
        user: "other-user",
        isCustom: false,
        createdBy: "admin",
        role: "admin",
      },
    };
    const res = createResRecorder();

    await codingController.createCustomProblem(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(receivedArgs.userId, "coder-123");
    assert.equal(receivedArgs.title, "Merge Intervals");
    assert.equal(receivedArgs.user, undefined);
    assert.equal(receivedArgs.isCustom, undefined);
    assert.equal(receivedArgs.createdBy, undefined);
    assert.equal(receivedArgs.role, undefined);
  } finally {
    codingProblemService.createCustomProblem = origCreate;
  }
});

test("Stabilization P3.3: Resume export controller outputs real PDF/DOCX buffers and returns 404 when not owned [MOCKED SERVICE]", async () => {
  const origExport = resumeIntelligenceService.exportImprovedResume;

  try {
    resumeIntelligenceService.exportImprovedResume = async ({ format }) => {
      if (format === "docx") {
        return {
          buffer: Buffer.from("PK\x03\x04mock-docx-zip"),
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          fileName: "Teja_Resume_Improved_Resume.docx",
        };
      }
      return {
        buffer: Buffer.from("%PDF-1.4\n%mock-pdf"),
        mimeType: "application/pdf",
        fileName: "Teja_Resume_Improved_Resume.pdf",
      };
    };

    const pdfRes = createResRecorder();
    await resumeIntelligenceController.exportImproved(
      { user: { _id: "owner-1" }, params: { id: "res-1" }, body: { format: "pdf" }, query: {} },
      pdfRes
    );
    assert.equal(pdfRes.statusCode, 200);
    assert.equal(pdfRes.headers["content-type"], "application/pdf");
    assert.ok(String(pdfRes.headers["content-disposition"]).includes("_Improved_Resume.pdf"));
    assert.ok(pdfRes.body.toString("utf8").startsWith("%PDF-"));

    const docxRes = createResRecorder();
    await resumeIntelligenceController.exportImproved(
      { user: { _id: "owner-1" }, params: { id: "res-1" }, body: { format: "docx" }, query: {} },
      docxRes
    );
    assert.equal(docxRes.statusCode, 200);
    assert.ok(String(docxRes.headers["content-disposition"]).includes("_Improved_Resume.docx"));
    assert.ok(docxRes.body.toString("utf8").startsWith("PK"));

    resumeIntelligenceService.exportImprovedResume = async () => {
      throw new Error("Resume was not found.");
    };
    const notFoundRes = createResRecorder();
    await resumeIntelligenceController.exportImproved(
      { user: { _id: "other-user" }, params: { id: "res-1" }, body: { format: "pdf" }, query: {} },
      notFoundRes
    );
    assert.equal(notFoundRes.statusCode, 404);
  } finally {
    resumeIntelligenceService.exportImprovedResume = origExport;
  }
});

test("Stabilization P3.6: approveApplication preserves valid edited coverLetter and rejects navigation/debug traces [MOCKED REPO]", async () => {
  let savedUpdates = null;
  const mockRepo = {
    async findById(appId, userId) {
      return {
        _id: appId,
        userId,
        status: "ready_for_review",
        job: { title: "Python Developer", company: "Calpion Inc." },
        application: {
          coverLetter: "Original verified cover letter paragraph with Python and FastAPI metrics.",
        },
      };
    },
    async updateStatus(appId, userId, status, extra) {
      savedUpdates = { appId, userId, status, extra };
      return {
        _id: appId,
        userId,
        status,
        application: extra.application || {
          coverLetter: "Original verified cover letter paragraph with Python and FastAPI metrics.",
        },
      };
    },
  };

  const tracking = new JobTrackingService({ repository: mockRepo });

  const approvedEdited = await tracking.approveApplication({
    userId: "user-1",
    applicationId: "app-1",
    coverLetter: "Dear Calpion Hiring Team, Here is my edited professional cover letter referencing FastAPI and LangChain work.",
  });

  assert.equal(approvedEdited.status, "approved");
  assert.match(savedUpdates.extra.application.coverLetter, /edited professional cover letter/i);

  await tracking.approveApplication({
    userId: "user-1",
    applicationId: "app-1",
    coverLetter: "### UI & Navigation Agent\nNavigation Action: Navigating to Cover Letter (/cover-letter)",
  });
  assert.equal(savedUpdates.extra.application, undefined, "Trace output must never overwrite existing coverLetter");
});

test("Stabilization P3.7: JobAgentService passes authenticated userId to resume lookup and blocks cross-user resume access [MOCKED CONTEXT]", async () => {
  let findByIdArgs = null;
  const mockCareerContext = {
    async getContext() {
      return {
        profile: { exists: true },
        careerGoal: "Backend Engineer",
        skills: ["Python"],
        resume: null,
      };
    },
    resumes: {
      async findById(resumeId, userId, options) {
        findByIdArgs = { resumeId, userId, options };
        // Simulate cross-user doc leaked by a broken store to test defense-in-depth check
        return {
          _id: resumeId,
          userId: "other-victim-user",
          parsedData: { skills: { allSkills: ["SecretSkill"] } },
        };
      },
    },
  };

  const jobAgent = new JobAgentService({
    careerContext: mockCareerContext,
    careerIntelligence: { analyze: () => ({ skillGaps: [], readiness: { score: 50 } }) },
    jobSearchService: {},
    jobRankingService: {
      rankSingleJob: ({ job }) => ({
        jobId: job.id,
        title: job.title,
        company: job.company,
        matchScore: 60,
        eligibility: "eligible",
        breakdown: {},
        matchedSkills: [],
        missingSkills: [],
      }),
    },
  });

  const matchResult = await jobAgent.matchJob({
    userId: "attacker-user",
    resumeId: "victim-resume-99",
    role: "Backend Engineer",
    company: "Acme",
    description: "Python backend engineer role.",
  });

  assert.equal(findByIdArgs.resumeId, "victim-resume-99");
  assert.equal(findByIdArgs.userId, "attacker-user");
  assert.deepEqual(findByIdArgs.options, { includeText: true });
  assert.ok(!matchResult.matchedSkills.includes("SecretSkill"));
});

test("Stabilization P4: Agent Router isolates writing from navigation & Orchestrator deduplicates, bounds, allowlists, and gates [UNIT]", async () => {
  // 1. Domain routing verification
  assert.equal(agentRouter.classify("What is my career readiness score?").agent, AGENTS.CAREER);
  assert.equal(agentRouter.classify("Search backend developer jobs in Bangalore").agent, AGENTS.JOBS);
  assert.equal(agentRouter.classify("Best resources to learn SQL").agent, AGENTS.LEARNING);
  assert.equal(
    agentRouter.classify("Write a cover letter for Python Developer at Calpion Inc. Focus on multi-agent orchestration.").agent,
    AGENTS.APPLICATION
  );
  assert.equal(
    agentRouter.classify("Draft a recruiter follow-up email. Open to discussing next steps.").agent,
    AGENTS.APPLICATION
  );

  // 2. Router deduplicates duplicate tool entries in matched rule execution plans
  const dupRuleRouter = new AgentRouter({
    rules: [
      {
        intent: "application_prepare",
        agent: AGENTS.APPLICATION,
        patterns: [/prepare duplicate test/i],
        confidence: 0.99,
        reasoning: "Deduplication test",
        requiresApproval: true,
        tools: ["career_context", "career_context", "application_prepare"],
        plan: [
          { step: 1, tool: "career_context", description: "Load context" },
          { step: 2, tool: "career_context", description: "Duplicate load context" },
          { step: 3, tool: "application_prepare", description: "Prepare gated application" },
        ],
      },
    ],
    registry: agentRegistry,
  });

  // 3. Orchestrator enforces allowlists, bounds, and confirmation gates on routed plans
  let toolExecCount = 0;
  let unallowedExecCount = 0;

  const mockTools = {
    get(id) {
      if (id === "application_prepare") {
        return { id, requiresApproval: true, sideEffect: "approval_required" };
      }
      return { id, requiresApproval: false, sideEffect: "read_only" };
    },
    async executeTool(toolId) {
      if (toolId === "coding_challenges") {
        unallowedExecCount += 1;
        return [];
      }
      toolExecCount += 1;
      return { ok: true, toolId };
    },
  };

  const routed = dupRuleRouter.classify("prepare duplicate test");
  assert.deepEqual(routed.tools, ["career_context", "application_prepare"]);
  assert.equal(routed.executionPlan.length, 2);

  const mockRouter = {
    classify() {
      return {
        ...routed,
        executionPlan: [
          ...routed.executionPlan,
          { step: 3, tool: "coding_challenges", description: "Unauthorized tool probe" },
        ],
      };
    },
  };

  const orchestrator = new AgentOrchestrator({
    router: mockRouter,
    registry: agentRegistry,
    tools: mockTools,
    ai: { async generate() { return "Prepared grounded application summary."; } },
  });

  const out = await orchestrator.orchestrate({
    userId: "user-p4-1",
    question: "Prepare application for Python Developer",
  });

  assert.equal(unallowedExecCount, 0, "Unauthorized coding_challenges tool must never execute");
  assert.equal(toolExecCount, 2, "Duplicate career_context step must be deduplicated and application_prepare executed once");
  assert.deepEqual(out.toolsUsed, ["career_context", "application_prepare"]);
  assert.equal(out.requiresApproval, true, "Consequential application_prepare step must require user confirmation");
});

test("Stabilization R1: AIEngine strips unsupported reasoning param on HTTP 400 and succeeds in 1 bounded retry [MOCKED]", async () => {
  const { AIEngine } = require("../ai/services/aiEngine");
  const { JobAnalysisService } = require("../services/jobs/jobAnalysis.service");
  const fakeClient = {
    maxTokens: 256,
    modelKwargs: {},
    seenModelKwargs: [],
    async invoke() {
      this.seenModelKwargs.push(this.modelKwargs ? { ...this.modelKwargs } : {});
      if (this.modelKwargs && this.modelKwargs.reasoning) {
        const err = new Error("Unknown parameter: reasoning");
        err.status = 400;
        throw err;
      }
      return { content: '{"role":"Backend Engineer"}' };
    },
  };
  const fakeLlmService = {
    config: { model: "test/free", maxTokens: 256, maxPromptTokens: 2000, baseUrl: "https://openrouter.ai/api/v1" },
    initialize() { return fakeClient; },
    getClient() { return fakeClient; },
  };
  const engine = new AIEngine({ llmService: fakeLlmService, embeddingsService: {}, vectorStoreService: {} });
  const text = await engine.generate("Extract role JSON", {
    modelKwargs: { reasoning: { effort: "low" } },
    maxPromptTokens: 2000,
    timeoutMs: 3000,
  });

  assert.equal(text, '{"role":"Backend Engineer"}');
  assert.equal(fakeClient.seenModelKwargs.length, 2, "Must retry once without reasoning kwarg on HTTP 400");
  assert.ok(fakeClient.seenModelKwargs[0].reasoning);
  assert.equal(fakeClient.seenModelKwargs[1].reasoning, undefined);

  // Also confirm JobAnalysisService caches identical jobs cleanly
  let aiCalls = 0;
  const analyzer = new JobAnalysisService({
    ai: {
      async generate() {
        aiCalls += 1;
        return JSON.stringify({ role: "Python Dev", requiredSkills: ["Python", "SQL"] });
      },
    },
  });
  const sampleJob = { id: "cache-job-1", title: "Python Dev", company: "Acme", description: "Python and SQL backend role." };
  const first = await analyzer.analyze(sampleJob);
  const second = await analyzer.analyze(sampleJob);
  assert.equal(aiCalls, 1, "Repeated identical job analysis must be served from cache");
  assert.equal(first.analysisMode, "ai");
  assert.equal(second.analysisMode, "ai");
});

test("Stabilization R2: LearningSessionService tags deterministic fallback provenance honestly [MOCKED]", async () => {
  const { LearningSessionService } = require("../services/learning/learningSession.service");
  let createdDoc = null;
  const fakeModel = {
    async create(doc) {
      createdDoc = doc;
      return { ...doc, _id: "ls-1" };
    },
  };
  const svc = new LearningSessionService({
    ai: { async generate() { return "not valid json"; } },
    sessionModel: fakeModel,
  });
  const out = await svc.startSession({ userId: "u-ls-1", skill: "SQL", level: "intermediate" });
  assert.equal(out.source, "deterministic_fallback");
  assert.equal(out.isFallback, true);
  assert.equal(createdDoc.quiz.length, 5);
});

test("Stabilization R3: Opportunities findJobs preserves retrieved jobs, deduplicates, measures stages, and short-circuits slow/exhausted AI [MOCKED]", async () => {
  let analysisCalls = 0;
  const rawJobs = [
    { id: "j1", title: "Python Developer", company: "Acme", location: "Remote", description: "Python FastAPI SQL developer." },
    { id: "j2", title: "Backend Engineer", company: "Beta", location: "Remote", description: "Node.js MongoDB REST API developer." },
    { id: "j3", title: "Data Engineer", company: "Gamma", location: "Remote", description: "SQL Python ETL pipelines." },
    { id: "j4", title: "Full Stack Engineer", company: "Delta", location: "Remote", description: "React Node.js PostgreSQL engineer." },
    { id: "j5", title: "Platform Engineer", company: "Epsilon", location: "Remote", description: "Docker AWS CI/CD engineer." },
  ];

  const agent = new JobAgentService({
    careerContext: {
      async getContext() {
        return { skills: ["Python", "SQL", "FastAPI", "React"], careerGoal: "Python Developer", completeness: 90, profile: {} };
      },
    },
    searchService: {
      async search() {
        return {
          query: "Python Developer",
          location: "",
          country: "us",
          page: 1,
          total: 5,
          jobs: rawJobs,
          metrics: { fetchMs: 120, normalizeAndDeduplicateMs: 5, rawCount: 5, deduplicatedCount: 5 },
        };
      },
    },
    analysisService: {
      async analyze() {
        analysisCalls += 1;
        const err = new Error("Daily quota exhausted");
        err.code = "AI_DAILY_QUOTA_EXHAUSTED";
        throw err;
      },
    },
  });

  const result = await agent.findJobs({
    userId: "user-opp-perf",
    query: "Python Developer",
    analysisBudgetMs: 2000,
    analysisConcurrency: 1,
  });

  assert.equal(result.jobs.length + result.insufficientDataJobs.length + result.excludedJobs.length, 5, "All 5 retrieved jobs must be preserved");
  assert.ok(result.jobs.length > 0, "Fallback deterministic matching must rank eligible jobs cleanly");
  assert.equal(analysisCalls, 1, "Terminal 429 error must short-circuit subsequent job AI calls cleanly");
  assert.equal(result.analysisAvailability.available, false);
  assert.equal(result.analysisAvailability.code, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.equal(typeof result.timingMs.externalSearchMs, "number");
  assert.equal(typeof result.timingMs.normalizationAndDedupMs, "number");
  assert.equal(typeof result.timingMs.matchingAndAnalysisMs, "number");
  assert.equal(typeof result.timingMs.rankingMs, "number");
  assert.equal(typeof result.timingMs.totalMs, "number");
});
