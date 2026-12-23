"use strict";

const { githubAnalyzerService } = require("../services/github/githubAnalyzer.service");
const GitHubAnalysis = require("../models/GitHubAnalysis");

async function analyze(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const input = req.body?.githubUrl || req.body?.username || req.body?.url;
    if (!input || typeof input !== "string" || !input.trim()) {
      return res.status(400).json({
        success: false,
        message: "GitHub username or profile URL is required.",
      });
    }

    const trimmed = input.trim();
    // Validate that input does not contain control characters
    if (/[\r\n\t]/.test(trimmed)) {
      return res.status(400).json({
        success: false,
        message: "Invalid GitHub username or URL format.",
      });
    }

    const result = await githubAnalyzerService.analyze({
      userId,
      githubUrl: trimmed,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error.response?.status === 404 || /not found/i.test(error.message)) {
      return res.status(404).json({
        success: false,
        message: "GitHub profile or user not found.",
      });
    }

    if (error.response?.status === 403 || error.response?.status === 429 || /rate limit/i.test(error.message)) {
      return res.status(429).json({
        success: false,
        message: "GitHub API rate limit exceeded. Please try again later.",
      });
    }

    if (error.code === "ECONNABORTED" || /timeout/i.test(error.message)) {
      return res.status(504).json({
        success: false,
        message: "GitHub API connection timed out. Please try again.",
      });
    }

    const isClientError = error instanceof TypeError || /required|invalid/i.test(error.message);
    const status = isClientError ? 400 : 500;
    return res.status(status).json({
      success: false,
      message: error.message || "Failed to analyze GitHub profile.",
    });
  }
}

async function getLatest(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const analysis = await GitHubAnalysis.findOne({ userId }).sort({ analyzedAt: -1 }).lean();
    return res.status(200).json({
      success: true,
      data: analysis || null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve GitHub analysis.",
    });
  }
}

module.exports = {
  analyze,
  getLatest,
};

