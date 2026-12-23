"use strict";

const mongoose = require("mongoose");
const { Schema } = mongoose;

const NOTIFICATION_TYPES = Object.freeze([
  "reminder",
  "career_alert",
  "workflow_digest",
  "system",
  "job_alert",
  "recommendation",
  "application",
  "learning",
]);

const NOTIFICATION_CATEGORIES = Object.freeze([
  "jobs", "career", "tasks", "applications", "learning", "system",
]);

const NOTIFICATION_CHANNELS = Object.freeze([
  "in_app",
  "email",
]);

const NOTIFICATION_STATUSES = Object.freeze([
  "pending",
  "sent",
  "read",
  "cancelled",
]);

const notificationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      default: "reminder",
    },
    category: {
      type: String,
      enum: NOTIFICATION_CATEGORIES,
      default: "tasks",
      index: true,
    },
    priority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },
    idempotencyKey: {
      type: String,
      maxlength: 200,
      default: undefined,
    },
    pushStatus: {
      type: String,
      enum: ["pending", "sending", "sent", "skipped"],
      default: "skipped",
    },
    pushNextAttemptAt: { type: Date, default: null },
    pushLeaseUntil: { type: Date, default: null },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    channel: {
      type: String,
      enum: NOTIFICATION_CHANNELS,
      default: "in_app",
    },
    status: {
      type: String,
      enum: NOTIFICATION_STATUSES,
      default: "pending",
    },
    scheduledFor: {
      type: Date,
      default: null,
    },
    recurring: {
      frequency: {
        type: String,
        enum: ["DAILY", "WEEKLY", "MONTHLY", "ONE_TIME"],
      },
      cron: {
        type: String,
      },
    },
    workflowId: {
      type: String,
      default: null,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ userId: 1, status: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

notificationSchema.statics.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
notificationSchema.statics.NOTIFICATION_CATEGORIES = NOTIFICATION_CATEGORIES;
notificationSchema.statics.NOTIFICATION_CHANNELS = NOTIFICATION_CHANNELS;
notificationSchema.statics.NOTIFICATION_STATUSES = NOTIFICATION_STATUSES;

const Notification = mongoose.model("Notification", notificationSchema);

module.exports = Notification;

