"use strict";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

const googleAuthService = require("../services/googleAuth.service");
const authService = require("../services/auth.service");
const authController = require("../controllers/authController");
const userRepository = require("../repositories/user.repository");

function mockRes() {
  const res = { statusCode: 200, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
}

describe("Stage 2.9 — Google OAuth Config, Linking & Security (Mocked)", () => {
  const origEnv = { ...process.env };
  const origFindByGoogleId = userRepository.findByGoogleId;
  const origFindByEmail = userRepository.findByEmail;
  const origCreate = userRepository.create;
  const origSave = userRepository.save;
  const origVerify = googleAuthService.verifyIdToken;

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in origEnv)) delete process.env[k];
    }
    Object.assign(process.env, origEnv);
    userRepository.findByGoogleId = origFindByGoogleId;
    userRepository.findByEmail = origFindByEmail;
    userRepository.create = origCreate;
    userRepository.save = origSave;
    googleAuthService.verifyIdToken = origVerify;
  });

  it("handles blank GOOGLE_CLIENT_ID safely in config and auth endpoints", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    assert.equal(googleAuthService.isConfigured(), false);

    const cfgRes = mockRes();
    authController.getGoogleConfig({}, cfgRes);
    assert.equal(cfgRes.statusCode, 200);
    assert.deepEqual(cfgRes.body, { success: true, data: { configured: false, clientId: null } });

    const authRes = mockRes();
    await authController.googleAuth({ body: { credential: "fake.id.token" } }, authRes);
    assert.equal(authRes.statusCode, 503);
    assert.match(authRes.body.message, /not configured/i);
  });

  it("rejects missing, invalid, or unverified Google identity payloads", async () => {
    await assert.rejects(
      () => authService.loginOrCreateGoogleUser(null),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => authService.loginOrCreateGoogleUser({ sub: "g-1" }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => authService.loginOrCreateGoogleUser({ sub: "g-1", email: "user@example.invalid", email_verified: false }),
      (err) => err.statusCode === 400 && /not verified/i.test(err.message)
    );
  });

  it("creates new Google user, issues valid JWT, and sanitizes user object", async () => {
    process.env.JWT_SECRET = "stage29_test_jwt_secret_1234567890";
    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async () => null;
    let createdPayload = null;
    userRepository.create = async (data) => {
      createdPayload = data;
      return { _id: "65f000000000000000000001", ...data };
    };

    const result = await authService.loginOrCreateGoogleUser({
      sub: "google-sub-101",
      email: "  NewUser@Example.Invalid ",
      email_verified: true,
      name: "New User",
      picture: "https://lh3.googleusercontent.com/avatar.png",
    });

    assert.equal(createdPayload.email, "newuser@example.invalid");
    assert.equal(createdPayload.authProvider, "google");
    assert.equal(createdPayload.isEmailVerified, true);
    assert.equal(result.message, "Login successful");
    assert.equal(result.user.password, undefined);
    const decoded = jwt.verify(result.token, process.env.JWT_SECRET);
    assert.equal(decoded.id, "65f000000000000000000001");
  });

  it("links verified Google identity to existing local account without overwriting password or authProvider", async () => {
    process.env.JWT_SECRET = "stage29_test_jwt_secret_1234567890";
    const existingLocalUser = {
      _id: "65f000000000000000000002",
      name: "Local User",
      email: "local@example.invalid",
      password: "$2b$10$hashedPasswordPreserved",
      authProvider: "local",
      googleId: undefined,
      isEmailVerified: false,
    };
    let saved = false;
    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async () => existingLocalUser;
    userRepository.save = async (u) => {
      saved = true;
      return u;
    };

    const result = await authService.loginOrCreateGoogleUser({
      sub: "google-sub-202",
      email: "local@example.invalid",
      email_verified: true,
    });

    assert.equal(saved, true);
    assert.equal(existingLocalUser.googleId, "google-sub-202");
    assert.equal(existingLocalUser.isEmailVerified, true);
    assert.equal(existingLocalUser.password, "$2b$10$hashedPasswordPreserved");
    assert.equal(existingLocalUser.authProvider, "local");
    assert.equal(result.user.password, undefined);
  });

  it("rejects conflicting Google identity when email is already linked to another Google sub", async () => {
    userRepository.findByGoogleId = async () => null;
    userRepository.findByEmail = async () => ({
      _id: "65f000000000000000000003",
      email: "linked@example.invalid",
      googleId: "google-sub-existing",
    });

    await assert.rejects(
      () =>
        authService.loginOrCreateGoogleUser({
          sub: "google-sub-attacker",
          email: "linked@example.invalid",
          email_verified: true,
        }),
      (err) => err.statusCode === 409 && /different Google account/i.test(err.message)
    );
  });

  it("controller verifies credential via GoogleAuthService and propagates provider rejection cleanly", async () => {
    process.env.GOOGLE_CLIENT_ID = "12345-mock.apps.googleusercontent.com";
    googleAuthService.verifyIdToken = async () => {
      const err = new Error("Invalid or expired Google credential: Wrong number of segments in token");
      err.statusCode = 401;
      throw err;
    };

    const res = mockRes();
    await authController.googleAuth({ body: { credential: "bad-token" } }, res);
    assert.equal(res.statusCode, 401);
    assert.match(res.body.message, /Invalid or expired Google credential/i);
  });
});
