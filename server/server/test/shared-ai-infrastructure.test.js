"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");

const AI = require("../ai");
const { AIEngine } = AI;
const {
  toAIProviderError,
  getProviderDiagnostics,
  redactDiagnostic,
} = require("../ai/utils/providerError");
const { assertPromptBudget } = require("../ai/utils/promptBudget");
const { InMemoryVectorStore } = require("../ai/vectorstore/vectorStore");
const aiController = require("../controllers/aiController");
const ChatMessage = require("../models/ChatMessage");
const ResumeAnalysis = require("../models/ResumeAnalysis");

describe("Shared AI Infrastructure & Compatibility Adapters", () => {
  const origOpenRouterKey = process.env.OPENROUTER_API_KEY;
  const origChatCreate = ChatMessage.create;
  const origResumeCreate = ResumeAnalysis.create;

  afterEach(() => {
    if (origOpenRouterKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouterKey;
    ChatMessage.create = origChatCreate;
    ResumeAnalysis.create = origResumeCreate;
  });

  it("redacts sensitive credentials and classifies provider errors accurately", () => {
    const redacted = redactDiagnostic("Authorization: Bearer secret-jwt-123 sk-or-v1-abcdef123456 AIzaSyDummyKey123456");
    assert.equal(redacted.includes("secret-jwt-123"), false);
    assert.equal(redacted.includes("sk-or-v1-abcdef123456"), false);
    assert.equal(redacted.includes("AIzaSyDummyKey123456"), false);

    const dailyErr = toAIProviderError({
      response: {
        status: 429,
        data: { error: { message: "free-models-per-day limit exceeded", metadata: { limit_source: "free_tier" } } },
      },
    });
    assert.equal(dailyErr.code, "AI_DAILY_QUOTA_EXHAUSTED");
    assert.equal(dailyErr.retryable, false);

    const rateErr = toAIProviderError({
      response: { status: 429, headers: { "retry-after": "2" }, data: { error: { code: "rate_limit_exceeded" } } },
    });
    assert.equal(rateErr.code, "AI_RATE_LIMITED");
    assert.equal(rateErr.retryable, true);
    assert.equal(rateErr.retryAfterMs, 2000);

    const diag = getProviderDiagnostics({ status: 401, message: "Bearer my-secret-token" });
    assert.equal(diag.code, "AI_AUTH_FAILED");
    assert.equal(diag.safeDetails.includes("my-secret-token"), false);
  });

  it("enforces prompt token budgets", () => {
    assert.throws(
      () => assertPromptBudget([{ role: "user", content: "x".repeat(4000) }], 200),
      (err) => err.code === "AI_PROMPT_TOO_LARGE"
    );
  });

  it("generates text, strips think tags, and falls back on eligible errors without external API calls", async () => {
    const mockPrimary = {
      maxTokens: 256,
      async invoke() {
        const err = new Error("Rate limited");
        err.status = 429;
        throw err;
      },
    };
    const mockFallback = {
      maxTokens: 256,
      async invoke() {
        return {
          content: "<think>internal reasoning</think>Final concise answer.",
          response_metadata: { model_name: "fallback/model", finish_reason: "stop" },
        };
      },
    };

    const mockLlmService = {
      config: { model: "primary/model", fallbackModel: "fallback/model", maxPromptTokens: 1000, maxTokens: 256 },
      initialize() { return mockPrimary; },
      getClient() { return mockPrimary; },
      getFallbackClient() { return mockFallback; },
      getFallbackModel() { return "fallback/model"; },
      isInitialized() { return true; },
      isFallbackInitialized() { return true; },
    };

    const engine = new AIEngine({ llmService: mockLlmService });
    let capturedMeta = null;
    const result = await engine.generate("Explain REST APIs", {
      returnMetadata: true,
      onMetadata: (meta) => {
        capturedMeta = meta;
      },
    });

    assert.equal(result.text, "Final concise answer.");
    assert.equal(result.fallbackModelUsed, true);
    assert.equal(result.primaryErrorCode, "AI_RATE_LIMITED");
    assert.equal(capturedMeta.fallbackModelUsed, true);
  });

  it("streams responses cleanly while stripping split think tags", async () => {
    const mockPrimary = {
      maxTokens: 256,
      async *stream() {
        yield { content: "<thi" };
        yield { content: "nk>hidden trace</think>" };
        yield { content: "Hello " };
        yield { content: "world!" };
      },
    };
    const mockLlmService = {
      config: { model: "primary/model", maxPromptTokens: 1000, maxTokens: 256 },
      initialize() { return mockPrimary; },
      getClient() { return mockPrimary; },
      getFallbackClient() { return null; },
      getFallbackModel() { return null; },
      isInitialized() { return true; },
    };

    const engine = new AIEngine({ llmService: mockLlmService });
    const chunks = [];
    for await (const chunk of engine.generateStream("Say hi")) {
      chunks.push(chunk);
    }
    assert.equal(chunks.join(""), "Hello world!");
  });

  it("provides Document, TextSplitter, InMemoryVectorStore, and feature compatibility adapters", async () => {
    const docs = AI.loadText("A".repeat(1200), { topic: "node" }, "markdown");
    assert.equal(docs.length, 1);
    assert.equal(docs[0].metadata.format, "markdown");

    const split = await AI.split(docs, { chunkSize: 500, chunkOverlap: 100 });
    assert.ok(split.length >= 3);

    const mockEmbeddings = {
      async embedQuery(q) { return q.includes("node") ? [1, 0] : [0, 1]; },
      async embedDocuments(texts) { return texts.map((t) => (t.includes("node") ? [1, 0] : [0, 1])); },
    };
    const store = new InMemoryVectorStore(mockEmbeddings);
    await store.addDocuments([
      { id: "d1", pageContent: "node backend", metadata: { skill: "node" } },
      { id: "d2", pageContent: "python ml", metadata: { skill: "python" } },
    ]);
    const hits = await store.similaritySearch("node", 1);
    assert.equal(hits[0].metadata.skill, "node");

    const parsed = AI.adapters.parseJsonResponse("```json\n{\"ok\":true}\n```");
    assert.deepEqual(parsed, { ok: true });

    const capabilities = AI.adapters.getIntegrationCapabilities();
    assert.equal(capabilities.phase, "A");
    assert.ok(capabilities.readyFor.includes("communication"));
    assert.ok(capabilities.readyFor.includes("learningHub"));
  });

  it("reports AI health accurately based on configuration", async () => {
    delete process.env.OPENROUTER_API_KEY;
    const unhealthy = await AI.health();
    assert.equal(unhealthy.status, "unhealthy");

    process.env.OPENROUTER_API_KEY = "test-key";
    const healthy = await AI.health();
    assert.equal(healthy.status, "healthy");
    assert.equal(healthy.configured, true);
  });

  it("preserves existing aiController askAI and analyzeResume input validation contracts", async () => {
    const reqAsk = { body: { prompt: "   " }, files: [], user: { _id: "u1" } };
    const resAsk = {
      statusCode: 200,
      payload: null,
      status(c) { this.statusCode = c; return this; },
      json(p) { this.payload = p; return this; },
    };
    await aiController.askAI(reqAsk, resAsk);
    assert.equal(resAsk.statusCode, 400);
    assert.equal(resAsk.payload.message, "Prompt is required");

    const reqResume = { body: { resumeText: "too short" }, user: { _id: "u1" } };
    const resResume = {
      statusCode: 200,
      payload: null,
      status(c) { this.statusCode = c; return this; },
      json(p) { this.payload = p; return this; },
    };
    await aiController.analyzeResume(reqResume, resResume);
    assert.equal(resResume.statusCode, 400);
    assert.equal(resResume.payload.message, "Resume content is too short");
  });
});
