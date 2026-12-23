"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  isSemanticDuplicate,
  calculateQuestionSimilarity,
  computeQuestionFingerprint,
  extractSignificantTokens,
  extractUserHistorySignatures,
} = require("../services/practice/practiceQuestionUniqueness");

const { PracticeQuestionService } = require("../services/practice/practiceQuestion.service");
const { PracticeService } = require("../services/practice/practice.service");
const { getCuratedQuestions, QUESTION_BANK } = require("../services/practice/practiceQuestionBank");

// Mock Users
const USER_A = "66d000000000000000000001";
const USER_B = "66d000000000000000000002";

test("1. Exact Duplicate Detection: identical questions trigger duplicate flag with similarity 1.0", () => {
  const q1 = {
    questionId: "q_test_1",
    question: "What is the output of typeof (typeof 1) in JavaScript?",
    options: ["\"number\"", "\"string\"", "\"undefined\"", "\"object\""],
    correctAnswer: "\"string\"",
    explanation: "typeof 1 is 'number' and typeof 'number' is 'string'.",
  };

  const q1_clone = {
    questionId: "q_test_clone",
    question: "What is the output of typeof (typeof 1) in JavaScript?",
    options: ["\"number\"", "\"string\"", "\"undefined\"", "\"object\""],
    correctAnswer: "\"string\"",
    explanation: "typeof 1 is 'number' and typeof 'number' is 'string'.",
  };

  const result = isSemanticDuplicate(q1_clone, [q1]);
  assert.equal(result.isDuplicate, true);
  assert.equal(result.similarity, 1.0);
});

test("2. Semantic Duplicate Detection: paraphrased questions testing identical concept are rejected", () => {
  const qOriginal = {
    questionId: "prac_js_2",
    question: "Which mechanism prevents variables declared with 'let' and 'const' from being accessed before their lexical declaration?",
    options: ["Temporal Dead Zone (TDZ)", "Execution Stack Overflow", "Garbage Collection Pause", "Asynchronous Event Loop"],
    correctAnswer: "Temporal Dead Zone (TDZ)",
    explanation: "The Temporal Dead Zone is the period where accessing let/const variables throws a ReferenceError.",
  };

  const qParaphrase = {
    questionId: "prac_ai_new_1",
    question: "In JavaScript, what is the term for the temporal dead zone where let and const variables cannot be accessed prior to declaration?",
    options: ["Temporal Dead Zone (TDZ)", "Hoisting Void", "Lexical Shadow", "Call Stack Lock"],
    correctAnswer: "Temporal Dead Zone (TDZ)",
    explanation: "TDZ prevents accessing uninitialized let or const bindings.",
  };

  const similarity = calculateQuestionSimilarity(qOriginal, qParaphrase);
  assert.ok(similarity >= 0.70, `Expected similarity >= 0.70, got ${similarity}`);

  const check = isSemanticDuplicate(qParaphrase, [qOriginal], { threshold: 0.70 });
  assert.equal(check.isDuplicate, true);
});

test("3. False-Positive Prevention: distinct questions sharing technical keywords are accepted", () => {
  const jsQuestions = [
    {
      question: "What does Array.prototype.map() return in JavaScript?",
      correctAnswer: "A new array containing results of calling the function on each element",
    },
    {
      question: "What does Array.prototype.filter() return in JavaScript?",
      correctAnswer: "A new array containing elements that pass the test",
    },
    {
      question: "What does Array.prototype.reduce() return in JavaScript?",
      correctAnswer: "A single accumulated value",
    },
    {
      question: "What does Array.prototype.forEach() return in JavaScript?",
      correctAnswer: "undefined",
    },
  ];

  for (let i = 0; i < jsQuestions.length; i++) {
    for (let j = i + 1; j < jsQuestions.length; j++) {
      const sim = calculateQuestionSimilarity(jsQuestions[i], jsQuestions[j]);
      const check = isSemanticDuplicate(jsQuestions[j], [jsQuestions[i]]);
      assert.equal(
        check.isDuplicate,
        false,
        `Expected distinct questions to NOT be marked duplicate (${jsQuestions[i].question} vs ${jsQuestions[j].question}, sim=${sim})`
      );
      assert.ok(sim < 0.60, `Expected low similarity for distinct methods, got ${sim}`);
    }
  }
});

test("4. False-Positive Prevention: distinct Git questions sharing 'git' keyword are accepted", () => {
  const git1 = {
    question: "What does git rebase do when applied to a branch?",
    correctAnswer: "Reapplies commits on top of another base tip",
  };
  const git2 = {
    question: "Which git command stages modified files and records a commit with a message?",
    correctAnswer: "git commit -m",
  };

  const sim = calculateQuestionSimilarity(git1, git2);
  const check = isSemanticDuplicate(git2, [git1]);
  assert.equal(check.isDuplicate, false);
  assert.ok(sim < 0.50, `Expected low similarity for rebase vs commit, got ${sim}`);
});

test("5. Multi-Session Freshness: User receives fresh, unseen questions across consecutive sessions", async () => {
  const inMemoryAttempts = [];
  const mockAttemptModel = {
    find: ({ userId }) => ({
      select: () => ({
        lean: async () => inMemoryAttempts.filter((a) => a.userId === userId),
      }),
    }),
  };

  const questionService = new PracticeQuestionService({
    ai: null,
    attemptModel: mockAttemptModel,
  });

  // Session 1: 5 JavaScript questions
  const session1 = await questionService.generate({
    userId: USER_A,
    type: "technical",
    topic: "JavaScript",
    count: 5,
  });

  assert.equal(session1.questions.length, 5);
  const session1Ids = new Set(session1.questions.map((q) => q.questionId));

  // Simulate storing session 1 in attempt history
  inMemoryAttempts.push({
    userId: USER_A,
    type: "technical",
    topic: "JavaScript",
    questions: session1.questions,
    createdAt: new Date(),
  });

  // Session 2: Request another 5 JavaScript questions
  const session2 = await questionService.generate({
    userId: USER_A,
    type: "technical",
    topic: "JavaScript",
    count: 5,
  });

  assert.equal(session2.questions.length, 5);
  const session2Ids = session2.questions.map((q) => q.questionId);

  // Verify complete disjointness between session 1 and session 2
  for (const q2Id of session2Ids) {
    assert.ok(
      !session1Ids.has(q2Id),
      `Session 2 question ${q2Id} was previously seen in Session 1!`
    );
  }

  // Also verify semantic non-overlap
  for (const q2 of session2.questions) {
    const check = isSemanticDuplicate(q2, session1.questions);
    assert.equal(
      check.isDuplicate,
      false,
      `Session 2 question "${q2.question}" is a semantic duplicate of Session 1!`
    );
  }
});

test("6. Strict User History Isolation: User A's attempts do not block User B from receiving questions", async () => {
  const inMemoryAttempts = [
    {
      userId: USER_A,
      type: "technical",
      topic: "React",
      questions: QUESTION_BANK.react.slice(0, 5),
      createdAt: new Date(),
    },
  ];

  const mockAttemptModel = {
    find: ({ userId }) => ({
      select: () => ({
        lean: async () => inMemoryAttempts.filter((a) => a.userId === userId),
      }),
    }),
  };

  const questionService = new PracticeQuestionService({
    ai: null,
    attemptModel: mockAttemptModel,
  });

  // User B requests 5 React questions
  const sessionB = await questionService.generate({
    userId: USER_B,
    type: "technical",
    topic: "React",
    count: 5,
  });

  // User B can receive questions that User A already attempted
  assert.equal(sessionB.questions.length, 5);
  const userBQuestionIds = sessionB.questions.map((q) => q.questionId);
  const userAAttemptedIds = inMemoryAttempts[0].questions.map((q) => q.questionId);

  const overlap = userBQuestionIds.filter((id) => userAAttemptedIds.includes(id));
  assert.ok(
    overlap.length > 0,
    "User B should be able to receive questions independently of User A's history"
  );
});

test("7. AI Candidate Over-Generation & Deduplication Filtering", async () => {
  // Mock AI that returns a mix of valid candidates, exact duplicates, and semantic duplicates
  const mockAI = {
    generate: async () => {
      return JSON.stringify([
        {
          questionId: "ai_q_1",
          question: "What is the primary role of the Virtual DOM in React reconciliation?",
          options: ["Minimizes direct costly real DOM manipulations", "Compiles JSX to binary", "Runs in Web Workers", "Replaces Redux"],
          correctAnswer: "Minimizes direct costly real DOM manipulations",
          explanation: "Virtual DOM computes diffs to minimize expensive mutations on the real browser DOM tree.",
        },
        // Duplicate of ai_q_1 with slight paraphrasing
        {
          questionId: "ai_q_1_dup",
          question: "In React, how does the Virtual DOM help optimize rendering performance?",
          options: ["Minimizes direct costly real DOM manipulations", "Avoids CSS reflows completely", "Bypasses JavaScript V8 engine", "Caches HTTP requests"],
          correctAnswer: "Minimizes direct costly real DOM manipulations",
          explanation: "Virtual DOM diffing batches updates to avoid real DOM thrashing.",
        },
        {
          questionId: "ai_q_2",
          question: "What is the purpose of React.memo()?",
          options: ["Higher order component that memoizes functional component render results", "A hook for state", "A database client", "A routing mechanism"],
          correctAnswer: "Higher order component that memoizes functional component render results",
          explanation: "React.memo skips re-rendering if props have not shallowly changed.",
        },
        {
          questionId: "ai_q_3",
          question: "When does the cleanup function in useEffect run?",
          options: ["Before the component unmounts and before re-running the effect on dependency change", "Immediately after initial render", "Only when browser tab closes", "Never unless manually called"],
          correctAnswer: "Before the component unmounts and before re-running the effect on dependency change",
          explanation: "Cleanup functions execute when unmounting or before executing the effect on subsequent renders.",
        },
      ]);
    },
  };

  const originalAIMode = process.env.PRACTICE_AI_MODE;
  process.env.PRACTICE_AI_MODE = "ai";

  try {
    const questionService = new PracticeQuestionService({
      ai: mockAI,
      attemptModel: {
        find: () => ({ select: () => ({ lean: async () => [] }) }),
      },
    });

    const result = await questionService.generate({
      userId: USER_A,
      type: "technical",
      topic: "React",
      count: 3,
    });

    assert.equal(result.questions.length, 3);

    // Verify ai_q_1_dup was filtered out because it duplicates ai_q_1
    const questions = result.questions.map((q) => q.question);
    const hasBothVirtualDOM =
      questions.filter((q) => q.toLowerCase().includes("virtual dom")).length > 1;
    assert.equal(
      hasBothVirtualDOM,
      false,
      "Duplicate Virtual DOM candidate should have been filtered out by candidate deduplicator"
    );
  } finally {
    process.env.PRACTICE_AI_MODE = originalAIMode;
  }
});

test("8. Pool Exhaustion Resiliency: Handles completed pool gracefully without in-session repeats", () => {
  const allJsIds = QUESTION_BANK.javascript.map((q) => q.questionId);

  // User has already seen ALL 20 JavaScript questions
  const result = getCuratedQuestions({
    topic: "JavaScript",
    type: "technical",
    count: 5,
    excludedIds: allJsIds,
  });

  assert.equal(result.length, 5);

  // Verify that within the 5 returned questions, ZERO duplicates exist
  const fingerprints = new Set();
  for (const q of result) {
    const fp = computeQuestionFingerprint(q);
    assert.ok(!fingerprints.has(fp), `Duplicate question in session: ${q.question}`);
    fingerprints.add(fp);
  }
});

test("9. In-Flight Concurrent Session Deduplication: parallel identical requests share generation", async () => {
  let callCount = 0;
  const mockAI = {
    generate: async () => {
      callCount++;
      await new Promise((resolve) => setTimeout(resolve, 50));
      return JSON.stringify(QUESTION_BANK.javascript.slice(0, 5));
    },
  };

  const originalAIMode = process.env.PRACTICE_AI_MODE;
  process.env.PRACTICE_AI_MODE = "ai";

  try {
    const questionService = new PracticeQuestionService({
      ai: mockAI,
      attemptModel: {
        find: () => ({ select: () => ({ lean: async () => [] }) }),
      },
    });

    // Launch 3 simultaneous generation requests for the same user and parameters
    const [res1, res2, res3] = await Promise.all([
      questionService.generate({ userId: USER_A, type: "technical", topic: "JavaScript", count: 5 }),
      questionService.generate({ userId: USER_A, type: "technical", topic: "JavaScript", count: 5 }),
      questionService.generate({ userId: USER_A, type: "technical", topic: "JavaScript", count: 5 }),
    ]);

    assert.equal(callCount, 1, "Expected AI to be invoked only once for concurrent identical calls");
    assert.equal(res1.questions.length, 5);
    assert.equal(res2.questions.length, 5);
    assert.equal(res3.questions.length, 5);
  } finally {
    process.env.PRACTICE_AI_MODE = originalAIMode;
  }
});

test("10. End-to-End Session Creation, Evaluation, and Result Persistence Flow", async () => {
  const sessionStore = new Map();
  const mockAttemptModel = {
    create: async (doc) => {
      sessionStore.set(doc.sessionId, { ...doc });
      return { ...doc };
    },
    findOne: async ({ sessionId }) => {
      const item = sessionStore.get(sessionId);
      if (!item) return null;
      return {
        ...item,
        save: async function () {
          sessionStore.set(sessionId, this);
        },
      };
    },
  };

  const practiceService = new PracticeService({ model: mockAttemptModel });

  // 1. Create practice session
  const created = await practiceService.createSession({
    userId: USER_A,
    type: "technical",
    topic: "HTML",
    difficulty: "medium",
    questions: [
      {
        questionId: "prac_html_1",
        question: "What is the primary benefit of semantic HTML elements?",
        options: ["Accessibility and SEO", "Faster CSS", "WebGL support", "Automatic caching"],
        correctAnswer: "Accessibility and SEO",
        explanation: "Semantic elements improve accessibility and machine readability.",
      },
      {
        questionId: "prac_html_2",
        question: "What does the defer attribute do on script tags?",
        options: ["Defers execution until DOM parsing completes", "Executes immediately", "Runs in worker", "Blocks parsing"],
        correctAnswer: "Defers execution until DOM parsing completes",
        explanation: "defer waits until HTML parsing finishes.",
      },
    ],
  });

  assert.ok(created.sessionId);
  assert.equal(created.questions.length, 2);
  // Verify correctAnswer is hidden from user before submission
  assert.equal(created.questions[0].correctAnswer, undefined);

  // 2. Submit answers (1 correct, 1 incorrect)
  const submitResult = await practiceService.submit({
    userId: USER_A,
    sessionId: created.sessionId,
    answers: [
      { questionId: "prac_html_1", selectedOption: "Accessibility and SEO" },
      { questionId: "prac_html_2", selectedOption: "Executes immediately" },
    ],
  });

  assert.equal(submitResult.totalQuestions, 2);
  assert.equal(submitResult.correctAnswers, 1);
  assert.equal(submitResult.score, 50);
  assert.equal(submitResult.accuracy, 50);

  // 3. Verify question-by-question review results
  assert.equal(submitResult.results.length, 2);
  assert.equal(submitResult.results[0].isCorrect, true);
  assert.equal(submitResult.results[0].correctAnswer, "Accessibility and SEO");
  assert.equal(submitResult.results[1].isCorrect, false);
  assert.equal(submitResult.results[1].correctAnswer, "Defers execution until DOM parsing completes");
});
