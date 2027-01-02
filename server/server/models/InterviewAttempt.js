"use strict";

const mongoose = require("mongoose");

const INTERVIEW_TYPES = [
  "technical",
  "behavioral",
  "hr",
  "coding",
  "role_specific",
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

    skillTags: {
      type: [String],
      default: [],
    },

    conceptTag: {
      type: String,
      default: "",
      trim: true,
    },

    learningObjective: {
      type: String,
      default: "",
      trim: true,
    },

    questionHash: {
      type: String,
      default: "",
    },

    adaptiveReason: {
      type: String,
      default: "",
    },

    generationSource: {
      type: String,
      default: "curated_fallback",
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

    technicalCorrectnessScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    conceptualUnderstandingScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    communicationClarityScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    explanationQualityScore: {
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

    repeatedMistakes: {
      type: [String],
      default: [],
    },

    missingConcepts: {
      type: [String],
      default: [],
    },

    improvedSampleAnswers: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    categoryScores: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    recommendations: {
      type: [String],
      default: [],
    },

    questionReviews: {
      type: Array,
      default: [],
    },

    recommendedNextInterview: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    evaluationMetadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        evaluationSource: "deterministic_fallback",
        isAiEstimate: false,
        audioVoiceAnalyzed: false,
        clarityBasis: "written_structure_and_completeness",
      }),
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

    experienceLevel: {
      type: String,
      default: "mid",
      trim: true,
    },

    specialization: {
      type: String,
      default: "",
      trim: true,
    },

    useResume: {
      type: Boolean,
      default: false,
    },

    resumeContextUsed: {
      type: Boolean,
      default: false,
    },

    adaptiveEnabled: {
      type: Boolean,
      default: true,
    },

    generationSource: {
      type: String,
      default: "curated_fallback",
    },

    recommendedNextInterview: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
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
