"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const {
  getReadinessStatus,
  formatSafeHttpError,
  createGracefulShutdown,
} = require("../config/operationalHealth");
const { getMongoErrorDiagnostics } = require("../config/mongoErrorDiagnostics");
const { startAfterDatabase } = require("../config/startupSequence");

describe("Stage 2.15 — Operational Hardening & Diagnostics", () => {
  describe("1. MongoDB DNS failure classification & startup sequence", () => {
    it("classifies querySrv ETIMEOUT without exposing connection strings or credentials", () => {
      const dnsErr = new Error(
        "querySrv ETIMEOUT _mongodb._tcp.cluster0.ruxwwss.mongodb.net mongodb+srv://user:supersecret@cluster0.ruxwwss.mongodb.net/careerforge_test"
      );
      dnsErr.code = "ETIMEOUT";

      const diag = getMongoErrorDiagnostics(dnsErr);
      assert.equal(diag.errorCode, "ETIMEOUT");
      assert.equal(diag.category, "mongoose/application");
      assert.ok(!diag.message.includes("supersecret"));
      assert.ok(!diag.message.includes("mongodb+srv://"));
    });

    it("startAfterDatabase never starts HTTP listener when MongoDB connection fails", async () => {
      let listenerStarted = false;
      await assert.rejects(
        () =>
          startAfterDatabase(
            async () => {
              throw new Error("querySrv ETIMEOUT");
            },
            () => {
              listenerStarted = true;
            }
          ),
        /querySrv ETIMEOUT/
      );
      assert.equal(listenerStarted, false);
    });
  });

  describe("2. Readiness checks (MongoDB + Redis)", () => {
    it("returns not_ready when MongoDB is unavailable", async () => {
      const res = await getReadinessStatus({
        mongooseConn: { readyState: 0 },
        queue: { isAvailable: () => true, connection: { ping: async () => "PONG" } },
      });
      assert.equal(res.ready, false);
      assert.equal(res.status, "not_ready");
      assert.equal(res.checks.mongodb.status, "unavailable");
      assert.equal(res.checks.redis.status, "ready");
    });

    it("returns not_ready when Redis is unavailable", async () => {
      const res = await getReadinessStatus({
        mongooseConn: { readyState: 1, db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } },
        queue: { isAvailable: () => false },
      });
      assert.equal(res.ready, false);
      assert.equal(res.status, "not_ready");
      assert.equal(res.checks.mongodb.status, "ready");
      assert.equal(res.checks.redis.status, "unavailable");
    });

    it("returns ready when both MongoDB and Redis respond cleanly and exposes no secrets", async () => {
      const res = await getReadinessStatus({
        mongooseConn: { readyState: 1, db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } },
        queue: { isAvailable: () => true, connection: { ping: async () => "PONG" } },
      });
      assert.equal(res.ready, true);
      assert.equal(res.status, "ready");
      const serialized = JSON.stringify(res);
      assert.ok(!serialized.includes("mongodb+srv://"));
      assert.ok(!serialized.includes("rediss://"));
    });
  });

  describe("3. Graceful HTTP shutdown & in-flight draining", () => {
    it("drains in-flight request, closes queue and DB once, and deduplicates repeated signals", async () => {
      const events = [];
      let exitCode = null;
      let releaseInFlight;
      const inFlightGate = new Promise((r) => {
        releaseInFlight = r;
      });

      let signalRequestInFlight;
      const requestEnteredServer = new Promise((r) => {
        signalRequestInFlight = r;
      });
      const server = http.createServer(async (_req, res) => {
        signalRequestInFlight();
        await inFlightGate;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      });

      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      const { port } = server.address();

      const shutdown = createGracefulShutdown({
        getServer: () => server,
        closeQueue: async () => {
          events.push("queue_closed");
        },
        closeDb: async () => {
          events.push("db_closed");
        },
        timeoutMs: 2000,
        logger: { info() {}, error() {} },
        onExit: (code) => {
          exitCode = code;
        },
      });

      const reqPromise = fetch(`http://127.0.0.1:${port}/test`, {
        headers: { Connection: "close" },
      }).then((r) => r.json());
      await requestEnteredServer;

      const p1 = shutdown("SIGTERM");
      const p2 = shutdown("SIGINT");
      assert.equal(p1, p2, "Repeated shutdown signals must reuse the same shutdown promise");

      releaseInFlight();
      const body = await reqPromise;
      assert.deepEqual(body, { ok: true });

      await p1;
      assert.equal(exitCode, 0);
      assert.deepEqual(events, ["queue_closed", "db_closed"]);
    });
  });

  describe("4. Error logging & response sanitization", () => {
    it("redacts Bearer tokens, JWTs, and API keys from logs and hides 500 details in production", () => {
      const err = new Error(
        "Upstream failed with Bearer secret_token_xyz and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig123 and sk-or-v1-abcdefghijklm"
      );
      err.statusCode = 500;
      err.code = "UPSTREAM_FAIL";

      const prodFormatted = formatSafeHttpError(err, { requestId: "req-215-1", nodeEnv: "production" });
      assert.equal(prodFormatted.status, 500);
      assert.equal(prodFormatted.body.message, "Internal server error");
      assert.equal(prodFormatted.body.requestId, "req-215-1");
      assert.ok(!prodFormatted.logMeta.message.includes("secret_token_xyz"));
      assert.ok(!prodFormatted.logMeta.message.includes("eyJhbGciOi"));
      assert.ok(!prodFormatted.logMeta.message.includes("sk-or-v1-"));

      const devFormatted = formatSafeHttpError(err, { requestId: "req-215-2", nodeEnv: "development" });
      assert.ok(!devFormatted.body.message.includes("secret_token_xyz"));
      assert.ok(devFormatted.body.message.includes("[REDACTED]"));
    });
  });
});
