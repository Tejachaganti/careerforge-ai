"use strict";

const { DEFAULTS } = require("../constants/ai.constants");

function readString(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === null || value.trim() === "") {
    return fallback;
  }
  return value.trim();
}

function readNumber(name, fallback, { min, max }) {
  const raw = readString(name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`Invalid ${name}. It must be a number between ${min} and ${max}.`);
  }
  return value;
}

function requireValue(name, value) {
  if (!value) {
    throw new Error(`AI configuration error: ${name} must be configured.`);
  }
  return value;
}

function buildAIBudgetConfig() {
  return Object.freeze({
    maxTokens: readNumber("AI_MAX_TOKENS", DEFAULTS.maxTokens, { min: 1, max: 100000 }),
    maxPromptTokens: readNumber("AI_MAX_PROMPT_TOKENS", DEFAULTS.maxPromptTokens, { min: 128, max: 100000 }),
    maxContextCharacters: readNumber("AI_MAX_CONTEXT_CHARACTERS", DEFAULTS.maxContextCharacters, { min: 0, max: 50000 }),
    topK: readNumber("AI_TOP_K", DEFAULTS.topK, { min: 1, max: 20 }),
    maxConversationMessages: readNumber("AI_MAX_CONVERSATION_MESSAGES", DEFAULTS.maxConversationMessages, { min: 0, max: 50 }),
    maxQuestionCharacters: readNumber("AI_MAX_QUESTION_CHARACTERS", DEFAULTS.maxQuestionCharacters, { min: 1, max: 50000 }),
  });
}

function buildAIConfig() {
  const config = {
    apiKey: readString("OPENROUTER_API_KEY"),
    baseUrl: readString("OPENROUTER_BASE_URL", DEFAULTS.openRouterBaseUrl),
    model: readString("OPENROUTER_MODEL", DEFAULTS.model),
    siteUrl: readString("OPENROUTER_SITE_URL", readString("APP_URL")),
    appName: readString("OPENROUTER_APP_NAME", "CareerForge AI"),
    geminiApiKey: readString("GEMINI_API_KEY"),
    temperature: readNumber("AI_TEMPERATURE", DEFAULTS.temperature, { min: 0, max: 2 }),
    ...buildAIBudgetConfig(),
    fallbackModel: readString("AI_FALLBACK_MODEL"),
    embeddingsProvider: readString("AI_EMBEDDINGS_PROVIDER", DEFAULTS.embeddingsProvider).toLowerCase(),
    embeddingsApiKey: readString("AI_EMBEDDINGS_API_KEY"),
    embeddingsBaseUrl: readString("AI_EMBEDDINGS_BASE_URL"),
    embeddingsModel: readString("AI_EMBEDDINGS_MODEL", DEFAULTS.embeddingsModel),
    vectorStoreProvider: readString("AI_VECTOR_STORE_PROVIDER", DEFAULTS.vectorStoreProvider).toLowerCase(),
    chunkSize: readNumber("AI_TEXT_CHUNK_SIZE", DEFAULTS.chunkSize, { min: 1, max: 100000 }),
    chunkOverlap: readNumber("AI_TEXT_CHUNK_OVERLAP", DEFAULTS.chunkOverlap, { min: 0, max: 99999 }),
  };

  requireValue("OPENROUTER_API_KEY", config.apiKey);
  requireValue("OPENROUTER_BASE_URL", config.baseUrl);
  requireValue("OPENROUTER_MODEL", config.model);
  if (!config.embeddingsProvider) throw new Error("AI_EMBEDDINGS_PROVIDER must be configured.");
  if (!config.vectorStoreProvider) throw new Error("AI_VECTOR_STORE_PROVIDER must be configured.");
  if (config.chunkOverlap >= config.chunkSize) {
    throw new Error("AI_TEXT_CHUNK_OVERLAP must be smaller than AI_TEXT_CHUNK_SIZE.");
  }

  return Object.freeze(config);
}

function buildTextSplitterConfig() {
  const chunkSize = readNumber("AI_TEXT_CHUNK_SIZE", DEFAULTS.chunkSize, { min: 1, max: 100000 });
  const chunkOverlap = readNumber("AI_TEXT_CHUNK_OVERLAP", DEFAULTS.chunkOverlap, { min: 0, max: 99999 });
  if (chunkOverlap >= chunkSize) throw new Error("AI_TEXT_CHUNK_OVERLAP must be smaller than AI_TEXT_CHUNK_SIZE.");
  return Object.freeze({ chunkSize, chunkOverlap });
}

module.exports = { buildAIConfig, buildAIBudgetConfig, buildTextSplitterConfig };
