"use strict";

const mongoose = require("mongoose");

const notificationPreferenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  jobAlertsEnabled: { type: Boolean, default: true },
  careerRecommendationsEnabled: { type: Boolean, default: true },
  channels: {
    inApp: { type: Boolean, default: true },
    webPush: { type: Boolean, default: true },
  },
  jobAlertFrequency: { type: String, enum: ["daily", "weekly"], default: "daily" },
  quietHours: {
    enabled: { type: Boolean, default: false },
    start: { type: String, default: "22:00" },
    end: { type: String, default: "08:00" },
    timezone: { type: String, default: "UTC" },
  },
}, { timestamps: true });

module.exports = mongoose.models.NotificationPreference || mongoose.model("NotificationPreference", notificationPreferenceSchema);
