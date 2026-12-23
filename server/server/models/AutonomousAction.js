"use strict";

const { randomUUID } = require("crypto");
const mongoose = require("mongoose");

const autonomousActionSchema = new mongoose.Schema({
  actionId: { type: String, required: true, unique: true, default: randomUUID, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  actionType: { type: String, required: true, trim: true, index: true },
  status: { type: String, enum: ["planned", "awaiting_approval", "approved", "executing", "verifying", "completed", "failed", "rejected"], required: true, default: "planned", index: true },
  approvalRequired: { type: Boolean, default: false },
  plan: { type: mongoose.Schema.Types.Mixed, default: {} },
  input: { type: mongoose.Schema.Types.Mixed, default: {} },
  result: { type: mongoose.Schema.Types.Mixed, default: null },
  error: { type: String, default: "" },
  requestedAt: { type: Date, default: Date.now },
  approvedAt: { type: Date, default: null },
  executedAt: { type: Date, default: null },
  verifiedAt: { type: Date, default: null },
}, { timestamps: true });

autonomousActionSchema.index({ userId: 1, createdAt: -1 });
autonomousActionSchema.index({ userId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.AutonomousAction || mongoose.model("AutonomousAction", autonomousActionSchema);
