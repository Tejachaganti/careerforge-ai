"use strict";

const { aiEngine, AIEngine } = require("./services/aiEngine");
const llm = require("./llm/llm");
const embeddings = require("./embeddings/embeddings");
const vectorStore = require("./vectorstore/vectorStore");
const { loadText } = require("./loaders/textLoader");
const { splitDocuments } = require("./splitters/textSplitter");
const { CAREERFORGE_SYSTEM_PROMPT } = require("./prompts/systemPrompt");
const adapters = require("./adapters/featureAdapters");

module.exports = Object.freeze({
  initialize: aiEngine.initialize.bind(aiEngine),
  initializeLLM: aiEngine.initializeLLM.bind(aiEngine),
  generate: aiEngine.generate.bind(aiEngine),
  generateStream: aiEngine.generateStream.bind(aiEngine),
  embed: aiEngine.embed.bind(aiEngine),
  split: aiEngine.split.bind(aiEngine),
  loadText: aiEngine.loadText.bind(aiEngine),
  health: aiEngine.health.bind(aiEngine),
  llm,
  embeddings,
  vectorStore,
  splitDocuments,
  systemPrompt: CAREERFORGE_SYSTEM_PROMPT,
  AIEngine,
  adapters,
});
