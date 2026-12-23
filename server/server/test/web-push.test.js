"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");
const pushService = require("../services/notification/webPush.service");
const { notificationPreferenceService } = require("../services/notification/notificationPreference.service");

test("Web Push subscriptions are user-scoped, encrypted, deduplicated, and expired endpoints are removed", async () => {
  const savedEnv = {
    VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  };
  const savedMethods = {
    findOne: PushSubscription.findOne,
    findOneAndUpdate: PushSubscription.findOneAndUpdate,
    find: PushSubscription.find,
    deleteOne: PushSubscription.deleteOne,
  };
  const savedSend = webpush.sendNotification;
  const records = new Map();
  const userA = "user-A";
  const userB = "user-B";
  const endpoint = "https://fcm.googleapis.com/fcm/send/test-device";
  const keys = webpush.generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  process.env.VAPID_SUBJECT = "mailto:push-test@example.com";

  PushSubscription.findOne = (query) => ({
    select: () => ({ lean: async () => records.get(query.endpoint) || null }),
  });
  PushSubscription.findOneAndUpdate = async (query, update) => {
    const current = records.get(query.endpoint) || { _id: `sub-${records.size + 1}`, ...update.$setOnInsert };
    Object.assign(current, update.$set);
    records.set(query.endpoint, current);
    return current;
  };
  PushSubscription.find = (query) => ({ lean: async () => [...records.values()].filter((item) => item.userId === query.userId) });
  PushSubscription.deleteOne = async (query) => {
    const entry = [...records.entries()].find(([, value]) =>
      (query.endpoint ? value.endpoint === query.endpoint : value._id === query._id) && value.userId === query.userId
    );
    if (!entry) return { deletedCount: 0 };
    records.delete(entry[0]);
    return { deletedCount: 1 };
  };

  try {
    const subscription = { endpoint, keys: { p256dh: "test-p256dh-key", auth: "test-auth-key" }, expirationTime: null };
    await pushService.register(userA, { subscription }, "test browser");
    await pushService.register(userA, { subscription }, "test browser");
    assert.equal(records.size, 1, "Registering the same device twice updates one subscription");
    const stored = records.get(endpoint);
    assert.ok(stored.encryptedKeys?.value, "Subscription secrets are encrypted at rest");
    assert.equal(stored.keys, undefined, "Raw subscription secrets are not persisted");
    await assert.rejects(() => pushService.register(userB, { subscription }), { statusCode: 409 });
    assert.deepEqual(await pushService.remove(userB, endpoint), { removed: false }, "A different user cannot remove the subscription");
    const secondEndpoint = "https://fcm.googleapis.com/fcm/send/second-device";
    await pushService.register(userA, {
      subscription: { ...subscription, endpoint: secondEndpoint, keys: { p256dh: "device-two-key", auth: "device-two-auth" } },
    });
    assert.equal(records.size, 2, "One account can register multiple devices");

    const payloads = [];
    webpush.sendNotification = async (_sub, data) => { payloads.push(JSON.parse(data)); };
    const delivery = await pushService.deliver(userA, {
      _id: "notification-1",
      title: "Private task title",
      message: "Private task details",
      metadata: { route: "/notes" },
    });
    assert.equal(delivery.sent, 2, "Notifications are sent to each of the user's registered devices");
    assert.deepEqual(payloads[0], { notificationId: "notification-1", path: "/notes" });
    assert.equal(JSON.stringify(payloads).includes("Private"), false, "Push body excludes private notification content");

    webpush.sendNotification = async () => { const err = new Error("expired"); err.statusCode = 410; throw err; };
    await pushService.deliver(userA, { _id: "notification-2", metadata: {} });
    assert.equal(records.size, 0, "Expired push endpoints are deleted");
    await pushService.register(userA, { subscription: { ...subscription, endpoint: secondEndpoint } });
    assert.deepEqual(await pushService.remove(userA, secondEndpoint), { removed: true }, "Logout can remove this device's subscription");
    assert.equal(records.size, 0);
  } finally {
    Object.assign(process.env, Object.fromEntries(Object.entries(savedEnv).filter(([, value]) => value !== undefined)));
    for (const [key, value] of Object.entries(savedEnv)) if (value === undefined) delete process.env[key];
    Object.assign(PushSubscription, savedMethods);
    webpush.sendNotification = savedSend;
  }
});

test("Web Push rejects non-HTTPS and non-browser push endpoints", async () => {
  const saved = [process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY, process.env.VAPID_SUBJECT];
  const keys = webpush.generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  process.env.VAPID_SUBJECT = "mailto:push-test@example.com";
  try {
    await assert.rejects(() => pushService.register("user-A", {
      subscription: { endpoint: "http://localhost/push", keys: { p256dh: "a", auth: "b" } },
    }), { statusCode: 400 });
  } finally {
    ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"].forEach((name, index) => {
      if (saved[index] === undefined) delete process.env[name]; else process.env[name] = saved[index];
    });
  }
});

test("Push subscription endpoints remain behind notification authentication", () => {
  const router = require("../routes/notificationRoutes");
  assert.ok(router.stack.some((layer) => layer.name === "protect"), "All push routes inherit the router-wide protect middleware");
});

test("Web Push respects category, channel, and quiet-hour preferences", async () => {
  const savedEnv = [process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY, process.env.VAPID_SUBJECT];
  const originalGet = notificationPreferenceService.get;
  const originalFind = PushSubscription.find;
  const originalSend = webpush.sendNotification;
  const keys = webpush.generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  process.env.VAPID_SUBJECT = "mailto:push-test@example.com";
  let sent = 0;
  PushSubscription.find = () => ({ lean: async () => [{ _id: "device", endpoint: "https://fcm.googleapis.com/fcm/send/device", encryptedKeys: { iv: "", tag: "", value: "" } }] });
  webpush.sendNotification = async () => { sent += 1; };
  try {
    notificationPreferenceService.get = async () => ({ channels: { webPush: true }, jobAlertsEnabled: false, careerRecommendationsEnabled: true, quietHours: { enabled: false } });
    assert.equal((await pushService.deliver("user", { category: "jobs" })).skipped, "category_disabled");
    notificationPreferenceService.get = async () => ({ channels: { webPush: false }, jobAlertsEnabled: true, careerRecommendationsEnabled: true, quietHours: { enabled: false } });
    assert.equal((await pushService.deliver("user", { category: "tasks" })).skipped, "push_disabled");
    notificationPreferenceService.get = async () => ({ channels: { webPush: true }, jobAlertsEnabled: true, careerRecommendationsEnabled: true, quietHours: { enabled: true, start: "00:00", end: "00:00", timezone: "UTC" } });
    assert.equal((await pushService.deliver("user", { category: "tasks" })).skipped, "quiet_hours");
    assert.equal(sent, 0);
  } finally {
    notificationPreferenceService.get = originalGet;
    PushSubscription.find = originalFind;
    webpush.sendNotification = originalSend;
    ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"].forEach((name, index) => {
      if (savedEnv[index] === undefined) delete process.env[name]; else process.env[name] = savedEnv[index];
    });
  }
});
