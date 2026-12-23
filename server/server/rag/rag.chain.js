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

    const maxPromptTokens = config.maxPromptTokens || 500;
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
    const maxContextChars = Math.min(
      request.maxContextCharacters ?? config.maxContextCharacters,
      config.maxContextCharacters,
      availableContextTokens * 4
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

    const answer = await this.ai.generate(messages, {
      requestPath: `rag_${request.promptType || "specialized"}`,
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
