"use strict";

const mongoose = require("mongoose");

const vectorDocumentSchema = new mongoose.Schema(
  {
    chunkId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: "knowledge_document_vectors",
  }
);

vectorDocumentSchema.index({ "metadata.userId": 1, "metadata.type": 1 });
vectorDocumentSchema.index({ "metadata.skill": 1 });
vectorDocumentSchema.index({ "metadata.documentId": 1 });
vectorDocumentSchema.index({ "metadata.contentId": 1 });

module.exports =
  mongoose.models.VectorDocument ||
  mongoose.model("VectorDocument", vectorDocumentSchema);

