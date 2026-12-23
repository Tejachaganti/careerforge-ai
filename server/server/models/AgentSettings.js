"use strict";

const mongoose = require("mongoose");

const agentSettingsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    autonomyLevel: {
      type: String,
      enum: ["manual", "assisted", "autonomous"],
      default: "assisted",
    },
    maxApplicationsPerDay: {
      type: Number,
      default: 5,
      min: 1,
      max: 50,
    },
    minMatchScore: {
      type: Number,
      default: 70,
      min: 0,
      max: 100,
    },
    permissions: {
      type: Map,
      of: {
        type: String,
        enum: ["ALLOWED", "APPROVAL_REQUIRED", "DISABLED"],
      },
      default: {
        find_jobs: "ALLOWED",
        filter_jobs: "ALLOWED",
        save_jobs: "ALLOWED",
        prepare_applications: "APPROVAL_REQUIRED",
        submit_applications: "APPROVAL_REQUIRED",
        update_resume: "APPROVAL_REQUIRED",
        create_learning_plans: "ALLOWED",
        start_practice_sessions: "ALLOWED",
        send_notifications: "ALLOWED",
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports =
  mongoose.models.AgentSettings ||
  mongoose.model("AgentSettings", agentSettingsSchema);
