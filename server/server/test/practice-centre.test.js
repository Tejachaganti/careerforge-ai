"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const app = require("../index");
const User = require("../models/User");
const Profile = require("../models/Profile");
const AI = require("../ai");
const { aiEngine } = require("../ai/services/aiEngine");
const { validateQuestion } = require("../services/practice/practiceQuestionValidator");
const { practiceService } = require("../services/practice/practice.service");
const {
  practiceQuestionService,
} = require("../services/practice/practiceQuestion.service");
const {
  practicePerformanceService,
} = require("../services/practice/practicePerformance.service");
const {
  adaptivePracticeService,
  evaluateMidSessionAdjustment,
} = require("../services/practice/adaptivePractice.service");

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

function createInMemoryPracticeModel(initialDocs = []) {
  const docs = [...initialDocs];

  const matches = (doc, query = {}) =>
    Object.entries(query).every(([key, val]) => {
      if (val && typeof val === "object" && !Array.isArray(val) && !(val instanceof mongoose.Types.ObjectId)) {
        if (val.$in) return val.$in.map(String).includes(String(doc[key]));
        return true;
      }
      return String(doc[key]) === String(val);
    });

  const wrapDoc = (data) => ({
    _id: data._id || new mongoose.Types.ObjectId(),
    status: "in_progress",
    answers: [],
    adaptiveHistory: [],
    weakConceptsTargeted: [],
    score: 0,
    accuracy: 0,
    correctAnswers: 0,
    attemptedQuestions: 0,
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
          return dir < 0 ? bv - av : av - bv;
        });
      }
      if (typeof limitNum === "number") {
        out = out.slice(0, limitNum);
      }
      return single ? out[0] || null : out;
    };

    return {
      select() {
        return this;
      },
      sort(spec) {
        sortSpec = spec;
        return this;
      },
      limit(n) {
        limitNum = n;
        return this;
      },
      lean() {
        const res = resolveResult();
        if (single) {
          return Promise.resolve(res && res.toObject ? res.toObject() : res);
        }
        return Promise.resolve(res.map((r) => (r.toObject ? r.toObject() : r)));
      },
      then(resolve, reject) {
        return Promise.resolve(resolveResult()).then(resolve, reject);
      },
    };
  };

  return {
    docs,
    async create(data) {
      const doc = wrapDoc(data);
      docs.push(doc);
      return doc;
    },
    find(query = {}) {
      const matched = docs.filter((d) => matches(d, query));
      return makeQuery(matched, false);
    },
    findOne(query = {}) {
      const matched = docs.filter((d) => matches(d, query));
      return makeQuery(matched, true);
    },
  };
}

function makeCompletedSession({
  userId,
  sessionId,
  topic = "JavaScript",
  type = "technical",
  difficulty = "medium",
  correctFlags = [true, true, true],
  concept = "Closures",
  completedAt = new Date(),
}) {
  const questions = correctFlags.map((_, i) => ({
    questionId: `${sessionId}_q${i + 1}`,
    type,
    topic,
    difficulty,
    question: `${topic} question ${i + 1}?`,
    options: ["Option A", "Option B", "Option C", "Option D"],
    correctAnswer: "Option A",
    explanation: "Option A is correct.",
    concept,
  }));

  const answers = questions.map((q, i) => ({
    questionId: q.questionId,
    selectedOption: correctFlags[i] ? "Option A" : "Option B",
    answer: correctFlags[i] ? "Option A" : "Option B",
    correct: Boolean(correctFlags[i]),
    score: correctFlags[i] ? 100 : 0,
    timeTakenSeconds: 15,
  }));

  const correctCount = correctFlags.filter(Boolean).length;
  const accuracy = Math.round((correctCount / questions.length) * 100);

  return {
    sessionId,
    userId,
    type,
    topic,
    difficulty,
    currentDifficulty: difficulty,
    totalQuestions: questions.length,
    attemptedQuestions: questions.length,
    correctAnswers: correctCount,
    score: accuracy,
    accuracy,
    totalTimeSeconds: questions.length * 15,
    status: "completed",
    completedAt,
    createdAt: completedAt,
    questions,
    answers,
  };
}

function createAuthToken(userId, email = "learner@example.com") {
  return jwt.sign({ id: String(userId), email }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
}

describe("Phase E – Practice Centre integration", () => {
  const originals = {
    jwtSecret: process.env.JWT_SECRET,
    practiceAiMode: process.env.PRACTICE_AI_MODE,
    userFindById: User.findById,
    profileFindOne: Profile.findOne,
    practiceServiceModel: practiceService.model,
    performanceModel: practicePerformanceService.model,
    adaptiveModel: adaptivePracticeService.model,
    questionModel: practiceQuestionService.attemptModel,
    questionAi: practiceQuestionService.ai,
    engineGenerate: aiEngine.generate,
  };

  let server;
  let baseUrl;

  async function startAppWithMocks({ users = [], initialSessions = [], aiOverride = null } = {}) {
    process.env.JWT_SECRET = "phase-e-test-secret";

    User.findById = (id) => ({
      select() {
        const found = users.find((u) => String(u._id) === String(id)) || null;
        return Promise.resolve(found);
      },
    });

    Profile.findOne = (query) => {
      const profileDoc = {
        userId: query.userId,
        careerGoal: "Full Stack Engineer",
        skills: ["JavaScript", "SQL"],
      };
      return {
        select() {
          return this;
        },
        lean() {
          return Promise.resolve(profileDoc);
        },
        then(resolve, reject) {
          return Promise.resolve(profileDoc).then(resolve, reject);
        },
      };
    };

    const mockModel = createInMemoryPracticeModel(initialSessions);
    practiceService.model = mockModel;
    practicePerformanceService.model = mockModel;
    adaptivePracticeService.model = mockModel;
    practiceQuestionService.attemptModel = mockModel;
    practiceQuestionService.ai = aiOverride || { generate: async () => "[]" };

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    return { mockModel };
  }

  afterEach(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
    process.env.JWT_SECRET = originals.jwtSecret;
    if (originals.practiceAiMode === undefined) delete process.env.PRACTICE_AI_MODE;
    else process.env.PRACTICE_AI_MODE = originals.practiceAiMode;
    User.findById = originals.userFindById;
    Profile.findOne = originals.profileFindOne;
    practiceService.model = originals.practiceServiceModel;
    practicePerformanceService.model = originals.performanceModel;
    adaptivePracticeService.model = originals.adaptiveModel;
    practiceQuestionService.attemptModel = originals.questionModel;
    practiceQuestionService.ai = originals.questionAi;
    aiEngine.generate = originals.engineGenerate;
  });

  it("1 & 12. Requires authentication and validates inputs on /api/practice routes", async () => {
    const userId = new mongoose.Types.ObjectId();
    await startAppWithMocks({
      users: [{ _id: userId, email: "user@example.com", name: "User" }],
    });

    const unauth = await httpRequest(baseUrl, "/api/practice/history");
    assert.equal(unauth.status, 401);

    const token = createAuthToken(userId);
    const badType = await httpRequest(baseUrl, "/api/practice/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type: "nonexistent", topic: "JavaScript" }),
    });
    assert.equal(badType.status, 400);

    const badCount = await httpRequest(baseUrl, "/api/practice/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type: "technical", topic: "JavaScript", count: 2.5 }),
    });
    assert.equal(badCount.status, 400);
  });

  it("3. Question validator rejects template filler phrases, duplicate options, and mismatched answers", () => {
    const templateInvalid = validateQuestion({
      question: "Practice question 1: explain an important concept?",
      options: ["Valid A", "Valid B", "Valid C", "Valid D"],
      correctAnswer: "Valid A",
      explanation: "This is a realistic length explanation describing the answer.",
    });
    assert.equal(templateInvalid.valid, false);
    assert.match(templateInvalid.reason, /forbidden|placeholder|template/i);

    const duplicateInvalid = validateQuestion({
      question: "Which HTTP status code indicates an unauthorized request?",
      options: ["401 Unauthorized", "401 Unauthorized", "403 Forbidden", "404 Not Found"],
      correctAnswer: "401 Unauthorized",
      explanation: "401 indicates missing or invalid authentication credentials.",
    });
    assert.equal(duplicateInvalid.valid, false);

    const validResult = validateQuestion(
      {
        question: "Which HTTP status code specifically indicates an unauthenticated request?",
        options: ["400 Bad Request", "401 Unauthorized", "403 Forbidden", "404 Not Found"],
        correctAnswer: "401 Unauthorized",
        explanation: "401 Unauthorized indicates missing or invalid authentication.",
      },
      { topic: "APIs", type: "technical", difficulty: "easy" }
    );
    assert.equal(validResult.valid, true);
    assert.equal(validResult.question.correctAnswer, "401 Unauthorized");
  });

  it("2, 4, 5, 6 & 10. Creates session, retrieves session, checks live answer, submits timed answers, calculates score, and returns history", async () => {
    const userId = new mongoose.Types.ObjectId();
    const { mockModel } = await startAppWithMocks({
      users: [{ _id: userId, email: "user@example.com", name: "User" }],
    });
    const token = createAuthToken(userId);

    const createRes = await httpRequest(baseUrl, "/api/practice/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "technical",
        topic: "JavaScript",
        difficulty: "medium",
        count: 4,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = JSON.parse(createRes.body);
    assert.ok(created.sessionId);
    assert.equal(created.questions.length, 4);
    assert.equal(created.questions[0].correctAnswer, undefined, "Session creation must sanitize correctAnswer");
    assert.ok(created.questions[0].timeLimitSeconds > 0);

    // Retrieve stored session document to know the real answers in test memory
    const stored = mockModel.docs.find((d) => d.sessionId === created.sessionId);
    assert.ok(stored);

    // Check first answer via adaptive answer endpoint
    const firstQ = stored.questions[0];
    const checkRes = await httpRequest(
      baseUrl,
      `/api/practice/session/${created.sessionId}/answer`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          questionId: firstQ.questionId,
          selectedOption: firstQ.correctAnswer,
          timeTakenSeconds: 18,
        }),
      }
    );
    assert.equal(checkRes.status, 200);
    const checked = JSON.parse(checkRes.body);
    assert.equal(checked.correct, true);
    assert.equal(checked.correctAnswer, firstQ.correctAnswer);
    assert.equal(checked.sessionProgress.answeredCount, 1);

    // Submit all 4 answers (3 correct, 1 wrong) with timed durations
    const submittedAnswers = stored.questions.map((q, idx) => {
      const wrongOpt = q.options.find((opt) => opt !== q.correctAnswer);
      const chosen = idx < 3 ? q.correctAnswer : wrongOpt;
      return {
        questionId: q.questionId,
        selectedOption: chosen,
        answer: chosen,
        timeTakenSeconds: 20 + idx * 5,
      };
    });

    const submitRes = await httpRequest(
      baseUrl,
      `/api/practice/session/${created.sessionId}/submit`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ answers: submittedAnswers }),
      }
    );
    assert.equal(submitRes.status, 200);
    const evaluated = JSON.parse(submitRes.body);
    assert.equal(evaluated.status, "completed");
    assert.equal(evaluated.correctAnswers, 3);
    assert.equal(evaluated.totalQuestions, 4);
    assert.equal(evaluated.score, 75);
    assert.equal(evaluated.accuracy, 75);
    assert.equal(evaluated.totalTimeSeconds, 20 + 25 + 30 + 35);

    // Retrieve session details
    const getRes = await httpRequest(
      baseUrl,
      `/api/practice/session/${created.sessionId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(getRes.status, 200);
    const retrieved = JSON.parse(getRes.body);
    assert.equal(retrieved.score, 75);
    assert.equal(retrieved.results.length, 4);

    // History returns user's attempt
    const histRes = await httpRequest(baseUrl, "/api/practice/history", {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(histRes.status, 200);
    const history = JSON.parse(histRes.body);
    assert.equal(history.length, 1);
    assert.equal(history[0].sessionId, created.sessionId);
  });

  it("7 & 13. Generates AI questions with mocked AI.generate, deduplicates repeats, and falls back to curated bank on AI failure", async () => {
    const userId = new mongoose.Types.ObjectId();
    process.env.PRACTICE_AI_MODE = "hybrid";

    let aiCallMode = "valid";
    await startAppWithMocks({
      users: [{ _id: userId, email: "ai@example.com", name: "AI Learner" }],
      aiOverride: {
        async generate() {
          if (aiCallMode === "fail") {
            const err = new Error("Upstream rate limit Bearer sk-secret-token");
            err.statusCode = 503;
            throw err;
          }
          return JSON.stringify([
            {
              question: "What does Object.freeze(obj) do in strict mode JavaScript?",
              options: [
                "Prevents mutating properties and throws TypeError on write",
                "Deletes all nested keys recursively",
                "Converts properties into Promise getters",
                "Freezes the entire Node event loop",
              ],
              correctAnswer: "Prevents mutating properties and throws TypeError on write",
              explanation: "Object.freeze performs shallow immutability and throws in strict mode.",
              concept: "Object Immutability",
              difficulty: "medium",
            },
            {
              // Duplicate semantic phrasing should be deduplicated
              question: "What does Object.freeze(obj) do in strict mode JavaScript?",
              options: [
                "Prevents mutating properties and throws TypeError on write",
                "Deletes all nested keys recursively",
                "Converts properties into Promise getters",
                "Freezes the entire Node event loop",
              ],
              correctAnswer: "Prevents mutating properties and throws TypeError on write",
              explanation: "Duplicate copy.",
              concept: "Object Immutability",
              difficulty: "medium",
            },
          ]);
        },
      },
    });

    const token = createAuthToken(userId, "ai@example.com");
    const aiRes = await httpRequest(baseUrl, "/api/practice/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "technical",
        topic: "JavaScript",
        difficulty: "medium",
        count: 3,
      }),
    });
    assert.equal(aiRes.status, 201);
    const aiBody = JSON.parse(aiRes.body);
    assert.equal(aiBody.questions.length, 3);
    assert.equal(
      aiBody.questions.filter((q) => q.question.includes("Object.freeze")).length,
      1,
      "Duplicate AI question must be filtered out"
    );

    // AI failure gracefully falls back to curated bank
    aiCallMode = "fail";
    const fallbackRes = await httpRequest(baseUrl, "/api/practice/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "aptitude",
        topic: "Percentages",
        difficulty: "easy",
        count: 3,
      }),
    });
    assert.equal(fallbackRes.status, 201);
    const fallbackBody = JSON.parse(fallbackRes.body);
    assert.equal(fallbackBody.questionSource, "curated");
    assert.equal(fallbackBody.questions.length, 3);
  });

  it("8 & 9. Computes adaptive recommendations, mid-session difficulty stepping, and weak area detection", async () => {
    const userId = new mongoose.Types.ObjectId();
    const s1 = makeCompletedSession({
      userId,
      sessionId: "hist-1",
      topic: "SQL",
      type: "technical",
      difficulty: "medium",
      correctFlags: [false, false, true],
      concept: "JOIN Operations",
      completedAt: new Date(Date.now() - 3600_000),
    });
    const s2 = makeCompletedSession({
      userId,
      sessionId: "hist-2",
      topic: "SQL",
      type: "technical",
      difficulty: "medium",
      correctFlags: [false, true, false],
      concept: "JOIN Operations",
      completedAt: new Date(),
    });

    await startAppWithMocks({
      users: [{ _id: userId, email: "adapt@example.com", name: "Adapt User" }],
      initialSessions: [s2, s1],
    });
    const token = createAuthToken(userId, "adapt@example.com");

    const adaptiveRes = await httpRequest(
      baseUrl,
      "/api/practice/adaptive?topic=SQL",
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(adaptiveRes.status, 200);
    const adaptive = JSON.parse(adaptiveRes.body);

    assert.equal(adaptive.nextRecommendation.topic, "SQL");
    assert.equal(adaptive.nextRecommendation.evidenceSufficient, true);
    assert.equal(adaptive.nextRecommendation.decision, "decrease");
    assert.equal(adaptive.nextRecommendation.recommendedDifficulty, "easy");
    assert.ok(
      adaptive.skillIntelligence.weakConcepts.some(
        (c) => c.concept === "JOIN Operations"
      )
    );

    const perfRes = await httpRequest(baseUrl, "/api/practice/performance", {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(perfRes.status, 200);
    const perf = JSON.parse(perfRes.body);
    assert.equal(perf.available, true);
    assert.equal(perf.sessions, 2);
    assert.ok(perf.byType.technical);

    const analyzed = await practicePerformanceService.analyze(userId);
    assert.equal(analyzed.available, true);
    assert.ok(analyzed.weakAreas.some((w) => w.area === "SQL"));
    assert.equal(analyzed.recommendedFocus.topic, "SQL");

    // Mid-session adjustment after 3 consecutive correct answers at medium steps up to hard
    const midStep = evaluateMidSessionAdjustment({
      historicalAdaptation: { answered: 6, sessions: 2 },
      currentDifficulty: "medium",
      session: {
        topic: "SQL",
        currentDifficulty: "medium",
        adaptiveHistory: [],
        questions: [
          { questionId: "q1", difficulty: "medium", concept: "Indexes" },
          { questionId: "q2", difficulty: "medium", concept: "Joins" },
          { questionId: "q3", difficulty: "medium", concept: "Transactions" },
        ],
        answers: [
          { questionId: "q1", selectedOption: "A", correct: true },
          { questionId: "q2", selectedOption: "B", correct: true },
          { questionId: "q3", selectedOption: "C", correct: true },
        ],
      },
    });
    assert.equal(midStep.shouldAdjust, true);
    assert.equal(midStep.fromDifficulty, "medium");
    assert.equal(midStep.toDifficulty, "hard");
  });

  it("11. Enforces strict per-user ownership isolation on sessions, history, and adaptive analytics", async () => {
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();
    const ownedSession = makeCompletedSession({
      userId: userA,
      sessionId: "owner-only-session",
      topic: "React",
    });

    await startAppWithMocks({
      users: [
        { _id: userA, email: "a@example.com", name: "User A" },
        { _id: userB, email: "b@example.com", name: "User B" },
      ],
      initialSessions: [ownedSession],
    });

    const tokenB = createAuthToken(userB, "b@example.com");

    const getAttempt = await httpRequest(
      baseUrl,
      "/api/practice/session/owner-only-session",
      { headers: { Authorization: `Bearer ${tokenB}` } }
    );
    assert.equal(getAttempt.status, 404);

    const submitAttempt = await httpRequest(
      baseUrl,
      "/api/practice/session/owner-only-session/submit",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenB}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ answers: [] }),
      }
    );
    assert.equal(submitAttempt.status, 404);

    const histB = await httpRequest(baseUrl, "/api/practice/history", {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(histB.status, 200);
    assert.deepEqual(JSON.parse(histB.body), []);
  });

  it("14 & 15. Preserves existing Interview Prep (/api/ai/*) routes alongside Practice Centre", async () => {
    const userId = new mongoose.Types.ObjectId();
    await startAppWithMocks({
      users: [{ _id: userId, email: "prep@example.com", name: "Prep User" }],
    });

    const aiUnauth = await httpRequest(baseUrl, "/api/ai/history");
    assert.equal(aiUnauth.status, 401);

    const token = createAuthToken(userId, "prep@example.com");
    const aiHealth = await httpRequest(baseUrl, "/api/ai/test", {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(aiHealth.status, 200);
    assert.equal(JSON.parse(aiHealth.body).message, "AI Route Working");

    const askEmpty = await httpRequest(baseUrl, "/api/ai/ask", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt: "   " }),
    });
    assert.equal(askEmpty.status, 400);
    assert.equal(JSON.parse(askEmpty.body).message, "Prompt is required");
  });
});
