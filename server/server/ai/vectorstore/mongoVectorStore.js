"use strict";

const { Document } = require("@langchain/core/documents");
const { Tiktoken } = require("js-tiktoken/lite");
const cl100kBase = require("js-tiktoken/ranks/cl100k_base");
const VectorDocument = require("../../models/VectorDocument");

// The configured OpenRouter-compatible embedding endpoint rejected an 8,865
// token request with an effective 337 token input limit. Reserve headroom for
// provider-side token accounting and never send more than 300 tokens per call.
const OBSERVED_PROVIDER_TOKEN_LIMIT = 337;
const DEFAULT_EMBEDDING_TOKEN_LIMIT = 300;
const MAX_SAFE_EMBEDDING_TOKEN_LIMIT = 300;
const MAX_EMBEDDING_TOKEN_LIMIT = 100;
const EMBEDDING_REQUEST_SIZE_LIMIT = /(?:\b\d+\s*>\s*\d+\b|too many tokens|maximum (?:input|context|token)|context length exceeded|input is too long)/i;

function isTerminalEmbeddingError(error) {
  if (!error) return false;
  const code = String(error.code || error.cause?.code || "").toUpperCase();
  if ([
    "AI_CREDITS_EXHAUSTED",
    "AI_DAILY_QUOTA_EXHAUSTED",
    "AI_AUTH_FAILED",
    "AI_FORBIDDEN",
    "AI_MODEL_NOT_FOUND",
    "AI_INVALID_REQUEST",
    "AI_EMBEDDING_CONFIG_FAILED",
    "AI_EMBEDDING_UNAVAILABLE",
  ].includes(code)) {
    return true;
  }
  const status = Number(error.status || error.statusCode || error.response?.status || error.cause?.status || 0);
  if (status === 402 || status === 401 || status === 403 || status === 404) {
    return true;
  }
  const text = String(error.message || error.safeDetails || "").toLowerCase();
  if (
    /402|insufficient (?:credits|quota|funds|balance)|payment required|credits exhausted|daily quota|free-models-per-day|billing|model not found|unauthorized|forbidden|embedding unavailable/i.test(text)
  ) {
    return true;
  }
  return false;
}

function getEmbeddingTokenLimit(configuredLimit = process.env.AI_EMBEDDING_MAX_INPUT_TOKENS) {
  const requested = Number(configuredLimit);
  const safeDefault = Number.isFinite(requested) && requested > 0
    ? Math.floor(requested)
    : DEFAULT_EMBEDDING_TOKEN_LIMIT;
  return Math.min(safeDefault, MAX_SAFE_EMBEDDING_TOKEN_LIMIT, OBSERVED_PROVIDER_TOKEN_LIMIT);
}

function createTokenizer() {
  return new Tiktoken(cl100kBase);
}

function splitTextByTokens(text, tokenizer, maxTokens) {
  const tokenIds = tokenizer.encode(String(text || ""));
  if (tokenIds.length <= maxTokens) return [{ text: String(text || ""), tokenCount: tokenIds.length }];
  const fragments = [];
  for (let start = 0; start < tokenIds.length; start += maxTokens) {
    const ids = tokenIds.slice(start, start + maxTokens);
    fragments.push({ text: tokenizer.decode(ids), tokenCount: ids.length });
  }
  return fragments;
}

function meanVectors(vectors) {
  if (!vectors.length) return null;
  if (vectors.length === 1) return vectors[0];
  const dimension = vectors[0].length;
  if (!vectors.every((vector) => Array.isArray(vector) && vector.length === dimension)) {
    throw new Error("Embedding provider returned vectors with inconsistent dimensions.");
  }
  return Array.from({ length: dimension }, (_, index) =>
    vectors.reduce((sum, vector) => sum + vector[index], 0) / vectors.length
  );
}

class PartialEmbeddingIndexError extends Error {
  constructor(partialResult) {
    const isUnavailable = Number(partialResult?.indexedChunks || 0) === 0;
    const status = isUnavailable ? "EMBEDDING_UNAVAILABLE" : "PARTIALLY_INDEXED";
    super(`Embedding indexing partially completed: ${partialResult.indexedChunks} of ${partialResult.requestedChunks} chunks indexed.`);
    this.name = "PartialEmbeddingIndexError";
    this.partialResult = {
      ...partialResult,
      status,
    };
  }
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  if (magnitude === 0) return 0;
  return dotProduct / magnitude;
}

class MongoVectorStore {
  constructor({ embeddings, options = {} } = {}) {
    if (!embeddings || typeof embeddings.embedQuery !== "function") {
      throw new TypeError("embeddings implementation with embedQuery and embedDocuments is required.");
    }
    this.embeddings = embeddings;
    this.options = options;
    this.indexName = options.indexName || process.env.ATLAS_VECTOR_INDEX_NAME || "vector_index";
    this.VectorDocument = options.model || VectorDocument;
    this.disableAtlasStage = options.disableAtlasStage || process.env.DISABLE_ATLAS_STAGE === "true";
    this.maxInputTokens = getEmbeddingTokenLimit(options.maxInputTokens);
    this.maxBatchTexts = Math.max(1, Number(options.maxBatchTexts) || 10);
    this.terminalProviderError = null;
  }

  async addDocuments(documents, options = {}) {
    if (!Array.isArray(documents) || documents.length === 0) {
      throw new TypeError("addDocuments requires a non-empty array of LangChain Documents.");
    }

    const { toAIProviderError, getProviderDiagnostics } = require("../utils/providerError");

    if (options?.force) {
      this.terminalProviderError = null;
      if (this.embeddings) this.embeddings.__terminalError = null;
    }

    const docMeta = documents.map((doc, index) => {
      const chunkId =
        doc.id ||
        doc.metadata?.chunkId ||
        doc.metadata?.id ||
        `${doc.metadata?.documentId || "doc"}:${doc.metadata?.chunkIndex ?? index}`;
      return { doc, chunkId, text: doc.pageContent };
    });

    const chunkIds = docMeta.map((item) => item.chunkId);

    // Idempotency: find already embedded chunks in VectorDocument
    const existingDocs = await this.VectorDocument.find(
      { chunkId: { $in: chunkIds }, embedding: { $exists: true, $not: { $size: 0 } } },
      { chunkId: 1, embedding: 1 }
    ).lean();

    const existingEmbeddingMap = new Map(
      (existingDocs || []).map((item) => [item.chunkId, item.embedding])
    );

    const neededToEmbed = docMeta.filter((item) => !existingEmbeddingMap.has(item.chunkId));

    const activeTerminalError = this.terminalProviderError || this.embeddings?.__terminalError;
    const isExhausted = Boolean(
      (typeof this.embeddings?.isExhausted === "function" && this.embeddings.isExhausted()) ||
      isTerminalEmbeddingError(activeTerminalError)
    );

    if (isExhausted && !options?.force && neededToEmbed.length > 0) {
      const failed = neededToEmbed.map((item) => ({
        chunkId: item.chunkId,
        reason: "EMBEDDING_UNAVAILABLE",
      }));
      const indexedChunkIds = docMeta
        .filter((item) => existingEmbeddingMap.has(item.chunkId))
        .map((item) => item.chunkId);
      const partialResult = {
        requestedChunks: chunkIds.length,
        indexedChunks: indexedChunkIds.length,
        indexedChunkIds,
        failedChunks: failed,
        maxInputTokens: this.maxInputTokens,
      };
      throw new PartialEmbeddingIndexError(partialResult);
    }

    const tokenizer = createTokenizer();
    const tasks = [];
    const taskCounts = new Map();
    for (const item of neededToEmbed) {
      const fragments = splitTextByTokens(item.text, tokenizer, Math.min(MAX_EMBEDDING_TOKEN_LIMIT, this.maxInputTokens));
      taskCounts.set(item.chunkId, fragments.length);
      fragments.forEach((fragment, fragmentIndex) => tasks.push({
        chunkId: item.chunkId,
        fragmentIndex,
        text: fragment.text,
        tokenCount: fragment.tokenCount,
      }));
    }

    const vectorsByChunk = new Map();
    const failedChunks = new Map();
    let indexedChunkIds = docMeta.filter((item) => existingEmbeddingMap.has(item.chunkId)).map((item) => item.chunkId);
    let terminalErrorEncountered = null;

    const markFailure = (task, error) => {
      if (!failedChunks.has(task.chunkId)) {
        failedChunks.set(task.chunkId, {
          chunkId: task.chunkId,
          reason: String(error?.message || "Embedding request failed").slice(0, 400),
        });
      }
    };

    const embedSafely = async (batch) => {
      if (!batch.length || terminalErrorEncountered) return;
      try {
        const vectors = await this.embeddings.embedDocuments(batch.map((task) => task.text));
        if (!Array.isArray(vectors) || vectors.length !== batch.length) {
          throw new Error(`Embedding provider returned ${vectors?.length || 0} vectors for ${batch.length} inputs.`);
        }
        if (typeof this.embeddings?.recordSuccess === "function") {
          this.embeddings.recordSuccess();
        }
        batch.forEach((task, index) => {
          if (!vectorsByChunk.has(task.chunkId)) vectorsByChunk.set(task.chunkId, []);
          vectorsByChunk.get(task.chunkId).push(vectors[index]);
        });
      } catch (embedError) {
        if (EMBEDDING_REQUEST_SIZE_LIMIT.test(String(embedError?.message || embedError))) {
          // Change the payload before retrying: bisect batches, then split a
          // single oversized text by model tokens. Never resend the same body.
          if (batch.length > 1) {
            const middle = Math.ceil(batch.length / 2);
            await embedSafely(batch.slice(0, middle));
            if (!terminalErrorEncountered) {
              await embedSafely(batch.slice(middle));
            }
            return;
          }
          const task = batch[0];
          if (task.tokenCount > 1) {
            const tokenIds = tokenizer.encode(task.text);
            const middle = Math.ceil(tokenIds.length / 2);
            const parts = [tokenIds.slice(0, middle), tokenIds.slice(middle)].filter((part) => part.length);
            taskCounts.set(task.chunkId, (taskCounts.get(task.chunkId) || 1) + parts.length - 1);
            for (const part of parts) {
              if (terminalErrorEncountered) break;
              await embedSafely([{
                ...task,
                text: tokenizer.decode(part),
                tokenCount: part.length,
              }]);
            }
            return;
          }
        }

        const mappedError = toAIProviderError(embedError);
        const isTerminal = isTerminalEmbeddingError(mappedError) || isTerminalEmbeddingError(embedError);
        // Log the full diagnostic only the first time a terminal error is recorded.
        // Subsequent calls blocked by the exhausted check should never reach here,
        // but guard against duplicate noise just in case.
        if (!this.terminalProviderError) {
          console.error("[MongoVectorStore] Embedding batch failed:", getProviderDiagnostics(mappedError));
        } else {
          console.warn("[MongoVectorStore] Embedding unavailable (terminal error already recorded).");
        }
        if (isTerminal) {
          this.terminalProviderError = mappedError;
          if (this.embeddings) this.embeddings.__terminalError = mappedError;
          require("../embeddings/embeddings").recordTerminalError(mappedError);
          terminalErrorEncountered = mappedError;
        }
        batch.forEach((task) => markFailure(task, mappedError));
      }
    };

    const persistCompleted = async () => {
      const readyItems = neededToEmbed.filter((item) => {
        const vectors = vectorsByChunk.get(item.chunkId) || [];
        return !failedChunks.has(item.chunkId) && vectors.length === taskCounts.get(item.chunkId);
      });
      if (!readyItems.length) return;
      const operations = readyItems.map((item) => ({
        updateOne: {
          filter: { chunkId: item.chunkId },
          update: { $set: {
            chunkId: item.chunkId,
            text: item.doc.pageContent,
            embedding: meanVectors(vectorsByChunk.get(item.chunkId)),
            metadata: { ...(item.doc.metadata || {}), chunkId: item.chunkId },
          } },
          upsert: true,
        },
      }));
      try {
        await this.VectorDocument.bulkWrite(operations);
        const completedIds = new Set(readyItems.map((item) => item.chunkId));
        indexedChunkIds.push(...completedIds);
        for (const id of completedIds) vectorsByChunk.delete(id);
      } catch (writeError) {
        readyItems.forEach((item) => markFailure(item, writeError));
      }
    };

    let batch = [];
    let batchTokens = 0;
    for (const task of tasks) {
      if (terminalErrorEncountered) {
        markFailure(task, terminalErrorEncountered);
        continue;
      }
      if (batch.length && (batch.length >= this.maxBatchTexts || batchTokens + task.tokenCount > this.maxInputTokens)) {
        await embedSafely(batch);
        await persistCompleted();
        batch = [];
        batchTokens = 0;
        if (terminalErrorEncountered) {
          markFailure(task, terminalErrorEncountered);
          continue;
        }
      }
      batch.push(task);
      batchTokens += task.tokenCount;
    }
    if (batch.length) {
      if (terminalErrorEncountered) {
        batch.forEach((task) => markFailure(task, terminalErrorEncountered));
      } else {
        await embedSafely(batch);
        await persistCompleted();
      }
    }

    // Preserve the existing idempotent refresh behavior for already indexed
    // chunks while retaining their vectors and keeping scope metadata intact.
    const existingOperations = docMeta
      .filter((item) => existingEmbeddingMap.has(item.chunkId))
      .map((item) => ({ updateOne: {
        filter: { chunkId: item.chunkId },
        update: { $set: {
          chunkId: item.chunkId,
          text: item.doc.pageContent,
          embedding: existingEmbeddingMap.get(item.chunkId),
          metadata: { ...(item.doc.metadata || {}), chunkId: item.chunkId },
        } },
        upsert: true,
      } }));
    if (existingOperations.length) {
      try {
        await this.VectorDocument.bulkWrite(existingOperations);
      } catch (writeError) {
        existingOperations.forEach((operation) => {
          const id = operation.updateOne.filter.chunkId;
          markFailure({ chunkId: id }, writeError);
          indexedChunkIds = indexedChunkIds.filter((indexedId) => indexedId !== id);
        });
      }
    }
    tokenizer.free?.();

    const failed = [...failedChunks.values()];
    const partialResult = {
      requestedChunks: chunkIds.length,
      indexedChunks: new Set(indexedChunkIds).size,
      indexedChunkIds: [...new Set(indexedChunkIds)],
      failedChunks: failed,
      maxInputTokens: this.maxInputTokens,
    };
    if (failed.length) throw new PartialEmbeddingIndexError(partialResult);
    return chunkIds;
  }

  async similaritySearch(query, k = 4, filter) {
    const results = await this.similaritySearchWithScore(query, k, filter);
    return results.map(([doc]) => doc);
  }

  async similaritySearchWithScore(query, k = 4, filter) {
    if (typeof query !== "string" || !query.trim()) {
      throw new TypeError("similaritySearch requires a non-empty query string.");
    }
    if (!Number.isInteger(k) || k < 1) {
      throw new TypeError("k must be a positive integer.");
    }

    const activeTerminalError = this.terminalProviderError || this.embeddings?.__terminalError;
    const isExhausted = Boolean(
      (typeof this.embeddings?.isExhausted === "function" && this.embeddings.isExhausted()) ||
      isTerminalEmbeddingError(activeTerminalError)
    );
    if (isExhausted) {
      throw activeTerminalError || Object.assign(new Error("Embedding provider is unavailable."), { code: "AI_EMBEDDING_UNAVAILABLE", status: 402 });
    }

    let queryVector;
    try {
      queryVector = await this.embeddings.embedQuery(query.trim());
      if (typeof this.embeddings?.recordSuccess === "function") {
        this.embeddings.recordSuccess();
      }
    } catch (error) {
      const { toAIProviderError } = require("../utils/providerError");
      const mapped = toAIProviderError(error);
      if (isTerminalEmbeddingError(mapped) || isTerminalEmbeddingError(error)) {
        this.terminalProviderError = mapped;
        if (this.embeddings) this.embeddings.__terminalError = mapped;
        require("../embeddings/embeddings").recordTerminalError(mapped);
        console.warn("[MongoVectorStore] Embedding unavailable; lexical fallback enabled.");
      }
      throw mapped;
    }
    return this.similaritySearchVectorWithScore(queryVector, k, filter);
  }

  async similaritySearchVectorWithScore(queryVector, k = 4, filter) {
    // 1. If Atlas Vector Search is enabled and not disabled, attempt native $vectorSearch aggregation stage
    if (!this.disableAtlasStage) {
      try {
        const mongoFilter = {};
        if (filter && typeof filter === "object" && typeof filter !== "function") {
          if (filter.userId) mongoFilter["metadata.userId"] = String(filter.userId);
          if (filter.contentId) mongoFilter["metadata.contentId"] = String(filter.contentId);
          if (filter.type) mongoFilter["metadata.type"] = filter.type;
          if (filter.skill) mongoFilter["metadata.skill"] = filter.skill;
        }

        const pipeline = [
          {
            $vectorSearch: {
              index: this.indexName,
              path: "embedding",
              queryVector,
              numCandidates: Math.max(k * 10, 20),
              limit: k,
              ...(Object.keys(mongoFilter).length > 0 ? { filter: mongoFilter } : {}),
            },
          },
          {
            $project: {
              chunkId: 1,
              text: 1,
              metadata: 1,
              score: { $meta: "vectorSearchScore" },
            },
          },
        ];

        const atlasResults = await this.VectorDocument.aggregate(pipeline);
        if (Array.isArray(atlasResults) && atlasResults.length > 0) {
          let mapped = atlasResults.map((row) => [
            new Document({
              pageContent: row.text,
              metadata: { ...(row.metadata || {}), chunkId: row.chunkId },
            }),
            Number(row.score) || 0,
          ]);

          if (typeof filter === "function") {
            mapped = mapped.filter(([doc]) => filter(doc));
          }
          return mapped.slice(0, k);
        }
      } catch (err) {
        // Fall through gracefully if $vectorSearch is unsupported on local MongoDB cluster
      }
    }

    // 2. Persistent fallback: Retrieve persisted vectors from MongoDB and compute exact cosine similarity
    const queryConditions = {};
    if (filter && typeof filter === "object" && typeof filter !== "function") {
      if (filter.userId) queryConditions["metadata.userId"] = String(filter.userId);
      if (filter.contentId) queryConditions["metadata.contentId"] = String(filter.contentId);
      if (filter.type) queryConditions["metadata.type"] = filter.type;
      if (filter.skill) queryConditions["metadata.skill"] = filter.skill;
    }

    const persistedDocs = await this.VectorDocument.find(queryConditions).lean();
    if (!persistedDocs || persistedDocs.length === 0) {
      return [];
    }

    let scored = persistedDocs.map((doc) => {
      const score = cosineSimilarity(queryVector, doc.embedding);
      const document = new Document({
        pageContent: doc.text,
        metadata: {
          ...(doc.metadata || {}),
          chunkId: doc.chunkId,
        },
      });
      return [document, score];
    });

    if (typeof filter === "function") {
      scored = scored.filter(([doc]) => filter(doc));
    }

    scored.sort((a, b) => b[1] - a[1]);
    return scored.slice(0, k);
  }

  async delete({ ids }) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new TypeError("delete requires a non-empty array of chunk IDs.");
    }
    await this.VectorDocument.deleteMany({ chunkId: { $in: ids } });
  }

  async clear() {
    await this.VectorDocument.deleteMany({});
  }
}

module.exports = {
  MongoVectorStore,
  cosineSimilarity,
  getEmbeddingTokenLimit,
  splitTextByTokens,
  PartialEmbeddingIndexError,
  isTerminalEmbeddingError,
};

