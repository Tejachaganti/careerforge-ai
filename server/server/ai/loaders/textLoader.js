"use strict";

function assertText(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new TypeError("Text loader requires a non-empty string.");
  }
}

function assertMetadata(metadata) {
  if (metadata === undefined) return {};
  if (!metadata || Array.isArray(metadata) || typeof metadata !== "object") {
    throw new TypeError("Document metadata must be a plain object.");
  }
  return metadata;
}

/**
 * Lightweight Document-compatible loader adapter.
 * Produces `{ pageContent, metadata }` objects without requiring `@langchain/core`.
 */
function loadText(text, metadata = {}, format = "text") {
  assertText(text);
  if (!["text", "markdown", "plain"].includes(format)) {
    throw new Error("Unsupported text format. Use text, markdown, or plain.");
  }
  return [{ pageContent: text, metadata: { ...assertMetadata(metadata), format } }];
}

module.exports = { loadText };
