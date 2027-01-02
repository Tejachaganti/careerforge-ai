"use strict";

const mongoose = require("mongoose");

const correctionDetailSchema = new mongoose.Schema(
  {
    originalPhrase: { type: String, default: "" },
    correctedPhrase: { type: String, default: "" },
    category: { type: String, default: "grammar" },
    whyIncorrect: { type: String, default: "" },
    grammarExplanation: { type: String, default: "" },
    example: { type: String, default: "" },
    explanationTranslation: { type: String, default: "" },
  },
  { _id: false }
);

const turnSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    translation: {
      type: String,
      default: "",
    },
    correctedSentence: {
      type: String,
      default: "",
    },
    correctedSentenceTranslation: {
      type: String,
      default: "",
    },
    naturalAlternativeTranslation: {
      type: String,
      default: "",
    },
    corrections: {
      type: [correctionDetailSchema],
      default: [],
    },
    nextQuestion: {
      type: String,
      default: "",
    },
    nextQuestionTranslation: {
      type: String,
      default: "",
    },
    learningTip: {
      type: String,
      default: "",
    },
    learningTipTranslation: {
      type: String,
      default: "",
    },
    inputMode: {
      type: String,
      enum: ["text", "voice"],
      default: "text",
    },
    sentenceConstructionScore: {
      type: Number,
      default: null,
    },
    vocabularyLearned: {
      type: [String],
      default: [],
    },
    grammarFeedback: {
      type: [String],
      default: [],
    },
    vocabularyFeedback: {
      type: [String],
      default: [],
    },
    fluencyFeedback: {
      type: String,
      default: "",
    },
    fluencyScore: {
      type: Number,
      default: null,
    },
    grammarScore: {
      type: Number,
      default: null,
    },
    vocabularyScore: {
      type: Number,
      default: null,
    },
    clarityScore: {
      type: Number,
      default: null,
    },
    relevanceScore: {
      type: Number,
      default: null,
    },
    confidenceScore: {
      type: Number,
      default: null,
    },
    overallScore: {
      type: Number,
      default: null,
    },
    fillerWords: {
      type: [String],
      default: [],
    },
    improvedAnswer: {
      type: String,
      default: "",
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const summarySchema = new mongoose.Schema(
  {
    snapshot: {
      grammar: { type: Number, default: null },
      vocabulary: { type: Number, default: null },
      fluency: { type: Number, default: null },
      clarity: { type: Number, default: null },
      relevance: { type: Number, default: null },
      confidence: { type: Number, default: null },
      overall: { type: Number, default: null },
    },
    strengths: {
      type: [String],
      default: [],
    },
    focusAreas: {
      type: [String],
      default: [],
    },
    recurringIssues: {
      type: [String],
      default: [],
    },
    practiceRecommendation: {
      title: { type: String, default: "" },
      action: { type: String, default: "" },
      targetRole: { type: String, default: "" },
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const communicationAttemptSchema = new mongoose.Schema(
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
    mode: {
      type: String,
      enum: ["casual", "workplace", "meetings", "team", "networking", "interview"],
      default: "casual",
      index: true,
    },
    scenarioId: {
      type: String,
      default: "daily",
    },
    supportLanguage: {
      type: String,
      default: "te",
    },
    difficultyLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "beginner",
    },
    hasVoiceEvidence: {
      type: Boolean,
      default: false,
    },
    averageSentenceConstruction: {
      type: Number,
      default: null,
    },
    scenario: {
      type: String,
      default: "Casual Conversation",
    },
    scenarioTitle: {
      type: String,
      default: "Casual Conversation",
    },
    scenarioPrompt: {
      type: String,
      default: "",
    },
    targetRole: {
      type: String,
      default: "",
    },
    turns: {
      type: [turnSchema],
      default: [],
    },
    averageFluency: {
      type: Number,
      default: null,
    },
    averageGrammar: {
      type: Number,
      default: null,
    },
    averageVocabulary: {
      type: Number,
      default: null,
    },
    averageClarity: {
      type: Number,
      default: null,
    },
    averageRelevance: {
      type: Number,
      default: null,
    },
    averageConfidence: {
      type: Number,
      default: null,
    },
    averageOverall: {
      type: Number,
      default: null,
    },
    commonMistakes: {
      type: [String],
      default: [],
    },
    summary: {
      type: summarySchema,
      default: null,
    },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      default: "in_progress",
      index: true,
    },
  },
  { timestamps: true }
);

communicationAttemptSchema.index({ userId: 1, sessionId: 1 });
communicationAttemptSchema.index({ userId: 1, createdAt: -1 });

module.exports =
  mongoose.models.CommunicationAttempt ||
  mongoose.model("CommunicationAttempt", communicationAttemptSchema);
