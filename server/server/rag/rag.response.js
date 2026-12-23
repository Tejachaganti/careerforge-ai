"use strict";

function estimateTokens(text) { return Math.ceil((typeof text === "string" ? text.length : 0) / 4); }
function calculateConfidence(sources) {
  if (!sources.length) return 0;
  const average = sources.reduce((total, source) => total + Math.max(0, Math.min(1, Number(source.score) || 0)), 0) / sources.length;
  return Number(average.toFixed(3));
}
function buildRagResponse({ answer, sources = [], prompt = "", processingTime, model }) {
  if (typeof answer !== "string" || !answer.trim()) throw new Error("RAG model returned an empty answer.");
  return {
    answer: answer.trim(),
    // Return only client-safe source descriptors; never leak stored metadata or text by default.
    sources: sources.map(({ metadata, score, rank }) => ({ documentId: metadata?.documentId, title: metadata?.title, type: metadata?.type, score, rank })),
    confidence: calculateConfidence(sources),
    tokensUsed: estimateTokens(prompt) + estimateTokens(answer),
    model: model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    processingTime,
  };
}

module.exports = { buildRagResponse };
