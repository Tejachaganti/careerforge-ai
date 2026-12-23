"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { CodingProblemService } = require("../services/coding/codingProblem.service");
const { CodeExecutionService } = require("../services/coding/codeExecution.service");

test("Custom Coding Problem E2E Verification", async (t) => {
  const mockProblemId = new mongoose.Types.ObjectId();
  const mockUserIdA = new mongoose.Types.ObjectId();
  const mockUserIdB = new mongoose.Types.ObjectId();

  let storedProblems = [];
  let storedSubmissions = [];

  const mockProblemModel = {
    create: async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
      };
      storedProblems.push(doc);
      return doc;
    },
    find: (filter) => {
      let filtered = [...storedProblems];
      if (filter.isActive !== undefined) {
        filtered = filtered.filter((p) => p.isActive === filter.isActive);
      }
      if (filter.$or) {
        filtered = filtered.filter((p) => {
          return filter.$or.some((clause) => {
            if (clause.isCustom && clause.isCustom.$ne === true) {
              return p.isCustom !== true;
            }
            if (clause.createdBy) {
              return String(p.createdBy) === String(clause.createdBy);
            }
            return false;
          });
        });
      }
      return {
        select: () => ({
          sort: () => ({
            lean: async () => filtered,
          }),
        }),
      };
    },
    findOne: async (filter) => {
      return storedProblems.find((p) => String(p._id) === String(filter._id)) || null;
    },
  };

  const mockSubmissionModel = {
    create: async (data) => {
      const sub = {
        _id: new mongoose.Types.ObjectId(),
        status: "queued",
        ...data,
        save: async function () {
          return this;
        },
      };
      storedSubmissions.push(sub);
      return sub;
    },
    findOne: async (filter) => {
      return storedSubmissions.find((s) => String(s._id) === String(filter._id)) || null;
    },
  };

  const mockExecutor = {
    execute: async ({ problem, submission }) => {
      return {
        status: "accepted",
        testResults: (problem.testCases || []).map((tc, idx) => ({
          testCaseIndex: idx,
          passed: true,
          input: tc.isHidden ? "[hidden]" : tc.input,
          expectedOutput: tc.isHidden ? "[hidden]" : tc.expectedOutput,
          actualOutput: tc.expectedOutput,
          executionTimeMs: 12,
        })),
        executionTimeMs: 24,
        memoryUsedMb: 15,
      };
    },
  };

  const mockLearningProgress = {
    recordCodingPracticeEvidence: async () => ({ success: true }),
  };

  const problemService = new CodingProblemService({ problemModel: mockProblemModel });
  const executionService = new CodeExecutionService({
    problemModel: mockProblemModel,
    submissionModel: mockSubmissionModel,
    executor: mockExecutor,
    learningProgressService: mockLearningProgress,
  });

  await t.test("1. Create Custom Problem with validation and auto-hidden testcase", async () => {
    const created = await problemService.createCustomProblem({
      userId: mockUserIdA,
      title: "Find Unique Elements",
      description: "Return all unique elements in the input array.",
      topic: "arrays",
      subTopic: "hashing",
      difficulty: "easy",
      interviewLevel: "beginner",
      inputFormat: "Comma-separated integers",
      outputFormat: "Comma-separated unique integers",
      testCases: [
        { input: "1,2,2,3", expectedOutput: "1,2,3", isHidden: false },
        { input: "4,4,4", expectedOutput: "4", isHidden: true },
      ],
    });

    assert.equal(created.title, "Find Unique Elements");
    assert.equal(created.isCustom, true);
    assert.equal(String(created.createdBy), String(mockUserIdA));
    assert.ok(created.starterCode.python);
    assert.ok(created.starterCode.javascript);

    const storedDoc = storedProblems.find((p) => p.title === "Find Unique Elements");
    assert.ok(storedDoc);
    assert.equal(storedDoc.testCases.length, 2);
    assert.equal(storedDoc.testCases[0].isHidden, false);
    assert.equal(storedDoc.testCases[1].isHidden, true);
  });

  await t.test("2. Multi-tenant Isolation: User A sees their custom problem; User B does not", async () => {
    // Standard system problem
    storedProblems.push({
      _id: mockProblemId,
      title: "System Two Sum",
      topic: "arrays",
      difficulty: "easy",
      isCustom: false,
      isActive: true,
    });

    const userAProblems = await problemService.getProblems({ userId: mockUserIdA });
    const userBProblems = await problemService.getProblems({ userId: mockUserIdB });

    assert.ok(userAProblems.some((p) => p.title === "Find Unique Elements"), "User A should see their custom problem");
    assert.ok(userAProblems.some((p) => p.title === "System Two Sum"), "User A should see system problem");

    assert.ok(!userBProblems.some((p) => p.title === "Find Unique Elements"), "User B should NOT see User A's custom problem");
    assert.ok(userBProblems.some((p) => p.title === "System Two Sum"), "User B should see system problem");
  });

  await t.test("3. Existing Execution Engine executes submissions for custom problem", async () => {
    const customProblem = storedProblems.find((p) => p.title === "Find Unique Elements");
    const submission = await mockSubmissionModel.create({
      userId: mockUserIdA,
      problemId: customProblem._id,
      language: "python",
      sourceCode: "def solve(arr): return list(set(arr))",
    });

    const result = await executionService.execute({
      userId: mockUserIdA,
      submissionId: submission._id,
    });

    assert.equal(result.status, "accepted");
    assert.equal(result.score, 100);
    assert.equal(result.testResults.length, 2);
    assert.equal(result.testResults[1].expectedOutput, "[hidden]", "Hidden test case output is safely concealed");
  });
});
