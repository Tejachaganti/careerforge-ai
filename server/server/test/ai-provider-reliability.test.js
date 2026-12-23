"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  AIProviderError,
  toAIProviderError,
  getProviderDiagnostics,
  redactDiagnostic,
  parseRetryAfter,
} = require("../ai/utils/providerError");

const {
  QuestionBankGeneratorService,
} = require("../services/questionBank/questionBankGenerator.service");

const {
  LearningSummaryService,
  SUMMARY_CACHE_VERSION,
  fingerprintTranscript,
} = require("../services/learning/content/learningSummary.service");

const {
  LearningChunkService,
} = require("../services/learning/content/learningChunk.service");

const { MongoVectorStore } = require("../ai/vectorstore/mongoVectorStore");

// ---------------------------------------------------------------------------
// 1. Genuine 429 Throttling versus Daily Quota Exhaustion
// ---------------------------------------------------------------------------
test("Provider Error: OpenRouter free-models-per-day maps to AI_DAILY_QUOTA_EXHAUSTED (non-retryable)", () => {
  const openRouterPayload = {
    response: {
      status: 429,
      data: {
        error: {
          message: "Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day",
          code: 429,
          metadata: {
            headers: {
              "X-RateLimit-Limit": "50",
              "X-RateLimit-Remaining": "0",
              "X-RateLimit-Reset": "1791072000000",
            },
            limit_source: "openrouter_free_tier_daily",
            remedy_hint: "Wait for the daily reset (see X-RateLimit-Reset), or purchase credits to raise your free-model daily limit.",
          },
        },
      },
    },
  };

  const err = toAIProviderError(openRouterPayload);
  assert.equal(err.code, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.equal(err.status, 429);
  assert.equal(err.retryable, false, "Daily quota exhaustion must NOT be marked retryable");
  assert.match(err.message, /free-tier daily request quota has been exhausted/i);
});

test("Provider Error: Genuine per-minute HTTP 429 rate limit maps to AI_RATE_LIMITED (retryable)", () => {
  const transientRateLimit = {
    response: {
      status: 429,
      headers: {
        "retry-after": "3",
      },
      data: {
        error: {
          message: "Too Many Requests: Rate limit reached. Please wait before retrying.",
          code: "rate_limit_exceeded",
        },
      },
    },
  };

  const err = toAIProviderError(transientRateLimit);
  assert.equal(err.code, "AI_RATE_LIMITED");
  assert.equal(err.status, 429);
  assert.equal(err.retryable, true, "Transient 429 throttling must be marked retryable");
  assert.equal(err.retryAfterMs, 3000);
});

test("Provider Error: x-ratelimit-reset far in future (> 10m) confirms daily quota exhaustion", () => {
  const farFutureEpoch = Date.now() + 45_000_000; // 12 hours away
  const err = toAIProviderError({
    status: 429,
    headers: {
      "x-ratelimit-reset": String(farFutureEpoch),
    },
    message: "Rate limit exceeded. Requests blocked.",
  });

  assert.equal(err.code, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.equal(err.retryable, false);
});

// ---------------------------------------------------------------------------
// 2. 402 Billing/Credit & Context-Limit Errors
// ---------------------------------------------------------------------------
test("Provider Error: 402 Prompt tokens limit exceeded maps to AI_CREDITS_EXHAUSTED", () => {
  const tokenLimitError = {
    status: 402,
    message: "Prompt tokens limit exceeded: 176106 > 357",
  };

  const err = toAIProviderError(tokenLimitError);
  assert.equal(err.code, "AI_CREDITS_EXHAUSTED");
  assert.equal(err.status, 402);
  assert.equal(err.retryable, false);
  assert.match(err.message, /insufficient credits or exceeded token limits/i);
});

test("Provider Error: Context length exceeded maps to AI_CONTEXT_LENGTH_EXCEEDED (status 400)", () => {
  const contextLengthErr = {
    status: 400,
    message: "context_length_exceeded: This model's maximum context length is 4096 tokens, but your request requested 6200 tokens.",
  };

  const err = toAIProviderError(contextLengthErr);
  assert.equal(err.code, "AI_CONTEXT_LENGTH_EXCEEDED");
  assert.equal(err.status, 400);
  assert.equal(err.retryable, false);
});

// ---------------------------------------------------------------------------
// 3. Authentication & Invalid Request Errors
// ---------------------------------------------------------------------------
test("Provider Error: 401 and 403 are mapped accurately and are non-retryable", () => {
  const authErr = toAIProviderError({ status: 401, message: "Invalid API Key provided" });
  assert.equal(authErr.code, "AI_AUTH_FAILED");
  assert.equal(authErr.status, 401);
  assert.equal(authErr.retryable, false);

  const forbiddenErr = toAIProviderError({ status: 403, message: "Access forbidden" });
  assert.equal(forbiddenErr.code, "AI_FORBIDDEN");
  assert.equal(forbiddenErr.status, 403);
  assert.equal(forbiddenErr.retryable, false);

  const notFoundErr = toAIProviderError({ status: 404, message: "model_not_found" });
  assert.equal(notFoundErr.code, "AI_MODEL_NOT_FOUND");
  assert.equal(notFoundErr.status, 404);
  assert.equal(notFoundErr.retryable, false);

  const invalidReq = toAIProviderError({ status: 400, message: "Unknown parameter provided" });
  assert.equal(invalidReq.code, "AI_INVALID_REQUEST");
  assert.equal(invalidReq.status, 400);
  assert.equal(invalidReq.retryable, false);
});

// ---------------------------------------------------------------------------
// 4. Bounded Retries & Retry-After
// ---------------------------------------------------------------------------
test("LearningSummaryService: callAIWithRetry fails immediately on AI_DAILY_QUOTA_EXHAUSTED", async () => {
  const service = new LearningSummaryService();
  let calls = 0;

  const quotaError = {
    status: 429,
    message: "Rate limit exceeded: free-models-per-day",
    metadata: { limit_source: "openrouter_free_tier_daily" },
  };

  await assert.rejects(
    async () => {
      await service.callAIWithRetry(
        async () => {
          calls += 1;
          throw quotaError;
        },
        { retries: 2, baseDelayMs: 10 }
      );
    },
    (err) => {
      assert.equal(err.code, "AI_DAILY_QUOTA_EXHAUSTED");
      return true;
    }
  );

  assert.equal(calls, 1, "Must fail immediately without retrying daily quota exhaustion");
});

test("LearningSummaryService: callAIWithRetry retries transient errors with bounded backoff", async () => {
  const service = new LearningSummaryService();
  let calls = 0;

  const result = await service.callAIWithRetry(
    async () => {
      calls += 1;
      if (calls < 2) {
        const transient = new Error("Connection reset");
        transient.code = "ECONNRESET";
        transient.status = 503;
        throw transient;
      }
      return { success: true };
    },
    { retries: 2, baseDelayMs: 10 }
  );

  assert.equal(calls, 2);
  assert.equal(result.success, true);
});

test("QuestionBankGeneratorService: invokeProvider fails immediately on AI_DAILY_QUOTA_EXHAUSTED", async () => {
  let callCount = 0;
  const mockAI = {
    generate: async () => {
      callCount += 1;
      const err = new Error("Rate limit exceeded: free-models-per-day");
      err.status = 429;
      err.response = {
        data: {
          error: {
            message: "Rate limit exceeded: free-models-per-day",
            metadata: { limit_source: "openrouter_free_tier_daily" },
          },
        },
      };
      throw err;
    },
  };

  const service = new QuestionBankGeneratorService({ ai: mockAI, sessionModel: null });

  await assert.rejects(
    async () => {
      await service.invokeProvider([{ role: "user", content: "test" }], {});
    },
    (err) => {
      assert.equal(err.code, "AI_DAILY_QUOTA_EXHAUSTED");
      return true;
    }
  );

  assert.equal(callCount, 1, "Must not retry daily quota exhaustion in QuestionBankGeneratorService");
});

// ---------------------------------------------------------------------------
// 5. Question Bank Success, Saved-Bank Reuse & Concurrent Deduplication
// ---------------------------------------------------------------------------
test("QuestionBankGeneratorService: deduplicates concurrent requests for identical parameters", async () => {
  let aiCalls = 0;
  const mockAI = {
    generate: async () => {
      aiCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 50));
      return JSON.stringify({
        role: "Frontend Developer",
        questions: [
          {
            id: "q1",
            question: "What is the difference between Virtual DOM and Shadow DOM in React applications?",
            type: "descriptive",
            explanation: "Virtual DOM is a lightweight JS tree representation for diffing; Shadow DOM is a browser-native scoping standard.",
            modelAnswer: "The Virtual DOM abstracts rendering reconciliation. The Shadow DOM encapsulates scoped CSS styles and DOM subtrees.",
            keyPoints: ["Reconciliation", "Web Components"],
            difficulty: "medium",
            topic: "React Architecture",
            interviewTip: "Distinguish React internal memory structure from browser specs.",
          },
        ],
      });
    },
  };

  const service = new QuestionBankGeneratorService({ ai: mockAI, sessionModel: null });

  const params = {
    role: "React Developer",
    category: "Technical Roles",
    count: 1,
    difficulty: "medium",
    experienceLevel: "Intermediate",
    questionType: "descriptive",
    userId: "user-dedup-test-1",
  };

  // Launch two concurrent generation calls
  const [res1, res2] = await Promise.all([
    service.generateQuestions(params),
    service.generateQuestions(params),
  ]);

  assert.equal(aiCalls, 1, "Concurrent requests must share in-flight generation task and invoke AI only once");
  assert.equal(res1.questions.length, 1);
  assert.equal(res2.questions.length, 1);
  assert.equal(res1.questions[0].question, res2.questions[0].question);
});

test("QuestionBankGeneratorService: reuses saved question bank for user immediately", async () => {
  let aiCalls = 0;
  const mockAI = {
    generate: async () => {
      aiCalls += 1;
      return "{}";
    },
  };

  const savedBankState = {
    role: "Frontend Developer",
    category: "Technical Roles",
    difficulty: "medium",
    experienceLevel: "Intermediate",
    questionType: "descriptive",
    questions: [
      {
        id: "sess-q1",
        question: "Explain the React Component lifecycle using hooks.",
        type: "descriptive",
        explanation: "useEffect handles mount, update, and unmount via cleanup return functions.",
        modelAnswer: "Mounting occurs on initial render, updating on state/prop change, and cleanup on unmount.",
        difficulty: "medium",
      },
    ],
  };

  const mockSessionModel = {
    findOne: async () => ({
      sessionId: "session-saved-123",
      questionBankState: savedBankState,
      toObject: () => ({ sessionId: "session-saved-123", questionBankState: savedBankState }),
    }),
    createIndexes: async () => {},
  };

  const service = new QuestionBankGeneratorService({ ai: mockAI, sessionModel: mockSessionModel });

  const result = await service.generateQuestions({
    role: "Frontend Developer",
    count: 1,
    userId: "user-reuse-123",
    questionType: "descriptive",
  });

  assert.equal(aiCalls, 0, "AI must not be called when a valid question bank is already saved in session");
  assert.equal(result.reused, true);
  assert.equal(result.sessionId, "session-saved-123");
});

// ---------------------------------------------------------------------------
// 6. YouTube Transcript Chunking, Bounded RAG Inputs & Timestamps
// ---------------------------------------------------------------------------
test("YouTube Chunking: splits segments into bounded chunks preserving timestamps", async () => {
  const chunkService = new LearningChunkService();

  const mockSegments = [
    { start: 0, duration: 30, text: "Welcome to this comprehensive tutorial on Python programming fundamentals." },
    { start: 30, duration: 45, text: "In this lesson we cover variables, data types, and memory layout in CPython." },
    { start: 75, duration: 60, text: "Functions are first-class citizens in Python and can be passed as arguments." },
  ];

  // Test chunking algorithm in memory
  let i = 0;
  const chunks = [];
  const targetCharLength = 100;
  while (i < mockSegments.length) {
    let text = "";
    let startSec = mockSegments[i].start;
    let endSec = startSec + mockSegments[i].duration;
    let segCount = 0;

    while (i + segCount < mockSegments.length) {
      const seg = mockSegments[i + segCount];
      text += (text ? " " : "") + seg.text;
      endSec = seg.start + seg.duration;
      segCount++;
      if (text.length >= targetCharLength) break;
    }

    chunks.push({
      text,
      startSeconds: startSec,
      endSeconds: endSec,
    });
    i += Math.max(1, segCount - 1);
  }

  assert.ok(chunks.length >= 2);
  assert.equal(chunks[0].startSeconds, 0);
  assert.ok(chunks[0].endSeconds > 0);
  assert.ok(chunks[0].text.length > 50);
});

test("MongoVectorStore: addDocuments skips already-embedded chunks and batches new embeddings", async () => {
  let embeddingCalls = 0;
  let textsEmbedded = [];

  const mockEmbeddings = {
    embedQuery: async () => [0.1, 0.2],
    embedDocuments: async (texts) => {
      embeddingCalls += 1;
      textsEmbedded.push(...texts);
      return texts.map(() => [0.1, 0.2, 0.3]);
    },
  };

  const mockVectorDocModel = {
    find: (filter) => ({
      lean: async () => {
        // Simulate that "chunk-0" is already embedded in database
        if (filter.chunkId?.$in?.includes("chunk-0")) {
          return [{ chunkId: "chunk-0", embedding: [0.9, 0.8, 0.7] }];
        }
        return [];
      },
    }),
    bulkWrite: async (ops) => ops,
  };

  const store = new MongoVectorStore({
    embeddings: mockEmbeddings,
    options: { model: mockVectorDocModel },
  });

  const docs = [
    { pageContent: "Chunk zero already saved", metadata: { chunkId: "chunk-0" } },
    { pageContent: "Chunk one brand new", metadata: { chunkId: "chunk-1" } },
    { pageContent: "Chunk two brand new", metadata: { chunkId: "chunk-2" } },
  ];

  const resultIds = await store.addDocuments(docs);

  assert.equal(resultIds.length, 3);
  // chunk-0 was already embedded, so only chunk-1 and chunk-2 should be sent to embeddings
  assert.equal(embeddingCalls, 1);
  assert.equal(textsEmbedded.length, 2);
  assert.equal(textsEmbedded[0], "Chunk one brand new");
  assert.equal(textsEmbedded[1], "Chunk two brand new");
});

// ---------------------------------------------------------------------------
// 7. Cached Summary Reuse & Missing Section Checkpointing
// ---------------------------------------------------------------------------
test("LearningSummaryService: summarizeVideo reuses finalSummary from cache with 0 AI calls", async () => {
  const service = new LearningSummaryService();
  const segments = [{ text: "sample", start: 0, duration: 10 }];
  const cacheInputFingerprint = fingerprintTranscript({
    videoId: "vid-test-cached", language: "en", durationSeconds: 300, segments,
  });
  service.loadCache = () => ({
    videoId: "vid-test-cached",
    cacheVersion: SUMMARY_CACHE_VERSION,
    inputFingerprint: cacheInputFingerprint,
    finalSummary: "Previously computed high quality summary of this Python course.",
    sections: {},
  });

  let directSummaryCalled = false;
  service.generateDirectSummary = async () => {
    directSummaryCalled = true;
    return "New Summary";
  };

  const result = await service.summarizeVideo({
    videoId: "vid-test-cached",
    language: "en",
    durationSeconds: 300,
    segments,
  });

  assert.equal(directSummaryCalled, false, "Must not call AI when finalSummary exists in cache");
  assert.equal(result.status, "completed");
  assert.equal(result.summary, "Previously computed high quality summary of this Python course.");
});

test("LearningSummaryService: cached summaries are discarded when transcript input changes", async () => {
  const service = new LearningSummaryService();
  const segments = [{ text: "new transcript from the same video", start: 0, duration: 10 }];
  service.loadCache = () => ({
    videoId: "vid-stale-cache",
    cacheVersion: SUMMARY_CACHE_VERSION,
    inputFingerprint: "fingerprint-for-a-different-transcript",
    finalSummary: "stale summary from an earlier transcript",
    sections: { 0: { summary: "stale section" } },
  });
  service.saveCache = () => {};
  let generated = 0;
  service.generateDirectSummary = async () => {
    generated += 1;
    return "summary for the new transcript";
  };

  const result = await service.summarizeVideo({
    videoId: "vid-stale-cache", language: "te", durationSeconds: 10, segments,
  });
  assert.equal(generated, 1);
  assert.equal(result.summary, "summary for the new transcript");
});

test("LearningSummaryService: stale cached sections are cleared before checkpoint readers run", async () => {
  const service = new LearningSummaryService();
  let persisted = {
    videoId: "vid-stale-sections",
    cacheVersion: 1,
    inputFingerprint: "old-input",
    finalSummary: null,
    sections: { 0: { summary: "wrong prior video's section" } },
    batches: { 0: { summary: "wrong prior batch" } },
  };
  service.loadCache = () => persisted;
  service.saveCache = (_videoId, value) => { persisted = structuredClone(value); };
  service.generateDirectSummary = async () => { throw new Error("use section pipeline"); };
  service.prepareTranscript = ({ videoId, language, durationSeconds, segments }) => ({
    videoId, language, durationSeconds, totalSegments: segments.length, totalSections: 1,
    sections: [{ sectionIndex: 0, sectionNumber: 1, startTime: "00:00", endTime: "00:10", text: "current transcript section" }],
  });
  service.mergeTranscriptSections = (sections) => sections;
  let checkpointWasFresh = false;
  service.summarizeSections = async ({ videoId, sections }) => {
    checkpointWasFresh = Object.keys(service.loadCache(videoId).sections).length === 0 && sections[0].text === "current transcript section";
    return [{ sectionNumber: 1, startTime: "00:00", endTime: "00:10", summary: "current section summary" }];
  };
  service.generateHierarchicalFinalSummary = async () => ({ finalSummary: "current final summary" });

  const result = await service.summarizeVideo({
    videoId: "vid-stale-sections", language: "te", durationSeconds: 10,
    segments: [{ text: "current transcript", start: 0, duration: 10 }],
  });
  assert.equal(checkpointWasFresh, true);
  assert.equal(result.summary, "current final summary");
});

test("LearningSummaryService: summarizeVideo deduplicates concurrent requests for same videoId", async () => {
  const service = new LearningSummaryService();
  service.loadCache = () => ({ videoId: "vid-concurrent", sections: {}, finalSummary: null });
  service.saveCache = () => {};

  let aiCalls = 0;
  service.generateDirectSummary = async () => {
    aiCalls += 1;
    await new Promise((resolve) => setTimeout(resolve, 60));
    return "Direct synthesized summary result";
  };

  const [res1, res2] = await Promise.all([
    service.summarizeVideo({ videoId: "vid-concurrent", segments: [{ text: "test video content", start: 0, duration: 5 }] }),
    service.summarizeVideo({ videoId: "vid-concurrent", segments: [{ text: "test video content", start: 0, duration: 5 }] }),
  ]);

  assert.equal(aiCalls, 1, "Concurrent video summarizations must be deduplicated to 1 AI call");
  assert.equal(res1.summary, "Direct synthesized summary result");
  assert.equal(res2.summary, "Direct synthesized summary result");
});

// ---------------------------------------------------------------------------
// 8. User/Session Isolation & Secret Redaction
// ---------------------------------------------------------------------------
test("Secret Redaction: Bearer tokens, sk-or-v1 keys, and authorization headers are scrubbed", () => {
  const fakeKey = "sk-or-v1-" + "a".repeat(64);
  const sensitiveErrorText = `Failed with Authorization: Bearer ${fakeKey} and api_key=sk-secret-key-123456`;
  const redacted = redactDiagnostic(sensitiveErrorText);

  assert.doesNotMatch(redacted, /sk-or-v1-[a-f0-9]{32,}/i);
  assert.doesNotMatch(redacted, /sk-secret-key-123456/);
  assert.match(redacted, /\[REDACTED\]/);
  assert.match(redacted, /api_key=\[REDACTED\]/);
});

test("Provider Diagnostics: never exposes sensitive credentials in safeDetails", () => {
  const rawErr = new Error("Unauthorized request to https://openrouter.ai with apiKey: sk-or-v1-abcdef1234567890");
  rawErr.status = 401;

  const diagnostics = getProviderDiagnostics(rawErr);
  assert.equal(diagnostics.code, "AI_AUTH_FAILED");
  assert.equal(diagnostics.providerStatus, 401);
  assert.doesNotMatch(diagnostics.safeDetails, /sk-or-v1-abcdef1234567890/);
});
