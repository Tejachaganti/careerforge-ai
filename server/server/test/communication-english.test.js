"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const app = require("../index");
const User = require("../models/User");
const Profile = require("../models/Profile");
const CommunicationAttempt = require("../models/CommunicationAttempt");
const { CommunicationService } = require("../services/communication/communication.service");
const {
  CommunicationPerformanceService,
} = require("../services/communication/communicationPerformance.service");
const { PronunciationService } = require("../services/communication/pronunciation.service");
const { SpeechToTextService } = require("../services/voice/speechToText.service");
const {
  getCommunicationCareerContext,
} = require("../services/communication/careerContextAdapter");
const { analyzeEnglishMistakes } = require("../services/communication/englishTutorHelpers");
const { communicationService } = require("../services/communication/communication.service");
const {
  communicationPerformanceService,
} = require("../services/communication/communicationPerformance.service");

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

function createInMemoryAttemptModel() {
  const attempts = [];

  const matches = (doc, query = {}) =>
    Object.entries(query).every(([key, val]) => String(doc[key]) === String(val));

  const wrapDoc = (data) => {
    const doc = {
      _id: data._id || new mongoose.Types.ObjectId(),
      turns: [],
      commonMistakes: [],
      summary: null,
      status: "in_progress",
      createdAt: data.createdAt || new Date(),
      updatedAt: data.updatedAt || new Date(),
      ...data,
      async save() {
        this.updatedAt = new Date();
        const idx = attempts.findIndex((a) => String(a._id) === String(this._id));
        if (idx >= 0) attempts[idx] = this;
        else attempts.push(this);
        return this;
      },
      toObject() {
        const { save, toObject, ...rest } = this;
        return { ...rest };
      },
    };
    return doc;
  };

  return {
    attempts,
    async create(data) {
      const doc = wrapDoc(data);
      attempts.push(doc);
      return doc;
    },
    findOne(query) {
      const found = attempts.find((a) => matches(a, query)) || null;
      return {
        sort() {
          return Promise.resolve(found);
        },
        then(resolve, reject) {
          return Promise.resolve(found).then(resolve, reject);
        },
      };
    },
    find(query) {
      const matched = attempts.filter((a) => matches(a, query));
      return {
        sort() {
          return this;
        },
        limit(n) {
          return {
            lean: async () => matched.slice(0, n).map((a) => a.toObject()),
          };
        },
      };
    },
  };
}

describe("Phase D: Communication English Integration", () => {
  const origEnv = { ...process.env };
  const origUserFindById = User.findById;
  const origAttemptCreate = CommunicationAttempt.create;
  const origAttemptFindOne = CommunicationAttempt.findOne;
  const origAttemptFind = CommunicationAttempt.find;
  const origAttemptModel = communicationService.attemptModel;
  const origPerfModel = communicationPerformanceService.model;
  const origCommSvcRespond = communicationService.respond.bind(communicationService);
  const servers = [];

  afterEach(async () => {
    for (const key of Object.keys(process.env)) {
      if (!(key in origEnv)) delete process.env[key];
    }
    Object.assign(process.env, origEnv);

    User.findById = origUserFindById;
    CommunicationAttempt.create = origAttemptCreate;
    CommunicationAttempt.findOne = origAttemptFindOne;
    CommunicationAttempt.find = origAttemptFind;
    communicationService.attemptModel = origAttemptModel;
    communicationPerformanceService.model = origPerfModel;
    communicationService.respond = origCommSvcRespond;

    while (servers.length) {
      const server = servers.pop();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("generates AI English conversation, grammar correction, vocabulary feedback, and preserves clean sentences", async () => {
    const attemptModel = createInMemoryAttemptModel();
    const mockAi = {
      async generate(prompt) {
        if (prompt.includes('LEARNER MESSAGE:\n"i am go to college yesterday"')) {
          return JSON.stringify({
            reply: "Nice! Which subject did you study at college yesterday?",
            replyTranslation: "బాగుంది! నిన్న కాలేజీలో మీరు ఏ సబ్జెక్ట్ చదివారు?",
            nextQuestion: "Which subject did you study at college yesterday?",
            correctedSentence: "I went to college yesterday.",
            improvedAnswer: "Yesterday, I attended my college classes.",
            corrections: [
              {
                originalPhrase: "i am go",
                correctedPhrase: "I went",
                category: "tense",
                whyIncorrect: "'am go' is not valid past tense.",
                grammarExplanation: "Use 'went' for completed past actions.",
                example: "I went to college yesterday.",
              },
            ],
            grammarFeedback: ["Use simple past 'went' with 'yesterday'."],
            vocabularyFeedback: ["attended classes", "curriculum"],
            learningTip: "Match past time markers like 'yesterday' with past tense verbs.",
            grammarScore: 70,
            vocabularyScore: 78,
            fluencyScore: 80,
            clarityScore: 82,
            relevanceScore: 90,
            confidenceScore: 80,
            overallScore: 80,
          });
        }
        return JSON.stringify({
          reply: "That sounds clear! Could you tell me more about your project?",
          correctedSentence: "I built a REST API yesterday.",
          corrections: [],
          grammarFeedback: [],
          vocabularyFeedback: ["scalable architecture"],
          grammarScore: 95,
          overallScore: 92,
        });
      },
    };

    const svc = new CommunicationService({ ai: mockAi, attemptModel });
    const userId = new mongoose.Types.ObjectId();

    const session = await svc.createSession({
      userId,
      mode: "casual",
      scenarioId: "daily",
      supportLanguage: "te",
    });
    assert.ok(session.sessionId.startsWith("comm_"));
    assert.equal(session.scenarioTitle, "Daily Conversation");

    // Turn 1: with grammar error
    const turn1 = await svc.respond({
      userId,
      sessionId: session.sessionId,
      message: "i am go to college yesterday",
      inputMode: "text",
    });
    assert.equal(turn1.source, "ai");
    assert.equal(turn1.hasErrors, true);
    assert.equal(turn1.correctedSentence, "I went to college yesterday.");
    assert.ok(turn1.vocabularyFeedback.includes("attended classes"));

    // Turn 2: clean sentence must NOT be flagged with unnecessary correction
    const turn2 = await svc.respond({
      userId,
      sessionId: session.sessionId,
      message: "I built a REST API yesterday.",
      inputMode: "voice",
    });
    assert.equal(turn2.correctedSentence, "");
    assert.equal(turn2.hasVoiceEvidence, true);

    // Complete session and inspect persisted summary
    const summary = await svc.completeSession({ userId, sessionId: session.sessionId });
    assert.equal(summary.status, "completed");
    assert.ok(summary.snapshot.overall > 0);
    assert.ok(summary.practiceRecommendation.action);

    // History & Performance
    const hist = await svc.history(userId);
    assert.equal(hist.length, 1);
    assert.equal(hist[0].status, "completed");

    const perfSvc = new CommunicationPerformanceService({ attemptModel });
    const perf = await perfSvc.analyze(userId);
    assert.equal(perf.completedSessions, 1);
    assert.equal(perf.voiceSessionsCount, 1);
    assert.ok(perf.vocabularyCount >= 2);
  });

  it("handles deterministic grammar rules and AI provider failure fallback cleanly", async () => {
    const attemptModel = createInMemoryAttemptModel();
    const failingAi = {
      async generate() {
        const err = new Error("OpenRouter rate limit hit");
        err.code = "AI_RATE_LIMITED";
        err.status = 429;
        throw err;
      },
    };

    const svc = new CommunicationService({ ai: failingAi, attemptModel });
    const userId = new mongoose.Types.ObjectId();

    const fallbackResult = await svc.respond({
      userId,
      message: "me and him seen teh report yesterday",
      mode: "workplace",
      supportLanguage: "te",
    });

    assert.equal(fallbackResult.isFallback, true);
    assert.equal(fallbackResult.source, "deterministic_fallback");
    assert.equal(fallbackResult.aiErrorCode, "AI_RATE_LIMITED");
    assert.equal(fallbackResult.hasErrors, true);
    assert.ok(fallbackResult.corrections.length >= 2);
    assert.ok(fallbackResult.reply);

    const ruleCheck = analyzeEnglishMistakes("i done my homework");
    assert.equal(ruleCheck.hasMistakes, true);
    assert.match(ruleCheck.correctedSentence, /I did my homework/);
  });

  it("supports scenarios, lightweight Profile careerContextAdapter, and longitudinal performance recommendations", async () => {
    const scenarios = communicationService.getScenarios();
    assert.ok(scenarios.modes.length >= 6);
    assert.ok(scenarios.scenarios.length >= 10);
    assert.ok(scenarios.languages.some((l) => l.code === "te"));

    const mockProfileModel = {
      db: { readyState: 1 },
      findOne() {
        return {
          lean: async () => ({
            careerGoal: "Backend Engineer",
            skills: "Node.js, MongoDB, Express",
          }),
        };
      },
    };
    const ctx = await getCommunicationCareerContext("u1", { profileModel: mockProfileModel });
    assert.equal(ctx.targetRole, "Backend Engineer");
    assert.deepEqual(ctx.skills, ["Node.js", "MongoDB", "Express"]);

    const attemptModel = createInMemoryAttemptModel();
    const u1 = new mongoose.Types.ObjectId();
    await attemptModel.create({
      userId: u1,
      sessionId: "s1",
      mode: "casual",
      status: "completed",
      averageOverall: 68,
      averageFluency: 65,
      averageGrammar: 70,
      averageVocabulary: 66,
      averageClarity: 70,
      averageConfidence: 68,
    });
    await attemptModel.create({
      userId: u1,
      sessionId: "s2",
      mode: "workplace",
      status: "completed",
      averageOverall: 82,
      averageFluency: 80,
      averageGrammar: 84,
      averageVocabulary: 80,
      averageClarity: 84,
      averageConfidence: 82,
    });

    const perfSvc = new CommunicationPerformanceService({ attemptModel });
    const perf = await perfSvc.analyze(u1);
    assert.equal(perf.trendStatus, "evaluated");
    assert.equal(perf.completedSessions, 2);
    assert.ok(Array.isArray(perf.recommendations) && perf.recommendations.length > 0);
  });

  it("handles Speech-to-Text availability, audio validation, and PronunciationService fallbacks", async () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    const unconfiguredStt = new SpeechToTextService();
    assert.equal(unconfiguredStt.getActiveProviderConfig(), null);
    await assert.rejects(
      () =>
        unconfiguredStt.transcribe({
          buffer: Buffer.from("fake-audio"),
          mimetype: "audio/webm",
          originalname: "clip.webm",
        }),
      (err) => err.statusCode === 503 && err.code === "PROVIDER_NOT_CONFIGURED"
    );

    // Invalid empty audio rejected with 400
    await assert.rejects(
      () => unconfiguredStt.transcribe({ buffer: Buffer.alloc(0), mimetype: "audio/wav" }),
      (err) => err.statusCode === 400 && err.code === "EMPTY_AUDIO"
    );

    // Browser transcript fallback succeeds when server STT is unavailable
    const mockComm = {
      async respond({ message }) {
        return {
          overallScore: 86,
          clarityScore: 88,
          grammarScore: 90,
          fluencyScore: 84,
          vocabularyScore: 85,
          relevanceScore: 88,
          confidenceScore: 84,
          grammarFeedback: [],
          vocabularyFeedback: ["concise update"],
          reply: `Evaluated: ${message}`,
        };
      },
      buildDeterministicFallback: () => ({ clarityScore: 80 }),
    };

    const pronSvc = new PronunciationService({
      sttService: unconfiguredStt,
      commService: mockComm,
    });

    const fallbackPron = await pronSvc.analyze({
      audio: { buffer: Buffer.from("audio-bytes"), mimetype: "audio/webm", size: 8000 },
      transcript: "I completed the backend API milestone today",
      referenceText: "I completed the backend API milestone today",
      durationSeconds: 3,
    });
    assert.equal(fallbackPron.transcriptionSource, "browser_speech_recognition");
    assert.equal(fallbackPron.readingAccuracy.accuracyRate, 100);
    assert.equal(fallbackPron.pronunciation.available, false);
    assert.ok(fallbackPron.paceScore > 0);

    // Custom STT provider works cleanly
    const customStt = new SpeechToTextService({
      customProvider: async () => ({ transcript: "We deployed the service", provider: "mock-whisper" }),
    });
    const pronWithCustomStt = new PronunciationService({
      sttService: customStt,
      commService: mockComm,
    });
    const customResult = await pronWithCustomStt.analyze({
      audio: { buffer: Buffer.from("audio-bytes"), mimetype: "audio/wav", size: 16000 },
      referenceText: "We deployed the service",
    });
    assert.equal(customResult.transcriptionSource, "server_stt_mock-whisper");
    assert.equal(customResult.transcript, "We deployed the service");
  });

  it("enforces authentication, user ownership isolation, invalid input 400s, and preserves existing routes over HTTP", async () => {
    process.env.JWT_SECRET = "phase-d-secret";
    const attemptModel = createInMemoryAttemptModel();
    CommunicationAttempt.create = attemptModel.create.bind(attemptModel);
    CommunicationAttempt.findOne = attemptModel.findOne.bind(attemptModel);
    CommunicationAttempt.find = attemptModel.find.bind(attemptModel);
    communicationService.attemptModel = attemptModel;
    communicationPerformanceService.model = attemptModel;

    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();
    let activeUser = { _id: userA, name: "User A", email: "a@example.com" };

    User.findById = () => ({
      select: async () => activeUser,
    });

    const tokenA = jwt.sign({ id: String(userA) }, process.env.JWT_SECRET, { expiresIn: "1h" });
    const tokenB = jwt.sign({ id: String(userB) }, process.env.JWT_SECRET, { expiresIn: "1h" });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    // 1. Auth enforcement
    assert.equal((await httpRequest(baseUrl, "/api/communication/scenarios")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/communication/history")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/communication/performance")).status, 401);
    // Regression checks for existing auth, Notes & Tasks, and Dashboard routes
    assert.equal((await httpRequest(baseUrl, "/api/notes-tasks/notes")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/jobs")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/auth/google/config")).status, 200);

    // 2. Create session as User A
    const createRes = await httpRequest(baseUrl, "/api/communication/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ mode: "workplace", scenarioId: "workplace" }),
    });
    assert.equal(createRes.status, 201);
    const sessionId = JSON.parse(createRes.body).data.sessionId;

    // 3. Invalid empty turn returns 400
    const badTurnRes = await httpRequest(baseUrl, `/api/communication/session/${sessionId}/turn`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ message: "   " }),
    });
    assert.equal(badTurnRes.status, 400);

    // 4. User B cannot access or mutate User A's session (404 ownership isolation)
    activeUser = { _id: userB, name: "User B", email: "b@example.com" };
    const stolenSessionGet = await httpRequest(baseUrl, `/api/communication/session/${sessionId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(stolenSessionGet.status, 404);

    const stolenTurnPost = await httpRequest(
      baseUrl,
      `/api/communication/session/${sessionId}/turn`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenB}`,
        },
        body: JSON.stringify({ message: "Attempted cross-user write" }),
      }
    );
    assert.equal(stolenTurnPost.status, 404);

    // 5. Missing audio/transcript on /pronunciation returns 400
    const emptyPron = await httpRequest(baseUrl, "/api/communication/pronunciation", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(emptyPron.status, 400);
  });
});
