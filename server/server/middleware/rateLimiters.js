"use strict";

const { rateLimit } = require("express-rate-limit");

function createRateLimitHandler(message) {
  return (req, res, _next, options) => {
    const retryAfter = Math.ceil(
      (options.windowMs || 60000) / 1000
    );
    res.set("Retry-After", String(retryAfter));
    return res.status(options.statusCode || 429).json({
      message: message || "Too many requests. Please try again later.",
      retryAfterSeconds: retryAfter,
    });
  };
}

const isTest = process.env.NODE_ENV === "test";

// AUTH: Sensitive endpoints (login, register, forgot/reset password)
// Default: 15 requests per 15 minutes; configurable via env
const authLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS || 15 * 60 * 1000),
  limit: Number(process.env.RATE_LIMIT_AUTH_MAX || (isTest ? 1000 : 15)),
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler("Too many authentication attempts. Please try again later."),
  skip: (req) => process.env.DISABLE_RATE_LIMIT === "true" || req.path === "/health",
});

// AI: Expensive provider calls (assistant, generation, RAG)
// Default: 30 requests per minute; configurable via env
const aiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_AI_WINDOW_MS || 60 * 1000),
  limit: Number(process.env.RATE_LIMIT_AI_MAX || (isTest ? 1000 : 30)),
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler("AI request limit reached. Please pause a moment before trying again."),
  skip: (req) => process.env.DISABLE_RATE_LIMIT === "true",
});

// UPLOAD: Heavy multipart / file / audio ingestion
// Default: 20 requests per 15 minutes; configurable via env
const uploadLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_UPLOAD_WINDOW_MS || 15 * 60 * 1000),
  limit: Number(process.env.RATE_LIMIT_UPLOAD_MAX || (isTest ? 1000 : 20)),
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler("Upload limit reached. Please wait before uploading more files."),
  skip: (req) => process.env.DISABLE_RATE_LIMIT === "true",
});

// GENERAL: Baseline authenticated traffic across all /api routes.
// Differentiates safe idempotent read bursts (SPA multi-module navigation)
// from state-changing write traffic while keeping auth/AI/upload limiters strict.
function createGeneralLimiter({
  windowMs = Number(process.env.RATE_LIMIT_GENERAL_WINDOW_MS || 60 * 1000),
  readLimit = Number(
    process.env.RATE_LIMIT_GENERAL_READ_MAX ||
      process.env.RATE_LIMIT_GENERAL_MAX ||
      (isTest ? 5000 : 240)
  ),
  writeLimit = Number(
    process.env.RATE_LIMIT_GENERAL_MAX || (isTest ? 5000 : 120)
  ),
  skip = (req) =>
    process.env.DISABLE_RATE_LIMIT === "true" ||
    req.path === "/health" ||
    req.path === "/api/health" ||
    String(req.method || "").toUpperCase() === "OPTIONS",
} = {}) {
  return rateLimit({
    windowMs,
    limit: (req) => {
      const method = String(req?.method || "GET").toUpperCase();
      return method === "GET" || method === "HEAD" || method === "OPTIONS"
        ? readLimit
        : writeLimit;
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("Too many requests from this IP. Please try again later."),
    skip,
  });
}

// VERIFICATION: Outbound live URL verification (/verify, /verify-url)
// Default: 20 requests per minute in non-test environments
function createVerificationLimiter({
  windowMs = Number(process.env.RATE_LIMIT_VERIFY_WINDOW_MS || 60 * 1000),
  limit = Number(process.env.RATE_LIMIT_VERIFY_MAX || (isTest ? 1000 : 20)),
  skip = (req) => process.env.DISABLE_RATE_LIMIT === "true",
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("Too many verification requests. Please pause before checking more URLs."),
    skip,
  });
}

const verificationLimiter = createVerificationLimiter();

const generalLimiter = createGeneralLimiter();

module.exports = {
  authLimiter,
  aiLimiter,
  uploadLimiter,
  verificationLimiter,
  createVerificationLimiter,
  generalLimiter,
  createGeneralLimiter,
  createRateLimitHandler,
};

