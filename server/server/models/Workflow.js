"use strict";

const mongoose = require("mongoose");
const { WORKFLOW_TEMPLATES } = require("../workflows/workflow.registry");

const WORKFLOW_TYPES = Object.freeze([...Object.keys(WORKFLOW_TEMPLATES), "custom"]);

const stepSchema = new mongoose.Schema(
  {
    stepId: { type: String, required: true },
    name: { type: String, required: true },
    tool: { type: String, required: true },
    agent: { type: String, required: true },
    params: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed", "skipped", "awaiting_approval"],
      default: "pending",
    },
    requiresApproval: { type: Boolean, default: false },
    sideEffect: {
      type: String,
      enum: ["read_only", "draft", "approval_required", "state_update"],
      default: "read_only",
    },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    backoffMs: { type: Number, default: 1000 },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    provenance: { type: mongoose.Schema.Types.Mixed, default: null },
    error: {
      message: { type: String },
      stack: { type: String },
      code: { type: String },
      at: { type: Date },
    },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  { _id: false }
);

const approvalDetailsSchema = new mongoose.Schema(
  {
    stepId: { type: String },
    action: { type: String },
    prompt: { type: String },
    data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    requestedAt: { type: Date },
    respondedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rejectionReason: { type: String },
  },
  { _id: false }
);

const workflowSchema = new mongoose.Schema(
  {
    workflowId: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: WORKFLOW_TYPES,
    },
    status: {
      type: String,
      required: true,
      enum: [
        "pending",
        "queued",
        "running",
        "awaiting_approval",
        "paused",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },
    input: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    output: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    steps: { type: [stepSchema], default: [] },
    currentStepIndex: { type: Number, default: 0 },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    requiresApproval: { type: Boolean, default: false },
    approvalDetails: { type: approvalDetailsSchema, default: null },
    error: {
      message: { type: String },
      stepId: { type: String },
      stack: { type: String },
      failedAt: { type: Date },
    },
    idempotencyKey: { type: String, sparse: true, index: true },
    queueJobId: { type: String },
    workerId: { type: String },
    heartbeatAt: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    pausedAt: { type: Date },
    scheduledAt: { type: Date, default: null, index: true },
    enabled: { type: Boolean, default: true, index: true },
    tags: { type: [String], default: [] },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  {
    timestamps: true,
    collection: "workflows",
  }
);

// Indexes
workflowSchema.index({ userId: 1, status: 1 });
workflowSchema.index({ userId: 1, type: 1 });
workflowSchema.index({ userId: 1, createdAt: -1 });
workflowSchema.index({ status: 1, heartbeatAt: 1 });
workflowSchema.index({ status: 1, scheduledAt: 1 });
workflowSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, sparse: true }
);

module.exports = mongoose.models.Workflow || mongoose.model("Workflow", workflowSchema);

