"use strict";

const CodingProblem =
  require("../../models/CodingProblem");

const CodingSubmission =
  require("../../models/CodingSubmission");

const {
  createExecutionProvider,
} = require("./execution/executionProvider.factory");

const {
  codingReviewService,
} = require("./codingReview.service");

const EXECUTION_STATUSES = Object.freeze({
  QUEUED: "queued",
  RUNNING: "running",
  ACCEPTED: "accepted",
  WRONG_ANSWER: "wrong_answer",
  COMPILE_ERROR: "compile_error",
  RUNTIME_ERROR: "runtime_error",
  TIME_LIMIT: "time_limit",
  MEMORY_LIMIT: "memory_limit",
  SYSTEM_ERROR: "system_error",
});

function assertUserId(userId) {
  if (!userId) {
    throw new Error("userId is required.");
  }
}

class CodeExecutionService {
  constructor({
    problemModel = CodingProblem,
    submissionModel = CodingSubmission,
    executor = createExecutionProvider(),
    learningProgressService = null,
  } = {}) {
    this.problemModel = problemModel;
    this.submissionModel = submissionModel;
    this.executor = executor;
    this._learningProgressService = learningProgressService;
  }

  get learningProgressService() {
    if (this._learningProgressService) {
      return this._learningProgressService;
    }
    try {
      const { learningProgressService } = require("../learning/learningProgress.service");
      this._learningProgressService = learningProgressService;
      return this._learningProgressService;
    } catch (_) {
      return null;
    }
  }

  /**
   * Execute a coding submission.
   *
   * Docker/execution provider is the source
   * of truth for code correctness.
   */
  async execute({
    userId,
    submissionId,
  }) {
    assertUserId(userId);

    if (!submissionId) {
      throw new Error(
        "submissionId is required."
      );
    }

    const submission =
      await this.submissionModel.findOne({
        _id: submissionId,
        userId,
      });

    if (!submission) {
      throw new Error(
        "Coding submission was not found."
      );
    }

    const problem =
      await this.problemModel.findOne({
        _id: submission.problemId,
        isActive: true,
      });

    if (!problem) {
      throw new Error(
        "Coding problem was not found."
      );
    }

    if (!this.executor) {
      return this.markExecutionUnavailable(
        submission
      );
    }

    const executionMode = submission.executionMode === "run" ? "run" : "submit";
    const executionProblem = executionMode === "run"
      ? {
          ...(typeof problem.toObject === "function" ? problem.toObject() : problem),
          testCases: (Array.isArray(problem.testCases) ? problem.testCases : []).filter((testCase) => !testCase.isHidden),
        }
      : problem;

    submission.status =
      EXECUTION_STATUSES.RUNNING;

    await submission.save();

    try {
      const executionResult =
        await this.executor.execute({
          problem: executionProblem,
          submission,
        });

      return this.persistExecutionResult({
        submission,
        problem,
        executionResult,
      });
    } catch (error) {
      submission.status =
        EXECUTION_STATUSES.SYSTEM_ERROR;

      submission.completedAt =
        new Date();

      await submission.save();

      throw error;
    }
  }

  /**
   * State used when no execution provider
   * is available.
   */
  async markExecutionUnavailable(
    submission
  ) {
    submission.status =
      EXECUTION_STATUSES.SYSTEM_ERROR;

    submission.completedAt =
      new Date();

    await submission.save();

    return this.serializeExecutionResult(
      submission
    );
  }

  /**
   * Persist the normalized result returned
   * by the execution provider.
   */
  async persistExecutionResult({
    submission,
    problem,
    executionResult = {},
  }) {
    const testResults =
      Array.isArray(
        executionResult.testResults
      )
        ? executionResult.testResults
        : [];

    const totalTests =
      testResults.length;

    const passedTests =
      testResults.filter(
        (test) => test.passed === true
      ).length;

    const failedTests =
      totalTests - passedTests;

    const score =
      totalTests > 0
        ? Math.round(
            (passedTests /
              totalTests) *
              100
          )
        : 0;

    let status =
      executionResult.status;

    if (!status) {
      status =
        totalTests > 0 &&
        passedTests === totalTests
          ? EXECUTION_STATUSES.ACCEPTED
          : EXECUTION_STATUSES.WRONG_ANSWER;
    }

    submission.status =
      status;

    submission.totalTests =
      totalTests;

    submission.passedTests =
      passedTests;

    submission.failedTests =
      failedTests;

    submission.score =
      Number.isFinite(
        executionResult.score
      )
        ? executionResult.score
        : score;

    submission.executionTimeMs =
      Number.isFinite(
        executionResult.executionTimeMs
      )
        ? executionResult.executionTimeMs
        : null;

    submission.memoryUsedMb =
      Number.isFinite(
        executionResult.memoryUsedMb
      )
        ? executionResult.memoryUsedMb
        : null;

    submission.testResults =
      testResults;

    submission.completedAt =
      new Date();

    await submission.save();

    /*
     * AI Code Review
     *
     * Docker remains the source of truth
     * for execution correctness.
     *
     * AI provides educational feedback only.
     */
    try {
      const aiReview =
        await codingReviewService.review({
          problem,
          submission,
          executionResult: {
            ...executionResult,
            testResults,
          },
        });

      submission.aiReview =
        aiReview;

      await submission.save();
    } catch (error) {
      console.error(
        "AI CODE REVIEW ERROR:",
        error.message
      );

      /*
       * AI review failure must never turn
       * a valid execution into a system error.
       */
      submission.aiReview = {
        error:
          "AI code review was unavailable.",
      };

      await submission.save();
    }

    /*
     * Progress & Competency Sync
     *
     * Automatically update candidate's learning progress and skill mastery
     * without duplicating progress engines or fabricating synthetic data.
     */
    try {
      const skillName = problem.topic || problem.subTopic || submission.language;
      const progressSvc = this.learningProgressService;
      if (submission.executionMode !== "run" && skillName && progressSvc && typeof progressSvc.updateSkillProgress === "function") {
        await progressSvc.updateSkillProgress({
          userId: submission.userId,
          skill: skillName,
          practiceScore: submission.score,
          practiceCompleted: 1,
          practiceCompletedIncrement: 1,
        });
      }
    } catch (progressErr) {
      console.warn("Learning progress synchronization notice:", progressErr.message);
    }

    return this.serializeExecutionResult(
      submission
    );
  }

  serializeExecutionResult(
    submission
  ) {
    const rawTests = Array.isArray(submission.testResults)
      ? submission.testResults
      : [];

    const sanitizedTestResults = rawTests.map((test) => ({
      testCaseIndex: test.testCaseIndex,
      passed: Boolean(test.passed),
      input: test.input === "[hidden]" ? "[hidden]" : test.input,
      expectedOutput: test.expectedOutput === "[hidden]" ? "[hidden]" : test.expectedOutput,
      actualOutput: test.actualOutput === "[hidden]" ? "[hidden]" : test.actualOutput,
      executionTimeMs: test.executionTimeMs,
      error: test.error || "",
    }));

    return {
      submissionId:
        String(submission._id),

      problemId:
        String(submission.problemId),

      language:
        submission.language,

      executionMode:
        submission.executionMode || "submit",

      status:
        submission.status,

      totalTests:
        submission.totalTests,

      passedTests:
        submission.passedTests,

      failedTests:
        submission.failedTests,

      score:
        submission.score,

      executionTimeMs:
        submission.executionTimeMs,

      memoryUsedMb:
        submission.memoryUsedMb,

      testResults:
        sanitizedTestResults,

      aiReview:
        submission.aiReview || null,

      completedAt:
        submission.completedAt,
    };
  }
}

module.exports = {
  EXECUTION_STATUSES,

  CodeExecutionService,

  codeExecutionService:
    new CodeExecutionService(),
};
