"use strict";

const mongoose = require("mongoose");
const { assertNonEmptyString, assertPlainObject } = require("./knowledge.utils");

const metadataSchema = new mongoose.Schema({
  documentId: { type: String, required: true, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, required: true, index: true },
  title: { type: String, required: true },
  source: { type: String, required: true },
  tags: { type: [String], default: [] },
  version: { type: Number, required: true, min: 1 },
  hash: { type: String, required: true, index: true },
  chunkIds: { type: [String], default: [] },
  content: { type: String, required: true, select: false },
}, { timestamps: true, collection: "knowledge_document_metadata" });
metadataSchema.index({ userId: 1, type: 1, hash: 1 });

const MetadataModel = mongoose.models.KnowledgeDocumentMetadata || mongoose.model("KnowledgeDocumentMetadata", metadataSchema);

class DocumentRepository {
  async saveMetadata(metadata) { return MetadataModel.create(metadata); }
  async updateMetadata(documentId, updates) {
    assertNonEmptyString(documentId, "documentId"); assertPlainObject(updates, "updates");
    return MetadataModel.findOneAndUpdate({ documentId }, { $set: updates }, { new: true, runValidators: true }).select("+content");
  }
  async deleteMetadata(documentId) { return MetadataModel.findOneAndDelete({ documentId }).select("+content"); }
  async findById(documentId, { includeContent = false } = {}) {
    assertNonEmptyString(documentId, "documentId");
    return MetadataModel.findOne({ documentId }).select(includeContent ? "+content" : "");
  }
  async findByUser(userId, { type, limit = 100, includeContent = false } = {}) {
    assertNonEmptyString(userId, "userId");
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new TypeError("limit must be an integer between 1 and 1000.");
    const filter = { userId }; if (type) filter.type = type;
    return MetadataModel.find(filter).sort({ updatedAt: -1 }).limit(limit).select(includeContent ? "+content" : "");
  }
  async findByType(type, { userId, limit = 100, includeContent = false } = {}) {
    assertNonEmptyString(type, "type");
    const filter = { type }; if (userId) filter.userId = userId;
    return MetadataModel.find(filter).sort({ updatedAt: -1 }).limit(limit).select(includeContent ? "+content" : "");
  }
  async findByHash(userId, type, hash) { return MetadataModel.findOne({ userId, type, hash }).select("+content"); }
  async findAll({ includeContent = false } = {}) { return MetadataModel.find({}).sort({ updatedAt: 1 }).select(includeContent ? "+content" : ""); }
}

module.exports = { DocumentRepository, documentRepository: new DocumentRepository() };
