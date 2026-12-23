"use strict";

const crypto = require("crypto");

/**
 * Lightweight Request ID & Tracing Middleware
 *
 * Propagates existing X-Request-ID or generates a new RFC 4122 v4 UUID.
 * Attaches ID to req.id, response headers, and structured error responses.
 * Never logs sensitive secrets, JWTs, or user payloads.
 */
function requestIdMiddleware(req, res, next) {
  const existingId =
    req.headers["x-request-id"] ||
    req.headers["x-correlation-id"];

  const requestId =
    typeof existingId === "string" && existingId.trim()
      ? existingId.trim()
      : crypto.randomUUID();

  req.id = requestId;
  res.setHeader("X-Request-ID", requestId);

  next();
}

module.exports = {
  requestIdMiddleware,
};

