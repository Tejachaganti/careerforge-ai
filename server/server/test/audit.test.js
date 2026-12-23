"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildRagContext } = require("../rag/rag.context");
const { normalizeJob, basicAnalysis } = require("../services/jobs/jobNormalization.service");
const { toAIProviderError } = require("../ai/utils/providerError");
const { JobTrackingService } = require("../services/jobs/jobTracking.service");
const { AssistantService, isSimpleConversation, MINIMAL_ASSISTANT_PROMPT } = require("../services/assistant/assistant.service");
const { routePrompt } = require("../services/assistant/promptRouter.service");
const { assertPromptBudget } = require("../ai/utils/promptBudget");
const { AIEngine } = require("../ai/services/aiEngine");

test("RAG context has a safe default, limits conversation, and excludes metadata", () => {
  const context = buildRagContext({ documents: [{ content: "relevant evidence", metadata: { secret: "never prompt" } }], conversation: [{ role: "user", content: "old" }, { role: "assistant", content: "new" }] });
  assert.match(context, /relevant evidence/);
  assert.doesNotMatch(context, /never prompt/);
  assert.throws(() => buildRagContext({ maxCharacters: -1 }), /maxCharacters/);
});

test("normalizes raw Adzuna jobs and produces an explicitly basic fallback", () => {
  const job = normalizeJob({ id: 7, title: "React Developer", description: "React JavaScript Node.js", company: { display_name: "Acme" }, location: { display_name: "Remote" }, redirect_url: "https://example.test/job" });
  assert.equal(job.id, "7");
  assert.equal(job.title, "React Developer");
  assert.equal(job.description, "React JavaScript Node.js");
  assert.equal(job.company, "Acme");
  assert.equal(job.location, "Remote");
  assert.equal(job.url, "https://example.test/job");
  assert.equal(job.source, "adzuna");
  assert.equal(basicAnalysis(job).analysisMode, "basic_match");
});

test("maps OpenRouter credit and rate-limit failures to safe application errors", () => {
  assert.equal(toAIProviderError({ status: 402, message: "credits exhausted" }).code, "AI_CREDITS_EXHAUSTED");
  assert.equal(toAIProviderError({ status: 429, message: "too many" }).code, "AI_RATE_LIMITED");
  assert.equal(toAIProviderError({ status: 401 }).code, "AI_AUTH_FAILED");
  assert.equal(toAIProviderError({ status: 503 }).code, "AI_PROVIDER_UNAVAILABLE");
});

test("simple intents bypass RAG while specialized intents keep their routes", () => {
  [
    "hello",
    "Who are you?",
    "What can you help me with?",
    "bye",
    "good morning",
    "thank you",
    "Hello, introduce yourself as CareerForge AI.",
    "Introduce yourself as CareerForge AI.",
    "What is CareerForge AI?",
    "Tell me about CareerForge AI",
    "How can you help me?",
  ].forEach((question) => assert.equal(isSimpleConversation(question), true, question));
  assert.equal(routePrompt("What is CareerForge AI?"), "general_assistant");
  assert.equal(routePrompt("Introduce yourself as CareerForge AI"), "general_assistant");
  assert.equal(routePrompt("What skills should I learn?"), "skill_recommendations");
  assert.equal(routePrompt("Analyze my resume"), "resume_analysis");
  assert.equal(routePrompt("How should I prepare for an interview?"), "interview_coaching");
  assert.equal(routePrompt("Analyze my career readiness"), "career_agent");
});

test("prompt budget rejects oversized messages before a provider call", () => {
  assert.throws(() => assertPromptBudget([{ role: "user", content: "x".repeat(4000) }], 100), (error) => error.code === "AI_PROMPT_TOO_LARGE");
});

test("direct AI generation initializes only the LLM and enforces its final prompt budget", async () => {
  let embeddingInitialized = 0; let vectorCreated = 0; let invoked = 0;
  const llm = { config: { maxPromptTokens: 100, model: "test/model", maxTokens: 10, baseUrl: "https://example.test" }, initialize() { return this.getClient(); }, getClient() { return { invoke: async () => { invoked += 1; return { content: "ok" }; } }; }, isInitialized: () => true };
  const engine = new AIEngine({ llmService: llm, embeddingsService: { initialize: () => { embeddingInitialized += 1; }, isInitialized: () => false }, vectorStoreService: { create: async () => { vectorCreated += 1; }, isInitialized: () => false } });
  assert.equal(await engine.generate([{ role: "system", content: "small" }, { role: "user", content: "hello" }]), "ok");
  assert.equal(invoked, 1); assert.equal(embeddingInitialized, 0); assert.equal(vectorCreated, 0);
  await assert.rejects(() => engine.generate([{ role: "user", content: "x".repeat(1000) }]), (error) => error.code === "AI_PROMPT_TOO_LARGE");
});

test("tracking requires approval before submission and permits approved submission", async () => {
  let status = "ready_for_review";
  const repository = { findByJobId: async () => null, findById: async () => ({ status }), updateStatus: async (_id, _user, next) => { status = next; return { status }; } };
  const service = new JobTrackingService({ repository });
  await assert.rejects(() => service.markSubmitted({ userId: "u", applicationId: "a" }), /approved/);
  await service.approveApplication({ userId: "u", applicationId: "a" });
  assert.equal((await service.markSubmitted({ userId: "u", applicationId: "a" })).status, "submitted");
});

test("combined greeting takes the minimal direct-AI path and never retrieves RAG documents", async () => {
  let retrieved = false; let prompt;
  const messages = [];
  const repository = {
    getSession: async () => ({ messages }),
    appendMessage: async (_user, _session, message) => { messages.push(message); return { messages }; },
    updateSummary: async () => {},
  };
  const rag = { answer: async () => { retrieved = true; throw new Error("RAG must not be called"); } };
  const ai = { generate: async (value) => { prompt = value; return "Hello from CareerForge AI."; } };
  const service = new AssistantService({ repository, rag, ai, resumes: {} });
  assert.equal(isSimpleConversation("Hello, introduce yourself as CareerForge AI."), true);
  const result = await service.ask({ userId: "user", question: "Hello, introduce yourself as CareerForge AI.", sessionId: "session" });
  assert.equal(result.answer, "Hello from CareerForge AI.");
  assert.equal(retrieved, false);
  assert.equal(prompt[0].content, MINIMAL_ASSISTANT_PROMPT);
  assert.equal(prompt.length, 2);
  assert.ok(prompt.map((message) => message.content).join(" ").length < 260);
});

test("production path reproduction: AssistantService -> AIEngine -> ChatOpenAI greeting execution", async () => {
  let embeddingInitialized = false;
  let vectorCreated = false;
  let ragCalled = false;
  let invokedPayload = null;

  const messages = [];
  const repository = {
    getSession: async () => ({ messages }),
    appendMessage: async (_user, _session, msg) => { messages.push(msg); return { messages }; },
    updateSummary: async () => {},
  };

  const fakeLlmClient = {
    invoke: async (msgs) => {
      invokedPayload = msgs;
      return { content: "Hello! I am CareerForge AI." };
    },
  };

  const fakeLlmService = {
    config: { maxPromptTokens: 700, model: "openai/gpt-4o-mini", maxTokens: 256, baseUrl: "https://openrouter.ai/api/v1" },
    initialize() { return fakeLlmClient; },
    getClient() { return fakeLlmClient; },
    isInitialized() { return true; },
  };

  const fakeEmbeddings = {
    initialize() { embeddingInitialized = true; return {}; },
    isInitialized() { return embeddingInitialized; },
  };

  const fakeVectorStore = {
    create: async () => { vectorCreated = true; },
    isInitialized() { return vectorCreated; },
  };

  const fakeRag = {
    answer: async () => {
      ragCalled = true;
      throw new Error("RAG must not be called during simple greeting!");
    },
  };

  const engine = new AIEngine({
    llmService: fakeLlmService,
    embeddingsService: fakeEmbeddings,
    vectorStoreService: fakeVectorStore,
  });

  const assistant = new AssistantService({
    repository,
    resumes: {},
    rag: fakeRag,
    ai: engine,
  });

  const result = await assistant.ask({
    userId: "test-user-id",
    question: "Hello, introduce yourself as CareerForge AI.",
  });

  assert.equal(result.answer, "Hello! I am CareerForge AI.");
  assert.equal(embeddingInitialized, false, "Embeddings must not be initialized");
  assert.equal(vectorCreated, false, "Vector store must not be created");
  assert.equal(ragCalled, false, "RAG must not be called");
  assert.ok(Array.isArray(invokedPayload), "Payload must be an array of messages");
  assert.equal(invokedPayload.length, 2, "Payload must have exactly 2 messages");
  assert.equal(invokedPayload[0].role, "system");
  assert.equal(invokedPayload[0].content, MINIMAL_ASSISTANT_PROMPT);
  assert.equal(invokedPayload[1].role, "user");
  assert.equal(invokedPayload[1].content, "Hello, introduce yourself as CareerForge AI.");

  const totalCharacters = invokedPayload.reduce((sum, m) => sum + m.content.length, 0);
  assert.ok(totalCharacters < 260, `Characters (${totalCharacters}) must be < 260`);
});

test("HTTP endpoint reproduction: POST /api/ai/ask executes direct minimal path", async () => {
  const express = require("express");
  const http = require("http");

  let interceptedPayload = null;
  const fakeLlmClient = {
    invoke: async (msgs) => {
      interceptedPayload = msgs;
      return { content: "Hello! I am CareerForge AI." };
    },
  };
  const fakeLlm = {
    config: { maxPromptTokens: 700, model: "openai/gpt-4o-mini", maxTokens: 256, baseUrl: "https://openrouter.ai/api/v1" },
    initialize() { return fakeLlmClient; },
    getClient() { return fakeLlmClient; },
    isInitialized() { return true; },
  };
  const engine = new AIEngine({
    llmService: fakeLlm,
    embeddingsService: { initialize() { throw new Error("Embeddings must not be initialized"); }, isInitialized: () => false },
    vectorStoreService: { create: async () => { throw new Error("Vector store must not be created"); }, isInitialized: () => false },
  });

  const sessionMessages = [];
  const testRepository = {
    getSession: async () => ({ messages: sessionMessages }),
    appendMessage: async (_user, _session, msg) => { sessionMessages.push(msg); return { messages: sessionMessages }; },
    updateSummary: async () => {},
  };

  const testAssistant = new AssistantService({
    repository: testRepository,
    resumes: {},
    rag: { answer: async () => { throw new Error("RAG must not be called"); } },
    ai: engine,
  });

  const app = express();
  app.use(express.json());
  app.post("/api/ai/ask", async (req, res) => {
    try {
      const response = await testAssistant.ask({
        userId: "http-user-123",
        question: req.body.question || req.body.prompt,
        sessionId: req.body.sessionId,
      });
      res.json(response);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const postData = JSON.stringify({ question: "Hello, introduce yourself as CareerForge AI." });
    const response = await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: "127.0.0.1",
        port,
        path: "/api/ai/ask",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
        },
      }, (res) => {
        let body = "";
        res.on("data", (chunk) => { body += chunk; });
        res.on("end", () => resolve({ status: res.statusCode, data: JSON.parse(body) }));
      });
      req.on("error", reject);
      req.write(postData);
      req.end();
    });

    assert.equal(response.status, 200);
    assert.equal(response.data.answer, "Hello! I am CareerForge AI.");
    assert.equal(interceptedPayload.length, 2);
    assert.equal(interceptedPayload[0].role, "system");
    assert.equal(interceptedPayload[1].role, "user");
    assert.equal(interceptedPayload[1].content, "Hello, introduce yourself as CareerForge AI.");
  } finally {
    server.close();
  }
});

test("Task 7: routing verification for all required intent types", () => {
  assert.equal(routePrompt("Hello, introduce yourself as CareerForge AI."), "general_assistant");
  assert.equal(isSimpleConversation("Hello, introduce yourself as CareerForge AI."), true);

  assert.equal(routePrompt("How can I become a frontend developer?"), "career_advice");
  assert.equal(isSimpleConversation("How can I become a frontend developer?"), false);

  assert.equal(routePrompt("Give me 5 frontend developer interview questions."), "interview_coaching");
  assert.equal(routePrompt("What makes a resume ATS friendly?"), "resume_analysis");
  assert.equal(routePrompt("What skills should I learn for a frontend developer role?"), "skill_recommendations");
  assert.equal(routePrompt("Analyze my career readiness score"), "career_agent");
});

test("Task 7: RAG context and conversation history are strictly bounded within maxPromptTokens", async () => {
  process.env.OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "sk-test-mock-key";
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";
  const { ragChain } = require("../rag/rag.chain");
  const { buildAIBudgetConfig } = require("../ai/config/ai.config");

  let interceptedMessages = null;
  const mockAI = {
    generate: async (msgs) => {
      interceptedMessages = msgs;
      return "Mock specialized answer";
    },
  };

  const mockRetriever = {
    retrieve: async () => [
      { content: "Massive retrieved document 1 ".repeat(100) },
      { content: "Massive retrieved document 2 ".repeat(100) },
    ],
  };

  const { RAGChain } = require("../rag/rag.chain");
  const chain = new RAGChain({ ai: mockAI, retriever: mockRetriever });

  const history = [
    { role: "user", content: "Previous question 1 ".repeat(20) },
    { role: "assistant", content: "Previous long answer 1 ".repeat(50) },
    { role: "user", content: "Previous question 2 ".repeat(20) },
    { role: "assistant", content: "Previous long answer 2 ".repeat(50) },
  ];

  const result = await chain.invoke({
    question: "Give me 5 frontend developer interview questions.",
    promptType: "interview_coaching",
    conversation: history,
    userId: "user-123",
  });

  assert.equal(result.answer, "Mock specialized answer");
  assert.ok(Array.isArray(interceptedMessages));
  assert.equal(interceptedMessages.length, 2);

  const budget = buildAIBudgetConfig().maxPromptTokens;
  const { messagesTokenEstimate } = require("../ai/utils/promptBudget");
  const estimatedTokens = messagesTokenEstimate(interceptedMessages);

  assert.ok(estimatedTokens <= budget, `Estimated tokens (${estimatedTokens}) must be <= ${budget}`);
  assert.ok(estimatedTokens < 816, `Estimated tokens (${estimatedTokens}) must be < 816`);
});

test("Task 7: non-string error codes and provider error mapping safety", () => {
  // Test no .startsWith() call is made on non-string error code
  assert.doesNotThrow(() => toAIProviderError({ code: 12345, status: 500 }));
  assert.doesNotThrow(() => toAIProviderError({ code: null, message: "network error" }));
  assert.doesNotThrow(() => toAIProviderError({ code: undefined }));
  assert.doesNotThrow(() => toAIProviderError({ code: { nested: true } }));

  const err1 = toAIProviderError({ status: 402, message: "Prompt tokens limit exceeded: 1175 > 816" });
  assert.equal(err1.code, "AI_CREDITS_EXHAUSTED");
  assert.equal(err1.status, 402);

  const err2 = toAIProviderError({ status: 429 });
  assert.equal(err2.code, "AI_RATE_LIMITED");

  const err3 = toAIProviderError({ status: 408 });
  assert.equal(err3.code, "AI_TIMEOUT");
});

test("AIEngine responseText strips thinking tags and preambles cleanly", async () => {
  const llm = {
    config: { maxPromptTokens: 500, model: "test/model", maxTokens: 256, baseUrl: "https://example.test" },
    initialize() { return this.getClient(); },
    getClient() {
      return {
        invoke: async () => ({
          content: "<think>Let me think about frontend development...</think>Here are the core frontend skills to learn: HTML, CSS, JavaScript.",
        }),
      };
    },
    isInitialized: () => true,
  };
  const engine = new AIEngine({ llmService: llm, embeddingsService: {}, vectorStoreService: {} });
  const result = await engine.generate("What skills should I learn?");
  assert.equal(result, "Here are the core frontend skills to learn: HTML, CSS, JavaScript.");
});

test("Multi-turn memory: 1. first message creates a session with sessionId", async () => {
  const sessions = new Map();
  const mockRepo = {
    getSession: async (userId, sessionId) => sessions.get(`${userId}:${sessionId}`) || null,
    findBySessionId: async (sessionId) => {
      for (const [key, session] of sessions.entries()) {
        if (session.sessionId === sessionId) return session;
      }
      return null;
    },
    appendMessage: async (userId, sessionId, msg) => {
      let session = sessions.get(`${userId}:${sessionId}`);
      if (!session) {
        session = { userId, sessionId, messages: [] };
        sessions.set(`${userId}:${sessionId}`, session);
      }
      session.messages.push(msg);
      return session;
    },
    updateSummary: async () => {},
  };

  const mockAI = {
    generate: async () => "Hello Teja! Great to meet you.",
  };

  const service = new AssistantService({ repository: mockRepo, ai: mockAI, resumes: {}, rag: {} });
  const result1 = await service.ask({
    userId: "user-teja-1",
    question: "My name is Teja and I want to become a frontend developer.",
  });

  assert.ok(result1.sessionId, "Must return a sessionId");
  assert.equal(result1.answer, "Hello Teja! Great to meet you.");
  assert.equal(result1.session.messages.length, 2);
  assert.equal(result1.session.messages[0].role, "user");
  assert.equal(result1.session.messages[1].role, "assistant");
});

test("Multi-turn memory: 2. second message using sessionId provides conversation history to LLM and 3. answers question about previous message", async () => {
  const sessions = new Map();
  const mockRepo = {
    getSession: async (userId, sessionId) => sessions.get(`${userId}:${sessionId}`) || null,
    findBySessionId: async (sessionId) => {
      for (const [key, session] of sessions.entries()) {
        if (session.sessionId === sessionId) return session;
      }
      return null;
    },
    appendMessage: async (userId, sessionId, msg) => {
      let session = sessions.get(`${userId}:${sessionId}`);
      if (!session) {
        session = { userId, sessionId, messages: [] };
        sessions.set(`${userId}:${sessionId}`, session);
      }
      session.messages.push(msg);
      return session;
    },
    updateSummary: async () => {},
  };

  let capturedMessages = null;
  const mockAI = {
    generate: async (messages) => {
      capturedMessages = messages;
      const historyText = messages.map((m) => m.content).join(" ");
      if (historyText.includes("frontend developer")) {
        return "You mentioned that you want to become a frontend developer.";
      }
      return "I'm not sure which career path you're referring to.";
    },
  };

  const service = new AssistantService({ repository: mockRepo, ai: mockAI, resumes: {}, rag: {} });

  // Turn 1
  const turn1 = await service.ask({
    userId: "user-teja-1",
    question: "My name is Teja and I want to become a frontend developer.",
  });
  const sessionId = turn1.sessionId;

  // Turn 2
  const turn2 = await service.ask({
    userId: "user-teja-1",
    sessionId,
    question: "What career path did I say I want?",
  });

  assert.equal(turn2.sessionId, sessionId);
  assert.ok(Array.isArray(capturedMessages));
  // Captured messages must include system, turn1 user, turn1 assistant, and turn2 user
  assert.ok(capturedMessages.length >= 4, `Expected at least 4 messages, got ${capturedMessages.length}`);
  const userMessages = capturedMessages.filter((m) => m.role === "user");
  assert.equal(userMessages[0].content, "My name is Teja and I want to become a frontend developer.");
  assert.equal(userMessages[1].content, "What career path did I say I want?");
  assert.equal(turn2.answer, "You mentioned that you want to become a frontend developer.");
});

test("Multi-turn memory: 4. invalid/non-owned sessionId is rejected safely", async () => {
  const sessions = new Map();
  sessions.set("user-bob-999:session-secret-123", {
    userId: "user-bob-999",
    sessionId: "session-secret-123",
    messages: [{ role: "user", content: "Bob's private notes" }],
  });

  const mockRepo = {
    getSession: async (userId, sessionId) => sessions.get(`${userId}:${sessionId}`) || null,
    findBySessionId: async (sessionId) => {
      for (const [key, session] of sessions.entries()) {
        if (session.sessionId === sessionId) return session;
      }
      return null;
    },
    appendMessage: async () => {},
    updateSummary: async () => {},
  };

  const service = new AssistantService({ repository: mockRepo, ai: { generate: async () => "" }, resumes: {}, rag: {} });

  // Invalid non-string sessionId
  await assert.rejects(
    async () => service.ask({ userId: "user-alice-1", sessionId: 12345, question: "Hello" }),
    /sessionId must be a non-empty string/i
  );

  // Non-owned foreign sessionId
  await assert.rejects(
    async () => service.ask({ userId: "user-alice-1", sessionId: "session-secret-123", question: "What is Bob's note?" }),
    /Conversation was not found or unauthorized/i
  );
});

test("Multi-turn memory: 5. conversation history respects configured message limit and prompt budget", async () => {
  const sessions = new Map();
  const session = {
    userId: "user-limit-1",
    sessionId: "session-limit-123",
    messages: [
      { role: "user", content: "Message 1" },
      { role: "assistant", content: "Answer 1" },
      { role: "user", content: "Message 2" },
      { role: "assistant", content: "Answer 2" },
      { role: "user", content: "Message 3" },
      { role: "assistant", content: "Answer 3" },
      { role: "user", content: "Message 4" },
      { role: "assistant", content: "Answer 4" },
    ],
  };
  sessions.set("user-limit-1:session-limit-123", session);

  const mockRepo = {
    getSession: async (userId, sessionId) => sessions.get(`${userId}:${sessionId}`) || null,
    findBySessionId: async (sessionId) => session.sessionId === sessionId ? session : null,
    appendMessage: async (_u, _s, msg) => { session.messages.push(msg); return session; },
    updateSummary: async () => {},
  };

  let capturedMessages = null;
  const mockAI = {
    generate: async (messages) => {
      capturedMessages = messages;
      return "Bounded answer";
    },
  };

  const service = new AssistantService({ repository: mockRepo, ai: mockAI, resumes: {}, rag: {} });
  await service.ask({
    userId: "user-limit-1",
    sessionId: "session-limit-123",
    question: "Message 5 (new prompt)",
  });

  assert.ok(capturedMessages);
  // Default maxConversationMessages is 4. Plus system prompt + new user prompt = max 6 messages
  assert.ok(capturedMessages.length <= 6, `Expected at most 6 messages in payload, got ${capturedMessages.length}`);
  // Oldest messages (Message 1, Answer 1, Message 2, Answer 2) must be omitted
  const contents = capturedMessages.map((m) => m.content);
  assert.ok(!contents.includes("Message 1"));
  assert.ok(!contents.includes("Message 2"));
  assert.ok(contents.includes("Message 3"));
  assert.ok(contents.includes("Message 4"));
  assert.ok(contents.includes("Message 5 (new prompt)"));
});

test("Frontend Contract: Full 4-turn flow (Turn 1 -> Turn 2 -> Turn 3 -> New Chat isolation)", async () => {
  const sessions = new Map();
  const mockRepo = {
    getSession: async (userId, sessionId) => sessions.get(`${userId}:${sessionId}`) || null,
    findBySessionId: async (sessionId) => {
      for (const [, session] of sessions.entries()) {
        if (session.sessionId === sessionId) return session;
      }
      return null;
    },
    appendMessage: async (userId, sessionId, msg) => {
      let session = sessions.get(`${userId}:${sessionId}`);
      if (!session) {
        session = { userId, sessionId, messages: [] };
        sessions.set(`${userId}:${sessionId}`, session);
      }
      session.messages.push(msg);
      return session;
    },
    updateSummary: async () => {},
  };

  const mockAI = {
    generate: async (messages) => {
      const historyText = messages.map((m) => m.content).join(" ");
      const latestPrompt = messages[messages.length - 1].content;
      if (latestPrompt.includes("career path")) {
        if (historyText.includes("frontend developer")) {
          return "You said you want to become a frontend developer.";
        }
        return "I don't know what career path you want.";
      }
      if (latestPrompt.includes("What is my name?")) {
        if (historyText.includes("Teja")) {
          return "Your name is Teja.";
        }
        return "I don't know your name yet. What should I call you?";
      }
      return "Hello! How can I help you today?";
    },
  };

  const service = new AssistantService({
    repository: mockRepo,
    ai: mockAI,
    resumes: {},
    rag: {},
  });

  // Simulated React frontend state
  let reactState = {
    sessionId: null,
    messages: [],
  };

  // Helper simulating the React AIAssistant `send` method
  const simulateSend = async (question) => {
    // 1. Build payload exactly as client/src/components/ai/AIAssistant/index.jsx does:
    const payload = {
      userId: "user-teja-1",
      question,
      ...(typeof reactState.sessionId === "string" && reactState.sessionId.trim()
        ? { sessionId: reactState.sessionId.trim() }
        : {}),
      clientMessageId: `msg-${Date.now()}-${Math.random()}`,
    };

    // 2. Dispatch to backend
    const response = await service.ask(payload);

    // 3. Update React state exactly as index.jsx does
    const resolvedSessionId = response.sessionId || response.session?.sessionId || reactState.sessionId;
    reactState.sessionId = resolvedSessionId;
    reactState.messages = response.session?.messages || reactState.messages;

    return { payload, response };
  };

  // Helper simulating the React AIAssistant `reset` method (New Chat)
  const simulateNewChat = () => {
    reactState = {
      sessionId: null,
      messages: [],
    };
  };

  // Turn 1: "My name is Teja and I want to become a frontend developer."
  const turn1 = await simulateSend("My name is Teja and I want to become a frontend developer.");
  assert.equal(turn1.payload.sessionId, undefined, "Turn 1 payload must NOT contain a sessionId");
  assert.ok(turn1.response.sessionId, "Turn 1 response must provide a sessionId");
  assert.equal(reactState.sessionId, turn1.response.sessionId, "React state must store the new sessionId");
  const turn1SessionId = reactState.sessionId;

  // Turn 2: "What career path did I say I want?"
  const turn2 = await simulateSend("What career path did I say I want?");
  assert.equal(turn2.payload.sessionId, turn1SessionId, "Turn 2 payload MUST send the existing sessionId");
  assert.equal(turn2.response.sessionId, turn1SessionId, "Turn 2 must preserve the same sessionId");
  assert.equal(turn2.response.answer, "You said you want to become a frontend developer.");
  assert.equal(reactState.messages.length, 4, "Conversation should now contain 4 messages");

  // Turn 3: "What is my name?"
  const turn3 = await simulateSend("What is my name?");
  assert.equal(turn3.payload.sessionId, turn1SessionId, "Turn 3 payload MUST send the same sessionId");
  assert.equal(turn3.response.sessionId, turn1SessionId, "Turn 3 must preserve the same sessionId");
  assert.equal(turn3.response.answer, "Your name is Teja.");
  assert.equal(reactState.messages.length, 6, "Conversation should now contain 6 messages");

  // User clicks "New Chat"
  simulateNewChat();
  assert.equal(reactState.sessionId, null, "New Chat must reset sessionId in React state to null");
  assert.equal(reactState.messages.length, 0, "New Chat must clear message history in React state");

  // Turn 4 in new conversation: "What is my name?"
  const turn4 = await simulateSend("What is my name?");
  assert.equal(turn4.payload.sessionId, undefined, "New Chat turn must NOT send previous sessionId");
  assert.notEqual(turn4.response.sessionId, turn1SessionId, "New Chat must receive a new distinct sessionId");
  assert.equal(turn4.response.answer, "I don't know your name yet. What should I call you?", "New Chat must NOT inherit previous memory");
});

