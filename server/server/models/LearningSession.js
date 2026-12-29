"use strict";

const mongoose = require("mongoose");

const learningQuizSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: true,
    },

    options: {
      type: [String],
      default: [],
    },

    answer: {
      type: String,
      required: true,
    },

    explanation: {
      type: String,
      default: "",
    },
  },
  {
    _id: false,
  }
);

const learningSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    dynamicTopic: { type: Boolean, default: false, index: true },
    conversationMode: { type: Boolean, default: false, index: true },
    conversationMessages: {
      type: [
        {
          role: { type: String, enum: ["user", "assistant"], required: true },
          content: { type: String, required: true, maxlength: 24000 },
          kind: {
            type: String,
            enum: ["message", "lesson", "diagram", "quiz", "exercise"],
            default: "message",
          },
          metadata: { type: mongoose.Schema.Types.Mixed, default: null },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    studioHubMode: { type: Boolean, default: false, index: true },
    evidenceStage: {
      type: String,
      enum: ["none", "opened", "studied", "exercise_attempted", "assessment_completed", "knowledge_demonstrated"],
      default: "none",
    },
    activeActivity: { type: mongoose.Schema.Types.Mixed, default: null },
    activityHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
    courseContext: { type: mongoose.Schema.Types.Mixed, default: null },
    structuredType: { type: String, enum: ["course", "path"], default: undefined, index: true },
    catalogId: { type: String, default: null, index: true },
    structuredData: { type: mongoose.Schema.Types.Mixed, default: null },
    structuredProgress: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ enrollmentStatus: "generated", completedLessonIds: [], completedModuleIds: [], assessmentAttempts: [], assessmentPassed: false, progress: 0 }),
    },
    topicIdentity: { type: String, default: null },
    topicContent: { type: mongoose.Schema.Types.Mixed, default: null },
    questionBankIdentity: { type: String, default: null },
    linkedLearningSessionId: { type: String, default: null },
    questionBankState: { type: mongoose.Schema.Types.Mixed, default: null },
    questionBankStatus: { type: String, enum: ["generating", "ready"], default: undefined },
    questionBankGenerationToken: { type: String, default: null },
    questionBankGenerationStartedAt: { type: Date, default: null },
    generationStatus: { type: String, enum: ["generating", "ready"], default: undefined },
    generationToken: { type: String, default: null },
    generationStartedAt: { type: Date, default: null },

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
    },

    level: {
      type: String,
      enum: [
        "beginner",
        "intermediate",
        "advanced",
      ],
      default: "beginner",
    },

    title: {
      type: String,
      default: "",
    },

    objective: {
      type: String,
      default: "",
    },

    explanation: {
      type: String,
      default: "",
    },

    keyConcepts: {
      type: [String],
      default: [],
    },

    examples: {
      type: [
        {
          title: String,
          explanation: String,
        },
      ],
      default: [],
    },

    practice: {
      type: [
        {
          question: String,
          difficulty: String,
        },
      ],
      default: [],
    },

    /*
     * Correct answers are stored server-side.
     * They must never be returned to the frontend
     * before quiz evaluation.
     */
    quiz: {
      type: [learningQuizSchema],
      default: [],
    },

    practicalTask: {
      title: {
        type: String,
        default: "",
      },

      description: {
        type: String,
        default: "",
      },

      expectedOutcome: {
        type: String,
        default: "",
      },
    },

    status: {
      type: String,
      enum: [
        "in_progress",
        "completed",
      ],
      default: "in_progress",
    },

    progress: {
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

    quizCompleted: {
      type: Boolean,
      default: false,
    },

    quizAnswers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    quizResults: { type: [mongoose.Schema.Types.Mixed], default: [] },

    startedAt: {
      type: Date,
      default: Date.now,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

learningSessionSchema.index({
  userId: 1,
  skill: 1,
});

learningSessionSchema.index(
  { userId: 1, topicIdentity: 1 },
  { unique: true, partialFilterExpression: { dynamicTopic: true, topicIdentity: { $type: "string" } } }
);

learningSessionSchema.index(
  { userId: 1, questionBankIdentity: 1 },
  { unique: true, partialFilterExpression: { questionBankIdentity: { $type: "string" } } }
);

module.exports =
  mongoose.model(
    "LearningSession",
    learningSessionSchema
  );
