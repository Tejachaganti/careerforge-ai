"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const express = require("express");
const cors = require("cors");

const app = require("../index");
const { corsOptions, isOriginAllowed, getAllowedOrigins } = require("../config/cors");
const {
  createAuthLimiter,
  createAiLimiter,
  createUploadLimiter,
  createGeneralLimiter,
} = require("../middleware/rateLimiters");

function withEnv(vars, fn) {
  const saved = {};
  for (const key of Object.keys(vars)) {
    saved[key] = process.env[key];
    if (vars[key] === undefined) delete process.env[key];
    else process.env[key] = vars[key];
  }
  return Promise.resolve()
    .then(() => fn())
    .finally(() => {
      for (const key of Object.keys(vars)) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    });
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

describe("Backend Security: CORS, Trust Proxy, Headers & Rate Limiting", () => {
  const servers = [];

  afterEach(async () => {
    while (servers.length) {
      const server = servers.pop();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("supports approved default origins and comma-separated CLIENT_URL values", async () => {
    await withEnv(
      {
        NODE_ENV: "production",
        RENDER_GIT_BRANCH: "main",
        CLIENT_URL: "https://app.careerforge.example/, http://localhost:4173",
      },
      () => {
        const origins = getAllowedOrigins();
        assert.ok(origins.includes("http://localhost:5173"));
        assert.ok(origins.includes("https://careerforge-ai-one.vercel.app"));
        assert.ok(origins.includes("https://app.careerforge.example"));
        assert.ok(origins.includes("http://localhost:4173"));

        assert.equal(isOriginAllowed("https://app.careerforge.example"), true);
        assert.equal(isOriginAllowed("https://careerforge-ai-one.vercel.app"), true);
        assert.equal(isOriginAllowed("https://evil.example.com"), false);
        assert.equal(isOriginAllowed("https://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app"), false);
      }
    );
  });

  it("allows narrowly scoped Vercel preview origins only in staging preview context", async () => {
    await withEnv(
      {
        NODE_ENV: "production",
        RENDER_GIT_BRANCH: "staging",
        RENDER_SERVICE_NAME: "careerforge-ai-staging",
      },
      () => {
        assert.equal(isOriginAllowed("https://careerforge-ai-git-staging-teja-s-projects10.vercel.app"), true);
        assert.equal(isOriginAllowed("https://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app"), true);
        assert.equal(isOriginAllowed("https://careerforge-m6e7e3rhq-other-team.vercel.app"), false);
        assert.equal(isOriginAllowed("https://evil.careerforge-ai-one.vercel.app"), false);
      }
    );
  });

  it("configures trust proxy = 1, disables x-powered-by, sets security headers, and enforces CORS on main app", async () => {
    assert.equal(app.get("trust proxy"), 1);
    assert.equal(app.get("x-powered-by"), false);

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const health = await httpRequest(baseUrl, "/api/health", {
      headers: { Origin: "http://localhost:5173" },
    });
    assert.equal(health.status, 200);
    assert.equal(JSON.parse(health.body).status, "ok");
    assert.equal(health.headers["access-control-allow-origin"], "http://localhost:5173");
    assert.equal(health.headers["access-control-allow-credentials"], "true");
    assert.equal(health.headers["x-content-type-options"], "nosniff");
    assert.equal(health.headers["x-frame-options"], "DENY");
    assert.equal(health.headers["referrer-policy"], "no-referrer");
    assert.equal(health.headers["cross-origin-opener-policy"], "same-origin-allow-popups");
    assert.ok(health.headers["x-request-id"]);
    assert.equal(health.headers["x-powered-by"], undefined);

    const preflight = await httpRequest(baseUrl, "/api/auth/login", {
      method: "OPTIONS",
      headers: {
        Origin: "https://careerforge-ai-one.vercel.app",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers["access-control-allow-origin"], "https://careerforge-ai-one.vercel.app");

    const blocked = await httpRequest(baseUrl, "/api/health", {
      headers: { Origin: "https://attacker.example.com" },
    });
    assert.equal(blocked.status, 403);
    assert.equal(JSON.parse(blocked.body).message, "Not allowed by CORS");
  });

  it("enforces tiered rate limiters while exempting healthchecks and /google/config", async () => {
    await withEnv({ DISABLE_RATE_LIMIT: undefined }, async () => {
      const testApp = express();
      testApp.set("trust proxy", 1);
      testApp.use(cors(corsOptions));
      testApp.use("/api", createGeneralLimiter({ windowMs: 60_000, readLimit: 3, writeLimit: 10 }));
      testApp.use("/api/auth", createAuthLimiter({ windowMs: 60_000, limit: 2 }));
      testApp.use("/api/ai", createAiLimiter({ windowMs: 60_000, limit: 2 }));
      testApp.use("/api/upload", createUploadLimiter({ windowMs: 60_000, limit: 1 }));
      testApp.get("/api/health", (_req, res) => res.json({ status: "ok" }));
      testApp.get("/api/auth/google/config", (_req, res) => res.json({ configured: false }));
      testApp.post("/api/auth/login", (_req, res) => res.json({ ok: true }));
      testApp.post("/api/ai/ask", (_req, res) => res.json({ ok: true }));
      testApp.post("/api/upload/file", (_req, res) => res.json({ ok: true }));

      const server = await new Promise((resolve) => {
        const s = testApp.listen(0, "127.0.0.1", () => resolve(s));
      });
      servers.push(server);
      const baseUrl = `http://127.0.0.1:${server.address().port}`;

      // Health endpoint bypasses generalLimiter
      for (let i = 0; i < 5; i += 1) {
        const res = await httpRequest(baseUrl, "/api/health");
        assert.equal(res.status, 200);
      }

      // /api/auth/google/config bypasses authLimiter
      for (let i = 0; i < 3; i += 1) {
        const res = await httpRequest(baseUrl, "/api/auth/google/config");
        assert.equal(res.status, 200);
      }

      // Auth POST enforces authLimiter after 2 requests
      assert.equal((await httpRequest(baseUrl, "/api/auth/login", { method: "POST" })).status, 200);
      assert.equal((await httpRequest(baseUrl, "/api/auth/login", { method: "POST" })).status, 200);
      const authLimited = await httpRequest(baseUrl, "/api/auth/login", { method: "POST" });
      assert.equal(authLimited.status, 429);
      assert.ok(authLimited.headers["retry-after"]);
      assert.equal(JSON.parse(authLimited.body).retryAfterSeconds, 60);

      // Upload limiter enforces limit
      assert.equal((await httpRequest(baseUrl, "/api/upload/file", { method: "POST" })).status, 200);
      assert.equal((await httpRequest(baseUrl, "/api/upload/file", { method: "POST" })).status, 429);
    });
  });
});
