"use strict";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const express = require("express");
const { createGeneralLimiter, authLimiter, aiLimiter, uploadLimiter } = require("../middleware/rateLimiters");

async function startTestApp(limiter) {
  const app = express();
  app.use(express.json());
  app.get("/api/health", (_req, res) => res.status(200).json({ status: "ok" }));
  app.use("/api", limiter);
  app.get("/api/resource", (_req, res) => res.status(200).json({ ok: true }));
  app.post("/api/resource", (_req, res) => res.status(201).json({ created: true }));

  const server = await new Promise((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
  });
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

function sendReq(baseUrl, path, method = "GET") {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const req = http.request(url, { method }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        let parsed = null;
        try {
          parsed = JSON.parse(body);
        } catch {}
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

describe("Rate limiters - SPA sequential navigation headroom vs genuine abuse enforcement", () => {
  const servers = [];

  afterEach(async () => {
    while (servers.length) {
      const srv = servers.pop();
      await new Promise((resolve) => srv.close(resolve));
    }
  });

  it("allows legitimate sequential read traffic above write threshold while still enforcing burst 429", async () => {
    const limiter = createGeneralLimiter({ windowMs: 60_000, readLimit: 10, writeLimit: 4 });
    const { server, baseUrl } = await startTestApp(limiter);
    servers.push(server);

    // Normal sequential GET navigation (8 <= readLimit 10, even though > writeLimit 4)
    for (let i = 0; i < 8; i += 1) {
      const res = await sendReq(baseUrl, "/api/resource", "GET");
      assert.equal(res.status, 200, `Sequential GET #${i + 1} should succeed`);
    }

    // Artificial burst exceeding readLimit triggers HTTP 429 cleanly
    for (let i = 0; i < 2; i += 1) {
      const res = await sendReq(baseUrl, "/api/resource", "GET");
      assert.equal(res.status, 200);
    }
    const throttledGet = await sendReq(baseUrl, "/api/resource", "GET");
    assert.equal(throttledGet.status, 429);
    assert.ok(throttledGet.headers["retry-after"]);
    assert.match(throttledGet.body.message, /too many requests/i);
  });

  it("keeps state-changing write limit strict even when read limit is higher", async () => {
    const limiter = createGeneralLimiter({ windowMs: 60_000, readLimit: 10, writeLimit: 3 });
    const { server, baseUrl } = await startTestApp(limiter);
    servers.push(server);

    for (let i = 0; i < 3; i += 1) {
      const res = await sendReq(baseUrl, "/api/resource", "POST");
      assert.equal(res.status, 201);
    }
    const throttledPost = await sendReq(baseUrl, "/api/resource", "POST");
    assert.equal(throttledPost.status, 429);
    assert.ok(throttledPost.headers["retry-after"]);
  });

  it("skips health checks and CORS OPTIONS preflights cleanly", async () => {
    const limiter = createGeneralLimiter({ windowMs: 60_000, readLimit: 1, writeLimit: 1 });
    const { server, baseUrl } = await startTestApp(limiter);
    servers.push(server);

    for (let i = 0; i < 5; i += 1) {
      const healthRes = await sendReq(baseUrl, "/api/health", "GET");
      assert.equal(healthRes.status, 200);
      const optRes = await sendReq(baseUrl, "/api/resource", "OPTIONS");
      assert.notEqual(optRes.status, 429);
    }
  });

  it("preserves specialized auth, AI, and upload limiter middlewares", () => {
    assert.equal(typeof authLimiter, "function");
    assert.equal(typeof aiLimiter, "function");
    assert.equal(typeof uploadLimiter, "function");
  });
});
