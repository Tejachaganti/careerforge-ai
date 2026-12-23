"use strict";

const { OAuth2Client } = require("google-auth-library");
const ApiError = require("../utils/ApiError");

class GoogleAuthService {
  constructor() {
    this.client = null;
  }

  getClient() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || !clientId.trim()) {
      return null;
    }
    if (!this.client || this.client._clientId !== clientId.trim()) {
      this.client = new OAuth2Client(clientId.trim());
      this.client._clientId = clientId.trim();
    }
    return this.client;
  }

  isConfigured() {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_ID.trim());
  }

  getConfig() {
    const configured = this.isConfigured();
    return {
      configured,
      clientId: configured ? process.env.GOOGLE_CLIENT_ID.trim() : null,
    };
  }

  async verifyIdToken(idToken) {
    if (!this.isConfigured()) {
      throw new ApiError(503, "Google sign-in is not configured for this environment");
    }

    if (!idToken || typeof idToken !== "string" || !idToken.trim()) {
      throw new ApiError(400, "Google credential token is required");
    }

    const client = this.getClient();
    try {
      const ticket = await client.verifyIdToken({
        idToken: idToken.trim(),
        audience: process.env.GOOGLE_CLIENT_ID.trim(),
      });

      const payload = ticket.getPayload();
      if (!payload) {
        throw new ApiError(401, "Invalid Google credential payload");
      }

      return payload;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(401, `Invalid or expired Google credential: ${err.message}`);
    }
  }
}

module.exports = new GoogleAuthService();
