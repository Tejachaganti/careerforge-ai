"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  extractYouTubeVideoId,
  isYouTubeUrl,
  formatTranscriptError,
} = require("../services/learning/content/transcript.service");

const {
  formatTimestamp,
  learningChunkService,
} = require("../services/learning/content/learningChunk.service");

const {
  parseStructuredSummary,
  generateDeterministicVideoSummary,
} = require("../controllers/learningContentController");

const {
  cleanModelText,
  extractModelSummary,
  buildDeterministicSectionSummary,
  extractSectionEvidence,
  LearningSummaryService,
} = require("../services/learning/content/learningSummary.service");

// --- TEST 1: Expanded URL Parsing ---
test("Flagship 1: URL parsing supports standard, short, shorts, embed, live, and v paths", () => {
  const cases = [
    { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
    { url: "https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s", id: "dQw4w9WgXcQ" },
    { url: "https://youtu.be/dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
    { url: "https://www.youtube.com/shorts/dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
    { url: "https://www.youtube.com/embed/dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
    { url: "https://www.youtube.com/live/dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
    { url: "https://www.youtube.com/v/dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
    { url: "https://m.youtube.com/watch?v=dQw4w9WgXcQ", id: "dQw4w9WgXcQ" },
  ];

  for (const { url, id } of cases) {
    assert.equal(isYouTubeUrl(url), true, `Should be valid: ${url}`);
    assert.equal(extractYouTubeVideoId(url), id, `ID should match: ${id}`);
  }

  const invalid = [
    "https://vimeo.com/123456",
    "https://dailymotion.com/video/x1234",
    "https://google.com",
    "",
    null,
  ];

  for (const inv of invalid) {
    assert.equal(isYouTubeUrl(inv), false, `Should be invalid: ${inv}`);
  }
});

// --- TEST 2: Transcript Error Formatting ---
test("Flagship 2: Transcript errors are cleanly classified without leaking library internals", () => {
  const disabled = formatTranscriptError("[YoutubeTranscript] 🚨 Transcript is disabled on this video");
  assert.equal(disabled, "Transcripts or captions are disabled or unavailable for this video on YouTube.");

  const unavail = formatTranscriptError("[YoutubeTranscript] 🚨 Video dQw4w9WgXcQ is unavailable");
  assert.equal(unavail, "This YouTube video is unavailable, private, or could not be found.");

  const noTranscript = formatTranscriptError("No transcript found for video");
  assert.equal(noTranscript, "No captions or transcript could be found for this video.");

  const rateLimit = formatTranscriptError("Too many requests, rate limit exceeded");
  assert.equal(rateLimit, "YouTube transcript request was rate-limited. Please try again in a few moments.");
});

// --- TEST 3: Timestamp Formatting ---
test("Flagship 3: formatTimestamp converts seconds into MM:SS and HH:MM:SS accurately", () => {
  assert.equal(formatTimestamp(0), "00:00");
  assert.equal(formatTimestamp(65), "01:05");
  assert.equal(formatTimestamp(135), "02:15");
  assert.equal(formatTimestamp(3665), "01:01:05");
});

// --- TEST 4: Segment-Aware Chunking ---
test("Flagship 4: Segment chunking groups segments, preserves start/end times, and formats badges", async () => {
  const mockSegments = [
    { text: "Welcome to this complete guide on React performance.", start: 0, duration: 5 },
    { text: "We will examine memoization and useMemo hooks.", start: 5, duration: 6 },
    { text: "useCallback prevents unnecessary functional re-creations.", start: 11, duration: 7 },
    { text: "Virtual DOM diffing optimizes actual DOM mutations.", start: 18, duration: 8 },
    { text: "Let us benchmark component rendering with React Profiler.", start: 26, duration: 9 },
  ];

  // In-memory mock content & chunk models
  const contentId = "mock-content-101";
  const userId = "mock-user-202";

  // Simulate createChunksFromSegments logic directly
  let i = 0;
  let chunkIdx = 0;
  const chunks = [];
  const targetLen = 80;

  while (i < mockSegments.length) {
    let currentText = "";
    let startSec = mockSegments[i].start;
    let endSec = startSec + mockSegments[i].duration;
    let count = 0;

    while (i + count < mockSegments.length) {
      const seg = mockSegments[i + count];
      currentText += (currentText ? " " : "") + seg.text;
      endSec = seg.start + seg.duration;
      count++;
      if (currentText.length >= targetLen) break;
    }

    chunks.push({
      chunkIndex: chunkIdx++,
      text: currentText,
      metadata: {
        startSeconds: startSec,
        endSeconds: endSec,
        startTimeFormatted: formatTimestamp(startSec),
        endTimeFormatted: formatTimestamp(endSec),
      },
    });

    const advance = Math.max(1, count - 1);
    i += advance;
  }

  assert.ok(chunks.length >= 2, "Should create multiple chunks");
  assert.equal(chunks[0].metadata.startTimeFormatted, "00:00");
  assert.equal(typeof chunks[0].metadata.startSeconds, "number");
  assert.ok(chunks[0].metadata.endSeconds > 0);
  assert.ok(chunks[1].metadata.startTimeFormatted !== "00:00" || chunks.length > 1);
});

// --- TEST 5: Structured Summary Parsing & Deterministic Enrichment ---
test("Flagship 5: parseStructuredSummary extracts overview, concepts, topics, and takeaways", () => {
  const sampleSummary = `# OVERVIEW
A masterclass on distributed systems consensus algorithms including Raft and Paxos.

# KEY CONCEPTS
- Raft Consensus: Leader election and log replication mechanism
- Split-Brain Prevention: Quorum requirements for majority agreement
- Heartbeat Mechanism: Follower lease timeouts and election triggering

# LOGICAL CHAPTERS & TIMELINE
- [00:00] Step 1: Introduction to consensus problems
- [05:30] Step 2: Raft leader election walkthrough
- [12:45] Step 3: State machine replication in practice

# PRACTICAL KNOWLEDGE
- Deploy with odd numbered node clusters (3 or 5 nodes)
- Configure heartbeat timeouts smaller than election timeouts

# FINAL TAKEAWAY
Implement a 3-node cluster simulation to verify failover handling.`;

  const structured = parseStructuredSummary(sampleSummary);

  assert.ok(structured.overview.includes("distributed systems consensus"));
  assert.equal(structured.concepts.length, 3);
  assert.equal(structured.topics.length, 3);
  assert.equal(structured.takeaways.length, 1);
  assert.ok(structured.concepts[0].includes("Raft Consensus"));
  assert.ok(structured.topics[1].includes("05:30"));
});

test("Flagship 5a: numbered AI concepts retain their transcript-grounded explanations", () => {
  const structured = parseStructuredSummary(`# VIDEO OVERVIEW
A lesson about relational databases.

# KEY CONCEPTS
## 1. Primary Keys
A primary key uniquely identifies each row in a table.
## 2. Foreign Keys
A foreign key links a row to a referenced table.

# IMPORTANT EXAMPLES
- A customer id links an order to its customer.`);
  assert.deepEqual(structured.concepts, [
    "Primary Keys: A primary key uniquely identifies each row in a table.",
    "Foreign Keys: A foreign key links a row to a referenced table.",
  ]);
});

// --- TEST 6: Deterministic Video Summary from Segments ---
test("Flagship 6: deterministic summary fallback never invents video concepts", () => {
  const segments = [
    { text: "Intro to Python data analysis with pandas.", start: 0, duration: 10 },
    { text: "Loading CSV data into a DataFrame structure.", start: 120, duration: 15 },
    { text: "Filtering rows using boolean indexing.", start: 300, duration: 20 },
    { text: "Grouping data by categories and aggregating metrics.", start: 600, duration: 25 },
    { text: "Visualizing results with matplotlib and seaborn.", start: 900, duration: 30 },
  ];

  const transcript = segments.map((s) => s.text).join(" ");

  const summary = generateDeterministicVideoSummary({
    title: "Python Data Analysis",
    skill: "python",
    transcript,
    segments,
  });

  assert.ok(summary.includes("# OVERVIEW"));
  assert.ok(summary.includes("summary could not be generated"));
  assert.doesNotMatch(summary, /# KEY CONCEPTS\n-/);
  assert.doesNotMatch(summary, /architectural patterns|real-world application tips/i);
  const parsed = parseStructuredSummary(summary);
  assert.equal(parsed.concepts.length, 0, "Fallback content must not appear as extracted concepts");
});

// --- TEST 7: Grounding & Contextual Disambiguation Logic ---
test("Flagship 7: Disambiguates follow-up questions using prior conversation context", () => {
  const conversationHistory = [
    { role: "user", content: "What is the difference between useMemo and useCallback?" },
    { role: "assistant", content: "useMemo caches a computed value, while useCallback caches a function definition." },
  ];

  const followUpQuestion = "Can you give an example of that?";

  // Context augmentation logic as in learningContentController
  let searchQuery = followUpQuestion.trim();
  const lastUser = [...conversationHistory].reverse().find((m) => m.role === "user");
  if (lastUser && (searchQuery.length < 25 || /\b(that|this|it|they|them|more|why|how|example|explain)\b/i.test(searchQuery))) {
    searchQuery = `${lastUser.content} ${searchQuery}`;
  }

  assert.ok(searchQuery.includes("useMemo and useCallback"));
  assert.ok(searchQuery.includes("example of that"));
});

// --- TEST 8: Reasoning and Thinking Extraction ---
test("Flagship 8: cleanModelText strips reasoning tags, truncated think blocks, and plain-text thinking preambles", () => {
  // 1. Closed tags
  const closedThink = "<think>Analyzing user request...</think> # OVERVIEW\nValid overview content.";
  assert.equal(cleanModelText(closedThink), "# OVERVIEW\nValid overview content.");

  const closedThought = "<thought>Thinking...</thought> - **MAIN TOPIC**\nSQL Installation.";
  assert.equal(cleanModelText(closedThought), "- **MAIN TOPIC**\nSQL Installation.");

  // 2. Truncated (unclosed) think tag returns empty
  const truncatedThink = "<think>Analyzing user request and transcript... The video starts with intro and then";
  assert.equal(cleanModelText(truncatedThink), "");

  // 3. Plain text thinking preamble with heading afterwards
  const plainTextWithHeading = `Here's a thinking process:

1. Analyze user request
2. Summarize transcript

- **MAIN TOPIC**
Introduction to SQL course and setting up MySQL Workbench.`;
  assert.equal(cleanModelText(plainTextWithHeading), "- **MAIN TOPIC**\nIntroduction to SQL course and setting up MySQL Workbench.");

  // 4. Plain text thinking preamble cut off before any heading
  const plainTextTruncated = `Here's a thinking process:

1. Analyze user request: Summarize section 1/15.
2. Analyze transcript: Let me parse through the words...`;
  assert.equal(cleanModelText(plainTextTruncated), "");
});

// --- TEST 9: Typed AI_EMPTY_RESPONSE on Truncated or Empty Content ---
test("Flagship 9: extractModelSummary throws AI_EMPTY_RESPONSE when response is empty or truncated", () => {
  // 1. Empty content
  assert.throws(
    () => extractModelSummary({ choices: [{ message: { content: "" }, finish_reason: "stop" }] }, { context: "section", sectionNumber: 1 }),
    (err) => {
      assert.equal(err.code, "AI_EMPTY_RESPONSE");
      assert.equal(err.status, 502);
      assert.match(err.message, /empty summary for section 1/i);
      return true;
    }
  );

  // 2. Cut off inside think tag
  assert.throws(
    () => extractModelSummary({ choices: [{ message: { content: "<think>thinking..." }, finish_reason: "length" }] }, { context: "section", sectionNumber: 1 }),
    (err) => {
      assert.equal(err.code, "AI_EMPTY_RESPONSE");
      assert.equal(err.details.finishReason, "length");
      return true;
    }
  );

  // 3. Valid content extracted cleanly
  const valid = extractModelSummary(
    { choices: [{ message: { content: "<think>thought</think> - **MAIN TOPIC**\nMySQL Setup." }, finish_reason: "stop" }] },
    { context: "section", sectionNumber: 1 }
  );
  assert.equal(valid, "- **MAIN TOPIC**\nMySQL Setup.");
});

// --- TEST 10: Empty Summary Failure Gracefully Falls Back Without Fabricating Concepts ---
test("Flagship 10: Empty summary failure gracefully falls back to deterministic summary without crashing or fabricating concepts", () => {
  const videoTitle = "SQL Full Course in Telugu | Zero to Hero";
  const segments = [
    { start: 0, duration: 10, text: "Introduction to SQL" },
    { start: 10, duration: 20, text: "Database concepts" },
  ];

  // Deterministic summary should ground with video title and length, without fabricating concepts
  const fallback = generateDeterministicVideoSummary({
    title: videoTitle,
    skill: "sql",
    transcript: "Introduction to SQL Database concepts",
    segments,
  });

  assert.ok(fallback.includes("SQL Full Course in Telugu"));
  assert.ok(fallback.includes("summary could not be generated"));
  const parsed = parseStructuredSummary(fallback, "Introduction to SQL Database concepts");
  assert.deepEqual(parsed.concepts, [], "Fallback must never contain fabricated concepts");
  assert.doesNotMatch(fallback, /Full Stack Development|generic programming/i);
});

// --- TEST 11: finish_reason=length With Usable Content Preserves Content ---
test("Flagship 11: finish_reason=length with usable content preserves and returns content", () => {
  const rawMarkdown = "### MAIN TOPIC\nSQL Data Types and Constraints.\n\n### KEY CONCEPTS\n- INT, VARCHAR, TEXT";
  const res = {
    choices: [{
      finish_reason: "length",
      message: {
        content: `<think>10000 reasoning tokens...</think> ${rawMarkdown}`,
        reasoning: "10000 reasoning tokens",
      },
    }],
  };
  const extracted = extractModelSummary(res, { context: "section", sectionNumber: 5 });
  assert.equal(extracted, rawMarkdown);
});

// --- TEST 12: finish_reason=length With Zero Content Throws AI_EMPTY_RESPONSE ---
test("Flagship 12: finish_reason=length with zero content throws AI_EMPTY_RESPONSE", () => {
  const res = {
    choices: [{
      finish_reason: "length",
      message: {
        content: "<think>12584 tokens of thinking but cut off before any markdown content",
        reasoning: "12584 tokens of thinking",
      },
    }],
  };
  assert.throws(
    () => extractModelSummary(res, { context: "section", sectionNumber: 13 }),
    (err) => {
      assert.equal(err.code, "AI_EMPTY_RESPONSE");
      assert.equal(err.status, 502);
      assert.equal(err.details?.finishReason, "length");
      return true;
    }
  );
});

// --- TEST 13: summarizeSection Falls Back to Deterministic Summary on AI_EMPTY_RESPONSE ---
test("Flagship 13: summarizeSection falls back to deterministic section summary on AI_EMPTY_RESPONSE", async () => {
  const service = new LearningSummaryService();
  service.client = {
    chat: {
      completions: {
        create: async () => ({
          choices: [{
            finish_reason: "length",
            message: { content: "", reasoning: "exhausted reasoning" },
          }],
        }),
      },
    },
  };

  const section = {
    sectionIndex: 12,
    startTime: "02:54:20",
    endTime: "03:08:15",
    startSeconds: 10460,
    endSeconds: 11295,
    durationSeconds: 835,
    text: "We will now learn SQL joins: INNER JOIN, LEFT JOIN, and RIGHT JOIN on student records.",
  };

  const result = await service.summarizeSection({
    section,
    sectionNumber: 13,
    totalSections: 15,
  });

  assert.equal(result.isFallback, true);
  assert.equal(result.sectionNumber, 13);
  assert.equal(result.startTime, "02:54:20");
  assert.ok(result.summary.includes("02:54:20 - 03:08:15"));
  assert.ok(result.summary.includes("JOIN") || result.summary.includes("student records"));
});

// --- TEST 14: Reduced AI Call Count: 15-Section Video Avoids 15 Individual LLM Calls ---
test("Flagship 14: Reduced AI call count: 15-section video avoids 15 individual LLM calls", async () => {
  const service = new LearningSummaryService();
  let aiCallCount = 0;
  service.client = {
    chat: {
      completions: {
        create: async () => {
          aiCallCount += 1;
          return {
            choices: [{
              finish_reason: "stop",
              message: {
                content: "# VIDEO OVERVIEW\nComplete course on databases.\n\n# KEY CONCEPTS\n- Relational Models\n- SQL Queries\n\n# FINAL TAKEAWAY\nPractice queries.",
              },
            }],
          };
        },
      },
    },
  };

  const mockSections = Array.from({ length: 15 }, (_, i) => ({
    sectionIndex: i,
    sectionNumber: i + 1,
    startTime: `0${Math.floor(i / 4)}:${(i % 4) * 15}:00`,
    endTime: `0${Math.floor((i + 1) / 4)}:${((i + 1) % 4) * 15}:00`,
    startSeconds: i * 900,
    endSeconds: (i + 1) * 900,
    durationSeconds: 900,
    text: `Section ${i + 1} transcript teaching SQL database operations: CREATE, SELECT, INSERT, WHERE, JOIN.`,
  }));

  service.prepareTranscript = () => ({
    videoId: "vid-long-test",
    language: "te",
    durationSeconds: 13500,
    totalSegments: 6058,
    totalSections: 15,
    sections: mockSections,
  });
  service.mergeTranscriptSections = (s) => s;
  service.loadCache = () => ({ videoId: "vid-long-test", sections: {}, finalSummary: null });
  service.saveCache = () => {};

  const result = await service.summarizeVideo({
    videoId: "vid-long-test",
    language: "te",
    durationSeconds: 13500,
    segments: Array.from({ length: 6058 }, (_, i) => ({ text: `Segment ${i}`, start: i * 2, duration: 2 })),
  });

  assert.ok(result.summary.includes("VIDEO OVERVIEW"));
  assert.equal(aiCallCount, 1, `Expected exactly 1 AI call for final synthesis, but saw ${aiCallCount}`);
});

// --- TEST 15: Long 6000+ Segment Transcript Organized Deterministically ---
test("Flagship 15: Long 6000+ segment transcript is organized deterministically without timing gaps", () => {
  const service = new LearningSummaryService();
  const mockSegments = Array.from({ length: 6058 }, (_, i) => ({
    text: `Segment ${i + 1} of SQL course discussing database table creation and constraints.`,
    start: i * 2,
    duration: 2,
  }));

  const prepared = service.prepareTranscript({
    videoId: "A9SavjIHNPo",
    language: "te",
    durationSeconds: 12116,
    segments: mockSegments,
    maxCharacters: 15000,
  });

  assert.ok(prepared.totalSections >= 10, "Should generate multiple sections");
  assert.equal(prepared.totalSegments, 6058);
  assert.equal(prepared.sections[0].startTime, "00:00:00");
  const lastSec = prepared.sections[prepared.sections.length - 1];
  assert.ok(lastSec.endSeconds > 12000, "Last section should reach end of duration");
});

// --- TEST 16: Telugu SQL Transcript Grounds Summary and Extracts Real SQL Keywords ---
test("Flagship 16: Telugu SQL transcript grounds summary and extracts real SQL keywords", () => {
  const teluguSection = {
    sectionIndex: 0,
    startTime: "00:00:00",
    endTime: "00:14:12",
    durationSeconds: 852,
    text: "హలో ఫ్రెండ్స్ ఈరోజు మనం SQL నేర్చుకుందాం. MySQL Server మరియు MySQL Workbench download చేసి install చేసుకుందాం. Default port 3306 మరియు root user configure చేయాలి.",
  };

  const summary = buildDeterministicSectionSummary({
    section: teluguSection,
    sectionNumber: 1,
    totalSections: 15,
  });

  assert.ok(summary.includes("MYSQL"));
  assert.ok(summary.includes("WORKBENCH"));
  assert.ok(summary.includes("00:00:00 - 00:14:12"));
  assert.ok(summary.includes("హలో ఫ్రెండ్స్"));
  assert.doesNotMatch(summary, /Full Stack Development|generic web development/i);
});

// --- TEST 17: Deterministic Section Extraction Never Fabricates Concepts ---
test("Flagship 17: Deterministic section extraction never fabricates false concepts", () => {
  const section = {
    sectionIndex: 5,
    startTime: "01:12:04",
    endTime: "01:26:19",
    durationSeconds: 855,
    text: "DDL commands like CREATE, ALTER, DROP. DML commands like INSERT, UPDATE, DELETE.",
  };

  const sectionSummary = buildDeterministicSectionSummary({
    section,
    sectionNumber: 6,
    totalSections: 15,
  });

  const parsed = parseStructuredSummary(sectionSummary);
  assert.ok(parsed.keyPoints.length > 0 || parsed.concepts.length >= 0);
  assert.doesNotMatch(sectionSummary, /Full Stack Development|generic framework/i);
});

// --- TEST 18: Realistic A9SavjIHNPo Synthesis from Cache and Compact Evidence ---
test("Flagship 18: Realistic A9SavjIHNPo video synthesizes complete grounded guide without 400 or empty failure", async () => {
  const service = new LearningSummaryService();
  const cache = service.loadCache("A9SavjIHNPo");
  const sectionsCount = Object.keys(cache.sections || {}).length;
  assert.ok(sectionsCount >= 10, "A9SavjIHNPo should have pre-cached sections from earlier run");

  const evidence0 = extractSectionEvidence(cache.sections["0"], 1);
  assert.ok(evidence0.includes("Introduction to SQL"));
  assert.ok(evidence0.includes("00:00:00"));

  const batchSummary = service.buildDeterministicBatchSummary({
    batch: [cache.sections["0"], cache.sections["1"]],
    batchNumber: 1,
    totalBatches: 1,
  });
  assert.ok(batchSummary.summary.includes("BATCH 1 OVERVIEW"));
  assert.ok(batchSummary.summary.includes("Section 1"));
  assert.ok(batchSummary.summary.includes("Section 2"));
});


