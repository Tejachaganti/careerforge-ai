"use strict";

const mongoose = require("mongoose");

const libraryResourceSchema = new mongoose.Schema(
  {
    resourceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "lesson",
        "explanation",
        "note",
        "snippet",
        "diagram",
        "article",
        "documentation",
        "youtube",
        "document",
        "conversation_excerpt",
      ],
      default: "note",
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    topic: {
      type: String,
      default: "general",
      trim: true,
      lowercase: true,
      maxlength: 120,
      index: true,
    },
    summary: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    content: {
      type: String,
      default: "",
      maxlength: 40000,
    },
    codeLanguage: {
      type: String,
      default: "",
      maxlength: 40,
    },
    diagramData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    externalUrl: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    provider: {
      type: String,
      default: "",
      maxlength: 120,
    },
    sourceKind: {
      type: String,
      enum: ["ai_generated", "external_verified", "user_note", "youtube_transcript"],
      default: "user_note",
    },
    isVerifiedUrl: {
      type: Boolean,
      default: false,
    },
    collectionId: {
      type: String,
      default: null,
      index: true,
    },
    collectionName: {
      type: String,
      default: "",
      maxlength: 100,
    },
    tags: {
      type: [String],
      default: [],
    },
    personalNotes: {
      type: String,
      default: "",
      maxlength: 15000,
    },
    isFavorite: {
      type: Boolean,
      default: false,
      index: true,
    },
    linkedSessionId: {
      type: String,
      default: null,
    },
    linkedContentId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

libraryResourceSchema.index({ userId: 1, updatedAt: -1 });
libraryResourceSchema.index({ userId: 1, collectionId: 1 });
libraryResourceSchema.index({ userId: 1, topic: 1 });

module.exports = mongoose.model("LibraryResource", libraryResourceSchema);
