"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeQuestionForHash,
  computeInterviewQuestionHash,
  detectDuplicateQuestion,
} = require("../services/interview/interviewQuestionUniqueness.service");
const {
  InterviewEngineService,
} = require("../services/interview/interviewEngine.service");
const {
  InterviewEvaluationService,
  evaluateSingleAnswerDeterministically,
  deterministicEvaluationFallback,
} = require("../services/interview/interviewEvaluation.service");
const { InterviewService } = require("../services/interview/interview.service");
const {
  InterviewPerformanceService,
} = require("../services/interview/interviewPerformance.service");

function createInMemoryInterviewModels() {
  const attempts = new Map();
  const questionAttempts = [];
  const masteries = new Map();

  const attemptModel = {
    create: async (doc) => {
      const copy = JSON.parse(JSON.stringify(doc));
      copy.createdAt = new Date();
      copy.updatedAt = new Date();
      attempts.set(copy.sessionId, copy);
      return copy;
    },
    findOne: async (filter = {}) => {
      const found = Array.from(attempts.values()).find((a) => {
        if (filter.userId && String(a.userId) !== String(filter.userId)) return false;
        if (filter.sessionId && a.sessionId !== filter.sessionId) return false;
        if (filter.status?.$in && !filter.status.$in.includes(a.status)) return false;
        if (typeof filter.status === "string" && a.status !== filter.status) return false;
        return true;
      });
      if (!found) return null;
      return {
        ...found,
        save: async function () {
          attempts.set(this.sessionId, JSON.parse(JSON.stringify(this)));
        },
      };
    },
    find: (filter = {}) => {
      const list = Array.from(attempts.values()).filter((a) => {
        if (filter.userId && String(a.userId) !== String(filter.userId)) return false;
        if (filter.status && a.status !== filter.status) return false;
        if (filter.type && a.type !== filter.type) return false;
        return true;
      });
      return {
        sort: () => ({
          limit: (n) => ({ lean: async () => list.slice(0, n) }),
          lean: async () => list,
        }),
        select: () => ({ lean: async () => list }),
        lean: async () => list,
      };
    },
  };

  const questionAttemptModel = {
    insertMany: async (docs) => {
      questionAttempts.push(...JSON.parse(JSON.stringify(docs)));
      return docs;
    },
    findOneAndUpdate: async (filter, update) => {
      const idx = questionAttempts.findIndex(
        (d) =>
          String(d.userId) === String(filter.userId) &&
          d.interviewSessionId === filter.interviewSessionId &&
          d.questionId === filter.questionId
      );
      if (idx < 0 && update.$setOnInsert) {
        questionAttempts.push({ ...update.$setOnInsert });
      }
    },
    updateOne: async (filter, update) => {
      const idx = questionAttempts.findIndex(
        (d) =>
          String(d.userId) === String(filter.userId) &&
          d.interviewSessionId === filter.interviewSessionId &&
          d.questionId === filter.questionId
      );
      if (idx >= 0 && update.$set) {
        Object.assign(questionAttempts[idx], update.$set);
      }
    },
    find: (filter = {}) => {
      const matching = questionAttempts.filter(
        (d) => !filter.userId || String(d.userId) === String(filter.userId)
      );
      return {
        sort: () => ({
          limit: (n) => ({
            select: () => ({ lean: async () => matching.slice(0, n) }),
            lean: async () => matching.slice(0, n),
          }),
        }),
        distinct: async (field) => [...new Set(matching.map((m) => String(m[field])))],
      };
    },
  };

  const skillMasteryModel = {
    findOne: ({ userId, normalizedSkill }) => ({
      lean: async () => masteries.get(`${userId}:${normalizedSkill}`) || null,
    }),
    findOneAndUpdate: async ({ userId, normalizedSkill }, { $set }) => {
      const key = `${userId}:${normalizedSkill}`;
      masteries.set(key, JSON.parse(JSON.stringify($set)));
      return masteries.get(key);
    },
    find: (filter = {}) => {
      const items = Array.from(masteries.entries())
        .filter(([k]) => k.startsWith(`${filter.userId}:`))
        .map(([, v]) => v);
      return {
        sort: () => ({
          limit: (n) => ({ lean: async () => items.slice(0, n) }),
        }),
      };
    },
  };

  return { attemptModel, questionAttemptModel, skillMasteryModel, masteries };
}

test("1. Duplicate Prevention: blocks exact, normalized, hash, and paraphrased questions while allowing distinct weak-topic angles", () => {
  const q1 = {
    questionId: "q_cache_1",
    question: "How do you handle distributed caching invalidation at scale?",
    category: "technical",
    conceptTag: "caching",
    learningObjective: "technical:cache-invalidation",
  };
  const norm = normalizeQuestionForHash(q1.question);
  const hash = computeInterviewQuestionHash(q1.question);
  assert.ok(norm.includes("distributed caching invalidation"));
  assert.equal(hash.length, 24);

  // Normalized / punctuation variant blocked
  const exactVariant = {
    questionId: "q_cache_var",
    question: "  How do you handle distributed caching invalidation at scale?! ",
    category: "technical",
  };
  assert.equal(detectDuplicateQuestion(exactVariant, [q1]).isDuplicate, true);

  // High paraphrase blocked
  const paraphrase = {
    questionId: "q_cache_para",
    question: "How would you manage distributed caching invalidation strategies at scale?",
    category: "technical",
  };
  assert.equal(detectDuplicateQuestion(paraphrase, [q1]).isDuplicate, true);

  // Same weak skill ("caching"), genuinely different angle & distinct learning objective -> ALLOWED
  const differentAngle = {
    questionId: "q_cache_2",
    question: "When preventing cache stampede under cold Redis failover, would you apply probabilistic early expiration or singleflight locking?",
    category: "technical",
    conceptTag: "cache stampede",
    learningObjective: "technical:cache-stampede-prevention",
  };
  assert.equal(detectDuplicateQuestion(differentAngle, [q1]).isDuplicate, false);
});

test("2. Dynamic Engine: uses mock AI client when available and deduplicates AI output against history", async () => {
  const priorQuestion = {
    questionId: "old_1",
    question: "Explain event loop phases and microtask queues in Node.js.",
    normalizedText: normalizeQuestionForHash("Explain event loop phases and microtask queues in Node.js."),
    normalizedHash: computeInterviewQuestionHash("Explain event loop phases and microtask queues in Node.js."),
  };

  const mockLlm = {
    getClient: () => ({
      invoke: async () => ({
        content: JSON.stringify([
          {
            question: "Explain event loop phases and microtask queues in Node.js.", // duplicate!
            category: "technical",
            difficulty: "medium",
            expectedTopics: ["event loop", "microtasks"],
          },
          {
            question: "How would you prevent worker-pool starvation in Node.js when running synchronous cryptography?",
            category: "technical",
            difficulty: "hard",
            expectedTopics: ["libuv thread pool", "worker_threads", "async offloading"],
            skillTags: ["Node.js", "Concurrency"],
            conceptTag: "libuv worker threads",
            learningObjective: "technical:node-thread-pool",
          },
        ]),
      }),
    }),
  };

  const engine = new InterviewEngineService({ llm: mockLlm });
  const generated = await engine.generateSessionQuestions({
    userId: "u1",
    type: "technical",
    targetRole: "Backend Developer",
    difficulty: "medium",
    count: 2,
    candidateContext: {
      targetRole: "Backend Developer",
      experienceLevel: "mid",
      profileSkills: ["Node.js", "Redis"],
      weakSkills: ["Concurrency"],
      masteredSkills: ["REST Basics"],
      repeatedMistakes: [],
      priorQuestions: [priorQuestion],
      resumeContextUsed: false,
    },
  });

  assert.equal(generated.questions.length, 2);
  // First AI item was a duplicate and must have been filtered out; second AI item preserved cleanly
  const hasThreadPoolAi = generated.questions.some((q) =>
    q.question.includes("worker-pool starvation")
  );
  const hasDuplicateOld = generated.questions.some((q) =>
    q.question.includes("event loop phases and microtask queues")
  );
  assert.equal(hasThreadPoolAi, true);
  assert.equal(hasDuplicateOld, false);
  assert.equal(generated.generationSource, "hybrid");
});

test("3. Evaluation Engine: returns all 6 structured criteria, missing concepts, improved answer, and never claims audio voice analysis", async () => {
  const review = evaluateSingleAnswerDeterministically({
    question: {
      questionId: "coding_lru",
      category: "coding",
      difficulty: "medium",
      expectedTopics: ["hash map", "doubly linked list", "O(1) eviction"],
    },
    answer: {
      answer:
        "I use a hash map combined with a doubly linked list because lookup takes O(1) time while node promotion avoids shifting array items.",
    },
    role: "Backend Engineer",
    type: "coding",
  });

  assert.ok(review.criteriaScores);
  for (const key of [
    "technicalCorrectness",
    "relevance",
    "conceptualUnderstanding",
    "communicationClarity",
    "explanationQuality",
    "problemSolving",
  ]) {
    assert.equal(typeof review.criteriaScores[key], "number", `Missing criterion ${key}`);
  }
  assert.ok(review.missingConcepts.includes("O(1) eviction"));
  assert.ok(review.suggestedImprovedAnswer.length > 20);
  assert.ok(review.evaluationExplanation.length > 10);
  assert.ok(Array.isArray(review.learningRecommendations) && review.learningRecommendations.length > 0);

  const sessionEval = deterministicEvaluationFallback({
    type: "coding",
    targetRole: "Backend Engineer",
    difficulty: "medium",
    questions: [
      {
        questionId: "coding_lru",
        category: "coding",
        expectedTopics: ["hash map", "doubly linked list", "O(1) eviction"],
      },
    ],
    answers: [
      {
        questionId: "coding_lru",
        answer: "Hash map plus doubly linked list gives O(1) get/put.",
      },
    ],
  });

  assert.equal(sessionEval.evaluationMetadata.audioVoiceAnalyzed, false);
  assert.equal(sessionEval.communicationMetrics.audioVoiceAnalyzed, false);
  assert.ok(sessionEval.categoryScores.coding);
  assert.ok(sessionEval.recommendedNextInterview);

  const evalService = new InterviewEvaluationService({ llm: { getClient: () => null } });
  const turn = await evalService.evaluateSingleTurn({
    question: {
      questionId: "q_blank",
      question: "Explain B-Tree indexing.",
      expectedTopics: ["balanced tree", "page splits"],
    },
    answer: { answer: "" },
  });
  assert.equal(turn.score, 0);
  assert.equal(turn.evaluationMetadata.audioVoiceAnalyzed, false);
});

test("4. Adaptive Selection & Mastery vs Exposure: weak answers pivot to explore missing concepts; strong streaks escalate difficulty and build mastery", async () => {
  const { attemptModel, questionAttemptModel, skillMasteryModel, masteries } =
    createInMemoryInterviewModels();
  const service = new InterviewService({
    model: attemptModel,
    questionAttemptModel,
    skillMasteryModel,
  });
  const engine = new InterviewEngineService({
    llm: { getClient: () => null },
    attemptModel,
    questionAttemptModel,
    skillMasteryModel,
  });
  const perfService = new InterviewPerformanceService({
    model: attemptModel,
    skillMasteryModel,
  });

  const userId = "u_adaptive_1";
  const created = await service.createSession({
    userId,
    type: "coding",
    targetRole: "Software Engineer",
    experienceLevel: "mid",
    difficulty: "medium",
    questions: [
      {
        questionId: "int_code_med_1",
        question: "Design an LRU Cache with O(1) get and put.",
        category: "coding",
        difficulty: "medium",
        expectedTopics: ["hash map", "doubly linked list", "O(1) eviction"],
        conceptTag: "LRU Cache",
      },
      {
        questionId: "int_code_med_2",
        question: "Implement a sliding-window rate limiter.",
        category: "coding",
        difficulty: "medium",
        expectedTopics: ["token bucket", "sliding window"],
        conceptTag: "Rate Limiting",
      },
    ],
  });

  // Weak answer (<65) -> adaptive exploration of missing concept
  const weakAdapt = await engine.selectOrGenerateAdaptiveNextQuestion({
    userId,
    session: await attemptModel.findOne({ userId, sessionId: created.sessionId }),
    currentQuestion: created.questions[0],
    turnEvaluation: {
      questionId: "int_code_med_1",
      score: 48,
      missingConcepts: ["concurrency"],
      weakSkillOrTopic: "concurrency",
    },
  });
  assert.equal(weakAdapt.adaptation.mode, "explore_missing_concept");
  assert.ok(weakAdapt.nextQuestion.question);
  assert.notEqual(weakAdapt.nextQuestion.questionId, "int_code_med_1");

  // Strong answer (>=85) -> escalates difficulty
  const strongAdapt = await engine.selectOrGenerateAdaptiveNextQuestion({
    userId,
    session: {
      ...(await attemptModel.findOne({ userId, sessionId: created.sessionId })),
      difficulty: "adaptive",
      evaluation: { questionReviews: [{ score: 88 }] },
    },
    currentQuestion: created.questions[0],
    turnEvaluation: { questionId: "int_code_med_1", score: 90, missingConcepts: [] },
  });
  assert.equal(strongAdapt.adaptation.targetDifficulty, "hard");
  assert.equal(strongAdapt.adaptation.consecutiveStrong, true);

  // Two strong completed completions advance exposureCount -> mastery status "mastered"
  await service.completeSession({
    userId,
    sessionId: created.sessionId,
    answers: [{ questionId: "int_code_med_1", answer: "Hash map + doubly linked list with O(1) eviction." }],
    evaluation: {
      overallScore: 86,
      technicalScore: 88,
      communicationScore: 84,
      questionReviews: [
        { questionId: "int_code_med_1", score: 88, missingConcepts: [] },
      ],
    },
  });
  const afterOne = masteries.get(`${userId}:lru cache`);
  assert.equal(afterOne.exposureCount, 1);
  assert.notEqual(afterOne.status, "mastered", "Single attempt must NOT premature-promote to mastered");

  const s2 = await service.createSession({
    userId,
    type: "coding",
    targetRole: "Software Engineer",
    difficulty: "hard",
    questions: [
      {
        questionId: "q_lru_2",
        question: "Make an LRU Cache thread-safe under high contention.",
        category: "coding",
        difficulty: "hard",
        expectedTopics: ["LRU Cache", "sharded locks"],
        conceptTag: "LRU Cache",
      },
    ],
  });
  await service.completeSession({
    userId,
    sessionId: s2.sessionId,
    answers: [{ questionId: "q_lru_2", answer: "Use sharded locks per bucket with LRU Cache ordering." }],
    evaluation: {
      overallScore: 90,
      technicalScore: 92,
      communicationScore: 88,
      questionReviews: [{ questionId: "q_lru_2", score: 90, missingConcepts: [] }],
    },
  });

  const afterTwo = masteries.get(`${userId}:lru cache`);
  assert.equal(afterTwo.exposureCount, 2);
  assert.equal(afterTwo.strongAttemptCount, 2);
  assert.equal(afterTwo.status, "mastered");

  const perf = await perfService.analyze(userId);
  assert.equal(perf.available, true);
  assert.equal(perf.sessions, 2);
  assert.ok(perf.progression.length === 2);
  assert.ok(perf.byType.coding);
  assert.ok(perf.skillTracking.mastered.some((m) => m.skill === "LRU Cache"));
});
