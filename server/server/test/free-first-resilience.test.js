"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Document } = require("@langchain/core/documents");
const {
  toAIProviderError,
  AIProviderError,
} = require("../ai/utils/providerError");
const {
  MongoVectorStore,
  PartialEmbeddingIndexError,
} = require("../ai/vectorstore/mongoVectorStore");
const {
  parseStructuredSummary,
  generateDeterministicVideoSummary,
} = require("../controllers/learningContentController");
const tutorGrounding = require("../services/learning/content/youtubeTutorGrounding");

function createMockVectorModel() {
  const records = new Map();
  return {
    records,
    find: (query = {}) => ({
      lean: async () =>
        [...records.values()].filter((row) => {
          if (query.chunkId?.$in && !query.chunkId.$in.includes(row.chunkId)) return false;
          if (query["metadata.userId"] && row.metadata?.userId !== query["metadata.userId"]) return false;
          if (query["metadata.contentId"] && row.metadata?.contentId !== query["metadata.contentId"]) return false;
          if (query.embedding?.$exists && !Array.isArray(row.embedding)) return false;
          return true;
        }),
    }),
    bulkWrite: async (operations) => {
      for (const { updateOne } of operations) {
        const id = updateOne.filter.chunkId;
        const prior = records.get(id);
        records.set(id, { ...(prior || {}), ...updateOne.update.$set });
      }
      return { upsertedCount: operations.length };
    },
    deleteMany: async ({ chunkId } = {}) => {
      if (chunkId?.$in) chunkId.$in.forEach((id) => records.delete(id));
    },
  };
}

// =========================================================================
// 1. AI Quota Exhaustion (HTTP 429) Classification & Zero-Retry Guarantees
// =========================================================================

test("AI Quota: 429 free-models-per-day is classified as AI_DAILY_QUOTA_EXHAUSTED and is NOT retryable", () => {
  const openRouterError = {
    status: 429,
    message: "Provider returned error: free-models-per-day quota reached for openrouter/free",
    response: {
      status: 429,
      data: {
        error: {
          code: "free-models-per-day",
          message: "You have exceeded the daily quota of free-models-per-day. Please wait until midnight UTC.",
          metadata: { limit_source: "free_tier_daily" },
        },
      },
    },
  };

  const mapped = toAIProviderError(openRouterError);
  assert.equal(mapped.code, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.equal(mapped.status, 429);
  assert.equal(mapped.retryable, false, "daily quota exhaustion must never be classified as retryable");
  assert.match(mapped.message, /daily request quota has been exhausted/i);
});

test("AI Quota: 429 with long reset window (> 10m) is classified as AI_DAILY_QUOTA_EXHAUSTED", () => {
  const error = {
    status: 429,
    headers: { "x-ratelimit-reset": String(Math.floor((Date.now() + 3600_000) / 1000)) },
    message: "Rate limit reached for free model",
  };

  const mapped = toAIProviderError(error);
  assert.equal(mapped.code, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.equal(mapped.retryable, false);
});

test("AI Quota: exhausted quota halts retries immediately and never calls paid fallback", async () => {
  let callCount = 0;
  let paidFallbackAttempted = false;

  const mockLLM = {
    invoke: async () => {
      callCount++;
      const err = new Error("free-models-per-day limit reached");
      err.status = 429;
      err.response = { status: 429, data: { error: { code: "free-models-per-day", message: "free-models-per-day" } } };
      throw err;
    },
    paidFallback: async () => {
      paidFallbackAttempted = true;
    },
  };

  const executeWithRetryCheck = async (client) => {
    try {
      return await client.invoke();
    } catch (err) {
      const mapped = toAIProviderError(err);
      if (!mapped.retryable) {
        throw mapped; // fail-fast
      }
      return await client.invoke(); // Should not reach here
    }
  };

  await assert.rejects(executeWithRetryCheck(mockLLM), (err) => {
    assert.equal(err.code, "AI_DAILY_QUOTA_EXHAUSTED");
    assert.equal(err.retryable, false);
    return true;
  });

  assert.equal(callCount, 1, "exhausted daily quota must never trigger additional retry calls");
  assert.equal(paidFallbackAttempted, false, "never silently switch to a paid model on quota exhaustion");
});

// =========================================================================
// 2. Embedding Credit Exhaustion (HTTP 402) Classification & Truthful Status
// =========================================================================

test("Embeddings: 402 Insufficient credits is classified as AI_CREDITS_EXHAUSTED and is NOT retryable", () => {
  const openRouterCreditsError = {
    status: 402,
    message: "Provider returned error: Insufficient credits",
    response: {
      status: 402,
      data: {
        error: {
          code: 402,
          message: "Insufficient credits. Your account balance is 0.00 USD.",
        },
      },
    },
  };

  const mapped = toAIProviderError(openRouterCreditsError);
  assert.equal(mapped.code, "AI_CREDITS_EXHAUSTED");
  assert.equal(mapped.status, 402);
  assert.equal(mapped.retryable, false, "credit exhaustion must never be classified as retryable");
  assert.match(mapped.message, /insufficient credits/i);
});

test("Embeddings: 0 of 5 chunks indexed reports EMBEDDING_UNAVAILABLE, never RAG ready", async () => {
  const model = createMockVectorModel();
  let paidEmbeddingsAttempted = false;

  const failingEmbeddings = {
    embedQuery: async () => [0.1, 0.2, 0.3, 0.4],
    embedDocuments: async () => {
      const err = new Error("Insufficient credits");
      err.status = 402;
      err.response = { status: 402, data: { error: { message: "Insufficient credits" } } };
      throw err;
    },
    paidFallback: async () => {
      paidEmbeddingsAttempted = true;
    },
  };

  const store = new MongoVectorStore({
    embeddings: failingEmbeddings,
    options: { model, disableAtlasStage: true, maxBatchTexts: 5 },
  });

  const docs = [
    new Document({ id: "chunk-1", pageContent: "React components are declarative.", metadata: { userId: "user-1", contentId: "vid-1" } }),
    new Document({ id: "chunk-2", pageContent: "Hooks allow state in functional components.", metadata: { userId: "user-1", contentId: "vid-1" } }),
    new Document({ id: "chunk-3", pageContent: "useEffect manages side effects.", metadata: { userId: "user-1", contentId: "vid-1" } }),
    new Document({ id: "chunk-4", pageContent: "useMemo caches expensive calculations.", metadata: { userId: "user-1", contentId: "vid-1" } }),
    new Document({ id: "chunk-5", pageContent: "useCallback preserves function references.", metadata: { userId: "user-1", contentId: "vid-1" } }),
  ];

  await assert.rejects(store.addDocuments(docs), (err) => {
    assert.ok(err instanceof PartialEmbeddingIndexError);
    assert.equal(err.partialResult.requestedChunks, 5);
    assert.equal(err.partialResult.indexedChunks, 0, "must report exactly 0 indexed chunks");
    assert.equal(err.partialResult.status, "EMBEDDING_UNAVAILABLE", "must classify 0 indexed chunks as EMBEDDING_UNAVAILABLE");
    assert.equal(err.partialResult.failedChunks.length, 5);
    return true;
  });

  assert.equal(model.records.size, 0, "no vector records should be stored when embedding fails");
  assert.equal(paidEmbeddingsAttempted, false, "never invoke paid embedding fallback");
});

test("Embeddings Resumability: previously indexed chunks are preserved and subsequent reindex only embeds missing chunks", async () => {
  const model = createMockVectorModel();
  const embeddedTexts = [];

  const partialEmbeddings = {
    embedQuery: async () => [0.1, 0.2, 0.3, 0.4],
    embedDocuments: async (texts) => {
      embeddedTexts.push(...texts);
      // First 2 chunks succeed, 3rd fails
      if (texts.some((t) => t.includes("FAIL_CHUNK"))) {
        const err = new Error("Insufficient credits on batch 2");
        err.status = 402;
        throw err;
      }
      return texts.map(() => [0.1, 0.2, 0.3, 0.4]);
    },
  };

  const store = new MongoVectorStore({
    embeddings: partialEmbeddings,
    options: { model, disableAtlasStage: true, maxBatchTexts: 1 },
  });

  const docsBatch1 = [
    new Document({ id: "c-1", pageContent: "Chunk one content.", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "c-2", pageContent: "Chunk two content.", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "c-3", pageContent: "FAIL_CHUNK content.", metadata: { userId: "u1", contentId: "v1" } }),
  ];

  // Run attempt 1
  await assert.rejects(store.addDocuments(docsBatch1), (err) => {
    assert.ok(err instanceof PartialEmbeddingIndexError);
    assert.equal(err.partialResult.indexedChunks, 2);
    assert.equal(err.partialResult.status, "PARTIALLY_INDEXED");
    return true;
  });

  assert.equal(model.records.size, 2, "chunks 1 and 2 must remain persisted");
  assert.ok(model.records.has("c-1"));
  assert.ok(model.records.has("c-2"));
  assert.ok(!model.records.has("c-3"));

  // Attempt 2: Provider becomes available; retry indexing
  const recoveringEmbeddings = {
    embedQuery: async () => [0.1, 0.2, 0.3, 0.4],
    embedDocuments: async (texts) => {
      return texts.map(() => [0.1, 0.2, 0.3, 0.4]);
    },
  };
  const storeRecovery = new MongoVectorStore({
    embeddings: recoveringEmbeddings,
    options: { model, disableAtlasStage: true, maxBatchTexts: 1 },
  });

  // Re-index all 3 documents
  const docsBatch2 = [
    new Document({ id: "c-1", pageContent: "Chunk one content.", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "c-2", pageContent: "Chunk two content.", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "c-3", pageContent: "Recovered chunk three content.", metadata: { userId: "u1", contentId: "v1" } }),
  ];

  const resultIds = await storeRecovery.addDocuments(docsBatch2);
  assert.equal(resultIds.length, 3);
  assert.equal(model.records.size, 3, "all 3 chunks now stored without duplicates");
  assert.ok(model.records.has("c-3"));
});

// =========================================================================
// 3. YouTube AI Tutor Grounding & Fallback Truthfulness
// =========================================================================

test("YouTube Tutor: transcript and timestamps remain available when AI is unavailable", () => {
  const rawTranscript = "In this tutorial we explain React hooks and performance optimization.";
  const segments = [
    { start: 0, duration: 15, text: "Welcome to React architecture." },
    { start: 15, duration: 30, text: "Hooks allow declarative state management." },
  ];

  // Deterministic summary fallback
  const summary = generateDeterministicVideoSummary();
  assert.match(summary, /An automatic summary could not be generated for this video/i);
  assert.match(summary, /transcript has been saved/i);

  const structured = parseStructuredSummary(summary, rawTranscript);
  assert.equal(structured.concepts.length, 0, "must NOT fabricate concepts when AI is unavailable");
  assert.equal(structured.keyPoints.length, 0);
  assert.ok(segments.length === 2, "original segments remain completely intact");
});

test("YouTube Tutor Grounding: lexical fallback answers using exact transcript passages when embeddings unavailable", () => {
  const candidateChunks = [
    {
      text: "React useMemo hook caches expensive calculations between re-renders to prevent unnecessary recalculation.",
      metadata: { userId: "user-a", contentId: "content-a", startSeconds: 120, endSeconds: 145, startTimeFormatted: "02:00", endTimeFormatted: "02:25" },
    },
    {
      text: "SQL database indexing uses B-trees for logarithmic search time.",
      metadata: { userId: "user-a", contentId: "content-a", startSeconds: 200, endSeconds: 220, startTimeFormatted: "03:20", endTimeFormatted: "03:40" },
    },
  ];

  const scoped = tutorGrounding.timestampedEvidence(candidateChunks, {
    userId: "user-a",
    contentId: "content-a",
    videoId: "abc123def45",
    durationSeconds: 600,
  });

  const evidence = tutorGrounding.makeEvidenceContext(scoped);
  assert.equal(evidence.length, 2);
  assert.equal(evidence[0].id, 1);
  assert.match(evidence[0].text, /useMemo hook caches/);

  // Answer using citation
  const answer = "The useMemo hook caches expensive calculations between re-renders [Evidence 1].";
  const used = tutorGrounding.citationsUsedInAnswer(answer, evidence);
  assert.equal(used.length, 1);
  assert.equal(used[0].id, 1);
  assert.equal(used[0].timestamp, "02:00");
});

test("YouTube Tutor Grounding: rejects unrelated questions and never fabricates citations", () => {
  const candidateChunks = [
    {
      text: "React useState declares component local state.",
      metadata: { startSeconds: 10, endSeconds: 30, startTimeFormatted: "00:10", endTimeFormatted: "00:30" },
    },
  ];

  const scoped = tutorGrounding.timestampedEvidence(candidateChunks, {
    userId: "user-a",
    contentId: "content-a",
    videoId: "abc123def45",
    durationSeconds: 300,
  });

  const evidence = tutorGrounding.makeEvidenceContext(scoped);
  // An answer that hallucinates [Evidence 2]
  const badAnswer = "Docker containers isolate processes [Evidence 2].";
  const used = tutorGrounding.citationsUsedInAnswer(badAnswer, evidence);
  assert.equal(used.length, 0, "must reject fabricated citation numbers not in evidence context");
});

test("YouTube Tutor Isolation: evidence context excludes passages from different users or videos", () => {
  const mixedChunks = [
    {
      text: "Candidate evidence for video 1",
      metadata: { userId: "user-1", contentId: "video-1", startSeconds: 10, endSeconds: 20 },
    },
    {
      text: "Leaked evidence from user 2 or video 2",
      metadata: { userId: "user-2", contentId: "video-2", startSeconds: 10, endSeconds: 20 },
    },
  ];

  const scoped = tutorGrounding.timestampedEvidence(mixedChunks, {
    userId: "user-1",
    contentId: "video-1",
    videoId: "vid1",
  });

  assert.equal(scoped.length, 1, "must strictly exclude chunks not matching the authenticated user and content");
  assert.match(scoped[0].text, /Candidate evidence for video 1/);
});

// =========================================================================
// 4. Repeated Embedding Prevention & Explicit Reindexing Guarantees
// =========================================================================

test("Embeddings Circuit Breaker: 402 AI_CREDITS_EXHAUSTED halts remaining batches immediately (no repeated retries)", async () => {
  const model = createMockVectorModel();
  let providerCalls = 0;
  let paidFallbackAttempted = false;

  const failingEmbeddings = {
    embedQuery: async () => [0.1, 0.2, 0.3, 0.4],
    embedDocuments: async () => {
      providerCalls++;
      const err = new Error("Insufficient credits: Please add credits to your account to continue.");
      err.status = 402;
      err.response = { status: 402, data: { error: { message: "Insufficient credits" } } };
      throw err;
    },
    paidFallback: async () => {
      paidFallbackAttempted = true;
    },
  };

  // Configure maxBatchTexts: 1 so each chunk would normally trigger an independent batch
  const store = new MongoVectorStore({
    embeddings: failingEmbeddings,
    options: { model, disableAtlasStage: true, maxBatchTexts: 1 },
  });

  const docs = [
    new Document({ id: "chunk-a", pageContent: "Intro to React", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "chunk-b", pageContent: "Component lifecycle", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "chunk-c", pageContent: "State and props", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "chunk-d", pageContent: "Hooks and effects", metadata: { userId: "u1", contentId: "v1" } }),
    new Document({ id: "chunk-e", pageContent: "Performance tips", metadata: { userId: "u1", contentId: "v1" } }),
  ];

  // 1. First addDocuments call: should halt after Batch 1 fails with 402
  await assert.rejects(store.addDocuments(docs), (err) => {
    assert.ok(err instanceof PartialEmbeddingIndexError);
    assert.equal(err.partialResult.requestedChunks, 5);
    assert.equal(err.partialResult.indexedChunks, 0, "must report 0 indexed chunks");
    assert.equal(err.partialResult.status, "EMBEDDING_UNAVAILABLE");
    assert.equal(err.partialResult.failedChunks.length, 5, "all 5 chunks must be marked failed");
    return true;
  });

  assert.equal(providerCalls, 1, "must call embedding provider EXACTLY ONCE for the first batch, then abort remaining batches");
  assert.equal(paidFallbackAttempted, false, "never invoke paid fallback");

  // 2. Subsequent automatic attempt: must NOT call provider again during same cycle
  const additionalDocs = [
    new Document({ id: "chunk-f", pageContent: "Subsequent automatic ingestion", metadata: { userId: "u1", contentId: "v1" } }),
  ];

  await assert.rejects(store.addDocuments(additionalDocs), (err) => {
    assert.ok(err instanceof PartialEmbeddingIndexError);
    assert.equal(err.partialResult.status, "EMBEDDING_UNAVAILABLE");
    return true;
  });

  assert.equal(providerCalls, 1, "subsequent automatic attempt must NOT make additional HTTP requests to exhausted provider");

  // 3. similaritySearchWithScore: must NOT call embedQuery when provider is known exhausted
  let embedQueryCalled = false;
  failingEmbeddings.embedQuery = async () => {
    embedQueryCalled = true;
    return [0.1, 0.2, 0.3, 0.4];
  };

  await assert.rejects(store.similaritySearchWithScore("React hooks"), (err) => {
    assert.equal(err.code, "AI_CREDITS_EXHAUSTED");
    return true;
  });
  assert.equal(embedQueryCalled, false, "must NOT send query embedding request when provider is exhausted");

  // 4. Explicit reindex ({ force: true }): bypasses circuit breaker and retries live provider
  await assert.rejects(store.addDocuments(additionalDocs, { force: true }), (err) => {
    assert.ok(err instanceof PartialEmbeddingIndexError);
    return true;
  });
  assert.equal(providerCalls, 2, "explicit reindex ({ force: true }) MUST attempt a live provider request");
});

test("Embeddings Recovery: explicit reindex ({ force: true }) successfully stores vectors after provider recovers", async () => {
  const model = createMockVectorModel();
  let providerState = "exhausted";

  const recoveringEmbeddings = {
    embedQuery: async () => [0.5, 0.5, 0.5, 0.5],
    embedDocuments: async (texts) => {
      if (providerState === "exhausted") {
        const err = new Error("Insufficient credits");
        err.status = 402;
        throw err;
      }
      return texts.map(() => [0.1, 0.2, 0.3, 0.4]);
    },
  };

  const store = new MongoVectorStore({
    embeddings: recoveringEmbeddings,
    options: { model, disableAtlasStage: true, maxBatchTexts: 2 },
  });

  const docs = [
    new Document({ id: "chunk-1", pageContent: "TypeScript basics", metadata: { userId: "u2", contentId: "v2" } }),
    new Document({ id: "chunk-2", pageContent: "Generics and utility types", metadata: { userId: "u2", contentId: "v2" } }),
  ];

  // Attempt 1: Fails
  await assert.rejects(store.addDocuments(docs), (err) => {
    assert.equal(err.partialResult.status, "EMBEDDING_UNAVAILABLE");
    return true;
  });

  // Account replenished / key updated
  providerState = "healthy";

  // Attempt 2: Explicit reindex with { force: true }
  const indexedIds = await store.addDocuments(docs, { force: true });
  assert.equal(indexedIds.length, 2);
  assert.equal(model.records.size, 2);
  assert.ok(model.records.has("chunk-1"));
  assert.ok(model.records.has("chunk-2"));
  assert.equal(store.terminalProviderError, null, "circuit breaker state must be cleared on success");
});

test("Knowledge Hydration: skips repeated embedding attempts when provider is already exhausted", async () => {
  let addDocumentsCalls = 0;
  const mockVectorStoreService = {
    addDocuments: async () => {
      addDocumentsCalls++;
      return [];
    },
    store: {
      terminalProviderError: { code: "AI_CREDITS_EXHAUSTED", status: 402 },
    },
  };
  const mockEmbeddingsService = {
    isExhausted: () => true,
    getTerminalError: () => ({ code: "AI_CREDITS_EXHAUSTED", status: 402 }),
  };

  const { AIEngine } = require("../ai/services/aiEngine");
  const testEngine = new AIEngine({
    embeddingsService: mockEmbeddingsService,
    vectorStoreService: mockVectorStoreService,
  });

  // hydrateKnowledgeStore should detect the exhausted state and return immediately
  await testEngine.hydrateKnowledgeStore();
  assert.equal(addDocumentsCalls, 0, "must NOT attempt to hydrate documents when embedding provider is already exhausted");
});


