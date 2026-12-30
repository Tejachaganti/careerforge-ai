"use strict";

const AI = require("../ai");
const { buildDocumentMetadata } = require("./document.metadata");
const { documentRepository } = require("./document.repository");
const { chunkArray } = require("./knowledge.utils");

const EMBEDDING_BATCH_SIZE = 64;

class DocumentIngestion {
  constructor({ repository = documentRepository, ai = AI } = {}) { this.repository = repository; this.ai = ai; }
  async ingestDocument(input) {
    if (input && input.documentId) {
      const existing = await this.repository.findById(input.documentId, { includeContent: true });
      if (existing) return this.updateDocument(input.documentId, input);
    }
    const metadata = buildDocumentMetadata(input);
    const duplicate = await this.repository.findByHash(metadata.userId, metadata.type, metadata.hash);
    if (duplicate) return { status: "unchanged", metadata: this.publicMetadata(duplicate), chunks: 0 };
    const chunks = await this.createChunks(metadata);
    metadata.chunkIds = chunks.map((chunk) => chunk.id);
    await this.ai.initialize();
    const saved = await this.repository.saveMetadata(metadata);
    try {
      await this.indexChunks(chunks);
      return { status: "ingested", metadata: this.publicMetadata(saved), chunks: chunks.length };
    } catch (error) {
      await this.repository.deleteMetadata(saved.documentId).catch(() => undefined);
      throw new Error(`Document ingestion failed: ${error.message}`);
    }
  }
  async updateDocument(documentId, input) {
    const existing = await this.repository.findById(documentId, { includeContent: true });
    if (!existing) throw new Error(`Knowledge document '${documentId}' was not found.`);
    if (!input || Array.isArray(input) || typeof input !== "object") throw new TypeError("Document update input must be an object.");
    if (input.userId && String(input.userId) !== String(existing.userId)) throw new Error("Document ownership cannot be changed during an update.");
    const metadata = buildDocumentMetadata({
      ...input,
      documentId,
      userId: input.userId || String(existing.userId),
      type: input.type || existing.type,
      title: input.title || existing.title,
      source: input.source || existing.source,
      tags: input.tags === undefined ? existing.tags : input.tags,
      text: input.text || existing.content,
    }, { existing });
    const metadataUnchanged = metadata.hash === existing.hash
      && metadata.title === existing.title
      && metadata.source === existing.source
      && metadata.type === existing.type
      && metadata.tags.length === existing.tags.length
      && metadata.tags.every((tag, index) => tag === existing.tags[index]);
    if (metadataUnchanged) return { status: "unchanged", metadata: this.publicMetadata(existing), chunks: 0 };
    const chunks = await this.createChunks(metadata);
    metadata.chunkIds = chunks.map((chunk) => chunk.id);
    await this.ai.initialize();
    const updated = await this.repository.updateMetadata(documentId, metadata);
    await this.replaceVectors(existing, updated, chunks);
    return { status: "updated", metadata: this.publicMetadata(updated), chunks: chunks.length };
  }
  async deleteDocument(documentId) {
    const removed = await this.repository.deleteMetadata(documentId);
    if (!removed) return false;
    await this.removeOrRebuild(this.chunkIds(removed));
    return true;
  }
  async reindexDocument(documentId) {
    const document = await this.repository.findById(documentId, { includeContent: true });
    if (!document) throw new Error(`Knowledge document '${documentId}' was not found.`);
    const chunks = await this.createChunks(document);
    try {
      await this.ai.initialize();
      await this.ai.vectorStore.delete(this.chunkIds(document));
      await this.indexChunks(chunks);
    } catch (_) {
      await this.rebuildIndex();
    }
    return { status: "reindexed", metadata: this.publicMetadata(document), chunks: chunks.length };
  }
  async replaceVectors(previous, next, nextChunks) {
    try {
      await this.ai.initialize();
      await this.ai.vectorStore.delete(this.chunkIds(previous));
      await this.indexChunks(nextChunks || await this.createChunks(next));
    } catch (error) {
      await this.rebuildIndex();
    }
  }
  async removeOrRebuild(ids) {
    await this.ai.initialize();
    try { await this.ai.vectorStore.delete(ids); } catch (_) { await this.rebuildIndex(); }
  }
  async rebuildIndex() {
    await this.ai.initialize();
    await this.ai.vectorStore.clear();
    const documents = await this.repository.findAll({ includeContent: true });
    for (const document of documents) await this.indexChunks(await this.createChunks(document));
  }
  async createChunks(document) {
    const baseMetadata = this.publicMetadata(document);
    if (String(document?.type || baseMetadata?.type || "").toLowerCase() === "resume") {
      const { createSectionAwareResumeChunks } = require("../services/resume/resumeRag.service");
      const sectionChunks = createSectionAwareResumeChunks(document, baseMetadata);
      if (sectionChunks.length > 0) {
        return sectionChunks;
      }
    }
    const documents = this.ai.loadText(document.content, baseMetadata, "text");
    const chunks = await this.ai.split(documents);
    return chunks.map((chunk, index) => {
      const id = `${document.documentId}:${document.version}:${index}`;
      chunk.id = id;
      chunk.metadata = { ...baseMetadata, chunkId: id, chunkIndex: index };
      return chunk;
    });
  }
  async indexChunks(chunks) {
    if (!chunks.length) return;
    await this.ai.initialize();
    for (const batch of chunkArray(chunks, EMBEDDING_BATCH_SIZE)) await this.ai.vectorStore.addDocuments(batch);
  }
  chunkIds(document) {
    if (Array.isArray(document.chunkIds) && document.chunkIds.length) return document.chunkIds;
    const count = Math.ceil(document.content.length / Math.max(1, Number(process.env.AI_TEXT_CHUNK_SIZE) || 1000));
    return Array.from({ length: Math.max(1, count) }, (_, index) => `${document.documentId}:${document.version}:${index}`);
  }
  publicMetadata(document) {
    const object = typeof document.toObject === "function" ? document.toObject() : document;
    const { content, _id, __v, ...metadata } = object;
    return { ...metadata, userId: String(metadata.userId), createdAt: new Date(metadata.createdAt), updatedAt: new Date(metadata.updatedAt) };
  }
}

module.exports = { DocumentIngestion, documentIngestion: new DocumentIngestion() };
