"use strict";

const llm = require("../llm/llm");
const embeddings = require("../embeddings/embeddings");
const vectorStore = require("../vectorstore/vectorStore");
const { loadText } = require("../loaders/textLoader");
const { splitDocuments } = require("../splitters/textSplitter");
const { CAREERFORGE_SYSTEM_PROMPT } = require("../prompts/systemPrompt");
const logger = require("../utils/logger");
const { documentRepository } = require("../../knowledge/document.repository");
const { toAIProviderError, getProviderDiagnostics } = require("../utils/providerError");
const { assertPromptBudget } = require("../utils/promptBudget");

function normalizeMessages(input, options) {
  if (typeof input === "string" && input.trim()) return [{ role: "system", content: options.systemPrompt || CAREERFORGE_SYSTEM_PROMPT }, { role: "user", content: input.trim() }];
  if (Array.isArray(input) && input.length > 0 && input.every((message) => message && typeof message.role === "string" && typeof message.content === "string")) return input;
  throw new TypeError("generate requires a non-empty prompt string or an array of messages with role and content strings.");
}

function responseText(response) {
  let text = "";
  if (typeof response?.content === "string") {
    text = response.content;
  } else if (Array.isArray(response?.content)) {
    text = response.content.map((part) => (typeof part === "string" ? part : part?.text || "")).join("");
  } else if (typeof response?.text === "string") {
    text = response.text;
  } else if (typeof response?.additional_kwargs?.reasoning_content === "string" && response.additional_kwargs.reasoning_content) {
    text = response.additional_kwargs.reasoning_content;
  } else {
    throw new Error("The AI model returned an unsupported response format.");
  }

  if (!text.trim() && typeof response?.additional_kwargs?.reasoning_content === "string") {
    text = response.additional_kwargs.reasoning_content;
  }

  // 1. Strip XML-like thinking / reasoning / thought tags
  let cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/\[thinking\][\s\S]*?\[\/thinking\]/gi, "")
    .replace(/\[thought\][\s\S]*?\[\/thought\]/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .trim();

  // 2. Strip explicit thinking headers / sections
  cleaned = cleaned
    .replace(/^(?:Here'?s a thinking process:?|Thinking Process:?|Internal Reasoning:?|Chain of Thought:?|Reasoning:?)\s*[\s\S]*?(?=\n\n(?:#{1,6}\s|[A-Z0-9]|\*\*))/i, "")
    .trim();

  // 3. Strip monologue reasoning intros
  if (/^(?:Hmm|Well|Okay|Alright|So|Let's see|Let's think|Here'?s a thinking process|I should|I need to),?\s+[\s\S]*?\n\n/i.test(cleaned)) {
    const afterMonologue = cleaned.replace(/^(?:Hmm|Well|Okay|Alright|So|Let's see|Let's think|Here'?s a thinking process|I should|I need to),?\s+[\s\S]*?\n\n/i, "").trim();
    if (afterMonologue.length > 20) {
      cleaned = afterMonologue;
    }
  }

  // Strip inline monologue if it transitions directly into a direct answer
  if (/^(?:I should|Let me|I need to)[\s\S]*?(?:You said|You mentioned|You told me)/i.test(cleaned)) {
    cleaned = cleaned.replace(/^[\s\S]*?(?=(?:You said|You mentioned|You told me))/i, "").trim();
  }

  // 4. Strip stray safety or system annotations
  cleaned = cleaned
    .replace(/^(?:User|Response|Prompt|Content)?\s*Safety:\s*\w+\s*/i, "")
    .trim();

  // 5. If the output is still just a thinking process trace without answer
  if (/^Here'?s a thinking process:/i.test(cleaned)) {
    cleaned = cleaned.replace(/^Here'?s a thinking process:[\s\S]*$/i, "").trim();
  }

  return cleaned;
}

function sanitizeBaseUrl(url) {
  if (!url || typeof url !== "string") return undefined;
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch (_) {
    return url.split("?")[0].slice(0, 100);
  }
}

class AIEngine {
  constructor({ llmService = llm, embeddingsService = embeddings, vectorStoreService = vectorStore } = {}) {
    this.llmService = llmService; this.embeddingsService = embeddingsService; this.vectorStoreService = vectorStoreService; this.initialized = false; this.initializationPromise = null; this.llmInitialized = false;
  }
  async initializeLLM() {
    this.llmService.initialize();
    this.llmInitialized = true;
    return this;
  }
  async initialize() {
    if (this.initialized) return this;
    if (!this.initializationPromise) {
      this.initializationPromise = (async () => {
        const embeddingClient = this.embeddingsService.initialize();
        await this.initializeLLM();
        await this.vectorStoreService.create({ embeddings: embeddingClient });
        await this.hydrateKnowledgeStore();
        this.initialized = true;
        logger.info("AI engine initialized");
        return this;
      })().catch((error) => {
        this.initializationPromise = null;
        throw error;
      });
    }
    return this.initializationPromise;
  }
  async hydrateKnowledgeStore() {
    try {
      const activeTerminalError =
        this.embeddingsService?.getTerminalError?.() ||
        this.vectorStoreService?.store?.terminalProviderError;
      if (
        activeTerminalError &&
        (activeTerminalError.code === "AI_CREDITS_EXHAUSTED" ||
          activeTerminalError.code === "AI_DAILY_QUOTA_EXHAUSTED")
      ) {
        logger.warn(
          "Skipping knowledge store hydration: embedding provider is currently unavailable (credits or quota exhausted)",
          { code: activeTerminalError.code }
        );
        return;
      }

      const documents = await documentRepository.findAll({ includeContent: true });
      for (const document of documents) {
        const value = typeof document.toObject === "function" ? document.toObject() : document;
        const { content, _id, __v, ...metadata } = value;
        const chunks = await splitDocuments(this.loadText(content, { ...metadata, userId: String(metadata.userId) }, "text"));
        for (let index = 0; index < chunks.length; index += 1) {
          const id = `${metadata.documentId}:${metadata.version}:${index}`;
          chunks[index].id = id;
          chunks[index].metadata = { ...chunks[index].metadata, chunkId: id, chunkIndex: index };
        }
        if (chunks.length) {
          try {
            await this.vectorStoreService.addDocuments(chunks);
          } catch (docError) {
            const firstReason =
              docError?.partialResult?.failedChunks?.[0]?.reason || docError?.message;
            if (/insufficient credits|AI_CREDITS_EXHAUSTED|AI_DAILY_QUOTA_EXHAUSTED/i.test(firstReason)) {
              logger.warn(
                "Halting knowledge store hydration: embedding provider exhausted",
                { documentId: metadata.documentId, error: firstReason }
              );
              break;
            }
            throw docError;
          }
        }
      }
      if (process.env.NODE_ENV !== "production") logger.info(`Knowledge store hydrated with ${documents.length} persisted document(s)`);
    } catch (error) {
      logger.warn("Knowledge store hydration encountered an error, continuing gracefully", { error: error.message });
    }
  }
  async generate(input, options = {}) {
    if (!options || Array.isArray(options) || typeof options !== "object") throw new TypeError("generate options must be an object.");
    try {
      // Direct generation must not bootstrap embeddings, vector store, or documents.
      await this.initializeLLM();
      const messages = normalizeMessages(input, options);
      const maxPromptTokens =
        options.maxPromptTokens ||
        this.llmService.config?.maxPromptTokens ||
        require("../config/ai.config").buildAIBudgetConfig().maxPromptTokens;
      const estimatedInputTokens = assertPromptBudget(messages, maxPromptTokens);
      const config = this.llmService.config || {};
      const effectiveMaxTokens =
        typeof options.maxTokens === "number" && options.maxTokens > 0
          ? options.maxTokens
          : config.maxTokens || 256;
      if (process.env.AI_DIAGNOSTICS === "true") {
        let providerHostname = "unknown";
        try {
          if (config.baseUrl) providerHostname = new URL(config.baseUrl).hostname;
        } catch (_) {}
        logger.info("AI generation request", {
          pid: process.pid,
          requestPath: options.requestPath || "unspecified",
          messageCount: messages.length,
          roles: messages.map((message) => message.role),
          charactersPerMessage: messages.map((message) => ({ role: message.role, characters: (message.content || "").length })),
          totalCharacters: messages.reduce((total, message) => total + (typeof message.content === "string" ? message.content.length : 0), 0),
          estimatedInputTokens,
          model: config.model,
          providerHostname,
          maxOutputTokens: effectiveMaxTokens,
        });
      }
      const client = this.llmService.getClient();
      const originalMaxTokens = client.maxTokens;
      const originalCompletionsMax = client.completions?.maxTokens;
      const originalResponsesMax = client.responses?.maxTokens;
      const originalModelKwargs = client.modelKwargs;
      const originalCompletionsModelKwargs = client.completions?.modelKwargs;
      const originalResponsesModelKwargs = client.responses?.modelKwargs;

      if (typeof options.maxTokens === "number" && options.maxTokens > 0) {
        client.maxTokens = options.maxTokens;
        if (client.completions) client.completions.maxTokens = options.maxTokens;
        if (client.responses) client.responses.maxTokens = options.maxTokens;
      }
      if (options.modelKwargs && typeof options.modelKwargs === "object") {
        const sanitizedKwargs = { ...options.modelKwargs };
        // Never attempt to disable reasoning on models/endpoints where reasoning is mandatory
        if (sanitizedKwargs.reasoning && (sanitizedKwargs.reasoning.effort === "none" || sanitizedKwargs.reasoning.effort === null || sanitizedKwargs.reasoning === false)) {
          delete sanitizedKwargs.reasoning;
        }
        if (sanitizedKwargs.reasoning_effort === "none" || sanitizedKwargs.reasoning_effort === null || sanitizedKwargs.reasoning_effort === false) {
          delete sanitizedKwargs.reasoning_effort;
        }
        if (sanitizedKwargs.enable_reasoning === false) {
          delete sanitizedKwargs.enable_reasoning;
        }
        if (Object.keys(sanitizedKwargs).length > 0) {
          client.modelKwargs = { ...client.modelKwargs, ...sanitizedKwargs };
          if (client.completions) client.completions.modelKwargs = { ...client.completions.modelKwargs, ...sanitizedKwargs };
          if (client.responses) client.responses.modelKwargs = { ...client.responses.modelKwargs, ...sanitizedKwargs };
        }
      }
      const timeoutMs =
        typeof options.timeoutMs === "number" && options.timeoutMs > 0
          ? options.timeoutMs
          : 45000;

      const invokeWithTimeout = async (invokeClient) => {
        let timer = null;
        try {
          return await Promise.race([
            invokeClient.invoke(messages),
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                const err = new Error(`AI provider timed out after ${timeoutMs}ms.`);
                err.code = "ETIMEDOUT";
                err.status = 408;
                reject(err);
              }, timeoutMs);
              timer.unref?.();
            }),
          ]);
        } finally {
          if (timer) clearTimeout(timer);
        }
      };

      try {
        let response;
        try {
          response = await invokeWithTimeout(client);
        } catch (firstErr) {
          const errStatus = Number(firstErr?.status || firstErr?.response?.status || 0);
          const errMsg = String(firstErr?.message || firstErr?.response?.data?.error?.message || "").toLowerCase();
          const hadReasoningKwarg = Boolean(options.modelKwargs && options.modelKwargs.reasoning);
          const isUnsupportedReasoningParam =
            errStatus === 400 &&
            hadReasoningKwarg &&
            /reasoning|unknown parameter|unrecognized|unsupported|extra_forbidden/i.test(errMsg);

          if (!isUnsupportedReasoningParam) {
            throw firstErr;
          }

          // Bounded 1-time fallback for free models that reject reasoning parameters with HTTP 400
          client.modelKwargs = originalModelKwargs;
          if (client.completions) client.completions.modelKwargs = originalCompletionsModelKwargs;
          if (client.responses) client.responses.modelKwargs = originalResponsesModelKwargs;
          response = await invokeWithTimeout(client);
        }
        const text = responseText(response);
        if (options.returnMetadata) {
          const finishReason =
            response?.response_metadata?.finish_reason ||
            response?.additional_kwargs?.finish_reason ||
            null;
          const tokenUsage =
            response?.response_metadata?.tokenUsage ||
            response?.response_metadata?.token_usage ||
            null;
          const modelName =
            response?.response_metadata?.model_name ||
            response?.additional_kwargs?.model ||
            config.model ||
            "unknown";
          return {
            text,
            rawContent: response?.content || "",
            finishReason,
            tokenUsage,
            modelName,
            responseShape:
              typeof response?.content === "string"
                ? "string"
                : Array.isArray(response?.content)
                ? "array"
                : typeof response?.content,
          };
        }
        return text;
      } finally {
        client.maxTokens = originalMaxTokens;
        if (client.completions) client.completions.maxTokens = originalCompletionsMax;
        if (client.responses) client.responses.maxTokens = originalResponsesMax;
        client.modelKwargs = originalModelKwargs;
        if (client.completions) client.completions.modelKwargs = originalCompletionsModelKwargs;
        if (client.responses) client.responses.modelKwargs = originalResponsesModelKwargs;
      }
    } catch (error) {
      if (typeof error?.code === "string" && error.code.startsWith("AI_PROMPT_")) throw error;
      // Never serialize provider request/config objects: they may contain auth headers.
      logger.error("AI client invoke failed", getProviderDiagnostics(error));
      throw toAIProviderError(error);
    }
  }
  async embed(input) {
    await this.initialize();
    if (typeof input === "string" && input.trim()) return this.embeddingsService.getClient().embedQuery(input);
    if (Array.isArray(input) && input.length > 0 && input.every((item) => typeof item === "string" && item.trim())) return this.embeddingsService.getClient().embedDocuments(input);
    throw new TypeError("embed requires a non-empty string or a non-empty array of non-empty strings.");
  }
  async split(documents, options) { return splitDocuments(documents, options); }
  loadText(text, metadata, format) { return loadText(text, metadata, format); }
  async health({ initialize = false } = {}) {
    try {
      if (initialize) await this.initialize(); else require("../config/ai.config").buildAIConfig();
      return { status: "healthy", configured: true, initialized: this.initialized, providerReachable: "not_tested", providerAuthenticationValid: "not_tested", creditsAvailable: "not_tested", services: { llm: this.llmService.isInitialized(), embeddings: this.embeddingsService.isInitialized(), vectorStore: this.vectorStoreService.isInitialized() } };
    } catch (error) {
      logger.error("AI engine health check failed", error);
      return { status: "unhealthy", error: error.message, services: { llm: this.llmService.isInitialized(), embeddings: this.embeddingsService.isInitialized(), vectorStore: this.vectorStoreService.isInitialized() } };
    }
  }
}

module.exports = { AIEngine, aiEngine: new AIEngine() };
