"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  QuestionBankGeneratorService,
} = require("../services/questionBank/questionBankGenerator.service");
const { toAIProviderError } = require("../ai/utils/providerError");
const questionBankController = require("../controllers/questionBankController");
const questionBankGeneratorModule = require("../services/questionBank/questionBankGenerator.service");

function validResponse() {
  return JSON.stringify({ questions: [
    { id: "r1", question: "How does React useEffect cleanup prevent stale subscriptions?", type: "descriptive", modelAnswer: "React runs cleanup before the effect runs again and on unmount.", explanation: "Cleanup releases the previous subscription and prevents stale listeners.", topic: "React effects" },
    { id: "r2", question: "Why does React reconciliation compare virtual DOM trees before updates?", type: "descriptive", modelAnswer: "React compares the rendered trees to determine which updates are needed.", explanation: "Reconciliation identifies changes before React applies updates.", topic: "React rendering" },
  ] });
}

function memoryLearningSessions() {
  const records = [];
  let id = 0;
  const matches = (record, filter) => Object.entries(filter || {}).every(([key, value]) => record[key] === value);
  return {
    records,
    async createIndexes() {},
    async findOne(filter) { return records.find((record) => matches(record, filter)) || null; },
    async findOneAndUpdate(filter, update, options = {}) {
      let record = records.find((item) => matches(item, filter));
      if (!record && options.upsert) {
        record = { _id: `session-${++id}`, ...update.$setOnInsert };
        records.push(record);
      } else if (!record) return null;
      if (update.$set) Object.assign(record, update.$set);
      return record;
    },
    async deleteOne(filter) {
      const idx = records.findIndex((record) => matches(record, filter));
      if (idx >= 0) records.splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    },
  };
}

function generator({ ai, sessionModel = memoryLearningSessions(), sleep = async () => {}, random = () => 0 } = {}) {
  const service = new QuestionBankGeneratorService({ ai: ai || { generate: async () => validResponse() }, sessionModel, sleep, random });
  return { service, sessionModel };
}

function request(overrides = {}) {
  return { role: "React Developer", category: "Technical Roles", topics: ["React rendering"], difficulty: "mixed", experienceLevel: "Intermediate", count: 2, questionType: "descriptive", ...overrides };
}

test("a genuine 429 honors Retry-After and succeeds on a bounded retry", async () => {
  let calls = 0;
  const delays = [];
  const app = generator({ ai: { generate: async () => {
    calls++;
    if (calls === 1) {
      const error = new Error("Rate limit exceeded");
      error.response = { status: 429, data: { error: { code: "rate_limit_exceeded", message: "Rate limit exceeded" } }, headers: { "retry-after": "2" } };
      throw error;
    }
    return validResponse();
  } }, sleep: async (ms) => delays.push(ms) });
  const result = await app.service.generateQuestions(request());
  assert.equal(calls, 2);
  assert.ok(delays[0] >= 2000);
  assert.equal(result.questions.length, 2);
});

test("transient provider failures retry only up to the configured bound", async () => {
  let calls = 0;
  const delays = [];
  const app = generator({ ai: { generate: async () => { calls++; const error = new Error("upstream unavailable"); error.status = 503; throw error; } }, sleep: async (ms) => delays.push(ms) });
  await assert.rejects(app.service.generateQuestions(request()), (error) => error.code === "AI_PROVIDER_UNAVAILABLE");
  assert.equal(calls, 3);
  assert.ok(delays[1] > delays[0]);
});

test("quota and authentication errors are actionable and are not retried", async () => {
  for (const [status, code, expected] of [[429, "insufficient_quota", "AI_CREDITS_EXHAUSTED"], [401, "invalid_api_key", "AI_AUTH_FAILED"]]) {
    let calls = 0;
    const app = generator({ ai: { generate: async () => { calls++; const error = new Error("provider rejected request"); error.response = { status, data: { error: { code, message: "provider rejected request" } } }; throw error; } } });
    await assert.rejects(app.service.generateQuestions(request()), (error) => error.code === expected);
    assert.equal(calls, 1);
  }
});

test("a status-400 message mentioning rate limits is not misclassified as HTTP 429", () => {
  const mapped = toAIProviderError({ status: 400, message: "rate limit field is invalid for this request" });
  assert.equal(mapped.code, "AI_INVALID_REQUEST");
  assert.equal(mapped.status, 400);
  assert.equal(mapped.retryable, false);
});

test("malformed model output is explicit and does not trigger provider retries", async () => {
  let calls = 0;
  const app = generator({ ai: { generate: async () => { calls++; return "not json"; } } });
  await assert.rejects(app.service.generateQuestions(request()), (error) => error.code === "AI_MALFORMED_RESPONSE");
  assert.equal(calls, 1);
});

test("a valid saved bank is reused without another provider call", async () => {
  let calls = 0;
  const app = generator({ ai: { generate: async () => { calls++; return validResponse(); } } });
  const first = await app.service.generateQuestions({ ...request(), userId: "user-a" });
  const second = await app.service.generateQuestions({ ...request(), userId: "user-a" });
  assert.equal(calls, 1);
  assert.equal(first.sessionId, second.sessionId);
  assert.equal(second.reused, true);
  assert.deepEqual(first.questions, second.questions);
});

test("concurrent identical requests share one generation and one persisted bank", async () => {
  let calls = 0;
  const store = memoryLearningSessions();
  store.records.push({ _id: "lesson-a", sessionId: "lesson-session-a", userId: "user-a" });
  const app = generator({ sessionModel: store, ai: { generate: async () => { calls++; await new Promise((resolve) => setTimeout(resolve, 30)); return validResponse(); } } });
  const settled = await Promise.allSettled([
    app.service.generateQuestions({ ...request(), userId: "user-a", lessonSessionId: "lesson-session-a" }),
    app.service.generateQuestions({ ...request(), userId: "user-a", lessonSessionId: "lesson-session-a" }),
  ]);
  assert.ok(settled.every((item) => item.status === "fulfilled"), settled.find((item) => item.status === "rejected")?.reason?.message);
  const [first, second] = settled.map((item) => item.value);
  assert.equal(calls, 1);
  assert.equal(first.sessionId, second.sessionId);
  assert.equal(app.sessionModel.records.filter((record) => record.questionBankIdentity).length, 1);
});

test("question banks remain isolated by user and linked learning session", async () => {
  const store = memoryLearningSessions();
  store.records.push({ _id: "lesson-a", sessionId: "lesson-session-a", userId: "user-a" });
  const app = generator({ sessionModel: store });
  const a = await app.service.generateQuestions({ ...request(), userId: "user-a", lessonSessionId: "lesson-session-a" });
  const b = await app.service.generateQuestions({ ...request(), userId: "user-b" });
  assert.notEqual(a.sessionId, b.sessionId);
  assert.equal(store.records.find((record) => record.sessionId === a.sessionId).linkedLearningSessionId, "lesson-session-a");
  await assert.rejects(app.service.generateQuestions({ ...request(), userId: "user-b", lessonSessionId: "lesson-session-a" }), /not found for this account/);
});

test("successful generation validates and persists answer keys and explanations", async () => {
  const app = generator();
  const bank = await app.service.generateQuestions({ ...request(), userId: "user-a" });
  const record = app.sessionModel.records.find((item) => item.sessionId === bank.sessionId);
  assert.equal(record.questionBankStatus, "ready");
  assert.equal(record.questionBankState.questions.length, 2);
  assert.ok(record.questionBankState.questions.every((question) => question.modelAnswer && question.explanation));
  assert.ok(record.questionBankState.questions.every((question) => question.id.startsWith(`${bank.sessionId}-`)));
});

test("question-bank API returns actionable safe errors without provider secrets", async () => {
  const original = questionBankGeneratorModule.questionBankGeneratorService.generateQuestions;
  questionBankGeneratorModule.questionBankGeneratorService.generateQuestions = async () => {
    const error = toAIProviderError({ status: 401, code: "invalid_api_key", message: "Authorization: Bearer sk-or-v1-12345678901234567890" });
    throw error;
  };
  const response = { statusCode: 200, headers: {}, status(code) { this.statusCode = code; return this; }, set(name, value) { this.headers[name] = value; return this; }, json(value) { this.body = value; return this; } };
  try {
    await questionBankController.generateQuestions({ user: { _id: "user-a" }, body: request() }, response);
  } finally {
    questionBankGeneratorModule.questionBankGeneratorService.generateQuestions = original;
  }
  assert.equal(response.statusCode, 503);
  assert.match(response.body.message, /credentials/);
  assert.doesNotMatch(JSON.stringify(response.body), /sk-or-v1|Bearer|Authorization/);
});

test("Regression: Question Bank generation does not send reasoning-disabled configuration", async () => {
  let capturedOptions = null;
  const app = generator({
    ai: {
      generate: async (messages, options) => {
        capturedOptions = options;
        return validResponse();
      },
    },
  });

  const result = await app.service.generateQuestions(request());
  assert.ok(result);
  assert.equal(result.questions.length, 2);

  // Verify that options does not disable reasoning
  assert.ok(
    !capturedOptions?.modelKwargs?.reasoning ||
    capturedOptions.modelKwargs.reasoning.effort !== "none",
    "Must not send reasoning: { effort: 'none' }"
  );
  assert.notEqual(capturedOptions?.modelKwargs?.reasoning_effort, "none");
  assert.notEqual(capturedOptions?.modelKwargs?.enable_reasoning, false);
});

test("Regression: 400 'Reasoning is mandatory for this endpoint' fails fast without retry loops", async () => {
  let calls = 0;
  const app = generator({
    ai: {
      generate: async () => {
        calls++;
        const error = new Error("Reasoning is mandatory for this endpoint and cannot be disabled.");
        error.status = 400;
        error.response = {
          status: 400,
          data: {
            error: {
              code: "400",
              message: "Reasoning is mandatory for this endpoint and cannot be disabled.",
            },
          },
        };
        throw error;
      },
    },
  });

  await assert.rejects(
    app.service.generateQuestions(request()),
    (error) => {
      assert.equal(error.code, "AI_INVALID_REQUEST");
      assert.equal(error.status, 400);
      assert.equal(error.retryable, false);
      return true;
    }
  );

  // Must fail fast after exactly 1 call (never retried)
  assert.equal(calls, 1, "HTTP 400 invalid request must not be retried");
});

test("Regression: AI engine sanitizes invalid reasoning effort none kwargs", async () => {
  const { AIEngine } = require("../ai/services/aiEngine");
  let passedKwargs = null;
  const mockClient = {
    maxTokens: 500,
    modelKwargs: {},
    invoke: async () => {
      passedKwargs = { ...mockClient.modelKwargs };
      return { content: "Test response" };
    },
  };
  const mockLLM = {
    isInitialized: () => true,
    initialize: () => {},
    getClient: () => mockClient,
  };

  const engine = new AIEngine({ llmService: mockLLM });
  await engine.generate("Hello", {
    modelKwargs: { reasoning: { effort: "none" }, otherParam: true },
  });

  // Verify that reasoning: { effort: "none" } was stripped, while otherParam was kept
  assert.equal(passedKwargs?.reasoning, undefined);
  assert.equal(passedKwargs?.otherParam, true);
});
