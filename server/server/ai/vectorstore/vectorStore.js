"use strict";

const { buildAIConfig } = require("../config/ai.config");

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Pure-JS in-memory vector store compatibility adapter.
 * Avoids importing `@langchain/classic` in Phase A while preserving the full
 * VectorStoreService contract (`create`, `addDocuments`, `similaritySearch`, etc.).
 */
class InMemoryVectorStore {
  constructor(embeddings) {
    this.embeddings = embeddings;
    this.records = [];
  }

  async addDocuments(documents) {
    const vectors = await this.embeddings.embedDocuments(documents.map((doc) => doc.pageContent));
    documents.forEach((doc, index) => {
      const id = doc.id || doc.metadata?.chunkId || `mem:${this.records.length + index}`;
      this.records.push({
        id,
        document: { pageContent: doc.pageContent, metadata: { ...(doc.metadata || {}), chunkId: id } },
        embedding: vectors[index] || [],
      });
    });
    return this.records.map((r) => r.id);
  }

  async similaritySearchWithScore(query, k = 4, filter) {
    const queryVector = await this.embeddings.embedQuery(query);
    let candidates = this.records;
    if (typeof filter === "function") {
      candidates = candidates.filter((entry) => filter(entry.document));
    } else if (filter && typeof filter === "object") {
      candidates = candidates.filter((entry) =>
        Object.entries(filter).every(([key, val]) => entry.document.metadata?.[key] === val)
      );
    }
    return candidates
      .map((entry) => [entry.document, cosineSimilarity(queryVector, entry.embedding)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, k);
  }

  async similaritySearch(query, k = 4, filter) {
    const results = await this.similaritySearchWithScore(query, k, filter);
    return results.map(([doc]) => doc);
  }

  async delete({ ids }) {
    const idSet = new Set(ids);
    this.records = this.records.filter((entry) => !idSet.has(entry.id));
  }
}

class VectorStoreService {
  constructor() {
    this.store = null;
    this.provider = null;
    this.embeddings = null;
    this.providers = new Map([
      ["memory", async ({ embeddings }) => new InMemoryVectorStore(embeddings)],
    ]);
  }

  registerProvider(name, factory) {
    if (typeof name !== "string" || !name.trim()) {
      throw new TypeError("Vector store provider name must be a non-empty string.");
    }
    if (typeof factory !== "function") {
      throw new TypeError("Vector store provider factory must be a function.");
    }
    if (this.store) {
      throw new Error("Cannot register a vector store provider after a store has been created.");
    }
    this.providers.set(name.trim().toLowerCase(), factory);
    return this;
  }

  async create({ embeddings, provider, options = {} } = {}) {
    const config = buildAIConfig();
    const selectedProvider = (provider || config.vectorStoreProvider).toLowerCase();
    if (!embeddings || typeof embeddings.embedQuery !== "function") {
      throw new TypeError("A valid embeddings implementation is required to create a vector store.");
    }
    if (!options || Array.isArray(options) || typeof options !== "object") {
      throw new TypeError("Vector store options must be an object.");
    }
    const factory = this.providers.get(selectedProvider);
    if (!factory) {
      throw new Error(`No vector store adapter is registered for '${selectedProvider}'. Register an adapter before creating it.`);
    }
    this.embeddings = embeddings;
    this.provider = selectedProvider;
    this.store = await factory({ embeddings, options });
    if (!this.store || typeof this.store.addDocuments !== "function" || typeof this.store.similaritySearch !== "function") {
      throw new Error(`Vector store adapter '${selectedProvider}' did not return a valid vector store instance.`);
    }
    return this;
  }

  requireStore() {
    if (!this.store) throw new Error("Vector store is not initialized. Call create() first.");
    return this.store;
  }

  async addDocuments(documents, options) {
    if (!Array.isArray(documents) || documents.length === 0) {
      throw new TypeError("addDocuments requires a non-empty array of Documents.");
    }
    return this.requireStore().addDocuments(documents, options);
  }

  async similaritySearch(query, k = 4, filter) {
    if (typeof query !== "string" || !query.trim()) {
      throw new TypeError("similaritySearch requires a non-empty query string.");
    }
    if (!Number.isInteger(k) || k < 1) {
      throw new TypeError("similaritySearch k must be a positive integer.");
    }
    return this.requireStore().similaritySearch(query, k, filter);
  }

  async similaritySearchWithScore(query, k = 4, filter) {
    if (typeof query !== "string" || !query.trim()) {
      throw new TypeError("similaritySearchWithScore requires a non-empty query string.");
    }
    if (!Number.isInteger(k) || k < 1) {
      throw new TypeError("similaritySearchWithScore k must be a positive integer.");
    }
    const store = this.requireStore();
    if (typeof store.similaritySearchWithScore === "function") {
      return store.similaritySearchWithScore(query, k, filter);
    }
    return (await store.similaritySearch(query, k, filter)).map((document) => [document, null]);
  }

  async delete(ids) {
    if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== "string" || !id)) {
      throw new TypeError("delete requires a non-empty array of document IDs.");
    }
    const store = this.requireStore();
    if (typeof store.delete !== "function") {
      throw new Error(`The ${this.provider} vector store does not support deletion by document ID.`);
    }
    return store.delete({ ids });
  }

  async clear() {
    this.requireStore();
    return this.create({ embeddings: this.embeddings, provider: this.provider });
  }

  isInitialized() {
    return this.store !== null;
  }
}

module.exports = new VectorStoreService();
module.exports.VectorStoreService = VectorStoreService;
module.exports.InMemoryVectorStore = InMemoryVectorStore;
module.exports.cosineSimilarity = cosineSimilarity;
