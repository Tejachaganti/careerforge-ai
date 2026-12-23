"use strict";

const DEFAULTS = Object.freeze({
  openRouterBaseUrl: "https://openrouter.ai/api/v1",
  model: "openai/gpt-4o-mini",
  embeddingsModel: "text-embedding-3-small",
  temperature: 0.3,
  // Conservative defaults keep low-credit providers usable.
  // maxTokens is output only; maxPromptTokens protects provider input limits.
  maxTokens: 256,
  maxPromptTokens: 500,
  maxContextCharacters: 1000,
  topK: 2,
  maxConversationMessages: 4,
  maxQuestionCharacters: 4000,
  chunkSize: 1000,
  chunkOverlap: 150,
  vectorStoreProvider: "mongodb",
  embeddingsProvider: "openai-compatible",
});

const SUPPORTED_VECTOR_STORES = Object.freeze(["memory", "mongodb", "atlas"]);
const SUPPORTED_EMBEDDINGS_PROVIDERS = Object.freeze(["openai-compatible", "openrouter"]);

module.exports = {
  DEFAULTS,
  SUPPORTED_VECTOR_STORES,
  SUPPORTED_EMBEDDINGS_PROVIDERS,
};
