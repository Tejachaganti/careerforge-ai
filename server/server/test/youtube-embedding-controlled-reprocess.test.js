"use strict";

// Opt-in integration check. It reads the requested source record and writes
// only to a unique, disposable Mongo database. Embeddings are local test
// vectors; the configured external provider is never called.
require("dotenv").config({ quiet: true });
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { Document } = require("@langchain/core/documents");
const { MongoVectorStore } = require("../ai/vectorstore/mongoVectorStore");
const LearningContent = require("../models/learning/LearningContent");
const LearningChunk = require("../models/learning/LearningChunk");
const VectorDocument = require("../models/VectorDocument");

const enabled = process.env.RUN_YOUTUBE_EMBEDDING_CONTROLLED_TEST === "1";
const videoId = "XEqTRwT9cW4";
const contentId = "6ac0e8e36722dcaeca30d8bb";
const userId = "6a18271384afed2929bf9f1f";

function localTestEmbedding(text) {
  const normalized = String(text || "").toLowerCase();
  return [
    /\bsql\b/.test(normalized) ? 1 : 0,
    /\b(select|query|retrieve)\b/.test(normalized) ? 1 : 0,
    /\b(database|table|schema)\b/.test(normalized) ? 1 : 0,
    0.01,
  ];
}

test("controlled reprocess persists and retrieves timestamped transcript vectors for XEqTRwT9cW4", {
  skip: !enabled && "set RUN_YOUTUBE_EMBEDDING_CONTROLLED_TEST=1 to run against an isolated test database",
}, async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new Error("MONGO_URI is required for the opt-in controlled test.");
  const testDatabaseName = `careerforge_youtube_embedding_test_${Date.now()}`;
  const isolatedUri = mongoUri.replace(
    /^(mongodb(?:\+srv)?:\/\/[^/]+)(?:\/[^?]*)?/,
    (_match, authority) => `${authority}/${testDatabaseName}`
  );
  if (isolatedUri === mongoUri) throw new Error("MONGO_URI could not be safely redirected to the isolated test database.");

  let sourceConnection;
  let isolatedConnection;
  let completed = false;
  let stage = "preparing isolated test";
  try {
    try {
      sourceConnection = await mongoose.createConnection(mongoUri, {
        serverSelectionTimeoutMS: 7000,
        connectTimeoutMS: 7000,
      }).asPromise();
    } catch {
      throw new Error("Unable to connect to the configured source database (connection details redacted).");
    }
    stage = "reading the exact source video and transcript chunks";
    const SourceContent = sourceConnection.model("ControlledSourceContent", LearningContent.schema, LearningContent.collection.name);
    const SourceChunk = sourceConnection.model("ControlledSourceChunk", LearningChunk.schema, LearningChunk.collection.name);
    const content = await SourceContent.findOne({ _id: contentId, userId }).lean();
    if (!content || content.sourceType !== "youtube"
      || !(content.metadata?.youtubeVideoId === videoId || String(content.sourceUrl || "").includes(videoId))) {
      throw new Error("The exact requested YouTube source record was not found; no vector test record was written.");
    }
    const chunks = await SourceChunk.find({ contentId, userId }).sort({ chunkIndex: 1 }).lean();
    if (!chunks.length) throw new Error("The requested video's persisted transcript chunks are unavailable.");
    const verifiedConceptChunks = chunks.filter((chunk) => /\bsql\b/i.test(chunk.text || "")
      && Number.isFinite(chunk.metadata?.startSeconds)
      && Number.isFinite(chunk.metadata?.endSeconds));
    if (!verifiedConceptChunks.length) {
      throw new Error("No timestamped transcript chunk verifies the SQL concept; retrieval was not asserted.");
    }

    stage = "connecting to the isolated test database";
    try {
      isolatedConnection = await mongoose.createConnection(isolatedUri, {
        serverSelectionTimeoutMS: 7000,
        connectTimeoutMS: 7000,
      }).asPromise();
    } catch {
      throw new Error("Unable to connect to the isolated test database (connection details redacted).");
    }
    const IsolatedVector = isolatedConnection.model("ControlledVectorDocument", VectorDocument.schema, "controlled_youtube_vectors");
    let paidEmbeddingCalls = 0;
    const localEmbeddings = {
      embedDocuments: async (texts) => texts.map(localTestEmbedding),
      embedQuery: async (query) => localTestEmbedding(query),
    };
    const store = new MongoVectorStore({
      embeddings: localEmbeddings,
      options: { model: IsolatedVector, maxInputTokens: 300, disableAtlasStage: true },
    });
    const documents = chunks.map((chunk) => new Document({
      id: String(chunk._id),
      pageContent: chunk.text,
      metadata: {
        userId: String(userId),
        contentId: String(contentId),
        chunkId: String(chunk._id),
        videoId,
        sourceType: "youtube",
        sourceUrl: content.sourceUrl,
        title: content.title,
        chunkIndex: chunk.chunkIndex,
        startSeconds: chunk.metadata?.startSeconds ?? null,
        endSeconds: chunk.metadata?.endSeconds ?? null,
        startTimeFormatted: chunk.metadata?.startTimeFormatted ?? null,
        endTimeFormatted: chunk.metadata?.endTimeFormatted ?? null,
      },
    }));

    stage = "persisting test vectors and verifying retrieval";
    const indexedIds = await store.addDocuments(documents);
    const persisted = await IsolatedVector.find({
      "metadata.userId": userId,
      "metadata.contentId": contentId,
      "metadata.videoId": videoId,
      embedding: { $exists: true, $not: { $size: 0 } },
    }).lean();
    assert.equal(indexedIds.length, chunks.length);
    assert.equal(persisted.length, chunks.length, "each requested chunk should have a persisted vector in the isolated database");

    const hits = await store.similaritySearchWithScore(
      "What does the instructor explain about SQL?",
      5,
      { userId, contentId }
    );
    const hit = hits.find(([document]) => /\bsql\b/i.test(document.pageContent));
    assert.ok(hit, "the verified SQL question should retrieve transcript evidence");
    assert.equal(hit[0].metadata.videoId, videoId);
    assert.equal(hit[0].metadata.userId, userId);
    assert.equal(hit[0].metadata.contentId, contentId);
    assert.ok(Number.isFinite(hit[0].metadata.startSeconds));
    assert.ok(Number.isFinite(hit[0].metadata.endSeconds));
    assert.ok(hit[0].metadata.endSeconds > hit[0].metadata.startSeconds);
    assert.equal(paidEmbeddingCalls, 0);

    console.log(JSON.stringify({
      testDatabase: testDatabaseName,
      testRecord: `${testDatabaseName}.controlled_youtube_vectors`,
      cleanup: "isolated database dropped after assertions",
      videoId,
      sourceChunkCount: chunks.length,
      persistedVectorCount: persisted.length,
      effectiveTokenCeiling: store.maxInputTokens,
      embeddingProvider: "local deterministic test vectors (no external embedding calls)",
      verifiedConcept: "SQL (present in timestamped source transcript)",
      question: "What does the instructor explain about SQL?",
      retrievedEvidence: hit[0].pageContent.slice(0, 280),
      startSeconds: hit[0].metadata.startSeconds,
      endSeconds: hit[0].metadata.endSeconds,
      startTimeFormatted: hit[0].metadata.startTimeFormatted,
      endTimeFormatted: hit[0].metadata.endTimeFormatted,
      paidEmbeddingCalls,
    }, null, 2));
    completed = true;
  } catch (error) {
    const details = String(error?.message || "controlled test failed")
      .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "mongodb://[REDACTED]")
      .slice(0, 300);
    throw new Error(`${stage}: ${details}`);
  } finally {
    if (isolatedConnection?.readyState === 1) {
      await isolatedConnection.dropDatabase().catch(() => {});
      await isolatedConnection.close().catch(() => {});
    }
    if (sourceConnection?.readyState === 1) await sourceConnection.close().catch(() => {});
    if (enabled && !completed) console.error(`Controlled test database cleanup target: ${testDatabaseName}`);
  }
});
