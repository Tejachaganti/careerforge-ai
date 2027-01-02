"use strict";

const llm = require("../llm/llm");
const embeddings = require("../embeddings/embeddings");
const vectorStore = require("../vectorstore/vectorStore");
const { loadText } = require("../loaders/textLoader");
const { splitDocuments } = require("../splitters/textSplitter");
const { CAREERFORGE_SYSTEM_PROMPT } = require("../prompts/systemPrompt");
const { buildAIConfig, buildAIBudgetConfig } = require("../config/ai.config");
const logger = require("../utils/logger");
const { toAIProviderError, getProviderDiagnostics } = require("../utils/providerError");
const { assertPromptBudget } = require("../utils/promptBudget");

const THINK_OPEN_TAGS = ["<think>", "<thought>", "<reasoning>"];
const THINK_CLOSE_MAP = {
  "<think>": "</think>",
  "<thought>": "</thought>",
  "<reasoning>": "</reasoning>",
};

const MAX_MODEL_ATTEMPTS = 2;
const FALLBACK_ELIGIBLE_CODES = new Set([
  "AI_MODEL_NOT_FOUND",
  "AI_RATE_LIMITED",
  "AI_PROVIDER_UNAVAILABLE",
  "AI_TIMEOUT",
]);

function extractRawChunkText(chunk) {
  if (typeof chunk === "string") return chunk;
  if (typeof chunk?.content === "string") return chunk.content;
  if (Array.isArray(chunk?.content)) {
    return chunk.content.map((part) => (typeof part === "string" ? part : part?.text || "")).join("");
  }
  if (typeof chunk?.text === "string") return chunk.text;
  return "";
}

function createThinkTagStreamFilter() {
  let buffer = "";
  let closingTag = null;

  const findPartialOpenPrefix = (str) => {
    const lower = str.toLowerCase();
    for (let len = Math.min(11, str.length); len >= 1; len -= 1) {
      const tail = lower.slice(-len);
      if (THINK_OPEN_TAGS.some((tag) => tag.startsWith(tail))) {
        return len;
      }
    }
    return 0;
  };

  return {
    push(piece) {
      if (!piece) return "";
      buffer += piece;
      let out = "";

      while (buffer.length > 0) {
        if (closingTag) {
          const closeIdx = buffer.toLowerCase().indexOf(closingTag);
          if (closeIdx === -1) {
            if (buffer.length > closingTag.length) {
              buffer = buffer.slice(-(closingTag.length - 1));
            }
            break;
          }
          buffer = buffer.slice(closeIdx + closingTag.length);
          closingTag = null;
          continue;
        }

        const lower = buffer.toLowerCase();
        let nextIdx = -1;
        let matchedTag = null;
        for (const tag of THINK_OPEN_TAGS) {
          const idx = lower.indexOf(tag);
          if (idx !== -1 && (nextIdx === -1 || idx < nextIdx)) {
            nextIdx = idx;
            matchedTag = tag;
          }
        }

        if (nextIdx !== -1) {
          if (nextIdx > 0) out += buffer.slice(0, nextIdx);
          buffer = buffer.slice(nextIdx + matchedTag.length);
          closingTag = THINK_CLOSE_MAP[matchedTag];
          continue;
        }

        const holdLen = findPartialOpenPrefix(buffer);
        const emitLen = buffer.length - holdLen;
        if (emitLen > 0) {
          out += buffer.slice(0, emitLen);
          buffer = buffer.slice(emitLen);
        }
        break;
      }

      return out;
    },
    flush() {
      if (closingTag) {
        buffer = "";
        return "";
      }
      const remaining = buffer;
      buffer = "";
      return remaining;
    },
  };
}

function normalizeMessages(input, options) {
  if (typeof input === "string" && input.trim()) {
    return [
      { role: "system", content: options.systemPrompt || CAREERFORGE_SYSTEM_PROMPT },
      { role: "user", content: input.trim() },
    ];
  }
  if (
    Array.isArray(input) &&
    input.length > 0 &&
    input.every((message) => message && typeof message.role === "string" && typeof message.content === "string")
  ) {
    return input;
  }
  throw new TypeError(
    "generate requires a non-empty prompt string or an array of messages with role and content strings."
  );
}

function responseText(response) {
  let text = "";
  const reasoningFallback =
    typeof response?.additional_kwargs?.reasoning_content === "string" &&
    response.additional_kwargs.reasoning_content
      ? response.additional_kwargs.reasoning_content
      : typeof response?.additional_kwargs?.reasoning === "string" &&
        response.additional_kwargs.reasoning
      ? response.additional_kwargs.reasoning
      : "";

  if (typeof response?.content === "string") {
    text = response.content;
  } else if (Array.isArray(response?.content)) {
    text = response.content
      .map((part) => (typeof part === "string" ? part : part?.text || part?.content || ""))
      .join("");
  } else if (typeof response?.text === "string") {
    text = response.text;
  } else if (reasoningFallback) {
    text = reasoningFallback;
  } else {
    throw new Error("The AI model returned an unsupported response format.");
  }

  if (!text.trim() && reasoningFallback) {
    text = reasoningFallback;
  }

  let cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/\[thinking\][\s\S]*?\[\/thinking\]/gi, "")
    .replace(/\[thought\][\s\S]*?\[\/thought\]/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .replace(/<(?:think|thought|reasoning)>[\s\S]*$/i, "")
    .trim();

  cleaned = cleaned
    .replace(/^(?:Here'?s a thinking process:?|Thinking Process:?|Internal Reasoning:?|Chain of Thought:?|Reasoning:?)\s*[\s\S]*?(?=\n\n(?:#{1,6}\s|[A-Z0-9]|\*\*))/i, "")
    .trim();

  if (/^(?:Hmm|Well|Okay|Alright|So|Let's see|Let's think|Here'?s a thinking process|I should|I need to),?\s+[\s\S]*?\n\n/i.test(cleaned)) {
    const afterMonologue = cleaned
      .replace(/^(?:Hmm|Well|Okay|Alright|So|Let's see|Let's think|Here'?s a thinking process|I should|I need to),?\s+[\s\S]*?\n\n/i, "")
      .trim();
    if (afterMonologue.length > 20) cleaned = afterMonologue;
  }

  cleaned = cleaned.replace(/^(?:User|Response|Prompt|Content)?\s*Safety:\s*\w+\s*/i, "").trim();

  if (/^Here'?s a thinking process:/i.test(cleaned)) {
    cleaned = cleaned.replace(/^Here'?s a thinking process:[\s\S]*$/i, "").trim();
  }

  return cleaned;
}

function isAbortLikeError(error) {
  if (!error || typeof error !== "object") return false;
  return error.name === "AbortError" || error.code === "ABORT_ERR" || error.code === "ERR_ABORTED";
}

function isTimeoutLikeError(error) {
  if (!error || typeof error !== "object") return false;
  return (
    error.code === "ETIMEDOUT" ||
    error.code === "ESOCKETTIMEDOUT" ||
    error.name === "TimeoutError" ||
    Number(error.status || error.statusCode) === 408
  );
}

function normalizeTimeoutError(error, timeoutMs) {
  if (error?.name === "TimeoutError" && !error?.code && !Number(error?.status || error?.statusCode)) {
    const err = new Error(error.message || `AI provider timed out after ${timeoutMs}ms.`);
    err.name = "TimeoutError";
    err.code = "ETIMEDOUT";
    err.status = 408;
    err.cause = error;
    return err;
  }
  return error;
}

function unwrapAbortCause(error) {
  if (!error || typeof error !== "object" || !error.cause || typeof error.cause !== "object") return null;
  const mappedCause = toAIProviderError(error.cause);
  return mappedCause.code !== "AI_PROVIDER_ERROR" ? mappedCause : null;
}

function computeMinFallbackBudgetMs(timeoutMs) {
  return Math.min(3000, Math.max(15, Math.floor(timeoutMs * 0.2)));
}

function buildClientAbortError(message = "Client disconnected or stopped generation.") {
  const abortErr = new Error(message);
  abortErr.name = "AbortError";
  abortErr.code = "CLIENT_ABORTED";
  return abortErr;
}

function sanitizeRequestedModelKwargs(rawKwargs) {
  if (!rawKwargs || typeof rawKwargs !== "object") return null;
  const sanitized = { ...rawKwargs };
  if (
    sanitized.reasoning &&
    (sanitized.reasoning.effort === "none" || sanitized.reasoning.effort === null || sanitized.reasoning === false)
  ) {
    delete sanitized.reasoning;
  }
  if (sanitized.reasoning_effort === "none" || sanitized.reasoning_effort === null || sanitized.reasoning_effort === false) {
    delete sanitized.reasoning_effort;
  }
  if (sanitized.enable_reasoning === false) {
    delete sanitized.enable_reasoning;
  }
  return Object.keys(sanitized).length > 0 ? sanitized : null;
}

function resolveFallbackTarget(llmService, config) {
  const primaryModel = typeof config?.model === "string" ? config.model.trim() : "";
  const fallbackClient = typeof llmService?.getFallbackClient === "function" ? llmService.getFallbackClient() : null;
  const rawFallbackModel =
    typeof llmService?.getFallbackModel === "function" ? llmService.getFallbackModel() : config?.fallbackModel;
  const fallbackModel = typeof rawFallbackModel === "string" ? rawFallbackModel.trim() : "";
  if (!fallbackClient || !fallbackModel || fallbackModel.toLowerCase() === primaryModel.toLowerCase()) {
    return { fallbackClient: null, fallbackModel: null };
  }
  return { fallbackClient, fallbackModel };
}

function classifyStreamFailure(error, { clientAborted, externalSignal, timedOut, timeoutMs }) {
  if (clientAborted || externalSignal?.aborted || error?.code === "CLIENT_ABORTED" || error?.code === "ERR_CANCELED") {
    return buildClientAbortError();
  }
  if (error?.code === "AI_EMPTY_RESPONSE") return error;
  if (typeof error?.code === "string" && error.code.startsWith("AI_PROMPT_")) return error;

  if (isAbortLikeError(error)) {
    const underlyingCause = unwrapAbortCause(error);
    if (underlyingCause) return underlyingCause;
  }

  const normalizedError = normalizeTimeoutError(error, timeoutMs);
  const mappedError = toAIProviderError(normalizedError);

  if (mappedError.code !== "AI_PROVIDER_ERROR" && mappedError.code !== "AI_TIMEOUT") return mappedError;
  if (isTimeoutLikeError(normalizedError) || mappedError.code === "AI_TIMEOUT") return mappedError;

  if (isAbortLikeError(error) && timedOut) {
    const timeoutErr = new Error(`AI provider timed out after ${timeoutMs}ms.`);
    timeoutErr.code = "ETIMEDOUT";
    timeoutErr.status = 408;
    return toAIProviderError(timeoutErr);
  }

  return mappedError;
}

class AIEngine {
  constructor({ llmService = llm, embeddingsService = embeddings, vectorStoreService = vectorStore, knowledgeHydrator = null } = {}) {
    this.llmService = llmService;
    this.embeddingsService = embeddingsService;
    this.vectorStoreService = vectorStoreService;
    this.knowledgeHydrator = knowledgeHydrator;
    this.initialized = false;
    this.initializationPromise = null;
    this.llmInitialized = false;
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
        if (typeof this.knowledgeHydrator === "function") {
          await this.knowledgeHydrator({ vectorStoreService: this.vectorStoreService, engine: this });
        }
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

  async generate(input, options = {}) {
    if (!options || Array.isArray(options) || typeof options !== "object") {
      throw new TypeError("generate options must be an object.");
    }
    const timeoutMs = typeof options.timeoutMs === "number" && options.timeoutMs > 0 ? options.timeoutMs : 45000;

    try {
      await this.initializeLLM();
      const messages = normalizeMessages(input, options);
      const maxPromptTokens =
        options.maxPromptTokens ||
        this.llmService.config?.maxPromptTokens ||
        buildAIBudgetConfig().maxPromptTokens;
      assertPromptBudget(messages, maxPromptTokens);

      const config = this.llmService.config || {};
      const primaryClient = this.llmService.getClient();
      const { fallbackClient, fallbackModel } = resolveFallbackTarget(this.llmService, config);
      const primaryModel = (typeof config.model === "string" && config.model.trim()) || "unknown";
      const sanitizedKwargs = sanitizeRequestedModelKwargs(options.modelKwargs);
      const deadlineAt = Date.now() + timeoutMs;
      const minFallbackBudgetMs = computeMinFallbackBudgetMs(timeoutMs);

      const invokeWithBudget = async (targetClient, invokeKwargs, attemptTimeoutMs) => {
        const originalMaxTokens = targetClient.maxTokens;
        const originalModelKwargs = targetClient.modelKwargs;
        if (typeof options.maxTokens === "number" && options.maxTokens > 0) {
          targetClient.maxTokens = options.maxTokens;
        }
        if (invokeKwargs) {
          targetClient.modelKwargs = { ...targetClient.modelKwargs, ...invokeKwargs };
        }

        let timer = null;
        try {
          return await Promise.race([
            targetClient.invoke(messages),
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                const err = new Error(`AI provider timed out after ${attemptTimeoutMs}ms.`);
                err.code = "ETIMEDOUT";
                err.status = 408;
                reject(err);
              }, attemptTimeoutMs);
              timer.unref?.();
            }),
          ]);
        } finally {
          if (timer) clearTimeout(timer);
          targetClient.maxTokens = originalMaxTokens;
          targetClient.modelKwargs = originalModelKwargs;
        }
      };

      let attemptsUsed = 0;
      let activeClient = primaryClient;
      let activeModel = primaryModel;
      let fallbackUsed = false;
      let primaryErrorCode = null;
      let currentKwargs = sanitizedKwargs;
      let response;

      while (attemptsUsed < MAX_MODEL_ATTEMPTS) {
        const remainingMs = deadlineAt - Date.now();
        if (remainingMs <= 0) {
          const timeoutErr = new Error(`AI provider timed out after ${timeoutMs}ms.`);
          timeoutErr.code = "ETIMEDOUT";
          timeoutErr.status = 408;
          const mappedTimeout = toAIProviderError(timeoutErr);
          if (fallbackUsed && primaryErrorCode) mappedTimeout.primaryErrorCode = primaryErrorCode;
          throw mappedTimeout;
        }

        attemptsUsed += 1;
        try {
          response = await invokeWithBudget(activeClient, currentKwargs, remainingMs);
          break;
        } catch (attemptErr) {
          const normalizedAttemptErr = normalizeTimeoutError(attemptErr, remainingMs);
          const mappedErr = toAIProviderError(normalizedAttemptErr);
          const remainingAfterFailure = deadlineAt - Date.now();
          const canFallback =
            !fallbackUsed &&
            attemptsUsed < MAX_MODEL_ATTEMPTS &&
            Boolean(fallbackClient) &&
            Boolean(fallbackModel) &&
            FALLBACK_ELIGIBLE_CODES.has(mappedErr.code) &&
            remainingAfterFailure >= minFallbackBudgetMs;

          if (!canFallback) {
            if (fallbackUsed && primaryErrorCode) mappedErr.primaryErrorCode = primaryErrorCode;
            throw mappedErr;
          }

          primaryErrorCode = mappedErr.code;
          fallbackUsed = true;
          activeClient = fallbackClient;
          activeModel = fallbackModel;
          currentKwargs = sanitizedKwargs;
          logger.warn("Primary AI model failed; switching to fallback model", {
            requestPath: options.requestPath || "unspecified",
            primaryModel,
            fallbackModel,
            primaryErrorCode,
          });
        }
      }

      const text = responseText(response);
      const resolvedModelName =
        response?.response_metadata?.model_name || response?.additional_kwargs?.model || activeModel || "unknown";
      const metadata = {
        fallbackModelUsed: fallbackUsed,
        modelUsed: resolvedModelName,
        primaryModel,
        primaryErrorCode,
      };
      if (typeof options.onMetadata === "function") options.onMetadata(metadata);

      if (options.returnMetadata) {
        const finishReason =
          response?.response_metadata?.finish_reason || response?.additional_kwargs?.finish_reason || null;
        const tokenUsage =
          response?.response_metadata?.tokenUsage || response?.response_metadata?.token_usage || null;
        return {
          text,
          rawContent: response?.content || "",
          finishReason,
          tokenUsage,
          modelName: resolvedModelName,
          ...metadata,
          responseShape:
            typeof response?.content === "string"
              ? "string"
              : Array.isArray(response?.content)
              ? "array"
              : typeof response?.content,
        };
      }
      return text;
    } catch (error) {
      if (typeof error?.code === "string" && error.code.startsWith("AI_PROMPT_")) throw error;
      const normalizedError = normalizeTimeoutError(error, timeoutMs);
      const mapped = toAIProviderError(normalizedError);
      if (error?.primaryErrorCode && !mapped.primaryErrorCode) mapped.primaryErrorCode = error.primaryErrorCode;
      logger.error("AI client invoke failed", getProviderDiagnostics(mapped));
      throw mapped;
    }
  }

  async *generateStream(input, options = {}) {
    if (!options || Array.isArray(options) || typeof options !== "object") {
      throw new TypeError("generateStream options must be an object.");
    }
    const externalSignal = options.signal || null;
    if (externalSignal?.aborted) throw buildClientAbortError("Request aborted.");

    await this.initializeLLM();
    const messages = normalizeMessages(input, options);
    const maxPromptTokens =
      options.maxPromptTokens ||
      this.llmService.config?.maxPromptTokens ||
      buildAIBudgetConfig().maxPromptTokens;
    assertPromptBudget(messages, maxPromptTokens);

    const config = this.llmService.config || {};
    const primaryClient = this.llmService.getClient();
    const { fallbackClient, fallbackModel } = resolveFallbackTarget(this.llmService, config);
    const primaryModel = (typeof config.model === "string" && config.model.trim()) || "unknown";
    const timeoutMs = typeof options.timeoutMs === "number" && options.timeoutMs > 0 ? options.timeoutMs : 45000;
    const deadlineAt = Date.now() + timeoutMs;
    const minFallbackBudgetMs = computeMinFallbackBudgetMs(timeoutMs);

    let attemptsUsed = 0;
    let activeClient = primaryClient;
    let activeModel = primaryModel;
    let fallbackUsed = false;
    let primaryErrorCode = null;
    let totalEmittedLength = 0;
    let metadataEmitted = false;

    const emitMetadataOnce = () => {
      if (metadataEmitted) return;
      metadataEmitted = true;
      if (typeof options.onMetadata === "function") {
        options.onMetadata({
          fallbackModelUsed: fallbackUsed,
          modelUsed: activeModel,
          primaryModel,
          primaryErrorCode,
        });
      }
    };

    while (attemptsUsed < MAX_MODEL_ATTEMPTS) {
      if (externalSignal?.aborted) throw buildClientAbortError();

      const remainingMs = deadlineAt - Date.now();
      if (remainingMs <= 0) {
        const timeoutErr = new Error(`AI provider timed out after ${timeoutMs}ms.`);
        timeoutErr.code = "ETIMEDOUT";
        timeoutErr.status = 408;
        const mappedTimeout = toAIProviderError(timeoutErr);
        if (fallbackUsed && primaryErrorCode) mappedTimeout.primaryErrorCode = primaryErrorCode;
        logger.error("AI client stream timeout", getProviderDiagnostics(mappedTimeout));
        throw mappedTimeout;
      }

      attemptsUsed += 1;
      const client = activeClient;
      const controller = new AbortController();
      let timedOut = false;
      let clientAborted = false;

      const onExternalAbort = () => {
        clientAborted = true;
        controller.abort();
      };
      if (externalSignal && typeof externalSignal.addEventListener === "function") {
        externalSignal.addEventListener("abort", onExternalAbort, { once: true });
      }

      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, remainingMs);
      timer.unref?.();

      const originalMaxTokens = client.maxTokens;
      if (typeof options.maxTokens === "number" && options.maxTokens > 0) {
        client.maxTokens = options.maxTokens;
      }

      const filter = createThinkTagStreamFilter();

      try {
        if (typeof client.stream === "function") {
          const stream = await client.stream(messages, { signal: controller.signal });
          for await (const chunk of stream) {
            if (clientAborted || externalSignal?.aborted) throw buildClientAbortError();
            if (timedOut) {
              const timeoutErr = new Error(`AI provider timed out after ${timeoutMs}ms.`);
              timeoutErr.code = "ETIMEDOUT";
              timeoutErr.status = 408;
              throw timeoutErr;
            }
            const rawPiece = extractRawChunkText(chunk);
            if (!rawPiece) continue;
            const visible = filter.push(rawPiece);
            if (visible) {
              emitMetadataOnce();
              totalEmittedLength += visible.length;
              yield visible;
            }
          }
        } else {
          const response = await client.invoke(messages, { signal: controller.signal });
          const fullText = responseText(response);
          if (fullText) {
            emitMetadataOnce();
            totalEmittedLength += fullText.length;
            yield fullText;
          }
        }

        if (clientAborted || externalSignal?.aborted) throw buildClientAbortError();
        if (timedOut) {
          const timeoutErr = new Error(`AI provider timed out after ${timeoutMs}ms.`);
          timeoutErr.code = "ETIMEDOUT";
          timeoutErr.status = 408;
          throw timeoutErr;
        }

        const tail = filter.flush();
        if (tail) {
          emitMetadataOnce();
          totalEmittedLength += tail.length;
          yield tail;
        }

        if (totalEmittedLength === 0) {
          const emptyErr = new Error("The AI model returned an empty response.");
          emptyErr.code = "AI_EMPTY_RESPONSE";
          emptyErr.status = 502;
          throw emptyErr;
        }

        emitMetadataOnce();
        return;
      } catch (error) {
        const classified = classifyStreamFailure(error, {
          clientAborted,
          externalSignal,
          timedOut,
          timeoutMs: remainingMs,
        });

        const remainingAfterFailure = deadlineAt - Date.now();
        const canFallback =
          !fallbackUsed &&
          attemptsUsed < MAX_MODEL_ATTEMPTS &&
          totalEmittedLength === 0 &&
          Boolean(fallbackClient) &&
          Boolean(fallbackModel) &&
          !clientAborted &&
          !externalSignal?.aborted &&
          classified?.code !== "CLIENT_ABORTED" &&
          FALLBACK_ELIGIBLE_CODES.has(classified?.code) &&
          remainingAfterFailure >= minFallbackBudgetMs;

        if (!canFallback) {
          if (fallbackUsed && primaryErrorCode && classified && typeof classified === "object") {
            classified.primaryErrorCode = primaryErrorCode;
          }
          if (
            classified?.code !== "CLIENT_ABORTED" &&
            classified?.code !== "AI_EMPTY_RESPONSE" &&
            !(typeof classified?.code === "string" && classified.code.startsWith("AI_PROMPT_"))
          ) {
            logger.error("AI client stream failed", getProviderDiagnostics(classified));
          }
          throw classified;
        }

        primaryErrorCode = classified.code;
        fallbackUsed = true;
        activeClient = fallbackClient;
        activeModel = fallbackModel;
        logger.warn("Primary AI stream failed before visible output; switching to fallback model", {
          requestPath: options.requestPath || "unspecified",
          primaryModel,
          fallbackModel,
          primaryErrorCode,
        });
      } finally {
        clearTimeout(timer);
        if (externalSignal && typeof externalSignal.removeEventListener === "function") {
          externalSignal.removeEventListener("abort", onExternalAbort);
        }
        client.maxTokens = originalMaxTokens;
      }
    }
  }

  async embed(input) {
    await this.initialize();
    if (typeof input === "string" && input.trim()) return this.embeddingsService.getClient().embedQuery(input);
    if (Array.isArray(input) && input.length > 0 && input.every((item) => typeof item === "string" && item.trim())) {
      return this.embeddingsService.getClient().embedDocuments(input);
    }
    throw new TypeError("embed requires a non-empty string or a non-empty array of non-empty strings.");
  }

  async split(documents, options) {
    return splitDocuments(documents, options);
  }

  loadText(text, metadata, format) {
    return loadText(text, metadata, format);
  }

  async health({ initialize = false } = {}) {
    try {
      if (initialize) await this.initialize();
      else buildAIConfig();
      return {
        status: "healthy",
        configured: true,
        initialized: this.initialized,
        providerReachable: "not_tested",
        providerAuthenticationValid: "not_tested",
        creditsAvailable: "not_tested",
        services: {
          llm: this.llmService.isInitialized(),
          fallbackLlm: Boolean(this.llmService.isFallbackInitialized?.()),
          embeddings: this.embeddingsService.isInitialized(),
          vectorStore: this.vectorStoreService.isInitialized(),
        },
      };
    } catch (error) {
      logger.error("AI engine health check failed", getProviderDiagnostics(error));
      return {
        status: "unhealthy",
        error: error.message,
        services: {
          llm: this.llmService.isInitialized(),
          embeddings: this.embeddingsService.isInitialized(),
          vectorStore: this.vectorStoreService.isInitialized(),
        },
      };
    }
  }
}

module.exports = { AIEngine, aiEngine: new AIEngine(), responseText, createThinkTagStreamFilter };
