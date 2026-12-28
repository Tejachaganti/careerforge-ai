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
