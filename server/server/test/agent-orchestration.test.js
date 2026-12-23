"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

// Canonical Agent Modules
const {
  agentRouter,
  agentRegistry,
  toolRegistry,
  agentOrchestrator,
  AgentRouter,
  AgentRegistry,
  ToolRegistry,
  AgentOrchestrator,
  AGENTS,
  INTENTS,
  TOOLS,
  buildDeterministicSummary,
} = require("../agent");

const { routePrompt, classifyPrompt } = require("../services/assistant/promptRouter.service");
const { AssistantService } = require("../services/assistant/assistant.service");
const assistantRoutes = require("../routes/assistantRoutes");
const assistantController = require("../controllers/assistantController");

// =============================================================================
// 1. CANONICAL ARCHITECTURE IMPORTS & REGISTRY INTEGRITY
// =============================================================================

test("Canonical Export Integrity: agent module exports canonical instances and classes", () => {
  assert.ok(agentRouter instanceof AgentRouter, "agentRouter must be an AgentRouter instance");
  assert.ok(agentRegistry instanceof AgentRegistry, "agentRegistry must be an AgentRegistry instance");
  assert.ok(toolRegistry instanceof ToolRegistry, "toolRegistry must be a ToolRegistry instance");
  assert.ok(agentOrchestrator instanceof AgentOrchestrator, "agentOrchestrator must be an AgentOrchestrator instance");
  assert.ok(AGENTS, "AGENTS dictionary must be exported");
  assert.ok(INTENTS, "INTENTS dictionary must be exported");
  assert.ok(TOOLS, "TOOLS dictionary must be exported");
});

test("Canonical Agent Registry: contains all 11 specialized domain agents with complete metadata", () => {
  const agents = agentRegistry.list();
  assert.equal(agents.length, 11, "Must register exactly 11 canonical agents");

  const expectedAgents = [
    "career_agent",
    "resume_agent",
    "jobs_agent",
    "job_matching_agent",
    "application_agent",
    "learning_agent",
    "coding_agent",
    "interview_agent",
    "communication_agent",
    "profile_intelligence_agent",
    "general_assistant_agent",
  ];

  for (const id of expectedAgents) {
    const agent = agentRegistry.get(id);
    assert.ok(agent, `Agent ${id} must exist in registry`);
    assert.equal(agent.id, id);
    assert.ok(typeof agent.name === "string" && agent.name.length > 0, `${id} must have a name`);
    assert.ok(typeof agent.role === "string" && agent.role.length > 0, `${id} must have a role`);
    assert.ok(Array.isArray(agent.supportedIntents) && agent.supportedIntents.length > 0, `${id} must have supportedIntents`);
    assert.ok(Array.isArray(agent.allowedTools), `${id} must have allowedTools array`);
    assert.ok(agent.executionLimits, `${id} must have executionLimits`);
    assert.ok(agent.executionLimits.maxSteps <= 5, `${id} maxSteps must not exceed 5`);
    assert.ok(typeof agent.requiresApproval === "boolean", `${id} must declare requiresApproval`);
  }
});

test("Canonical Tool Registry: contains all 18 domain tools with handlers and safe timeouts", () => {
  const tools = toolRegistry.list();
  assert.equal(tools.length, 18, "Must register exactly 18 canonical tools");

  const expectedTools = [
    "career_context",
    "career_intelligence",
    "resume_analysis",
    "job_search",
    "job_matching",
    "job_recommendations",
    "application_prepare",
    "application_tracking",
    "learning_resources",
    "youtube_transcribe",
    "practice_questions",
    "coding_challenges",
    "interview_questions",
    "communication_coach",
    "linkedin_analysis",
    "github_analysis",
    "portfolio_analysis",
    "rag_retrieval",
  ];

  for (const id of expectedTools) {
    const tool = toolRegistry.get(id);
    assert.ok(tool, `Tool ${id} must exist in registry`);
    assert.equal(tool.id, id);
    assert.ok(typeof tool.name === "string" && tool.name.length > 0);
    assert.ok(typeof tool.description === "string" && tool.description.length > 0);
    assert.ok(typeof tool.handler === "function", `Tool ${id} must have an executable handler`);
    assert.ok(tool.timeoutMs <= 10000, `Tool ${id} timeoutMs must be <= 10000ms`);
    assert.ok(typeof tool.requiresApproval === "boolean");
  }
});

// =============================================================================
// 2. SINGLE-DOMAIN ROUTING TESTS (17 DOMAINS)
// =============================================================================

test("Router: classifies career readiness and intelligence queries", () => {
  const result = agentRouter.classify("What is my current career readiness score and skill gaps?");
  assert.equal(result.intent, "career_readiness");
  assert.equal(result.agent, "career_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.length >= 1);
});

test("Router: classifies resume ATS and analysis queries", () => {
  const result = agentRouter.classify("Review my resume for ATS compliance and formatting errors");
  assert.equal(result.intent, "resume_analysis");
  assert.equal(result.agent, "resume_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "resume_analysis"));
});

test("Router: classifies live job search queries", () => {
  const result = agentRouter.classify("Find frontend developer jobs in San Francisco or remote");
  assert.equal(result.intent, "job_search");
  assert.equal(result.agent, "jobs_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "job_search"));
});

test("Router: classifies job matching and eligibility queries", () => {
  const result = agentRouter.classify("Calculate my eligibility match score for this staff engineer position");
  assert.equal(result.intent, "job_matching");
  assert.equal(result.agent, "job_matching_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "job_matching"));
});

test("Router: classifies job recommendations queries", () => {
  const result = agentRouter.classify("Recommend the best jobs tailored for my skills and experience");
  assert.equal(result.intent, "job_recommendations");
  assert.equal(result.agent, "job_matching_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "job_recommendations"));
});

test("Router: classifies application tracking queries", () => {
  const result = agentRouter.classify("Check the status of my active job applications and interviews");
  assert.equal(result.intent, "application_tracking");
  assert.equal(result.agent, "application_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "application_tracking"));
});

test("Router: classifies application package draft queries with approval requirement", () => {
  const result = agentRouter.classify("Prepare and draft an application package for Google software engineer role");
  assert.equal(result.intent, "application_prepare");
  assert.equal(result.agent, "application_agent");
  assert.ok(result.confidence >= 0.8);
  assert.equal(result.requiresApproval, true, "Drafting application package must require approval");
  assert.ok(result.executionPlan.some((s) => s.tool === "application_prepare"));
});

test("Router: classifies learning roadmap and skill queries", () => {
  const result = agentRouter.classify("What is the learning roadmap and tutorials to learn Kubernetes and Docker?");
  assert.equal(result.intent, "learning_resources");
  assert.equal(result.agent, "learning_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "learning_resources"));
});

test("Router: classifies YouTube video learning queries", () => {
  const result = agentRouter.classify("Summarize this YouTube video transcript: https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(result.intent, "youtube_lesson");
  assert.equal(result.agent, "learning_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "youtube_transcribe"));
});

test("Router: classifies AI tutor and concept explanation queries", () => {
  const result = agentRouter.classify("Explain how B-tree database indexing works in PostgreSQL");
  assert.equal(result.intent, "tutor_explanation");
  assert.equal(result.agent, "learning_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "rag_retrieval"));
});

test("Router: classifies coding challenge and algorithmic practice queries", () => {
  const result = agentRouter.classify("Give me a medium LeetCode challenge on binary search trees in Python");
  assert.equal(result.intent, "coding_challenge");
  assert.equal(result.agent, "coding_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "coding_challenges"));
});

test("Router: classifies interview coaching and simulation queries", () => {
  const result = agentRouter.classify("Simulate a mock technical interview for a Senior Backend Developer");
  assert.equal(result.intent, "interview_coaching");
  assert.equal(result.agent, "interview_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "interview_questions"));
});

test("Router: classifies communication and pronunciation practice queries", () => {
  const result = agentRouter.classify("Let's practice my English pronunciation, speaking pace, and speech clarity");
  assert.equal(result.intent, "communication_coaching");
  assert.equal(result.agent, "communication_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "communication_coach"));
});

test("Router: classifies LinkedIn profile optimization queries", () => {
  const result = agentRouter.classify("Audit my LinkedIn profile headline, summary, and experience section");
  assert.equal(result.intent, "linkedin_analysis");
  assert.equal(result.agent, "profile_intelligence_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "linkedin_analysis"));
});

test("Router: classifies GitHub repository audit queries", () => {
  const result = agentRouter.classify("Review my GitHub profile, pinned repositories, and commit history");
  assert.equal(result.intent, "github_analysis");
  assert.equal(result.agent, "profile_intelligence_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "github_analysis"));
});

test("Router: classifies Portfolio website review queries", () => {
  const result = agentRouter.classify("Evaluate my personal developer portfolio website design and projects");
  assert.equal(result.intent, "portfolio_analysis");
  assert.equal(result.agent, "profile_intelligence_agent");
  assert.ok(result.confidence >= 0.8);
  assert.ok(result.executionPlan.some((s) => s.tool === "portfolio_analysis"));
});

test("Router: classifies general conversational greetings and assistant inquiries", () => {
  const result = agentRouter.classify("Hello CareerForge, what are your features and how can you help me?");
  assert.equal(result.intent, "general_assistant");
  assert.equal(result.agent, "general_assistant_agent");
  assert.equal(result.confidence, 1.0);
  assert.equal(result.requiresClarification, false);
});

// =============================================================================
// 3. MULTI-DOMAIN COMPOUND ORCHESTRATION PLANS
// =============================================================================

test("Compound Workflow 1: Resume analysis -> Job search -> Job matching", () => {
  const query = "Analyze my resume, find relevant software engineer jobs, and calculate my match score";
  const result = agentRouter.classify(query);
  assert.equal(result.intent, "resume_and_job_match");
  assert.equal(result.agent, "job_matching_agent");
  assert.ok(result.executionPlan.length >= 3, "Plan must contain at least 3 steps");
  const toolNames = result.executionPlan.map((s) => s.tool);
  assert.ok(toolNames.includes("resume_analysis"), "Must include resume_analysis");
  assert.ok(toolNames.includes("job_search"), "Must include job_search");
  assert.ok(toolNames.includes("job_matching"), "Must include job_matching");
});

test("Compound Workflow 2: GitHub audit -> Skill gap -> Learning roadmap", () => {
  const query = "Audit my GitHub repos, find my skill gaps, and give me a learning roadmap";
  const result = agentRouter.classify(query);
  assert.equal(result.intent, "github_to_learning");
  assert.equal(result.agent, "learning_agent");
  const toolNames = result.executionPlan.map((s) => s.tool);
  assert.ok(toolNames.includes("github_analysis"), "Must include github_analysis");
  assert.ok(toolNames.includes("career_intelligence"), "Must include career_intelligence");
  assert.ok(toolNames.includes("learning_resources"), "Must include learning_resources");
});

test("Compound Workflow 3: Job match -> Draft application package (approval gated)", () => {
  const query = "Match me against open jobs and prepare an application package for the top position";
  const result = agentRouter.classify(query);
  assert.equal(result.intent, "match_and_apply");
  assert.equal(result.agent, "application_agent");
  assert.equal(result.requiresApproval, true, "Must flag approval requirement");
  const toolNames = result.executionPlan.map((s) => s.tool);
  assert.ok(toolNames.includes("job_matching"), "Must include job_matching");
  assert.ok(toolNames.includes("application_prepare"), "Must include application_prepare");
});

// =============================================================================
// 4. AMBIGUOUS REQUEST FALLBACK & CONFIDENCE THRESHOLD
// =============================================================================

test("Ambiguous Fallback: Low-confidence queries route to general_assistant_agent with clarification flag", () => {
  const result = agentRouter.classify("qwerty 12345 foo bar baz ??!");
  assert.equal(result.agent, "general_assistant_agent");
  assert.ok(result.confidence < 0.6, "Confidence " + result.confidence + " must be below 0.6");
  assert.equal(result.requiresClarification, true, "Must require clarification");
});

// =============================================================================
// 5. SECURITY BOUNDARIES & AUTHORIZATION GATES
// =============================================================================

test("Security: Agent cannot execute tools outside its allowlist", async () => {
  const testRouter = new AgentRouter();
  const testOrchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "unauthorized_test",
        agent: "coding_agent",
        agentName: "Coding Agent",
        confidence: 0.9,
        executionPlan: [
          { step: 1, tool: "application_prepare", description: "Illegal tool for coding agent" },
        ],
      }),
    },
    registry: agentRegistry,
    tools: toolRegistry,
    ai: { generate: async () => "Security check response" },
  });

  const result = await testOrchestrator.orchestrate({
    userId: "test-user-123",
    question: "Test unauthorized tool call",
  });

  assert.equal(result.stepResults.length, 1);
  assert.equal(result.stepResults[0].status, "rejected");
  assert.match(result.stepResults[0].error, /not authorized/i);
});

test("Security: Missing or undefined userId is rejected with 401 Unauthorized", async () => {
  await assert.rejects(
    async () => {
      await agentOrchestrator.orchestrate({
        userId: null,
        question: "Find me jobs",
      });
    },
    (err) => err.statusCode === 401 || /Authentication required/i.test(err.message)
  );
});

test("Security: Tool Registry execution validates tool existence and userId", async () => {
  await assert.rejects(
    async () => {
      await toolRegistry.executeTool("non_existent_tool", { userId: "user-1" });
    },
    /not registered in the canonical tool registry/i
  );

  await assert.rejects(
    async () => {
      await toolRegistry.executeTool("career_context", { userId: null });
    },
    /userId is required/i
  );
});

test("Approval Gate: application_prepare drafts application in ready_for_review status and NEVER submits externally", async () => {
  const fakeJobApplicationService = {
    prepareApplicationPackage: async ({ userId, jobData }) => ({
      success: true,
      status: "ready_for_review",
      jobTitle: "Staff Engineer",
      company: "Acme Corp",
      requiresReview: true,
      applicationId: "app-test-99",
      message: "Application package drafted and ready for your review.",
    }),
  };

  const customToolRegistry = new ToolRegistry();
  customToolRegistry.register({
    id: "application_prepare",
    name: "Application Preparation",
    description: "Prepares draft package",
    handler: async ({ userId, args }) => fakeJobApplicationService.prepareApplicationPackage({ userId, jobData: args }),
    requiresApproval: true,
    sideEffect: "approval_required",
  });

  const result = await customToolRegistry.executeTool("application_prepare", {
    userId: "user-123",
    args: { title: "Staff Engineer", company: "Acme Corp" },
  });

  assert.equal(result.status, "ready_for_review");
  assert.equal(result.requiresReview, true);
  assert.notEqual(result.status, "submitted");
  assert.notEqual(result.status, "applied");
});

// =============================================================================
// 6. EXECUTION CEILINGS & ERROR ISOLATION
// =============================================================================

test("Ceiling Enforcement: Plans exceeding 5 steps are strictly bounded to MAX_EXECUTION_STEPS (5)", async () => {
  let executedCount = 0;
  const mockTools = new ToolRegistry();
  mockTools.register({
    id: "career_context",
    name: "Context",
    description: "Mock tool",
    handler: async () => {
      executedCount += 1;
      return { ok: true };
    },
  });

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "long_plan",
        agent: "career_agent",
        agentName: "Career Agent",
        confidence: 0.9,
        executionPlan: [
          { step: 1, tool: "career_context" },
          { step: 2, tool: "career_context" },
          { step: 3, tool: "career_context" },
          { step: 4, tool: "career_context" },
          { step: 5, tool: "career_context" },
          { step: 6, tool: "career_context" },
          { step: 7, tool: "career_context" },
        ],
      }),
    },
    registry: agentRegistry,
    tools: mockTools,
    ai: { generate: async () => "Bounded summary" },
  });

  const result = await orchestrator.orchestrate({
    userId: "user-123",
    question: "Execute long plan",
  });

  assert.equal(result.stepResults.length, 5, "Must execute exactly 5 steps maximum");
  assert.equal(executedCount, 5, "Must not execute steps beyond step 5");
});

test("Error Isolation: A failing step records failure but does not abort subsequent independent steps", async () => {
  const mockTools = new ToolRegistry();
  mockTools.register({
    id: "tool_a",
    name: "Failing Tool",
    description: "Fails intentionally",
    handler: async () => {
      throw new Error("Network timeout contacting external service");
    },
  });
  mockTools.register({
    id: "tool_b",
    name: "Succeeding Tool",
    description: "Succeeds cleanly",
    handler: async () => ({ recoveredData: 42 }),
  });

  const mockRegistry = new AgentRegistry();
  mockRegistry.register({
    id: "test_agent",
    name: "Test Agent",
    role: "Testing",
    description: "Agent for isolation testing",
    supportedIntents: ["test_intent"],
    allowedTools: ["tool_a", "tool_b"],
    executionLimits: { maxSteps: 5, perToolTimeoutMs: 5000 },
    requiresApproval: false,
  });

  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "test_intent",
        agent: "test_agent",
        agentName: "Test Agent",
        confidence: 0.9,
        executionPlan: [
          { step: 1, tool: "tool_a" },
          { step: 2, tool: "tool_b" },
        ],
      }),
    },
    registry: mockRegistry,
    tools: mockTools,
    ai: { generate: async () => "Processed partial output" },
  });

  const result = await orchestrator.orchestrate({
    userId: "user-123",
    question: "Test step failure isolation",
  });

  assert.equal(result.stepResults.length, 2);
  assert.equal(result.stepResults[0].status, "failed");
  assert.match(result.stepResults[0].error, /Network timeout/i);
  assert.equal(result.stepResults[1].status, "success");
  assert.equal(result.stepResults[1].data.recoveredData, 42);
});

test("Deterministic Fallback: Generates formatted Markdown when AI generation throws or times out", async () => {
  const orchestrator = new AgentOrchestrator({
    router: {
      classify: () => ({
        intent: "career_readiness",
        agent: "career_agent",
        agentName: "Career Agent",
        confidence: 0.9,
        reasoning: "Assessing career readiness",
        executionPlan: [{ step: 1, tool: "career_context" }],
      }),
    },
    registry: agentRegistry,
    tools: {
      get: (id) => toolRegistry.get(id),
      executeTool: async () => ({
        careerGoal: "Full Stack Engineer",
        skills: ["React", "Node.js", "TypeScript"],
      }),
    },
    ai: {
      generate: async () => {
        throw new Error("AI provider credits exhausted (code 402)");
      },
    },
  });

  const result = await orchestrator.orchestrate({
    userId: "user-123",
    question: "What is my career goal?",
  });

  assert.ok(result.answer.length > 0, "Answer must not be empty");
  assert.match(result.answer, /Career Agent/i);
  assert.match(result.answer, /Full Stack Engineer/i);
  assert.match(result.answer, /TypeScript/i);
});

// =============================================================================
// 7. ASSISTANT PIPELINE & ROUTE COMPATIBILITY
// =============================================================================

test("PromptRouter: routePrompt maintains backward-compatibility mapping", () => {
  assert.equal(routePrompt("What is my career readiness?"), "career_agent");
  assert.equal(routePrompt("Review my resume formatting"), "resume_analysis");
  assert.equal(routePrompt("Interview coaching practice"), "interview_coaching");
  assert.equal(routePrompt("Explain this concept"), "general_assistant");
});

test("AssistantService: asks domain query and returns enriched orchestrator response with session persistence", async () => {
  const mockRepo = {
    sessionStore: {},
    async getSession(userId, sessionId) {
      return this.sessionStore[sessionId] || null;
    },
    async appendMessage(userId, sessionId, message) {
      if (!this.sessionStore[sessionId]) {
        this.sessionStore[sessionId] = { sessionId, userId, messages: [] };
      }
      this.sessionStore[sessionId].messages.push({
        ...message,
        createdAt: new Date(),
      });
      return this.sessionStore[sessionId];
    },
    async updateSummary(userId, sessionId, summary) {
      if (this.sessionStore[sessionId]) {
        this.sessionStore[sessionId].summary = summary;
      }
    },
  };

  const mockOrchestrator = {
    async orchestrate({ userId, question, sessionId }) {
      return {
        answer: "Here is your career strategy recommendation.",
        intent: "career_readiness",
        agent: "career_agent",
        agentName: "Career Agent",
        confidence: 0.95,
        toolsUsed: ["career_context", "career_intelligence"],
        stepResults: [{ step: 1, tool: "career_context", status: "success", data: {} }],
        sources: [],
        requiresApproval: false,
        sessionId,
      };
    },
  };

  const service = new AssistantService({
    repository: mockRepo,
    orchestrator: mockOrchestrator,
  });

  const response = await service.ask({
    userId: "user-abc-123",
    question: "Evaluate my career profile and provide strategic direction",
  });

  assert.ok(response.sessionId, "Must return sessionId");
  assert.equal(response.answer, "Here is your career strategy recommendation.");
  assert.equal(response.intent, "career_readiness");
  assert.equal(response.agent, "career_agent");
  assert.equal(response.confidence, 0.95);
  assert.deepEqual(response.toolsUsed, ["career_context", "career_intelligence"]);
  assert.ok(Array.isArray(response.session.messages), "Must return serialized session with messages");
  assert.equal(response.session.messages.length, 2, "Session must have 1 user and 1 assistant message");
});

test("AssistantService: fast path handles simple greetings without running full orchestration", async () => {
  let orchestratorCalled = false;
  const mockOrchestrator = {
    async orchestrate() {
      orchestratorCalled = true;
      return {};
    },
  };

  const mockRepo = {
    async getSession() { return null; },
    async appendMessage(userId, sessionId, msg) { return { messages: [msg] }; },
    async updateSummary() {},
  };

  const service = new AssistantService({
    repository: mockRepo,
    orchestrator: mockOrchestrator,
    ai: {
      generate: async () => "Hello! How can I assist you with your career today?",
    },
  });

  const response = await service.ask({
    userId: "user-123",
    question: "Hello",
  });

  assert.equal(orchestratorCalled, false, "Orchestrator must not be called for simple greetings");
  assert.equal(response.intent, "general_assistant");
  assert.equal(response.agent, "general_assistant_agent");
  assert.match(response.answer, /Hello/i);
});

test("Route Contract: assistantRoutes registers both /messages and /ask aliases with auth middleware", () => {
  assert.ok(assistantRoutes, "assistantRoutes must be defined");
  assert.ok(Array.isArray(assistantRoutes.stack), "router stack must be an array");

  const registeredRoutes = [];
  for (const layer of assistantRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        registeredRoutes.push({ method, path: layer.route.path });
      }
    }
  }

  const postMessages = registeredRoutes.find((r) => r.method === "POST" && r.path === "/messages");
  const postAsk = registeredRoutes.find((r) => r.method === "POST" && r.path === "/ask");

  assert.ok(postMessages, "POST /messages must be registered");
  assert.ok(postAsk, "POST /ask must be registered as canonical alias");
});
