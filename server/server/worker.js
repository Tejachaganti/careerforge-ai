"use strict";

if (process.env.CAREERFORGE_PHASE5 !== "true") {
  require("dotenv").config();
}

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { sanitizeLogMessage } = require("./agent/agent.policy");
const { notificationService } = require("./services/notification/notification.service");
const { savedJobAlertService } = require("./services/notification/savedJobAlert.service");
const { careerRecommendationService } = require("./services/notification/careerRecommendation.service");
const {
  workflowWorker,
  workflowQueue,
  workflowRecoveryService,
  workflowService,
} = require("./workflows");

const DEFAULT_WORKER_SHUTDOWN_TIMEOUT_MS = 10000;

async function startWorker(deps = {}) {
  const {
    connect = connectDB,
    dbConnection = mongoose.connection,
    worker = workflowWorker,
    queue = workflowQueue,
    recovery = workflowRecoveryService,
    wfService = workflowService,
    notifService = notificationService,
    jobAlertService = savedJobAlertService,
    recService = careerRecommendationService,
    shutdownTimeoutMs = DEFAULT_WORKER_SHUTDOWN_TIMEOUT_MS,
    registerSignals = true,
    onExit = (code) => process.exit(code),
  } = deps;

  console.log(`[Worker] Starting CareerForge AI Background Worker (PID: ${process.pid})...`);

  // 1. Connect MongoDB
  await connect();
  console.log("[Worker] Connected to MongoDB.");

  // 2. Initialize Queue connection
  queue.initialize();
  if (queue.isAvailable()) {
    console.log("[Worker] Connected to Redis queue service.");
  } else {
    console.warn("[Worker] REDIS_URL not configured or unreachable. BullMQ queue listener will wait for connection.");
  }

  // 3. Start BullMQ Worker listener
  worker.start();

  // 4. Track all background sweeps so shutdown awaits in-flight DB work before closing MongoDB
  let shuttingDown = false;
  let shutdownPromise = null;
  const activeSweeps = new Set();

  function runTrackedSweep(label, fn) {
    if (shuttingDown) return Promise.resolve();
    const sweepPromise = Promise.resolve()
      .then(() => fn())
      .catch((err) => {
        console.error(`[Worker] ${label} failed:`, sanitizeLogMessage(err?.message || "Unknown error"));
      })
      .finally(() => {
        activeSweeps.delete(sweepPromise);
      });
    activeSweeps.add(sweepPromise);
    return sweepPromise;
  }

  recovery.startRecoveryCron({
    intervalMs: 60 * 1000,
    staleThresholdMs: 5 * 60 * 1000,
  });

  const notificationSweep = setInterval(() => {
    runTrackedSweep("Notification due sweep", () =>
      Promise.all([
        notifService.processDueNotifications(),
        notifService.processPendingPushNotifications(),
      ])
    );
  }, 30 * 1000);
  notificationSweep.unref?.();

  const workflowSweep = setInterval(() => {
    runTrackedSweep("Workflow due sweep", () => wfService.processDueScheduledWorkflows());
  }, 30 * 1000);
  workflowSweep.unref?.();

  const intelligenceSweep = setInterval(() => {
    runTrackedSweep("Notification intelligence sweep", () =>
      Promise.all([
        jobAlertService.processDueAlerts({ limit: 5 }),
        recService.processDueProfiles({ limit: 10 }),
      ])
    );
  }, 5 * 60 * 1000);
  intelligenceSweep.unref?.();

  // Run initial sweeps tracked so shutdown never closes MongoDB underneath them
  runTrackedSweep("Initial notification sweep", () =>
    Promise.all([
      notifService.processDueNotifications(),
      notifService.processPendingPushNotifications(),
    ])
  );
  runTrackedSweep("Initial workflow sweep", () => wfService.processDueScheduledWorkflows());
  runTrackedSweep("Initial job alert sweep", () => jobAlertService.processDueAlerts({ limit: 5 }));
  runTrackedSweep("Initial career recommendation sweep", () => recService.processDueProfiles({ limit: 10 }));
  console.log("[Worker] Stale workflow recovery monitor started.");

  // 5. Idempotent graceful shutdown handler
  function gracefulShutdown(signal = "SIGTERM") {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shuttingDown = true;
    console.log(`[Worker] Received ${signal}. Initiating graceful shutdown...`);

    shutdownPromise = (async () => {
      let exitCode = 0;
      let timer = null;

      const cleanupWork = (async () => {
        recovery.stopRecoveryCron();
        clearInterval(notificationSweep);
        clearInterval(workflowSweep);
        clearInterval(intelligenceSweep);

        // Drain tracked sweeps and active BullMQ jobs before closing shared queue/DB connections
        if (activeSweeps.size > 0) {
          await Promise.allSettled(Array.from(activeSweeps));
        }
        await worker.stop();
        await queue.close();
        await dbConnection.close();
      })();

      try {
        await Promise.race([
          cleanupWork,
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error(`Worker graceful shutdown timed out after ${shutdownTimeoutMs}ms.`);
              err.code = "WORKER_SHUTDOWN_TIMEOUT";
              reject(err);
            }, shutdownTimeoutMs);
            timer.unref?.();
          }),
        ]);
        console.log("[Worker] Cleanup completed. Exiting.");
      } catch (err) {
        exitCode = 1;
        console.error("[Worker] Error during graceful shutdown:", {
          code: err?.code || "WORKER_SHUTDOWN_ERROR",
          message: sanitizeLogMessage(err?.message || "Shutdown failed"),
        });
      } finally {
        if (timer) clearTimeout(timer);
      }

      onExit(exitCode);
      return exitCode;
    })();

    return shutdownPromise;
  }

  if (registerSignals) {
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  }

  console.log("[Worker] CareerForge AI Background Worker is running and ready for jobs.");

  return {
    shutdown: gracefulShutdown,
    runTrackedSweep,
    getActiveSweepCount: () => activeSweeps.size,
    isShuttingDown: () => shuttingDown,
  };
}

if (require.main === module) {
  startWorker().catch((err) => {
    console.error("[Worker] Fatal startup error:", sanitizeLogMessage(err?.message || "Startup failed"));
    process.exit(1);
  });
}

module.exports = { startWorker };
