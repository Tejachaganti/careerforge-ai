"use strict";

const { OpenAIEmbeddings } = require("@langchain/openai");
const { buildAIConfig } = require("../config/ai.config");

class EmbeddingsService {
  constructor() {
    this.client = null;
    this.terminalError = null;
    this.availability = "UNKNOWN";
    this.providers = new Map([["openai-compatible", this.createOpenAICompatibleClient.bind(this)], ["openrouter", this.createOpenAICompatibleClient.bind(this)]]);
  }

  createOpenAICompatibleClient(config) {
    const apiKey = config.embeddingsApiKey || config.apiKey;
    const baseURL = config.embeddingsBaseUrl || config.baseUrl;
    return new OpenAIEmbeddings({ apiKey, model: config.embeddingsModel, configuration: { baseURL, maxRetries: 0 } });
  }

  registerProvider(name, factory) {
    if (typeof name !== "string" || !name.trim()) throw new TypeError("Embeddings provider name must be a non-empty string.");
    if (typeof factory !== "function") throw new TypeError("Embeddings provider factory must be a function.");
    if (this.client) throw new Error("Cannot register an embeddings provider after initialization.");
    this.providers.set(name.trim().toLowerCase(), factory);
    return this;
  }

  wrapClientWithAvailabilityGuards(client) {
    if (!client || client.__availabilityGuarded) return client;

    const originalEmbedQuery = client.embedQuery.bind(client);
    const originalEmbedDocuments = client.embedDocuments.bind(client);

    client.__availabilityGuarded = true;
    client.isExhausted = () => this.isExhausted();
    client.getAvailability = () => this.getAvailability();
    client.recordTerminalError = (err) => this.recordTerminalError(err);
    client.recordSuccess = () => this.recordSuccess();

    client.embedQuery = async (query) => {
      if (this.isExhausted()) {
        const err = this.getTerminalError() || Object.assign(new Error("Embedding provider is unavailable."), { code: "AI_CREDITS_EXHAUSTED", status: 402 });
        throw err;
      }
      try {
        const result = await originalEmbedQuery(query);
        this.recordSuccess();
        return result;
      } catch (error) {
        const { toAIProviderError } = require("../utils/providerError");
        const mapped = toAIProviderError(error);
        const { isTerminalEmbeddingError } = require("../vectorstore/mongoVectorStore");
        if (isTerminalEmbeddingError(mapped)) {
          this.recordTerminalError(mapped);
        }
        throw mapped;
      }
    };

    client.embedDocuments = async (documents) => {
      if (this.isExhausted()) {
        const err = this.getTerminalError() || Object.assign(new Error("Embedding provider is unavailable."), { code: "AI_CREDITS_EXHAUSTED", status: 402 });
        throw err;
      }
      try {
        const result = await originalEmbedDocuments(documents);
        this.recordSuccess();
        return result;
      } catch (error) {
        const { toAIProviderError } = require("../utils/providerError");
        const mapped = toAIProviderError(error);
        const { isTerminalEmbeddingError } = require("../vectorstore/mongoVectorStore");
        if (isTerminalEmbeddingError(mapped)) {
          this.recordTerminalError(mapped);
        }
        throw mapped;
      }
    };

    return client;
  }

  initialize() {
    if (this.client) return this.client;
    const config = buildAIConfig();
    const factory = this.providers.get(config.embeddingsProvider);
    if (!factory) throw new Error(`No embeddings adapter is registered for '${config.embeddingsProvider}'. Register an adapter before initialization.`);
    const rawClient = factory(config);
    if (!rawClient || typeof rawClient.embedQuery !== "function" || typeof rawClient.embedDocuments !== "function") throw new Error(`Embeddings adapter '${config.embeddingsProvider}' did not return a valid LangChain embeddings instance.`);
    this.client = this.wrapClientWithAvailabilityGuards(rawClient);
    return this.client;
  }

  getClient() { return this.initialize(); }
  isInitialized() { return this.client !== null; }
  isCreditsExhausted() {
    const err = this.terminalError || this.client?.__terminalError;
    return err?.code === "AI_CREDITS_EXHAUSTED" || err?.status === 402;
  }
  isExhausted() {
    return this.availability === "UNAVAILABLE" || Boolean(this.getTerminalError());
  }
  isAvailable() {
    return this.availability === "AVAILABLE";
  }
  getAvailability() { return this.availability; }
  getTerminalError() {
    return this.terminalError || this.client?.__terminalError || null;
  }
  recordSuccess() {
    this.availability = "AVAILABLE";
    this.terminalError = null;
    if (this.client) this.client.__terminalError = null;
  }
  recordTerminalError(error) {
    if (!error) return;
    this.terminalError = error;
    this.availability = "UNAVAILABLE";
    if (this.client) this.client.__terminalError = error;
  }
  resetAvailability() {
    this.terminalError = null;
    this.availability = "UNKNOWN";
    if (this.client) this.client.__terminalError = null;
  }
}

module.exports = new EmbeddingsService();
