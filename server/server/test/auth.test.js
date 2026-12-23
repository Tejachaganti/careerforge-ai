"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const authService = require("../services/auth.service");
const { protect } = require("../middleware/authMiddleware");

test("AuthService: password hashing and verification works with bcrypt", async () => {
  const password = "SuperSecretPassword123";
  const hash = await authService.hashPassword(password);
  assert.notEqual(hash, password);
  assert.equal(await authService.comparePassword(password, hash), true);
  assert.equal(await authService.comparePassword("WrongPassword", hash), false);
});

test("AuthService: user sanitization strips sensitive fields", () => {
  const rawUser = {
    _id: "user-123",
    name: "John Doe",
    email: "john@example.com",
    password: "hashed_password",
    passwordResetToken: "secret_token",
    passwordResetExpires: new Date(),
  };
  const sanitized = authService.sanitizeUser(rawUser);
  assert.deepEqual(sanitized, {
    _id: "user-123",
    name: "John Doe",
    email: "john@example.com",
  });
  assert.equal(sanitized.password, undefined);
  assert.equal(sanitized.passwordResetToken, undefined);
});

test("AuthService: JWT creation and verification with expiration", () => {
  process.env.JWT_SECRET = "test_jwt_secret_key_12345";
  const token = authService.createToken("user-abc-123");
  assert.ok(typeof token === "string");
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(decoded.id, "user-abc-123");
  assert.ok(decoded.exp > decoded.iat);
});

test("AuthService: signup input validation", async () => {
  await assert.rejects(
    () => authService.signup({ name: "", email: "a@b.com", password: "password" }),
    (err) => err.statusCode === 400 && /required/i.test(err.message)
  );
  await assert.rejects(
    () => authService.signup({ name: "Alice", email: "a@b.com", password: "123" }),
    (err) => err.statusCode === 400 && /at least 6/i.test(err.message)
  );
});

test("AuthService: reset token generation produces hash and raw hex token", () => {
  const { token, hashedToken } = authService.generateResetToken();
  assert.ok(token && token.length === 64);
  assert.ok(hashedToken && hashedToken.length === 64);
  assert.notEqual(token, hashedToken);
});

test("AuthMiddleware: rejects missing, malformed, or invalid tokens", async () => {
  process.env.JWT_SECRET = "test_jwt_secret_key_12345";

  // Case 1: Missing Authorization header
  let status1 = null; let body1 = null;
  const req1 = { headers: {} };
  const res1 = { status: (s) => { status1 = s; return { json: (b) => { body1 = b; } }; } };
  await protect(req1, res1, () => assert.fail("Should not call next"));
  assert.equal(status1, 401);
  assert.match(body1.message, /Authentication required/);

  // Case 2: Malformed Authorization header (no Bearer)
  let status2 = null; let body2 = null;
  const req2 = { headers: { authorization: "Basic abcxyz" } };
  const res2 = { status: (s) => { status2 = s; return { json: (b) => { body2 = b; } }; } };
  await protect(req2, res2, () => assert.fail("Should not call next"));
  assert.equal(status2, 401);
  assert.match(body2.message, /Authentication required/);

  // Case 3: Invalid / corrupted token
  let status3 = null; let body3 = null;
  const req3 = { headers: { authorization: "Bearer invalid.jwt.token" } };
  const res3 = { status: (s) => { status3 = s; return { json: (b) => { body3 = b; } }; } };
  await protect(req3, res3, () => assert.fail("Should not call next"));
  assert.equal(status3, 401);
  assert.match(body3.message, /Invalid or expired token/);

  // Case 4: Expired token
  const expiredToken = jwt.sign({ id: "user-1" }, process.env.JWT_SECRET, { expiresIn: "0s" });
  let status4 = null; let body4 = null;
  const req4 = { headers: { authorization: `Bearer ${expiredToken}` } };
  const res4 = { status: (s) => { status4 = s; return { json: (b) => { body4 = b; } }; } };
  await protect(req4, res4, () => assert.fail("Should not call next"));
  assert.equal(status4, 401);
  assert.match(body4.message, /Invalid or expired token/);
});
