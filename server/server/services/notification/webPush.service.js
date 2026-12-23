"use strict";

const webpush = require("web-push");
const PushSubscription = require("../../models/PushSubscription");
const crypto = require("crypto");
const { notificationPreferenceService, isQuietHours, nextQuietEnd } = require("./notificationPreference.service");

const PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "web.push.apple.com"];

const vapidPublicKey = () => String(process.env.VAPID_PUBLIC_KEY || "").trim();
const vapidConfigured = () => Boolean(vapidPublicKey() && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);

function configure() {
  if (!vapidConfigured()) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT, vapidPublicKey(), process.env.VAPID_PRIVATE_KEY);
  return true;
}

function encryptKeys(keys) {
  const key = crypto.createHash("sha256").update(process.env.VAPID_PRIVATE_KEY).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const value = Buffer.concat([cipher.update(JSON.stringify(keys), "utf8"), cipher.final()]);
  return { iv: iv.toString("base64url"), tag: cipher.getAuthTag().toString("base64url"), value: value.toString("base64url") };
}

function decryptKeys(encrypted) {
  const key = crypto.createHash("sha256").update(process.env.VAPID_PRIVATE_KEY).digest();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(encrypted.iv, "base64url"));
  decipher.setAuthTag(Buffer.from(encrypted.tag, "base64url"));
  const value = Buffer.concat([decipher.update(Buffer.from(encrypted.value, "base64url")), decipher.final()]);
  return JSON.parse(value.toString("utf8"));
}

function validateEndpoint(value) {
  let parsed;
  try { parsed = new URL(value); } catch { throw Object.assign(new Error("Invalid push endpoint."), { statusCode: 400 }); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.hostname === "localhost" || parsed.hostname.endsWith(".localhost")) {
    throw Object.assign(new Error("Push endpoint must be a public HTTPS endpoint."), { statusCode: 400 });
  }
  if (!PUSH_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))) {
    throw Object.assign(new Error("Push endpoint host is not supported."), { statusCode: 400 });
  }
}

async function register(userId, input, userAgent = "") {
  if (!vapidConfigured()) throw Object.assign(new Error("Browser push is not configured on this server."), { statusCode: 503 });
  const subscription = input?.subscription;
  if (!subscription || typeof subscription.endpoint !== "string" || subscription.endpoint.length > 2048 ||
      typeof subscription.keys?.p256dh !== "string" || typeof subscription.keys?.auth !== "string" ||
      subscription.keys.p256dh.length > 256 || subscription.keys.auth.length > 256) {
    throw Object.assign(new Error("A valid browser push subscription is required."), { statusCode: 400 });
  }
  validateEndpoint(subscription.endpoint);
  const expirationTime = subscription.expirationTime ? new Date(subscription.expirationTime) : null;
  if (expirationTime && Number.isNaN(expirationTime.getTime())) throw Object.assign(new Error("Invalid subscription expiration time."), { statusCode: 400 });

  const existing = await PushSubscription.findOne({ endpoint: subscription.endpoint }).select("userId").lean();
  if (existing && existing.userId.toString() !== userId.toString()) {
    throw Object.assign(new Error("This browser subscription belongs to another account. Disable push there first."), { statusCode: 409 });
  }
  await PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint, userId },
    { $set: { encryptedKeys: encryptKeys({ p256dh: subscription.keys.p256dh, auth: subscription.keys.auth }), expirationTime, userAgent: String(userAgent).slice(0, 512), updatedAt: new Date() }, $setOnInsert: { userId, endpoint: subscription.endpoint } },
    { upsert: true, new: true, runValidators: true }
  );
  return { enabled: true };
}

async function remove(userId, endpoint) {
  if (typeof endpoint !== "string" || endpoint.length > 2048) throw Object.assign(new Error("A valid push endpoint is required."), { statusCode: 400 });
  const result = await PushSubscription.deleteOne({ userId, endpoint });
  return { removed: result.deletedCount > 0 };
}

async function removeAll(userId) {
  const result = await PushSubscription.deleteMany({ userId });
  return { removed: result.deletedCount || 0 };
}

function safePath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value.slice(0, 512);
}

async function deliver(userId, notification) {
  if (!configure()) return { sent: 0, skipped: "not_configured" };
  const preferences = await notificationPreferenceService.get(userId);
  if (!preferences.channels.webPush) return { sent: 0, skipped: "push_disabled" };
  if (notification.category === "jobs" && !preferences.jobAlertsEnabled) return { sent: 0, skipped: "category_disabled" };
  if (notification.category === "career" && !preferences.careerRecommendationsEnabled) return { sent: 0, skipped: "category_disabled" };
  if (isQuietHours(preferences)) return { sent: 0, skipped: "quiet_hours", retryAt: nextQuietEnd(preferences) };
  const subscriptions = await PushSubscription.find({ userId }).lean();
  if (!subscriptions.length) return { sent: 0, skipped: "no_subscriptions" };
  let sent = 0;
  await Promise.all(subscriptions.map(async (stored) => {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await webpush.sendNotification(
          { endpoint: stored.endpoint, keys: decryptKeys(stored.encryptedKeys), expirationTime: stored.expirationTime?.getTime() || null },
          JSON.stringify({ notificationId: String(notification._id), path: safePath(notification.metadata?.route || notification.metadata?.path) }),
          { TTL: 86400, urgency: notification.priority === "high" ? "high" : "normal" }
        );
        sent += 1;
        return;
      } catch (error) {
        lastError = error;
        if ([404, 410].includes(error.statusCode) || (error.statusCode && error.statusCode < 500 && error.statusCode !== 429) || attempt === 2) break;
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
    const error = lastError;
    if (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: stored._id, userId }).catch(() => {});
      } else {
        console.warn("[WebPush] Delivery failed; status:", Number(error.statusCode) || "unknown");
      }
    }
  }));
  return { sent };
}

module.exports = { vapidPublicKey, vapidConfigured, register, remove, removeAll, deliver };
