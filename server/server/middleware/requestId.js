"use strict";

const crypto = require("crypto");

/**
 * Lightweight Request ID & Tracing Middleware.
 * Propagates existing X-Request-ID / X-Correlation-ID or generates a UUID v4.
 * Never logs sensitive secrets, JWTs, or user payloads.
 */
function requestIdMiddleware(req, res, next) {
  const existingId =
    req.headers["x-request-id"] ||
    req.headers["x-correlation-id"];

  const requestId =
    typeof existingId === "string" && existingId.trim()
      ? existingId.trim().slice(0, 128)
      : crypto.randomUUID();

  req.id = requestId;
  res.setHeader("X-Request-ID", requestId);

  next();
}

module.exports = {
  requestIdMiddleware,
};
