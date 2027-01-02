"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const userRepository = require("../repositories/user.repository");
const emailService = require("../services/email/email.service");
const authService = require("../services/auth.service");
const { protect } = require("../middleware/authMiddleware");
const app = require("../index");

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function httpRequest(baseUrl, path, { method = "GET", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(path, baseUrl), { method, headers }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        resolve({ status: res.statusCode, headers: res.headers, body });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

describe("Authentication Middleware & Auth Service Preservation", () => {
  const originalFindById = User.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalClientUrl = process.env.CLIENT_URL;
  const servers = [];

  afterEach(async () => {
    User.findById = originalFindById;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = originalClientUrl;

    while (servers.length) {
      const server = servers.pop();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("never logs raw JWTs, Bearer headers, or decoded claims during protect()", async () => {
    process.env.JWT_SECRET = "test-secret-phase-a";
    const secretToken = jwt.sign({ id: "user-123" }, process.env.JWT_SECRET, { expiresIn: "1h" });

    User.findById = () => ({
      select: async () => ({ _id: "user-123", name: "Test User", email: "test@example.com" }),
    });

    const capturedLogs = [];
    const origLog = console.log;
    const origInfo = console.info;
    const origWarn = console.warn;
    const origError = console.error;
    const capture = (...args) => capturedLogs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
    console.log = capture;
    console.info = capture;
    console.warn = capture;
    console.error = capture;

    try {
      // Valid token
      const reqValid = { headers: { authorization: `Bearer ${secretToken}` } };
      const resValid = createMockRes();
      let nextCalled = false;
      await protect(reqValid, resValid, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
      assert.equal(reqValid.user._id, "user-123");

      // Invalid token
      const reqInvalid = { headers: { authorization: "Bearer invalid.jwt.value" } };
      const resInvalid = createMockRes();
      await protect(reqInvalid, resInvalid, () => {});
      assert.equal(resInvalid.statusCode, 401);
      assert.equal(resInvalid.body.message, "Invalid or expired token");

      // Missing token
      const reqMissing = { headers: {} };
      const resMissing = createMockRes();
      await protect(reqMissing, resMissing, () => {});
      assert.equal(resMissing.statusCode, 401);
      assert.equal(resMissing.body.message, "Authentication required");

      const combinedLogs = capturedLogs.join("\n");
      assert.equal(combinedLogs.includes(secretToken), false);
      assert.equal(combinedLogs.includes("invalid.jwt.value"), false);
      assert.equal(combinedLogs.includes("AUTH HEADER"), false);
      assert.equal(combinedLogs.includes("DECODED"), false);
    } finally {
      console.log = origLog;
      console.info = origInfo;
      console.warn = origWarn;
      console.error = origError;
    }
  });

  it("preserves existing signup, login, and comma-safe forgotPassword behavior", async () => {
    process.env.JWT_SECRET = "test-secret-phase-a";
    process.env.CLIENT_URL = "https://careerforge-ai-one.vercel.app/, http://localhost:5173";

    const origRepoFindByEmail = userRepository.findByEmail;
    const origRepoCreate = userRepository.create;
    const origRepoSave = userRepository.save;
    const origSendEmail = emailService.sendEmail;

    const users = new Map();
    let sentEmail = null;

    userRepository.findByEmail = async (email) => users.get(email.toLowerCase().trim()) || null;
    userRepository.create = async (data) => {
      const record = { _id: "u1", ...data };
      users.set(data.email, record);
      return record;
    };
    userRepository.save = async (user) => {
      users.set(user.email, user);
      return user;
    };
    emailService.sendEmail = async (payload) => {
      sentEmail = payload;
      return { id: "mock-email" };
    };

    try {
      const signupRes = await authService.signup({
        name: "Alice",
        email: "Alice@Example.com",
        password: "password123",
      });
      assert.equal(signupRes.message, "User registered successfully");
      assert.equal(signupRes.user.email, "alice@example.com");

      const loginRes = await authService.login({
        email: "alice@example.com",
        password: "password123",
      });
      assert.equal(loginRes.message, "Login successful");
      assert.ok(loginRes.token);
      assert.equal(jwt.verify(loginRes.token, process.env.JWT_SECRET).id, "u1");

      const forgotRes = await authService.forgotPassword("alice@example.com");
      assert.match(forgotRes.message, /password reset link/i);
      assert.ok(sentEmail);
      assert.match(sentEmail.html, /https:\/\/careerforge-ai-one\.vercel\.app\/reset-password\/[a-f0-9]+/);
    } finally {
      userRepository.findByEmail = origRepoFindByEmail;
      userRepository.create = origRepoCreate;
      userRepository.save = origRepoSave;
      emailService.sendEmail = origSendEmail;
    }
  });

  it("preserves protected /api/ai routes returning 401 when unauthenticated", async () => {
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const aiTest = await httpRequest(baseUrl, "/api/ai/test");
    assert.equal(aiTest.status, 401);
    assert.equal(JSON.parse(aiTest.body).message, "Authentication required");

    const aiHistory = await httpRequest(baseUrl, "/api/ai/history");
    assert.equal(aiHistory.status, 401);
  });
});
