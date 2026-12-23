"use strict";

const mongoose = require("mongoose");
const { Schema } = mongoose;

const CANONICAL_NAV_ITEMS = Object.freeze([
  "dashboard",
  "ai-assistant",
  "resume-analyzer",
  "cover-letter",
  "job-tracker",
  "job-match-analyzer",
  "career-roadmap",
  "interview-prep",
  "learning",
  "youtube-learning",
  "ai-tutor",
  "practice",
  "coding",
  "skill-progress",
  "communication",
  "profile-analyzer",
  "analytics",
  "command-center",
  "settings",
]);

const userNavigationPreferenceSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    hiddenItems: {
      type: [String],
      default: [],
    },
    orderedItems: {
      type: [String],
      default: () => [...CANONICAL_NAV_ITEMS],
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

userNavigationPreferenceSchema.statics.CANONICAL_NAV_ITEMS = CANONICAL_NAV_ITEMS;

const UserNavigationPreference = mongoose.model(
  "UserNavigationPreference",
  userNavigationPreferenceSchema
);

module.exports = UserNavigationPreference;

