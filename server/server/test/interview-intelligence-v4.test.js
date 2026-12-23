"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getCuratedInterviewQuestions,
  normalizeRoleKey,
  INTERVIEW_QUESTION_BANK,
} = require("../services/interview/interviewQuestionBank");
const { InterviewService } = require("../services/interview/interview.service");
const {
  InterviewEvaluationService,
  evaluateSingleAnswerDeterministically,
  deterministicEvaluationFallback,
} = require("../services/interview/interviewEvaluation.service");

// Mock In-Memory Model for fast, hermetic testing
function createMockInterviewModel() {
  const store = new Map();
  return {
    store,
    create: async (doc) => {
      const copy = JSON.parse(JSON.stringify(doc));
      store.set(doc.sessionId, copy);
      return copy;
    },
    findOne: async ({ userId, sessionId }) => {
      const item = store.get(sessionId);
      if (!item || String(item.userId) !== String(userId)) return null;
      return {
        ...item,
        save: async function () {
          store.set(sessionId, JSON.parse(JSON.stringify(this)));
        },
      };
    },
    find: (filter = {}) => {
      let items = Array.from(store.values());
      if (filter.userId) {
        items = items.filter((i) => String(i.userId) === String(filter.userId));
      }
      if (filter.status) {
        items = items.filter((i) => i.status === filter.status);
      }
      return {
        sort: () => ({
          limit: (n) => ({
            lean: async () => items.slice(0, n),
          }),
          lean: async () => items,
        }),
        select: () => ({
          lean: async () => items,
        }),
        lean: async () => items,
      };
    },
  };
}

function createMockQuestionAttemptModel() {
  const attempts = [];
  return {
    attempts,
    insertMany: async (docs) => {
      attempts.push(...JSON.parse(JSON.stringify(docs)));
      return docs;
    },
    find: (filter = {}) => {
      const matching = attempts.filter((a) => String(a.userId) === String(filter.userId));
      return {
        distinct: async (field) => [...new Set(matching.map((m) => String(m[field])))],
      };
    },
    updateOne: async (query, update) => {
      const idx = attempts.findIndex(
        (a) =>
          String(a.userId) === String(query.userId) &&
          a.interviewSessionId === query.interviewSessionId &&
          a.questionId === query.questionId
      );
      if (idx >= 0 && update.$set) {
        Object.assign(attempts[idx], update.$set);
      }
    },
  };
}

test("Interview Intelligence — 1. Role Calibration & Personalization", () => {
  // Test normalizeRoleKey
  assert.equal(normalizeRoleKey("Frontend Engineer"), "frontend_developer");
  assert.equal(normalizeRoleKey("React Developer"), "frontend_developer");
  assert.equal(normalizeRoleKey("Backend Engineer"), "backend_developer");
  assert.equal(normalizeRoleKey("Node.js API Architect"), "backend_developer");
  assert.equal(normalizeRoleKey("Data Analyst"), "data_analyst");
  assert.equal(normalizeRoleKey("Business Intelligence Analyst"), "data_analyst");
  assert.equal(normalizeRoleKey("Full Stack Developer"), "full_stack_developer");

  // Two different target roles must receive completely role-specific question sets
  const feQuestions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Frontend Developer",
    count: 3,
  });
  const beQuestions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Backend Developer",
    count: 3,
  });
  const daQuestions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Data Analyst",
    count: 3,
  });

  assert.equal(feQuestions.length, 3);
  assert.equal(beQuestions.length, 3);
  assert.equal(daQuestions.length, 3);

  // Frontend questions check
  const feText = feQuestions.map((q) => q.question.toLowerCase()).join(" ");
  assert.ok(feText.includes("rendering") || feText.includes("dom") || feText.includes("react"));

  // Backend questions check
  const beText = beQuestions.map((q) => q.question.toLowerCase()).join(" ");
  assert.ok(beText.includes("api") || beText.includes("database") || beText.includes("indexing") || beText.includes("http"));

  // Data Analyst questions check
  const daText = daQuestions.map((q) => q.question.toLowerCase()).join(" ");
  assert.ok(daText.includes("sql") || daText.includes("data") || daText.includes("window"));

  // Ensure no question from frontend appears in backend
  const feIds = new Set(feQuestions.map((q) => q.questionId));
  for (const bq of beQuestions) {
    assert.ok(!feIds.has(bq.questionId), `Question ${bq.questionId} must not leak into Backend`);
  }
});

test("Interview Intelligence — 2. Persistent Anti-Repetition & Deliberate Review", async () => {
  const mockModel = createMockInterviewModel();
  const mockQuestionAttemptModel = createMockQuestionAttemptModel();
  const service = new InterviewService({
    model: mockModel,
    questionAttemptModel: mockQuestionAttemptModel,
  });

  const userId = "66d000000000000000000001";

  // Session 1: Get 3 frontend questions
  const session1Questions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Frontend Developer",
    count: 3,
    excludedIds: [],
  });
  const session1 = await service.createSession({
    userId,
    type: "technical",
    targetRole: "Frontend Developer",
    difficulty: "medium",
    questions: session1Questions,
  });

  assert.equal(session1.questions.length, 3);
  assert.equal(mockQuestionAttemptModel.attempts.length, 3);

  // Check that all 3 question IDs are recognized as attempted
  const attemptedIds = await service.getAttemptedQuestionIds(userId);
  assert.equal(attemptedIds.length, 3);

  // Session 2: Request 3 more questions with anti-repetition exclusions
  const session2Questions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Frontend Developer",
    count: 3,
    excludedIds: attemptedIds,
  });

  const s1Ids = new Set(session1Questions.map((q) => q.questionId));
  for (const q2 of session2Questions) {
    assert.ok(!s1Ids.has(q2.questionId), `Session 2 question ${q2.questionId} was repeated from Session 1`);
  }

  // Session 3: Pool exhaustion test — when all questions have been attempted,
  // the engine must recycle oldest questions and tag them with isReview: true
  const allFeIds = INTERVIEW_QUESTION_BANK.frontend_developer.map((q) => q.questionId);
  const exhaustedQuestions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Frontend Developer",
    count: 3,
    excludedIds: allFeIds,
  });

  assert.equal(exhaustedQuestions.length, 3);
  for (const eq of exhaustedQuestions) {
    assert.equal(eq.isReview, true, "Exhausted recycled question must be marked as isReview: true");
  }
});

test("Interview Intelligence — 3. Modality Differentiation (Technical, Behavioral, HR, Mixed)", () => {
  const tech = getCuratedInterviewQuestions({ type: "technical", count: 3 });
  const beh = getCuratedInterviewQuestions({ type: "behavioral", count: 3 });
  const hr = getCuratedInterviewQuestions({ type: "hr", count: 3 });
  const mixed = getCuratedInterviewQuestions({ type: "mixed", count: 4 });

  // Mode verification
  assert.ok(tech.every((q) => q.category === "technical"));
  assert.ok(beh.every((q) => q.category === "behavioral"));
  assert.ok(hr.every((q) => q.category === "hr"));

  // Behavioral questions must test STAR elements
  for (const b of beh) {
    assert.ok(
      b.expectedTopics.some((t) =>
        ["Situation", "Task", "Action", "Result", "Conflict", "Ownership", "Leadership", "Adaptability"].some((kw) =>
          t.toLowerCase().includes(kw.toLowerCase())
        )
      )
    );
  }

  // Mixed full simulation must contain a realistic balance of categories
  assert.equal(mixed.length, 4);
  const categories = mixed.map((q) => q.category);
  assert.ok(categories.includes("hr"), "Mixed must include HR introduction");
  assert.ok(categories.includes("technical"), "Mixed must include technical question");
  assert.ok(categories.includes("behavioral"), "Mixed must include behavioral question");
});

test("Interview Intelligence — 4. Adaptive Difficulty Engine", async () => {
  const mockModel = createMockInterviewModel();
  const mockQuestionAttemptModel = createMockQuestionAttemptModel();
  const service = new InterviewService({
    model: mockModel,
    questionAttemptModel: mockQuestionAttemptModel,
  });
  const userId = "66d000000000000000000002";

  // When no previous sessions exist, fallback difficulty is medium
  const initialDiff = await service.calculateAdaptiveDifficulty(userId, "medium");
  assert.equal(initialDiff, "medium");

  // Create high-performing completed session (score = 88%)
  const highSession = await service.createSession({
    userId,
    type: "technical",
    difficulty: "medium",
    questions: [{ questionId: "q_1", question: "Explain event loop." }],
  });
  await service.completeSession({
    userId,
    sessionId: highSession.sessionId,
    answers: [{ questionId: "q_1", answer: "Microtask queue and call stack." }],
    evaluation: { overallScore: 88, technicalScore: 90 },
  });

  // After strong performance, adaptive difficulty scales up to hard
  const scaledDiff = await service.calculateAdaptiveDifficulty(userId, "medium");
  assert.equal(scaledDiff, "hard");

  // Create struggling completed session (score = 45%)
  const weakSession = await service.createSession({
    userId,
    type: "technical",
    difficulty: "hard",
    questions: [{ questionId: "q_2", question: "Explain distributed transactions." }],
  });
  await service.completeSession({
    userId,
    sessionId: weakSession.sessionId,
    answers: [{ questionId: "q_2", answer: "I do not know." }],
    evaluation: { overallScore: 45, technicalScore: 40 },
  });

  // After weak performance, adaptive difficulty drops down for remediation
  const weakUserId = "66d000000000000000000003";
  const weakUserSession = await service.createSession({
    userId: weakUserId,
    type: "technical",
    difficulty: "medium",
    questions: [{ questionId: "q_3", question: "Explain state." }],
  });
  await service.completeSession({
    userId: weakUserId,
    sessionId: weakUserSession.sessionId,
    answers: [{ questionId: "q_3", answer: "State is data." }],
    evaluation: { overallScore: 50, technicalScore: 48 },
  });

  const remediateDiff = await service.calculateAdaptiveDifficulty(weakUserId, "medium");
  assert.equal(remediateDiff, "easy");
});

test("Interview Intelligence — 5. Server-Owned Real Answer Evaluation", () => {
  // Test 1: Empty answer must yield zero score and constructive feedback
  const emptyReview = evaluateSingleAnswerDeterministically({
    question: {
      questionId: "q_1",
      question: "Explain browser reflow and repaint.",
      category: "technical",
      expectedTopics: ["DOM", "CSSOM", "reflow", "repaint"],
    },
    answer: { answer: "" },
  });
  assert.equal(emptyReview.score, 0);
  assert.ok(emptyReview.whatWasMissing.includes("No answer") || emptyReview.whatWasMissing.includes("Expected discussion"));

  // Test 2: Substantive technical answer covering expected topics gets high score
  const goodReview = evaluateSingleAnswerDeterministically({
    question: {
      questionId: "q_2",
      question: "Explain browser reflow and repaint and their performance impact.",
      category: "technical",
      expectedTopics: ["DOM", "CSSOM", "reflow", "repaint", "compositing"],
    },
    answer: {
      answer: "When HTML and CSS are parsed, the browser constructs the DOM and CSSOM to build the render tree. A reflow recalculates geometry and layout of elements. Afterwards, repaint updates pixels on the screen, and compositing happens on the GPU. Minimizing layout recalculations improves 60fps rendering performance.",
    },
  });
  assert.ok(goodReview.score >= 80, `Expected score >= 80, received ${goodReview.score}`);
  assert.ok(goodReview.whatWasGood.includes("Accurately addressed key areas"));

  // Test 3: Behavioral answer using STAR structure gets high score
  const behReview = evaluateSingleAnswerDeterministically({
    question: {
      questionId: "q_beh",
      question: "Tell me about a production incident you resolved.",
      category: "behavioral",
      expectedTopics: ["Ownership", "Root cause", "Action", "Result"],
    },
    answer: {
      answer: "During a major release, our payment gateway failed under heavy load. I investigated and identified a deadlock in the database connection pool. I designed and deployed a connection pooling fix within 45 minutes, reducing error rates by 99% and recovering transactions successfully.",
    },
  });
  assert.ok(behReview.score >= 75);

  // Test 4: Full session evaluation produces 5 dimensions and questionReviews
  const sessionResult = deterministicEvaluationFallback({
    type: "technical",
    targetRole: "Frontend Developer",
    questions: [
      { questionId: "q_1", question: "Explain virtual DOM.", expectedTopics: ["virtual DOM", "reconciliation"] },
      { questionId: "q_2", question: "Explain closures in JS.", expectedTopics: ["closure", "lexical scope"] },
    ],
    answers: [
      { questionId: "q_1", answer: "The virtual DOM is an in-memory representation of real DOM that uses reconciliation diffing." },
      { questionId: "q_2", answer: "A closure gives an inner function access to its outer lexical scope even after the outer function finishes." },
    ],
  });

  assert.equal(typeof sessionResult.overallScore, "number");
  assert.equal(typeof sessionResult.technicalScore, "number");
  assert.equal(typeof sessionResult.communicationScore, "number");
  assert.equal(typeof sessionResult.problemSolvingScore, "number");
  assert.equal(typeof sessionResult.relevanceScore, "number");
  assert.equal(typeof sessionResult.confidenceScore, "number");
  assert.equal(sessionResult.questionReviews.length, 2);
  assert.ok(sessionResult.strengths.length > 0);
  assert.ok(sessionResult.recommendations.length > 0);
});

test("Interview Intelligence — 6. User Security & Tenant Isolation", async () => {
  const mockModel = createMockInterviewModel();
  const mockQuestionAttemptModel = createMockQuestionAttemptModel();
  const service = new InterviewService({
    model: mockModel,
    questionAttemptModel: mockQuestionAttemptModel,
  });

  const userA = "66d000000000000000000001";
  const userB = "66d000000000000000000002";

  // User A creates a session
  const sessionA = await service.createSession({
    userId: userA,
    type: "technical",
    questions: [{ questionId: "q_1", question: "Question 1" }],
  });

  // User B tries to get User A's session -> must throw not found
  await assert.rejects(
    async () => {
      await service.getResult(userB, sessionA.sessionId);
    },
    { message: /not found/i }
  );

  // User B tries to submit to User A's session -> must throw not found
  await assert.rejects(
    async () => {
      await service.submit({ userId: userB, sessionId: sessionA.sessionId, answers: [] });
    },
    { message: /not found/i }
  );

  // User B tries to complete User A's session -> must throw not found
  await assert.rejects(
    async () => {
      await service.completeSession({ userId: userB, sessionId: sessionA.sessionId });
    },
    { message: /not found/i }
  );
});
