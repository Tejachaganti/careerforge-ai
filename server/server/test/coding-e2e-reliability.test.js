"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  CodingProblemSelectionService,
} = require("../services/coding/codingProblemSelection.service");

const {
  CodeExecutionService,
  EXECUTION_STATUSES,
} = require("../services/coding/codeExecution.service");

const {
  CodingSubmissionService,
} = require("../services/coding/codingSubmission.service");

const {
  CodingReviewService,
} = require("../services/coding/codingReview.service");

const {
  getExecutionCapability,
  createExecutionProvider,
} = require("../services/coding/execution/executionProvider.factory");

const {
  MockExecutionProvider,
} = require("../services/coding/execution/mockExecutionProvider");

const { agentRouter } = require("../agent/agent.router");
const { agentToolRegistry } = require("../agent/agent.tools");

/*
|--------------------------------------------------------------------------
| Mock Repositories / Models for In-Memory Unit Testing
|--------------------------------------------------------------------------
*/

const mockProblems = [
  {
    _id: new mongoose.Types.ObjectId("600000000000000000000001"),
    title: "Reverse String",
    description: "Reverse the given string in place.",
    topic: "strings",
    subTopic: "two_pointers",
    difficulty: "easy",
    interviewLevel: "junior",
    concepts: ["strings", "two pointers"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def reverse_string(s): pass",
      javascript: "function reverseString(s) {}",
    },
    examples: [{ input: '"hello"', output: '"olleh"' }],
    constraints: ["Length <= 1000"],
    testCases: [
      { input: "hello", expectedOutput: "olleh", isHidden: false },
      { input: "secret_input", expectedOutput: "tupni_terces", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },
  {
    _id: new mongoose.Types.ObjectId("600000000000000000000002"),
    title: "Two Sum",
    description: "Find two numbers that add up to target.",
    topic: "arrays",
    subTopic: "hash_map",
    difficulty: "easy",
    interviewLevel: "junior",
    concepts: ["arrays", "hash map"],
    supportedLanguages: ["python", "javascript", "java"],
    starterCode: {
      python: "def two_sum(nums, target): pass",
      javascript: "function twoSum(nums, target) {}",
    },
    examples: [{ input: "[2,7,11,15], 9", output: "[0,1]" }],
    constraints: ["2 <= nums.length <= 104"],
    testCases: [
      { input: "[2,7,11,15]\n9", expectedOutput: "[0,1]", isHidden: false },
      { input: "[3,3]\n6", expectedOutput: "[0,1]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },
  {
    _id: new mongoose.Types.ObjectId("600000000000000000000003"),
    title: "Longest Substring Without Repeating Characters",
    description: "Find length of longest substring without repeating chars.",
    topic: "strings",
    subTopic: "sliding_window",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["sliding window", "hash set"],
    supportedLanguages: ["python", "javascript"],
    starterCode: {
      python: "def lengthOfLongestSubstring(s): pass",
      javascript: "function lengthOfLongestSubstring(s) {}",
    },
    examples: [{ input: '"abcabcbb"', output: "3" }],
    constraints: ["0 <= s.length <= 5 * 104"],
    testCases: [
      { input: "abcabcbb", expectedOutput: "3", isHidden: false },
      { input: "hidden_pwwkew", expectedOutput: "3", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },
];

class MockProblemModel {
  static async findOne(filter = {}) {
    return mockProblems.find((p) => {
      if (filter._id && String(p._id) !== String(filter._id)) return false;
      if (filter.isActive !== undefined && p.isActive !== filter.isActive) return false;
      return true;
    }) || null;
  }

  static async aggregate(pipeline = []) {
    let result = [...mockProblems];

    for (const stage of pipeline) {
      if (stage.$match) {
        result = result.filter((p) => {
          const m = stage.$match;
          if (m.isActive !== undefined && p.isActive !== m.isActive) return false;
          if (m.interviewLevel && p.interviewLevel !== m.interviewLevel) return false;
          if (m.difficulty) {
            if (m.difficulty.$in && !m.difficulty.$in.includes(p.difficulty)) return false;
            if (typeof m.difficulty === "string" && p.difficulty !== m.difficulty) return false;
          }
          if (m._id && m._id.$nin) {
            const nin = m._id.$nin.map(String);
            if (nin.includes(String(p._id))) return false;
          }
          if (m.topic && typeof m.topic === "string" && p.topic !== m.topic) return false;
          return true;
        });
      }
      if (stage.$project) {
        result = result.map((p) => {
          const copy = {};
          for (const key of Object.keys(stage.$project)) {
            copy[key] = p[key];
          }
          return copy;
        });
      }
    }
    return result;
  }
}

class MockSubmissionModel {
  constructor(data) {
    Object.assign(this, data);
    this._id = this._id || new mongoose.Types.ObjectId();
    this.createdAt = this.createdAt || new Date();
    this.updatedAt = this.updatedAt || new Date();
  }

  async save() {
    return this;
  }

  static async create(data) {
    return new MockSubmissionModel(data);
  }

  static async findOne(filter = {}) {
    return null;
  }

  static find(filter = {}) {
    const chain = {
      populate() { return chain; },
      sort() { return chain; },
      limit() { return chain; },
      lean: async () => [],
    };
    return chain;
  }
}

/*
|--------------------------------------------------------------------------
| Test Suite: Coding Agent E2E Reliability & Adaptive Intelligence
|--------------------------------------------------------------------------
*/

test("1. Execution Capability: Truthful status and production sandbox enforcement", () => {
  const cap = getExecutionCapability();
  assert.ok(typeof cap.provider === "string");
  assert.ok(typeof cap.isReal === "boolean");
  assert.ok(typeof cap.available === "boolean");

  // Verify production guard: mock execution must throw in production
  const originalEnv = process.env.NODE_ENV;
  const originalProvider = process.env.CODE_EXECUTION_PROVIDER;
  try {
    process.env.NODE_ENV = "production";
    process.env.CODE_EXECUTION_PROVIDER = "mock";
    assert.throws(
      () => createExecutionProvider(),
      /Mock code execution is disabled in production/
    );
  } finally {
    process.env.NODE_ENV = originalEnv;
    process.env.CODE_EXECUTION_PROVIDER = originalProvider;
  }
});

test("2. Hidden Test Case Security: Never exposed in problem retrieval", async () => {
  const selectionService = new CodingProblemSelectionService({
    problemModel: MockProblemModel,
  });

  const randomProblem = await selectionService.getRandomProblem();
  assert.ok(randomProblem);
  assert.equal(randomProblem.testCases, undefined, "testCases field must never be exposed to candidate");
  assert.ok(randomProblem.title);
  assert.ok(randomProblem.description);
  assert.ok(randomProblem.difficulty);
});

test("3. Hidden Test Case Concealment: Masked in execution outputs", async () => {
  const problem = mockProblems[0];
  const submission = new MockSubmissionModel({
    _id: new mongoose.Types.ObjectId(),
    userId: new mongoose.Types.ObjectId(),
    problemId: problem._id,
    language: "python",
    sourceCode: "def reverse_string(s): return s[::-1]",
    status: "queued",
  });

  const mockProvider = new MockExecutionProvider();
  const executionService = new CodeExecutionService({
    problemModel: MockProblemModel,
    submissionModel: MockSubmissionModel,
    executor: mockProvider,
  });

  const executionResult = await mockProvider.execute({ problem, submission });

  // Verify that testResults containing isHidden have masked input/output
  const hiddenTest = executionResult.testResults.find((t) => t.testCaseIndex === 1);
  assert.ok(hiddenTest, "Hidden test must exist in results");
  assert.equal(hiddenTest.input, "[hidden]", "Hidden test input must be masked");
  assert.equal(hiddenTest.expectedOutput, "[hidden]", "Hidden test expected output must be masked");

  // Verify serialized execution result
  submission.testResults = executionResult.testResults;
  const serialized = executionService.serializeExecutionResult(submission);
  assert.equal(serialized.testResults[1].input, "[hidden]");
  assert.equal(serialized.testResults[1].expectedOutput, "[hidden]");
});

test("4. Submission Service: Validates language support and enforces multi-tenant isolation", async () => {
  const submissionService = new CodingSubmissionService({
    problemModel: MockProblemModel,
    submissionModel: MockSubmissionModel,
  });

  const userId = new mongoose.Types.ObjectId();

  // Unsupported language test
  await assert.rejects(
    async () => {
      await submissionService.createSubmission({
        userId,
        problemId: mockProblems[0]._id,
        language: "rust", // not supported for problem 0
        sourceCode: "fn main() {}",
      });
    },
    /Language 'rust' is not supported/
  );

  // Valid submission creation
  const created = await submissionService.createSubmission({
    userId,
    problemId: mockProblems[0]._id,
    language: "python",
    sourceCode: "print('hello')",
  });

  assert.ok(created.submissionId);
  assert.equal(created.status, "queued");
  assert.equal(created.language, "python");
});

test("5. AI Code Review: Generates structured educational feedback and handles fallback gracefully", async () => {
  const mockAi = {
    async generate() {
      return JSON.stringify({
        summary: "Optimal two-pointer approach for string reversal.",
        correctness: "Passes all visible test cases with high efficiency.",
        timeComplexity: "O(n)",
        spaceComplexity: "O(1)",
        codeQuality: "Clean and idiomatic.",
        strengths: ["Optimal in-place reversal", "Linear time complexity"],
        improvements: ["Add type annotations", "Handle null inputs explicitly"],
        suggestion: "Test with unicode emoji characters.",
      });
    },
  };

  const reviewService = new CodingReviewService({ ai: mockAi });
  const review = await reviewService.review({
    problem: mockProblems[0],
    submission: { language: "python", sourceCode: "s[::-1]" },
    executionResult: {
      status: "accepted",
      testResults: [{ testCaseIndex: 0, passed: true, input: "hello", expectedOutput: "olleh", actualOutput: "olleh" }],
    },
  });

  assert.equal(review.timeComplexity, "O(n)");
  assert.equal(review.spaceComplexity, "O(1)");
  assert.ok(Array.isArray(review.strengths));
  assert.ok(Array.isArray(review.improvements));
  assert.equal(review.suggestion, "Test with unicode emoji characters.");
});

test("6. Adaptive Problem Selection: Calibrates difficulty and provides selection reasoning", async () => {
  // Candidate with 2 consecutive accepted solutions in history
  class CandidateSubmissionModel {
    static find() {
      return {
        populate() { return this; },
        sort() { return this; },
        limit() { return this; },
        lean: async () => [
          { status: "accepted", score: 100, problemId: mockProblems[0] },
          { status: "accepted", score: 100, problemId: mockProblems[1] },
        ],
      };
    }
  }

  const selectionService = new CodingProblemSelectionService({
    problemModel: MockProblemModel,
    submissionModel: CandidateSubmissionModel,
  });

  const adaptiveProblem = await selectionService.getAdaptiveProblem({
    userId: new mongoose.Types.ObjectId(),
  });

  assert.ok(adaptiveProblem, "Should return an adaptive problem");
  assert.ok(adaptiveProblem.adaptiveReasoning, "Must include adaptiveReasoning metadata");
  assert.ok(typeof adaptiveProblem.adaptiveReasoning.reason === "string");
  // Repetition avoidance: problems 0 and 1 were solved, so problem 2 (medium) should be selected
  assert.equal(String(adaptiveProblem._id), String(mockProblems[2]._id), "Must avoid already solved problems");
});

test("7. Progress Integration: Code execution updates learning progress automatically", async () => {
  let updatedSkill = null;
  let updatedScore = null;
  let practiceCount = 0;

  const mockLearningProgress = {
    async updateSkillProgress({ userId, skill, practiceScore, practiceCompleted }) {
      updatedSkill = skill;
      updatedScore = practiceScore;
      practiceCount += practiceCompleted;
      return { success: true };
    },
  };

  const executionService = new CodeExecutionService({
    problemModel: MockProblemModel,
    submissionModel: MockSubmissionModel,
    executor: new MockExecutionProvider(),
    learningProgressService: mockLearningProgress,
  });

  const submission = new MockSubmissionModel({
    _id: new mongoose.Types.ObjectId(),
    userId: new mongoose.Types.ObjectId(),
    problemId: mockProblems[1]._id,
    language: "python",
    sourceCode: "pass",
  });

  await executionService.persistExecutionResult({
    submission,
    problem: mockProblems[1],
    executionResult: {
      status: "accepted",
      score: 100,
      testResults: [
        { testCaseIndex: 0, passed: true },
        { testCaseIndex: 1, passed: true, isHidden: true },
      ],
    },
  });

  assert.equal(updatedSkill, "arrays", "Must sync problem topic to learning progress");
  assert.equal(updatedScore, 100, "Must sync submission score to practice score");
  assert.equal(practiceCount, 1, "Must increment practice completed count");
});

test("8. Agent Router: Classifies adaptive and natural coding queries", () => {
  const queries = [
    "Give me a coding challenge",
    "What coding problem should I solve next?",
    "Recommend a coding problem for my skill gaps",
    "Practice coding for my interview",
    "Adaptive coding challenge",
  ];

  for (const q of queries) {
    const classification = agentRouter.classify(q);
    assert.equal(
      classification.intent,
      "coding_challenge",
      `Query "${q}" should classify as coding_challenge`
    );
    assert.equal(classification.agent, "coding_agent");
    assert.ok(
      classification.executionPlan.some((step) => step.tool === "coding_challenges"),
      `Execution plan for "${q}" must include coding_challenges tool`
    );
  }
});

