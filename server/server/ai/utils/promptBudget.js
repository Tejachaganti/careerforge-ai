"use strict";

function estimateTokens(value) {
  return Math.ceil(String(value || "").length / 4);
}

function messagesTokenEstimate(messages) {
  return (Array.isArray(messages) ? messages : []).reduce(
    (total, message) => total + estimateTokens(message?.content) + 4,
    0
  );
}

function assertPromptBudget(messages, maxPromptTokens) {
  const estimated = messagesTokenEstimate(messages);
  if (estimated > maxPromptTokens) {
    const error = new Error("This request is too large for the configured AI prompt budget.");
    error.code = "AI_PROMPT_TOO_LARGE";
    error.retryable = false;
    throw error;
  }
  return estimated;
}

module.exports = { estimateTokens, messagesTokenEstimate, assertPromptBudget };
