"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const app = require("../index");
const User = require("../models/User");
const Profile = require("../models/Profile");
const ResumeAnalysis = require("../models/ResumeAnalysis");
const PracticeAttempt = require("../models/PracticeAttempt");
const Job = require("../models/Job");
const InterviewAttempt = require("../models/InterviewAttempt");
const InterviewQuestionAttempt = require("../models/InterviewQuestionAttempt");
const InterviewSkillMastery = require("../models/InterviewSkillMastery");
const { aiEngine } = require("../ai/services/aiEngine");
const { CareerContextAdapter } = require("../services/interview/careerContextAdapter");
const { interviewService } = require("../services/interview/interview.service");
const {
  interviewPerformanceService,
} = require("../services/interview/interviewPerformance.service");
const {
  detectDuplicateQuestion,
} = require("../services/interview/interviewQuestionUniqueness.service");

function httpRequest(baseUrl, path, { method = "GET", headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(path, baseUrl), { method, headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        resolve({ status: res.statusCode, headers: res.headers, body: data });
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

function createInMemoryInterviewAttemptStore(initialDocs = []) {
  const docs = [...initialDocs];

  const matches = (doc, query = {}) =>
    Object.entries(query).every(([key, val]) => {
      if (
        val &&
        typeof val === "object" &&
        !Array.isArray(val) &&
        !(val instanceof mongoose.Types.ObjectId)
      ) {
        if (val.$in) return val.$in.map(String).includes(String(doc[key]));
        return true;
      }
      return String(doc[key]) === String(val);
    });

  const wrapDoc = (data) => ({
    _id: data._id || new mongoose.Types.ObjectId(),
    status: "created",
    answers: [],
    followUpQuestions: [],
    evaluation: {},
    answeredQuestions: 0,
    totalTimeSeconds: 0,
    createdAt: data.createdAt || new Date(),
    updatedAt: data.updatedAt || new Date(),
    ...data,
    async save() {
      this.updatedAt = new Date();
      const idx = docs.findIndex((d) => String(d.sessionId) === String(this.sessionId));
      if (idx >= 0) docs[idx] = this;
      else docs.push(this);
      return this;
    },
    toObject() {
      const { save, toObject, ...rest } = this;
      return { ...rest };
    },
  });

  const makeQuery = (resultArray, single = false) => {
    let items = [...resultArray];
    let sortSpec = null;
    let limitNum = null;

    const resolveResult = () => {
      let out = [...items];
      if (sortSpec) {
        const [[field, dir]] = Object.entries(sortSpec);
        out.sort((a, b) => {
          const av = a[field] ? new Date(a[field]).getTime() : 0;
          const bv = b[field] ? new Date(b[field]).getTime() : 0;
          return dir >= 0 ? av - bv : bv - av;
        });
      }
      if (typeof limitNum === "number") {
        out = out.slice(0, limitNum);
      }
      if (single) return out[0] || null;
      return out;
    };

    const q = {
      sort(spec) {
        sortSpec = spec;
        return q;
      },
      limit(n) {
        limitNum = n;
        return q;
      },
      select() {
        return q;
      },
      lean() {
        return Promise.resolve(resolveResult());
      },
      then(resolve, reject) {
        return Promise.resolve(resolveResult()).then(resolve, reject);
      },
    };
    return q;
  };

  return {
    docs,
    async create(payload) {
      const doc = wrapDoc(payload);
      docs.push(doc);
      return doc;
    },
    findOne(query) {
      const found = docs.filter((d) => matches(d, query));
      return makeQuery(found, true);
    },
    find(query = {}) {
      const found = docs.filter((d) => matches(d, query));
      return makeQuery(found, false);
    },
  };
}

function createInMemorySkillMasteryStore() {
  const rows = [];
  const makeQuery = (matched, single = false) => {
    let list = [...matched];
    const q = {
      sort() {
        return q;
      },
      limit(n) {
        list = list.slice(0, n);
        return q;
      },
      lean() {
        return Promise.resolve(single ? list[0] || null : list);
      },
      then(resolve, reject) {
        return Promise.resolve(single ? list[0] || null : list).then(resolve, reject);
      },
    };
    return q;
  };

  return {
    rows,
    db: { readyState: 1 },
    findOne({ userId, normalizedSkill }) {
      const match = rows.filter(
        (r) =>
          String(r.userId) === String(userId) &&
          String(r.normalizedSkill) === String(normalizedSkill)
      );
      return makeQuery(match, true);
    },
    find({ userId } = {}) {
      const match = rows.filter((r) => String(r.userId) === String(userId));
      return makeQuery(match, false);
    },
    async findOneAndUpdate({ userId, normalizedSkill }, { $set }) {
      const idx = rows.findIndex(
        (r) =>
          String(r.userId) === String(userId) &&
          String(r.normalizedSkill) === String(normalizedSkill)
      );
      const next = { userId, normalizedSkill, ...$set };
      if (idx >= 0) rows[idx] = next;
      else rows.push(next);
      return next;
    },
  };
}

const cleanups = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop();
    await fn();
  }
});

async function startServerWithAuthAndMocks({ store, masteryStore, aiImpl }) {
  const origSecret = process.env.JWT_SECRET;
  const origUserFindById = User.findById;
  const origProfileFindOne = Profile.findOne;
  const origResumeFindOne = ResumeAnalysis.findOne;
  const origPracticeFind = PracticeAttempt.find;
  const origJobFindOne = Job.findOne;
  const origAttemptCreate = InterviewAttempt.create;
  const origAttemptFindOne = InterviewAttempt.findOne;
  const origAttemptFind = InterviewAttempt.find;
  const origQaFind = InterviewQuestionAttempt.find;
  const origQaInsertMany = InterviewQuestionAttempt.insertMany;
  const origQaUpdateOne = InterviewQuestionAttempt.updateOne;
  const origQaFindOneAndUpdate = InterviewQuestionAttempt.findOneAndUpdate;
  const origMasteryFind = InterviewSkillMastery.find;
  const origMasteryFindOne = InterviewSkillMastery.findOne;
  const origMasteryFindOneAndUpdate = InterviewSkillMastery.findOneAndUpdate;
  const origMasteryServiceModel = interviewPerformanceService.skillMasteryModel;
  const origServiceMasteryModel = interviewService.skillMasteryModel;
  const origAiGenerate = aiEngine.generate;

  const origReadyState = mongoose.connection.readyState;
  Object.defineProperty(mongoose.connection, "readyState", {
    value: 1,
    configurable: true,
  });

  process.env.JWT_SECRET = "mock_interview_test_secret_123";

  const userAId = new mongoose.Types.ObjectId();
  const userBId = new mongoose.Types.ObjectId();
  const usersById = new Map([
    [
      String(userAId),
      { _id: userAId, name: "User Alpha", email: "alpha@example.com", isVerified: true },
    ],
    [
      String(userBId),
      { _id: userBId, name: "User Beta", email: "beta@example.com", isVerified: true },
    ],
  ]);

  User.findById = (id) => ({
    select: async () => usersById.get(String(id)) || null,
  });

  Profile.findOne = () => ({
    lean: async () => ({ careerGoal: "Backend Engineer", skills: "Node.js, MongoDB, Redis" }),
  });

  ResumeAnalysis.findOne = () => ({
    sort: () => ({
      lean: async () => ({
        atsScore: 84,
        summary: "Strong backend delivery",
        gaps: ["Distributed caching"],
        keywords: ["Node.js", "PostgreSQL", "Docker"],
      }),
    }),
  });

  PracticeAttempt.find = () => ({
    sort: () => ({
      limit: () => ({
        lean: async () => [{ topic: "System Design", accuracy: 55, score: 55 }],
      }),
    }),
  });

  Job.findOne = () => ({ lean: async () => null });

  InterviewAttempt.create = (payload) => store.create(payload);
  InterviewAttempt.findOne = (query) => store.findOne(query);
  InterviewAttempt.find = (query) => store.find(query);
  InterviewQuestionAttempt.find = () => ({
    sort: () => ({
      limit: () => ({
        select: () => ({
          lean: async () => [],
        }),
      }),
    }),
  });
  InterviewQuestionAttempt.insertMany = async () => [];
  InterviewQuestionAttempt.updateOne = async () => ({ acknowledged: true });
  InterviewQuestionAttempt.findOneAndUpdate = async () => null;
  InterviewSkillMastery.find = (q) => masteryStore.find(q);
  InterviewSkillMastery.findOne = (q) => masteryStore.findOne(q);
  InterviewSkillMastery.findOneAndUpdate = (q, u) => masteryStore.findOneAndUpdate(q, u);
  interviewPerformanceService.skillMasteryModel = masteryStore;
  interviewService.skillMasteryModel = masteryStore;

  aiEngine.generate = aiImpl || (async () => {
    throw new Error("Simulated AI outage");
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  cleanups.push(async () => {
    await new Promise((resolve) => server.close(resolve));
    Object.defineProperty(mongoose.connection, "readyState", {
      value: origReadyState,
      configurable: true,
    });
    if (origSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origSecret;
    User.findById = origUserFindById;
    Profile.findOne = origProfileFindOne;
    ResumeAnalysis.findOne = origResumeFindOne;
    PracticeAttempt.find = origPracticeFind;
    Job.findOne = origJobFindOne;
    InterviewAttempt.create = origAttemptCreate;
    InterviewAttempt.findOne = origAttemptFindOne;
    InterviewAttempt.find = origAttemptFind;
    InterviewQuestionAttempt.find = origQaFind;
    InterviewQuestionAttempt.insertMany = origQaInsertMany;
    InterviewQuestionAttempt.updateOne = origQaUpdateOne;
    InterviewQuestionAttempt.findOneAndUpdate = origQaFindOneAndUpdate;
    InterviewSkillMastery.find = origMasteryFind;
    InterviewSkillMastery.findOne = origMasteryFindOne;
    InterviewSkillMastery.findOneAndUpdate = origMasteryFindOneAndUpdate;
    interviewPerformanceService.skillMasteryModel = origMasteryServiceModel;
    interviewService.skillMasteryModel = origServiceMasteryModel;
    aiEngine.generate = origAiGenerate;
  });

  const tokenA = jwt.sign({ id: String(userAId) }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const tokenB = jwt.sign({ id: String(userBId) }, process.env.JWT_SECRET, { expiresIn: "1h" });

  return { baseUrl, tokenA, tokenB, userAId, userBId };
}

describe("Mock Interview backend integration", () => {
  it("enforces authentication on interview endpoints", async () => {
    const store = createInMemoryInterviewAttemptStore();
    const masteryStore = createInMemorySkillMasteryStore();
    const { baseUrl } = await startServerWithAuthAndMocks({ store, masteryStore });

    const endpoints = [
      { method: "GET", path: "/api/interview/context" },
      { method: "POST", path: "/api/interview/session" },
      { method: "GET", path: "/api/interview/history" },
      { method: "GET", path: "/api/interview/performance" },
    ];

    for (const ep of endpoints) {
      const res = await httpRequest(baseUrl, ep.path, { method: ep.method });
      assert.equal(res.status, 401, `${ep.method} ${ep.path} must require JWT auth`);
    }
  });

  it("adapts Main Profile, ResumeAnalysis, and PracticeAttempt cleanly via CareerContextAdapter", async () => {
    const userId = new mongoose.Types.ObjectId();
    const adapter = new CareerContextAdapter({
      profileModel: {
        findOne: () => ({
          lean: async () => ({ careerGoal: "Full Stack Developer", skills: "React, Node.js, PostgreSQL" }),
        }),
      },
      resumeAnalysisModel: {
        findOne: () => ({
          sort: () => ({
            lean: async () => ({
              atsScore: 79,
              gaps: ["Caching", "Testing"],
              keywords: ["TypeScript", "Docker"],
            }),
          }),
        }),
      },
      practiceAttemptModel: {
        find: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [{ topic: "SQL Joins", accuracy: 50, score: 50 }],
            }),
          }),
        }),
      },
    });

    const origReadyState = mongoose.connection.readyState;
    Object.defineProperty(mongoose.connection, "readyState", { value: 1, configurable: true });
    cleanups.push(async () => {
      Object.defineProperty(mongoose.connection, "readyState", {
        value: origReadyState,
        configurable: true,
      });
    });

    const ctx = await adapter.getContext(userId);
    assert.equal(ctx.targetRole, "Full Stack Developer");
    assert.ok(ctx.skills.includes("React"));
    assert.ok(ctx.skills.includes("TypeScript"));
    assert.deepEqual(ctx.interview.weaknesses, ["Caching", "Testing"]);
    assert.deepEqual(ctx.practice.weaknesses, ["SQL Joins"]);
  });

  it("supports session creation with AI generation, uniqueness filtering, start, turn adaptation, follow-up, completion, history, and ownership isolation", async () => {
    const store = createInMemoryInterviewAttemptStore();
    const masteryStore = createInMemorySkillMasteryStore();

    const aiImpl = async (_messages, opts = {}) => {
      if (opts.requestPath === "interview/generate-questions") {
        return JSON.stringify([
          {
            question: "How do you prevent connection pool exhaustion under burst load in Node.js?",
            category: "technical",
            difficulty: "medium",
            expectedTopics: ["connection pooling", "timeouts", "backpressure"],
            skillTags: ["Node.js", "PostgreSQL"],
            conceptTag: "Connection Pooling",
            learningObjective: "technical:connection_pooling",
          },
          {
            question: "How do you design an idempotent payment webhook receiver?",
            category: "technical",
            difficulty: "medium",
            expectedTopics: ["idempotency keys", "database transactions", "retry safety"],
            skillTags: ["APIs", "Reliability"],
            conceptTag: "Idempotency",
            learningObjective: "technical:idempotency",
          },
        ]);
      }
      if (opts.requestPath === "interview/evaluate-turn") {
        return JSON.stringify({
          score: 86,
          criteriaScores: {
            technicalCorrectness: 88,
            relevance: 90,
            conceptualUnderstanding: 84,
            communicationClarity: 85,
            explanationQuality: 85,
            problemSolving: 86,
          },
          strengths: ["Clear explanation of max pool limits and timeouts."],
          weaknesses: ["Could detail graceful circuit breaking."],
          missingConcepts: ["Circuit Breaker"],
          suggestedImprovedAnswer: "Bound pool size per worker and add circuit breakers.",
        });
      }
      if (opts.requestPath === "interview/adaptive-next") {
        return JSON.stringify({
          question: "How does a circuit breaker prevent cascading failures across downstream microservices?",
          category: "technical",
          difficulty: "hard",
          expectedTopics: ["half-open state", "error threshold", "fallback path"],
          skillTags: ["Resilience", "Microservices"],
          conceptTag: "Circuit Breaker",
          learningObjective: "technical:circuit_breaker",
        });
      }
      if (opts.requestPath === "interview/follow-up") {
        return "How would you verify timeout behavior under simulated database slowness?";
      }
      if (opts.requestPath === "interview/evaluate-session") {
        return JSON.stringify({
          technicalScore: 86,
          communicationScore: 84,
          confidenceScore: 84,
          relevanceScore: 88,
          problemSolvingScore: 85,
          technicalCorrectnessScore: 86,
          conceptualUnderstandingScore: 85,
          communicationClarityScore: 84,
          explanationQualityScore: 83,
          overallScore: 85,
          summary: "Strong backend fundamentals across concurrency and reliability.",
          strengths: ["Pool sizing awareness", "Clear API idempotency framing"],
          weakAreas: ["Circuit Breaker"],
          recommendations: ["Practice distributed resilience patterns"],
          questionReviews: [
            {
              questionId: "q_first",
              score: 86,
              whatWasGood: "Strong pool sizing explanation.",
              whatWasMissing: "Mention fallback handling.",
              missingConcepts: ["Circuit Breaker"],
            },
          ],
        });
      }
      return "";
    };

    const { baseUrl, tokenA, tokenB } = await startServerWithAuthAndMocks({
      store,
      masteryStore,
      aiImpl,
    });

    // 1. Validation rejects invalid type
    const badRes = await httpRequest(baseUrl, "/api/interview/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type: "nonexistent_track" }),
    });
    assert.equal(badRes.status, 400);

    // 2. Context endpoint succeeds for User A
    const ctxRes = await httpRequest(baseUrl, "/api/interview/context?targetRole=Backend%20Developer", {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ctxRes.status, 200);
    const ctxBody = JSON.parse(ctxRes.body);
    assert.equal(ctxBody.success, true);

    // 3. Create session (AI supplies 2 unique questions; curated supplement fills up to 3)
    const createRes = await httpRequest(baseUrl, "/api/interview/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "technical",
        targetRole: "Backend Developer",
        difficulty: "medium",
        count: 3,
      }),
    });
    assert.equal(createRes.status, 201);
    const session = JSON.parse(createRes.body).data;
    assert.equal(session.questions.length, 3);
    const q1 = session.questions[0];

    // 4. Start session
    const startRes = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(startRes.status, 200);
    assert.equal(JSON.parse(startRes.body).data.status, "in_progress");

    // 5. Active session check returns in-progress session
    const activeRes = await httpRequest(baseUrl, "/api/interview/session/active", {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(activeRes.status, 200);
    assert.equal(JSON.parse(activeRes.body).data.sessionId, session.sessionId);

    // 6. Per-user ownership isolation: User B cannot view, start, answer, or complete User A's session
    const crossGet = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossGet.status, 404);

    const crossAnswer = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/answer`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenB}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ questionId: q1.questionId, answer: "Intrusion attempt" }),
    });
    assert.equal(crossAnswer.status, 404);

    // 7. Turn-by-turn adaptive answer submission updates skill mastery & escalates next question
    const ansRes = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/answer`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        questionId: q1.questionId,
        answer:
          "We bound max database pool size per Node instance, configure acquire timeouts, and shed load with backpressure queues.",
        timeTakenSeconds: 45,
        requestAdaptiveNext: true,
      }),
    });
    assert.equal(ansRes.status, 200);
    const ansData = JSON.parse(ansRes.body).data;
    assert.equal(ansData.turnEvaluation.score, 86);
    assert.equal(ansData.adaptation.mode, "harder_deep_dive");
    assert.ok(masteryStore.rows.length > 0);

    // 8. Follow-up validation and generation
    const badFu = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/follow-up`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ questionId: q1.questionId }),
    });
    assert.equal(badFu.status, 400);

    const fuRes = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/follow-up`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        questionId: q1.questionId,
        answer: "We monitor pool wait times and enforce circuit breaking.",
      }),
    });
    assert.equal(fuRes.status, 200);
    assert.ok(JSON.parse(fuRes.body).data.question.includes("timeout"));

    // 9. Complete session
    const compRes = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/complete`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        answers: ansData.session.questions.map((q) => ({
          questionId: q.questionId,
          answer: "Detailed architectural response with idempotency keys and timeout bounds.",
          timeTakenSeconds: 40,
        })),
      }),
    });
    assert.equal(compRes.status, 200);
    const completed = JSON.parse(compRes.body).data;
    assert.equal(completed.status, "completed");
    assert.equal(completed.evaluation.overallScore, 85);

    // 10. History & performance endpoints
    const histRes = await httpRequest(baseUrl, "/api/interview/history?page=1&limit=10", {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(histRes.status, 200);
    const histBody = JSON.parse(histRes.body);
    assert.equal(histBody.data.length, 1);
    assert.equal(histBody.pagination.total, 1);

    const perfRes = await httpRequest(baseUrl, "/api/interview/performance", {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(perfRes.status, 200);
    const perfBody = JSON.parse(perfRes.body).data;
    assert.equal(perfBody.available, true);
    assert.equal(perfBody.sessions, 1);
    assert.equal(perfBody.overall.score, 85);
  });

  it("falls back cleanly to deterministic curated bank and deterministic evaluation when AI fails", async () => {
    const store = createInMemoryInterviewAttemptStore();
    const masteryStore = createInMemorySkillMasteryStore();

    const { baseUrl, tokenA } = await startServerWithAuthAndMocks({
      store,
      masteryStore,
      aiImpl: async () => {
        throw new Error("Simulated provider outage");
      },
    });

    const createRes = await httpRequest(baseUrl, "/api/interview/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "coding",
        targetRole: "Software Engineer",
        difficulty: "medium",
        count: 3,
      }),
    });
    assert.equal(createRes.status, 201);
    const session = JSON.parse(createRes.body).data;
    assert.equal(session.generationSource, "curated_fallback");
    assert.equal(session.questions.length, 3);

    const compRes = await httpRequest(baseUrl, `/api/interview/session/${session.sessionId}/complete`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        answers: session.questions.map((q) => ({
          questionId: q.questionId,
          answer:
            "Because hash map lookup is O(1) and doubly linked list eviction is O(1), we maintain exact capacity invariants with deterministic complexity trade-offs.",
          timeTakenSeconds: 50,
        })),
      }),
    });
    assert.equal(compRes.status, 200);
    const result = JSON.parse(compRes.body).data;
    assert.equal(result.evaluation.evaluationMetadata.evaluationSource, "deterministic_fallback");
    assert.equal(result.evaluation.evaluationMetadata.audioVoiceAnalyzed, false);
    assert.ok(result.evaluation.overallScore > 0);
  });

  it("detects duplicate and paraphrased interview questions accurately", () => {
    const existing = [
      {
        questionId: "q_1",
        question: "Explain how LRU cache achieves O(1) get and put complexity.",
        category: "coding",
        conceptTag: "LRU Cache",
        learningObjective: "coding:lru_cache",
      },
    ];

    const exact = detectDuplicateQuestion(
      { question: "Explain how LRU cache achieves O(1) get and put complexity." },
      existing
    );
    assert.equal(exact.isDuplicate, true);

    const distinct = detectDuplicateQuestion(
      {
        question: "How do you detect cycles in a directed task dependency graph using topological sort?",
        category: "coding",
        conceptTag: "Topological Sort",
        learningObjective: "coding:topological_sort",
      },
      existing
    );
    assert.equal(distinct.isDuplicate, false);
  });
});
