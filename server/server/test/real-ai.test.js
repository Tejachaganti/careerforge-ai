"use strict";
const test = require("node:test");
const { buildAIConfig } = require("../ai/config/ai.config");
const { messagesTokenEstimate } = require("../ai/utils/promptBudget");
const { MINIMAL_ASSISTANT_PROMPT } = require("../services/assistant/assistant.service");

test("optional real OpenRouter minimal greeting", { skip: process.env.RUN_REAL_AI_TEST !== "true" }, async () => {
  const AI = require("../ai");
  const config = buildAIConfig();
  const messages = [{ role: "system", content: MINIMAL_ASSISTANT_PROMPT }, { role: "user", content: "Hello, introduce yourself as CareerForge AI." }];
  const estimatedPromptTokens = messagesTokenEstimate(messages);
  try {
    const answer = await AI.generate(messages);
    console.log(JSON.stringify({ model: config.model, estimatedPromptTokens, maxOutputTokens: config.maxTokens, success: true }));
    if (!answer) throw new Error("Provider returned an empty response.");
  } catch (error) {
    console.log(JSON.stringify({ model: config.model, estimatedPromptTokens, maxOutputTokens: config.maxTokens, success: false, providerCode: typeof error?.code === "string" ? error.code : "AI_PROVIDER_ERROR" }));
    throw error;
  }
});
