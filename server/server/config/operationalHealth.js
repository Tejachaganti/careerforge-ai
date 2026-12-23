"use strict";

const { sanitizeLogMessage, sanitizeLogMeta } = require("../agent/agent.policy");

const DEFAULT_CHECK_TIMEOUT_MS = 1500;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10000;

function withTimeout(promise, timeoutMs, label) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${timeoutMs}ms.`);
      err.code = "HEALTH_CHECK_TIMEOUT";
      reject(err);
    }, timeoutMs);
    timer.unref?.();
  });

  return Promise.race([Promise.resolve().then(() => promise), timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function checkMongoReadiness(mongooseConn, timeoutMs = DEFAULT_CHECK_TIMEOUT_MS) {
  const readyState = Number(mongooseConn?.readyState ?? 0);
  if (readyState !== 1) {
    return { status: "unavailable", readyState };
  }

  try {
    if (typeof mongooseConn?.db?.admin === "function") {
      const admin = mongooseConn.db.admin();
      if (typeof admin?.ping === "function") {
        await withTimeout(admin.ping(), timeoutMs, "MongoDB readiness ping");
      }
    }
    return { status: "ready", readyState: 1 };
  } catch {
    return { status: "unavailable", readyState };
  }
}

async function checkRedisReadiness(queue, timeoutMs = DEFAULT_CHECK_TIMEOUT_MS) {
  if (!queue || !queue.isAvailable?.()) {
    return { status: "unavailable", requiredFor: "async_workflows" };
  }

  try {
    if (typeof queue.connection?.ping === "function") {
      const pong = await withTimeout(queue.connection.ping(), timeoutMs, "Redis readiness ping");
      if (pong !== "PONG") {
        return { status: "unavailable", requiredFor: "async_workflows" };
      }
    }
    return { status: "ready", requiredFor: "async_workflows" };
  } catch {
    return { status: "unavailable", requiredFor: "async_workflows" };
  }
}

/**
 * Evaluate runtime readiness of MongoDB and Redis without exposing secrets,
 * connection strings, hostnames, or stack traces, and without creating records.
 */
async function getReadinessStatus({ mongooseConn, queue, timeoutMs = DEFAULT_CHECK_TIMEOUT_MS } = {}) {
  const [mongodb, redis] = await Promise.all([
    checkMongoReadiness(mongooseConn, timeoutMs),
    checkRedisReadiness(queue, timeoutMs),
  ]);

  const ready = mongodb.status === "ready" && redis.status === "ready";
  return {
    status: ready ? "ready" : "not_ready",
    ready,
    checks: {
      mongodb,
      redis,
    },
  };
}

/**
 * Format safe HTTP error log metadata and client-safe response payload.
 */
function formatSafeHttpError(error, { requestId = null, nodeEnv = process.env.NODE_ENV } = {}) {
  const status = Number(error?.statusCode || error?.status || 500);
  const isProd = nodeEnv === "production";
  const safeMsg = sanitizeLogMessage(error?.message || "Internal server error");

  const logMeta = sanitizeLogMeta({
    requestId: requestId || null,
    status,
    code: error?.code || null,
    message: safeMsg,
  });

  const clientMessage =
    isProd && status >= 500 ? "Internal server error" : safeMsg || "Internal server error";

  return {
    status,
    logMeta,
    body: {
      message: clientMessage,
      ...(requestId ? { requestId } : {}),
    },
  };
}

/**
 * Create an idempotent, bounded graceful-shutdown handler for the HTTP server.
 */
function createGracefulShutdown({
  getServer,
  closeQueue,
  closeDb,
  timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
  logger = console,
  onExit = (code) => process.exit(code),
} = {}) {
  let inFlightPromise = null;

  return function shutdown(signal = "SIGTERM") {
    if (inFlightPromise) {
      return inFlightPromise;
    }

    inFlightPromise = (async () => {
      let exitCode = 0;
      let timer = null;
      logger.info?.(`[Backend] Received ${signal}. Initiating graceful HTTP shutdown...`);

      const work = (async () => {
        const srv = typeof getServer === "function" ? getServer() : null;
        if (srv && typeof srv.close === "function") {
          await new Promise((resolve) => {
            srv.close(() => resolve());
            srv.closeIdleConnections?.();
          });
        }
        if (typeof closeQueue === "function") {
          await closeQueue();
        }
        if (typeof closeDb === "function") {
          await closeDb();
        }
      })();

      try {
        await Promise.race([
          work,
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error(`Graceful shutdown timed out after ${timeoutMs}ms.`);
              err.code = "SHUTDOWN_TIMEOUT";
              reject(err);
            }, timeoutMs);
            timer.unref?.();
          }),
        ]);
      } catch (err) {
        exitCode = 1;
        const srv = typeof getServer === "function" ? getServer() : null;
        srv?.closeAllConnections?.();
        logger.error?.("[Backend] Shutdown error:", {
          code: err?.code || "SHUTDOWN_ERROR",
          message: sanitizeLogMessage(err?.message || "Shutdown failed"),
        });
      } finally {
        if (timer) clearTimeout(timer);
      }

      onExit(exitCode);
      return exitCode;
    })();

    return inFlightPromise;
  };
}

module.exports = {
  getReadinessStatus,
  formatSafeHttpError,
  createGracefulShutdown,
};
