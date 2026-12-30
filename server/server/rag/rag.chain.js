"use strict";

const AI = require("../ai");
const { retrieverService } = require("../knowledge/retriever.service");
const { assertNonEmptyString, assertPlainObject } = require("../knowledge/knowledge.utils");
const { buildRagContext } = require("./rag.context");
const { buildRagSystemPrompt } = require("./rag.prompt");
const { buildRagResponse } = require("./rag.response");
const logger = require("../ai/utils/logger");
const { buildAIConfig } = require("../ai/config/ai.config");
const { estimateTokens, assertPromptBudget } = require("../ai/utils/promptBudget");

const MAX_RAG_TIMEOUT_MS = 45000;

function resolveBoundedOverride(requested, configuredCeiling, { allowZero = false } = {}) {
  if (requested === undefined || requested === null) {
    return configuredCeiling;
  }
  if (typeof requested !== "number" || !Number.isFinite(requested)) {
    return configuredCeiling;
  }
  if (allowZero ? requested < 0 : requested <= 0) {
    return configuredCeiling;
  }
  return Math.min(Math.floor(requested), configuredCeiling);
}

class RAGChain {
  constructor({ ai = AI, retriever = retrieverService } = {}) {
    this.ai = ai;
    this.retriever = retriever;
  }

  async invoke(request) {
    assertPlainObject(request, "RAG request");
    const question = assertNonEmptyString(request.question, "question");
    const startedAt = process.hrtime.bigint();
    const config = buildAIConfig();

    if (request.skipRetrieval !== undefined && typeof request.skipRetrieval !== "boolean") {
      throw new TypeError("skipRetrieval must be a boolean.");
    }
    const retrievedSources = request.skipRetrieval ? [] : await this.retriever.retrieve(question, {
      userId: request.userId,
      type: request.documentType,
      metadata: request.metadataFilter,
      topK: Math.min(request.topK || config.topK, config.topK),
    });
    const supplementalDocuments = request.supplementalDocuments === undefined ? [] : request.supplementalDocuments;
    if (!Array.isArray(supplementalDocuments) || supplementalDocuments.some((item) => !item || typeof item.content !== "string")) {
      throw new TypeError("supplementalDocuments must be an array of documents with content strings.");
    }
    const sources = [...supplementalDocuments, ...retrievedSources];

    if (request.documentType === "resume" && sources.length === 0) {
      return buildRagResponse({
        answer: "I couldn't find relevant information in this resume to answer that. Please ask about details shown in the uploaded resume or upload a clearer version.",
        sources: [],
        prompt: question,
        processingTime: Number(process.hrtime.bigint() - startedAt) / 1e6,
        model: process.env.OPENROUTER_MODEL,
      });
    }

    if (process.env.NODE_ENV !== "production") {
      logger.info("RAG retrieval completed", {
        documentType: request.documentType,
        documentId: request.metadataFilter?.documentId,
        sources: sources.length,
      });
    }

    const configuredMaxPromptTokens =
      Number.isFinite(config.maxPromptTokens) && config.maxPromptTokens > 0
        ? config.maxPromptTokens
        : 500;
    const maxPromptTokens = resolveBoundedOverride(
      request.maxPromptTokens,
      configuredMaxPromptTokens
    );

    const basePromptTokens = estimateTokens(
      buildRagSystemPrompt({
        type: request.promptType,
        systemPrompt: request.systemPrompt,
        context: "",
      })
    );
    const questionTokens = estimateTokens(question);
    const safetyHeadroom = 16;
    const availableContextTokens = Math.max(
      0,
      maxPromptTokens - basePromptTokens - questionTokens - safetyHeadroom
    );
    const configuredMaxContextChars =
      Number.isFinite(config.maxContextCharacters) && config.maxContextCharacters >= 0
        ? config.maxContextCharacters
        : 1000;
    const boundedRequestedContextChars = resolveBoundedOverride(
      request.maxContextCharacters,
      configuredMaxContextChars,
      { allowZero: true }
    );
    const maxContextChars = Math.max(
      0,
      Math.min(
        boundedRequestedContextChars,
        configuredMaxContextChars,
        availableContextTokens * 4
      )
    );

    let context = buildRagContext({
      documents: sources,
      conversation: request.conversation,
      userContext: request.userContext,
      metadata: request.metadata,
      maxCharacters: maxContextChars,
      maxConversationMessages: config.maxConversationMessages,
    });

    let systemPrompt = buildRagSystemPrompt({
      type: request.promptType,
      systemPrompt: request.systemPrompt,
      context,
    });

    let messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: question },
    ];

    if (estimateTokens(systemPrompt) + questionTokens + 8 > maxPromptTokens) {
      context = buildRagContext({
        documents: [],
        conversation: request.conversation,
        maxCharacters: Math.floor(maxContextChars * 0.5),
        maxConversationMessages: 2,
      });
      systemPrompt = buildRagSystemPrompt({
        type: request.promptType,
        systemPrompt: request.systemPrompt,
        context,
      });
      messages = [
        { role: "system", content: systemPrompt },
        { role: "user", content: question },
      ];
    }

    if (estimateTokens(systemPrompt) + questionTokens + 8 > maxPromptTokens) {
      systemPrompt = buildRagSystemPrompt({
        type: request.promptType,
        systemPrompt: request.systemPrompt,
        context: "",
      });
      messages = [
        { role: "system", content: systemPrompt },
        { role: "user", content: question },
      ];
    }

    assertPromptBudget(messages, maxPromptTokens);

    const configuredMaxTokens =
      Number.isFinite(config.maxTokens) && config.maxTokens > 0
        ? config.maxTokens
        : 256;
    const hasValidMaxTokensOverride =
      typeof request.maxTokens === "number" &&
      Number.isFinite(request.maxTokens) &&
      request.maxTokens > 0;
    const effectiveMaxTokens = hasValidMaxTokensOverride
      ? Math.min(Math.floor(request.maxTokens), configuredMaxTokens)
      : undefined;

    const hasValidTimeoutOverride =
      typeof request.timeoutMs === "number" &&
      Number.isFinite(request.timeoutMs) &&
      request.timeoutMs > 0;
    const effectiveTimeoutMs = hasValidTimeoutOverride
      ? Math.min(Math.floor(request.timeoutMs), MAX_RAG_TIMEOUT_MS)
      : undefined;

    const answer = await this.ai.generate(messages, {
      requestPath: `rag_${request.promptType || "specialized"}`,
      maxPromptTokens,
      ...(effectiveMaxTokens !== undefined ? { maxTokens: effectiveMaxTokens } : {}),
      ...(effectiveTimeoutMs !== undefined ? { timeoutMs: effectiveTimeoutMs } : {}),
      ...(request.modelKwargs && typeof request.modelKwargs === "object" ? { modelKwargs: request.modelKwargs } : {}),
    });

    const processingTime = Number(process.hrtime.bigint() - startedAt) / 1e6;

    return buildRagResponse({
      answer,
      sources,
      prompt: `${systemPrompt}\n${question}`,
      processingTime: Math.round(processingTime),
      model: process.env.OPENROUTER_MODEL,
    });
  }
}

module.exports = { RAGChain, ragChain: new RAGChain() };
