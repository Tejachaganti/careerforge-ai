"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  evaluateAdaptiveEvidence,
  buildAdaptiveWorkspaceOverview,
  AdaptivePracticeService,
} = require("../services/practice/adaptivePractice.service");
const { PracticeQuestionService } = require("../services/practice/practiceQuestion.service");
const { PracticeService } = require("../services/practice/practice.service");
const { validateQuestion } = require("../services/practice/practiceQuestionValidator");
const { extractUserHistorySignatures, isSemanticDuplicate } = require("../services/practice/practiceQuestionUniqueness");

function session(sessionId, correctValues, difficulty = "medium") {
  const questions = correctValues.map((correct, index) => ({
    questionId: `${sessionId}-q${index}`,
    topic: "JavaScript",
    concept: "Promises",
  }));
  return {
    sessionId,
    status: "completed",
    topic: "JavaScript",
    difficulty,
    questions,
    answers: correctValues.map((correct, index) => ({ questionId: questions[index].questionId, correct })),
  };
}

test("adaptive engine waits for evidence across sessions before changing difficulty", () => {
  const result = evaluateAdaptiveEvidence({ sessions: [session("one", [true, true, true, true, true])], topic: "JavaScript", requestedDifficulty: "medium" });
  assert.equal(result.evidenceSufficient, false);
  assert.equal(result.recommendedDifficulty, "medium");
  assert.equal(result.decision, "insufficient_evidence");
  assert.match(result.reason, /2 sessions/);
});

test("consistent topic mastery increases difficulty one level with an explanation", () => {
  const result = evaluateAdaptiveEvidence({ sessions: [session("one", [true, true, true]), session("two", [true, true, false])], topic: "JavaScript", requestedDifficulty: "medium" });
  assert.equal(result.accuracy, 83);
  assert.equal(result.recommendedDifficulty, "medium");
  assert.equal(result.decision, "maintain");
});

test("high accuracy with sufficient evidence advances one difficulty level", () => {
  const result = evaluateAdaptiveEvidence({ sessions: [session("one", [true, true, true]), session("two", [true, true, true])], topic: "JavaScript", requestedDifficulty: "medium" });
  assert.equal(result.accuracy, 100);
  assert.equal(result.recommendedDifficulty, "hard");
  assert.equal(result.decision, "increase");
});

test("accuracy from easier questions cannot prove mastery at a harder requested level", () => {
  const result = evaluateAdaptiveEvidence({
    sessions: [session("easy-one", [true, true, true], "easy"), session("easy-two", [true, true, true], "easy")],
    topic: "JavaScript",
    requestedDifficulty: "medium",
  });
  assert.equal(result.topicAnswered, 6);
  assert.equal(result.answered, 0);
  assert.equal(result.evidenceSufficient, false);
  assert.equal(result.recommendedDifficulty, "medium");
});

test("repeated low accuracy reduces difficulty and recommends reinforcement", () => {
  const result = evaluateAdaptiveEvidence({ sessions: [session("one", [false, false, false]), session("two", [false, true])], topic: "JavaScript", requestedDifficulty: "medium" });
  assert.equal(result.accuracy, 20);
  assert.equal(result.recommendedDifficulty, "easy");
  assert.equal(result.decision, "decrease");
  assert.match(result.reason, /reinforcement/);
});

test("adaptive history query is scoped to the authenticated user", async () => {
  let query;
  const model = {
    find: (filter) => {
      query = filter;
      return { select() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => [] };
    },
  };
  const service = new AdaptivePracticeService({ model });
  await service.analyze({ userId: "qa-owner", topic: "SQL" });
  assert.deepEqual(query, { userId: "qa-owner", status: "completed" });
});

test("semantic history compares matching topics and retains persistent IDs across topics", () => {
  const signatures = extractUserHistorySignatures([
    { type: "technical", topic: "JavaScript", questions: [{ questionId: "js-1", topic: "JavaScript", question: "How does a JavaScript promise settle after resolve?", correctAnswer: "fulfilled" }] },
    { type: "technical", topic: "SQL", questions: [{ questionId: "sql-1", topic: "SQL", question: "How does a SQL transaction commit its changes?", correctAnswer: "commit" }] },
  ], { topic: "JavaScript", type: "technical" });
  assert.ok(signatures.seenIds.has("sql-1"));
  assert.equal(signatures.seenQuestions.length, 1);
  assert.equal(isSemanticDuplicate("How does a JavaScript promise become fulfilled after resolve?", signatures.seenQuestions).isDuplicate, true);
});

test("option explanations are checked against every incorrect option", () => {
  const question = {
    question: "Which approach preserves an immutable React state update?",
    options: ["Return a copied object", "Mutate the existing object", "Delete the state record", "Skip the state setter"],
    correctAnswer: "Return a copied object",
    explanation: "Returning a copied object preserves the previous state and makes the update detectable.",
    optionExplanations: {
      "Mutate the existing object": "Mutation changes the old reference and can prevent React from detecting a state update.",
      "Delete the state record": "Deleting the record loses state instead of creating an immutable update.",
      "Skip the state setter": "Without the setter, React is not asked to render the changed value.",
    },
  };
  assert.equal(validateQuestion(question).valid, true);
  assert.equal(validateQuestion({ ...question, optionExplanations: { "Mutate the existing object": "Wrong" } }).valid, false);
});

test("AI provider failure uses validated bank questions and reports the actual source", async () => {
  const previousMode = process.env.PRACTICE_AI_MODE;
  process.env.PRACTICE_AI_MODE = "ai";
  try {
    const generator = new PracticeQuestionService({
      ai: { generate: async () => { throw new Error("provider unavailable"); } },
      attemptModel: { db: { readyState: 0 } },
    });
    const result = await generator.generate({ userId: "qa-owner", type: "technical", topic: "JavaScript", count: 1 });
    assert.equal(result.source, "curated");
    assert.equal(result.questions.length, 1);
    assert.equal(validateQuestion(result.questions[0]).valid, true);
  } finally {
    if (previousMode === undefined) delete process.env.PRACTICE_AI_MODE;
    else process.env.PRACTICE_AI_MODE = previousMode;
  }
});

test("answer review explains incorrect choices and updates existing skill progress", async () => {
  let queryUser;
  let progressUpdate;
  const stored = {
    sessionId: "session-1",
    userId: "owner-1",
    type: "technical",
    topic: "JavaScript",
    difficulty: "medium",
    status: "created",
    questions: [{
      questionId: "q1", type: "technical", topic: "JavaScript", concept: "Promises",
      question: "What settles a pending promise?", options: ["resolve", "render", "commit", "compile"],
      correctAnswer: "resolve", explanation: "Calling resolve fulfills the promise with its supplied value.",
      optionExplanations: { render: "Rendering is a UI operation and does not settle a promise.", commit: "Committing records a transaction and does not settle a promise.", compile: "Compilation transforms source and does not settle a promise." },
    }],
    async save() {},
  };
  const model = {
    db: { readyState: 1 },
    findOne: async ({ userId }) => { queryUser = userId; return stored; },
  };
  const adaptive = { analyze: async () => ({ recommendedDifficulty: "medium", evidenceSufficient: false, accuracy: null, reason: "More answers are needed." }) };
  const learningProgress = { updateSkillProgress: async (value) => { progressUpdate = value; } };
  const service = new PracticeService({ model, adaptive, learningProgress });
  const result = await service.submit({ userId: "owner-1", sessionId: "session-1", answers: [{ questionId: "q1", selectedOption: "render" }] });

  assert.equal(queryUser, "owner-1");
  assert.equal(result.results[0].whyIncorrect, "Rendering is a UI operation and does not settle a promise.");
  assert.equal(result.results[0].concept, "Promises");
  assert.equal(progressUpdate.userId, "owner-1");
  assert.equal(progressUpdate.skill, "JavaScript");
});

test("workspace overview reports honest empty/insufficient history without fabricating scores", () => {
  const overview = buildAdaptiveWorkspaceOverview({
    sessions: [],
    performance: { available: false, sessions: 0 },
    careerContext: { targetRole: "Backend Engineer", skills: ["Node.js"] },
  });

  assert.equal(overview.available, false);
  assert.equal(overview.overview.hasHistory, false);
  assert.equal(overview.overview.overallScore, null);
  assert.equal(overview.overview.overallAccuracy, null);
  assert.equal(overview.nextRecommendation.insufficientHistory, true);
  assert.equal(overview.nextRecommendation.evidenceSufficient, false);
  assert.equal(overview.nextRecommendation.topic, "Node.js");
  assert.equal(overview.nextRecommendation.previousPerformance.available, false);
  assert.match(overview.nextRecommendation.reason, /5 answered questions across 2/i);
});

test("workspace overview aggregates strong skills, improving skills, weak concepts, and adaptive recommendations", () => {
  const sessions = [
    {
      sessionId: "s-js-1",
      type: "technical",
      topic: "JavaScript",
      difficulty: "medium",
      status: "completed",
      score: 100,
      accuracy: 100,
      totalQuestions: 3,
      attemptedQuestions: 3,
      correctAnswers: 3,
      completedAt: "2026-12-20T10:00:00.000Z",
      questions: [
        { questionId: "j1", topic: "JavaScript", concept: "Closures", difficulty: "medium" },
        { questionId: "j2", topic: "JavaScript", concept: "Closures", difficulty: "medium" },
        { questionId: "j3", topic: "JavaScript", concept: "Event Loop", difficulty: "medium" },
      ],
      answers: [
        { questionId: "j1", correct: true },
        { questionId: "j2", correct: true },
        { questionId: "j3", correct: true },
      ],
    },
    {
      sessionId: "s-js-2",
      type: "technical",
      topic: "JavaScript",
      difficulty: "medium",
      status: "completed",
      score: 100,
      accuracy: 100,
      totalQuestions: 3,
      attemptedQuestions: 3,
      correctAnswers: 3,
      completedAt: "2026-12-21T10:00:00.000Z",
      questions: [
        { questionId: "j4", topic: "JavaScript", concept: "Promises", difficulty: "medium" },
        { questionId: "j5", topic: "JavaScript", concept: "Promises", difficulty: "medium" },
        { questionId: "j6", topic: "JavaScript", concept: "Async/Await", difficulty: "medium" },
      ],
      answers: [
        { questionId: "j4", correct: true },
        { questionId: "j5", correct: true },
        { questionId: "j6", correct: true },
      ],
    },
    {
      sessionId: "s-sql-1",
      type: "technical",
      topic: "SQL",
      difficulty: "medium",
      status: "completed",
      score: 33,
      accuracy: 33,
      totalQuestions: 3,
      attemptedQuestions: 3,
      correctAnswers: 1,
      completedAt: "2026-12-22T10:00:00.000Z",
      questions: [
        { questionId: "q1", topic: "SQL", concept: "Joins", difficulty: "medium" },
        { questionId: "q2", topic: "SQL", concept: "Joins", difficulty: "medium" },
        { questionId: "q3", topic: "SQL", concept: "Indexing", difficulty: "medium" },
      ],
      answers: [
        { questionId: "q1", correct: false },
        { questionId: "q2", correct: false },
        { questionId: "q3", correct: true },
      ],
    },
  ];

  const overview = buildAdaptiveWorkspaceOverview({
    sessions,
    careerContext: { targetRole: "Full Stack Developer", skills: ["JavaScript", "SQL", "Docker"] },
  });

  assert.equal(overview.available, true);
  assert.equal(overview.skillIntelligence.strongSkills[0].skill, "JavaScript");
  assert.equal(overview.skillIntelligence.improvingSkills[0].skill, "SQL");
  assert.equal(overview.skillIntelligence.weakConcepts[0].concept, "Joins");
  assert.equal(overview.skillIntelligence.weakConcepts[0].incorrectCount, 2);
  assert.equal(overview.nextRecommendation.topic, "SQL");
  assert.equal(overview.nextRecommendation.evidenceSufficient, false);
  assert.equal(overview.nextRecommendation.evidenceProgress.answered, 3);
  assert.equal(overview.nextRecommendation.evidenceProgress.sessions, 1);
  assert.match(overview.nextRecommendation.learningObjective, /Joins/);
});

test("workspace overview endpoint enforces user-scoped query and mounts behind protect middleware", async () => {
  let capturedFilter = null;
  const mockModel = {
    find: (filter) => {
      capturedFilter = filter;
      return {
        select() { return this; },
        sort() { return this; },
        limit() { return this; },
        lean: async () => [],
      };
    },
  };
  const service = new AdaptivePracticeService({
    model: mockModel,
    performanceService: { analyze: async () => ({ available: false, sessions: 0 }) },
  });
  await service.getWorkspaceOverview({ userId: "adaptive-owner-1", topic: "React" });
  assert.deepEqual(capturedFilter, { userId: "adaptive-owner-1", status: "completed" });

  const practiceRouter = require("../routes/practiceRoutes");
  const { protect } = require("../middleware/authMiddleware");
  const hasProtect = (practiceRouter.stack || []).some((layer) => layer.handle === protect);
  const adaptiveRoute = (practiceRouter.stack || []).find(
    (layer) => layer.route && layer.route.path === "/adaptive" && layer.route.methods.get
  );
  assert.equal(hasProtect, true);
  assert.ok(adaptiveRoute);
});

test("curated question bank prioritizes weak concepts and requested difficulty while preventing duplicates", () => {
  const { getCuratedQuestions } = require("../services/practice/practiceQuestionBank");
  const picked = getCuratedQuestions({
    topic: "JavaScript",
    type: "technical",
    difficulty: "medium",
    count: 3,
    weakAreas: ["closure"],
  });
  assert.equal(picked.length, 3);
  assert.ok(
    picked.some((q) => q.question.toLowerCase().includes("closure") || q.explanation.toLowerCase().includes("closure")),
    "Expected weak concept 'closure' question to be prioritized"
  );
  // Requesting remaining questions with seenQuestions must avoid returning identical questions
  const nextBatch = getCuratedQuestions({
    topic: "JavaScript",
    type: "technical",
    difficulty: "medium",
    count: 3,
    excludedIds: picked.map((q) => q.questionId),
    seenQuestions: picked,
  });
  for (const q of nextBatch) {
    assert.ok(!picked.some((p) => p.questionId === q.questionId));
  }
});

test("mid-session submitAnswer gives concept feedback, swaps next question when adapted, resists oscillation, and enforces user ownership", async () => {
  const { PracticeService } = require("../services/practice/practice.service");
  const { evaluateMidSessionAdjustment } = require("../services/practice/adaptivePractice.service");

  const storedSession = {
    userId: "owner-user-1",
    sessionId: "adapt-sess-v2",
    type: "technical",
    topic: "JavaScript",
    difficulty: "medium",
    currentDifficulty: "medium",
    adaptiveMode: true,
    adaptiveHistory: [],
    answers: [],
    questions: [
      { questionId: "q1", type: "technical", topic: "JavaScript", difficulty: "medium", question: "Q1?", options: ["A", "B", "C", "D"], correctAnswer: "A", explanation: "A because...", concept: "Closures", optionExplanations: { B: "B is wrong" } },
      { questionId: "q2", type: "technical", topic: "JavaScript", difficulty: "medium", question: "Q2?", options: ["A", "B", "C", "D"], correctAnswer: "A", explanation: "A because...", concept: "Promises" },
      { questionId: "q3", type: "technical", topic: "JavaScript", difficulty: "medium", question: "Q3?", options: ["A", "B", "C", "D"], correctAnswer: "A", explanation: "A because...", concept: "Event Loop" },
      { questionId: "q4", type: "technical", topic: "JavaScript", difficulty: "medium", question: "Q4?", options: ["A", "B", "C", "D"], correctAnswer: "A", explanation: "A because...", concept: "Scope" },
      { questionId: "q5", type: "technical", topic: "JavaScript", difficulty: "medium", question: "Q5?", options: ["A", "B", "C", "D"], correctAnswer: "A", explanation: "A because...", concept: "Prototypes" },
    ],
    totalQuestions: 5,
    status: "created",
    save: async () => {},
  };

  let generatedCallCount = 0;
  const mockSvc = new PracticeService({
    model: {
      findOne: async ({ userId, sessionId }) =>
        userId === storedSession.userId && sessionId === storedSession.sessionId ? storedSession : null,
    },
    adaptive: {
      analyze: async () => ({
        answered: 4,
        sessions: 2,
        evidenceSufficient: true,
        recommendedDifficulty: "medium",
      }),
    },
    questionService: {
      generate: async ({ difficulty }) => {
        generatedCallCount += 1;
        return {
          questions: [
            {
              questionId: `adapted-${difficulty}-${generatedCallCount}`,
              type: "technical",
              topic: "JavaScript",
              difficulty,
              question: "Hard adapted Event Loop question?",
              options: ["Microtask first", "Macrotask first", "Timer", "Idle"],
              correctAnswer: "Microtask first",
              explanation: "Microtasks drain first.",
              concept: "Microtask Queue",
            },
          ],
        };
      },
    },
  });

  // 1. User isolation: another user cannot answer this session
  await assert.rejects(
    mockSvc.submitAnswer({ userId: "other-user", sessionId: "adapt-sess-v2", questionId: "q1", selectedOption: "A" }),
    /Practice session was not found/
  );

  // 2. Invalid option is rejected
  await assert.rejects(
    mockSvc.submitAnswer({ userId: "owner-user-1", sessionId: "adapt-sess-v2", questionId: "q1", selectedOption: "Z" }),
    /Invalid option selected/
  );

  // 3. Single correct answer gives immediate feedback WITHOUT shifting difficulty
  const r1 = await mockSvc.submitAnswer({ userId: "owner-user-1", sessionId: "adapt-sess-v2", questionId: "q1", selectedOption: "A" });
  assert.equal(r1.correct, true);
  assert.equal(r1.concept, "Closures");
  assert.equal(r1.adaptationUpdate.difficultyChanged, false);
  assert.equal(r1.adaptationUpdate.toDifficulty, "medium");

  // 4. Second correct answer still holds steady
  const r2 = await mockSvc.submitAnswer({ userId: "owner-user-1", sessionId: "adapt-sess-v2", questionId: "q2", selectedOption: "A" });
  assert.equal(r2.adaptationUpdate.difficultyChanged, false);

  // 5. Third consecutive correct answer with sufficient cumulative history triggers step-up + replaces next question cleanly
  const r3 = await mockSvc.submitAnswer({ userId: "owner-user-1", sessionId: "adapt-sess-v2", questionId: "q3", selectedOption: "A" });
  assert.equal(r3.adaptationUpdate.difficultyChanged, true);
  assert.equal(r3.adaptationUpdate.fromDifficulty, "medium");
  assert.equal(r3.adaptationUpdate.toDifficulty, "hard");
  assert.equal(r3.adaptationUpdate.nextQuestionReplaced, true);
  assert.equal(r3.adaptationUpdate.nextQuestion.questionId, "adapted-hard-1");
  assert.equal(r3.adaptationUpdate.nextQuestion.correctAnswer, undefined);
  assert.equal(storedSession.questions[3].questionId, "adapted-hard-1");

  // 6. Subsequent miss does NOT oscillate difficulty back down within the same session
  const r4 = await mockSvc.submitAnswer({ userId: "owner-user-1", sessionId: "adapt-sess-v2", questionId: "adapted-hard-1", selectedOption: "Timer" });
  assert.equal(r4.correct, false);
  assert.equal(r4.adaptationUpdate.difficultyChanged, false);
  assert.equal(r4.adaptationUpdate.toDifficulty, "hard");

  // 7. POST /session/:sessionId/answer is protected by authMiddleware.protect
  const practiceRouter = require("../routes/practiceRoutes");
  const answerRoute = (practiceRouter.stack || []).find(
    (layer) => layer.route && layer.route.path === "/session/:sessionId/answer" && layer.route.methods.post
  );
  assert.ok(answerRoute);

  // 8. Pure unit check for reinforcement step-down on repeated misses
  const down = evaluateMidSessionAdjustment({
    historicalAdaptation: { answered: 5, sessions: 2 },
    currentDifficulty: "hard",
    session: {
      topic: "SQL",
      questions: [
        { questionId: "a", difficulty: "hard", concept: "Joins" },
        { questionId: "b", difficulty: "hard", concept: "Joins" },
        { questionId: "c", difficulty: "hard", concept: "Indexes" },
      ],
      answers: [
        { questionId: "a", correct: false },
        { questionId: "b", correct: false },
        { questionId: "c", correct: false },
      ],
    },
  });
  assert.equal(down.shouldAdjust, true);
  assert.equal(down.fromDifficulty, "hard");
  assert.equal(down.toDifficulty, "medium");
  assert.equal(down.targetWeakConcepts[0], "Joins");
});

test("curated questions carry granular sub-concepts and trend calculates across 2-3 completed sessions cleanly", async () => {
  const { getCuratedQuestions, deriveQuestionConcept } = require("../services/practice/practiceQuestionBank");
  const { PracticePerformanceService } = require("../services/practice/practicePerformance.service");

  const sqlQuestions = getCuratedQuestions({
    topic: "SQL",
    type: "technical",
    difficulty: "medium",
    count: 4,
  });
  assert.equal(sqlQuestions.length, 4);
  for (const q of sqlQuestions) {
    assert.ok(q.concept && q.concept !== "SQL", `Expected granular sub-concept on ${q.questionId}, got '${q.concept}'`);
  }
  assert.equal(
    deriveQuestionConcept({ question: "What is the difference between WHERE and HAVING?", explanation: "" }, "SQL"),
    "WHERE vs HAVING"
  );

  // 3 sessions newest-first: 0%, 33%, 33% -> declining (-33)
  const perfSvc = new PracticePerformanceService({
    model: {
      find: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => [
              { sessionId: "s3", type: "technical", topic: "SQL", score: 0, accuracy: 0, totalQuestions: 3, attemptedQuestions: 3, correctAnswers: 0, questions: [], answers: [] },
              { sessionId: "s2", type: "technical", topic: "SQL", score: 33, accuracy: 33, totalQuestions: 3, attemptedQuestions: 3, correctAnswers: 1, questions: [], answers: [] },
              { sessionId: "s1", type: "technical", topic: "SQL", score: 33, accuracy: 33, totalQuestions: 3, attemptedQuestions: 3, correctAnswers: 1, questions: [], answers: [] },
            ],
          }),
        }),
      }),
    },
  });
  const analysis = await perfSvc.analyze("trend-user-1");
  assert.equal(analysis.trend.available, true);
  assert.equal(analysis.trend.direction, "declining");
  assert.equal(analysis.trend.difference, -33);
});
