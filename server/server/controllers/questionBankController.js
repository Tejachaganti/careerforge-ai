"use strict";

const {
  questionBankGeneratorService,
} = require("../services/questionBank/questionBankGenerator.service");

async function generateQuestions(req, res) {
  try {
    const { sessionId, lessonSessionId } = req.body || {};
    const {
      role,
      category,
      topics,
      difficulty,
      experienceLevel,
      count,
      questionType,
      previousQuestions,
    } = req.body || {};

    const result = await questionBankGeneratorService.generateQuestions({
      role,
      category,
      topics,
      difficulty,
      experienceLevel,
      count,
      questionType,
      previousQuestions,
      userId: req.user._id,
      lessonSessionId: lessonSessionId || sessionId || null,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const providerFailure = String(error.code || "").startsWith("AI_");
    const status =
      error.code === "AI_RATE_LIMITED" || error.code === "AI_DAILY_QUOTA_EXHAUSTED"
        ? 429
        : error.code === "QUESTION_BANK_IN_PROGRESS"
        ? 409
        : error.code === "AI_INVALID_REQUEST" ||
          error.code === "AI_CONTEXT_LENGTH_EXCEEDED" ||
          error.code === "AI_PROMPT_TOO_LARGE"
        ? 400
        : error.code === "AI_MALFORMED_RESPONSE" ||
          error.code === "AI_INCOMPLETE_RESPONSE" ||
          error.code === "AI_RELEVANCE_FAILED"
        ? 502
        : providerFailure
        ? 503
        : error.status || 500;

    if (
      error.retryAfterMs &&
      (error.code === "AI_RATE_LIMITED" || error.code === "AI_DAILY_QUOTA_EXHAUSTED")
    ) {
      res.set("Retry-After", String(Math.max(1, Math.ceil(error.retryAfterMs / 1000))));
    }

    return res.status(status).json({
      success: false,
      code: error.code || "QUESTION_BANK_ERROR",
      message: error.message || "Failed to generate dynamic question bank.",
      providerStatus: error.providerStatus || null,
      providerCode: error.providerCode || null,
      retryAfterMs: error.retryAfterMs || null,
    });
  }
}

async function listSavedBanks(req, res) {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        message: "Authentication required to retrieve question banks.",
      });
    }
    const banks = await questionBankGeneratorService.listBanksForUser(userId);
    return res.status(200).json({
      success: true,
      data: banks,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      code: error.code || "QUESTION_BANK_LIST_FAILED",
      message: error.message || "Failed to retrieve saved question banks.",
    });
  }
}

async function getSavedBank(req, res) {
  try {
    const userId = req.user?._id;
    const { sessionId } = req.params;
    if (!userId) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        message: "Authentication required to retrieve question bank.",
      });
    }
    const bank = await questionBankGeneratorService.getBankBySessionId(userId, sessionId);
    if (!bank) {
      return res.status(404).json({
        success: false,
        code: "QUESTION_BANK_NOT_FOUND",
        message: "Question bank not found.",
      });
    }
    return res.status(200).json({
      success: true,
      data: bank,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      code: error.code || "QUESTION_BANK_GET_FAILED",
      message: error.message || "Failed to retrieve question bank.",
    });
  }
}

module.exports = {
  generateQuestions,
  listSavedBanks,
  getSavedBank,
};
