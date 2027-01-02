"use strict";

const { rateLimit } = require("express-rate-limit");

function createRateLimitHandler(message) {
  return (_req, res, _next, options) => {
    const retryAfter = Math.ceil((options.windowMs || 60000) / 1000);
    res.set("Retry-After", String(retryAfter));
    return res.status(options.statusCode || 429).json({
      message: message || "Too many requests. Please try again later.",
      retryAfterSeconds: retryAfter,
    });
  };
}

const isTest = process.env.NODE_ENV === "test";

function createAuthLimiter({
  windowMs = Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS || 15 * 60 * 1000),
  limit = Number(process.env.RATE_LIMIT_AUTH_MAX || (isTest ? 1000 : 15)),
  skip = (req) =>
    process.env.DISABLE_RATE_LIMIT === "true" ||
    req.path === "/health" ||
    (String(req.method || "").toUpperCase() === "GET" && req.path === "/google/config"),
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("Too many authentication attempts. Please try again later."),
    skip,
  });
}

function createAiLimiter({
  windowMs = Number(process.env.RATE_LIMIT_AI_WINDOW_MS || 60 * 1000),
  limit = Number(process.env.RATE_LIMIT_AI_MAX || (isTest ? 1000 : 30)),
  skip = () => process.env.DISABLE_RATE_LIMIT === "true",
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("AI request limit reached. Please pause a moment before trying again."),
    skip,
  });
}

function createUploadLimiter({
  windowMs = Number(process.env.RATE_LIMIT_UPLOAD_WINDOW_MS || 15 * 60 * 1000),
  limit = Number(process.env.RATE_LIMIT_UPLOAD_MAX || (isTest ? 1000 : 20)),
  skip = () => process.env.DISABLE_RATE_LIMIT === "true",
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("Upload limit reached. Please wait before uploading more files."),
    skip,
  });
}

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
  const readLimiter = rateLimit({
    windowMs,
    limit: readLimit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("Too many requests from this IP. Please try again later."),
    skip,
  });

  const writeLimiter = rateLimit({
    windowMs,
    limit: writeLimit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createRateLimitHandler("Too many requests from this IP. Please try again later."),
    skip,
  });

  return (req, res, next) => {
    const method = String(req?.method || "GET").toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      return readLimiter(req, res, next);
    }
    return writeLimiter(req, res, next);
  };
}

const authLimiter = createAuthLimiter();
const aiLimiter = createAiLimiter();
const uploadLimiter = createUploadLimiter();
const generalLimiter = createGeneralLimiter();

module.exports = {
  authLimiter,
  createAuthLimiter,
  aiLimiter,
  createAiLimiter,
  uploadLimiter,
  createUploadLimiter,
  generalLimiter,
  createGeneralLimiter,
  createRateLimitHandler,
};
