"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Document } = require("@langchain/core/documents");
const ai = require("../ai");
const { LearningRagService } = require("../services/learning/rag/learningRag.service");
const { LearningChunkService } = require("../services/learning/content/learningChunk.service");
const LearningChunk = require("../models/learning/LearningChunk");
const LearningContent = require("../models/learning/LearningContent");
const VectorDocument = require("../models/VectorDocument");
const { learningContentService } = require("../services/learning/content/learningContent.service");
const { askContentQuestion } = require("../controllers/learningContentController");
const { fingerprintTranscript } = require("../services/learning/content/learningSummary.service");
const {
  extractConceptReference,
  resolveConcept,
  isVideoSummaryVerified,
  timestampedEvidence,
  makeEvidenceContext,
  citationsUsedInAnswer,
  containsIndicTranscriptText,
  detectTranscriptLanguageCode,
  extractTimestampReferenceSeconds,
} = require("../services/learning/content/youtubeTutorGrounding");
const { generateDeterministicVideoSummary, parseStructuredSummary } = require("../controllers/learningContentController");

const videoId = "XEqTRwT9cW4";
const contentId = "6ac0e8e36722dcaeca30d8bb";
const userId = "6a18271384afed2929bf9f1f";

test("Key Concept number resolves to the same one-based item in the selected video's stored list", () => {
  const concepts = ["one", "two", "three", "four", "five"];
  assert.equal(extractConceptReference("Explain Key Concept 5 in simple terms"), 5);
  assert.equal(extractConceptReference("Explain the fifth concept"), 5);
  assert.equal(extractConceptReference("Can you give me an example?", [
    { role: "user", content: "Explain Key Concept 5" },
    { role: "assistant", content: "Earlier explanation" },
  ]), 5);
  assert.deepEqual(resolveConcept(concepts, 5), { number: 5, text: "five" });
});

test("Missing fifth concept is not fabricated", () => {
  assert.equal(resolveConcept(["one", "two", "three", "four"], 5), null);
  assert.equal(resolveConcept([], 5), null);
});

test("Unverified legacy generic fallback cannot be treated as a video concept index", () => {
  const legacyRecord = {
    summary: "Structured learning tutorial covering Full Stack Development fundamentals.",
    structuredSummary: { concepts: ["opening sentence", "second opening sentence"] },
    metadata: {},
  };
  assert.equal(isVideoSummaryVerified(legacyRecord, videoId, "any-fingerprint"), false);
  assert.equal(isVideoSummaryVerified({ metadata: { youtubeTutorIndex: {
    version: 2, source: "ai", videoId, transcriptFingerprint: "fp", conceptsExtracted: true,
  } } }, videoId, "fp"), true);
});

test("Exact Key Concept 5 reproduction returns a safe limitation for the saved legacy SQL record", async () => {
  const originalGetContent = learningContentService.getContent;
  const record = {
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}?si=legacy`,
    title: "SQL Full Course in Telugu | Complete SQL in 3.5 Hours | Vamsi Bhavani",
    skill: "full stack development",
    transcriptLanguage: "auto",
    durationSeconds: 13425,
    segments: [{ text: "Telugu transcript opening", start: 0, duration: 4 }],
    summary: "Structured learning tutorial covering Full Stack Development fundamentals.",
    structuredSummary: { concepts: ["opening line one", "opening line two", "opening line three", "opening line four", "opening line five"] },
    metadata: {},
  };
  learningContentService.getContent = async () => record;
  let payload;
  const response = { status(code) { this.statusCode = code; return this; }, json(body) { payload = body; return this; } };
  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: { question: "Explain Key Concept 5 in simple terms and give a practical example.", conversationHistory: [] },
    }, response);
  } finally {
    learningContentService.getContent = originalGetContent;
  }
  assert.equal(response.statusCode, 200);
  assert.equal(payload.data.isGrounded, false);
  assert.equal(payload.data.citations.length, 0);
  assert.match(payload.data.answer, /does not have a verified, transcript-grounded concept list/i);
  assert.doesNotMatch(payload.data.answer, /Full Stack Development|తెలుగు/);
});

test("Verified Key Concept 5 uses Telugu transcript evidence for an English answer and cites its actual timestamp", async () => {
  const originalGetContent = learningContentService.getContent;
  const { learningRagService } = require("../services/learning/rag/learningRag.service");
  const originalRetrieve = learningRagService.retrieve;
  const segments = [{ text: "తెలుగు SQL భావన", start: 120, duration: 25 }];
  const transcriptFingerprint = fingerprintTranscript({ videoId, language: "te", durationSeconds: 500, segments });
  learningContentService.getContent = async () => ({
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL course",
    skill: "sql",
    transcriptLanguage: "te",
    durationSeconds: 500,
    segments,
    structuredSummary: { concepts: ["one", "two", "three", "four", "A SQL concept supported by the Telugu transcript"] },
    metadata: { youtubeVideoId: videoId, youtubeTutorIndex: {
      version: 2, source: "ai", videoId, transcriptFingerprint, conceptsExtracted: true,
    } },
  });
  learningRagService.retrieve = async () => [{
    text: "తెలుగు SQL భావన supporting the selected concept",
    score: 0.82,
    metadata: {
      userId, contentId, videoId, chunkIndex: 4, startSeconds: 120, endSeconds: 145,
      startTimeFormatted: "02:00", endTimeFormatted: "02:25", title: "SQL course",
    },
  }];
  let submittedPrompt = "";
  const generateTutorAnswer = async (prompt) => {
    submittedPrompt = prompt;
    return "Key Concept 5 is explained by the transcript evidence. As an illustrative example, use a small SQL table to apply it. [Evidence 1]";
  };
  let payload;
  const response = { status(code) { this.statusCode = code; return this; }, json(body) { payload = body; return this; } };
  try {
    await askContentQuestion({
      params: { contentId }, user: { _id: userId },
      body: { question: "Explain Key Concept 5 in simple terms and give a practical example." },
      app: { locals: { learningTutorGenerate: generateTutorAnswer } },
    }, response);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
  }
  assert.equal(payload.data.isGrounded, true);
  assert.match(submittedPrompt, /translate only relevant evidence internally and answer in clear English/i);
  assert.match(submittedPrompt, /\[Evidence 1 \| 02:00 \| 120-145s\]/);
  assert.doesNotMatch(payload.data.answer, /తెలుగు/);
  assert.equal(payload.data.citations.length, 1);
  assert.equal(payload.data.citations[0].startSeconds, 120);
});

test("Telugu transcript evidence retains timestamps while citation selection excludes other videos and users", () => {
  const candidates = [
    { text: "ఈ వీడియో SQL గురించి వివరిస్తుంది", metadata: { userId, contentId, videoId, startSeconds: 79, endSeconds: 158, startTimeFormatted: "01:19" } },
    { text: "Wrong user's text", metadata: { userId: "other-user", contentId, videoId, startSeconds: 0, endSeconds: 20, startTimeFormatted: "00:00" } },
    { text: "Other video's text", metadata: { userId, contentId: "other-content", videoId, startSeconds: 0, endSeconds: 20, startTimeFormatted: "00:00" } },
    { text: "Missing time cannot be cited", metadata: { userId, contentId, videoId } },
  ];
  const scoped = timestampedEvidence(candidates, { userId, contentId, videoId, durationSeconds: 500 });
  const evidence = makeEvidenceContext(scoped);
  assert.equal(evidence.length, 1);
  assert.equal(evidence[0].timestamp, "01:19");
  assert.deepEqual(citationsUsedInAnswer("A grounded statement [Evidence 1].", evidence).map((x) => x.startSeconds), [79]);
  assert.equal(citationsUsedInAnswer("An unsupported statement.", evidence).length, 0);
  assert.equal(containsIndicTranscriptText("SQL stores data in tables."), false);
  assert.equal(containsIndicTranscriptText("తెలుగు transcript fragment"), true);
  assert.equal(detectTranscriptLanguageCode("తెలుగు transcript fragment పదాలు ఉన్నాయి", "auto"), "te");
  assert.equal(detectTranscriptLanguageCode("plain English transcript", "auto"), "auto");
});

test("RAG retrieval enforces both exact user and content IDs even if the store returns leaked rows", async () => {
  const service = new LearningRagService();
  const originalInitialized = ai.vectorStore.isInitialized;
  const originalSearch = ai.vectorStore.similaritySearchWithScore;
  ai.vectorStore.isInitialized = () => true;
  ai.vectorStore.similaritySearchWithScore = async () => [
    [new Document({ pageContent: "selected video passage", metadata: { userId, contentId } }), 0.8],
    [new Document({ pageContent: "wrong user", metadata: { userId: "other-user", contentId } }), 0.9],
    [new Document({ pageContent: "wrong video", metadata: { userId, contentId: "other-content" } }), 0.9],
    [new Document({ pageContent: "unscoped legacy row", metadata: {} }), 0.9],
  ];
  try {
    const results = await service.retrieve({ query: "SQL concept", userId, contentId, k: 4 });
    assert.deepEqual(results.map((row) => row.text), ["selected video passage"]);
    assert.equal(results[0].score, 0.8);
  } finally {
    ai.vectorStore.isInitialized = originalInitialized;
    ai.vectorStore.similaritySearchWithScore = originalSearch;
  }
});

test("Rechunking deletes only the selected user's stale vector rows before rebuilding chunks", async () => {
  const originals = {
    findOne: LearningContent.findOne,
    update: LearningContent.findByIdAndUpdate,
    deleteChunks: LearningChunk.deleteMany,
    insertChunks: LearningChunk.insertMany,
    deleteVectors: VectorDocument.deleteMany,
  };
  let deletedVectorFilter;
  const content = { _id: contentId, skill: "sql", sourceUrl: `https://youtu.be/${videoId}`, sourceType: "youtube", title: "SQL course", segments: [] };
  LearningContent.findOne = async () => content;
  LearningContent.findByIdAndUpdate = async () => content;
  LearningChunk.deleteMany = async () => ({ deletedCount: 1 });
  LearningChunk.insertMany = async (rows) => rows.map((row, index) => ({ ...row, _id: `new-chunk-${index}` }));
  VectorDocument.deleteMany = async (filter) => { deletedVectorFilter = filter; };
  try {
    await new LearningChunkService().createChunksFromSegments({
      userId,
      contentId,
      segments: [{ text: "SQL transcript passage", start: 79, duration: 20 }],
      overlapSegments: 0,
    });
    assert.deepEqual(deletedVectorFilter, {
      "metadata.contentId": contentId,
      "metadata.userId": userId,
    });
  } finally {
    LearningContent.findOne = originals.findOne;
    LearningContent.findByIdAndUpdate = originals.update;
    LearningChunk.deleteMany = originals.deleteChunks;
    LearningChunk.insertMany = originals.insertChunks;
    VectorDocument.deleteMany = originals.deleteVectors;
  }
});

test("Generic deterministic fallback parses to no concepts and contains no skill-specific claims", () => {
  const fallback = generateDeterministicVideoSummary({ title: "SQL course", skill: "Full Stack Development" });
  const parsed = parseStructuredSummary(fallback);
  assert.deepEqual(parsed.concepts, []);
  assert.doesNotMatch(fallback, /Full Stack Development|Structured learning tutorial covering/);
});

test("Timestamp reference extraction accurately parses HH:MM:SS, MM:SS, and natural minute phrases", () => {
  assert.equal(extractTimestampReferenceSeconds("What is covered around 15:30?"), 930);
  assert.equal(extractTimestampReferenceSeconds("Explain what happens at 1:05:30 in the video"), 3930);
  assert.equal(extractTimestampReferenceSeconds("Can you explain the topic around 20 minutes?"), 1200);
  assert.equal(extractTimestampReferenceSeconds("What is demonstrated at 45 mins?"), 2700);
  assert.equal(extractTimestampReferenceSeconds("Review what occurs at 2 hrs 15 mins"), 8100);
  assert.equal(extractTimestampReferenceSeconds("General explanation with no time"), null);
});

test("Citation extraction supports bracketed, parenthesized, and standalone evidence formats", () => {
  const evidence = [
    { id: 1, text: "Chunk 1", timestamp: "01:00", startSeconds: 60 },
    { id: 2, text: "Chunk 2", timestamp: "02:00", startSeconds: 120 },
    { id: 3, text: "Chunk 3", timestamp: "03:00", startSeconds: 180 },
  ];
  assert.deepEqual(citationsUsedInAnswer("According to [Evidence 1] and [Evidence 3].", evidence).map((x) => x.id), [1, 3]);
  assert.deepEqual(citationsUsedInAnswer("Based on (Evidence 2) and (Evidence 1).", evidence).map((x) => x.id), [1, 2]);
  assert.deepEqual(citationsUsedInAnswer("As seen in [1] and [2].", evidence).map((x) => x.id), [1, 2]);
  assert.deepEqual(citationsUsedInAnswer("Refer to Evidence 3 for details.", evidence).map((x) => x.id), [3]);
});

test("parseStructuredSummary strips reasoning tags before splitting sections", () => {
  const rawWithThinking = `<think>
Thinking through the video structure...
The tutorial introduces PostgreSQL and basic queries.
</think>
# OVERVIEW
PostgreSQL introductory tutorial covering table schemas.

# KEY CONCEPTS
- Relational Schema: Designing tables with primary and foreign keys.
- Indexing: Accelerating lookups with B-trees.

# FINAL TAKEAWAY
Practice query optimization.`;

  const parsed = parseStructuredSummary(rawWithThinking);
  assert.equal(parsed.overview, "PostgreSQL introductory tutorial covering table schemas.");
  assert.equal(parsed.concepts.length, 2);
  assert.equal(parsed.concepts[0], "Relational Schema: Designing tables with primary and foreign keys.");
  assert.doesNotMatch(parsed.overview, /think/i);
});

test("Timestamp-targeted questions inject matching chunk into tutor candidate evidence", async () => {
  const originalGetContent = learningContentService.getContent;
  const originalFind = LearningChunk.find;
  const targetStartSeconds = 930;
  const record = {
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Tutorial",
    skill: "sql",
    transcriptLanguage: "en",
    durationSeconds: 3600,
    segments: [{ text: "Intro", start: 0, duration: 10 }],
    structuredSummary: { concepts: ["Tables", "Indexes"] },
    metadata: { youtubeVideoId: videoId },
  };

  learningContentService.getContent = async () => record;
  const { learningRagService } = require("../services/learning/rag/learningRag.service");
  const originalRetrieve = learningRagService.retrieve;
  learningRagService.retrieve = async () => [];

  const mockTargetChunk = {
    _id: "chunk-target-15-30",
    text: "At fifteen thirty we demonstrate creating a composite primary key on users.",
    userId,
    contentId,
    startSeconds: 900,
    endSeconds: 960,
    startTimeFormatted: "15:00",
    endTimeFormatted: "16:00",
    metadata: {
      userId,
      contentId,
      videoId,
      startSeconds: 900,
      endSeconds: 960,
      startTimeFormatted: "15:00",
      endTimeFormatted: "16:00",
    },
    toObject() {
      return {
        _id: this._id,
        text: this.text,
        startSeconds: this.startSeconds,
        endSeconds: this.endSeconds,
        startTimeFormatted: this.startTimeFormatted,
        endTimeFormatted: this.endTimeFormatted,
      };
    },
  };

  LearningChunk.find = (filter) => {
    return {
      limit() {
        return Promise.resolve([mockTargetChunk]);
      },
      sort() {
        return {
          limit() {
            return Promise.resolve([mockTargetChunk]);
          },
        };
      },
    };
  };

  let capturedPrompt = "";
  const generateTutorAnswer = async (prompt) => {
    capturedPrompt = prompt;
    return "At 15:30, composite primary keys are demonstrated. [Evidence 1]";
  };

  const response = { status(code) { this.statusCode = code; return this; }, json(body) { this.payload = body; return this; } };
  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: { question: "What is explained around 15:30 in the video?" },
      app: { locals: { learningTutorGenerate: generateTutorAnswer } },
    }, response);
  } finally {
    learningContentService.getContent = originalGetContent;
    LearningChunk.find = originalFind;
    learningRagService.retrieve = originalRetrieve;
  }

  assert.equal(response.statusCode, 200);
  assert.match(capturedPrompt, /composite primary key/i);
  assert.equal(response.payload.data.isGrounded, true);
  assert.equal(response.payload.data.citations.length, 1);
  assert.equal(response.payload.data.citations[0].startSeconds, 900);
});

test("Follow-up queries incorporate conversation history context and expand query keywords", async () => {
  const originalGetContent = learningContentService.getContent;
  const { learningRagService } = require("../services/learning/rag/learningRag.service");
  const originalRetrieve = learningRagService.retrieve;

  const record = {
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Database Tutorial",
    skill: "sql",
    transcriptLanguage: "en",
    durationSeconds: 1200,
    segments: [{ text: "Foreign keys discussion", start: 200, duration: 40 }],
    structuredSummary: { concepts: ["Tables", "Foreign Keys"] },
    metadata: { youtubeVideoId: videoId },
  };

  learningContentService.getContent = async () => record;

  let retrievedQuery = "";
  learningRagService.retrieve = async ({ query }) => {
    retrievedQuery = query;
    return [{
      text: "Foreign keys ensure referential integrity across related relational tables.",
      score: 0.85,
      metadata: {
        userId, contentId, videoId, chunkIndex: 2, startSeconds: 200, endSeconds: 240,
        startTimeFormatted: "03:20", endTimeFormatted: "04:00",
      },
    }];
  };

  let capturedPrompt = "";
  const generateTutorAnswer = async (prompt) => {
    capturedPrompt = prompt;
    return "In further detail, foreign keys enforce constraints. [Evidence 1]";
  };

  const conversationHistory = [
    { role: "user", content: "How do foreign keys enforce relational consistency?" },
    { role: "assistant", content: "They reference the primary key of another table to prevent orphaned rows." },
  ];

  const response = { status(code) { this.statusCode = code; return this; }, json(body) { this.payload = body; return this; } };
  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: {
        question: "Can you explain that in more detail with an example?",
        conversationHistory,
      },
      app: { locals: { learningTutorGenerate: generateTutorAnswer } },
    }, response);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
  }

  assert.equal(response.statusCode, 200);
  assert.match(retrievedQuery, /foreign keys/i);
  assert.match(capturedPrompt, /Recent conversation context/);
  assert.match(capturedPrompt, /Learner: How do foreign keys/);
  assert.match(capturedPrompt, /Tutor: They reference the primary key/);
  assert.equal(response.payload.data.isGrounded, true);
  assert.equal(response.payload.data.citations.length, 1);
});


