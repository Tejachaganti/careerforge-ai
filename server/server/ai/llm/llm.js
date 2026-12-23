"use strict";

const { ChatOpenAI } = require("@langchain/openai");
const { buildAIConfig } = require("../config/ai.config");

class LLMService {
  constructor() { this.client = null; this.config = null; }

  initialize() {
    if (this.client) return this.client;
    this.config = buildAIConfig();
    this.client = new ChatOpenAI({
      apiKey: this.config.apiKey,
      model: this.config.model,
      temperature: this.config.temperature,
      maxTokens: this.config.maxTokens,
      configuration: {
        baseURL: this.config.baseUrl,
        defaultHeaders: {
          ...(this.config.siteUrl ? { "HTTP-Referer": this.config.siteUrl } : {}),
          "X-Title": this.config.appName,
        },
        maxRetries: 0,
      },
    });
    return this.client;
  }

  getClient() { return this.initialize(); }
  isInitialized() { return this.client !== null; }
}

module.exports = new LLMService();
