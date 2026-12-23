"use strict";

const { portfolioAnalyzerService } = require("../services/portfolio/portfolioAnalyzer.service");
const PortfolioAnalysis = require("../models/PortfolioAnalysis");

function validatePortfolioUrl(input) {
  if (!input || typeof input !== "string" || !input.trim()) {
    throw new Error("portfolioUrl is required.");
  }

  let parsed;
  try {
    parsed = new URL(input.trim());
  } catch {
    throw new Error("Invalid portfolio URL format. Must be a valid HTTP or HTTPS URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Portfolio URL must use http or https protocol.");
  }

  const hostname = parsed.hostname.toLowerCase();

  // Block localhost, loopback, and local/internal TLDs
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "0.0.0.0" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan") ||
    hostname.endsWith(".corp") ||
    hostname.endsWith(".home")
  ) {
    throw new Error("Portfolio URL cannot point to internal or localhost addresses.");
  }

  // Block private IPv4 ranges & cloud metadata addresses
  const ipv4Match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const b0 = Number(ipv4Match[1]);
    const b1 = Number(ipv4Match[2]);
    if (
      b0 === 127 ||
      b0 === 10 ||
      b0 === 0 ||
      (b0 === 172 && b1 >= 16 && b1 <= 31) ||
      (b0 === 192 && b1 === 168) ||
      (b0 === 169 && b1 === 254)
    ) {
      throw new Error("Portfolio URL cannot point to private or internal IP ranges.");
    }
  }

  if (!hostname.includes(".")) {
    throw new Error("Portfolio URL must contain a valid domain name.");
  }

  return parsed.href;
}

async function analyze(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const rawUrl = req.body?.portfolioUrl || req.body?.url;
    const validatedUrl = validatePortfolioUrl(rawUrl);

    let portfolioData = req.body?.portfolioData;
    if (!portfolioData || typeof portfolioData !== "object") {
      portfolioData = {
        profile: req.body?.profile || {},
        projects: Array.isArray(req.body?.projects) ? req.body.projects : [],
        sections: req.body?.sections || {},
      };
    }

    const careerGoal = req.body?.careerGoal || req.body?.targetRole || null;

    const result = await portfolioAnalyzerService.analyze({
      userId,
      portfolioUrl: validatedUrl,
      portfolioData,
      careerGoal,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const isClientError =
      error instanceof TypeError ||
      /required|invalid|cannot point|domain name|resolves to restricted|lookup failed/i.test(error.message);
    const status = isClientError ? 400 : 500;
    return res.status(status).json({
      success: false,
      message: error.message || "Failed to analyze portfolio.",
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

    const analysis = await PortfolioAnalysis.findOne({ userId }).lean();
    return res.status(200).json({
      success: true,
      data: analysis || null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve portfolio analysis.",
    });
  }
}

module.exports = {
  analyze,
  getLatest,
  validatePortfolioUrl,
};

