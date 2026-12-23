"use strict";

const { ragService, RAGService } = require("./rag.service");
const { RAGChain } = require("./rag.chain");
const { PROMPT_TYPES, getPrompt } = require("./rag.prompt");
const { buildRagContext } = require("./rag.context");

module.exports = Object.freeze({ answer: ragService.answer.bind(ragService), RAGService, RAGChain, PROMPT_TYPES, getPrompt, buildRagContext });
