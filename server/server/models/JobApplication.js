"use strict";

const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    jobId: {
      type: String,
      required: true,
    },

    job: {
      title: {
        type: String,
        default: "",
      },

      company: {
        type: String,
        default: "",
      },

      location: {
        type: String,
        default: "",
      },

      url: {
        type: String,
        default: "",
      },
    },

    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resume",
      default: null,
    },

    analysis: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    match: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    application: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    status: {
      type: String,
      enum: [
        "draft",
        "ready_for_review",
        "approved",
        "submission_pending",
        "submitted",
        "submission_failed",
        "submission_unsupported",
        "under_review",
        "interview",
        "offer",
        "rejected",
        "withdrawn",
      ],
      default: "draft",
      index: true,
    },

    submissionProvider: {
      type: String,
      default: null,
    },

    submissionDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    submittedAt: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

applicationSchema.index({
  userId: 1,
  jobId: 1,
}, { unique: true });

module.exports = mongoose.model(
  "JobApplication",
  applicationSchema
);
