"use strict";

const NotificationPreference = require("../../models/NotificationPreference");
const mongoose = require("mongoose");

const DEFAULT_PREFERENCES = Object.freeze({
  jobAlertsEnabled: true,
  careerRecommendationsEnabled: true,
  channels: { inApp: true, webPush: true },
  jobAlertFrequency: "daily",
  quietHours: { enabled: false, start: "22:00", end: "08:00", timezone: "UTC" },
});

function validTime(value) { return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }

function validateTimezone(value) {
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(); return true; }
  catch { return false; }
}

function isQuietHours(preferences, date = new Date()) {
  const quiet = preferences?.quietHours;
  if (!quiet?.enabled) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: quiet.timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const local = Number(parts.find((part) => part.type === "hour")?.value || 0) * 60 + Number(parts.find((part) => part.type === "minute")?.value || 0);
  const start = Number(quiet.start.slice(0, 2)) * 60 + Number(quiet.start.slice(3));
  const end = Number(quiet.end.slice(0, 2)) * 60 + Number(quiet.end.slice(3));
  if (start === end) return true;
  return start < end ? local >= start && local < end : local >= start || local < end;
}

function nextQuietEnd(preferences, date = new Date()) {
  const next = new Date(date.getTime());
  next.setSeconds(0, 0);
  for (let minute = 0; minute <= 26 * 60; minute += 1) {
    next.setTime(next.getTime() + 60 * 1000);
    if (!isQuietHours(preferences, next)) return next;
  }
  return new Date(date.getTime() + 24 * 60 * 60 * 1000);
}

class NotificationPreferenceService {
  async get(userId) {
    if (!userId) throw new Error("userId is required.");
    if (mongoose.connection.readyState !== 1) return { ...DEFAULT_PREFERENCES, channels: { ...DEFAULT_PREFERENCES.channels }, quietHours: { ...DEFAULT_PREFERENCES.quietHours } };
    const stored = await NotificationPreference.findOne({ userId }).lean();
    return stored ? {
      ...DEFAULT_PREFERENCES,
      ...stored,
      channels: { ...DEFAULT_PREFERENCES.channels, ...(stored.channels || {}) },
      quietHours: { ...DEFAULT_PREFERENCES.quietHours, ...(stored.quietHours || {}) },
    } : { ...DEFAULT_PREFERENCES, channels: { ...DEFAULT_PREFERENCES.channels }, quietHours: { ...DEFAULT_PREFERENCES.quietHours } };
  }

  async update(userId, input = {}) {
    const current = await this.get(userId);
    const next = { ...current };
    for (const key of ["jobAlertsEnabled", "careerRecommendationsEnabled"]) {
      if (input[key] !== undefined) {
        if (typeof input[key] !== "boolean") throw Object.assign(new Error(`${key} must be a boolean.`), { statusCode: 400 });
        next[key] = input[key];
      }
    }
    if (input.channels !== undefined) {
      for (const key of ["inApp", "webPush"]) {
        if (input.channels[key] !== undefined) {
          if (typeof input.channels[key] !== "boolean") throw Object.assign(new Error(`channels.${key} must be a boolean.`), { statusCode: 400 });
          next.channels[key] = input.channels[key];
        }
      }
    }
    if (input.jobAlertFrequency !== undefined) {
      if (!["daily", "weekly"].includes(input.jobAlertFrequency)) throw Object.assign(new Error("jobAlertFrequency must be daily or weekly."), { statusCode: 400 });
      next.jobAlertFrequency = input.jobAlertFrequency;
    }
    if (input.quietHours !== undefined) {
      const quiet = { ...next.quietHours, ...input.quietHours };
      if (typeof quiet.enabled !== "boolean" || !validTime(quiet.start) || !validTime(quiet.end) || !validateTimezone(quiet.timezone)) {
        throw Object.assign(new Error("Quiet hours need valid times and an IANA timezone."), { statusCode: 400 });
      }
      next.quietHours = quiet;
    }
    const saved = await NotificationPreference.findOneAndUpdate(
      { userId },
      { $set: { ...next, userId } },
      { upsert: true, new: true, runValidators: true }
    ).lean();
    return { ...DEFAULT_PREFERENCES, ...saved, channels: { ...DEFAULT_PREFERENCES.channels, ...saved.channels }, quietHours: { ...DEFAULT_PREFERENCES.quietHours, ...saved.quietHours } };
  }
}

module.exports = { NotificationPreferenceService, notificationPreferenceService: new NotificationPreferenceService(), isQuietHours, nextQuietEnd, DEFAULT_PREFERENCES };
