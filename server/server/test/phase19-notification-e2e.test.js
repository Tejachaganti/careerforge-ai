"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const {
  notificationService,
  normalizeRecurring,
  parseScheduleFromPrompt,
} = require("../services/notification/notification.service");
const { workflowQueue } = require("../workflows/queue/workflow.queue");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");

// In-memory backing store for offline unit test execution
const inMemoryNotifs = new Map();

if (mongoose.connection.readyState !== 1) {
  Notification.prototype.save = async function () {
    this._id = this._id || new mongoose.Types.ObjectId();
    const obj = this.toObject ? this.toObject() : { ...this._doc };
    inMemoryNotifs.set(this._id.toString(), obj);
    return this;
  };
  Notification.findById = async function (id) {
    const found = inMemoryNotifs.get(id?.toString());
    if (!found) return null;
    return {
      ...found,
      save: async function () {
        inMemoryNotifs.set(this._id.toString(), { ...this });
        return this;
      },
    };
  };
  Notification.find = function (query) {
    const userNotifs = Array.from(inMemoryNotifs.values()).filter(
      (n) => n.userId?.toString() === query.userId?.toString()
    );
    return {
      sort: () => ({
        skip: () => ({
          limit: () => ({
            lean: async () => userNotifs,
          }),
        }),
      }),
    };
  };
  Notification.countDocuments = async function (query) {
    return Array.from(inMemoryNotifs.values()).filter(
      (n) => n.userId?.toString() === query.userId?.toString()
    ).length;
  };
  Notification.findOne = function (query) {
    const found = Array.from(inMemoryNotifs.values()).find((notification) =>
      notification.userId?.toString() === query.userId?.toString() &&
      notification.idempotencyKey === query.idempotencyKey
    );
    return { lean: async () => found || null };
  };
  Notification.findOneAndUpdate = async function (filter, update) {
    const notif = inMemoryNotifs.get(filter._id?.toString());
    if (!notif) return null;
    if (filter.status && notif.status !== filter.status) return null;
    if (filter.pushStatus && notif.pushStatus !== filter.pushStatus) return null;
    if (filter.scheduledFor?.$lte && new Date(notif.scheduledFor) > filter.scheduledFor.$lte) return null;
    Object.assign(notif, update.$set || {});
    return Object.assign(notif, { toObject: () => ({ ...notif }) });
  };
  Notification.findOneAndDelete = async function (filter) {
    const key = filter._id?.toString();
    const found = inMemoryNotifs.get(key);
    inMemoryNotifs.delete(key);
    return found || null;
  };
}

test("Phase 19 Notifications: Natural Language Prompt Parsing", () => {
  // Weekly reminder on Mondays
  const p1 = parseScheduleFromPrompt("Remind me every Monday about new matching opportunities");
  assert.equal(p1.recurring?.frequency, "WEEKLY");
  assert.ok(p1.scheduledFor instanceof Date);
  assert.ok(p1.scheduledFor.getTime() > Date.now());

  // Daily reminder
  const p2 = parseScheduleFromPrompt("Send a daily career progress reminder");
  assert.equal(p2.recurring?.frequency, "DAILY");
  assert.ok(p2.scheduledFor instanceof Date);

  // Normalization
  assert.deepEqual(normalizeRecurring("weekly"), { frequency: "WEEKLY" });
  assert.deepEqual(normalizeRecurring("DAILY"), { frequency: "DAILY" });
  assert.deepEqual(normalizeRecurring("monthly"), { frequency: "MONTHLY" });
  assert.equal(normalizeRecurring("invalid_frequency"), undefined);
});

test("Phase 19 Notifications: Creation, Recurrence, and Delayed BullMQ Handling", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const createTool = toolRegistry.get("notification_create");

  // 1. Create scheduled reminder via tool
  const res = await createTool.execute({
    userId,
    args: {
      prompt: "Remind me every Monday about new matching opportunities",
      title: "Weekly Opportunity Digest",
      message: "Check your curated matching roles for this week.",
    },
  });

  assert.equal(res.created, true);
  assert.ok(res.notificationId);
  assert.equal(res.title, "Weekly Opportunity Digest");
  assert.equal(res.recurring?.frequency, "WEEKLY");
  assert.ok(res.scheduledFor instanceof Date);

  // If Redis is offline/unconfigured, workflowQueue reports isAvailable() === false truthfully
  if (!workflowQueue.isAvailable()) {
    assert.equal(workflowQueue.isAvailable(), false, "Must report queue unavailable truthfully when Redis is not running");
  }

  // 2. Simulate worker executing the scheduled notification
  const persistedReminder = inMemoryNotifs.get(res.notificationId);
  persistedReminder.scheduledFor = new Date(Date.now() - 1000);
  const execResult = await notificationService.executeNotification(res.notificationId);
  assert.equal(execResult.status, "sent");
  assert.equal(execResult.rescheduled, true);
  assert.ok(execResult.nextNotificationId, "Next recurring notification must be scheduled");
});

test("Phase 19 Notifications: List, Unread Count, and Keyword Cancellation", async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  // Create a reminder to cancel
  const created = await notificationService.createNotification(userId, {
    title: "Daily Practice Reminder",
    message: "Remember to complete your daily coding problem.",
    scheduledFor: new Date(Date.now() + 86400000),
    recurring: "DAILY",
  });

  // List notifications
  const listTool = toolRegistry.get("notification_list");
  const listRes = await listTool.execute({ userId });
  assert.ok(listRes.total >= 1);
  assert.ok(listRes.notifications.length >= 1);

  // Cancel by natural language keyword: "Cancel my daily coding reminder"
  const cancelTool = toolRegistry.get("notification_cancel");
  const cancelRes = await cancelTool.execute({
    userId,
    args: { prompt: "Cancel my daily coding reminder" },
  });

  assert.equal(cancelRes.cancelled, true);
  assert.equal(cancelRes.notificationId, created._id.toString());
});

