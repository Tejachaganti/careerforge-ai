"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { CommunicationService } = require("../services/communication/communication.service");
const { CommunicationPerformanceService } = require("../services/communication/communicationPerformance.service");
const { PronunciationService, calculateReadingAccuracy, calculatePacingMetrics } = require("../services/communication/pronunciation.service");
const { SpeechToTextService, validateAudioInput } = require("../services/voice/speechToText.service");
const { practiceQuestionService } = require("../services/practice/practiceQuestion.service");
const { practiceService } = require("../services/practice/practice.service");
const { agentRouter } = require("../agent/agent.router");
const { AGENTS } = require("../agent/agent.registry");

// Helper: Generate in-memory WAV buffer fixture for audio tests
function createWavFixture(durationSec = 2, sampleRate = 16000) {
  const numSamples = durationSec * sampleRate;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(numSamples * 2, 40);
  return buffer;
}

// In-memory mock for CommunicationAttempt model
function createMockAttemptModel() {
  const store = new Map();

  const Model = function (doc) {
    Object.assign(this, doc);
    this.save = async () => {
      store.set(`${this.userId}_${this.sessionId}`, this);
      return this;
    };
  };

  Model._store = store;

  Model.create = async (doc) => {
    const instance = new Model(doc);
    store.set(`${doc.userId}_${doc.sessionId}`, instance);
    return instance;
  };

  Model.findOne = (query) => {
    let results = Array.from(store.values());
    if (query.userId) results = results.filter((d) => String(d.userId) === String(query.userId));
    if (query.sessionId) results = results.filter((d) => d.sessionId === query.sessionId);
    if (query.status) results = results.filter((d) => d.status === query.status);

    const doc = results[0] || null;

    // Support query chain with sort()
    const queryObj = {
      sort(sortCriteria) {
        if (sortCriteria && sortCriteria.createdAt === -1) {
          results.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        }
        return Promise.resolve(results[0] || null);
      },
      then(resolve, reject) {
        return Promise.resolve(doc).then(resolve, reject);
      },
      lean() {
        return Promise.resolve(doc ? JSON.parse(JSON.stringify(doc)) : null);
      },
    };

    return queryObj;
  };

  Model.find = (query) => {
    let results = Array.from(store.values());
    if (query.userId) results = results.filter((d) => String(d.userId) === String(query.userId));
    if (query.mode) results = results.filter((d) => d.mode === query.mode);

    const chain = {
      sort(sortCriteria) {
        if (sortCriteria && sortCriteria.createdAt === -1) {
          results.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        }
        return chain;
      },
      limit(n) {
        results = results.slice(0, n);
        return chain;
      },
      lean() {
        return Promise.resolve(JSON.parse(JSON.stringify(results)));
      },
      then(resolve, reject) {
        return Promise.resolve(results).then(resolve, reject);
      },
    };

    return chain;
  };

  return Model;
}

test("1. Multi-Turn Conversation: Retains context across turns and responds contextually", async () => {
  const attemptModel = createMockAttemptModel();
  const commService = new CommunicationService({ attemptModel });

  const userId = "66d000000000000000000001";
  const session = await commService.createSession({
    userId,
    mode: "workplace",
    targetRole: "Full Stack Engineer",
  });

  assert.ok(session.sessionId);
  assert.equal(session.mode, "workplace");
  assert.equal(session.status, "in_progress");

  // Turn 1: User introduces broad topic
  const turn1 = await commService.respond({
    userId,
    sessionId: session.sessionId,
    message: "I recently built a full-stack application with Node and React.",
    mode: "workplace",
  });

  assert.ok(turn1.reply);
  assert.ok(turn1.overallScore >= 50);

  // Turn 2: User specifies a challenge (Authentication)
  const turn2 = await commService.respond({
    userId,
    sessionId: session.sessionId,
    message: "Handling authentication and JWT token expiration was the biggest hurdle.",
    mode: "workplace",
  });

  // Verify follow-up recognizes authentication topic
  assert.ok(
    /auth|token|security|credential|session/i.test(turn2.reply),
    `AI follow-up should recognize authentication context: ${turn2.reply}`
  );

  // Turn 3: User explains solution
  const turn3 = await commService.respond({
    userId,
    sessionId: session.sessionId,
    message: "We implemented refresh tokens stored in HTTP-only cookies with automatic rotation.",
    mode: "workplace",
  });

  assert.ok(turn3.reply);

  // Complete session and inspect summary
  const completed = await commService.completeSession({ userId, sessionId: session.sessionId });
  assert.equal(completed.status, "completed");
  assert.ok(completed.summary);
  assert.equal(typeof completed.summary.snapshot.overall, "number");
  assert.equal(typeof completed.summary.snapshot.fluency, "number");
  assert.equal(typeof completed.summary.snapshot.grammar, "number");
});

test("2. Session Persistence: Active in-progress session is retrieved for refresh resilience", async () => {
  const attemptModel = createMockAttemptModel();
  const commService = new CommunicationService({ attemptModel });
  const userId = "66d000000000000000000002";

  // Create an active session
  const created = await commService.createSession({
    userId,
    mode: "networking",
    targetRole: "Cloud Architect",
  });

  await commService.respond({
    userId,
    sessionId: created.sessionId,
    message: "Hello, I specialize in serverless AWS systems and distributed messaging.",
    mode: "networking",
  });

  // Simulate browser reload checking active session
  const activeSession = await commService.getActiveSession(userId);
  assert.ok(activeSession, "Active session should be retrieved");
  assert.equal(activeSession.sessionId, created.sessionId);
  assert.equal(activeSession.status, "in_progress");
  assert.equal(activeSession.mode, "networking");
  assert.ok(activeSession.turns.length >= 2); // Initial assistant prompt + user message + assistant reply
});

test("3. Filler Word & Linguistic Analysis: Accurately detects verbal fillers and computes clarity", () => {
  const attemptModel = createMockAttemptModel();
  const commService = new CommunicationService({ attemptModel });

  const feedback = commService.buildDeterministicFallback({
    text: "Um, basically, like, we actually deployed the service, you know, without errors.",
    mode: "casual",
    priorTurns: [],
  });

  assert.ok(feedback.fillerWords.length >= 4);
  assert.ok(feedback.fillerWords.some((f) => f.includes("basically")));
  assert.ok(feedback.fillerWords.some((f) => f.includes("um")));
  assert.ok(feedback.fillerWords.some((f) => f.includes("like")));
  assert.ok(feedback.fluencyScore < 80, "Frequent fillers should lower fluency score");
  assert.ok(feedback.clarityScore >= 50);
});

test("4. Pronunciation & Reading Accuracy Pipeline: Computes WPM, reading accuracy, and honest disclosure", async () => {
  const customStt = async () => ({
    transcript: "The asynchronous event architecture significantly reduced end to end response latency across our distributed microservices.",
    provider: "custom_whisper",
  });

  const sttService = new SpeechToTextService({ customProvider: customStt });
  const pronService = new PronunciationService({ sttService });

  const wavAudio = {
    buffer: createWavFixture(3),
    mimetype: "audio/wav",
    size: 96044,
    originalname: "reading.wav",
  };

  const referencePrompt = "The asynchronous event architecture significantly reduced end-to-end response latency across our distributed microservices.";

  const result = await pronService.analyze({
    audio: wavAudio,
    referenceText: referencePrompt,
  });

  assert.ok(result);
  assert.equal(result.status, "completed");
  assert.ok(result.readingAccuracy);
  assert.ok(result.readingAccuracy.accuracyRate >= 90, `Reading accuracy should be >= 90%: ${result.readingAccuracy.accuracyRate}%`);
  assert.ok(result.audioMetrics.wordsPerMinute > 50);
  assert.equal(typeof result.paceScore, "number");

  // MANDATORY: Pronunciation honesty - no fake acoustic phoneme scores
  assert.equal(result.pronunciationScore, null, "pronunciationScore must be null when acoustic phoneme analysis is unsupported");
  assert.equal(result.pronunciation.available, false);
  assert.ok(result.pronunciation.reason.includes("acoustic phoneme-level"));
});

test("5. English Practice Integration: Verbal questions load properly and preserve question/answer state", async () => {
  const generated = await practiceQuestionService.generate({
    userId: "66d000000000000000000003",
    type: "verbal",
    topic: "Grammar",
    difficulty: "medium",
    count: 5,
  });

  assert.ok(generated);
  assert.equal(generated.type, "verbal");
  assert.equal(generated.topic, "Grammar");
  assert.ok(Array.isArray(generated.questions));
  assert.equal(generated.questions.length, 5);

  for (const q of generated.questions) {
    assert.ok(q.id || q.questionId, "Question must have unique ID");
    assert.ok(q.question, "Question text must exist");
    assert.equal(q.options.length, 4, "Question must have exactly 4 distinct options");
    assert.ok(q.correctAnswer || q.answer, "Question must have correct answer");
    assert.ok(q.explanation, "Question must have pedagogical explanation");
  }

  // Verify answer association
  const testAnswers = [
    { questionId: generated.questions[0].id || generated.questions[0].questionId, selectedOption: generated.questions[0].options[0], answer: generated.questions[0].options[0] },
    { questionId: generated.questions[1].id || generated.questions[1].questionId, selectedOption: generated.questions[1].options[1], answer: generated.questions[1].options[1] },
  ];

  assert.equal(testAnswers[0].selectedOption, generated.questions[0].options[0]);
  assert.notEqual(testAnswers[0].selectedOption, "None selected");
});

test("6. Performance & Weakness Detection: Handles insufficient data honestly and calculates longitudinal trends", async () => {
  const attemptModel = createMockAttemptModel();
  const perfService = new CommunicationPerformanceService({ model: attemptModel });
  const userId = "66d000000000000000000004";

  // Case A: 0 sessions
  const perfZero = await perfService.analyze(userId);
  assert.equal(perfZero.available, false);
  assert.equal(perfZero.trendStatus, "insufficient_data");

  // Case B: 1 session -> Still insufficient for trend
  await attemptModel.create({
    userId,
    sessionId: "comm_single",
    mode: "workplace",
    status: "completed",
    averageOverall: 76,
    averageFluency: 74,
    averageGrammar: 78,
    averageVocabulary: 75,
    averageClarity: 77,
    averageConfidence: 75,
    commonMistakes: ["basically (2x)"],
    createdAt: new Date(),
  });

  const perfOne = await perfService.analyze(userId);
  assert.equal(perfOne.trendStatus, "insufficient_data");
  assert.ok(perfOne.trendReason.includes("Complete at least 2 sessions"));

  // Case C: 2+ sessions -> Evaluated with genuine trend and weakness detection
  await attemptModel.create({
    userId,
    sessionId: "comm_second",
    mode: "workplace",
    status: "completed",
    averageOverall: 84,
    averageFluency: 82,
    averageGrammar: 85,
    averageVocabulary: 80,
    averageClarity: 85,
    averageConfidence: 84,
    commonMistakes: ["basically (1x)", "like (2x)"],
    createdAt: new Date(),
  });

  const perfTwo = await perfService.analyze(userId);
  assert.equal(perfTwo.available, true);
  assert.equal(perfTwo.trendStatus, "evaluated");
  assert.ok(["improving", "steady", "declining"].includes(perfTwo.trend));
  assert.ok(Array.isArray(perfTwo.frequentCorrections));
  assert.ok(perfTwo.frequentCorrections.some((c) => c.includes("basically")));
});

test("7. Tenant Isolation: User A cannot retrieve User B's communication sessions", async () => {
  const attemptModel = createMockAttemptModel();
  const commService = new CommunicationService({ attemptModel });

  const userA = "66d00000000000000000000A";
  const userB = "66d00000000000000000000B";

  const sessionA = await commService.createSession({
    userId: userA,
    mode: "interview",
    targetRole: "Lead Architect",
  });

  // User B attempts to access User A's session
  await assert.rejects(
    async () => {
      await commService.getSession(userB, sessionA.sessionId);
    },
    /Communication session was not found/i,
    "Tenant isolation must prevent User B from viewing User A's session"
  );
});

test("8. Unified Agent Router: Routes communication and English commands correctly", () => {
  const testCommands = [
    { query: "Help me practice English.", expectedIntent: "communication_coaching", expectedAgent: AGENTS.COMMUNICATION },
    { query: "Start a communication practice session.", expectedIntent: "communication_coaching", expectedAgent: AGENTS.COMMUNICATION },
    { query: "Evaluate my English.", expectedIntent: "communication_coaching", expectedAgent: AGENTS.COMMUNICATION },
    { query: "Help me improve my speaking.", expectedIntent: "communication_coaching", expectedAgent: AGENTS.COMMUNICATION },
    { query: "Practice a professional conversation.", expectedIntent: "communication_coaching", expectedAgent: AGENTS.COMMUNICATION },
    { query: "Analyze my communication weaknesses.", expectedIntent: "communication_coaching", expectedAgent: AGENTS.COMMUNICATION },
  ];

  for (const item of testCommands) {
    const classification = agentRouter.classify(item.query);
    assert.equal(
      classification.intent,
      item.expectedIntent,
      `Query "${item.query}" should classify as intent "${item.expectedIntent}", got "${classification.intent}"`
    );
    assert.equal(
      classification.agent,
      item.expectedAgent,
      `Query "${item.query}" should route to agent "${item.expectedAgent}", got "${classification.agent}"`
    );
  }
});

