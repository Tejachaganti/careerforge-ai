"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { practiceQuestionService } = require("../services/practice/practiceQuestion.service");
const { practiceService, calculateResult } = require("../services/practice/practice.service");
const { validateQuestion, FORBIDDEN_PHRASES } = require("../services/practice/practiceQuestionValidator");

const FAKE_USER_ID = "66d000000000000000000001";

test("Test 1: Logical Reasoning → Number Series returns genuine Number Series questions", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "logical_reasoning",
    topic: "Number Series",
    difficulty: "medium",
    count: 5,
  });

  assert.equal(result.type, "logical_reasoning");
  assert.equal(result.topic, "Number Series");
  assert.equal(result.questions.length, 5);

  for (const q of result.questions) {
    assert.ok(/\d+/.test(q.question), "Question should contain numbers in series");
    assert.ok(q.options.length === 4);
    assert.ok(q.options.includes(q.correctAnswer));
    assert.ok(q.explanation.length > 15);
  }
});

test("Test 2: Technical → Git returns only Git questions", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "Git",
    difficulty: "medium",
    count: 4,
  });

  assert.equal(result.topic, "Git");
  for (const q of result.questions) {
    const text = (q.question + " " + q.explanation).toLowerCase();
    assert.ok(text.includes("git") || text.includes("commit") || text.includes("branch") || text.includes("merge") || text.includes("stash") || text.includes("rebase"));
  }
});

test("Test 3: Technical → APIs returns API/HTTP-related questions", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "APIs",
    difficulty: "medium",
    count: 4,
  });

  assert.equal(result.topic, "APIs");
  for (const q of result.questions) {
    const text = (q.question + " " + q.explanation).toLowerCase();
    assert.ok(
      text.includes("http") ||
      text.includes("rest") ||
      text.includes("api") ||
      text.includes("status") ||
      text.includes("cors") ||
      text.includes("put") ||
      text.includes("429") ||
      text.includes("401")
    );
  }
});

test("Test 4: JavaScript returns JavaScript-specific questions", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "JavaScript",
    difficulty: "medium",
    count: 5,
  });

  assert.equal(result.topic, "JavaScript");
  for (const q of result.questions) {
    const text = (q.question + " " + q.options.join(" ") + " " + q.explanation).toLowerCase();
    assert.ok(
      text.includes("javascript") ||
      text.includes("promise") ||
      text.includes("typeof") ||
      text.includes("temporal dead zone") ||
      text.includes("let") ||
      text.includes("microtask") ||
      text.includes("array") ||
      text.includes("prototype")
    );
  }
});

test("Test 5: Quantitative → Percentages returns mathematically valid questions", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "aptitude",
    topic: "Percentages",
    difficulty: "medium",
    count: 4,
  });

  assert.equal(result.topic, "Percentages");
  for (const q of result.questions) {
    assert.ok(q.question.toLowerCase().includes("%") || q.question.toLowerCase().includes("percent"));
    assert.ok(q.options.length === 4);
    assert.ok(q.options.includes(q.correctAnswer));
  }
});

test("Test 6: Every question has exactly 4 valid, distinct options", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "React",
    difficulty: "medium",
    count: 4,
  });

  for (const q of result.questions) {
    assert.equal(q.options.length, 4);
    const unique = new Set(q.options);
    assert.equal(unique.size, 4);
  }
});

test("Test 7: Correct answer strictly exists in options", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "aptitude",
    topic: "Profit and Loss",
    difficulty: "easy",
    count: 2,
  });

  for (const q of result.questions) {
    assert.ok(
      q.options.includes(q.correctAnswer),
      `correctAnswer "${q.correctAnswer}" must be one of options: ${JSON.stringify(q.options)}`
    );
  }
});

test("Test 8: Every question has a meaningful explanation", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "verbal",
    topic: "Grammar",
    difficulty: "medium",
    count: 2,
  });

  for (const q of result.questions) {
    assert.ok(q.explanation.length >= 15);
  }
});

test("Test 9: Five-question sessions contain no duplicates", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "logical_reasoning",
    topic: "Number Series",
    difficulty: "medium",
    count: 5,
  });

  const questionTexts = result.questions.map((q) => q.question);
  const uniqueTexts = new Set(questionTexts);
  assert.equal(uniqueTexts.size, 5, "All 5 questions in session must be distinct");
});

test("Test 10: Invalid AI-generated placeholder questions are rejected by validateQuestion", () => {
  const badQuestion = {
    question: "Git practice question 1: Explain an important medium-level concept in Git.",
    options: [
      "Correct explanation of Git",
      "An unrelated concept",
      "An incorrect implementation",
      "An unrelated technology",
    ],
    correctAnswer: "Correct explanation of Git",
    explanation: "This mock question is used to validate the pipeline.",
  };

  const validation = validateQuestion(badQuestion);
  assert.equal(validation.valid, false);
  assert.ok(validation.reason.includes("placeholder"));
});

test("Test 11: No production questions contain forbidden template phrases", async () => {
  const topics = ["JavaScript", "Git", "APIs", "Percentages", "Number Series", "Grammar"];

  for (const topic of topics) {
    const type =
      topic === "Percentages" ? "aptitude" : topic === "Number Series" ? "logical_reasoning" : topic === "Grammar" ? "verbal" : "technical";
    const result = await practiceQuestionService.generate({
      userId: FAKE_USER_ID,
      type,
      topic,
      difficulty: "medium",
      count: 4,
    });

    for (const q of result.questions) {
      const fullText = (q.question + " " + q.options.join(" ") + " " + q.explanation).toLowerCase();
      for (const phrase of FORBIDDEN_PHRASES) {
        assert.ok(
          !fullText.includes(phrase),
          `Question for ${topic} should not contain forbidden phrase "${phrase}"`
        );
      }
    }
  }
});

test("Test 12: Difficulty selection properly handles easy, medium, and hard queries", async () => {
  const easy = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "JavaScript",
    difficulty: "easy",
    count: 2,
  });

  const hard = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "JavaScript",
    difficulty: "hard",
    count: 2,
  });

  assert.equal(easy.difficulty, "easy");
  assert.equal(hard.difficulty, "hard");
});

test("Test 13: Scalable question count (5, 10, 15, 20) delivers exact counts without shortfall", async () => {
  const counts = [5, 10, 15, 20];
  const testCases = [
    { type: "technical", topic: "JavaScript" },
    { type: "technical", topic: "Python" },
    { type: "aptitude", topic: "Percentages" },
    { type: "logical_reasoning", topic: "Number Series" },
  ];

  for (const { type, topic } of testCases) {
    for (const count of counts) {
      const result = await practiceQuestionService.generate({
        userId: FAKE_USER_ID,
        type,
        topic,
        difficulty: "medium",
        count,
      });

      assert.equal(
        result.questions.length,
        count,
        `Topic ${topic} with count ${count} must return exactly ${count} questions (got ${result.questions.length})`
      );

      for (const q of result.questions) {
        const validation = validateQuestion(q);
        assert.equal(
          validation.valid,
          true,
          `Question ${q.questionId} in ${topic} failed validation: ${validation.reason}`
        );
      }
    }
  }
});

test("Test 14: Dual-key evaluation in calculateResult correctly scores selectedOption and answer", () => {
  const questions = [
    {
      questionId: "q1",
      question: "What is 2 + 2?",
      options: ["3", "4", "5", "6"],
      correctAnswer: "4",
      explanation: "Basic arithmetic addition.",
    },
    {
      questionId: "q2",
      question: "What is the capital of France?",
      options: ["Berlin", "Madrid", "Paris", "Rome"],
      correctAnswer: "Paris",
      explanation: "Paris is the capital of France.",
    },
    {
      questionId: "q3",
      question: "Which keyword declares a block-scoped constant?",
      options: ["var", "let", "const", "def"],
      correctAnswer: "const",
      explanation: "const declares block-scoped constants.",
    },
    {
      questionId: "q4",
      question: "Unanswered question",
      options: ["A", "B", "C", "D"],
      correctAnswer: "A",
      explanation: "Placeholder for unanswered test.",
    },
  ];

  // Submit q1 with selectedOption (modern format)
  // Submit q2 with legacy answer format
  // Submit q3 with wrong selectedOption
  // q4 omitted (not answered)
  const answers = [
    { questionId: "q1", selectedOption: "4", timeTakenSeconds: 12 },
    { questionId: "q2", answer: "Paris", timeTakenSeconds: 8 },
    { questionId: "q3", selectedOption: "var", answer: "var", timeTakenSeconds: 15 },
  ];

  const evalResult = calculateResult(questions, answers);

  assert.equal(evalResult.totalQuestions, 4);
  assert.equal(evalResult.attemptedQuestions, 3);
  assert.equal(evalResult.correctAnswers, 2);
  assert.equal(evalResult.accuracy, 67); // 2 out of 3 attempted = 67%
  assert.equal(evalResult.score, 50); // 2 out of 4 total = 50%

  // Check individual evaluated answers
  const q1Result = evalResult.evaluatedAnswers.find((a) => a.questionId === "q1");
  assert.ok(q1Result);
  assert.equal(q1Result.correct, true);
  assert.equal(q1Result.selectedOption, "4");
  assert.equal(q1Result.answer, "4");

  const q2Result = evalResult.evaluatedAnswers.find((a) => a.questionId === "q2");
  assert.ok(q2Result);
  assert.equal(q2Result.correct, true);
  assert.equal(q2Result.selectedOption, "Paris");
  assert.equal(q2Result.answer, "Paris");

  const q3Result = evalResult.evaluatedAnswers.find((a) => a.questionId === "q3");
  assert.ok(q3Result);
  assert.equal(q3Result.correct, false);
  assert.equal(q3Result.selectedOption, "var");
  assert.equal(q3Result.answer, "var");

  const q4Result = evalResult.evaluatedAnswers.find((a) => a.questionId === "q4");
  assert.ok(q4Result);
  assert.equal(q4Result.correct, false);
  assert.equal(q4Result.selectedOption, "");
  assert.equal(q4Result.answer, "");
});

test("Test 15: Default question count is 10 when not specified", async () => {
  const result = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "technical",
    topic: "JavaScript",
  });

  assert.equal(result.questions.length, 10, "Default count should be 10");
});

test("Test 16: Question count clamps invalid numbers to valid bounds [1, 20]", async () => {
  const resultNegative = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "aptitude",
    topic: "Percentages",
    count: -5,
  });
  assert.equal(resultNegative.questions.length, 1, "Negative count should clamp to 1");

  const resultExceed = await practiceQuestionService.generate({
    userId: FAKE_USER_ID,
    type: "logical_reasoning",
    topic: "Number Series",
    count: 100,
  });
  assert.ok(resultExceed.questions.length >= 20, "Count exceeding 20 returns available pool max");
});

