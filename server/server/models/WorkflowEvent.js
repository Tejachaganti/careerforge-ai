"use strict";

const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const EVENT_TYPES = [
  "workflow.created",
  "workflow.queued",
  "workflow.started",
  "workflow.step.started",
  "workflow.step.completed",
  "workflow.step.failed",
  "workflow.step.retrying",
  "workflow.approval.required",
  "workflow.approved",
  "workflow.rejected",
  "workflow.paused",
  "workflow.resumed",
  "workflow.cancelled",
  "workflow.completed",
  "workflow.failed",
  "workflow.recovered",
];

const workflowEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      default: () => `evt_${randomUUID()}`,
    },
    workflowId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: EVENT_TYPES,
    },
    stepId: { type: String, default: null },
    payload: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: false,
    collection: "workflow_events",
  }
);

workflowEventSchema.index({ workflowId: 1, createdAt: 1 });
workflowEventSchema.index({ userId: 1, createdAt: -1 });

/**
 * Recursively scrub sensitive keys and secret patterns from an object or array before logging/persisting.
 */
function scrubString(val) {
  if (typeof val !== "string") return val;
  return val
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]")
    .replace(/\bsk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{12,}\b/gi, "[REDACTED_KEY]");
}

function scrubSecrets(obj) {
  if (typeof obj === "string") return scrubString(obj);
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj.map(scrubSecrets);
  }
  const scrubbed = {};
  const sensitiveRegex = /password|token|secret|auth|api_?key|bearer|credentials|jwt|resume_?text|extracted_?text/i;

  for (const [key, val] of Object.entries(obj)) {
    if (sensitiveRegex.test(key)) {
      scrubbed[key] = "[REDACTED]";
    } else if (typeof val === "string") {
      scrubbed[key] = scrubString(val);
    } else if (val && typeof val === "object") {
      scrubbed[key] = scrubSecrets(val);
    } else {
      scrubbed[key] = val;
    }
  }
  return scrubbed;
}

/**
 * Static record method that sanitizes payload and creates the event document.
 */
workflowEventSchema.statics.record = async function (eventData) {
  const sanitizedPayload = scrubSecrets(eventData.payload || {});
  const sanitizedMetadata = scrubSecrets(eventData.metadata || {});

  const data = {
    eventId: eventData.eventId || `evt_${randomUUID()}`,
    workflowId: eventData.workflowId,
    userId: eventData.userId,
    type: eventData.type,
    stepId: eventData.stepId || null,
    payload: sanitizedPayload,
    metadata: sanitizedMetadata,
    createdAt: eventData.createdAt || new Date(),
  };

  if (mongoose.connection.readyState !== 1) {
    return new this(data);
  }

  return this.create(data);
};

workflowEventSchema.statics.EVENT_TYPES = EVENT_TYPES;

module.exports = mongoose.models.WorkflowEvent || mongoose.model("WorkflowEvent", workflowEventSchema);
