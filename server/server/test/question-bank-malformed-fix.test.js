"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  cleanJsonOutput,
  parseJsonSafely,
  calculateBoundedOutputTokens,
  buildRepairPrompt,
  formatSingleQuestion,
  QuestionBankGeneratorService,
} = require("../services/questionBank/questionBankGenerator.service");

function validSingleQuestionJson(id = "q1", question = "What is reconciliation in React?") {
  return {
    id,
    question,
    type: "descriptive",
    explanation: "Reconciliation is the diffing algorithm React uses to update the DOM efficiently.",
    modelAnswer: "When component state changes, React creates a new virtual DOM tree and compares it with the previous one. Only nodes that changed are mutated in the real DOM.",
    keyPoints: ["Virtual DOM diffing", "Heuristic O(n) algorithm", "Minimal real DOM mutations"],
    difficulty: "Medium",
    topic: "React Developer",
    interviewTip: "Mention the importance of keys in list reconciliation.",
  };
}

function validMcqQuestionJson(id = "q1", question = "Which React hook is used for side effects?") {
  return {
    id,
    question,
    type: "mcq",
    options: ["useState", "useEffect", "useMemo", "useCallback"],
    correctAnswer: 1,
    explanation: "useEffect is designed to execute side effects like data fetching or subscriptions.",
    keyPoints: ["Runs after render", "Supports cleanup functions"],
    difficulty: "Easy",
    topic: "React Developer",
    interviewTip: "Always discuss dependency array best practices.",
  };
}

test("Requirement 4: cleanJsonOutput extracts valid JSON from markdown code blocks", () => {
  const fenced = "```json\n" + JSON.stringify({ role: "React Developer", questions: [validSingleQuestionJson()] }) + "\n```";
  const cleaned = cleanJsonOutput(fenced);
  const parsed = JSON.parse(cleaned);
  assert.equal(parsed.role, "React Developer");
  assert.equal(parsed.questions.length, 1);
});

test("Requirement 4: cleanJsonOutput extracts valid JSON with fences and surrounding conversational text", () => {
  const raw = "Sure! Here is the requested interview question set for your interview:\n\n" +
    "```json\n" +
    JSON.stringify({ role: "React Developer", questions: [validSingleQuestionJson()] }, null, 2) +
    "\n```\n\n" +
    "Best of luck with your preparation!";
  const cleaned = cleanJsonOutput(raw);
  const parsed = parseJsonSafely(cleaned, raw);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, "q1");
});

test("Requirement 4: cleanJsonOutput strips thinking/reasoning tags", () => {
  const raw = "<think>The user wants a React question. I will generate one about reconciliation.</think>\n" +
    JSON.stringify({ role: "React Developer", questions: [validSingleQuestionJson()] });
  const cleaned = cleanJsonOutput(raw);
  const parsed = parseJsonSafely(cleaned, raw);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, "q1");
});

test("Requirement 4: parseJsonSafely handles wrong response shapes (data, interviewQuestions, array, single object)", () => {
  // Direct array
  const directArray = JSON.stringify([validSingleQuestionJson("a1")]);
  const parsedArray = parseJsonSafely(cleanJsonOutput(directArray), directArray);
  assert.equal(parsedArray.length, 1);
  assert.equal(parsedArray[0].id, "a1");

  // data wrapper
  const dataWrapper = JSON.stringify({ data: [validSingleQuestionJson("d1")] });
  const parsedData = parseJsonSafely(cleanJsonOutput(dataWrapper), dataWrapper);
  assert.equal(parsedData.length, 1);
  assert.equal(parsedData[0].id, "d1");

  // interviewQuestions wrapper
  const iqWrapper = JSON.stringify({ interviewQuestions: [validSingleQuestionJson("iq1")] });
  const parsedIq = parseJsonSafely(cleanJsonOutput(iqWrapper), iqWrapper);
  assert.equal(parsedIq.length, 1);
  assert.equal(parsedIq[0].id, "iq1");

  // Single object
  const singleObj = JSON.stringify(validSingleQuestionJson("s1"));
  const parsedSingle = parseJsonSafely(cleanJsonOutput(singleObj), singleObj);
  assert.equal(parsedSingle.length, 1);
  assert.equal(parsedSingle[0].id, "s1");
});

test("Requirement 4: parseJsonSafely recovers complete questions from truncated JSON", () => {
  const q1 = validSingleQuestionJson("q1");
  const truncated = `{"role":"React Developer","questions":[${JSON.stringify(q1)},{"id":"q2","question":"How do hooks work?","type":"descriptive","explanation":"Hooks are`;
  const parsed = parseJsonSafely(cleanJsonOutput(truncated), truncated);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, "q1");
});

test("Requirement 4 & 6: parseJsonSafely throws AI_MALFORMED_RESPONSE with TRUNCATED_JSON category when 0 complete questions exist", () => {
  const truncated = '{"role":"React Developer","questions":[{"id":"q1","question":"What is sta';
  assert.throws(
    () => parseJsonSafely(cleanJsonOutput(truncated), truncated, { finishReason: "length" }),
    (err) => {
      assert.equal(err.code, "AI_MALFORMED_RESPONSE");
      assert.equal(err.status, 502);
      assert.equal(err.failureCategory, "TRUNCATED_JSON");
      return true;
    }
  );
});

test("Requirement 4: formatSingleQuestion normalizes string and letter correctAnswer for MCQs", () => {
  // String index "0"
  const mcqStringIndex = { ...validMcqQuestionJson(), correctAnswer: "0" };
  const formatted1 = formatSingleQuestion(mcqStringIndex, "React Developer", "mcq", 1);
  assert.equal(formatted1.correctAnswer, 0);

  // Letter "B" -> index 1
  const mcqLetter = { ...validMcqQuestionJson(), correctAnswer: "B" };
  const formatted2 = formatSingleQuestion(mcqLetter, "React Developer", "mcq", 2);
  assert.equal(formatted2.correctAnswer, 1);

  // Exact option text match
  const mcqText = { ...validMcqQuestionJson(), correctAnswer: "useMemo" };
  const formatted3 = formatSingleQuestion(mcqText, "React Developer", "mcq", 3);
  assert.equal(formatted3.correctAnswer, 2);

  // Invalid letter "Z"
  const mcqInvalid = { ...validMcqQuestionJson(), correctAnswer: "Z" };
  const formattedInvalid = formatSingleQuestion(mcqInvalid, "React Developer", "mcq", 4);
  assert.equal(formattedInvalid, null);
});

test("Requirement 4: formatSingleQuestion rejects invalid schema questions without fabricating content", () => {
  // Missing question text
  assert.equal(formatSingleQuestion({ type: "descriptive" }, "React Developer", "descriptive", 1), null);

  // MCQ with fewer than 4 options
  assert.equal(
    formatSingleQuestion({ ...validMcqQuestionJson(), options: ["A", "B"] }, "React Developer", "mcq", 2),
    null
  );

  // Descriptive question with neither modelAnswer nor explanation
  assert.equal(
    formatSingleQuestion({ id: "q1", question: "What is React?", type: "descriptive" }, "React Developer", "descriptive", 3),
    null
  );
});

test("Requirement 5: calculateBoundedOutputTokens sets a safe, bounded output budget", () => {
  // 1 question -> bounded to at least 500 tokens
  const budget1 = calculateBoundedOutputTokens(1, "descriptive");
  assert.ok(budget1 >= 500, `budget1 (${budget1}) must be >= 500 tokens`);
  assert.ok(budget1 <= 1000, `budget1 (${budget1}) must be <= 1000 tokens`);

  // 2 questions
  const budget2 = calculateBoundedOutputTokens(2, "descriptive");
  assert.ok(budget2 > budget1);

  // 10 questions -> capped at 2400 tokens
  const budget10 = calculateBoundedOutputTokens(10, "descriptive");
  assert.equal(budget10, 2400);
});

test("Requirement 6: controlled repair attempt recovers when primary pass returns truncated JSON", async () => {
  let calls = 0;
  const q1 = validSingleQuestionJson("q1");
  const q2 = validSingleQuestionJson("q2", "Explain useEffect cleanup.");

  const fakeAI = {
    generate: async (messages, options) => {
      calls++;
      if (calls === 1) {
        // First call: truncated JSON
        return {
          text: `{"role":"React Developer","questions":[{"id":"q1","question":"What is re`,
          finishReason: "length",
          responseShape: "string",
        };
      }
      // Second call: repair attempt succeeds with valid JSON
      return {
        text: JSON.stringify({ role: "React Developer", questions: [q1, q2] }),
        finishReason: "stop",
        responseShape: "string",
      };
    },
  };

  const service = new QuestionBankGeneratorService({
    ai: fakeAI,
    sessionModel: null,
  });

  const result = await service.generateQuestions({
    role: "React Developer",
    category: "Technical Roles",
    experienceLevel: "Intermediate",
    difficulty: "medium",
    questionType: "descriptive",
    count: 2,
    topics: ["React"],
    previousQuestions: [],
  });

  assert.equal(calls, 2, "Expected exactly 1 primary call and 1 repair call");
  assert.equal(result.count, 2);
  assert.equal(result.questions[0].id, "q1");
  assert.equal(result.questions[1].id, "q2");
});

test("Requirement 6: controlled repair failure throws AI_MALFORMED_RESPONSE without repeated loops", async () => {
  let calls = 0;
  const fakeAI = {
    generate: async () => {
      calls++;
      return {
        text: `{"role":"React Developer","questions":[{"id":"q1","questi`,
        finishReason: "length",
        responseShape: "string",
      };
    },
  };

  const service = new QuestionBankGeneratorService({
    ai: fakeAI,
    sessionModel: null,
  });

  await assert.rejects(
    service.generateQuestions({
      role: "React Developer",
      category: "Technical Roles",
      experienceLevel: "Intermediate",
      difficulty: "medium",
      questionType: "descriptive",
      count: 2,
      topics: ["React"],
      previousQuestions: [],
    }),
    (err) => {
      assert.equal(err.code, "AI_MALFORMED_RESPONSE");
      assert.equal(err.status, 502);
      return true;
    }
  );

  assert.equal(calls, 2, "Expected at most 1 primary call and 1 repair call");
});

test("Requirement 6: non-retryable quota/credit errors fail immediately without repair attempts", async () => {
  let calls = 0;
  const quotaErr = Object.assign(new Error("Rate limit exceeded: free-models-per-day"), {
    status: 429,
    code: "AI_DAILY_QUOTA_EXHAUSTED",
    retryable: false,
  });

  const fakeAI = {
    generate: async () => {
      calls++;
      throw quotaErr;
    },
  };

  const service = new QuestionBankGeneratorService({
    ai: fakeAI,
    sessionModel: null,
  });

  await assert.rejects(
    service.generateQuestions({
      role: "React Developer",
      count: 2,
      topics: ["React"],
      previousQuestions: [],
    }),
    (err) => {
      assert.equal(err.code, "AI_DAILY_QUOTA_EXHAUSTED");
      return true;
    }
  );

  assert.equal(calls, 1, "Must never attempt repair or retries on daily quota exhaustion");
});
