"use strict";

const mongoose = require("mongoose");

const resourceProgressSchema = new mongoose.Schema(
  {
    resourceId: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: [
        "not_started",
        "in_progress",
        "completed",
      ],
      default: "not_started",
    },

    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  }
);


const skillProgressSchema = new mongoose.Schema(
  {
    skill: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    status: {
      type: String,
      enum: [
        "not_started",
        "in_progress",
        "practicing",
        "completed",
        "mastered",
      ],
      default: "not_started",
    },

    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    masteryScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

   quizScore: {
  type: Number,
  min: 0,
  max: 100,
  default: null,
},

practiceScore: {
  type: Number,
  min: 0,
  max: 100,
  default: null,
},

practiceCompleted: {
      type: Number,
      min: 0,
      default: 0,
    },

    projectCompleted: {
      type: Boolean,
      default: false,
    },

    learningHours: {
      type: Number,
      min: 0,
      default: 0,
    },

    resources: {
      type: [resourceProgressSchema],
      default: [],
    },

    startedAt: {
      type: Date,
      default: null,
    },

    lastStudiedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    evidenceStage: {
      type: String,
      enum: ["none", "opened", "studied", "exercise_attempted", "assessment_completed", "knowledge_demonstrated"],
      default: "none",
    },

    lessonsOpened: {
      type: Number,
      min: 0,
      default: 0,
    },

    exercisesAttempted: {
      type: Number,
      min: 0,
      default: 0,
    },

    weakConcepts: {
      type: [String],
      default: [],
    },

    recurringMistakes: {
      type: [String],
      default: [],
    },

    revisionNeeded: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);


const learningProgressSchema =
  new mongoose.Schema(
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
        index: true,
      },

      targetRole: {
        type: String,
        default: null,
      },

      skills: {
        type: [skillProgressSchema],
        default: [],
      },

      overallProgress: {
        type: Number,
        min: 0,
        max: 100,
        default: 0,
      },

      totalLearningHours: {
        type: Number,
        min: 0,
        default: 0,
      },

      completedSkills: {
        type: Number,
        min: 0,
        default: 0,
      },

      masteredSkills: {
        type: Number,
        min: 0,
        default: 0,
      },

      lastActivityAt: {
        type: Date,
        default: null,
      },
    },
    {
      timestamps: true,
    }
  );




module.exports =
  mongoose.model(
    "LearningProgress",
    learningProgressSchema
  );