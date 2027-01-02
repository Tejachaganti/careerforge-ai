"use strict";

const OpenAI = require("openai");
const { buildAIConfig } = require("../config/ai.config");
const { toAIProviderError } = require("../utils/providerError");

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
  ].includes(code)) {
    return true;
  }
  const status = Number(error.status || error.statusCode || error.response?.status || 0);
  return status === 401 || status === 402 || status === 403 || status === 404;
}

/**
 * Compatibility embeddings service using the installed `openai` SDK.
 * Supports `registerProvider` so Phase E RAG adapters can plug in seamlessly.
 */
class EmbeddingsService {
  constructor() {
    this.client = null;
    this.terminalError = null;
    this.availability = "UNKNOWN";
    this.providers = new Map([
      ["openai-compatible", this.createOpenAICompatibleClient.bind(this)],
      ["openrouter", this.createOpenAICompatibleClient.bind(this)],
    ]);
  }

  createOpenAICompatibleClient(config) {
    const apiKey = config.embeddingsApiKey || config.apiKey;
    const baseURL = config.embeddingsBaseUrl || config.baseUrl;
    const sdk = new OpenAI({ apiKey, baseURL, maxRetries: 0 });
    return {
      async embedQuery(text) {
        const res = await sdk.embeddings.create({ model: config.embeddingsModel, input: text });
        return res?.data?.[0]?.embedding || [];
      },
      async embedDocuments(texts) {
        const res = await sdk.embeddings.create({ model: config.embeddingsModel, input: texts });
        return (res?.data || []).map((item) => item.embedding);
      },
    };
  }

  registerProvider(name, factory) {
    if (typeof name !== "string" || !name.trim()) {
      throw new TypeError("Embeddings provider name must be a non-empty string.");
    }
    if (typeof factory !== "function") {
      throw new TypeError("Embeddings provider factory must be a function.");
    }
    if (this.client) {
      throw new Error("Cannot register an embeddings provider after initialization.");
    }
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
        throw this.getTerminalError() || Object.assign(new Error("Embedding provider is unavailable."), { code: "AI_CREDITS_EXHAUSTED", status: 402 });
      }
      try {
        const result = await originalEmbedQuery(query);
        this.recordSuccess();
        return result;
      } catch (error) {
        const mapped = toAIProviderError(error);
        if (isTerminalEmbeddingError(mapped)) this.recordTerminalError(mapped);
        throw mapped;
      }
    };

    client.embedDocuments = async (documents) => {
      if (this.isExhausted()) {
        throw this.getTerminalError() || Object.assign(new Error("Embedding provider is unavailable."), { code: "AI_CREDITS_EXHAUSTED", status: 402 });
      }
      try {
        const result = await originalEmbedDocuments(documents);
        this.recordSuccess();
        return result;
      } catch (error) {
        const mapped = toAIProviderError(error);
        if (isTerminalEmbeddingError(mapped)) this.recordTerminalError(mapped);
        throw mapped;
      }
    };

    return client;
  }

  initialize() {
    if (this.client) return this.client;
    const config = buildAIConfig();
    const factory = this.providers.get(config.embeddingsProvider);
    if (!factory) {
      throw new Error(`No embeddings adapter is registered for '${config.embeddingsProvider}'.`);
    }
    const rawClient = factory(config);
    if (!rawClient || typeof rawClient.embedQuery !== "function" || typeof rawClient.embedDocuments !== "function") {
      throw new Error(`Embeddings adapter '${config.embeddingsProvider}' did not return a valid embeddings instance.`);
    }
    this.client = this.wrapClientWithAvailabilityGuards(rawClient);
    return this.client;
  }

  getClient() { return this.initialize(); }
  isInitialized() { return this.client !== null; }
  isExhausted() { return this.availability === "UNAVAILABLE" || Boolean(this.getTerminalError()); }
  isAvailable() { return this.availability === "AVAILABLE"; }
  getAvailability() { return this.availability; }
  getTerminalError() { return this.terminalError || this.client?.__terminalError || null; }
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
module.exports.EmbeddingsService = EmbeddingsService;
