"use strict";

const { test, describe, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const QUEUE_MODULE_PATH = path.resolve(__dirname, "../workflows/queue/workflow.queue.js");
const WORKER_MODULE_PATH = path.resolve(__dirname, "../workflows/worker/workflow.worker.js");

function loadWithMockedBullmq() {
  const createdQueues = [];
  const createdWorkers = [];
  const addedJobs = [];

  class MockRedis {
    constructor(config, options) {
      this.config = config;
      this.options = options;
      this.status = "wait";
    }
    on() {}
    async quit() {}
  }

  class MockQueue {
    constructor(name, opts) {
      this.name = name;
      this.opts = opts;
      createdQueues.push({ name, opts });
    }
    async add(jobName, data, opts) {
      addedJobs.push({ jobName, data, opts });
      return { id: opts?.jobId, name: jobName, data };
    }
    async close() {}
  }

  class MockWorker {
    constructor(name, processor, opts) {
      this.name = name;
      this.processor = processor;
      this.opts = opts;
      createdWorkers.push({ name, opts });
    }
    on() {}
    async close() {}
  }

  const origLoad = Module._load;
  delete require.cache[QUEUE_MODULE_PATH];
  delete require.cache[WORKER_MODULE_PATH];

  Module._load = function (request, parent, isMain) {
    if (request === "bullmq") {
      return { Queue: MockQueue, Worker: MockWorker };
    }
    if (request === "ioredis") {
      return MockRedis;
    }
    return origLoad.apply(this, arguments);
  };

  try {
    const queueMod = require(QUEUE_MODULE_PATH);
    const workerMod = require(WORKER_MODULE_PATH);
    return { queueMod, workerMod, createdQueues, createdWorkers, addedJobs };
  } finally {
    Module._load = origLoad;
  }
}

describe("BullMQ Environment Namespace Isolation", () => {
  const savedEnv = {
    BULLMQ_PREFIX: process.env.BULLMQ_PREFIX,
    CAREERFORGE_PHASE5: process.env.CAREERFORGE_PHASE5,
    DOTENV_CONFIG_PATH: process.env.DOTENV_CONFIG_PATH,
    REDIS_URL: process.env.REDIS_URL,
  };

  afterEach(() => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    delete require.cache[QUEUE_MODULE_PATH];
    delete require.cache[WORKER_MODULE_PATH];
  });

  test("1. Default prefix remains 'bull' for unconfigured environments", () => {
    delete process.env.BULLMQ_PREFIX;
    delete process.env.CAREERFORGE_PHASE5;
    delete process.env.DOTENV_CONFIG_PATH;

    const { queueMod } = loadWithMockedBullmq();
    assert.equal(queueMod.resolveBullmqPrefix({}), "bull");
    assert.equal(queueMod.workflowQueue.getPrefix({}), "bull");
  });

  test("2. Local Phase 5 resolves to 'careerforge-local' by default and when explicitly set", () => {
    const { queueMod } = loadWithMockedBullmq();
    assert.equal(queueMod.resolveBullmqPrefix({ CAREERFORGE_PHASE5: "true" }), "careerforge-local");
    assert.equal(
      queueMod.resolveBullmqPrefix({ DOTENV_CONFIG_PATH: "/app/.env.phase5" }),
      "careerforge-local"
    );
    assert.equal(
      queueMod.resolveBullmqPrefix({ CAREERFORGE_PHASE5: "true", BULLMQ_PREFIX: "careerforge-local" }),
      "careerforge-local"
    );
  });

  test("3. Staging resolves to 'careerforge-staging' when BULLMQ_PREFIX is configured", () => {
    const { queueMod } = loadWithMockedBullmq();
    assert.equal(
      queueMod.resolveBullmqPrefix({ BULLMQ_PREFIX: "careerforge-staging" }),
      "careerforge-staging"
    );
  });

  test("4. Queue and Worker constructors receive identical configured prefixes", async () => {
    process.env.REDIS_URL = "rediss://mock.invalid:6379";
    process.env.BULLMQ_PREFIX = "careerforge-staging";
    delete process.env.CAREERFORGE_PHASE5;

    const { queueMod, workerMod, createdQueues, createdWorkers } = loadWithMockedBullmq();
    const ok = queueMod.workflowQueue.isAvailable();
    assert.equal(ok, true);

    workerMod.workflowWorker.start();
    assert.equal(createdQueues.length, 1);
    assert.equal(createdWorkers.length, 1);
    assert.equal(createdQueues[0].name, "careerforge_workflows");
    assert.equal(createdWorkers[0].name, "careerforge_workflows");
    assert.equal(createdQueues[0].opts.prefix, "careerforge-staging");
    assert.equal(createdWorkers[0].opts.prefix, "careerforge-staging");
    assert.equal(createdQueues[0].opts.prefix, createdWorkers[0].opts.prefix);

    await workerMod.workflowWorker.stop();
    await queueMod.workflowQueue.close();
  });

  test("5. Invalid or empty explicit BULLMQ_PREFIX values are rejected rather than falling back", () => {
    const { queueMod, workerMod } = loadWithMockedBullmq();
    const invalidValues = ["", "   ", "bad:prefix", "bad prefix", "bad/prefix", "a".repeat(65)];

    for (const val of invalidValues) {
      assert.throws(
        () => queueMod.resolveBullmqPrefix({ BULLMQ_PREFIX: val }),
        /Invalid BULLMQ_PREFIX/
      );

      process.env.BULLMQ_PREFIX = val;
      process.env.REDIS_URL = "rediss://mock.invalid:6379";
      const q = new queueMod.WorkflowQueue();
      assert.throws(() => q.initialize(), /Invalid BULLMQ_PREFIX/);
      assert.throws(() => workerMod.workflowWorker.start(), /Invalid BULLMQ_PREFIX/);
    }
  });

  test("6. Existing queue name ('careerforge_workflows') and job enqueue behavior remain unchanged", async () => {
    process.env.REDIS_URL = "rediss://mock.invalid:6379";
    process.env.CAREERFORGE_PHASE5 = "true";
    delete process.env.BULLMQ_PREFIX;

    const { queueMod, createdQueues, addedJobs } = loadWithMockedBullmq();
    const job = await queueMod.workflowQueue.enqueue("wf123", { delayMs: 500, priority: 2 });

    assert.equal(createdQueues[0].name, "careerforge_workflows");
    assert.equal(createdQueues[0].opts.prefix, "careerforge-local");
    assert.equal(addedJobs.length, 1);
    assert.equal(addedJobs[0].jobName, "execute_workflow");
    assert.deepEqual(addedJobs[0].data, { workflowId: "wf123", metadata: {} });
    assert.equal(addedJobs[0].opts.jobId, "wf_wf123");
    assert.equal(addedJobs[0].opts.delay, 500);
    assert.equal(addedJobs[0].opts.priority, 2);
    assert.equal(job.id, "wf_wf123");

    await queueMod.workflowQueue.close();
  });

  test("7. phase5Env isolates BULLMQ_PREFIX from inherited environment", () => {
    const { ISOLATED_ENV_KEYS } = require("../config/phase5Env");
    assert.ok(ISOLATED_ENV_KEYS.includes("BULLMQ_PREFIX"));
  });
});
