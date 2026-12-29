"use strict";

const mongoose = require("mongoose");

const libraryCollectionSchema = new mongoose.Schema(
  {
    collectionId: {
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
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 400,
    },
    color: {
      type: String,
      default: "violet",
      maxlength: 30,
    },
  },
  {
    timestamps: true,
  }
);

libraryCollectionSchema.index({ userId: 1, name: 1 });

module.exports = mongoose.model("LibraryCollection", libraryCollectionSchema);
