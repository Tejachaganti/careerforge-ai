"use strict";

const CodingProblem =
  require("../../models/CodingProblem");

const CodingSubmission =
  require("../../models/CodingSubmission");

function assertUserId(userId) {
  if (!userId) {
    throw new Error("userId is required.");
  }
}

function normalizeLanguage(language) {
  const value = String(language || "")
    .trim()
    .toLowerCase();

  if (!value) {
    throw new Error("Programming language is required.");
  }

  return value;
}

function normalizeSourceCode(sourceCode) {
  if (
    typeof sourceCode !== "string" ||
    !sourceCode.trim()
  ) {
    throw new Error("Source code is required.");
  }

  return sourceCode;
}

class CodingSubmissionService {
  constructor({
    problemModel = CodingProblem,
    submissionModel = CodingSubmission,
  } = {}) {
    this.problemModel = problemModel;
    this.submissionModel = submissionModel;
  }

  async createSubmission({
    userId,
    problemId,
    language,
    sourceCode,
    executionMode = "submit",
  }) {
    assertUserId(userId);

    if (!problemId) {
      throw new Error("problemId is required.");
    }

    const normalizedLanguage =
      normalizeLanguage(language);

    const normalizedSourceCode =
      normalizeSourceCode(sourceCode);

    const normalizedExecutionMode = String(executionMode).trim().toLowerCase();
    if (!["run", "submit"].includes(normalizedExecutionMode)) {
      throw new Error("executionMode must be 'run' or 'submit'.");
    }

    const problem =
      await this.problemModel.findOne({
        _id: problemId,
        isActive: true,
      });

    if (!problem) {
      throw new Error(
        "Coding problem was not found."
      );
    }

    const supportedLanguages =
      Array.isArray(problem.supportedLanguages)
        ? problem.supportedLanguages.map(
            (item) =>
              String(item).toLowerCase()
          )
        : [];

    if (
      supportedLanguages.length &&
      !supportedLanguages.includes(
        normalizedLanguage
      )
    ) {
      throw new Error(
        `Language '${normalizedLanguage}' is not supported for this problem.`
      );
    }

    const submission =
      await this.submissionModel.create({
        userId,
        problemId: problem._id,
        language: normalizedLanguage,
        sourceCode: normalizedSourceCode,
        executionMode: normalizedExecutionMode,
        status: "queued",
      });

    return this.serializeSubmission(
      submission
    );
  }

  async getSubmission({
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

    return this.serializeSubmission(
      submission
    );
  }

  async getUserSubmissions({
    userId,
    problemId,
    limit = 20,
  }) {
    assertUserId(userId);

    const normalizedLimit = Math.min(
      Math.max(Number(limit) || 20, 1),
      100
    );

    const filter = {
      userId,
    };

    if (problemId) {
      filter.problemId = problemId;
    }

    const submissions =
      await this.submissionModel
        .find(filter)
        .sort({
          createdAt: -1,
        })
        .limit(normalizedLimit);

    return submissions.map(
      (submission) =>
        this.serializeSubmission(
          submission
        )
    );
  }

  serializeSubmission(
    submission
  ) {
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

      testResults: (submission.testResults || []).map((t) => ({
        testCaseIndex: t.testCaseIndex,
        passed: Boolean(t.passed),
        input: t.input === "[hidden]" ? "[hidden]" : t.input,
        expectedOutput: t.expectedOutput === "[hidden]" ? "[hidden]" : t.expectedOutput,
        actualOutput: t.actualOutput === "[hidden]" ? "[hidden]" : t.actualOutput,
        executionTimeMs: t.executionTimeMs,
        error: t.error || "",
      })),

      aiReview:
        submission.aiReview || null,

      submittedAt:
        submission.submittedAt,

      completedAt:
        submission.completedAt,

      createdAt:
        submission.createdAt,

      updatedAt:
        submission.updatedAt,
    };
  }
}

module.exports = {
  CodingSubmissionService,

  codingSubmissionService:
    new CodingSubmissionService(),
};
