"use strict";

/**
 * Baseline HTTP security headers without external dependencies.
 * Keeps Cross-Origin-Opener-Policy compatible with future Google Sign-In popups.
 */
function securityHeadersMiddleware(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  next();
}

module.exports = {
  securityHeadersMiddleware,
};
