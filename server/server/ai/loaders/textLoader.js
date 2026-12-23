"use strict";

const { Document } = require("@langchain/core/documents");

function assertText(text) {
  if (typeof text !== "string" || !text.trim()) throw new TypeError("Text loader requires a non-empty string.");
}
function assertMetadata(metadata) {
  if (metadata === undefined) return {};
  if (!metadata || Array.isArray(metadata) || typeof metadata !== "object") throw new TypeError("Document metadata must be a plain object.");
  return metadata;
}

function loadText(text, metadata = {}, format = "text") {
  assertText(text);
  if (!["text", "markdown", "plain"].includes(format)) throw new Error("Unsupported text format. Use text, markdown, or plain.");
  return [new Document({ pageContent: text, metadata: { ...assertMetadata(metadata), format } })];
}

module.exports = { loadText };
