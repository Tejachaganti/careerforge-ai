"use strict";

const mongoose = require("mongoose");

const learningChunkSchema = new mongoose.Schema(
  {
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LearningContent",
      required: true,
      index: true,
    },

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
      index: true,
    },

    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },

    text: {
      type: String,
      required: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

learningChunkSchema.index({
  contentId: 1,
  chunkIndex: 1,
});

learningChunkSchema.index({
  userId: 1,
  skill: 1,
});

module.exports = mongoose.model(
  "LearningChunk",
  learningChunkSchema
);