"use strict";

const { MemoryVectorStore } = require("@langchain/classic/vectorstores/memory");
const { MongoVectorStore } = require("./mongoVectorStore");
const { buildAIConfig } = require("../config/ai.config");

class VectorStoreService {
  constructor() {
    this.store = null;
    this.provider = null;
    this.embeddings = null;
    this.providers = new Map([
      ["memory", async ({ embeddings }) => new MemoryVectorStore(embeddings)],
      ["mongodb", async ({ embeddings, options }) => new MongoVectorStore({ embeddings, options })],
      ["atlas", async ({ embeddings, options }) => new MongoVectorStore({ embeddings, options })],
    ]);
  }

  registerProvider(name, factory) {
    if (typeof name !== "string" || !name.trim()) throw new TypeError("Vector store provider name must be a non-empty string.");
    if (typeof factory !== "function") throw new TypeError("Vector store provider factory must be a function.");
    if (this.store) throw new Error("Cannot register a vector store provider after a store has been created.");
    this.providers.set(name.trim().toLowerCase(), factory);
    return this;
  }

  async create({ embeddings, provider, options = {} } = {}) {
    const config = buildAIConfig();
    const selectedProvider = (provider || config.vectorStoreProvider).toLowerCase();
    if (!embeddings || typeof embeddings.embedQuery !== "function") throw new TypeError("A LangChain embeddings implementation is required to create a vector store.");
    if (!options || Array.isArray(options) || typeof options !== "object") throw new TypeError("Vector store options must be an object.");
    const factory = this.providers.get(selectedProvider);
    if (!factory) throw new Error(`No vector store adapter is registered for '${selectedProvider}'. Register an adapter before creating it.`);
    this.embeddings = embeddings;
    this.provider = selectedProvider;
    this.store = await factory({ embeddings, options });
    if (!this.store || typeof this.store.addDocuments !== "function" || typeof this.store.similaritySearch !== "function") throw new Error(`Vector store adapter '${selectedProvider}' did not return a valid vector store instance.`);
    return this;
  }

  requireStore() { if (!this.store) throw new Error("Vector store is not initialized. Call create() first."); return this.store; }
  async addDocuments(documents, options) {
    if (!Array.isArray(documents) || documents.length === 0) throw new TypeError("addDocuments requires a non-empty array of LangChain Documents.");
    return this.requireStore().addDocuments(documents, options);
  }
  async similaritySearch(query, k = 4, filter) {
    if (typeof query !== "string" || !query.trim()) throw new TypeError("similaritySearch requires a non-empty query string.");
    if (!Number.isInteger(k) || k < 1) throw new TypeError("similaritySearch k must be a positive integer.");
    return this.requireStore().similaritySearch(query, k, filter);
  }
  async similaritySearchWithScore(query, k = 4, filter) {
    if (typeof query !== "string" || !query.trim()) throw new TypeError("similaritySearchWithScore requires a non-empty query string.");
    if (!Number.isInteger(k) || k < 1) throw new TypeError("similaritySearchWithScore k must be a positive integer.");
    const store = this.requireStore();
    if (typeof store.similaritySearchWithScore === "function") return store.similaritySearchWithScore(query, k, filter);
    return (await store.similaritySearch(query, k, filter)).map((document) => [document, null]);
  }
  async delete(ids) {
    if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== "string" || !id)) throw new TypeError("delete requires a non-empty array of document IDs.");
    const store = this.requireStore();
    if (typeof store.delete !== "function") throw new Error(`The ${this.provider} vector store does not support deletion by document ID.`);
    return store.delete({ ids });
  }
  async clear() {
    this.requireStore();
    return this.create({ embeddings: this.embeddings, provider: this.provider });
  }
  isInitialized() { return this.store !== null; }
}

module.exports = new VectorStoreService();
