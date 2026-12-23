"use strict";

const mongoose = require("mongoose");

const INTERVIEW_TYPES = [
  "technical",
  "behavioral",
  "hr",
  "mixed",
];

const DIFFICULTIES = [
  "easy",
  "medium",
  "hard",
];

const INTERVIEW_STATUSES = [
  "created",
  "in_progress",
  "completed",
  "abandoned",
];

const questionSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true,
    },

    question: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      default: "general",
      trim: true,
    },

    difficulty: {
      type: String,
      enum: DIFFICULTIES,
      default: "medium",
    },

    expectedTopics: {
      type: [String],
      default: [],
    },

    timeLimitSeconds: {
      type: Number,
      default: null,
    },

    isReview: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const answerSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true,
    },

    answer: {
      type: String,
      default: "",
    },

    timeTakenSeconds: {
      type: Number,
      default: null,
    },

    answered: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const evaluationSchema = new mongoose.Schema(
  {
    technicalScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    communicationScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    confidenceScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    relevanceScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    problemSolvingScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    overallScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    summary: {
      type: String,
      default: "",
    },

    strengths: {
      type: [String],
      default: [],
    },

    weakAreas: {
      type: [String],
      default: [],
    },

    recommendations: {
      type: [String],
      default: [],
    },

    questionReviews: {
      type: Array,
      default: [],
    },

    communicationMetrics: {
      fillerWords: { type: [String], default: [] },
      fillerWordCount: { type: Number, default: 0 },
      fluencyScore: { type: Number, default: null },
      clarityScore: { type: Number, default: null },
    },
  },
  {
    _id: false,
  }
);

const interviewAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    sessionId: {
      type: String,
      required: true,
      index: true,
    },

    jobId: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    type: {
      type: String,
      enum: INTERVIEW_TYPES,
      required: true,
      index: true,
    },

    targetRole: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    company: {
      type: String,
      default: "",
      trim: true,
    },

    difficulty: {
      type: String,
      enum: DIFFICULTIES,
      default: "medium",
    },

    questions: {
      type: [questionSchema],
      default: [],
    },

    followUpQuestions: {
      type: Array,
      default: [],
    },

    answers: {
      type: [answerSchema],
      default: [],
    },

    evaluation: {
      type: evaluationSchema,
      default: () => ({}),
    },

    totalQuestions: {
      type: Number,
      default: 0,
    },

    answeredQuestions: {
      type: Number,
      default: 0,
    },

    totalTimeSeconds: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: INTERVIEW_STATUSES,
      default: "created",
      index: true,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "interview_attempts",
  }
);

interviewAttemptSchema.index({
  userId: 1,
  createdAt: -1,
});

interviewAttemptSchema.index({
  userId: 1,
  type: 1,
  createdAt: -1,
});

interviewAttemptSchema.index({
  userId: 1,
  targetRole: 1,
  createdAt: -1,
});

module.exports =
  mongoose.models.InterviewAttempt ||
  mongoose.model(
    "InterviewAttempt",
    interviewAttemptSchema
  );