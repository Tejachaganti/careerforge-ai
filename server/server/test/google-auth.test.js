"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const googleAuthService = require("../services/googleAuth.service");
const authService = require("../services/auth.service");
const authRoutes = require("../routes/authRoutes");
const authController = require("../controllers/authController");
const User = require("../models/User");

// Mock response object
function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

// -----------------------------------------------------------------------------
// 1. ROUTE CONTRACT & REGISTRATION TESTS
// -----------------------------------------------------------------------------
test("Google Auth Routes: registers GET /google/config and POST /google", () => {
  assert.ok(authRoutes, "authRoutes should be defined");
  const routes = [];
  for (const layer of authRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    }
  }

  assert.ok(
    routes.some((r) => r.method === "GET" && r.path === "/google/config"),
    "Must register GET /google/config"
  );
  assert.ok(
    routes.some((r) => r.method === "POST" && r.path === "/google"),
    "Must register POST /google"
  );
});

// -----------------------------------------------------------------------------
// 2. CONTROLLER & CONFIG ENDPOINT TESTS
// -----------------------------------------------------------------------------
test("Google Auth Controller: config endpoint returns status and clientId without exposing secrets", () => {
  const origEnv = process.env.GOOGLE_CLIENT_ID;
  try {
    delete process.env.GOOGLE_CLIENT_ID;
    const res1 = createMockRes();
    authController.getGoogleConfig({}, res1);
    assert.equal(res1.statusCode, 200);
    assert.deepEqual(res1.body, {
      success: true,
      data: { configured: false, clientId: null },
    });

    process.env.GOOGLE_CLIENT_ID = "mock-client-12345.apps.googleusercontent.com";
    const res2 = createMockRes();
    authController.getGoogleConfig({}, res2);
    assert.equal(res2.statusCode, 200);
    assert.deepEqual(res2.body, {
      success: true,
      data: { configured: true, clientId: "mock-client-12345.apps.googleusercontent.com" },
    });
  } finally {
    process.env.GOOGLE_CLIENT_ID = origEnv;
  }
});

test("Google Auth Controller: rejects unconfigured environment with 503", async () => {
  const origEnv = process.env.GOOGLE_CLIENT_ID;
  try {
    delete process.env.GOOGLE_CLIENT_ID;
    const res = createMockRes();
    await authController.googleAuth({ body: { credential: "fake-jwt-token" } }, res);
    assert.equal(res.statusCode, 503);
    assert.match(res.body.message, /Google sign-in is not configured/i);
  } finally {
    process.env.GOOGLE_CLIENT_ID = origEnv;
  }
});

test("Google Auth Controller: rejects missing or invalid credential payload with 400", async () => {
  const origEnv = process.env.GOOGLE_CLIENT_ID;
  try {
    process.env.GOOGLE_CLIENT_ID = "mock-client-12345.apps.googleusercontent.com";
    const resEmpty = createMockRes();
    await authController.googleAuth({ body: {} }, resEmpty);
    assert.equal(resEmpty.statusCode, 400);
    assert.match(resEmpty.body.message, /token is required/i);
  } finally {
    process.env.GOOGLE_CLIENT_ID = origEnv;
  }
});

// -----------------------------------------------------------------------------
// 3. E2E USER MODEL, SAFE LINKING & CONFLICT HANDLING
// -----------------------------------------------------------------------------
test("AuthService: Google OAuth identity resolution, linking, and conflict rejection", async (t) => {
  if (mongoose.connection.readyState !== 1) {
    if (process.env.MONGO_URI) {
      try {
        await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 1500 });
      } catch {
        t.skip("MONGO_URI is configured but the database is unavailable from this environment");
        return;
      }
    } else {
      t.skip("No MONGO_URI available for database test");
      return;
    }
  }

  const testEmailGoogleOnly = `qa_google_only_${Date.now()}@testdomain.com`;
  const testEmailPasswordFirst = `qa_pwd_first_${Date.now()}@testdomain.com`;
  const testGoogleSubA = `google-sub-a-${Date.now()}`;
  const testGoogleSubB = `google-sub-b-${Date.now()}`;

  try {
    // 1. Rejects unverified email
    await assert.rejects(
      () =>
        authService.loginOrCreateGoogleUser({
          sub: testGoogleSubA,
          email: "unverified@test.com",
          email_verified: false,
          name: "Unverified User",
        }),
      (err) => err.statusCode === 400 && /not verified/i.test(err.message)
    );

    // 2. Successfully creates a brand new user from verified Google payload
    const result1 = await authService.loginOrCreateGoogleUser({
      sub: testGoogleSubA,
      email: testEmailGoogleOnly,
      email_verified: true,
      name: "Google Explorer",
      picture: "https://lh3.googleusercontent.com/a/photo1",
    });

    assert.equal(result1.message, "Login successful");
    assert.ok(result1.token, "Must issue valid JWT token");
    assert.equal(result1.user.email, testEmailGoogleOnly);
    assert.equal(result1.user.name, "Google Explorer");

    const createdUser = await User.findOne({ email: testEmailGoogleOnly });
    assert.ok(createdUser, "User record must exist in DB");
    assert.equal(createdUser.googleId, testGoogleSubA);
    assert.equal(createdUser.authProvider, "google");
    assert.equal(createdUser.isEmailVerified, true);
    assert.equal(createdUser.password, undefined);

    // 3. Google-only user attempting password login: must fail cleanly with 401 without crashing
    await assert.rejects(
      () => authService.login({ email: testEmailGoogleOnly, password: "AnyPassword123!" }),
      (err) => err.statusCode === 401 && /created using Google/i.test(err.message)
    );

    // 4. Repeated login for existing Google user: logs in seamlessly
    const resultRepeat = await authService.loginOrCreateGoogleUser({
      sub: testGoogleSubA,
      email: testEmailGoogleOnly,
      email_verified: true,
      name: "Google Explorer",
      picture: "https://lh3.googleusercontent.com/a/photo1_updated",
    });
    assert.equal(resultRepeat.user.email, testEmailGoogleOnly);
    assert.equal(resultRepeat.user._id.toString(), createdUser._id.toString());

    // 5. Existing password user: safely links Google identity when email matches
    const pwdUser = await User.create({
      name: "Password Native User",
      email: testEmailPasswordFirst,
      password: await authService.hashPassword("SuperSecretPwd123!"),
    });

    const linkResult = await authService.loginOrCreateGoogleUser({
      sub: testGoogleSubB,
      email: testEmailPasswordFirst,
      email_verified: true,
      name: "Password Native User",
      picture: "https://lh3.googleusercontent.com/a/photo2",
    });

    assert.equal(linkResult.message, "Login successful");
    const updatedPwdUser = await User.findById(pwdUser._id);
    assert.equal(updatedPwdUser.googleId, testGoogleSubB, "googleId should now be linked");
    assert.equal(updatedPwdUser.isEmailVerified, true);
    assert.ok(updatedPwdUser.password, "Password must be preserved");

    // Can still log in via password!
    const pwdLogin = await authService.login({
      email: testEmailPasswordFirst,
      password: "SuperSecretPwd123!",
    });
    assert.equal(pwdLogin.user._id.toString(), pwdUser._id.toString());

    // 6. Identity collision rejection: Attempting to link with an existing account already linked to another Google identity
    await assert.rejects(
      () =>
        authService.loginOrCreateGoogleUser({
          sub: "completely-different-sub-9999",
          email: testEmailPasswordFirst, // This account is already linked to testGoogleSubB!
          email_verified: true,
          name: "Attacker",
        }),
      (err) => err.statusCode === 409 && /different Google account/i.test(err.message)
    );
  } finally {
    await User.deleteMany({ email: { $in: [testEmailGoogleOnly, testEmailPasswordFirst] } });
    await mongoose.disconnect();
  }
});
