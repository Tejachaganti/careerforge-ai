"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  QuestionBankGeneratorService,
} = require("../services/questionBank/questionBankGenerator.service");

function mockMemorySessionModel() {
  const records = [];
  let nextId = 1;
  const matches = (record, filter) =>
    Object.entries(filter || {}).every(([key, value]) => record[key] === value);

  return {
    records,
    async createIndexes() {},
    find(filter) {
      const filtered = records.filter((record) => {
        return Object.entries(filter || {}).every(([key, value]) => {
          if (value && typeof value === "object" && "$ne" in value) {
            return record[key] !== value.$ne;
          }
          return record[key] === value;
        });
      });
      return {
        sort() { return this; },
        limit() { return this; },
        then(resolve) { return Promise.resolve(filtered).then(resolve); },
      };
    },
    async findOne(filter) {
      return records.find((record) => matches(record, filter)) || null;
    },
    async findOneAndUpdate(filter, update, options = {}) {
      let record = records.find((item) => matches(item, filter));
      if (!record && options.upsert) {
        record = { _id: `session-${nextId++}`, ...update.$setOnInsert };
        records.push(record);
      } else if (!record) {
        return null;
      }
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

function validAIOutput() {
  return JSON.stringify({
    role: "Python Developer",
    category: "Technical Roles",
    questions: [
      {
        id: "q1",
        question: "How does Python handle memory management?",
        type: "descriptive",
        modelAnswer: "Python uses reference counting and a generational garbage collector.",
        explanation: "Garbage collection prevents circular references from leaking memory.",
        difficulty: "Medium",
        topic: "Python Memory",
      },
      {
        id: "q2",
        question: "Which data type in Python is immutable?",
        type: "mcq",
        options: ["List", "Dictionary", "Tuple", "Set"],
        correctAnswer: 2,
        explanation: "Tuples cannot be altered once instantiated.",
        difficulty: "Easy",
        topic: "Python Data Types",
      },
    ],
  });
}

test("Canonical Question Bank Flow - First Visit generates, persists, and links to LearningSession", async () => {
  const sessionModel = mockMemorySessionModel();
  // Simulate existing lesson session for user-1
  sessionModel.records.push({
    _id: "lesson-doc-1",
    userId: "user-1",
    sessionId: "lesson-session-py-1",
    skill: "python",
    title: "Python Syntax & Memory",
    questionBankState: null,
  });

  const ai = { generate: async () => validAIOutput() };
  const service = new QuestionBankGeneratorService({ ai, sessionModel });

  const result = await service.generateQuestions({
    role: "Python Developer",
    category: "Technical Roles",
    topics: ["Python Memory"],
    difficulty: "mixed",
    experienceLevel: "Intermediate",
    count: 2,
    userId: "user-1",
    lessonSessionId: "lesson-session-py-1",
  });

  assert.equal(result.role, "Python Developer");
  assert.equal(result.questions.length, 2);
  assert.ok(result.sessionId.startsWith("question-bank-"));

  // Verify question bank record persisted in DB with linkedLearningSessionId
  const bankRecord = sessionModel.records.find((r) => r.sessionId === result.sessionId);
  assert.ok(bankRecord);
  assert.equal(bankRecord.questionBankStatus, "ready");
  assert.equal(bankRecord.linkedLearningSessionId, "lesson-session-py-1");

  // Verify linked lesson session now has questionBankState attached directly
  const lessonRecord = sessionModel.records.find((r) => r.sessionId === "lesson-session-py-1");
  assert.ok(lessonRecord.questionBankState);
  assert.equal(lessonRecord.questionBankState.questions.length, 2);
});

test("Canonical Question Bank Flow - Reload/Revisit reuses existing bank without calling AI", async () => {
  const sessionModel = mockMemorySessionModel();
  sessionModel.records.push({
    _id: "lesson-doc-1",
    userId: "user-1",
    sessionId: "lesson-session-py-1",
    skill: "python",
    title: "Python Syntax & Memory",
    questionBankState: null,
  });

  let aiCallCount = 0;
  const ai = {
    generate: async () => {
      aiCallCount++;
      return validAIOutput();
    },
  };
  const service = new QuestionBankGeneratorService({ ai, sessionModel });

  // First visit
  const first = await service.generateQuestions({
    role: "Python Developer",
    category: "Technical Roles",
    topics: ["Python Memory"],
    difficulty: "mixed",
    experienceLevel: "Intermediate",
    count: 2,
    userId: "user-1",
    lessonSessionId: "lesson-session-py-1",
  });
  assert.equal(aiCallCount, 1);

  // Reopen/reload identical session
  const second = await service.generateQuestions({
    role: "Python Developer",
    category: "Technical Roles",
    topics: ["Python Memory"],
    difficulty: "mixed",
    experienceLevel: "Intermediate",
    count: 2,
    userId: "user-1",
    lessonSessionId: "lesson-session-py-1",
  });

  // AI was NOT called again!
  assert.equal(aiCallCount, 1, "AI provider must NOT be called on reload when persisted bank exists");
  assert.equal(second.reused, true);
  assert.equal(second.sessionId, first.sessionId);
  assert.deepEqual(second.questions, first.questions);
});

test("Canonical Question Bank Flow - Persisted bank is viewable even when AI provider is down", async () => {
  const sessionModel = mockMemorySessionModel();
  sessionModel.records.push({
    _id: "lesson-doc-1",
    userId: "user-1",
    sessionId: "lesson-session-py-1",
    skill: "python",
    title: "Python Syntax & Memory",
    questionBankState: null,
  });

  // Step 1: Pre-generate and persist
  const workingAI = { generate: async () => validAIOutput() };
  const workingService = new QuestionBankGeneratorService({ ai: workingAI, sessionModel });
  await workingService.generateQuestions({
    role: "Python Developer",
    category: "Technical Roles",
    topics: ["Python Memory"],
    difficulty: "mixed",
    experienceLevel: "Intermediate",
    count: 2,
    userId: "user-1",
    lessonSessionId: "lesson-session-py-1",
  });

  // Step 2: Now simulate AI provider is completely dead (e.g. 503 or 402)
  const deadAI = {
    generate: async () => {
      const err = new Error("AI provider completely unavailable");
      err.status = 503;
      err.code = "AI_PROVIDER_UNAVAILABLE";
      throw err;
    },
  };
  const offlineService = new QuestionBankGeneratorService({ ai: deadAI, sessionModel });

  // Re-request Question Bank
  const cachedResult = await offlineService.generateQuestions({
    role: "Python Developer",
    category: "Technical Roles",
    topics: ["Python Memory"],
    difficulty: "mixed",
    experienceLevel: "Intermediate",
    count: 2,
    userId: "user-1",
    lessonSessionId: "lesson-session-py-1",
  });

  // Successfully retrieved from MongoDB without throwing provider error!
  assert.equal(cachedResult.reused, true);
  assert.equal(cachedResult.questions.length, 2);
});

test("Canonical Question Bank Flow - Cross-User isolation blocks access to another user session", async () => {
  const sessionModel = mockMemorySessionModel();
  sessionModel.records.push({
    _id: "lesson-doc-user-1",
    userId: "user-1",
    sessionId: "lesson-session-private",
    skill: "python",
    title: "Python Private Lesson",
    questionBankState: null,
  });

  const ai = { generate: async () => validAIOutput() };
  const service = new QuestionBankGeneratorService({ ai, sessionModel });

  // User 2 attempts to use User 1's lessonSessionId
  await assert.rejects(
    service.generateQuestions({
      role: "Python Developer",
      topics: ["Python Private Lesson"],
      userId: "user-2",
      lessonSessionId: "lesson-session-private",
      count: 2,
    }),
    /The selected learning session was not found for this account/
  );
});

test("Canonical Question Bank Flow - listBanksForUser returns saved banks with tenant isolation", async () => {
  const sessionModel = mockMemorySessionModel();
  sessionModel.records.push({
    _id: "qb-1",
    userId: "user-alpha",
    sessionId: "question-bank-alpha-1",
    skill: "java",
    title: "Question Bank: Java",
    questionBankStatus: "ready",
    questionBankState: {
      role: "Java Developer",
      difficulty: "medium",
      topics: ["Java Multithreading"],
      questions: [{ id: "q1", question: "What is volatile keyword in Java?" }],
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  sessionModel.records.push({
    _id: "qb-2",
    userId: "user-beta",
    sessionId: "question-bank-beta-1",
    skill: "go",
    title: "Question Bank: Go",
    questionBankStatus: "ready",
    questionBankState: {
      role: "Go Developer",
      difficulty: "hard",
      topics: ["Goroutines"],
      questions: [{ id: "g1", question: "How does Go scheduler work?" }],
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const service = new QuestionBankGeneratorService({ ai: { generate: async () => "{}" }, sessionModel });

  // user-alpha only sees their own bank
  const alphaBanks = await service.listBanksForUser("user-alpha");
  assert.equal(alphaBanks.length, 1);
  assert.equal(alphaBanks[0].role, "Java Developer");
  assert.equal(alphaBanks[0].sessionId, "question-bank-alpha-1");

  // user-beta only sees their own bank
  const betaBanks = await service.listBanksForUser("user-beta");
  assert.equal(betaBanks.length, 1);
  assert.equal(betaBanks[0].role, "Go Developer");

  // user-gamma with no banks sees empty array (honest empty state)
  const gammaBanks = await service.listBanksForUser("user-gamma");
  assert.equal(gammaBanks.length, 0);

  // getBankBySessionId enforces ownership
  const alphaBank = await service.getBankBySessionId("user-alpha", "question-bank-alpha-1");
  assert.ok(alphaBank);
  assert.equal(alphaBank.role, "Java Developer");

  const leakAttempt = await service.getBankBySessionId("user-beta", "question-bank-alpha-1");
  assert.equal(leakAttempt, null);
});

