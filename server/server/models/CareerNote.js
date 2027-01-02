"use strict";

const mongoose = require("mongoose");
const { Schema } = mongoose;

const NOTE_CATEGORIES = Object.freeze([
  "general",
  "learning",
  "coding",
  "interview",
  "applications",
  "resume",
]);

const careerNoteSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Note title is required"],
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: [true, "Note content is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: NOTE_CATEGORIES,
      default: "general",
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    convertedToTaskId: {
      type: Schema.Types.ObjectId,
      ref: "CareerTask",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

careerNoteSchema.index({ userId: 1, createdAt: -1 });
careerNoteSchema.index({ userId: 1, category: 1 });

const CareerNote =
  mongoose.models.CareerNote || mongoose.model("CareerNote", careerNoteSchema);

module.exports = {
  CareerNote,
  NOTE_CATEGORIES,
};
