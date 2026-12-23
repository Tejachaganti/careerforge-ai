"use strict";

const mongoose = require("mongoose");

const testResultSchema = new mongoose.Schema(
  {
    testCaseIndex: {
      type: Number,
      required: true,
    },

    passed: {
      type: Boolean,
      default: false,
    },

    input: {
      type: String,
      default: "",
    },

    expectedOutput: {
      type: String,
      default: "",
    },

    actualOutput: {
      type: String,
      default: "",
    },

    executionTimeMs: {
      type: Number,
      default: null,
    },

    error: {
      type: String,
      default: "",
    },
  },
  {
    _id: false,
  }
);

const codingSubmissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    problemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CodingProblem",
      required: true,
      index: true,
    },

    language: {
      type: String,
      required: true,
      trim: true,
    },

    sourceCode: {
      type: String,
      required: true,
    },

    executionMode: {
      type: String,
      enum: ["run", "submit"],
      default: "submit",
      index: true,
    },

    status: {
      type: String,
      enum: [
        "queued",
        "running",
        "accepted",
        "wrong_answer",
        "compile_error",
        "runtime_error",
        "time_limit",
        "memory_limit",
        "system_error",
      ],
      default: "queued",
      index: true,
    },

    totalTests: {
      type: Number,
      default: 0,
    },

    passedTests: {
      type: Number,
      default: 0,
    },

    failedTests: {
      type: Number,
      default: 0,
    },

    score: {
      type: Number,
      default: 0,
    },

    executionTimeMs: {
      type: Number,
      default: null,
    },

    memoryUsedMb: {
      type: Number,
      default: null,
    },

    testResults: {
      type: [testResultSchema],
      default: [],
    },

    aiReview: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    submittedAt: {
      type: Date,
      default: Date.now,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

codingSubmissionSchema.index({
  userId: 1,
  createdAt: -1,
});

codingSubmissionSchema.index({
  userId: 1,
  problemId: 1,
  createdAt: -1,
});

module.exports =
  mongoose.models.CodingSubmission ||
  mongoose.model(
    "CodingSubmission",
    codingSubmissionSchema
  );
