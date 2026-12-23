"use strict";

const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  documentId: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  source: { type: String, required: true },
  fileName: { type: String, trim: true, maxlength: 255 },
  mimeType: { type: String, trim: true, maxlength: 100 },
  hash: { type: String, required: true, index: true },
  version: { type: Number, required: true, min: 1 },
  text: { type: String, required: true, select: false },
  parsedData: { type: mongoose.Schema.Types.Mixed, default: {} },
  ats: { type: mongoose.Schema.Types.Mixed, required: true },
  review: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true, collection: "resumes" });
resumeSchema.index({ userId: 1, createdAt: -1 });
resumeSchema.index({ userId: 1, documentId: 1, version: 1 }, { unique: true });

module.exports = mongoose.models.Resume || mongoose.model("Resume", resumeSchema);
