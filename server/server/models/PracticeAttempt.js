"use strict";

const mongoose = require("mongoose");

const allowedTypes = [
  "technical",
  "aptitude",
  "verbal",
  "logical_reasoning",
  "coding",
];

const allowedDifficulties = [
  "easy",
  "medium",
  "hard",
];

const questionSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true,
    },

    type: {
      type: String,
      enum: allowedTypes,
      required: true,
    },

    topic: {
      type: String,
      trim: true,
      default: "",
    },

    difficulty: {
      type: String,
      enum: allowedDifficulties,
      default: "medium",
    },

    question: {
      type: String,
      required: true,
      trim: true,
    },

    options: [
      {
        type: String,
        trim: true,
      },
    ],

    correctAnswer: {
      type: String,
      default: null,
    },

    explanation: {
      type: String,
      default: "",
    },

    optionExplanations: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    concept: {
      type: String,
      trim: true,
      default: "",
    },

    codingLanguage: {
      type: String,
      default: null,
    },

    timeLimitSeconds: {
      type: Number,
      default: null,
    },
  },
  {
    _id: false,
  }
);

const practiceAttemptSchema = new mongoose.Schema(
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

    type: {
      type: String,
      enum: allowedTypes,
      required: true,
      index: true,
    },

    topic: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },

    difficulty: {
      type: String,
      enum: allowedDifficulties,
      default: "medium",
    },

    questions: {
      type: [questionSchema],
      default: [],
    },

    answers: {
      type: [
        {
          questionId: {
            type: String,
            required: true,
          },

          answer: {
            type: String,
            default: "",
          },

          selectedOption: {
            type: String,
            default: "",
          },

          correct: {
            type: Boolean,
            default: false,
          },

          score: {
            type: Number,
            default: 0,
          },

          timeTakenSeconds: {
            type: Number,
            default: null,
          },
        },
      ],
      default: [],
    },

    totalQuestions: {
      type: Number,
      default: 0,
    },

    attemptedQuestions: {
      type: Number,
      default: 0,
    },

    correctAnswers: {
      type: Number,
      default: 0,
    },

    score: {
      type: Number,
      default: 0,
    },

    accuracy: {
      type: Number,
      default: 0,
    },

    totalTimeSeconds: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: [
        "created",
        "in_progress",
        "completed",
        "abandoned",
      ],
      default: "created",
    },

    adaptiveMode: {
      type: Boolean,
      default: false,
    },

    currentDifficulty: {
      type: String,
      enum: allowedDifficulties,
      default: "medium",
    },

    weakConceptsTargeted: {
      type: [String],
      default: [],
    },

    adaptiveHistory: {
      type: [
        {
          questionId: String,
          correct: Boolean,
          concept: String,
          difficultyBefore: String,
          difficultyAfter: String,
          difficultyChanged: Boolean,
          reason: String,
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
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

practiceAttemptSchema.index({
  userId: 1,
  createdAt: -1,
});

practiceAttemptSchema.index({
  userId: 1,
  type: 1,
  createdAt: -1,
});

module.exports =
  mongoose.models.PracticeAttempt ||
  mongoose.model(
    "PracticeAttempt",
    practiceAttemptSchema
  );
