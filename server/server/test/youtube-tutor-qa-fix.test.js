"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { learningContentService } = require("../services/learning/content/learningContent.service");
const { learningRagService } = require("../services/learning/rag/learningRag.service");
const { askContentQuestion } = require("../controllers/learningContentController");
const { fingerprintTranscript } = require("../services/learning/content/learningSummary.service");
const {
  extractConceptReference,
  lexicalScore,
  timestampedEvidence,
  makeEvidenceContext,
  citationsUsedInAnswer,
  containsIndicTranscriptText,
  detectTranscriptLanguageCode,
  MULTILINGUAL_SYNONYMS,
} = require("../services/learning/content/youtubeTutorGrounding");

const videoId = "A9SavjIHNPo";
const contentId = "679800000000000000000001";
const userId = "679800000000000000000002";

test("QA Fix: extractConceptReference matches concept by full title and keyword overlap", () => {
  const concepts = [
    "Database Management Systems (DBMS) & SQL Fundamentals: Understanding relational database management and query language",
    "Data Definition Language (DDL) and Data Manipulation Language (DML): Core SQL query types and structure",
    "SQL Constraints: Primary Key, Foreign Key, Unique, and Not Null rules",
  ];

  // Exact concept 1 card title passed as question
  const exactCardQuestion = "Explain Database Management Systems (DBMS) & SQL Fundamentals in simple terms and give a practical example.";
  assert.equal(extractConceptReference(exactCardQuestion, [], concepts), 1);

  // Substring / keyword overlap questions
  assert.equal(extractConceptReference("Can you explain Database Management Systems in simple terms?", [], concepts), 1);
  assert.equal(extractConceptReference("Tell me about SQL Constraints and primary keys", [], concepts), 3);

  // Resolves concept 1 from history when follow-up has no concept mentioned
  const followUp = "Can you give me the practical example for that?";
  const history = [
    { role: "user", content: exactCardQuestion },
    { role: "assistant", content: "DBMS organizes data systematically." },
  ];
  assert.equal(extractConceptReference(followUp, history, concepts), 1);
});

test("QA Fix: lexicalScore with multilingual technical synonyms matches Telugu transcript text", () => {
  const query = "Explain Database Management Systems (DBMS) & SQL Fundamentals in simple terms and give a practical example.";

  const openingTeluguText = "హాయ్ అందరికీ నమస్కారం, ఈ వీడియో స్కిప్ చేయకుండా చూడండి మరియు ప్రాక్టీస్ చేయండి.";
  const dbmsTeluguText = "డేటాబేస్ అంటే ఏమిటి? మన ఫోన్ లో ఉండే గ్యాలరీ ఫోటోస్ ఒక డేటాబేస్ లాంటిది. DBMS ఒక సాఫ్ట్‌వేర్ సిస్టమ్. ఎస్ql ద్వారా మనం డేటా మేనేజ్ చేస్తాం. ఎగ్జాంపుల్ ఇన్స్టాగ్రామ్ యూజర్ డేటా.";

  const openingScore = lexicalScore(openingTeluguText, query);
  const dbmsScore = lexicalScore(dbmsTeluguText, query);

  assert.equal(openingScore, 0, "Opening chatter should have 0 technical keyword matches");
  assert.ok(dbmsScore >= 4, `DBMS segment score (${dbmsScore}) should match multiple technical terms and synonyms`);
  assert.ok(dbmsScore > openingScore, "Relevant DBMS segment must rank significantly higher than opening chatter");
});

test("QA Fix: Exact reported question produces grounded English explanation with real Telugu transcript citation", async () => {
  const originalGetContent = learningContentService.getContent;
  const originalRetrieve = learningRagService.retrieve;

  const segments = [
    { text: "హాయ్ అందరికీ నమస్కారం ఈ వీడియో చివరి వరకు చూడండి", start: 0, duration: 10 },
    { text: "డేటాబేస్ అంటే కలెక్షన్ ఆఫ్ డేటా. ఉదాహరణకు మన ఫోన్ లోని గ్యాలరీ లేదా ఇన్స్టాగ్రామ్.", start: 427, duration: 35 },
    { text: "DBMS అంటే డేటాబేస్ మేనేజ్మెంట్ సిస్టమ్. ఎస్ql ద్వారా టేబుల్స్ లో డేటాని స్టోర్ చేస్తాం.", start: 462, duration: 40 },
  ];

  const transcriptFingerprint = fingerprintTranscript({ videoId, language: "te", durationSeconds: 13425, segments });

  learningContentService.getContent = async () => ({
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Full Course in Telugu | Complete SQL in 3.5 Hours | Vamsi Bhavani",
    skill: "sql",
    transcriptLanguage: "te",
    durationSeconds: 13425,
    segments,
    structuredSummary: {
      concepts: [
        "Database Management Systems (DBMS) & SQL Fundamentals: Understanding how DBMS manages structured tables",
        "DDL vs DML: Commands for schema creation and row modification",
      ],
    },
    metadata: {
      youtubeVideoId: videoId,
      youtubeTutorIndex: {
        version: 2,
        source: "ai",
        videoId,
        transcriptFingerprint,
        conceptsExtracted: true,
      },
    },
  });

  // Mock RAG retrieval returning the exact Telugu segment at 07:07
  learningRagService.retrieve = async () => [
    {
      text: "డేటాబేస్ అంటే కలెక్షన్ ఆఫ్ డేటా. ఉదాహరణకు మన ఫోన్ లోని గ్యాలరీ లేదా ఇన్స్టాగ్రామ్. DBMS అంటే డేటాబేస్ మేనేజ్మెంట్ సిస్టమ్. ఎస్ql ద్వారా టేబుల్స్ లో డేటాని స్టోర్ చేస్తాం.",
      score: 0.88,
      metadata: {
        userId,
        contentId,
        videoId,
        chunkIndex: 12,
        startSeconds: 427,
        endSeconds: 502,
        startTimeFormatted: "07:07",
        endTimeFormatted: "08:22",
        title: "SQL Full Course in Telugu",
      },
    },
  ];

  let promptReceived = "";
  const mockGenerate = async (prompt) => {
    promptReceived = prompt;
    return `### Database Management Systems (DBMS) & SQL Fundamentals

A **Database Management System (DBMS)** is specialized software that systematically stores, organizes, and manages structured data.

**SQL (Structured Query Language)** is the standardized language used to interact with the database—allowing you to store, retrieve, update, and manipulate data organized into tables [Evidence 1].

**Practical Example from the Video:**
In the tutorial, the instructor uses a relatable everyday example: your **smartphone gallery** or **Instagram**, where photos and user profiles are stored in an organized database and retrieved whenever you open the app [Evidence 1].`;
  };

  let payload;
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };

  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: {
        question: "Explain Database Management Systems (DBMS) & SQL Fundamentals in simple terms and give a practical example.",
        preferredLanguage: "English",
        conversationHistory: [],
      },
      app: { locals: { learningTutorGenerate: mockGenerate } },
    }, res);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
  }

  assert.equal(res.statusCode, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.data.isGrounded, true, "Answer must be marked as grounded");
  assert.ok(payload.data.citations.length >= 1, "Must contain at least 1 citation");
  assert.equal(payload.data.citations[0].startSeconds, 427, "Citation startSeconds must match 07:07 (427s)");
  assert.equal(payload.data.citations[0].timestamp, "07:07", "Citation timestamp must be 07:07");
  assert.equal(containsIndicTranscriptText(payload.data.answer), false, "English answer must not contain Indic text");
  assert.match(promptReceived, /translate only relevant evidence internally and answer in clear English/i);
  assert.match(payload.data.answer, /smartphone gallery|Instagram/i);
});

test("QA Fix: Preferred language Telugu produces grounded Telugu explanation preserving technical terms", async () => {
  const originalGetContent = learningContentService.getContent;
  const originalRetrieve = learningRagService.retrieve;

  const segments = [
    { text: "డేటాబేస్ అంటే కలెక్షన్ ఆఫ్ డేటా. ఉదాహరణకు ఫోన్ గ్యాలరీ. DBMS అంటే సాఫ్ట్‌వేర్.", start: 427, duration: 45 },
  ];

  learningContentService.getContent = async () => ({
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Full Course in Telugu",
    skill: "sql",
    transcriptLanguage: "te",
    durationSeconds: 13425,
    segments,
    metadata: { youtubeVideoId: videoId },
  });

  learningRagService.retrieve = async () => [
    {
      text: "డేటాబేస్ అంటే కలెక్షన్ ఆఫ్ డేటా. ఉదాహరణకు మన ఫోన్ లోని గ్యాలరీ. DBMS సాఫ్ట్‌వేర్ ద్వారా SQL తో టేబుల్స్ ని క్వెరీ చేస్తాం.",
      score: 0.90,
      metadata: {
        userId, contentId, videoId, chunkIndex: 12, startSeconds: 427, endSeconds: 472,
        startTimeFormatted: "07:07", endTimeFormatted: "07:52", title: "SQL Full Course in Telugu",
      },
    },
  ];

  let promptReceived = "";
  const mockGenerate = async (prompt) => {
    promptReceived = prompt;
    return `### Database Management Systems (DBMS) మరియు SQL

**DBMS** అనేది డేటాని క్రమబద్ధంగా నిల్వ చేయడానికి మరియు నిర్వహించడానికి ఉపయోగపడే సాఫ్ట్‌వేర్ సిస్టమ్ [Evidence 1].

**SQL** అనేది ఈ DBMS లోని టేబుల్స్ నుండి డేటాను యాక్సెస్ చేయడానికి మరియు మార్చడానికి ఉపయోగించే లాంగ్వేజ్ [Evidence 1].

**వీడియోలోని ప్రాక్టికల్ ఉదాహరణ:**
ఇన్స్ట్రక్టర్ మన స్మార్ట్‌ఫోన్ గ్యాలరీ ఉదాహరణను చెప్పారు. ఫోటోలు డేటాబేస్ లో నిల్వ ఉంటాయి [Evidence 1].`;
  };

  let payload;
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };

  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: {
        question: "Explain DBMS and SQL in simple terms in Telugu with an example",
        preferredLanguage: "Telugu",
      },
      app: { locals: { learningTutorGenerate: mockGenerate } },
    }, res);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
  }

  assert.equal(res.statusCode, 200);
  assert.equal(payload.data.isGrounded, true);
  assert.equal(payload.data.citations.length, 1);
  assert.equal(payload.data.citations[0].startSeconds, 427);
  assert.match(promptReceived, /Explain in clear, natural Telugu/i);
  assert.match(promptReceived, /Preserve standard technical terms/i);
});

test("QA Fix: Timestamp citation normalization maps [07:07] into [Evidence 1]", async () => {
  const originalGetContent = learningContentService.getContent;
  const originalRetrieve = learningRagService.retrieve;

  learningContentService.getContent = async () => ({
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Full Course in Telugu",
    skill: "sql",
    transcriptLanguage: "te",
    durationSeconds: 13425,
    segments: [{ text: "డేటాబేస్ వివరణ", start: 427, duration: 40 }],
    metadata: { youtubeVideoId: videoId },
  });

  learningRagService.retrieve = async () => [
    {
      text: "డేటాబేస్ వివరణ",
      score: 0.85,
      metadata: {
        userId, contentId, videoId, chunkIndex: 12, startSeconds: 427, endSeconds: 467,
        startTimeFormatted: "07:07", endTimeFormatted: "07:47", title: "SQL Full Course",
      },
    },
  ];

  // AI model formats citation as raw timestamp [07:07] rather than [Evidence 1]
  const mockGenerate = async () => {
    return "A Database Management System (DBMS) organizes data systematically into tables [07:07].";
  };

  let payload;
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };

  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: { question: "What is DBMS?", preferredLanguage: "English" },
      app: { locals: { learningTutorGenerate: mockGenerate } },
    }, res);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
  }

  assert.equal(res.statusCode, 200);
  assert.equal(payload.data.isGrounded, true);
  assert.equal(payload.data.citations.length, 1);
  assert.equal(payload.data.citations[0].startSeconds, 427);
  assert.match(payload.data.answer, /\[Evidence 1\]/, "Timestamp citation [07:07] should be normalized to [Evidence 1]");
});

test("QA Fix: Embedding HTTP 402 falls back to lexical retrieval without blocking Q&A", async () => {
  const originalGetContent = learningContentService.getContent;
  const originalRetrieve = learningRagService.retrieve;
  const originalGetChunks = learningContentService.getChunks;

  learningContentService.getContent = async () => ({
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Full Course in Telugu",
    skill: "sql",
    transcriptLanguage: "te",
    durationSeconds: 13425,
    segments: [
      { text: "డేటాబేస్ మరియు DBMS వివరణ", start: 427, duration: 40 },
    ],
    metadata: { youtubeVideoId: videoId },
  });

  // Vector store throws HTTP 402 Insufficient credits
  learningRagService.retrieve = async () => {
    const err = new Error("AI_CREDITS_EXHAUSTED");
    err.status = 402;
    err.code = "AI_CREDITS_EXHAUSTED";
    throw err;
  };

  // Lexical chunks returned from database
  learningContentService.getChunks = async () => [
    {
      _id: "chunk-1",
      userId,
      contentId,
      text: "డేటాబేస్ మరియు DBMS సాఫ్ట్‌వేర్ వివరణ ఎస్ql తో టేబుల్స్",
      metadata: {
        userId,
        contentId,
        videoId,
        chunkIndex: 12,
        startSeconds: 427,
        endSeconds: 467,
        startTimeFormatted: "07:07",
        endTimeFormatted: "07:47",
        title: "SQL Full Course",
      },
    },
  ];

  const mockGenerate = async () => {
    return "DBMS manages structured data in tables [Evidence 1].";
  };

  let payload;
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };

  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: { question: "Explain Database Management Systems (DBMS) and SQL", preferredLanguage: "English" },
      app: { locals: { learningTutorGenerate: mockGenerate } },
    }, res);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
    learningContentService.getChunks = originalGetChunks;
  }

  assert.equal(res.statusCode, 200);
  assert.equal(payload.data.isGrounded, true);
  assert.equal(payload.data.citations.length, 1);
  assert.equal(payload.data.citations[0].startSeconds, 427);
});

test("QA Fix: Multi-tenant and content scoping excludes other users and videos", () => {
  const candidates = [
    { text: "Valid chunk for user", metadata: { userId, contentId, videoId, startSeconds: 427, endSeconds: 467, startTimeFormatted: "07:07" } },
    { text: "Other user chunk", metadata: { userId: "intruder-user", contentId, videoId, startSeconds: 427, endSeconds: 467, startTimeFormatted: "07:07" } },
    { text: "Other content chunk", metadata: { userId, contentId: "other-content-id", videoId, startSeconds: 427, endSeconds: 467, startTimeFormatted: "07:07" } },
    { text: "Other video chunk", metadata: { userId, contentId, videoId: "other-video-id", startSeconds: 427, endSeconds: 467, startTimeFormatted: "07:07" } },
  ];

  const filtered = timestampedEvidence(candidates, { userId, contentId, videoId, durationSeconds: 13425 });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].text, "Valid chunk for user");

  const context = makeEvidenceContext(filtered);
  assert.equal(context.length, 1);
  assert.equal(context[0].id, 1);
  assert.equal(context[0].timestamp, "07:07");
});

test("QA Fix: Insufficient transcript evidence returns ungrounded status without fabricating citations", async () => {
  const originalGetContent = learningContentService.getContent;
  const originalRetrieve = learningRagService.retrieve;

  learningContentService.getContent = async () => ({
    _id: contentId,
    userId,
    sourceUrl: `https://youtu.be/${videoId}`,
    title: "SQL Full Course in Telugu",
    skill: "sql",
    transcriptLanguage: "te",
    durationSeconds: 13425,
    segments: [{ text: "డేటాబేస్ వివరణ", start: 427, duration: 40 }],
    metadata: { youtubeVideoId: videoId },
  });

  // Query about completely unrelated topic returns no evidence
  learningRagService.retrieve = async () => [];

  let payload;
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };

  try {
    await askContentQuestion({
      params: { contentId },
      user: { _id: userId },
      body: { question: "How do you configure quantum teleportation in PostgreSQL?", preferredLanguage: "English" },
    }, res);
  } finally {
    learningContentService.getContent = originalGetContent;
    learningRagService.retrieve = originalRetrieve;
  }

  assert.equal(res.statusCode, 200);
  assert.equal(payload.data.isGrounded, false);
  assert.equal(payload.data.citations.length, 0);
  assert.match(payload.data.answer, /cannot find supporting transcript passages/i);
});
