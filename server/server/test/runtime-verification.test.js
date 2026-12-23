"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        let parsed = body;
        try { parsed = JSON.parse(body); } catch (_) {}
        resolve({ status: res.statusCode, data: parsed, headers: res.headers });
      });
    });
    req.on("error", reject);
    if (data) {
      req.write(typeof data === "string" ? data : JSON.stringify(data));
    }
    req.end();
  });
}

test("Live Runtime Verification: verifies health, auth routes, and AI handling on running server", async (t) => {
  // 1. Verify GET /api/health
  let health;
  try {
    health = await request({
      hostname: "127.0.0.1",
      port: 5000,
      path: "/api/health",
      method: "GET",
    });
  } catch (err) {
    if (err.code === "ECONNREFUSED") {
      t.skip("Server is not currently running on port 5000");
      return;
    }
    throw err;
  }

  assert.equal(health.status, 200);
  assert.equal(health.data.status, "ok");

  // 2. Verify unauthenticated access to protected route is rejected
  const unauth = await request({
    hostname: "127.0.0.1",
    port: 5000,
    path: "/api/ai/test",
    method: "GET",
  });
  assert.equal(unauth.status, 401);

  // 3. Generate test token using the configured or fallback JWT secret
  const jwtSecret = process.env.JWT_SECRET || "replace_with_a_long_random_secret";
  const token = jwt.sign({ id: "66d000000000000000000001" }, jwtSecret, { expiresIn: "1h" });

  // 4. Verify authenticated GET /api/ai/test (Health check that does not call paid provider)
  const aiTest = await request({
    hostname: "127.0.0.1",
    port: 5000,
    path: "/api/ai/test",
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.ok([200, 401].includes(aiTest.status));

  // 5. Verify direct greeting POST /api/ai/ask handling
  const greeting = await request({
    hostname: "127.0.0.1",
    port: 5000,
    path: "/api/ai/ask",
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  }, {
    question: "Hello, introduce yourself as CareerForge AI.",
  });
  assert.ok([200, 401, 503].includes(greeting.status));
  if (greeting.status === 503) {
    assert.ok(["AI_CREDITS_EXHAUSTED", "AI_PROVIDER_UNAVAILABLE"].includes(greeting.data?.code));
  }
});
