"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildRagContext } = require("../rag/rag.context");
const { buildFilter, SearchService } = require("../knowledge/search.service");
const { toAIProviderError, AIProviderError } = require("../ai/utils/providerError");
const { buildDocumentMetadata } = require("../knowledge/document.metadata");
const { assertPromptBudget, estimateTokens } = require("../ai/utils/promptBudget");

test("RAG SearchFilter: enforces strict user isolation", () => {
  const filterForUserA = buildFilter({ userId: "user-A" });
  const filterForUserB = buildFilter({ userId: "user-B" });

  const docUserA = { metadata: { userId: "user-A", type: "resume" } };
  const docUserB = { metadata: { userId: "user-B", type: "resume" } };
  const docNoUser = { metadata: { type: "resume" } };

  assert.equal(filterForUserA(docUserA), true);
  assert.equal(filterForUserA(docUserB), false);
  assert.equal(filterForUserA(docNoUser), false);

  assert.equal(filterForUserB(docUserA), false);
  assert.equal(filterForUserB(docUserB), true);
});

test("RAG context: handles empty knowledge base gracefully", () => {
  const context = buildRagContext({ documents: [], conversation: [] });
  assert.equal(context, "");
});

test("RAG context: trims oversized documents deterministically to maxCharacters", () => {
  const largeDocs = [
    { content: "A".repeat(5000) },
    { content: "B".repeat(5000) },
  ];
  const context = buildRagContext({ documents: largeDocs, maxCharacters: 500 });
  assert.ok(context.length <= 500);
  assert.match(context, /Retrieved knowledge:/);
});

test("Document metadata: computes deterministic content hash and validates types", () => {
  const meta1 = buildDocumentMetadata({
    userId: "user-1",
    type: "resume",
    text: "Sample resume text for hash testing",
    title: "My Resume",
  });
  const meta2 = buildDocumentMetadata({
    userId: "user-1",
    type: "resume",
    text: "Sample resume text for hash testing",
    title: "My Resume",
  });
  assert.equal(meta1.hash, meta2.hash);
  assert.ok(meta1.documentId);
  assert.equal(meta1.version, 1);

  assert.throws(
    () => buildDocumentMetadata({ userId: "user-1", type: "invalid_type", text: "text" }),
    /type/
  );
});

test("Provider error mapping: correctly classifies all HTTP status codes and network faults", () => {
  assert.equal(toAIProviderError({ status: 401 }).code, "AI_AUTH_FAILED");
  assert.equal(toAIProviderError({ status: 402 }).code, "AI_CREDITS_EXHAUSTED");
  assert.equal(toAIProviderError({ message: "insufficient credits on account" }).code, "AI_CREDITS_EXHAUSTED");
  assert.equal(toAIProviderError({ status: 403 }).code, "AI_FORBIDDEN");
  assert.equal(toAIProviderError({ status: 404 }).code, "AI_MODEL_NOT_FOUND");
  assert.equal(toAIProviderError({ status: 408 }).code, "AI_TIMEOUT");
  assert.equal(toAIProviderError({ message: "request timed out" }).code, "AI_TIMEOUT");
  assert.equal(toAIProviderError({ status: 429 }).code, "AI_RATE_LIMITED");
  assert.equal(toAIProviderError({ status: 500 }).code, "AI_PROVIDER_UNAVAILABLE");
  assert.equal(toAIProviderError({ status: 502 }).code, "AI_PROVIDER_UNAVAILABLE");
  assert.equal(toAIProviderError({ status: 503 }).code, "AI_PROVIDER_UNAVAILABLE");
  assert.equal(toAIProviderError({ status: 504 }).code, "AI_PROVIDER_UNAVAILABLE");
  assert.equal(toAIProviderError({ message: "ECONNRESET socket hang up" }).code, "AI_PROVIDER_UNAVAILABLE");
});
