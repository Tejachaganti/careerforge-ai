"use strict";

const mongoose = require("mongoose");

const interviewQuestionAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    interviewSessionId: {
      type: String,
      required: true,
      index: true,
    },
    questionId: {
      type: String,
      required: true,
      index: true,
    },
    interviewType: {
      type: String,
      required: true,
      index: true,
    },
    targetRole: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    difficulty: {
      type: String,
      default: "medium",
    },
    questionText: {
      type: String,
      default: "",
    },
    normalizedText: {
      type: String,
      default: "",
    },
    normalizedHash: {
      type: String,
      default: "",
      index: true,
    },
    category: {
      type: String,
      default: "",
    },
    conceptTag: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    learningObjective: {
      type: String,
      default: "",
      trim: true,
    },
    skillTags: {
      type: [String],
      default: [],
    },
    answered: {
      type: Boolean,
      default: false,
    },
    answer: {
      type: String,
      default: "",
    },
    timeTakenSeconds: {
      type: Number,
      default: null,
    },
    score: {
      type: Number,
      default: null,
    },
    feedback: {
      type: String,
      default: "",
    },
    strengths: {
      type: [String],
      default: [],
    },
    weaknesses: {
      type: [String],
      default: [],
    },
    missingConcepts: {
      type: [String],
      default: [],
    },
    improvedAnswer: {
      type: String,
      default: "",
    },
    learningRecommendations: {
      type: [String],
      default: [],
    },
    generationSource: {
      type: String,
      default: "curated_fallback",
    },
    isReview: {
      type: Boolean,
      default: false,
    },
    attemptedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "interview_question_attempts",
  }
);

interviewQuestionAttemptSchema.index({ userId: 1, questionId: 1 });
interviewQuestionAttemptSchema.index({ userId: 1, attemptedAt: -1 });

module.exports =
  mongoose.models.InterviewQuestionAttempt ||
  mongoose.model("InterviewQuestionAttempt", interviewQuestionAttemptSchema);
