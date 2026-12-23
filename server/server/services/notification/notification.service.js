"use strict";

const mongoose = require("mongoose");
const Notification = require("../../models/Notification");
const { workflowQueue } = require("../../workflows/queue/workflow.queue");
const webPushService = require("./webPush.service");
const { notificationPreferenceService, DEFAULT_PREFERENCES } = require("./notificationPreference.service");

async function deliverPushBestEffort(userId, notification) {
  const now = new Date();
  const claimed = await Notification.findOneAndUpdate(
    { _id: notification._id, status: "sent", pushStatus: "pending", pushNextAttemptAt: { $lte: now }, $or: [{ pushLeaseUntil: null }, { pushLeaseUntil: { $lte: now } }] },
    { $set: { pushStatus: "sending", pushLeaseUntil: new Date(now.getTime() + 2 * 60 * 1000) } },
    { new: true }
  );
  if (!claimed) return;
  try {
    const result = await webPushService.deliver(userId, claimed);
    if (result.sent > 0) {
      await Notification.updateOne({ _id: claimed._id, pushStatus: "sending" }, { $set: { pushStatus: "sent", pushLeaseUntil: null, pushNextAttemptAt: null } });
    } else if (result.skipped === "quiet_hours") {
      await Notification.updateOne({ _id: claimed._id, pushStatus: "sending" }, { $set: { pushStatus: "pending", pushLeaseUntil: null, pushNextAttemptAt: result.retryAt } });
    } else {
      await Notification.updateOne({ _id: claimed._id, pushStatus: "sending" }, { $set: { pushStatus: "skipped", pushLeaseUntil: null, pushNextAttemptAt: null } });
    }
  } catch (error) {
    await Notification.updateOne({ _id: claimed._id, pushStatus: "sending" }, { $set: { pushStatus: "pending", pushLeaseUntil: null, pushNextAttemptAt: new Date(Date.now() + 15 * 60 * 1000) } }).catch(() => {});
    console.warn("[WebPush] Delivery could not be completed; code:", error.code || "unknown");
  }
}

function isCategoryEnabled(preferences, category) {
  if (category === "jobs") return preferences.jobAlertsEnabled;
  if (category === "career") return preferences.careerRecommendationsEnabled;
  return true;
}

function normalizeRecurring(rec) {
  if (!rec) return undefined;
  if (typeof rec === "string") {
    const upper = rec.trim().toUpperCase();
    if (["DAILY", "WEEKLY", "MONTHLY", "ONE_TIME"].includes(upper)) {
      return { frequency: upper };
    }
  }
  if (typeof rec === "object" && rec.frequency) {
    const upper = String(rec.frequency).trim().toUpperCase();
    if (["DAILY", "WEEKLY", "MONTHLY", "ONE_TIME"].includes(upper)) {
      return { frequency: upper, cron: rec.cron };
    }
  }
  return undefined;
}

function parseScheduleFromPrompt(prompt = "") {
  const text = String(prompt).toLowerCase();
  let frequency = null;
  let scheduledFor = null;

  if (/\b(?:every\s+day|daily)\b/i.test(text)) {
    frequency = "DAILY";
    scheduledFor = new Date(Date.now() + 24 * 60 * 60 * 1000);
  } else if (/\b(?:every\s+monday|mondays?)\b/i.test(text)) {
    frequency = "WEEKLY";
    const now = new Date();
    const day = now.getUTCDay();
    const diff = (1 + 7 - day) % 7 || 7;
    scheduledFor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff, 9, 0, 0));
  } else if (/\b(?:every\s+week|weekly)\b/i.test(text)) {
    frequency = "WEEKLY";
    scheduledFor = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  } else if (/\b(?:every\s+month|monthly)\b/i.test(text)) {
    frequency = "MONTHLY";
    scheduledFor = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  } else if (/\btomorrow\b/i.test(text)) {
    frequency = "ONE_TIME";
    scheduledFor = new Date(Date.now() + 24 * 60 * 60 * 1000);
  } else {
    const minMatch = text.match(/\bin\s+(\d+)\s*(?:minutes?|mins?)\b/i);
    if (minMatch) {
      const mins = parseInt(minMatch[1], 10);
      frequency = "ONE_TIME";
      scheduledFor = new Date(Date.now() + mins * 60 * 1000);
    }
    const hrMatch = text.match(/\bin\s+(\d+)\s*(?:hours?|hrs?)\b/i);
    if (hrMatch) {
      const hrs = parseInt(hrMatch[1], 10);
      frequency = "ONE_TIME";
      scheduledFor = new Date(Date.now() + hrs * 3600 * 1000);
    }
  }

  return {
    recurring: frequency ? { frequency } : undefined,
    scheduledFor,
  };
}

class NotificationService {
  /**
   * Create a notification or reminder.
   * @param {string} userId - User ID
   * @param {Object} data - Notification fields
   * @returns {Promise<Object>} Created notification document
   */
  async createNotification(userId, data = {}) {
    if (!userId) {
      throw new Error("userId is required to create a notification.");
    }
    if (!data.title || typeof data.title !== "string" || !data.title.trim()) {
      throw new Error("title is required and must be a non-empty string.");
    }
    if (!data.message || typeof data.message !== "string" || !data.message.trim()) {
      throw new Error("message is required and must be a non-empty string.");
    }

    const validTypes = Notification.NOTIFICATION_TYPES;
    const validCategories = Notification.NOTIFICATION_CATEGORIES;
    const type = data.type || "reminder";
    if (!validTypes.includes(type)) throw new Error("Unsupported notification type.");
    const category = data.category || (type === "career_alert" || type === "recommendation" ? "career" : type === "system" ? "system" : type === "job_alert" ? "jobs" : type === "application" ? "applications" : type === "learning" ? "learning" : "tasks");
    if (!validCategories.includes(category)) throw new Error("Unsupported notification category.");
    const priority = data.priority || "normal";
    if (!["low", "normal", "high"].includes(priority)) throw new Error("Unsupported notification priority.");
    const recurring = normalizeRecurring(data.recurring);
    const scheduledFor = data.scheduledFor ? new Date(data.scheduledFor) : null;
    if (scheduledFor && Number.isNaN(scheduledFor.getTime())) throw new Error("scheduledFor must be a valid date.");
    const isScheduledInFuture = scheduledFor && scheduledFor.getTime() > Date.now();
    const initialStatus = isScheduledInFuture ? "pending" : "sent";

    const idempotencyKey = data.idempotencyKey ? String(data.idempotencyKey).trim().slice(0, 200) : undefined;
    if (idempotencyKey) {
      const existing = await Notification.findOne({ userId, idempotencyKey }).lean();
      if (existing) return existing;
    }

    const preferences = await notificationPreferenceService.get(userId).catch(() => ({ ...DEFAULT_PREFERENCES, channels: { ...DEFAULT_PREFERENCES.channels } }));
    if (!isCategoryEnabled(preferences, category)) return { suppressed: true, category };
    const shouldPush = Boolean(webPushService.vapidConfigured() && preferences.channels.webPush && isCategoryEnabled(preferences, category));

    const doc = new Notification({
      userId,
      type,
      category,
      priority,
      idempotencyKey,
      pushStatus: shouldPush ? "pending" : "skipped",
      pushNextAttemptAt: shouldPush ? new Date() : null,
      title: data.title.trim(),
      message: data.message.trim(),
      channel: data.channel || "in_app",
      status: data.status || initialStatus,
      scheduledFor,
      recurring,
      workflowId: data.workflowId || null,
      metadata: data.metadata || {},
    });

    try {
      await doc.save();
    } catch (error) {
      if (error.code === 11000 && idempotencyKey) {
        const existing = await Notification.findOne({ userId, idempotencyKey }).lean();
        if (existing) return existing;
      }
      throw error;
    }

    // If scheduled for future and BullMQ is available, enqueue delayed job
    if (isScheduledInFuture && workflowQueue.isAvailable()) {
      try {
        const delayMs = Math.max(0, scheduledFor.getTime() - Date.now());
        await workflowQueue.enqueue(doc._id.toString(), {
          delayMs,
          priority: 2,
          metadata: { notificationId: doc._id.toString(), type: "scheduled_notification" },
        });
      } catch (_) {
        // Fallback: stored in DB with status pending
      }
    }

    if (!isScheduledInFuture && doc.status === "sent") await deliverPushBestEffort(userId, doc);

    return doc.toObject();
  }

  /**
   * Schedule a reminder or notification.
   */
  async scheduleNotification(userId, data = {}) {
    return this.createNotification(userId, data);
  }

  /**
   * List notifications for a user with optional filtering and pagination.
   */
  async listNotifications(userId, { status, unreadOnly = false, category, limit = 20, page = 1 } = {}) {
    if (!userId) {
      throw new Error("userId is required to list notifications.");
    }

    const preferences = await notificationPreferenceService.get(userId);
    if (!preferences.channels.inApp) return { notifications: [], total: 0, page: 1, limit: Number(limit) || 20, hasMore: false };

    const query = { userId };
    if (category && Notification.NOTIFICATION_CATEGORIES.includes(category)) query.category = category;
    if (unreadOnly) {
      query.status = { $in: ["sent", "pending"] };
      query.readAt = null;
    } else if (status) {
      query.status = status;
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 50);
    const safePage = Math.max(1, Number(page) || 1);
    const skip = (safePage - 1) * safeLimit;

    const [items, total] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Notification.countDocuments(query),
    ]);

    return {
      notifications: items,
      total,
      page: safePage,
      limit: safeLimit,
      hasMore: total > skip + items.length,
    };
  }

  /**
   * Get unread notification count.
   */
  async getUnreadCount(userId) {
    if (!userId) {
      throw new Error("userId is required to get unread count.");
    }
    const preferences = await notificationPreferenceService.get(userId);
    if (!preferences.channels.inApp) return 0;

    return await Notification.countDocuments({
      userId,
      status: { $in: ["sent", "pending"] },
      readAt: null,
    });
  }

  /**
   * Mark a single notification as read.
   */
  async markAsRead(userId, notificationId) {
    if (!userId || !notificationId) {
      throw new Error("userId and notificationId are required.");
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      {
        $set: {
          status: "read",
          readAt: new Date(),
        },
      },
      { new: true }
    );

    if (!updated) {
      throw new Error("Notification not found or unauthorized.");
    }

    return updated.toObject();
  }

  /**
   * Mark all notifications for a user as read.
   */
  async markAllAsRead(userId) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const result = await Notification.updateMany(
      {
        userId,
        readAt: null,
        status: { $in: ["sent", "pending"] },
      },
      {
        $set: {
          status: "read",
          readAt: new Date(),
        },
      }
    );

    return {
      modifiedCount: result.modifiedCount || 0,
    };
  }

  /**
   * Delete or cancel a notification.
   */
  async deleteNotification(userId, notificationId) {
    if (!userId || !notificationId) {
      throw new Error("userId and notificationId are required.");
    }

    const deleted = await Notification.findOneAndDelete({
      _id: notificationId,
      userId,
    });

    if (deleted && workflowQueue.isAvailable()) {
      try {
        await workflowQueue.cancel(notificationId);
      } catch (_) {}
    }

    return Boolean(deleted);
  }

  /**
   * Execute a scheduled notification upon timer or worker invocation.
   * Transitions status to sent, and creates next recurrence if recurring.
   * @param {string} notificationId - Notification ID to execute
   * @returns {Promise<Object>} Execution result
   */
  async executeNotification(notificationId) {
    if (!notificationId) {
      throw new Error("notificationId is required to execute notification.");
    }

    const doc = await Notification.findOneAndUpdate(
      { _id: notificationId, status: "pending", scheduledFor: { $lte: new Date() } },
      { $set: { status: "sent" } },
      { new: true }
    );
    if (!doc) {
      const current = await Notification.findById(notificationId).select("status").lean();
      return { status: current?.status || "not_found", notificationId };
    }

    await deliverPushBestEffort(doc.userId.toString(), doc);

    let nextScheduled = null;
    const rec = doc.recurring?.frequency;

    if (rec && ["DAILY", "WEEKLY", "MONTHLY"].includes(rec)) {
      const baseTime = doc.scheduledFor && doc.scheduledFor.getTime() > Date.now() - 86400000
        ? doc.scheduledFor.getTime()
        : Date.now();

      let nextMs = baseTime;
      if (rec === "DAILY") nextMs += 24 * 60 * 60 * 1000;
      else if (rec === "WEEKLY") nextMs += 7 * 24 * 60 * 60 * 1000;
      else if (rec === "MONTHLY") nextMs += 30 * 24 * 60 * 60 * 1000;

      nextScheduled = await this.createNotification(doc.userId.toString(), {
        type: doc.type,
        title: doc.title,
        message: doc.message,
        channel: doc.channel,
        scheduledFor: new Date(nextMs),
        recurring: doc.recurring,
        metadata: doc.metadata,
        category: doc.category,
        priority: doc.priority,
        idempotencyKey: `${doc._id}:next:${nextMs}`,
      });
    }

    return {
      status: "sent",
      notificationId: doc._id.toString(),
      rescheduled: Boolean(nextScheduled),
      nextNotificationId: nextScheduled ? (nextScheduled._id ? nextScheduled._id.toString() : nextScheduled.id) : null,
    };
  }

  async processDueNotifications({ limit = 100 } = {}) {
    const due = await Notification.find({ status: "pending", scheduledFor: { $lte: new Date() } })
      .sort({ scheduledFor: 1 }).limit(limit).select("_id").lean();
    const results = await Promise.all(due.map(({ _id }) => this.executeNotification(_id.toString())));
    return { processed: results.filter((item) => item.status === "sent").length };
  }

  async processPendingPushNotifications({ limit = 100, now = new Date() } = {}) {
    const due = await Notification.find({
      status: "sent",
      pushStatus: "pending",
      pushNextAttemptAt: { $lte: now },
      $or: [{ pushLeaseUntil: null }, { pushLeaseUntil: { $lte: now } }],
    }).sort({ pushNextAttemptAt: 1 }).limit(limit).select("_id userId").lean();
    await Promise.all(due.map((item) => deliverPushBestEffort(item.userId.toString(), item)));
    return { processed: due.length };
  }
}

const notificationService = new NotificationService();

module.exports = {
  NotificationService,
  notificationService,
  deliverPushBestEffort,
  normalizeRecurring,
  parseScheduleFromPrompt,
};

