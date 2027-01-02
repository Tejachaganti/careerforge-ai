"use strict";

const mongoose = require("mongoose");
const { Schema } = mongoose;

const TASK_CATEGORIES = Object.freeze([
  "general",
  "learning",
  "coding",
  "interview",
  "applications",
  "resume",
]);

const TASK_PRIORITIES = Object.freeze(["low", "medium", "high"]);

const TASK_STATUSES = Object.freeze(["pending", "completed"]);

const careerTaskSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Task title is required"],
      trim: true,
      maxlength: 250,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      default: "general",
      index: true,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "pending",
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    sourceNoteId: {
      type: Schema.Types.ObjectId,
      ref: "CareerNote",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

careerTaskSchema.index({ userId: 1, status: 1, dueDate: 1 });
careerTaskSchema.index({ userId: 1, createdAt: -1 });

const CareerTask =
  mongoose.models.CareerTask || mongoose.model("CareerTask", careerTaskSchema);

module.exports = {
  CareerTask,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
};
