"use strict";

const OpenAI = require("openai");
const { buildAIConfig } = require("../config/ai.config");
const { extractReasoningDetailsText } = require("../utils/responseExtractor");

function normalizeModelName(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeOpenAIMessages(messages) {
  return (Array.isArray(messages) ? messages : []).map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));
}

/**
 * Compatibility chat client backed by the already-installed `openai` SDK.
 * Exposes `.invoke()` and `.stream()` matching the AIEngine / LangChain contract
 * without requiring `@langchain/openai` or `@langchain/core` in Phase A.
 */
class OpenAICompatibleChatAdapter {
  constructor({ apiKey, baseURL, model, temperature, maxTokens, defaultHeaders }) {
    this.model = model;
    this.temperature = temperature;
    this.maxTokens = maxTokens;
    this.modelKwargs = undefined;
    this._sdk = new OpenAI({
      apiKey,
      baseURL,
      maxRetries: 0,
      defaultHeaders,
    });
  }

  _buildPayload(messages, stream = false) {
    const payload = {
      model: this.model,
      messages: normalizeOpenAIMessages(messages),
      temperature: this.temperature,
      max_tokens: this.maxTokens,
      stream,
    };
    if (this.modelKwargs && typeof this.modelKwargs === "object") {
      Object.assign(payload, this.modelKwargs);
    }
    return payload;
  }

  async invoke(messages, options = {}) {
    const payload = this._buildPayload(messages, false);
    const completion = await this._sdk.chat.completions.create(payload, {
      signal: options.signal,
    });
    if (completion?.error) {
      const err = new Error(completion.error?.message || "OpenRouter returned an embedded provider error.");
      err.status = Number(completion.error?.code || completion.error?.status || 502) || 502;
      err.response = { status: err.status, data: { error: completion.error } };
      throw err;
    }
    const choice = completion?.choices?.[0];
    const msg = choice?.message || {};
    const resolvedReasoning =
      msg.reasoning_content ||
      msg.reasoning ||
      extractReasoningDetailsText(msg.reasoning_details) ||
      "";
    return {
      content: msg.content ?? "",
      additional_kwargs: {
        model: completion?.model || this.model,
        response_id: completion?.id || null,
        choice_count: Array.isArray(completion?.choices) ? completion.choices.length : 0,
        finish_reason: choice?.finish_reason ?? choice?.native_finish_reason ?? null,
        ...(msg.refusal ? { refusal: msg.refusal } : {}),
        ...(resolvedReasoning ? { reasoning_content: resolvedReasoning } : {}),
        ...(msg.reasoning ? { reasoning: msg.reasoning } : {}),
      },
      response_metadata: {
        model_name: completion?.model || this.model,
        response_id: completion?.id || null,
        choice_count: Array.isArray(completion?.choices) ? completion.choices.length : 0,
        finish_reason: choice?.finish_reason ?? choice?.native_finish_reason ?? null,
        token_usage: completion?.usage || null,
      },
    };
  }

  async *stream(messages, options = {}) {
    const payload = this._buildPayload(messages, true);
    const stream = await this._sdk.chat.completions.create(payload, {
      signal: options.signal,
    });
    for await (const part of stream) {
      const delta = part?.choices?.[0]?.delta?.content;
      if (typeof delta === "string" && delta.length > 0) {
        yield { content: delta };
      }
    }
  }
}

class LLMService {
  constructor() {
    this.client = null;
    this.fallbackClient = null;
    this.config = null;
  }

  createClient(modelName, config = this.config) {
    const resolvedConfig = config || buildAIConfig();
    const cleanModel = normalizeModelName(modelName);
    if (!cleanModel) return null;

    return new OpenAICompatibleChatAdapter({
      apiKey: resolvedConfig.apiKey,
      baseURL: resolvedConfig.baseUrl,
      model: cleanModel,
      temperature: resolvedConfig.temperature,
      maxTokens: resolvedConfig.maxTokens,
      defaultHeaders: {
        ...(resolvedConfig.siteUrl ? { "HTTP-Referer": resolvedConfig.siteUrl } : {}),
        "X-Title": resolvedConfig.appName,
      },
    });
  }

  initialize() {
    if (this.client) return this.client;
    this.config = buildAIConfig();
    this.client = this.createClient(this.config.model, this.config);

    const primaryModel = normalizeModelName(this.config.model);
    const fallbackModel = normalizeModelName(this.config.fallbackModel);
    if (fallbackModel && fallbackModel.toLowerCase() !== primaryModel.toLowerCase()) {
      this.fallbackClient = this.createClient(fallbackModel, this.config);
    } else {
      this.fallbackClient = null;
    }

    return this.client;
  }

  getClient() {
    return this.initialize();
  }

  getFallbackClient() {
    this.initialize();
    return this.fallbackClient;
  }

  getFallbackModel() {
    this.initialize();
    return this.fallbackClient ? normalizeModelName(this.config?.fallbackModel) : null;
  }

  isInitialized() {
    return this.client !== null;
  }

  isFallbackInitialized() {
    return this.fallbackClient !== null;
  }
}

module.exports = new LLMService();
module.exports.LLMService = LLMService;
module.exports.OpenAICompatibleChatAdapter = OpenAICompatibleChatAdapter;
