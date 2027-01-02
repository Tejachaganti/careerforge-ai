"use strict";

const { OAuth2Client } = require("google-auth-library");
const ApiError = require("../utils/ApiError");

const ALLOWED_GOOGLE_ISSUERS = new Set([
  "https://accounts.google.com",
  "accounts.google.com",
]);

class GoogleAuthService {
  constructor() {
    this.client = null;
    this.configuredClientId = null;
  }

  getConfiguredClientId() {
    const raw = process.env.GOOGLE_CLIENT_ID;
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
  }

  getClient() {
    const clientId = this.getConfiguredClientId();
    if (!clientId) return null;

    if (!this.client || this.configuredClientId !== clientId) {
      this.client = new OAuth2Client(clientId);
      this.configuredClientId = clientId;
    }
    return this.client;
  }

  isConfigured() {
    return Boolean(this.getConfiguredClientId());
  }

  getConfig() {
    const clientId = this.getConfiguredClientId();
    return {
      configured: Boolean(clientId),
      clientId,
    };
  }

  validatePayload(payload, expectedClientId) {
    if (!payload || typeof payload !== "object") {
      throw new ApiError(401, "Invalid Google credential payload");
    }

    const audience = payload.aud;
    const audienceMatches = Array.isArray(audience)
      ? audience.includes(expectedClientId)
      : audience === expectedClientId;
    if (!audienceMatches) {
      throw new ApiError(401, "Google credential audience mismatch");
    }

    if (!payload.iss || !ALLOWED_GOOGLE_ISSUERS.has(payload.iss)) {
      throw new ApiError(401, "Invalid Google credential issuer");
    }

    if (!payload.sub || typeof payload.sub !== "string" || !payload.sub.trim()) {
      throw new ApiError(401, "Google credential subject is missing");
    }

    if (!payload.email || typeof payload.email !== "string" || !payload.email.trim()) {
      throw new ApiError(400, "Google account email is missing");
    }

    if (payload.email_verified !== true) {
      throw new ApiError(400, "Google email is not verified");
    }

    return payload;
  }

  async verifyIdToken(idToken) {
    const expectedClientId = this.getConfiguredClientId();
    if (!expectedClientId) {
      throw new ApiError(503, "Google sign-in is not configured for this environment");
    }

    if (!idToken || typeof idToken !== "string" || !idToken.trim()) {
      throw new ApiError(400, "Google credential token is required");
    }

    const client = this.getClient();
    try {
      const ticket = await client.verifyIdToken({
        idToken: idToken.trim(),
        audience: expectedClientId,
      });

      const payload = ticket?.getPayload?.();
      return this.validatePayload(payload, expectedClientId);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(401, "Invalid or expired Google credential");
    }
  }
}

module.exports = new GoogleAuthService();
module.exports.GoogleAuthService = GoogleAuthService;
module.exports.ALLOWED_GOOGLE_ISSUERS = ALLOWED_GOOGLE_ISSUERS;
