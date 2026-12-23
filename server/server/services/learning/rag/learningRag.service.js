"use strict";

const { Document } = require("@langchain/core/documents");
const ai = require("../../../ai");
const LearningChunk = require("../../../models/learning/LearningChunk");
const LearningContent = require("../../../models/learning/LearningContent");
const { transcriptService } = require("../content/transcript.service");

function normalizeSkill(skill) {
  return String(skill || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

class LearningRagService {
  async retrieveLexically({ query, userId, contentId, skill, k }) {
    // Lexical evidence is always loaded from the authenticated owner's chunks.
    if (!userId) return [];
    const criteria = { userId };
    if (contentId) criteria.contentId = contentId;
    if (skill) criteria.skill = normalizeSkill(skill);
    const chunks = await LearningChunk.find(criteria).sort({ chunkIndex: 1 }).limit(500).lean();
    if (!chunks || !chunks.length) return [];

    const tutorGrounding = require("../content/youtubeTutorGrounding");
    const terms = [...new Set(String(query).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])];
    if (!terms.length) return [];

    return chunks.map((chunk) => {
      const text = String(chunk.text || "").toLowerCase();
      const directHits = terms.reduce((count, term) => count + (text.includes(term) ? 1 : 0), 0);
      const score = directHits > 0 ? (directHits / terms.length) : (tutorGrounding.lexicalScore(chunk.text, query) / terms.length);
      return { chunk, score };
    }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score)
      .slice(0, k).map(({ chunk, score }, index) => ({
        rank: index + 1,
        text: chunk.text,
        metadata: {
          ...(chunk.metadata || {}),
          userId: String(chunk.userId),
          contentId: String(chunk.contentId),
          chunkIndex: chunk.chunkIndex,
          startSeconds: Number(chunk.metadata?.startSeconds ?? chunk.startSeconds ?? 0),
          endSeconds: Number(chunk.metadata?.endSeconds ?? chunk.endSeconds ?? 10),
          startTimeFormatted: chunk.metadata?.startTimeFormatted || chunk.startTimeFormatted || "00:00",
          endTimeFormatted: chunk.metadata?.endTimeFormatted || chunk.endTimeFormatted || "00:10",
        },
        score: Math.max(0.25, score),
        retrievalMode: "LEXICAL",
      }));
  }

  /**
   * Ensure vector store is initialized with configured embeddings client.
   * Enables persistent RAG retrieval immediately after server restart.
   *
   * Returns null when the embedding provider is in a terminal error state
   * and force is not set — callers must fall back to lexical retrieval.
   */
  async initialize(options = {}) {
    // If embedding provider is in terminal error state and this is not a forced reindex,
    // do not attempt vector store operations or client creation. Return null early
    // so callers immediately fall back to lexical retrieval without provider calls.
    const isExhausted = ai.embeddings?.isExhausted?.();
    if (isExhausted && !options.force) {
      return null;
    }

    if (!ai.vectorStore.isInitialized()) {
      try {
        const embeddings = ai.embeddings.getClient();
        await ai.vectorStore.create({
          embeddings,
          provider: process.env.AI_VECTOR_STORE_PROVIDER || "mongodb",
        });
      } catch (error) {
        const unavailable = Object.assign(new Error("Embedding configuration is unavailable."), { code: "AI_EMBEDDING_CONFIG_FAILED" });
        ai.embeddings?.recordTerminalError?.(unavailable);
        console.warn("[LearningRag] Embedding unavailable; lexical fallback enabled.");
        return null;
      }
    }
    return ai.vectorStore;
  }

  /**
   * Index chunks from a LearningContent document into the persistent vector store.
   */
  async indexContent({ userId, contentId, force = false } = {}) {
    if (!userId) throw new Error("userId is required.");
    if (!contentId) throw new Error("contentId is required.");

    const content = await LearningContent.findOne({ _id: contentId, userId });
    if (!content) throw new Error("Learning content not found.");

    // Persisted terminal state prevents a process restart or another ingestion
    // path from silently retrying the same unavailable job. Only explicit
    // reindex requests pass force=true.
    if (!force && (content.metadata?.vectorStatus === "EMBEDDING_UNAVAILABLE" || ai.embeddings?.isExhausted?.())) {
      const requestedChunks = await LearningChunk.countDocuments({ contentId, userId });
      return {
        contentId: String(contentId),
        skill: normalizeSkill(content.skill || ""),
        indexedChunks: Number(content.metadata?.indexedChunks || 0),
        requestedChunks: requestedChunks || Number(content.metadata?.requestedChunks || 0),
        status: "EMBEDDING_UNAVAILABLE",
        vectorStatus: "EMBEDDING_UNAVAILABLE",
      };
    }

    const chunks = await LearningChunk.find({ contentId, userId }).sort({ chunkIndex: 1 });
    if (!chunks.length) throw new Error("No learning chunks found for this content.");

    if (force) {
      ai.embeddings?.resetAvailability?.();
    }
    const store = await this.initialize({ force });
    if (!store) {
      // Embedding provider is in terminal error state and this is not a forced
      // reindex. Return early with EMBEDDING_UNAVAILABLE so the controller can
      // persist the correct vectorStatus without making any embedding calls.
      return {
        contentId: String(contentId),
        skill: normalizeSkill(content?.skill || ""),
        indexedChunks: 0,
        requestedChunks: chunks.length,
        status: "EMBEDDING_UNAVAILABLE",
        vectorStatus: "EMBEDDING_UNAVAILABLE",
      };
    }
    const videoId = content.sourceType === "youtube"
      ? (content.metadata?.youtubeVideoId || transcriptService.extractVideoId(content.sourceUrl))
      : null;

    const documents = chunks.map(
      (chunk) =>
        new Document({
          pageContent: chunk.text,
          metadata: {
            userId: String(userId),
            contentId: String(contentId),
            chunkId: String(chunk._id),
            skill: normalizeSkill(content.skill),
            sourceUrl: content.sourceUrl || null,
            sourceType: content.sourceType || null,
            videoId,
            title: content.title || "",
            chunkIndex: chunk.chunkIndex,
            startSeconds: chunk.metadata?.startSeconds ?? null,
            endSeconds: chunk.metadata?.endSeconds ?? null,
            startTimeFormatted: chunk.metadata?.startTimeFormatted ?? null,
            endTimeFormatted: chunk.metadata?.endTimeFormatted ?? null,
          },
        })
    );

    try {
      await store.addDocuments(documents, { force });
    } catch (error) {
      if (error?.partialResult) {
        const indexedCount = Number(error.partialResult.indexedChunks || 0);
        const status = indexedCount === 0 ? "EMBEDDING_UNAVAILABLE" : "PARTIALLY_INDEXED";
        return {
          contentId: String(contentId),
          skill: normalizeSkill(content.skill),
          indexedChunks: indexedCount,
          requestedChunks: error.partialResult.requestedChunks,
          failedChunks: error.partialResult.failedChunks,
          maxInputTokens: error.partialResult.maxInputTokens,
          status,
          vectorStatus: status,
        };
      }
      const mapped = require("../../../ai/utils/providerError").toAIProviderError(error);
      const { isTerminalEmbeddingError } = require("../../../ai/vectorstore/mongoVectorStore");
      if (isTerminalEmbeddingError(mapped) || isTerminalEmbeddingError(error)) {
        ai.embeddings?.recordTerminalError?.(mapped);
        return {
          contentId: String(contentId),
          skill: normalizeSkill(content.skill),
          indexedChunks: 0,
          requestedChunks: chunks.length,
          status: "EMBEDDING_UNAVAILABLE",
          vectorStatus: "EMBEDDING_UNAVAILABLE",
        };
      }
      throw error;
    }

    return {
      contentId: String(contentId),
      skill: normalizeSkill(content.skill),
      indexedChunks: documents.length,
      requestedChunks: documents.length,
      status: "EMBEDDING_INDEXED",
      vectorStatus: "EMBEDDING_INDEXED",
    };
  }

  /**
   * Semantically retrieve relevant chunks with strict tenant and source isolation.
   */
  async retrieve({
    query,
    userId = null,
    contentId = null,
    skill = null,
    k = 5,
  } = {}) {
    if (!query || !String(query).trim()) {
      throw new Error("query is required.");
    }

    if (!Number.isInteger(k) || k < 1 || k > 20) {
      throw new Error("k must be an integer between 1 and 20.");
    }

    const normalizedQuery = String(query).trim();
    const normalizedSkill = skill ? normalizeSkill(skill) : null;

    // Fast path: if embeddings are already known unavailable,
    // immediately fall back to lexical retrieval without contacting vector store or provider.
    if (ai.embeddings?.isExhausted?.()) {
      return this.retrieveLexically({ query: normalizedQuery, userId, contentId, skill: normalizedSkill, k });
    }

    // A persisted unavailable state survives process restarts and page loads.
    if (!ai.vectorStore.isInitialized() && contentId && userId && require("mongoose").connection.readyState === 1 && require("mongoose").isObjectIdOrHexString(contentId) && require("mongoose").isObjectIdOrHexString(userId)) {
      try {
        const content = await LearningContent.findOne({ _id: contentId, userId }, { "metadata.vectorStatus": 1 }).lean();
        if (content?.metadata?.vectorStatus === "EMBEDDING_UNAVAILABLE") {
          return this.retrieveLexically({ query: normalizedQuery, userId, contentId, skill: normalizedSkill, k });
        }
      } catch (_) {}
    }

    // Ensure store is ready (survives process restart).
    // Returns null when embedding provider is in terminal error state — fall
    // back to lexical retrieval in the controller (no embedding call made).
    const store = await this.initialize();
    if (!store) {
      if (contentId && userId && ai.embeddings?.isExhausted?.() && require("mongoose").connection.readyState === 1 && require("mongoose").isObjectIdOrHexString(contentId) && require("mongoose").isObjectIdOrHexString(userId)) {
        await LearningContent.updateOne({ _id: contentId, userId }, { $set: {
          "metadata.vectorStatus": "EMBEDDING_UNAVAILABLE",
          "metadata.vectorReason": "EMBEDDING_UNAVAILABLE",
        } }).catch(() => {});
      }
      return this.retrieveLexically({ query: normalizedQuery, userId, contentId, skill: normalizedSkill, k });
    }

    // Prepare filter for MongoDB $vectorSearch / exact cosine fallback
    const filter = {};
    if (userId) filter.userId = String(userId);
    if (contentId) filter.contentId = String(contentId);
    if (normalizedSkill) filter.skill = normalizedSkill;

    let scoredDocuments = [];
    try {
      scoredDocuments =
        typeof store.similaritySearchWithScore === "function"
          ? await store.similaritySearchWithScore(
              normalizedQuery,
              k,
              Object.keys(filter).length > 0 ? filter : undefined
            )
          : (
              await store.similaritySearch(
                normalizedQuery,
                k,
                Object.keys(filter).length > 0 ? filter : undefined
              )
            ).map((doc) => [doc, 0.9]);
    } catch (error) {
      const mapped = require("../../../ai/utils/providerError").toAIProviderError(error);
      const { isTerminalEmbeddingError } = require("../../../ai/vectorstore/mongoVectorStore");
      if (isTerminalEmbeddingError(mapped)) {
        ai.embeddings?.recordTerminalError?.(mapped);
        if (contentId && userId && require("mongoose").isObjectIdOrHexString(contentId) && require("mongoose").isObjectIdOrHexString(userId)) {
          await LearningContent.updateOne({ _id: contentId, userId }, { $set: {
            "metadata.vectorStatus": "EMBEDDING_UNAVAILABLE",
            "metadata.vectorReason": "EMBEDDING_UNAVAILABLE",
          } });
        }
        console.warn("[LearningRag] Embedding unavailable; lexical fallback enabled.");
      }
      return this.retrieveLexically({ query: normalizedQuery, userId, contentId, skill: normalizedSkill, k });
    }

    // Strict post-retrieval verification to guarantee zero tenant/source leakage
    let results = scoredDocuments || [];
    if (userId || contentId || normalizedSkill) {
      results = results.filter(([doc]) => {
        const meta = doc?.metadata || {};
        // Missing metadata is not proof of ownership. Reject unscoped legacy
        // vectors when a caller asks for tenant or content isolation.
        if (userId && String(meta.userId || "") !== String(userId)) return false;
        if (contentId && String(meta.contentId || "") !== String(contentId)) return false;
        if (normalizedSkill && normalizeSkill(meta.skill) !== normalizedSkill) return false;
        return true;
      });
    }

    return results.map(([document, score], index) => ({
      rank: index + 1,
      text: document.pageContent || "",
      metadata: document.metadata || {},
      score: Number.isFinite(score) ? score : null,
    }));
  }

  /**
   * Return formatted context string from retrieved chunks.
   */
  async getContext({
    userId,
    contentId,
    skill,
    query,
    k = 4,
  } = {}) {
    const results = await this.retrieve({
      userId,
      contentId,
      skill,
      query,
      k,
    });

    return results
      .map((item, index) => {
        const timeBadge = item.metadata?.startTimeFormatted ? ` [${item.metadata.startTimeFormatted}]` : "";
        return `[Source ${index + 1}${timeBadge}]\n${item.text}`;
      })
      .join("\n\n");
  }
}

const learningRagService = new LearningRagService();

module.exports = {
  LearningRagService,
  learningRagService,
};
