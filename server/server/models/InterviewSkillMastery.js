"use strict";

const mongoose = require("mongoose");

const MASTERY_STATUSES = ["weak", "developing", "proficient", "mastered"];

const scoreHistoryEntrySchema = new mongoose.Schema(
  {
    score: { type: Number, required: true, min: 0, max: 100 },
    sessionId: { type: String, default: "" },
    questionId: { type: String, default: "" },
    difficulty: { type: String, default: "medium" },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const interviewSkillMasterySchema = new mongoose.Schema(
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
      trim: true,
    },
    normalizedSkill: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    category: {
      type: String,
      default: "technical",
      trim: true,
    },
    exposureCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    attemptCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    strongAttemptCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    weakAttemptCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    masteryScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    lastScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      enum: MASTERY_STATUSES,
      default: "developing",
      index: true,
    },
    repeatedMistakes: {
      type: [String],
      default: [],
    },
    scoreHistory: {
      type: [scoreHistoryEntrySchema],
      default: [],
    },
    recommendedAction: {
      type: String,
      default: "",
      trim: true,
    },
    lastTestedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: "interview_skill_mastery",
  }
);

interviewSkillMasterySchema.index(
  { userId: 1, normalizedSkill: 1 },
  { unique: true }
);
interviewSkillMasterySchema.index({ userId: 1, status: 1, lastTestedAt: -1 });

module.exports =
  mongoose.models.InterviewSkillMastery ||
  mongoose.model("InterviewSkillMastery", interviewSkillMasterySchema);
