"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const http = require("node:http");
const jwt = require("jsonwebtoken");

const app = require("../index");
const User = require("../models/User");
const userRepository = require("../repositories/user.repository");
const emailService = require("../services/email/email.service");
const googleAuthService = require("../services/googleAuth.service");
const authService = require("../services/auth.service");
const authController = require("../controllers/authController");
const authRoutes = require("../routes/authRoutes");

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

function httpRequest(baseUrl, path, { method = "GET", headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(path, baseUrl), { method, headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        resolve({ status: res.statusCode, headers: res.headers, body: data });
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

describe("Phase B: Google Authentication Integration & Auth Regressions", () => {
  const origEnv = { ...process.env };
  const origFindByGoogleId = userRepository.findByGoogleId;
  const origFindByEmail = userRepository.findByEmail;
  const origFindById = userRepository.findById;
  const origFindByResetToken = userRepository.findByResetToken;
  const origCreate = userRepository.create;
  const origSave = userRepository.save;
  const origSendEmail = emailService.sendEmail;
  const origGetClient = googleAuthService.getClient;
  const origVerifyIdToken = googleAuthService.verifyIdToken;
  const servers = [];

  afterEach(async () => {
    for (const key of Object.keys(process.env)) {
      if (!(key in origEnv)) delete process.env[key];
    }
    Object.assign(process.env, origEnv);

    userRepository.findByGoogleId = origFindByGoogleId;
    userRepository.findByEmail = origFindByEmail;
    userRepository.findById = origFindById;
    userRepository.findByResetToken = origFindByResetToken;
    userRepository.create = origCreate;
    userRepository.save = origSave;
    emailService.sendEmail = origSendEmail;
    googleAuthService.getClient = origGetClient;
    googleAuthService.verifyIdToken = origVerifyIdToken;

    while (servers.length) {
      const server = servers.pop();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("registers GET /google/config and POST /google routes and configures sparse unique googleId index", () => {
    const routes = [];
    for (const layer of authRoutes.stack) {
      if (layer.route) {
        const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
        methods.forEach((method) => routes.push({ method, path: layer.route.path }));
      }
    }

    assert.ok(routes.some((r) => r.method === "GET" && r.path === "/google/config"));
    assert.ok(routes.some((r) => r.method === "POST" && r.path === "/google"));

    const googleIdPath = User.schema.path("googleId");
    assert.equal(googleIdPath.options.unique, true);
    assert.equal(googleIdPath.options.sparse, true);

    const googleOnlyDoc = new User({
      name: "Google User",
      email: "google@example.com",
      googleId: "sub-123",
      authProvider: "google",
    });
    assert.equal(googleOnlyDoc.validateSync(), undefined);

    const localMissingPasswordDoc = new User({
      name: "Local User",
      email: "local@example.com",
      authProvider: "local",
    });
    const validationErr = localMissingPasswordDoc.validateSync();
    assert.ok(validationErr?.errors?.password);
  });

  it("verifies valid Google ID token with audience, issuer, and email_verified checks", async () => {
    process.env.GOOGLE_CLIENT_ID = "expected-client-id.apps.googleusercontent.com";
    let receivedVerifyArgs = null;

    googleAuthService.getClient = () => ({
      async verifyIdToken(args) {
        receivedVerifyArgs = args;
        return {
          getPayload: () => ({
            aud: "expected-client-id.apps.googleusercontent.com",
            iss: "https://accounts.google.com",
            sub: "google-sub-valid-1",
            email: "valid@example.com",
            email_verified: true,
            name: "Valid User",
            picture: "https://lh3.googleusercontent.com/photo.jpg",
          }),
        };
      },
    });

    const payload = await googleAuthService.verifyIdToken("valid.id.token");
    assert.deepEqual(receivedVerifyArgs, {
      idToken: "valid.id.token",
      audience: "expected-client-id.apps.googleusercontent.com",
    });
    assert.equal(payload.sub, "google-sub-valid-1");
    assert.equal(payload.email_verified, true);
  });

  it("rejects invalid token, wrong audience, wrong issuer, and unverified email", async () => {
    process.env.GOOGLE_CLIENT_ID = "expected-client-id.apps.googleusercontent.com";

    // Invalid / malformed token from google-auth-library
    googleAuthService.getClient = () => ({
      async verifyIdToken() {
        throw new Error("Wrong number of segments in token");
      },
    });
    await assert.rejects(
      () => googleAuthService.verifyIdToken("bad.token"),
      (err) => err.statusCode === 401 && /Invalid or expired Google credential/i.test(err.message)
    );

    // Wrong audience
    googleAuthService.getClient = () => ({
      async verifyIdToken() {
        return {
          getPayload: () => ({
            aud: "other-app.apps.googleusercontent.com",
            iss: "https://accounts.google.com",
            sub: "sub-1",
            email: "user@example.com",
            email_verified: true,
          }),
        };
      },
    });
    await assert.rejects(
      () => googleAuthService.verifyIdToken("wrong.aud.token"),
      (err) => err.statusCode === 401 && /audience mismatch/i.test(err.message)
    );

    // Invalid issuer
    googleAuthService.getClient = () => ({
      async verifyIdToken() {
        return {
          getPayload: () => ({
            aud: "expected-client-id.apps.googleusercontent.com",
            iss: "https://evil-issuer.example.com",
            sub: "sub-1",
            email: "user@example.com",
            email_verified: true,
          }),
        };
      },
    });
    await assert.rejects(
      () => googleAuthService.verifyIdToken("wrong.iss.token"),
      (err) => err.statusCode === 401 && /issuer/i.test(err.message)
    );

    // Unverified email
    googleAuthService.getClient = () => ({
      async verifyIdToken() {
        return {
          getPayload: () => ({
            aud: "expected-client-id.apps.googleusercontent.com",
            iss: "accounts.google.com",
            sub: "sub-1",
            email: "user@example.com",
            email_verified: false,
          }),
        };
      },
    });
    await assert.rejects(
      () => googleAuthService.verifyIdToken("unverified.email.token"),
      (err) => err.statusCode === 400 && /not verified/i.test(err.message)
    );
  });

  it("registers new Google user and issues JWT with frontend-expected user shape", async () => {
    process.env.JWT_SECRET = "phase-b-jwt-secret";
    let createdDoc = null;

    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async () => null;
    userRepository.create = async (data) => {
      createdDoc = { _id: "usr-google-new", ...data };
      return createdDoc;
    };

    const result = await authService.loginOrCreateGoogleUser({
      sub: "google-sub-new-1",
      email: "  NewGoogle@Example.com ",
      email_verified: true,
      name: "New Google User",
      picture: "https://lh3.googleusercontent.com/new.png",
    });

    assert.equal(createdDoc.email, "newgoogle@example.com");
    assert.equal(createdDoc.googleId, "google-sub-new-1");
    assert.equal(createdDoc.authProvider, "google");
    assert.equal(createdDoc.isEmailVerified, true);
    assert.equal(createdDoc.password, undefined);

    assert.equal(result.message, "Login successful");
    assert.equal(result.user._id, "usr-google-new");
    assert.equal(result.user.name, "New Google User");
    assert.equal(result.user.email, "newgoogle@example.com");
    assert.equal(result.user.authProvider, "google");
    assert.equal(result.user.password, undefined);
    assert.equal(jwt.verify(result.token, process.env.JWT_SECRET).id, "usr-google-new");
  });

  it("logs in existing Google user and backfills missing avatar without creating duplicates", async () => {
    process.env.JWT_SECRET = "phase-b-jwt-secret";
    const existingGoogleUser = {
      _id: "usr-google-existing",
      name: "Existing Google",
      email: "existing@example.com",
      googleId: "google-sub-existing-1",
      authProvider: "google",
      avatar: null,
    };
    let saveCalls = 0;
    let createCalled = false;

    userRepository.findByGoogleId = async (sub) =>
      sub === "google-sub-existing-1" ? existingGoogleUser : null;
    userRepository.save = async (doc) => {
      saveCalls += 1;
      return doc;
    };
    userRepository.create = async () => {
      createCalled = true;
      throw new Error("Should not create duplicate user");
    };

    const result = await authService.loginOrCreateGoogleUser({
      sub: "google-sub-existing-1",
      email: "existing@example.com",
      email_verified: true,
      picture: "https://lh3.googleusercontent.com/avatar.png",
    });

    assert.equal(createCalled, false);
    assert.equal(saveCalls, 1);
    assert.equal(existingGoogleUser.avatar, "https://lh3.googleusercontent.com/avatar.png");
    assert.equal(result.user._id, "usr-google-existing");
    assert.ok(result.token);
  });

  it("safely links verified Google identity to existing local account and blocks conflicting Google identities", async () => {
    process.env.JWT_SECRET = "phase-b-jwt-secret";
    const localUser = {
      _id: "usr-local-1",
      name: "Local Account",
      email: "local@example.com",
      password: "$2b$12$existingHashedPassword",
      authProvider: "local",
      googleId: undefined,
      isEmailVerified: false,
    };
    let saveCalls = 0;

    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async (email) =>
      email === "local@example.com" ? localUser : null;
    userRepository.save = async (doc) => {
      saveCalls += 1;
      return doc;
    };

    const linkedResult = await authService.loginOrCreateGoogleUser({
      sub: "google-sub-linked-1",
      email: "local@example.com",
      email_verified: true,
      picture: "https://lh3.googleusercontent.com/linked.png",
    });

    assert.equal(saveCalls, 1);
    assert.equal(localUser.googleId, "google-sub-linked-1");
    assert.equal(localUser.isEmailVerified, true);
    assert.equal(localUser.password, "$2b$12$existingHashedPassword");
    assert.equal(localUser.authProvider, "local");
    assert.equal(linkedResult.user._id, "usr-local-1");

    // Different Google sub attempting to claim the same already-linked email must fail with 409
    await assert.rejects(
      () =>
        authService.loginOrCreateGoogleUser({
          sub: "google-sub-attacker",
          email: "local@example.com",
          email_verified: true,
        }),
      (err) => err.statusCode === 409 && /different Google account/i.test(err.message)
    );
  });

  it("handles duplicate googleId persistence collision (E11000) safely", async () => {
    process.env.JWT_SECRET = "phase-b-jwt-secret";
    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async () => ({
      _id: "usr-race",
      email: "race@example.com",
      googleId: undefined,
    });
    userRepository.save = async () => {
      const dupErr = new Error("E11000 duplicate key error");
      dupErr.code = 11000;
      throw dupErr;
    };

    await assert.rejects(
      () =>
        authService.loginOrCreateGoogleUser({
          sub: "google-sub-dup",
          email: "race@example.com",
          email_verified: true,
        }),
      (err) => err.statusCode === 409 && /collision/i.test(err.message)
    );
  });

  it("preserves existing signup, password login, Google-only login rejection, and password reset flows", async () => {
    process.env.JWT_SECRET = "phase-b-jwt-secret";
    process.env.CLIENT_URL = "https://careerforge-ai-one.vercel.app";

    const users = new Map();
    let resetEmailHtml = "";

    userRepository.findByEmail = async (email) => users.get(email.toLowerCase().trim()) || null;
    userRepository.create = async (data) => {
      const doc = { _id: `u-${users.size + 1}`, authProvider: "local", ...data };
      users.set(doc.email, doc);
      return doc;
    };
    userRepository.save = async (doc) => {
      users.set(doc.email, doc);
      return doc;
    };
    userRepository.findByResetToken = async (hashedToken) => {
      for (const user of users.values()) {
        if (user.passwordResetToken === hashedToken && user.passwordResetExpires > Date.now()) {
          return user;
        }
      }
      return null;
    };
    emailService.sendEmail = async ({ html }) => {
      resetEmailHtml = html;
      return { id: "email-ok" };
    };

    // 1. Signup
    const signupRes = await authService.signup({
      name: "Bob Builder",
      email: "bob@example.com",
      password: "Password123!",
    });
    assert.equal(signupRes.user.email, "bob@example.com");

    // 2. Password login
    const loginRes = await authService.login({
      email: "bob@example.com",
      password: "Password123!",
    });
    assert.equal(loginRes.message, "Login successful");
    assert.ok(jwt.verify(loginRes.token, process.env.JWT_SECRET).id);

    // 3. Password reset (forgotPassword -> resetPassword -> login with new password)
    await authService.forgotPassword("bob@example.com");
    const tokenMatch = resetEmailHtml.match(/reset-password\/([a-f0-9]+)/);
    assert.ok(tokenMatch && tokenMatch[1]);
    const resetRes = await authService.resetPassword(tokenMatch[1], "NewPass456!");
    assert.equal(resetRes.message, "Password reset successfully");

    const newLoginRes = await authService.login({
      email: "bob@example.com",
      password: "NewPass456!",
    });
    assert.equal(newLoginRes.message, "Login successful");

    // 4. Google-only user attempting password login fails cleanly
    users.set("googleonly@example.com", {
      _id: "u-g-only",
      name: "G Only",
      email: "googleonly@example.com",
      googleId: "g-only-sub",
      authProvider: "google",
    });
    await assert.rejects(
      () => authService.login({ email: "googleonly@example.com", password: "any" }),
      (err) => err.statusCode === 401 && /created using Google/i.test(err.message)
    );
  });

  it("exposes GET /api/auth/google/config and POST /api/auth/google over HTTP safely", async () => {
    process.env.GOOGLE_CLIENT_ID = "http-client-id.apps.googleusercontent.com";
    process.env.JWT_SECRET = "phase-b-jwt-secret";

    googleAuthService.verifyIdToken = async (token) => {
      assert.equal(token, "valid.http.credential");
      return {
        sub: "google-http-sub",
        email: "httpuser@example.com",
        email_verified: true,
        name: "HTTP User",
      };
    };
    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async () => null;
    userRepository.create = async (data) => ({ _id: "usr-http-1", ...data });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const cfg = await httpRequest(baseUrl, "/api/auth/google/config");
    assert.equal(cfg.status, 200);
    assert.deepEqual(JSON.parse(cfg.body), {
      success: true,
      data: {
        configured: true,
        clientId: "http-client-id.apps.googleusercontent.com",
      },
    });

    const missingCred = await httpRequest(baseUrl, "/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(missingCred.status, 400);

    const authSuccess = await httpRequest(baseUrl, "/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: "valid.http.credential" }),
    });
    assert.equal(authSuccess.status, 200);
    const parsed = JSON.parse(authSuccess.body);
    assert.equal(parsed.message, "Login successful");
    assert.ok(parsed.token);
    assert.equal(parsed.user.email, "httpuser@example.com");

    // Unconfigured environment returns 503
    delete process.env.GOOGLE_CLIENT_ID;
    const unconfiguredRes = createMockRes();
    await authController.googleAuth({ body: { credential: "abc" } }, unconfiguredRes);
    assert.equal(unconfiguredRes.statusCode, 503);
  });

  it("rejects expired Google tokens cleanly without raw credential logging and preserves controller login statuses", async () => {
    process.env.GOOGLE_CLIENT_ID = "expected-client-id.apps.googleusercontent.com";
    process.env.JWT_SECRET = "phase-b-jwt-secret";
    const sensitiveCredential = "eyJhbGciOiJSUzI1NiJ9.expiredPayload.signatureValue";

    googleAuthService.getClient = () => ({
      async verifyIdToken() {
        throw new Error(`Token used too late: ${sensitiveCredential}`);
      },
    });

    const capturedLogs = [];
    const origError = console.error;
    const origLog = console.log;
    console.error = (...args) => capturedLogs.push(args.join(" "));
    console.log = (...args) => capturedLogs.push(args.join(" "));

    try {
      const expiredRes = createMockRes();
      await authController.googleAuth({ body: { credential: sensitiveCredential } }, expiredRes);
      assert.equal(expiredRes.statusCode, 401);
      assert.equal(expiredRes.body.message, "Invalid or expired Google credential");
      assert.equal(capturedLogs.join("\n").includes(sensitiveCredential), false);
    } finally {
      console.error = origError;
      console.log = origLog;
    }

    // authController.login status mapping regression for missing credentials & Google-only accounts
    const missingRes = createMockRes();
    await authController.login({ body: {} }, missingRes);
    assert.equal(missingRes.statusCode, 400);

    userRepository.findByEmail = async () => ({
      _id: "g-only-1",
      email: "gonly@example.com",
      googleId: "sub-1",
      authProvider: "google",
    });
    const googleOnlyRes = createMockRes();
    await authController.login(
      { body: { email: "gonly@example.com", password: "password123" } },
      googleOnlyRes
    );
    assert.equal(googleOnlyRes.statusCode, 401);
    assert.match(googleOnlyRes.body.message, /created using Google/i);
  });
});
