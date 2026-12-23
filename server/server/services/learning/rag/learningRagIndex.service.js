"use strict";

const { Document } = require("@langchain/core/documents");

const LearningChunk = require("../../../models/learning/LearningChunk");

const ai = require("../../../ai");

class LearningRagIndexService {
  async rebuild({
    userId = null,
    skill = null,
  } = {}) {
    const query = {};

    if (userId) {
      query.userId = userId;
    }

    if (skill) {
      query.skill = String(skill)
        .toLowerCase()
        .trim();
    }

    const chunks =
      await LearningChunk.find(query)
        .sort({
          contentId: 1,
          chunkIndex: 1,
        })
        .lean();

    if (!chunks.length) {
      throw new Error(
        "No learning chunks found to index."
      );
    }

    /*
     * Create a fresh in-memory vector store.
     * This prevents stale documents from previous
     * indexing operations from remaining in memory.
     */
    const embeddings =
      ai.embeddings.getClient();

    await ai.vectorStore.create({
      embeddings,
      provider: process.env.AI_VECTOR_STORE_PROVIDER || "mongodb",
    });

    const documents =
      chunks.map(
        (chunk) =>
          new Document({
            pageContent:
              chunk.text,

            metadata: {
              chunkId:
                String(chunk._id),

              contentId:
                String(chunk.contentId),

              userId:
                String(chunk.userId),

              skill:
                chunk.skill,

              chunkIndex:
                chunk.chunkIndex,

              ...(chunk.metadata || {}),
            },
          })
      );

    await ai.vectorStore.addDocuments(
      documents
    );

    return {
      status: "indexed",

      indexedChunks:
        documents.length,

      userId:
        userId || null,

      skill:
        skill || null,

      vectorStore:
        ai.vectorStore.isInitialized(),
    };
  }

  async ensureInitialized({
    userId = null,
    skill = null,
  } = {}) {
    if (ai.vectorStore.isInitialized()) {
      return {
        status: "already_initialized",
        vectorStore: true,
      };
    }

    // Do not attempt rebuild if embeddings are in terminal error state.
    // rebuild() calls ai.embeddings.getClient() which would result in a
    // no-op client creation, but the subsequent addDocuments() would still
    // hit the exhausted circuit-breaker and throw. Bail out early instead.
    if (ai.embeddings?.isExhausted?.()) {
      return {
        status: "embedding_unavailable",
        vectorStore: false,
      };
    }

    return this.rebuild({
      userId,
      skill,
    });
  }
}

module.exports = {
  LearningRagIndexService,

  learningRagIndexService:

    new LearningRagIndexService(),
};
