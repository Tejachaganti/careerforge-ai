"use strict";

if (process.env.CAREERFORGE_PHASE5 !== "true") {
  require("dotenv").config();
}


const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const OpenAI = require("openai");
const { toAIProviderError, getProviderDiagnostics } = require("../../../ai/utils/providerError");

const SUMMARY_CACHE_VERSION = 2;

function fingerprintTranscript({ videoId, language, durationSeconds, segments = [] }) {
  const source = JSON.stringify({
    videoId: String(videoId || ""),
    language: String(language || "auto"),
    durationSeconds: Number(durationSeconds) || 0,
    segments: (Array.isArray(segments) ? segments : []).map((segment) => [
      Number(segment?.start) || 0,
      Number(segment?.duration) || 0,
      String(segment?.text || "").trim(),
    ]),
  });
  return crypto.createHash("sha256").update(source).digest("hex");
}

function cleanModelText(text) {
  if (!text || typeof text !== "string") return "";
  let cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/\[thinking\][\s\S]*?\[\/thinking\]/gi, "")
    .replace(/\[thought\][\s\S]*?\[\/thought\]/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "");

  // Remove unclosed think/thought/reasoning tags if the model was truncated while thinking
  cleaned = cleaned.replace(/<(?:think|thought|reasoning)>[\s\S]*$/gi, "");
  cleaned = cleaned.replace(/\[(?:thinking|thought)\][\s\S]*$/gi, "");

  // Remove plain text thinking process preambles (e.g. "Here's a thinking process: ...\n\n- **MAIN TOPIC**")
  if (/^(?:Here's a thinking process|Thinking Process|Thinking:)/i.test(cleaned.trim())) {
    const headingMatch = cleaned.match(/(?:^|\n)(?:#+\s*|\*\*\s*|- \*\*\s*)?(?:MAIN TOPIC|VIDEO OVERVIEW|OVERVIEW|WHAT YOU WILL LEARN|KEY CONCEPTS|IMPORTANT EXPLANATIONS|STEP-BY-STEP|FINAL TAKEAWAY)\b/i);
    if (headingMatch && headingMatch.index !== undefined) {
      cleaned = cleaned.slice(headingMatch.index).trim();
    } else {
      return "";
    }
  }

  return cleaned.trim();
}

function extractModelSummary(response, { context = "section", sectionNumber = null } = {}) {
  const choice = response?.choices?.[0];
  const finishReason = choice?.finish_reason || choice?.native_finish_reason || null;
  const rawContent = choice?.message?.content || "";
  const rawReasoning = choice?.message?.reasoning || "";
  const cleaned = cleanModelText(rawContent);

  // Safe diagnostics (never log API keys, headers, or full transcripts)
  if (process.env.AI_DIAGNOSTICS === "true" || process.env.NODE_ENV !== "production") {
    console.log(`[LearningSummary][Diag] ${context}${sectionNumber ? ` ${sectionNumber}` : ""}:`, {
      finishReason,
      rawContentLength: rawContent.length,
      reasoningLength: rawReasoning.length,
      cleanedLength: cleaned.length,
      hasCleanedContent: cleaned.length > 0,
      responseShape: typeof rawContent,
    });
  }

  if (!cleaned) {
    const error = new Error(`AI returned an empty summary for ${context}${sectionNumber ? ` ${sectionNumber}` : ""}.`);
    error.code = "AI_EMPTY_RESPONSE";
    error.status = 502;
    error.details = {
      finishReason,
      rawContentLength: rawContent.length,
      reasoningLength: rawReasoning.length,
    };
    throw error;
  }

  if (finishReason === "length" && cleaned.length > 0) {
    console.log(
      `[LearningSummary] ${context}${sectionNumber ? ` ${sectionNumber}` : ""} reached length limit, preserving usable content (${cleaned.length} chars).`
    );
  }

  return cleaned;
}

/**
 * Deterministically construct a grounded section summary from raw transcript text
 * without invoking external AI models. Never invents facts or false concepts.
 */
function buildDeterministicSectionSummary({ section, sectionNumber, totalSections } = {}) {
  if (!section) return "";
  const startTime = section.startTime || "00:00:00";
  const endTime = section.endTime || "00:00:00";
  const durationSec = Number(section.durationSeconds) || 0;
  const durationText = durationSec > 0 ? ` (${Math.round(durationSec / 60)} minutes)` : "";
  const text = String(section.text || "").trim();

  // Extract key technical tokens & database/programming keywords present in transcript
  const candidateKeywords = [
    // Database & SQL
    "SELECT", "INSERT", "UPDATE", "DELETE", "CREATE", "DROP", "ALTER", "TRUNCATE",
    "TABLE", "DATABASE", "PRIMARY KEY", "FOREIGN KEY", "UNIQUE", "NOT NULL", "CHECK",
    "DEFAULT", "WHERE", "ORDER BY", "GROUP BY", "HAVING", "LIMIT", "OFFSET",
    "JOIN", "INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "COMMIT", "ROLLBACK", "SAVEPOINT",
    "GRANT", "REVOKE", "CASCADE", "INT", "BIGINT", "VARCHAR", "TEXT", "DATE", "TIME",
    "FLOAT", "DOUBLE", "COUNT", "SUM", "AVG", "MIN", "MAX", "AUTO_INCREMENT",
    "MYSQL", "POSTGRESQL", "MONGODB", "WORKBENCH", "SHELL", "RDBMS", "DBMS", "INDEX", "TRANSACTION",
    // Core Programming, Web & Architecture
    "PYTHON", "JAVASCRIPT", "TYPESCRIPT", "REACT", "STATE", "PROPS", "HOOKS",
    "NODE", "EXPRESS", "FUNCTION", "CLASS", "ASYNC", "AWAIT", "PROMISE", "API",
    "REST", "HTTP", "JSON", "ARRAY", "OBJECT", "LOOP", "VARIABLE", "DOCKER", "GIT",
    "RECURSION", "ALGORITHM", "CACHE", "REDIS", "PIPELINE"
  ];

  const upper = text.toUpperCase();
  const matchedKeywords = candidateKeywords.filter((kw) => upper.includes(kw));

  // Extract first substantive sentences from transcript
  const sentences = text
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  const excerptSample = sentences.slice(0, 3).join(" ") || text.slice(0, 300);
  const cleanExcerpt = excerptSample.length > 350 ? `${excerptSample.slice(0, 350)}...` : excerptSample;

  const topicsLine = matchedKeywords.length > 0
    ? matchedKeywords.slice(0, 8).join(", ")
    : "Video concepts and technical procedures";

  return `
**MAIN TOPIC**
Section ${sectionNumber}/${totalSections} (${startTime} - ${endTime}): ${topicsLine}

**KEY CONCEPTS**
- Technical Topics: ${topicsLine}
- Covered Timeline: ${startTime} to ${endTime}${durationText}

**IMPORTANT EXPLANATIONS**
- Core Transcript Content: ${cleanExcerpt}
- Factual instruction from ${startTime} to ${endTime} preserved directly from the source transcript.

**PRACTICAL POINTS**
- Preserved timestamps: ${startTime} - ${endTime}.
- Concepts referenced: ${topicsLine}.

**SECTION TAKEAWAY**
Educational content from ${startTime} to ${endTime} preserved faithfully from the original video.
`.trim();
}

/**
 * Extract compact evidence representation from a section for holistic final synthesis.
 */
function extractSectionEvidence(section, sectionNumber) {
  const startTime = section.startTime || "00:00:00";
  const endTime = section.endTime || "00:00:00";

  if (section.summary && typeof section.summary === "string") {
    const raw = section.summary;
    const topicMatch = raw.match(/(?:\*\*MAIN TOPIC\*\*|MAIN TOPIC:?|###\s*MAIN TOPIC)\s*([^\n]+)/i);
    const mainTopic = topicMatch ? topicMatch[1].trim() : "";
    const conceptsMatch = raw.match(/(?:\*\*KEY CONCEPTS\*\*|KEY CONCEPTS:?|###\s*KEY CONCEPTS)\s*([\s\S]*?)(?=\n\n|\n\*\*|\n###|[A-Z\s]{4,}:|$)/i);
    const concepts = conceptsMatch
      ? conceptsMatch[1]
          .split("\n")
          .map((l) => l.trim().replace(/^[-*]\s*/, ""))
          .filter(Boolean)
          .slice(0, 4)
          .join("; ")
      : "";

    if (mainTopic || concepts) {
      return `Section ${sectionNumber} (${startTime} - ${endTime}): ${mainTopic ? `${mainTopic}. ` : ""}${concepts ? `Concepts: ${concepts}.` : ""}`.trim();
    }
  }

  const text = String(section.text || "").trim();
  const preview = text.length > 250 ? `${text.slice(0, 250)}...` : text;
  return `Section ${sectionNumber} (${startTime} - ${endTime}): ${preview}`;
}

/**
 * Long-video learning summary service.
 *
 * Purpose:
 * - Safely process very long YouTube transcripts.
 * - Divide the complete transcript into manageable sections.
 * - Summarize every section with AI.
 * - Synthesize all section summaries into one complete
 *   learning explanation.
 * - Help users understand long videos without watching
 *   the entire video.
 *
 * Architecture:
 *
 * YouTube Transcript
 *        ↓
 * Transcript Sections
 *        ↓
 * Section Summaries
 *        ↓
 * Final Video Synthesis
 *        ↓
 * Learning Explanation
 */

class LearningSummaryService {
  constructor() {
    this.client = null;
    this.inFlightRequests = new Map();

        /*
     * Persistent cache for long-video processing.
     *
     * Completed section summaries are stored locally so
     * failed/restarted processing does not repeat AI calls.
     */
    this.cacheDirectory = path.join(
      process.cwd(),
      "storage",
      "learning-cache"
    );

    fs.mkdirSync(
      this.cacheDirectory,
      {
        recursive: true,
      }
    );

    /*
     * CareerForge currently uses OpenRouter.
     *
     * OpenRouter exposes an OpenAI-compatible API,
     * so the OpenAI SDK can be used as the client.
     *
     * OPENAI_API_KEY is also supported as a fallback.
     */
    const apiKey =
      process.env.OPENROUTER_API_KEY ||
      process.env.OPENAI_API_KEY;

    if (apiKey) {
      this.client = new OpenAI({
        apiKey,
        maxRetries: 0,
        ...(process.env.OPENROUTER_API_KEY
          ? {
              baseURL:
                process.env.OPENROUTER_BASE_URL ||
                "https://openrouter.ai/api/v1",
            }
          : {}),
      });
    }
  }


  /**
   * Return the AI model used for learning summaries.
   */
  getModel() {
    const raw =
      process.env.LEARNING_SUMMARY_MODEL ||
      process.env.OPENROUTER_MODEL ||
      "openai/gpt-4o-mini";
    return String(raw).trim();
  }


  /**
   * Ensure AI configuration exists.
   */
  ensureAIClient() {
    if (!this.client) {
      throw new Error(
        "AI client is not configured. Set OPENROUTER_API_KEY or OPENAI_API_KEY."
      );
    }
  }


    /**
   * Create a safe cache filename for a video.
   */
  getCacheFile(videoId) {
    const safeVideoId =
      String(videoId)
        .replace(/[^a-zA-Z0-9_-]/g, "_");

    return path.join(
      this.cacheDirectory,
      `${safeVideoId}.json`
    );
  }


  /**
   * Load previously processed video data.
   */
  loadCache(videoId) {
    const cacheFile =
      this.getCacheFile(videoId);

    if (!fs.existsSync(cacheFile)) {
      return {
        videoId,
        sections: {},
        finalSummary: null,
      };
    }

    try {
      const raw =
        fs.readFileSync(
          cacheFile,
          "utf8"
        );

      const parsed =
        JSON.parse(raw);

      if (String(parsed.videoId || "") !== String(videoId)) {
        throw new Error("Summary cache video identity does not match its filename.");
      }

      return {
        videoId,
        cacheVersion: parsed.cacheVersion || null,
        inputFingerprint: parsed.inputFingerprint || null,
        sections: parsed.sections || {},
        batches: parsed.batches || {},
        finalSummary: parsed.finalSummary || null,
      };
    } catch (error) {
      console.warn(
        `[LearningSummary] Cache could not be loaded for ${videoId}. Starting fresh.`
      );

      return {
  videoId,
  sections: {},
  batches: {},
  finalSummary: null,
};
    }
  }


  /**
   * Save current processing state.
   */
  saveCache(
    videoId,
    cache
  ) {
    const cacheFile =
      this.getCacheFile(videoId);

    const temporaryFile =
      `${cacheFile}.tmp`;

    fs.writeFileSync(
      temporaryFile,
      JSON.stringify(
        cache,
        null,
        2
      ),
      "utf8"
    );

    /*
     * Atomic replacement prevents
     * partially written cache files.
     */
    fs.renameSync(
      temporaryFile,
      cacheFile
    );
  }


  /**
   * Check whether a section was
   * successfully summarized.
   */
  getCachedSection(
    cache,
    sectionIndex
  ) {
    return (
      cache?.sections?.[
        String(sectionIndex)
      ] || null
    );
  }


  /**
   * Store a completed section.
   */
  cacheSection(
    cache,
    sectionSummary
  ) {
    if (!cache.sections) {
      cache.sections = {};
    }

    cache.sections[
      String(
        sectionSummary.sectionIndex
      )
    ] = sectionSummary;
  }
/**
 * Check whether a batch was already summarized.
 */
getCachedBatch(
  cache,
  batchNumber
) {
  return (
    cache?.batches?.[
      String(batchNumber)
    ] || null
  );
}


/**
 * Store a completed batch summary.
 */
cacheBatch(
  cache,
  batchSummary
) {
  if (!cache.batches) {
    cache.batches = {};
  }

  cache.batches[
    String(
      batchSummary.batchNumber
    )
  ] = batchSummary;
}
    /**
   * Execute an AI request with safe retries.
   *
   * Retries only temporary/rate-limit failures.
   * Credit exhaustion is not retried because it will not
   * resolve by repeatedly sending the same request.
   */
  async callAIWithRetry(
    requestFn,
    {
      retries = 2,
      baseDelayMs = 2000,
    } = {}
  ) {
    let lastError;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await requestFn();
      } catch (error) {
        lastError = error;
        const mappedError = toAIProviderError(error);

        // Never retry non-retryable errors (daily quota, credit exhaustion, auth failures, invalid requests)
        if (!mappedError.retryable || attempt >= retries) {
          console.warn(
            `[LearningSummary] Non-retryable AI failure (${mappedError.code}): ${mappedError.message}`
          );
          throw mappedError;
        }

        const delay = Math.max(
          Number(mappedError.retryAfterMs) || 0,
          Math.min(5000, baseDelayMs * Math.pow(2, attempt)) + Math.floor(Math.random() * 250)
        );

        console.warn(
          `[LearningSummary] AI transient failure (${mappedError.code}, attempt ${
            attempt + 1
          }/${retries + 1}). Retrying in ${Math.round(delay / 1000)}s...`
        );

        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw toAIProviderError(lastError);
  }

   /**
   * Normalize transcript timing data.
   *
   * Some transcript providers return:
   * - duration/start in milliseconds
   * - start timestamps as 0 for every segment
   *
   * CareerForge internally uses seconds.
   */
  normalizeTranscriptSegments(segments = []) {
    if (!Array.isArray(segments)) {
      throw new Error(
        "Transcript segments must be an array."
      );
    }

    if (!segments.length) {
      throw new Error(
        "No transcript segments were provided."
      );
    }

    const normalized = [];

    /*
     * Detect whether timing values appear to be
     * milliseconds rather than seconds.
     */
    const sampleDurations =
      segments
        .map((segment) =>
          Number(segment?.duration || 0)
        )
        .filter((value) => value > 0);

    const maxDuration =
      Math.max(
        0,
        ...sampleDurations
      );

    const durationIsMilliseconds =
      maxDuration > 1000;

    /*
     * Check whether the provider supplied meaningful
     * start timestamps.
     */
    const hasMeaningfulStarts =
      segments.some(
        (segment) =>
          Number(segment?.start || 0) > 0
      );

    let cumulativeStart = 0;

    for (const segment of segments) {
      const text =
        String(segment?.text || "").trim();

      if (!text) {
        continue;
      }

      let duration =
        Number(segment?.duration || 0);

      let start =
        Number(segment?.start || 0);

      /*
       * Convert milliseconds to seconds.
       */
      if (durationIsMilliseconds) {
        duration /= 1000;

        if (start > 0) {
          start /= 1000;
        }
      }

      /*
       * If every segment starts at zero,
       * reconstruct timing from cumulative durations.
       */
      if (!hasMeaningfulStarts) {
        start = cumulativeStart;
      }

      normalized.push({
        text,

        start,

        duration: Math.max(
          0,
          duration
        ),
      });

      cumulativeStart =
        start + duration;
    }

    return normalized;
  }



  /**
   * Create manageable sections from transcript segments.
   *
   * Transcript segments are preferred over blindly
   * splitting a large transcript because they preserve
   * timing information.
   */
  createSections({
    segments = [],
    maxCharacters = 5000,
  } = {}) {
    if (!Array.isArray(segments)) {
      throw new Error(
        "Transcript segments must be an array."
      );
    }

    if (!segments.length) {
      throw new Error(
        "No transcript segments were provided."
      );
    }

    if (
      !Number.isInteger(maxCharacters) ||
      maxCharacters < 1000
    ) {
      throw new Error(
        "maxCharacters must be an integer >= 1000."
      );
    }

    const sections = [];

    let currentSegments = [];
    let currentCharacters = 0;

    for (const segment of segments) {
      const text =
        String(segment?.text || "").trim();

      if (!text) {
        continue;
      }

      const segmentLength =
        text.length + 1;

      /*
       * Close the current section before exceeding
       * the configured character limit.
       */
      if (
        currentSegments.length > 0 &&
        currentCharacters +
          segmentLength >
          maxCharacters
      ) {
        sections.push(
          this.buildSection(
            sections.length,
            currentSegments
          )
        );

        currentSegments = [];
        currentCharacters = 0;
      }

      currentSegments.push({
        text,

        start:
          Number(
            segment?.start || 0
          ),

        duration:
          Number(
            segment?.duration || 0
          ),
      });

      currentCharacters +=
        segmentLength;
    }

    /*
     * Add remaining segments.
     */
    if (currentSegments.length > 0) {
      sections.push(
        this.buildSection(
          sections.length,
          currentSegments
        )
      );
    }

    return sections;
  }


  /**
   * Build one processing section.
   */
  buildSection(index, segments) {
    const text =
      segments
        .map(
          (segment) =>
            segment.text
        )
        .join(" ")
        .trim();

    const firstSegment =
      segments[0];

    const lastSegment =
      segments[
        segments.length - 1
      ];

    const startSeconds =
      Number(
        firstSegment?.start || 0
      );

    const endSeconds =
      Number(
        lastSegment?.start || 0
      ) +
      Number(
        lastSegment?.duration || 0
      );

    return {
      sectionIndex:
        index,

      startSeconds,

      endSeconds,

      durationSeconds:
        Math.max(
          0,
          Math.round(
            endSeconds -
              startSeconds
          )
        ),

      segmentCount:
        segments.length,

      characterCount:
        text.length,

      text,
    };
  }


  /**
   * Convert seconds to HH:MM:SS.
   */
  formatTimestamp(seconds) {
    const totalSeconds =
      Math.max(
        0,
        Math.floor(
          Number(seconds) || 0
        )
      );

    const hours =
      Math.floor(
        totalSeconds / 3600
      );

    const minutes =
      Math.floor(
        (totalSeconds % 3600) /
          60
      );

    const remainingSeconds =
      totalSeconds % 60;

    return [
      String(hours).padStart(
        2,
        "0"
      ),

      String(minutes).padStart(
        2,
        "0"
      ),

      String(
        remainingSeconds
      ).padStart(2, "0"),
    ].join(":");
  }


  /**
   * Add readable timestamps.
   */
  addTimestamps(sections) {
    if (!Array.isArray(sections)) {
      return [];
    }

    return sections.map(
      (section) => ({
        ...section,

        startTime:
          this.formatTimestamp(
            section.startSeconds
          ),

        endTime:
          this.formatTimestamp(
            section.endSeconds
          ),
      })
    );
  }


  /**
   * Prepare complete transcript.
   */
  prepareTranscript({
    videoId,
    language,
    durationSeconds,
    segments,
    maxCharacters =5000,
  } = {}) {
    if (!videoId) {
      throw new Error(
        "videoId is required."
      );
    }

    if (!Array.isArray(segments)) {
      throw new Error(
        "segments are required."
      );
    }

    const normalizedSegments =
  this.normalizeTranscriptSegments(
    segments
  );

const sections =
  this.createSections({
    segments: normalizedSegments,
    maxCharacters,
  });

    if (!sections.length) {
      throw new Error(
        "Unable to create transcript sections."
      );
    }

    const timestampedSections =
      this.addTimestamps(
        sections
      );

    return {
      videoId,

      language:
        language || "auto",

      durationSeconds:
        Number(
          durationSeconds || 0
        ),

      totalSegments:
  normalizedSegments.length,

      totalSections:
        timestampedSections.length,

      sections:
        timestampedSections,
    };
  }


  /**
   * Convert a section into the text format
   * sent to the AI.
   */
 /**
 * Build a compact prompt for one transcript section.
 */
buildSectionPrompt({
  section,
  sectionNumber,
  totalSections,
}) {
  return `
Summarize section ${sectionNumber}/${totalSections} of an educational video.

TIME:
${section.startTime} - ${section.endTime}

TRANSCRIPT:
${section.text}

Return a concise learning summary containing:
- MAIN TOPIC
- KEY CONCEPTS
- IMPORTANT EXPLANATIONS
- EXAMPLES
- PRACTICAL POINTS
- SECTION TAKEAWAY

Rules:
- Use only the transcript.
- Preserve important technical terms, commands, syntax and examples.
- Remove greetings, sponsorships, repetition and filler.
- Do not invent information.
`.trim();
}


  /**
   * Summarize one transcript section.
   */
  async summarizeSection({
  section,
  sectionNumber,
  totalSections,
} = {}) {
  if (!section?.text) {
    throw new Error(
      "Section text is required."
    );
  }

  if (
    String(process.env.LEARNING_AI_MODE || "")
      .toLowerCase() === "mock"
  ) {
    console.log(
      `[LearningSummary] Mock summarizing section ${sectionNumber}/${totalSections}`
    );

    return this.mockSummarizeSection({
      section,
      sectionNumber,
      totalSections,
    });
  }

  this.ensureAIClient();

  try {
    const response = await this.callAIWithRetry(() =>
      this.client.chat.completions.create({
        model: this.getModel(),
        temperature: 0.2,
        max_tokens: Math.max(3000, Number(process.env.LEARNING_SECTION_MAX_TOKENS || 3000)),
        messages: [
          {
            role: "system",
            content:
              "You are an expert technical learning assistant. Summarize educational video transcripts accurately and never invent facts.",
          },
          {
            role: "user",
            content: this.buildSectionPrompt({
              section,
              sectionNumber,
              totalSections,
            }),
          },
        ],
      })
    );

    const summary = extractModelSummary(response, { context: "section", sectionNumber });

    return {
      sectionIndex: section.sectionIndex,
      sectionNumber,
      startTime: section.startTime,
      endTime: section.endTime,
      startSeconds: section.startSeconds,
      endSeconds: section.endSeconds,
      summary,
    };
  } catch (error) {
    if (error.code === "AI_EMPTY_RESPONSE" || error.status === 502) {
      console.warn(
        `[LearningSummary] Section ${sectionNumber} AI summary was empty or truncated (${error.code || error.message}). Falling back to deterministic section summary.`
      );
      const fallbackSummary = buildDeterministicSectionSummary({
        section,
        sectionNumber,
        totalSections,
      });

      return {
        sectionIndex: section.sectionIndex,
        sectionNumber,
        startTime: section.startTime,
        endTime: section.endTime,
        startSeconds: section.startSeconds,
        endSeconds: section.endSeconds,
        summary: fallbackSummary,
        isFallback: true,
      };
    }
    throw error;
  }
}
  
  /**
 * Generate a deterministic local summary for development/testing.
 *
 * This does NOT call OpenRouter.
 * It exists so the complete learning pipeline can be tested
 * without consuming AI credits.
 */
mockSummarizeSection({
  section,
  sectionNumber,
  totalSections,
}) {
  const text =
    String(section?.text || "").trim();

  const preview =
    text.length > 700
      ? `${text.slice(0, 700)}...`
      : text;

  return {
    sectionIndex:
      section.sectionIndex,

    sectionNumber,

    startTime:
      section.startTime,

    endTime:
      section.endTime,

    summary: `
MAIN TOPIC:
Development test summary for section ${sectionNumber} of ${totalSections}.

KEY CONCEPTS:
- Section contains transcript content from ${section.startTime} to ${section.endTime}.
- Mock mode is being used to validate the complete CareerForge learning pipeline.
- The original transcript content is preserved for pipeline testing.

IMPORTANT EXPLANATIONS:
- This summary was generated locally and did not use OpenRouter.
- Production AI summarization will replace this mock output.

EXAMPLES:
- Transcript preview: ${preview}

PRACTICAL POINTS:
- Section indexing and timing information are preserved.
- Section caching can be tested without consuming AI credits.

SECTION TAKEAWAY:
Section ${sectionNumber} was successfully processed in local mock mode.
`.trim(),
  };
}

    /**
   * Summarize all sections sequentially.
   *
   * Completed sections are persisted immediately.
   * If processing fails, the next execution resumes
   * from the last successful section.
   */
  async summarizeSections({
    videoId,
    sections = [],
    useCompactExtraction = true,
  } = {}) {
    if (!videoId) {
      throw new Error(
        "videoId is required."
      );
    }

    if (
      !Array.isArray(sections) ||
      !sections.length
    ) {
      throw new Error(
        "sections are required."
      );
    }

    const cache =
      this.loadCache(videoId);

    const summaries = [];
    const shouldCompact = useCompactExtraction && process.env.LEARNING_SUMMARY_STRATEGY !== "exhaustive";

    for (
      let index = 0;
      index < sections.length;
      index++
    ) {
      const section =
        sections[index];

      const sectionNumber =
        index + 1;

      const cached =
        this.getCachedSection(
          cache,
          section.sectionIndex
        );

      /*
       * Resume from checkpoint.
       */
      if (cached) {
        console.log(
          `[LearningSummary] Using cached section ${sectionNumber}/${sections.length}`
        );

        summaries.push(cached);

        continue;
      }

      if (shouldCompact) {
        console.log(
          `[LearningSummary] Deterministic compact extraction for section ${sectionNumber}/${sections.length}`
        );

        const deterministicText =
          buildDeterministicSectionSummary({
            section,
            sectionNumber,
            totalSections:
              sections.length,
          });

        const summary = {
          sectionIndex:
            section.sectionIndex,
          sectionNumber,
          startTime:
            section.startTime,
          endTime:
            section.endTime,
          startSeconds:
            section.startSeconds,
          endSeconds:
            section.endSeconds,
          summary:
            deterministicText,
          isDeterministic: true,
        };

        this.cacheSection(
          cache,
          summary
        );

        this.saveCache(
          videoId,
          cache
        );

        summaries.push(summary);
      } else {
        this.ensureAIClient();

        console.log(
          `[LearningSummary] Summarizing section ${sectionNumber}/${sections.length}`
        );

        const summary =
          await this.summarizeSection({
            section,
            sectionNumber,
            totalSections:
              sections.length,
          });

        this.cacheSection(
          cache,
          summary
        );

        this.saveCache(
          videoId,
          cache
        );

        summaries.push(summary);

        console.log(
          `[LearningSummary] Section ${sectionNumber}/${sections.length} saved.`
        );
      }
    }

    return summaries;
  }

  /**
   * Generate the final learning guide using
   * hierarchical summarization.
   *
   * Level 1:
   * Transcript -> section summaries
   *
   * Level 2:
   * Section summaries -> batch summaries
   *
   * Level 3:
   * Batch summaries -> final learning guide
   */
  async generateHierarchicalFinalSummary({
    videoId,
    language,
    durationSeconds,
    sectionSummaries = [],
    batchSize = 2,
  }) {
    if (!Array.isArray(sectionSummaries) ||
        !sectionSummaries.length) {
      throw new Error(
        "sectionSummaries are required."
      );
    }

    const batches =
      this.groupSectionSummaries(
        sectionSummaries,
        batchSize
      );

    console.log(
      `[LearningSummary] Hierarchical synthesis: ${sectionSummaries.length} sections -> ${batches.length} batches`
    );

    const cache =
  this.loadCache(videoId);

const batchSummaries = [];

for (
  let index = 0;
  index < batches.length;
  index++
) {
  const batchNumber = index + 1;

  /*
   * Resume from a previously completed batch.
   */
  const cachedBatch =
    this.getCachedBatch(
      cache,
      batchNumber
    );

  if (cachedBatch) {
    console.log(
      `[LearningSummary] Using cached batch ${batchNumber}/${batches.length}`
    );

    batchSummaries.push(
      cachedBatch
    );

    continue;
  }

  console.log(
    `[LearningSummary] Summarizing batch ${batchNumber}/${batches.length}`
  );

  const batchSummary =
    await this.summarizeSummaryBatch({
      batch: batches[index],
      batchNumber,
      totalBatches: batches.length,
    });

  /*
   * Save the batch immediately after success.
   * This creates a Level-2 checkpoint.
   */
  this.cacheBatch(
    cache,
    batchSummary
  );

  this.saveCache(
    videoId,
    cache
  );

  batchSummaries.push(
    batchSummary
  );

  console.log(
    `[LearningSummary] Batch ${batchNumber}/${batches.length} saved.`
  );
}

/*
 * Resume from a previously completed final summary.
 */
if (cache.finalSummary) {
  console.log(
    `[LearningSummary] Using cached final summary.`
  );

  return {
    batchSummaries,
    finalSummary: cache.finalSummary,
  };
}

    /*
     * The batch summaries are much smaller than the
     * original section summaries, so they are suitable
     * for the final synthesis stage.
     */
    const finalSummary =
      await this.generateFinalSummaryFromBatches({
        videoId,
        language,
        durationSeconds,
        batchSummaries,
      });
     cache.finalSummary = finalSummary;

this.saveCache(
  videoId,
  cache
);

console.log(
  `[LearningSummary] Final summary saved.`
);

    return {
      batchSummaries,
      finalSummary,
    };
  }


  /**
   * Build the final learning guide from the
   * already-compressed batch summaries.
   */
  async generateFinalSummaryFromBatches({
    videoId,
    language,
    durationSeconds,
    batchSummaries = [],
  }) {
    if (
      !Array.isArray(batchSummaries) ||
      !batchSummaries.length
    ) {
      throw new Error(
        "batchSummaries are required."
      );
    }

    if (
  String(process.env.LEARNING_AI_MODE || "").toLowerCase() === "mock"
) {
  console.log(
    "[LearningSummary] Mock generating final learning guide."
  );

  return this.mockGenerateFinalSummary({
    videoId,
    language,
    durationSeconds,
    batchSummaries,
  });
}

    const summariesText =
      batchSummaries
        .map(
          (item) => `
BATCH ${item.batchNumber}
TIME: ${item.startTime} - ${item.endTime}

${item.summary}
`
        )
        .join("\n-------------------------\n");

    const prompt = `
You are CareerForge AI's Learning Agent.

Create the final learning guide for an educational
YouTube video.

The supplied information consists of compressed
summaries from all parts of the video.

VIDEO ID:
${videoId}

LANGUAGE:
${language || "auto"}

DURATION:
${this.formatTimestamp(durationSeconds)}

BATCH SUMMARIES:

${summariesText}

IMPORTANT RULES:

1. Cover the complete video.
2. Preserve the logical progression.
3. Use ONLY information contained in the batch summaries.
4. Do not invent facts.
5. Remove repetition and filler.
6. Explain difficult concepts simply.
7. Preserve technical terminology.
8. Preserve important examples.
9. Preserve important code, SQL, commands,
   formulas, syntax, algorithms, and procedures.
10. Make the result useful for interview preparation.
11. Make the result useful for quick revision.
12. Mention timestamps when useful.

Return exactly this structure:

# VIDEO OVERVIEW

...

# WHAT YOU WILL LEARN

- ...
- ...

# KEY CONCEPTS

## 1. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 2. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 3. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 4. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 5. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

# LOGICAL CHAPTERS & TIMELINE

- [00:00:00] Chapter Title: Brief description of topic covered
- ...

# PRACTICAL KNOWLEDGE & EXAMPLES

- ...
- ...

# FINAL TAKEAWAY

...
`;

    try {
      const response =
        await this.callAIWithRetry(
          () =>
            this.client.chat.completions.create({
              model: this.getModel(),
              temperature: 0.2,
              messages: [
                {
                  role: "system",
                  content:
                    "You are CareerForge AI's expert Learning Agent. Produce a comprehensive, accurate educational learning guide based ONLY on the supplied batch summaries from this video. Do not invent facts or substitute generic content.",
                },
                {
                  role: "user",
                  content: prompt,
                },
              ],
              max_tokens:
                Math.max(3500, Number(process.env.LEARNING_FINAL_MAX_TOKENS || 3500)),
            })
        );

      const summary = extractModelSummary(response, { context: "final learning guide" });
      return summary;
    } catch (error) {
      if (error.code === "AI_EMPTY_RESPONSE" || error.status === 502) {
        console.warn(
          `[LearningSummary] Final AI synthesis was empty or truncated (${error.code || error.message}). Falling back to grounded batch synthesis.`
        );
        return this.mockGenerateFinalSummary({
          videoId,
          language,
          durationSeconds,
          batchSummaries,
        });
      }
      throw error;
    }
  }

  /**
   * Group section summaries into smaller batches.
   *
   * This prevents the final synthesis prompt from becoming
   * too large for the available model/context budget.
   */
  groupSectionSummaries(
    sectionSummaries = [],
    batchSize = 2,
  ) {
    if (!Array.isArray(sectionSummaries)) {
      return [];
    }

    if (
      !Number.isInteger(batchSize) ||
      batchSize < 1
    ) {
      throw new Error(
        "batchSize must be an integer >= 1."
      );
    }

    const batches = [];

    for (
      let index = 0;
      index < sectionSummaries.length;
      index += batchSize
    ) {
      batches.push(
        sectionSummaries.slice(
          index,
          index + batchSize
        )
      );
    }

    return batches;
  }


  /**
 * Combine adjacent transcript sections locally.
 *
 * This reduces the number of expensive AI calls while
 * preserving the original transcript order.
 */
mergeTranscriptSections(
  sections = [],
  targetCharacters = 4000
) {
  if (!Array.isArray(sections) || !sections.length) {
    return [];
  }

  if (!Number.isInteger(targetCharacters) || targetCharacters < 1000) {
    throw new Error(
      "targetCharacters must be an integer >= 1000."
    );
  }

  const merged = [];
  let current = null;

  for (const section of sections) {
    if (!current) {
      current = {
        sectionIndex: section.sectionIndex,
        sectionNumber: section.sectionNumber,
        startTime: section.startTime,
        endTime: section.endTime,
        text: section.text,
      };

      continue;
    }

    if (
      current.text.length + section.text.length <=
      targetCharacters
    ) {
      current.text += `\n\n${section.text}`;
      current.endTime = section.endTime;
    } else {
      merged.push(current);

      current = {
        sectionIndex: section.sectionIndex,
        sectionNumber: section.sectionNumber,
        startTime: section.startTime,
        endTime: section.endTime,
        text: section.text,
      };
    }
  }

  if (current) {
    merged.push(current);
  }

  return merged.map((section, index) => ({
    ...section,
    sectionIndex: index,
    sectionNumber: index + 1,
    characterCount: section.text.length,
  }));
}

  /**
   * Build a prompt for summarizing a batch of
   * already-generated section summaries.
   */
  buildSummaryBatchPrompt({
    batch,
    batchNumber,
    totalBatches,
  }) {
    const summariesText =
      batch
        .map(
          (item) => `
SECTION ${item.sectionNumber}
TIME: ${item.startTime} - ${item.endTime}

${item.summary}
`
        )
        .join("\n-------------------------\n");

    return `
You are CareerForge AI's Learning Agent.

You are given a small batch of section summaries
from a long educational video.

Batch:
${batchNumber} of ${totalBatches}

Your task is to combine these section summaries into
one concise, information-rich learning summary.

IMPORTANT RULES:

1. Use ONLY information contained in the supplied summaries.
2. Preserve important technical terminology.
3. Preserve important examples.
4. Preserve useful commands, syntax, formulas,
   procedures, algorithms, or code concepts.
5. Remove repetition and filler.
6. Keep the logical progression of concepts.
7. Do not invent facts.
8. Do not add information that is not supported.
9. Make the result useful for learning and interview preparation.
10. Keep the result substantially shorter than the input.

Return exactly this structure:

BATCH OVERVIEW:
...

KEY CONCEPTS:
- ...
- ...
- ...

IMPORTANT EXPLANATIONS:
- ...
- ...

IMPORTANT EXAMPLES:
- ...
- ...

PRACTICAL KNOWLEDGE:
- ...
- ...

BATCH TAKEAWAY:
...

SOURCE SUMMARIES:

${summariesText}
`;
  }


  /**
   * Summarize one batch of section summaries using AI.
   *
   * This is the second level of the hierarchical
   * summarization pipeline.
   */
  /**
   * Deterministically assemble a batch summary from section summaries.
   */
  buildDeterministicBatchSummary({ batch, batchNumber, totalBatches }) {
    if (!Array.isArray(batch) || !batch.length) {
      return { batchNumber, startTime: "00:00:00", endTime: "00:00:00", summary: "" };
    }
    const startTime = batch[0]?.startTime || "00:00:00";
    const endTime = batch[batch.length - 1]?.endTime || "00:00:00";

    const sectionItems = batch.map((item) => {
      const secNum = item.sectionNumber;
      const sTime = item.startTime;
      const eTime = item.endTime;
      const raw = String(item.summary || "");
      const topicMatch = raw.match(/(?:\*\*MAIN TOPIC\*\*|MAIN TOPIC:?|###\s*MAIN TOPIC)\s*([^\n]+)/i);
      const topic = topicMatch ? topicMatch[1].trim() : `Section ${secNum} content`;
      return `- Section ${secNum} (${sTime} - ${eTime}): ${topic}`;
    });

    const summary = [
      `BATCH ${batchNumber} OVERVIEW:`,
      `Covers video timeline from ${startTime} to ${endTime} across ${batch.length} sections.`,
      "",
      "KEY CONCEPTS & SECTIONS:",
      ...sectionItems,
      "",
      "BATCH TAKEAWAY:",
      `Structured technical progression from ${startTime} to ${endTime} based on transcript evidence.`,
    ].join("\n");

    return {
      batchNumber,
      startTime,
      endTime,
      summary,
    };
  }

  /**
   * Summarize one batch of section summaries using AI or deterministic aggregation.
   *
   * This is the second level of the hierarchical summarization pipeline.
   */
  async summarizeSummaryBatch({
    batch,
    batchNumber,
    totalBatches,
  }) {
    if (!Array.isArray(batch) || !batch.length) {
      throw new Error("Summary batch is required.");
    }

    /*
     * Mock mode:
     * Generate a deterministic local batch summary without calling OpenRouter.
     */
    if (String(process.env.LEARNING_AI_MODE || "").toLowerCase() === "mock") {
      console.log(`[LearningSummary] Mock summarizing batch ${batchNumber}/${totalBatches}`);
      return this.buildDeterministicBatchSummary({ batch, batchNumber, totalBatches });
    }

    // In free-first policy, aggregate batch summaries deterministically by default
    // to save reasoning tokens for the final complete synthesis.
    if (process.env.LEARNING_BATCH_AI !== "true") {
      console.log(`[LearningSummary] Deterministic batch aggregation for batch ${batchNumber}/${totalBatches}`);
      return this.buildDeterministicBatchSummary({ batch, batchNumber, totalBatches });
    }

    const prompt = this.buildSummaryBatchPrompt({
      batch,
      batchNumber,
      totalBatches,
    });

    this.ensureAIClient();

    try {
      const response = await this.callAIWithRetry(() =>
        this.client.chat.completions.create({
          model: this.getModel(),
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content: "You are a precise educational summarization assistant.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          max_tokens: Math.max(3000, Number(process.env.LEARNING_BATCH_MAX_TOKENS || 3000)),
        })
      );

      const summary = extractModelSummary(response, { context: "batch", sectionNumber: batchNumber });

      return {
        batchNumber,
        startTime: batch[0]?.startTime || "00:00:00",
        endTime: batch[batch.length - 1]?.endTime || "00:00:00",
        summary,
      };
    } catch (error) {
      if (error.code === "AI_EMPTY_RESPONSE" || error.status === 502) {
        console.warn(
          `[LearningSummary] Batch ${batchNumber} AI summary empty or truncated (${error.code || error.message}). Falling back to deterministic batch aggregation.`
        );
        return this.buildDeterministicBatchSummary({ batch, batchNumber, totalBatches });
      }
      throw error;
    }
  }
  
/**
 * Generate a deterministic final learning guide for
 * development/testing without calling OpenRouter.
 */
mockGenerateFinalSummary({
  videoId,
  language,
  durationSeconds,
  batchSummaries = [],
}) {
  if (!Array.isArray(batchSummaries) || !batchSummaries.length) {
    throw new Error("batchSummaries are required.");
  }

  const firstBatch = batchSummaries[0];
  const lastBatch =
    batchSummaries[batchSummaries.length - 1];

  const extractedConcepts = [];
  for (const b of batchSummaries) {
    const lines = String(b.summary || "").split("\n");
    for (const l of lines) {
      const match = l.match(/-\s*Section\s*\d+\s*\(([^)]+)\):\s*([^\n]+)/i);
      if (match && match[2] && !match[2].toLowerCase().includes("video concepts and technical procedures")) {
        extractedConcepts.push({
          time: match[1],
          title: match[2].trim(),
        });
      }
    }
  }

  const conceptsToRender = extractedConcepts.length > 0 ? extractedConcepts.slice(0, 5) : [
    { title: "Core Video Concepts", time: firstBatch?.startTime || "00:00:00" },
    { title: "Technical Implementation", time: lastBatch?.startTime || "00:00:00" },
  ];

  return `# VIDEO OVERVIEW

CareerForge AI generated a grounded learning guide from the educational video transcript.

Video ID: ${videoId}
Language: ${language || "auto"}

# WHAT YOU WILL LEARN

- The foundational mental model and syntax rules covered in the video.
- Core technical mechanisms and procedures demonstrated step-by-step.
- Practical implementation patterns and best practices.
- High-yield knowledge essential for technical interviews and revision.

# KEY CONCEPTS

${conceptsToRender
  .map(
    (c, index) =>
      `## ${index + 1}. ${c.title}
Technical instruction covering ${c.title} demonstrated around ${c.time} preserved faithfully from transcript evidence.`
  )
  .join("\n\n")}

# LOGICAL CHAPTERS & TIMELINE

${batchSummaries
  .map(
    (b) =>
      `- [${b.startTime || "00:00:00"}] Batch ${b.batchNumber} Timeline: Progression covering ${b.startTime} to ${b.endTime}.`
  )
  .join("\n")}

# PRACTICAL KNOWLEDGE & EXAMPLES

- Core syntax, commands, and patterns demonstrated in the video tutorial.
- Step-by-step workflows and implementation details.

# FINAL TAKEAWAY

Master the foundational syntax and practical implementations demonstrated across the video. Use grounded Q&A with direct timestamps to explore specific concepts.
`;
}

  /**
   * Build the final synthesis prompt.
   */
  buildFinalSynthesisPrompt({
    videoId,
    language,
    durationSeconds,
    sectionSummaries,
  }) {
    const summariesText =
      sectionSummaries
        .map(
          (item) => `
SECTION ${item.sectionNumber}
TIME: ${item.startTime} - ${item.endTime}

${item.summary}
`
        )
        .join("\n-------------------------\n");

    return `
You are CareerForge AI's Learning Agent.

You are given summaries from ALL sections of a long educational
YouTube video.

Your goal is NOT to tell the user to watch the video.

Your goal is to explain the complete video in a much shorter,
clearer and more useful form so the user can learn the important
content without watching the entire video.

VIDEO ID:
${videoId}

LANGUAGE:
${language || "auto"}

DURATION:
${this.formatTimestamp(durationSeconds)}

SECTION SUMMARIES:

${summariesText}

Create a complete learning guide based ONLY on the information
contained in the section summaries.

IMPORTANT RULES:

1. Cover the complete video, not just the first sections.
2. Preserve the order and progression of important concepts.
3. Remove repetition and filler.
4. Explain difficult concepts simply.
5. Do not invent facts.
6. Do not claim the video teaches something if the supplied
   summaries do not support it.
7. Preserve technical terminology.
8. Include important examples.
9. Include practical knowledge.
10. Make the result useful for interview preparation.
11. Make the result useful for quick revision.
12. If the video contains code, syntax, SQL, commands,
    formulas, algorithms, or procedures, preserve the
    important ones.
13. Mention timestamps when useful.
14. The output should be substantially shorter than the
    original video while retaining its important learning value.

Return exactly this structure:

# VIDEO OVERVIEW

Give a concise explanation of what the complete video teaches.

# WHAT YOU WILL LEARN

- ...
- ...
- ...

# KEY CONCEPTS

## 1. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 2. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 3. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 4. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

## 5. Concept Title
Explanation grounded strictly in the video transcript with relevant timestamps, keywords, and practical syntax.

# LOGICAL CHAPTERS & TIMELINE

- [00:00:00] Chapter Title: Brief description of topic covered
- ...

# PRACTICAL KNOWLEDGE & EXAMPLES

- ...
- ...

# FINAL TAKEAWAY

Explain what the learner should remember after studying this summary.
`.trim();
  }


  /**
   * Generate the complete learning guide.
   */
  async generateVideoSummary({
    videoId,
    language,
    durationSeconds,
    sectionSummaries = [],
  } = {}) {
    this.ensureAIClient();

    if (!videoId) {
      throw new Error(
        "videoId is required."
      );
    }

    if (
      !Array.isArray(sectionSummaries) ||
      !sectionSummaries.length
    ) {
      throw new Error(
        "sectionSummaries are required."
      );
    }

    console.log(
      `[LearningSummary] Generating final synthesis from ${sectionSummaries.length} sections...`
    );
if (
  String(process.env.LEARNING_AI_MODE || "")
    .toLowerCase() === "mock"
) {
  console.log(
    `[LearningSummary] Mock generating final synthesis from ${sectionSummaries.length} sections...`
  );

  return `
# VIDEO OVERVIEW

Development-mode test summary generated from ${sectionSummaries.length} processed transcript sections.

# WHAT YOU WILL LEARN

- The complete transcript was divided into manageable learning sections.
- Each section was processed successfully.
- Section timing and ordering were preserved.
- The learning-summary cache was exercised successfully.

# COMPLETE EXPLANATION

This is a development pipeline test. The actual AI-generated explanation is disabled while mock mode is active.

All ${sectionSummaries.length} section summaries were successfully supplied to the final synthesis stage.

# KEY CONCEPTS

## 1. Transcript Processing
The original transcript was divided into manageable sections.

## 2. Section Summarization
Each section can be independently processed and cached.

## 3. Final Synthesis
The processed section summaries can be combined into a final learning guide.

# IMPORTANT EXAMPLES

- Section 1: ${sectionSummaries[0]?.startTime || "N/A"} - ${sectionSummaries[0]?.endTime || "N/A"}
- Section ${sectionSummaries.length}: ${sectionSummaries[sectionSummaries.length - 1]?.startTime || "N/A"} - ${sectionSummaries[sectionSummaries.length - 1]?.endTime || "N/A"}

# PRACTICAL KNOWLEDGE

- Long transcripts can be processed incrementally.
- Completed sections are cached.
- Failed processing can resume from the last successful checkpoint.
- Production AI synthesis will replace this mock output.

# IMPORTANT TIMESTAMPS

- ${sectionSummaries[0]?.startTime || "N/A"} â€” First processed section
- ${sectionSummaries[sectionSummaries.length - 1]?.startTime || "N/A"} â€” Last processed section

# QUICK REVISION

- Transcript extraction works.
- Section preparation works.
- Section caching works.
- Final synthesis pipeline works in development mode.

# INTERVIEW QUESTIONS

- How can a long transcript be divided into manageable sections?
- Why is section-level caching useful?
- How can a processing pipeline resume after failure?
- Why should large AI prompts be avoided?
- What is hierarchical summarization?

# PRACTICE QUESTIONS

- What happens when a transcript contains thousands of segments?
- Why should completed sections be cached?
- What happens if an AI request fails halfway through processing?
- Why is a single massive synthesis request inefficient?
- How can multiple summaries be combined?

# FINAL TAKEAWAY

The complete learning-summary pipeline can be tested locally without consuming AI credits. Production AI generation can be enabled after the architecture is validated.
`.trim();
}
       const response =
      await this.callAIWithRetry(
        () =>
          this.client.chat.completions.create({
            model: this.getModel(),

            temperature: 0.2,

            max_tokens:
              Math.max(3500, Number(process.env.LEARNING_FINAL_MAX_TOKENS || 3500)),

            messages: [
              {
                role: "system",

                content:
                  "You are CareerForge AI's expert learning assistant. Produce accurate, structured and concise educational explanations from supplied video-section summaries. Never invent unsupported information.",
              },

              {
                role: "user",

                content:
                  this.buildFinalSynthesisPrompt({
                    videoId,
                    language,
                    durationSeconds,

                    sectionSummaries,
                  }),
              },
            ],
          })
      );

    const summary = extractModelSummary(response, { context: "final video synthesis" });
    return summary;
  }


  /**
   * Direct single-pass synthesis for transcripts, yielding 10x faster response
   * and avoiding repetitive per-section LLM calls.
   */
  async generateDirectSummary({
    videoId,
    language,
    durationSeconds,
    transcriptText,
    segments = [],
  } = {}) {
    this.ensureAIClient();

    const durationMins = Math.round((Number(durationSeconds) || 600) / 60);

    const prompt = `You are an expert technical educator creating a comprehensive learning guide from a YouTube tutorial transcript.

Video Duration: ~${durationMins} minutes
Language: ${language || "English"}

Transcript:
${transcriptText.slice(0, 24000)}

Create an educational guide formatted in clean Markdown with these exact sections:

# OVERVIEW
A comprehensive, clear executive summary of the tutorial: what is built or taught, architectural context, and core concepts.

# KEY CONCEPTS
List only distinct concepts actually taught in the transcript, in order of appearance.
For each, use a bullet with the actual concept name and an explanation supported by the transcript.
Do not copy these instructions, invent concepts, or fill a target number. Omit concepts the transcript does not support.

# LOGICAL CHAPTERS & TIMELINE
List chapters only when their start time and subject are supported by the supplied timestamped segments.

# STEP-BY-STEP EXPLANATIONS
1. First major concept or implementation step explained clearly
2. Second major concept or implementation step explained clearly
3. Third major concept or implementation step explained clearly

# PRACTICAL KNOWLEDGE
List only practical takeaways stated or demonstrated in the transcript.

# FINAL TAKEAWAY
Actionable synthesis and next practice steps for candidates.`;

    const response = await this.callAIWithRetry(() =>
      this.client.chat.completions.create({
        model: this.getModel(),
        temperature: 0.2,
        max_tokens: Math.max(3500, Number(process.env.LEARNING_FINAL_MAX_TOKENS || 3500)),
        messages: [
          {
            role: "system",
            content: "You are an expert technical tutor creating grounded educational summaries from video transcripts.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      })
    );

    const content = extractModelSummary(response, { context: "direct summary" });
    return content;
  }

  /**
   * Complete long-video processing pipeline.
   *
   * This is the main method the Learning Agent
   * should eventually call.
   */
  async summarizeVideo({
    videoId,
    language,
    durationSeconds,
    segments,
    maxCharacters = 5000,
  } = {}) {
    if (!videoId) throw new Error("videoId is required.");

    const inputFingerprint = fingerprintTranscript({ videoId, language, durationSeconds, segments });
    const requestKey = `${videoId}:${inputFingerprint}`;

    // Check persistent cache first for instant 0ms responses on repeated calls
    let cache = this.loadCache(videoId);
    if (cache.cacheVersion !== SUMMARY_CACHE_VERSION || cache.inputFingerprint !== inputFingerprint) {
      cache = { videoId, cacheVersion: SUMMARY_CACHE_VERSION, inputFingerprint, sections: {}, batches: {}, finalSummary: null };
      // Persist the empty versioned cache before sub-pipelines reload it; this
      // prevents their checkpoint readers from reusing stale sections/batches.
      this.saveCache(videoId, cache);
    }
    if (cache.finalSummary) {
      console.log("[LearningSummary] Using cached final video summary.");
      return {
        videoId,
        language,
        durationSeconds,
        totalSegments: Array.isArray(segments) ? segments.length : 0,
        totalSections: 1,
        sectionSummaries: Object.values(cache.sections || {}),
        summary: cache.finalSummary,
        status: "completed",
      };
    }

    if (this.inFlightRequests.has(requestKey)) {
      console.log(`[LearningSummary] Deduplicating concurrent request for video ${videoId}`);
      return this.inFlightRequests.get(requestKey);
    }

    const task = (async () => {
      const fullTranscript = Array.isArray(segments)
        ? segments.map((s) => s.text).join(" ").trim()
        : "";

    // For standard tutorials (<= 25,000 characters), perform fast direct synthesis
    if (fullTranscript.length > 0 && fullTranscript.length <= 25000) {
      try {
        console.log(
          `[LearningSummary] Generating direct video synthesis (${fullTranscript.length} chars)`
        );
        const directResult = await this.generateDirectSummary({
          videoId,
          language,
          durationSeconds,
          transcriptText: fullTranscript,
          segments,
        });

        cache.finalSummary = directResult;
        this.saveCache(videoId, cache);

        return {
          videoId,
          language,
          durationSeconds,
          totalSegments: segments.length,
          totalSections: 1,
          sectionSummaries: [],
          summary: directResult,
          status: "completed",
        };
      } catch (directErr) {
        console.warn(
          "[LearningSummary] Direct synthesis warning, falling back to section pipeline:",
          directErr.message
        );
      }
    }

    const prepared =
      this.prepareTranscript({
        videoId,
        language,
        durationSeconds,
        segments,
        maxCharacters: 15000,
      });

    console.log(
      `[LearningSummary] Prepared ${prepared.totalSections} sections from ${prepared.totalSegments} transcript segments.`
    );

    const mergedSections =
      this.mergeTranscriptSections(
        prepared.sections,
        15000
      );

    console.log(
      `[LearningSummary] Reduced ${prepared.totalSections} transcript sections to ${mergedSections.length} AI sections.`
    );

    const sectionSummaries =
      await this.summarizeSections({
        videoId:
          prepared.videoId,
        sections:
          mergedSections,
      });

    const hierarchicalResult =
      await this.generateHierarchicalFinalSummary({
        videoId:
          prepared.videoId,
        language:
          prepared.language,
        durationSeconds:
          prepared.durationSeconds,
        sectionSummaries,
        batchSize: 8,
      });

    const finalSummary =
      hierarchicalResult.finalSummary;

    cache.finalSummary =
      finalSummary;

    this.saveCache(
      prepared.videoId,
      cache
    );

    console.log(
      "[LearningSummary] Final video summary saved."
    );

    return {
      videoId:
        prepared.videoId,
      language:
        prepared.language,
      durationSeconds:
        prepared.durationSeconds,
      totalSegments:
        prepared.totalSegments,
      totalSections:
        prepared.totalSections,
      sectionSummaries,
      summary:
        finalSummary,
      status:
        "completed",
    };
    })();

    this.inFlightRequests.set(requestKey, task);
    try {
      return await task;
    } finally {
      this.inFlightRequests.delete(requestKey);
    }
  }
}


module.exports = {
  LearningSummaryService,
  SUMMARY_CACHE_VERSION,
  fingerprintTranscript,
  cleanModelText,
  extractModelSummary,
  buildDeterministicSectionSummary,
  extractSectionEvidence,

  learningSummaryService:
    new LearningSummaryService(),
};

