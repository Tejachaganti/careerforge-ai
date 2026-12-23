"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Document } = require("@langchain/core/documents");
const { Tiktoken } = require("js-tiktoken/lite");
const cl100kBase = require("js-tiktoken/ranks/cl100k_base");
const {
  MongoVectorStore,
  PartialEmbeddingIndexError,
  getEmbeddingTokenLimit,
} = require("../ai/vectorstore/mongoVectorStore");

function createMemoryVectorModel() {
  const records = new Map();
  return {
    records,
    find: (query = {}) => ({
      lean: async () => [...records.values()].filter((row) => {
        if (query.chunkId?.$in && !query.chunkId.$in.includes(row.chunkId)) return false;
        if (query["metadata.userId"] && row.metadata?.userId !== query["metadata.userId"]) return false;
        if (query["metadata.contentId"] && row.metadata?.contentId !== query["metadata.contentId"]) return false;
        if (query["metadata.skill"] && row.metadata?.skill !== query["metadata.skill"]) return false;
        if (query.embedding?.$exists && !Array.isArray(row.embedding)) return false;
        return true;
      }),
    }),
    bulkWrite: async (operations) => {
      for (const { updateOne } of operations) {
        const id = updateOne.filter.chunkId;
        const prior = records.get(id);
        records.set(id, { ...(prior || {}), ...updateOne.update.$set });
      }
      return { upsertedCount: operations.length };
    },
    deleteMany: async ({ chunkId } = {}) => {
      if (chunkId?.$in) chunkId.$in.forEach((id) => records.delete(id));
    },
  };
}

function lexicalVector(text) {
  const value = String(text).toLowerCase();
  return [/(?:\bsql\b|select|query)/.test(value) ? 1 : 0,
    /(?:\bdbms\b|database management)/.test(value) ? 1 : 0,
    /(?:\bschema\b|table)/.test(value) ? 1 : 0,
    0.01];
}

function createEmbeddings({ maxTokens = Infinity, rejectText = null } = {}) {
  const tokenizer = new Tiktoken(cl100kBase);
  const calls = [];
  return {
    calls,
    embedQuery: async (text) => lexicalVector(text),
    embedDocuments: async (texts) => {
      const tokenCount = texts.reduce((sum, text) => sum + tokenizer.encode(text).length, 0);
      calls.push({ texts, tokenCount });
      if (tokenCount > maxTokens) throw new Error(`${tokenCount} > ${maxTokens}: maximum input tokens exceeded`);
      if (rejectText && texts.some((text) => text.includes(rejectText))) throw new Error("controlled provider failure");
      return texts.map(lexicalVector);
    },
  };
}

test("embedding token cap stays below the observed provider limit and oversized payloads are split", async () => {
  assert.equal(getEmbeddingTokenLimit(undefined), 300);
  assert.equal(getEmbeddingTokenLimit(500), 300);

  const safeModel = createMemoryVectorModel();
  const safeEmbeddings = createEmbeddings({ maxTokens: 337 });
  const safeStore = new MongoVectorStore({ embeddings: safeEmbeddings, options: { model: safeModel, disableAtlasStage: true } });
  const longTranscriptChunk = Array.from({ length: 1000 }, (_, index) => `transcript${index}`).join(" ");
  await safeStore.addDocuments([new Document({
    id: "8865-token-regression",
    pageContent: longTranscriptChunk,
    metadata: { userId: "user-a", contentId: "video-a", startTimeFormatted: "00:42" },
  })]);
  assert.ok(safeEmbeddings.calls.length > 1, "a long transcript chunk is partitioned before provider submission");
  assert.ok(safeEmbeddings.calls.every((call) => call.tokenCount <= 300), "all requests stay safely below the observed 337-token provider ceiling");
  assert.ok(safeModel.records.has("8865-token-regression"));

  const model = createMemoryVectorModel();
  const embeddings = createEmbeddings({ maxTokens: 6 });
  const store = new MongoVectorStore({ embeddings, options: { model, maxInputTokens: 20, disableAtlasStage: true } });
  const text = Array.from({ length: 40 }, (_, index) => `${index % 2 ? "SQL query" : "database schema"} item${index}`).join(" ");

  await store.addDocuments([new Document({
    id: "oversized-chunk",
    pageContent: text,
    metadata: { userId: "user-a", contentId: "video-a", startTimeFormatted: "00:42" },
  })]);

  assert.ok(embeddings.calls.length > 1, "oversized input should be split into smaller requests");
  assert.ok(embeddings.calls.every((call) => call.tokenCount <= 20), "each initial request respects its configured token ceiling");
  assert.ok(embeddings.calls.some((call) => call.tokenCount > 6), "the mock provider exercises its reported hard limit");
  const payloads = embeddings.calls.map(({ texts }) => JSON.stringify(texts));
  assert.equal(new Set(payloads).size, payloads.length, "a rejected payload is never retried unchanged");
  assert.ok(embeddings.calls.some((call) => call.tokenCount <= 6), "the split requests fit the provider hard limit");
  assert.equal(model.records.size, 1, "fragment vectors are aggregated to the original persisted chunk");
  assert.equal(model.records.get("oversized-chunk").metadata.startTimeFormatted, "00:42");
  assert.equal(model.records.get("oversized-chunk").metadata.userId, "user-a");
});

test("successful batches persist while failed batches report only failed chunks and do not trigger another provider", async () => {
  const model = createMemoryVectorModel();
  const embeddings = createEmbeddings({ rejectText: "fail-this" });
  let paidFallbackCalls = 0;
  const store = new MongoVectorStore({
    embeddings,
    options: { model, maxInputTokens: 300, maxBatchTexts: 1, disableAtlasStage: true },
  });
  store.paidFallback = { embedDocuments: async () => { paidFallbackCalls += 1; } };
  const docs = [
    new Document({ id: "chunk-ok-1", pageContent: "SQL defines query language.", metadata: { userId: "u1", contentId: "v1", startSeconds: 10 } }),
    new Document({ id: "chunk-fail", pageContent: "fail-this provider input", metadata: { userId: "u1", contentId: "v1", startSeconds: 20 } }),
    new Document({ id: "chunk-ok-2", pageContent: "A schema describes tables.", metadata: { userId: "u1", contentId: "v1", startSeconds: 30 } }),
  ];

  await assert.rejects(store.addDocuments(docs), (error) => {
    assert.ok(error instanceof PartialEmbeddingIndexError);
    assert.deepEqual(error.partialResult.indexedChunkIds.sort(), ["chunk-ok-1", "chunk-ok-2"]);
    assert.deepEqual(error.partialResult.failedChunks.map(({ chunkId }) => chunkId), ["chunk-fail"]);
    assert.equal(error.partialResult.requestedChunks, 3);
    return true;
  });

  assert.deepEqual([...model.records.keys()].sort(), ["chunk-ok-1", "chunk-ok-2"]);
  assert.equal(model.records.get("chunk-ok-1").metadata.startSeconds, 10);
  assert.equal(model.records.get("chunk-ok-2").metadata.startSeconds, 30);
  assert.equal(embeddings.calls.length, 3, "each original batch is sent once");
  assert.equal(paidFallbackCalls, 0, "there is no paid embedding fallback call");
});

test("HTTP 402 marks embeddings unavailable and repeated indexing makes no provider call", async () => {
  const embeddingsService = require("../ai/embeddings/embeddings");
  embeddingsService.resetAvailability();
  const model = createMemoryVectorModel();
  let calls = 0;
  const embeddings = {
    embedQuery: async () => [],
    embedDocuments: async () => {
      calls += 1;
      throw Object.assign(new Error("Insufficient credits"), { status: 402 });
    },
  };
  const store = new MongoVectorStore({ embeddings, options: { model, maxBatchTexts: 1, disableAtlasStage: true } });
  const docs = [new Document({ id: "credit-failure", pageContent: "transcript evidence" })];
  await assert.rejects(store.addDocuments(docs), (error) => error.partialResult.status === "EMBEDDING_UNAVAILABLE");
  assert.equal(embeddingsService.getAvailability(), "UNAVAILABLE");
  await assert.rejects(store.addDocuments(docs), (error) => error.partialResult.status === "EMBEDDING_UNAVAILABLE");
  assert.equal(calls, 1, "a known 402 must not trigger another automatic provider request");
  embeddingsService.resetAvailability();
});

test("persisted timestamped video evidence is retrieved only inside the requested user and video scope", async () => {
  const model = createMemoryVectorModel();
  const store = new MongoVectorStore({ embeddings: createEmbeddings(), options: { model, disableAtlasStage: true } });
  const evidence = "SQL is used to query and manage data in relational databases.";
  await store.addDocuments([
    new Document({ id: "sql-evidence", pageContent: evidence, metadata: {
      userId: "user-a", contentId: "video-a", videoId: "XEqTRwT9cW4", startSeconds: 142,
      endSeconds: 158, startTimeFormatted: "02:22", endTimeFormatted: "02:38",
    } }),
    new Document({ id: "other-user", pageContent: evidence, metadata: { userId: "user-b", contentId: "video-a" } }),
  ]);

  const hits = await store.similaritySearchWithScore("What does SQL do?", 3, { userId: "user-a", contentId: "video-a" });
  assert.equal(hits.length, 1);
  assert.match(hits[0][0].pageContent, /SQL is used to query/);
  assert.equal(hits[0][0].metadata.startTimeFormatted, "02:22");
  assert.equal(hits[0][0].metadata.endTimeFormatted, "02:38");
  assert.equal(hits[0][0].metadata.videoId, "XEqTRwT9cW4");
});
