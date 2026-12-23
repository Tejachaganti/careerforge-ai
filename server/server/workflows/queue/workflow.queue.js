"use strict";

const { Queue } = require("bullmq");
const Redis = require("ioredis");

const QUEUE_NAME = "careerforge_workflows";
const DEFAULT_BULLMQ_PREFIX = "bull";
const PHASE5_DEFAULT_BULLMQ_PREFIX = "careerforge-local";
const SAFE_BULLMQ_PREFIX_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Resolve and validate the BullMQ Redis key prefix for the active environment.
 * Rejects invalid explicit values instead of silently falling back.
 */
function resolveBullmqPrefix(env = process.env) {
  if (Object.prototype.hasOwnProperty.call(env, "BULLMQ_PREFIX") && env.BULLMQ_PREFIX !== undefined) {
    const candidate = env.BULLMQ_PREFIX;
    if (typeof candidate !== "string" || !SAFE_BULLMQ_PREFIX_PATTERN.test(candidate)) {
      throw new Error(
        "Invalid BULLMQ_PREFIX: must be a non-empty string (1-64 chars) using only letters, numbers, '-' or '_'."
      );
    }
    return candidate;
  }

  if (
    env.CAREERFORGE_PHASE5 === "true" ||
    String(env.DOTENV_CONFIG_PATH || "").toLowerCase().endsWith(".env.phase5")
  ) {
    return PHASE5_DEFAULT_BULLMQ_PREFIX;
  }

  return DEFAULT_BULLMQ_PREFIX;
}

class QueueServiceUnavailableError extends Error {
  constructor(message = "Queue service is currently unconfigured or offline. Set REDIS_URL to enable asynchronous background workflows.") {
    super(message);
    this.name = "QueueServiceUnavailableError";
    this.statusCode = 503;
    this.code = "QUEUE_UNAVAILABLE";
  }
}

class WorkflowQueue {
  constructor() {
    this.queue = null;
    this.connection = null;
    this.prefix = null;
    this.available = false;
    this.initAttempted = false;
    this.offlineWarningEmitted = false;
  }

  getPrefix(env = process.env) {
    return resolveBullmqPrefix(env);
  }

  getRedisConfig() {
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl && redisUrl.trim()) {
      return redisUrl.trim();
    }
    if (process.env.REDIS_HOST) {
      return {
        host: process.env.REDIS_HOST,
        port: Number(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        maxRetriesPerRequest: null,
      };
    }
    return null;
  }

  initialize() {
    if (this.initAttempted) return;
    this.initAttempted = true;

    const prefix = this.getPrefix();
    const config = this.getRedisConfig();
    if (!config) {
      this.available = false;
      return;
    }

    try {
      const redisOptions = typeof config === "string"
        ? { maxRetriesPerRequest: null, retryStrategy: () => null, lazyConnect: true }
        : { ...config, maxRetriesPerRequest: null, retryStrategy: () => null, lazyConnect: true };

      this.connection = new Redis(config, redisOptions);

      this.connection.on("error", (err) => {
        this.available = false;
        if (!this.offlineWarningEmitted) {
          this.offlineWarningEmitted = true;
          // Graceful log, do not crash process
          if (process.env.NODE_ENV !== "test") {
            console.warn("[WorkflowQueue] Redis connection failed. Operating in offline queue mode:", err.message);
          }
        }
      });

      this.connection.on("connect", () => {
        this.available = true;
        this.offlineWarningEmitted = false;
      });

      this.queue = new Queue(QUEUE_NAME, {
        connection: this.connection,
        prefix,
        defaultJobOptions: {
          attempts: 1, // Step-level retry is managed by the workflow engine
          removeOnComplete: 200,
          removeOnFail: 500,
        },
      });

      this.prefix = prefix;
      this.available = true;
    } catch (err) {
      this.available = false;
      if (process.env.NODE_ENV !== "test") {
        console.warn("[WorkflowQueue] Failed to initialize BullMQ queue:", err.message);
      }
    }
  }

  isAvailable() {
    if (!this.initAttempted) {
      this.initialize();
    }
    return this.available && this.queue !== null;
  }

  async enqueue(workflowId, options = {}) {
    if (!this.isAvailable()) {
      throw new QueueServiceUnavailableError();
    }

    const { delayMs = 0, priority = 1, metadata = {} } = options;
    const jobId = `wf_${workflowId}`;

    return await this.queue.add(
      "execute_workflow",
      { workflowId, metadata },
      {
        jobId,
        delay: delayMs,
        priority,
      }
    );
  }

  async cancel(workflowId) {
    if (!this.isAvailable()) return null;
    const jobId = `wf_${workflowId}`;
    try {
      const job = await this.queue.getJob(jobId);
      if (job) {
        await job.remove();
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  async getJob(workflowId) {
    if (!this.isAvailable()) return null;
    const jobId = `wf_${workflowId}`;
    try {
      return await this.queue.getJob(jobId);
    } catch (_) {
      return null;
    }
  }

  async close() {
    try {
      if (this.queue) {
        await this.queue.close();
      }
      if (this.connection) {
        await this.connection.quit();
      }
    } catch (_) {
      // Ignore disconnect errors during shutdown
    } finally {
      this.available = false;
      this.queue = null;
      this.connection = null;
      this.prefix = null;
      this.initAttempted = false;
    }
  }
}

const workflowQueue = new WorkflowQueue();

module.exports = {
  workflowQueue,
  WorkflowQueue,
  QueueServiceUnavailableError,
  QUEUE_NAME,
  DEFAULT_BULLMQ_PREFIX,
  PHASE5_DEFAULT_BULLMQ_PREFIX,
  resolveBullmqPrefix,
};

