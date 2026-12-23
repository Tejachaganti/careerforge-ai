"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const controller = require("../controllers/learningContentController");
const { learningContentService } = require("../services/learning/content/learningContent.service");
const { transcriptService } = require("../services/learning/content/transcript.service");
const { learningSummaryService } = require("../services/learning/content/learningSummary.service");
const { learningChunkService } = require("../services/learning/content/learningChunk.service");
const { learningRagService } = require("../services/learning/rag/learningRag.service");
const LearningContent = require("../models/learning/LearningContent");

test("YouTube creation persists content and consumes vector status returned by RAG indexing", async () => {
  const originals = {
    createContent: learningContentService.createContent,
    updateProcessingStatus: learningContentService.updateProcessingStatus,
    saveTranscript: learningContentService.saveTranscript,
    getTranscript: transcriptService.getTranscript,
    fetchMetadata: transcriptService.fetchMetadata,
    summarizeVideo: learningSummaryService.summarizeVideo,
    createChunksFromSegments: learningChunkService.createChunksFromSegments,
    indexContent: learningRagService.indexContent,
    findByIdAndUpdate: LearningContent.findByIdAndUpdate,
  };

  const content = {
    _id: "content-test-id",
    userId: "user-test-id",
    skill: "sql",
    sourceType: "youtube",
    sourceUrl: "https://youtu.be/XEqTRwT9cW4",
    title: "SQL Tutorial",
    processingStatus: "pending",
    metadata: {},
  };
  let indexOutcome = { vectorStatus: "EMBEDDING_INDEXED", indexedChunks: 2, requestedChunks: 2 };
  let summaryValue = "Transcript grounded summary.";
  let lastPersistedUpdate;

  learningContentService.createContent = async () => content;
  learningContentService.updateProcessingStatus = async () => content;
  learningContentService.saveTranscript = async (data) => ({ ...content, ...data, _id: content._id, skill: content.skill, sourceUrl: content.sourceUrl, sourceType: content.sourceType });
  transcriptService.getTranscript = async () => ({
    videoId: "XEqTRwT9cW4",
    transcript: "SQL uses SELECT statements to retrieve rows from a table.",
    language: "en",
    durationSeconds: 12,
    segments: [{ text: "SQL uses SELECT statements to retrieve rows from a table.", start: 0, duration: 12 }],
  });
  transcriptService.fetchMetadata = async () => null;
  learningSummaryService.summarizeVideo = async () => ({ summary: summaryValue });
  learningChunkService.createChunksFromSegments = async () => ({ chunkCount: 2 });
  learningRagService.indexContent = async () => {
    if (indexOutcome instanceof Error) throw indexOutcome;
    return indexOutcome;
  };
  LearningContent.findByIdAndUpdate = async (_id, update) => {
    lastPersistedUpdate = update;
    return content;
  };

  const originalWarn = console.warn;
  console.warn = () => {};

  try {
    const scenarios = [
      { outcome: { vectorStatus: "EMBEDDING_INDEXED", indexedChunks: 2, requestedChunks: 2 }, expected: "EMBEDDING_INDEXED" },
      { outcome: { vectorStatus: "EMBEDDING_UNAVAILABLE", status: "EMBEDDING_UNAVAILABLE", indexedChunks: 0, requestedChunks: 2 }, expected: "EMBEDDING_UNAVAILABLE" },
      { outcome: { vectorStatus: "PARTIALLY_INDEXED", indexedChunks: 1, requestedChunks: 2 }, expected: "PARTIALLY_INDEXED" },
      { outcome: Object.assign(new Error("index write failed"), { partialResult: null }), expected: "FAILED" },
      { outcome: Object.assign(new Error("Insufficient credits"), { code: "AI_CREDITS_EXHAUSTED" }), expected: "EMBEDDING_UNAVAILABLE" },
    ];

    for (const scenario of scenarios) {
      indexOutcome = scenario.outcome;
      summaryValue = "Transcript grounded summary.";
      let responseCode;
      let responseBody;
      const res = {
        status(code) { responseCode = code; return this; },
        json(body) { responseBody = body; return this; },
      };
      await controller.addYouTubeContent({ user: { _id: content.userId }, body: { skill: "sql", sourceUrl: content.sourceUrl } }, res);
      assert.equal(responseCode, 201);
      assert.equal(responseBody.success, true);
      assert.equal(responseBody.data.metadata.vectorStatus, scenario.expected);
      assert.equal(lastPersistedUpdate.$set["metadata.vectorStatus"], scenario.expected);
      assert.equal(responseBody.data.transcript, "SQL uses SELECT statements to retrieve rows from a table.");
      assert.equal(responseBody.data.chunkCount, 2);
    }

    // An empty AI response must route through the existing deterministic
    // transcript summary fallback and still create the content.
    indexOutcome = { vectorStatus: "EMBEDDING_UNAVAILABLE", indexedChunks: 0, requestedChunks: 2 };
    summaryValue = "";
    let emptySummaryResponse;
    const res = { status() { return this; }, json(body) { emptySummaryResponse = body; return this; } };
    await controller.addYouTubeContent({ user: { _id: content.userId }, body: { skill: "sql", sourceUrl: content.sourceUrl } }, res);
    assert.equal(emptySummaryResponse.success, true);
    assert.ok(emptySummaryResponse.data.summary.length > 0);
    assert.equal(emptySummaryResponse.data.metadata.vectorStatus, "EMBEDDING_UNAVAILABLE");
  } finally {
    console.warn = originalWarn;
    Object.assign(learningContentService, {
      createContent: originals.createContent,
      updateProcessingStatus: originals.updateProcessingStatus,
      saveTranscript: originals.saveTranscript,
    });
    Object.assign(transcriptService, { getTranscript: originals.getTranscript, fetchMetadata: originals.fetchMetadata });
    learningSummaryService.summarizeVideo = originals.summarizeVideo;
    learningChunkService.createChunksFromSegments = originals.createChunksFromSegments;
    learningRagService.indexContent = originals.indexContent;
    LearningContent.findByIdAndUpdate = originals.findByIdAndUpdate;
  }
});

test("lexical fallback returns matching chunks scoped to the requesting owner and content", async () => {
  const LearningChunk = require("../models/learning/LearningChunk");
  const originalFind = LearningChunk.find;
  let findCriteria;
  LearningChunk.find = (criteria) => {
    findCriteria = criteria;
    return {
      sort() { return this; },
      limit() { return this; },
      lean: async () => [{
        _id: "chunk-1",
        userId: criteria.userId,
        contentId: criteria.contentId,
        chunkIndex: 0,
        text: "SQL SELECT retrieves rows from a database table.",
        metadata: { startTimeFormatted: "00:02" },
      }],
    };
  };
  try {
    const rows = await learningRagService.retrieveLexically({
      query: "How does SELECT retrieve rows?",
      userId: "owner-1",
      contentId: "content-1",
      k: 3,
    });
    assert.deepEqual(findCriteria, { userId: "owner-1", contentId: "content-1" });
    assert.equal(rows.length, 1);
    assert.match(rows[0].text, /SELECT retrieves rows/);
    assert.equal(rows[0].retrievalMode, "LEXICAL");
  } finally {
    LearningChunk.find = originalFind;
  }
});
