"use strict";

const mongoose = require("mongoose");
const { Schema } = mongoose;

const criteriaSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  keywords: { type: [String], default: [] },
  skills: { type: [String], default: [] },
  location: { type: String, default: "", trim: true, maxlength: 100 },
  workMode: { type: String, enum: ["all", "remote", "hybrid", "onsite"], default: "all" },
  experienceLevel: { type: String, enum: ["all", "entry", "mid", "senior"], default: "all" },
  employmentType: { type: String, enum: ["all", "full_time", "part_time", "contract", "permanent"], default: "all" },
  minMatchScore: { type: Number, min: 0, max: 100, default: null },
}, { _id: false });

const savedJobAlertSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  criteria: { type: criteriaSchema, required: true },
  frequency: { type: String, enum: ["daily", "weekly"], default: "daily" },
  status: { type: String, enum: ["active", "paused"], default: "active", index: true },
  lastCheckedAt: { type: Date, default: null },
  nextCheckAt: { type: Date, default: Date.now, index: true },
  checkLeaseUntil: { type: Date, default: null },
  lastError: { type: String, default: "", maxlength: 300 },
  seenJobs: [{ jobId: { type: String, required: true }, seenAt: { type: Date, default: Date.now } }],
}, { timestamps: true });

savedJobAlertSchema.index({ userId: 1, status: 1, nextCheckAt: 1 });

module.exports = mongoose.models.SavedJobAlert || mongoose.model("SavedJobAlert", savedJobAlertSchema);
