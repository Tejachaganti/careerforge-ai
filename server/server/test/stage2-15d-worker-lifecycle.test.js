"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { startWorker } = require("../worker");

function makeBaseDeps(overrides = {}) {
  const order = [];
  const counts = { queueClose: 0, dbClose: 0, workerStop: 0, exitCode: null };

  return {
    order,
    counts,
    deps: {
      connect: async () => {
        order.push("db_connect");
      },
      dbConnection: {
        close: async () => {
          counts.dbClose += 1;
          order.push("db_close");
        },
      },
      worker: {
        start: () => {
          order.push("worker_start");
        },
        stop: async () => {
          counts.workerStop += 1;
          order.push("worker_stop");
        },
      },
      queue: {
        initialize: () => {},
        isAvailable: () => true,
        close: async () => {
          counts.queueClose += 1;
          order.push("queue_close");
        },
      },
      recovery: {
        startRecoveryCron: () => {},
        stopRecoveryCron: () => {
          order.push("recovery_stop");
        },
      },
      wfService: { processDueScheduledWorkflows: async () => {} },
      notifService: {
        processDueNotifications: async () => {},
        processPendingPushNotifications: async () => {},
      },
      jobAlertService: { processDueAlerts: async () => {} },
      recService: { processDueProfiles: async () => {} },
      registerSignals: false,
      onExit: (code) => {
        counts.exitCode = code;
      },
      ...overrides,
    },
  };
}

describe("Stage 2.15D — Worker Shutdown Race & Duplicate Signal Hardening", () => {
  it("1-4. SIGINT and SIGTERM are idempotent and back-to-back signals close MongoDB and Redis only once", async () => {
    const { order, counts, deps } = makeBaseDeps();
    const handle = await startWorker(deps);

    const p1 = handle.shutdown("SIGINT");
    const p2 = handle.shutdown("SIGTERM");
    const p3 = handle.shutdown("SIGINT");

    assert.equal(p1, p2);
    assert.equal(p2, p3);
    const code = await p1;

    assert.equal(code, 0);
    assert.equal(counts.exitCode, 0);
    assert.equal(counts.workerStop, 1);
    assert.equal(counts.queueClose, 1);
    assert.equal(counts.dbClose, 1);
    assert.ok(order.indexOf("recovery_stop") < order.indexOf("worker_stop"));
    assert.ok(order.indexOf("worker_stop") < order.indexOf("queue_close"));
    assert.ok(order.indexOf("queue_close") < order.indexOf("db_close"));
  });

  it("5-7. Awaits in-flight initial sweep before closing MongoDB and blocks new sweeps once shutdown begins", async () => {
    let releaseSweep;
    const sweepGate = new Promise((r) => {
      releaseSweep = r;
    });
    const events = [];

    const { deps, counts } = makeBaseDeps({
      notifService: {
        processDueNotifications: async () => {
          events.push("notif_sweep_start");
          await sweepGate;
          events.push("notif_sweep_finish");
        },
        processPendingPushNotifications: async () => {},
      },
      dbConnection: {
        close: async () => {
          counts.dbClose += 1;
          events.push("db_close");
        },
      },
    });

    const handle = await startWorker(deps);
    assert.ok(handle.getActiveSweepCount() >= 1);

    const shutdownPromise = handle.shutdown("SIGINT");
    assert.equal(handle.isShuttingDown(), true);

    // New sweeps scheduled after shutdown starts must be skipped immediately
    let postShutdownRan = false;
    await handle.runTrackedSweep("post-shutdown", async () => {
      postShutdownRan = true;
    });
    assert.equal(postShutdownRan, false);

    // MongoDB must not have closed yet while notif_sweep is still in-flight
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(counts.dbClose, 0);

    releaseSweep();
    await shutdownPromise;

    assert.equal(counts.dbClose, 1);
    assert.ok(events.indexOf("notif_sweep_finish") < events.indexOf("db_close"));
  });

  it("8. Enforces bounded shutdown timeout if a sweep hangs indefinitely", async () => {
    const { deps, counts } = makeBaseDeps({
      shutdownTimeoutMs: 40,
      notifService: {
        processDueNotifications: () => new Promise(() => {}),
        processPendingPushNotifications: async () => {},
      },
    });

    const handle = await startWorker(deps);
    const code = await handle.shutdown("SIGTERM");
    assert.equal(code, 1);
    assert.equal(counts.exitCode, 1);
  });
});
