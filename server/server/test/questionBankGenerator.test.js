"use strict";

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  QuestionBankGeneratorService,
  sanitizeOptions,
  buildPrompt,
  validateQuestionRelevance,
  computeSimilarity,
  isDuplicateQuestion,
  formatSingleQuestion,
} = require("../services/questionBank/questionBankGenerator.service");

describe("Dynamic Question Bank Generator Service - Relevance & Duplicate Prevention", () => {
  test("sanitizeOptions validates role, infers category, handles questionType, and sets defaults", () => {
    assert.throws(
      () => sanitizeOptions({ role: "" }),
      (err) => err.status === 400 && err.message.includes("role is required")
    );

    // Inferred category for HR Interview
    const hr = sanitizeOptions({ role: "HR Interview" });
    assert.equal(hr.role, "HR Interview");
    assert.equal(hr.category, "Placement Preparation");
    assert.equal(hr.questionType, "all");
    assert.equal(hr.count, 5);

    // Explicit category and questionType
    const mcqOpt = sanitizeOptions({
      role: "React Developer",
      category: "Technical Roles",
      questionType: "mcq",
      count: 10,
      previousQuestions: ["What are hooks?"],
    });
    assert.equal(mcqOpt.category, "Technical Roles");
    assert.equal(mcqOpt.questionType, "mcq");
    assert.equal(mcqOpt.count, 10);
    assert.equal(mcqOpt.previousQuestions.length, 1);
  });

  test("buildPrompt produces category-aware negative constraints and includes all topics", () => {
    const hrOpts = sanitizeOptions({
      role: "HR Interview",
      category: "Placement Preparation",
      experienceLevel: "Fresher",
      difficulty: "mixed",
      count: 10,
      questionType: "descriptive",
      topics: [
        "Tell Me About Yourself",
        "Conflict Resolution",
        "STAR Behavioral Questions",
        "Career Goals in 5 Years",
      ],
      previousQuestions: ["Tell me about your background."],
    });

    const hrPrompt = buildPrompt(hrOpts);
    // Must include all 4 topics
    assert.ok(hrPrompt.includes("Tell Me About Yourself"));
    assert.ok(hrPrompt.includes("Conflict Resolution"));
    assert.ok(hrPrompt.includes("STAR Behavioral Questions"));
    assert.ok(hrPrompt.includes("Career Goals in 5 Years"));

    // Must include negative constraints forbidding DSA, SQL, coding
    assert.ok(hrPrompt.includes("ABSOLUTELY NO technical, coding, programming, DSA, SQL"));
    assert.ok(hrPrompt.includes("Do NOT include code examples"));

    // Must include questionType instruction
    assert.ok(hrPrompt.includes("ONLY descriptive scenario questions"));

    // Must include previous questions exclusion
    assert.ok(hrPrompt.includes("DO NOT REPEAT: The following questions were already asked"));
    assert.ok(hrPrompt.includes("Tell me about your background"));
  });

  test("validateQuestionRelevance rejects unrelated technical questions in HR Interview", () => {
    const hrContext = { role: "HR Interview", category: "Placement Preparation" };

    // Unrelated technical questions must be rejected
    const dsaQ = {
      question: "How do you detect a cycle in a singly linked list with O(1) auxiliary space?",
      modelAnswer: "Use Floyd's cycle-finding algorithm with fast and slow pointers.",
      explanation: "Pointer manipulation detects loops in O(n) time.",
      type: "descriptive",
    };
    const resDsa = validateQuestionRelevance(dsaQ, hrContext);
    assert.equal(resDsa.valid, false);
    assert.ok(resDsa.reason.includes("Forbidden technical concept"));

    const sqlQ = {
      question: "Write an SQL query using GROUP BY and HAVING to find duplicate email addresses.",
      modelAnswer: "SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;",
      explanation: "GROUP BY aggregates rows.",
      type: "descriptive",
    };
    const resSql = validateQuestionRelevance(sqlQ, hrContext);
    assert.equal(resSql.valid, false);

    const reactQ = {
      question: "Explain the difference between useEffect and useLayoutEffect in React.",
      modelAnswer: "useLayoutEffect runs synchronously after DOM mutations.",
      explanation: "React hooks render lifecycle.",
      type: "descriptive",
    };
    const resReact = validateQuestionRelevance(reactQ, hrContext);
    assert.equal(resReact.valid, false);

    // Legitimate HR question must be accepted
    const validHr = {
      question: "Describe a situation where you had a conflict with a team member. How did you resolve it?",
      modelAnswer: "In my college project, a teammate wasn't contributing. I had a 1-on-1 talk and realigned tasks based on strengths.",
      explanation: "Evaluates conflict resolution and empathy.",
      type: "descriptive",
    };
    const resValid = validateQuestionRelevance(validHr, hrContext);
    assert.equal(resValid.valid, true);
  });

  test("validateQuestionRelevance enforces topic constraints for technical and aptitude tracks", () => {
    // React Developer track rejects non-React questions
    const reactContext = { role: "React Developer", category: "Technical Roles" };
    const nonReact = {
      question: "Explain how Python GIL impacts CPU-bound multithreaded performance.",
      modelAnswer: "The GIL prevents multiple native threads from executing Python bytecodes at once.",
      explanation: "Python threading limitations.",
      type: "descriptive",
    };
    assert.equal(validateQuestionRelevance(nonReact, reactContext).valid, false);

    const validReact = {
      question: "What is the difference between controlled and uncontrolled components in React?",
      modelAnswer: "Controlled components have state managed by React; uncontrolled components use the DOM via refs.",
      explanation: "Forms in React.",
      type: "descriptive",
    };
    assert.equal(validateQuestionRelevance(validReact, reactContext).valid, true);

    // Aptitude track rejects programming code
    const aptContext = { role: "Aptitude", category: "Placement Preparation" };
    const codingInApt = {
      question: "Write a function in JavaScript to calculate the factorial of a number.",
      modelAnswer: "function fact(n) { return n <= 1 ? 1 : n * fact(n-1); }",
      type: "descriptive",
    };
    assert.equal(validateQuestionRelevance(codingInApt, aptContext).valid, false);
  });

  test("isDuplicateQuestion detects exact matches, semantic clusters, and lexical similarity", () => {
    const existing = [
      "Tell me about yourself.",
      "How do you handle conflict with a coworker?",
    ];

    // Semantic cluster: "introduce yourself" is duplicate of "Tell me about yourself"
    assert.ok(isDuplicateQuestion("Can you introduce yourself and walk me through your background?", existing));
    assert.ok(isDuplicateQuestion("Walk me through your resume and journey.", existing));

    // Semantic cluster: "conflict with coworker"
    assert.ok(isDuplicateQuestion("Describe a time you had a disagreement with a difficult teammate.", existing));

    // Distinct question should not be marked as duplicate
    assert.ok(!isDuplicateQuestion("Where do you see yourself in the next 5 years?", existing));
    assert.ok(!isDuplicateQuestion("What is your greatest technical achievement?", existing));
  });

  test("QuestionBankGeneratorService generates questions and retries when invalid items appear", async () => {
    let callCount = 0;
    const mockAi = {
      generate: async () => {
        callCount += 1;
        if (callCount === 1) {
          // Return 1 valid HR question and 1 invalid technical question (DSA)
          return JSON.stringify({
            role: "HR Interview",
            questions: [
              {
                id: "q-1",
                question: "Tell me about yourself and your career goals.",
                type: "descriptive",
                modelAnswer: "I am a motivated fresher eager to learn...",
                explanation: "Self-introduction question.",
                difficulty: "Easy",
                topic: "Tell Me About Yourself",
              },
              {
                id: "q-2",
                question: "Explain the difference between a binary tree and a graph with time complexity.",
                type: "descriptive",
                modelAnswer: "A tree is an acyclic connected graph.",
                explanation: "DSA concept.",
                difficulty: "Medium",
                topic: "Data Structures",
              },
            ],
          });
        }
        // Second call (retry) returns a valid HR question
        return JSON.stringify({
          role: "HR Interview",
          questions: [
            {
              id: "q-retry-1",
              question: "Describe a time you resolved a conflict with a team member.",
              type: "descriptive",
              modelAnswer: "I communicated directly and listened actively...",
              explanation: "Conflict resolution STAR response.",
              difficulty: "Medium",
              topic: "Conflict Resolution",
            },
          ],
        });
      },
    };

    const service = new QuestionBankGeneratorService({ ai: mockAi });
    const result = await service.generateQuestions({
      role: "HR Interview",
      category: "Placement Preparation",
      count: 2,
      topics: ["Tell Me About Yourself", "Conflict Resolution"],
    });

    assert.equal(result.role, "HR Interview");
    assert.equal(result.category, "Placement Preparation");
    assert.equal(result.questions.length, 2);
    // Both returned questions must be HR questions (the binary tree question was rejected and retried)
    assert.ok(!result.questions.some((q) => q.question.includes("binary tree")));
    assert.equal(callCount, 2);
  });
});

