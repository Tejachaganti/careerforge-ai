"use strict";

const { aiEngine } = require("../services/aiEngine");
const { buildAIBudgetConfig } = require("../config/ai.config");
const { toAIProviderError } = require("../utils/providerError");

/**
 * Compatibility adapters for upcoming Phase B-E feature integrations:
 * - Google Auth (Phase B)
 * - Notes & Tasks (Phase C)
 * - Communication English & Practice Centre (Phase D)
 * - Learning Hub & RAG (Phase E)
 */
function parseJsonResponse(rawText) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const arrayStart = cleaned.indexOf("[");
    const arrayEnd = cleaned.lastIndexOf("]");
    if (arrayStart !== -1 && arrayEnd > arrayStart) {
      return JSON.parse(cleaned.slice(arrayStart, arrayEnd + 1));
    }

    const objStart = cleaned.indexOf("{");
    const objEnd = cleaned.lastIndexOf("}");
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(cleaned.slice(objStart, objEnd + 1));
    }

    throw new Error("AI response did not contain valid JSON.");
  }
}

function createTextCompletionAdapter({ engine = aiEngine } = {}) {
  return {
    async generateText(input, options = {}) {
      return engine.generate(input, options);
    },
    async generateWithMetadata(input, options = {}) {
      return engine.generate(input, { ...options, returnMetadata: true });
    },
  };
}

function createStructuredJsonAdapter({ engine = aiEngine } = {}) {
  return {
    async generateJson(input, options = {}) {
      const raw = await engine.generate(input, options);
      return parseJsonResponse(raw);
    },
  };
}

function createStreamingTutorAdapter({ engine = aiEngine } = {}) {
  return {
    stream(input, options = {}) {
      return engine.generateStream(input, options);
    },
  };
}

function getIntegrationCapabilities() {
  const budget = buildAIBudgetConfig();
  return Object.freeze({
    phase: "A",
    readyFor: ["googleAuth", "notesTasks", "communication", "practice", "learningHub"],
    providers: {
      openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_ID.trim()),
    },
    budget,
    toAIProviderError,
  });
}

module.exports = {
  parseJsonResponse,
  createTextCompletionAdapter,
  createStructuredJsonAdapter,
  createStreamingTutorAdapter,
  getIntegrationCapabilities,
};
