"use strict";

const { randomUUID } = require("crypto");
const { DOCUMENT_TYPES, MAX_TAGS } = require("./knowledge.constants");
const { assertNonEmptyString, hashText, normalizeText, uniqueStrings } = require("./knowledge.utils");

function buildDocumentMetadata(input, { existing } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Document input must be an object.");
  const type = assertNonEmptyString(input.type, "type").toLowerCase();
  if (!DOCUMENT_TYPES.includes(type)) throw new Error(`Unsupported document type '${type}'. Supported types: ${DOCUMENT_TYPES.join(", ")}.`);
  const tags = uniqueStrings(input.tags, "tags");
  if (tags.length > MAX_TAGS) throw new Error(`tags cannot contain more than ${MAX_TAGS} values.`);
  const text = normalizeText(input.text);
  const now = new Date();
  return {
    documentId: existing ? existing.documentId : (input.documentId || randomUUID()),
    userId: assertNonEmptyString(input.userId, "userId"),
    type,
    title: assertNonEmptyString(input.title, "title"),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    source: typeof input.source === "string" && input.source.trim() ? input.source.trim() : "user_input",
    tags,
    version: existing ? existing.version + 1 : 1,
    hash: hashText(text),
    content: text,
  };
}

module.exports = { buildDocumentMetadata };
