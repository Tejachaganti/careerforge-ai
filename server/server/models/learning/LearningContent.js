"use strict";

const mongoose = require("mongoose");

const learningContentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    skill: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    sourceType: {
      type: String,
      enum: [
        "youtube",
        "web",
        "document",
        "text",
      ],
      required: true,
    },

    sourceUrl: {
      type: String,
      default: null,
      trim: true,
    },

    title: {
      type: String,
      default: "",
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    transcript: {
      type: String,
      default: "",
    },

    transcriptLanguage: {
      type: String,
      default: null,
    },

    durationSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    segments: [
      {
        text: {
          type: String,
          default: "",
        },
        start: {
          type: Number,
          default: 0,
        },
        duration: {
          type: Number,
          default: 0,
        },
      },
    ],

    summary: {
      type: String,
      default: "",
    },

    structuredSummary: {
      overview: {
        type: String,
        default: "",
      },
      keyPoints: [{
        type: String,
      }],
      concepts: [{
        type: String,
      }],
      takeaways: [{
        type: String,
      }],
      topics: [{
        type: String,
      }],
    },

    processingStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
      ],
      default: "pending",
      index: true,
    },

    processingError: {
      type: String,
      default: null,
    },

    chunkCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },

    processedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

learningContentSchema.index({
  userId: 1,
  skill: 1,
});

learningContentSchema.index({
  userId: 1,
  sourceUrl: 1,
});

module.exports =
  mongoose.model(
    "LearningContent",
    learningContentSchema
  );