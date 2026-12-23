"use strict";

/**
 * CareerForge AI - Dynamic Question Bank Generator Service
 * Generates role-specific, category-bounded interview questions with answers,
 * explanations, and practical examples using CareerForge's existing AI engine.
 * Enforces strict relevance validation, topic control, question-type filtering,
 * and semantic duplicate prevention.
 */

const AI = require("../../ai");
const logger = require("../../ai/utils/logger");
const crypto = require("node:crypto");
const LearningSession = require("../../models/LearningSession");
const { toAIProviderError, getProviderDiagnostics, redactDiagnostic } = require("../../ai/utils/providerError");

const PROVIDER_MAX_RETRIES = 2;
const PROVIDER_BASE_DELAY_MS = 400;
const MAX_INLINE_RETRY_AFTER_MS = 15_000;
const BANK_WAIT_LIMIT_MS = 40_000;
const BANK_POLL_MS = 100;

const VALID_LEVELS = ["Fresher", "Intermediate", "Experienced"];
const VALID_DIFFICULTIES = ["easy", "medium", "hard", "mixed"];
const VALID_QUESTION_TYPES = ["all", "descriptive", "mcq"];

const STOP_WORDS = new Set([
  "a", "an", "the", "in", "on", "at", "for", "to", "of", "and", "or", "is",
  "are", "was", "were", "do", "does", "did", "can", "could", "would", "should",
  "what", "which", "who", "whom", "how", "why", "when", "where", "tell", "me",
  "about", "describe", "explain", "give", "you", "your", "yourself", "please",
  "discuss", "walk", "through", "with", "from", "that", "this", "these", "those"
]);

const SEMANTIC_CLUSTERS = [
  {
    name: "self_intro",
    keywords: [
      "tell me about yourself",
      "introduce yourself",
      "walk me through your background",
      "walk me through your resume",
      "overview of your journey",
      "introduce your background",
      "describe your background"
    ]
  },
  {
    name: "conflict_resolution",
    keywords: [
      "conflict with",
      "disagreement with",
      "difficult teammate",
      "difficult coworker",
      "disagreed with",
      "conflict resolution",
      "resolve disagreement",
      "resolve conflict",
      "handling conflict"
    ]
  },
  {
    name: "career_goals",
    keywords: [
      "5 years",
      "3 years",
      "five years",
      "three years",
      "career goals",
      "future aspirations",
      "where do you see yourself",
      "long term goals",
      "career vision"
    ]
  },
  {
    name: "strengths_weaknesses",
    keywords: [
      "greatest strength",
      "biggest weakness",
      "areas for improvement",
      "strengths and weaknesses",
      "greatest weakness",
      "key strengths"
    ]
  },
  {
    name: "mistake_failure",
    keywords: [
      "time you failed",
      "critical mistake",
      "made a mistake",
      "handle failure",
      "project that failed",
      "biggest failure",
      "error in a project"
    ]
  },
  {
    name: "tight_deadlines_pressure",
    keywords: [
      "tight deadline",
      "work under pressure",
      "handling pressure",
      "prioritize multiple deadlines",
      "stressful situation",
      "competing priorities"
    ]
  }
];

function cleanText(value) {
  return String(value || "").replace(/\u0000/g, "").trim();
}

/**
 * Infer category from role if not explicitly provided
 */
function inferCategory(role = "") {
  const rLower = role.toLowerCase();
  if (
    rLower.includes("hr") ||
    rLower.includes("aptitude") ||
    rLower.includes("verbal") ||
    rLower.includes("logical reasoning") ||
    rLower.includes("placement") ||
    rLower === "technical interview"
  ) {
    return "Placement Preparation";
  }
  if (
    rLower.includes("data structure") ||
    rLower.includes("algorithm") ||
    rLower.includes("dbms") ||
    rLower.includes("sql") ||
    rLower.includes("operating system") ||
    rLower.includes("computer network") ||
    rLower.includes("object-oriented") ||
    rLower.includes("programming fundamental") ||
    rLower.includes("software engineering")
  ) {
    return "Core Computer Science";
  }
  return "Technical Roles";
}

/**
 * Validate and sanitize generation request options
 */
function sanitizeOptions(options = {}) {
  const role = cleanText(options.role);
  if (!role) {
    const err = new Error("role is required.");
    err.code = "INVALID_ROLE";
    err.status = 400;
    throw err;
  }

  const category = cleanText(options.category) || inferCategory(role);

  const rawLevel = cleanText(options.experienceLevel);
  const experienceLevel = VALID_LEVELS.find(
    (l) => l.toLowerCase() === rawLevel.toLowerCase()
  ) || "Intermediate";

  const rawDiff = cleanText(options.difficulty).toLowerCase();
  const difficulty = VALID_DIFFICULTIES.includes(rawDiff) ? rawDiff : "mixed";

  let count = parseInt(options.count, 10);
  if (isNaN(count) || count < 1) count = 5;
  if (count > 20) count = 20;

  const rawType = cleanText(options.questionType).toLowerCase();
  const questionType = VALID_QUESTION_TYPES.includes(rawType) ? rawType : "all";

  const topics = Array.isArray(options.topics)
    ? options.topics.map(cleanText).filter(Boolean)
    : cleanText(options.topics)
    ? [cleanText(options.topics)]
    : [];

  const previousQuestions = Array.isArray(options.previousQuestions)
    ? options.previousQuestions.map(cleanText).filter(Boolean)
    : [];

  return {
    role,
    category,
    experienceLevel,
    difficulty,
    count,
    questionType,
    topics,
    previousQuestions,
  };
}

/**
 * Tokenize text for semantic similarity
 */
function normalizeTokens(text) {
  if (!text || typeof text !== "string") return [];
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

/**
 * Detect predefined semantic equivalence cluster
 */
function getSemanticCluster(text) {
  if (!text || typeof text !== "string") return null;
  const lower = text.toLowerCase();
  for (const cluster of SEMANTIC_CLUSTERS) {
    if (cluster.keywords.some((kw) => lower.includes(kw))) {
      return cluster.name;
    }
  }
  return null;
}

/**
 * Compute semantic similarity between two questions (0.0 to 1.0)
 */
function computeSimilarity(q1, q2) {
  if (!q1 || !q2) return 0;
  const c1 = getSemanticCluster(q1);
  const c2 = getSemanticCluster(q2);
  if (c1 && c2 && c1 === c2) {
    return 1.0;
  }

  const tokens1 = new Set(normalizeTokens(q1));
  const tokens2 = new Set(normalizeTokens(q2));
  if (tokens1.size === 0 || tokens2.size === 0) return 0;

  let intersection = 0;
  for (const t of tokens1) {
    if (tokens2.has(t)) intersection += 1;
  }
  const union = tokens1.size + tokens2.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Check if candidate question is duplicate against existing list
 */
function isDuplicateQuestion(candidateText, existingQuestionsList) {
  if (!candidateText || !Array.isArray(existingQuestionsList)) return false;
  const cleanCandidate = candidateText.trim().toLowerCase();

  for (const existing of existingQuestionsList) {
    const existingText = cleanText(typeof existing === "string" ? existing : existing?.question);
    if (!existingText) continue;

    if (existingText.toLowerCase() === cleanCandidate) {
      return true;
    }
    if (computeSimilarity(candidateText, existingText) >= 0.50) {
      return true;
    }
  }
  return false;
}

/**
 * Category-aware prompt builder ensuring strict topic control and negative constraints
 */
function buildPrompt({ role, category, experienceLevel, difficulty, count, questionType, topics, previousQuestions }) {
  const rLower = role.toLowerCase();
  const catLower = (category || "").toLowerCase();

  const isHr = rLower.includes("hr") || (catLower.includes("placement") && rLower.includes("hr"));
  const isAptitude = rLower.includes("aptitude");
  const isVerbal = rLower.includes("verbal");
  const isDsa = rLower.includes("data structure") || rLower.includes("algorithm");
  const isSql = rLower.includes("sql") || rLower.includes("dbms");
  const isReact = rLower.includes("react");

  let persona = `Act as a Senior ${role} Interviewer.`;
  let constraints = "";

  if (isHr) {
    persona = `Act as a Senior HR Director and Behavioral Interviewer.`;
    constraints = `STRICT REQUIREMENT: All questions MUST be non-technical, behavioral, situational, personal background, conflict resolution, teamwork, or workplace HR questions. ABSOLUTELY NO technical, coding, programming, DSA, SQL, React, Node.js, system design, or computer science theory. Do NOT include code examples.`;
  } else if (isAptitude) {
    persona = `Act as a Placement Aptitude Assessor.`;
    constraints = `STRICT REQUIREMENT: All questions MUST be quantitative math and aptitude problems (time/work/speed, percentages, profit/loss, ratios, numbers). Do NOT include programming, coding, or computer science theory.`;
  } else if (isVerbal) {
    persona = `Act as a Verbal Ability & English Assessor.`;
    constraints = `STRICT REQUIREMENT: All questions MUST test English grammar, reading comprehension, vocabulary, or verbal logic.`;
  } else if (isReact) {
    persona = `Act as a Senior React Engineering Lead.`;
    constraints = `STRICT REQUIREMENT: All questions MUST specifically test React (hooks, components, state management, JSX, performance). Do NOT include generic OS, Python, or non-React questions.`;
  } else if (isSql) {
    persona = `Act as a Database Architect.`;
    constraints = `STRICT REQUIREMENT: All questions MUST test database concepts, SQL queries, indexing, transactions, and normalization.`;
  } else if (isDsa) {
    persona = `Act as an Algorithms & Data Structures Technical Interviewer.`;
    constraints = `STRICT REQUIREMENT: All questions MUST test data structures, algorithms, or computational complexity. Do NOT include HR behavioral questions.`;
  }

  const topicSection = topics && topics.length > 0
    ? `MANDATORY FOCUS TOPICS: You MUST generate questions directly addressing these exact focus topics: ${topics.join(", ")}. Distribute questions evenly across these topics.`
    : `Focus on core interview competencies for "${role}".`;

  let typeInstruction = "Provide a balanced mix of multiple-choice (type: 'mcq') and descriptive (type: 'descriptive') questions.";
  if (questionType === "mcq") {
    typeInstruction = "Generate ONLY multiple-choice questions (type: 'mcq') with 4 options and one correctAnswer index (0-3).";
  } else if (questionType === "descriptive") {
    typeInstruction = "Generate ONLY descriptive scenario questions (type: 'descriptive') with thorough model answers (STAR format for behavioral questions).";
  }

  const exclusionSection = previousQuestions && previousQuestions.length > 0
    ? `DO NOT REPEAT: The following questions were already asked. Generate completely different, non-overlapping questions: ${previousQuestions.slice(0, 6).join(" | ")}.`
    : "";

  let schemaExample = `{"role":"${role}","questions":[{"id":"q1","question":"...","type":"descriptive","modelAnswer":"...","explanation":"...","keyPoints":["..."],"difficulty":"${difficulty}","topic":"...","interviewTip":"..."}]}`;
  if (questionType === "mcq") {
    schemaExample = `{"role":"${role}","questions":[{"id":"q1","question":"...","type":"mcq","options":["Option A","Option B","Option C","Option D"],"correctAnswer":0,"explanation":"...","keyPoints":["..."],"difficulty":"${difficulty}","topic":"...","interviewTip":"..."}]}`;
  } else if (questionType === "all") {
    schemaExample = `{"role":"${role}","questions":[{"id":"q1","question":"...","type":"mcq","options":["Option A","Option B","Option C","Option D"],"correctAnswer":0,"explanation":"...","keyPoints":["..."],"difficulty":"${difficulty}","topic":"...","interviewTip":"..."},{"id":"q2","question":"...","type":"descriptive","modelAnswer":"...","explanation":"...","keyPoints":["..."],"difficulty":"${difficulty}","topic":"...","interviewTip":"..."}]}`;
  }

  return `${persona} Generate ${count} interview questions for "${role}" (${experienceLevel}, ${difficulty}).
${topicSection}
${typeInstruction}
${constraints}
${exclusionSection}
Keep model answers, explanations, and interview tips concise, precise, and high-impact (2-3 sentences each) so that all questions fit completely.
Output ONLY valid raw JSON:
${schemaExample}`;
}

/**
 * Clean raw model output to extract JSON
 */
function cleanJsonOutput(raw) {
  if (!raw || typeof raw !== "string") return "";

  let cleaned = raw.trim();

  // 1. Strip thinking tags and monologue intros
  cleaned = cleaned
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/\[thinking\][\s\S]*?\[\/thinking\]/gi, "")
    .replace(/\[thought\][\s\S]*?\[\/thought\]/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .replace(/^(?:User|Response|Prompt|Content)?\s*Safety:\s*\w+\s*/i, "")
    .trim();

  // 2. Extract from markdown code fences if present (```json ... ``` or ``` ... ```)
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    const candidate = fenceMatch[1].trim();
    if (candidate.startsWith("{") || candidate.startsWith("[")) {
      cleaned = candidate;
    }
  }

  // 3. Find outer boundaries of JSON object or array
  const firstBrace = cleaned.indexOf("{");
  const firstBracket = cleaned.indexOf("[");

  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    const lastBracket = cleaned.lastIndexOf("]");
    if (lastBracket > firstBracket) {
      cleaned = cleaned.substring(firstBracket, lastBracket + 1);
    } else {
      cleaned = cleaned.substring(firstBracket);
    }
  } else if (firstBrace !== -1) {
    const lastBrace = cleaned.lastIndexOf("}");
    if (lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    } else {
      cleaned = cleaned.substring(firstBrace);
    }
  }

  return cleaned.trim();
}

/**
 * Validate question relevance against role, category, and topics
 */
function validateQuestionRelevance(q, { role, category, topics }) {
  if (!q || !q.question) return { valid: false, reason: "Missing question" };

  const text = `${q.question || ""} ${q.modelAnswer || ""} ${q.explanation || ""} ${(q.options || []).join(" ")}`.toLowerCase();
  const qTitle = (q.question || "").toLowerCase();
  const rLower = (role || "").toLowerCase();
  const catLower = (category || "").toLowerCase();

  // 1. HR Interview Category Rules
  if (rLower.includes("hr") || (catLower.includes("placement") && rLower.includes("hr"))) {
    const forbidden = /\b(binary tree|linked list|dsa|hashing|dynamic programming|sql|react|node\.js|cors|api endpoint|database query|rest api|docker|kubernetes|aws|system design|time complexity|big-o|css|html|jvm|garbage collection|pointer|mutex|semaphore|nosql|mongodb|redis|microservice|hash map|graph algorithm|sorting algorithm|sql query)\b/i;
    if (forbidden.test(text)) {
      return { valid: false, reason: "Forbidden technical concept in HR interview question" };
    }
    const hrSignals = /\b(yourself|background|conflict|team|leadership|goal|strength|weakness|failure|mistake|challenge|situation|star|behavior|communication|deadline|pressure|coworker|manager|decision|culture|workplace|motivation|career|experience|colleague|project)\b/i;
    if (!hrSignals.test(qTitle) && !hrSignals.test(text)) {
      return { valid: false, reason: "Lacks HR behavioral orientation" };
    }
  }

  // 2. Aptitude (Quantitative Ability)
  if (rLower.includes("aptitude") || (catLower.includes("placement") && rLower.includes("aptitude"))) {
    const forbidden = /\b(react|html|css|javascript|python|java\b|c\+\+|node\.js|binary tree|linked list|sql|database|api|system design|operating system|network layer)\b/i;
    if (forbidden.test(text)) {
      return { valid: false, reason: "Forbidden programming concept in quantitative aptitude" };
    }
  }

  // 3. React Developer
  if (rLower.includes("react")) {
    const reactSignals = /\b(react|hook|component|state|props|jsx|virtual dom|useeffect|usestate|usememo|usecallback|useref|context|redux|zustand|router|render|reconciliation|fiber)\b/i;
    if (!reactSignals.test(text)) {
      return { valid: false, reason: "Question does not address React concepts" };
    }
  }

  // 4. DBMS & SQL
  if (rLower.includes("sql") || rLower.includes("dbms") || rLower.includes("database")) {
    const sqlSignals = /\b(sql|database|table|query|join|index|transaction|acid|normalization|schema|view|trigger|foreign key|primary key|select|group by|order by|having|cursor)\b/i;
    if (!sqlSignals.test(text)) {
      return { valid: false, reason: "Question does not address SQL/database concepts" };
    }
  }

  // 5. Data Structures & Algorithms
  if (rLower.includes("dsa") || rLower.includes("data structure") || rLower.includes("algorithm")) {
    const dsaSignals = /\b(array|list|tree|graph|queue|stack|heap|hash|sort|search|algorithm|complexity|recursion|dynamic programming|traversal|binary|matrix|big-o|time complexity|space complexity|greedy)\b/i;
    if (!dsaSignals.test(text)) {
      return { valid: false, reason: "Question does not address DSA concepts" };
    }
    const hrBannedInDsa = /\b(tell me about yourself|conflict with coworker|where do you see yourself in 5 years|salary expectations)\b/i;
    if (hrBannedInDsa.test(text)) {
      return { valid: false, reason: "HR question found in DSA track" };
    }
  }

  // 6. Completeness checks
  if (q.question.trim().length < 10) {
    return { valid: false, reason: "Question text is too short or empty" };
  }

  if (q.type === "mcq") {
    if (!Array.isArray(q.options) || q.options.length < 2) {
      return { valid: false, reason: "MCQ lacks sufficient options" };
    }
    if (typeof q.correctAnswer !== "number" || q.correctAnswer < 0 || q.correctAnswer >= q.options.length) {
      return { valid: false, reason: "MCQ has invalid correctAnswer index" };
    }
  } else {
    if (!q.modelAnswer && !q.explanation) {
      return { valid: false, reason: "Descriptive question lacks model answer and explanation" };
    }
  }

  return { valid: true };
}

/**
 * Format and sanitize a single raw question object
 */
function formatSingleQuestion(q, role, requestedType, index) {
  if (!q || typeof q !== "object") return null;

  const questionText = cleanText(q.question);
  if (!questionText) return null;

  let type = String(q.type || "").toLowerCase() === "mcq" ? "mcq" : "descriptive";
  if (requestedType === "mcq") type = "mcq";
  if (requestedType === "descriptive") type = "descriptive";

  const difficulty = ["Easy", "Medium", "Hard"].find(
    (d) => d.toLowerCase() === String(q.difficulty || "").toLowerCase()
  ) || "Medium";

  let options = [];
  let correctAnswer;

  if (type === "mcq") {
    if (!Array.isArray(q.options)) return null;
    options = q.options.map(cleanText);
    if (options.length !== 4 || options.some((option) => !option) || new Set(options.map((option) => option.toLowerCase())).size !== 4) return null;

    let parsedCorrect = q.correctAnswer;
    if (typeof parsedCorrect === "string") {
      const trimmed = parsedCorrect.trim();
      if (/^[0-3]$/.test(trimmed)) {
        parsedCorrect = parseInt(trimmed, 10);
      } else if (/^[A-D]$/i.test(trimmed)) {
        parsedCorrect = trimmed.toUpperCase().charCodeAt(0) - 65;
      } else {
        const foundIdx = options.findIndex((opt) => opt.toLowerCase() === trimmed.toLowerCase());
        if (foundIdx !== -1) parsedCorrect = foundIdx;
      }
    }
    if (!Number.isInteger(parsedCorrect) || parsedCorrect < 0 || parsedCorrect >= options.length) return null;
    correctAnswer = parsedCorrect;
  }

  const explanation = cleanText(q.explanation) || cleanText(q.detailedExplanation) || cleanText(q.modelAnswer);
  const modelAnswer = cleanText(q.modelAnswer) || cleanText(q.explanation) || cleanText(q.detailedExplanation);
  if (!explanation || (type === "descriptive" && !modelAnswer)) return null;

  const keyPoints = Array.isArray(q.keyPoints)
    ? q.keyPoints.map(cleanText).filter(Boolean)
    : [];

  let codeExample = null;
  if (q.codeExample && typeof q.codeExample === "object" && q.codeExample.code) {
    codeExample = {
      language: cleanText(q.codeExample.language) || "text",
      code: cleanText(q.codeExample.code),
    };
  }

  return {
    id: cleanText(q.id) || `gen-${index}`,
    question: questionText,
    type,
    options,
    correctAnswer: type === "mcq" ? correctAnswer : undefined,
    explanation,
    modelAnswer,
    detailedExplanation: cleanText(q.detailedExplanation) || cleanText(q.explanation) || "",
    codeExample,
    keyPoints,
    difficulty,
    topic: cleanText(q.topic) || role,
    interviewTip: cleanText(q.interviewTip) || "Structure your answer clearly and communicate trade-offs.",
    isAiGenerated: true,
    roleId: role.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    roleTitle: role,
  };
}

/**
 * Scan inside truncated JSON string using balanced braces to extract complete question objects
 */
function extractQuestionObjectsFromTruncated(text) {
  if (!text || typeof text !== "string") return [];
  const objects = [];

  const qMatch = text.match(/"(?:questions|interviewQuestions|data|items)"\s*:\s*\[/i);
  let scanText = text;
  if (qMatch) {
    scanText = text.substring(qMatch.index + qMatch[0].length);
  }

  let depth = 0;
  let inString = false;
  let escape = false;
  let startIdx = -1;

  for (let i = 0; i < scanText.length; i++) {
    const char = scanText[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (char === "\\") {
      escape = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (char === "{") {
      if (depth === 0) startIdx = i;
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0 && startIdx !== -1) {
        const candidate = scanText.substring(startIdx, i + 1);
        try {
          const parsed = JSON.parse(candidate);
          if (parsed && (parsed.question || parsed.id)) {
            objects.push(parsed);
          }
        } catch (_) {}
        startIdx = -1;
      }
    }
  }

  return objects;
}

function extractQuestionsFromParsed(parsed) {
  if (!parsed) return null;
  if (Array.isArray(parsed?.questions)) return parsed.questions;
  if (Array.isArray(parsed?.interviewQuestions)) return parsed.interviewQuestions;
  if (Array.isArray(parsed?.data)) return parsed.data;
  if (Array.isArray(parsed?.items)) return parsed.items;
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed === "object" && (parsed.question || parsed.id)) return [parsed];
  return null;
}

/**
 * Safely parse JSON from model output, handling objects, arrays, and truncation recovery
 */
function parseJsonSafely(cleanedJson, rawResponse, diagnosticsContext = {}) {
  // 1. Direct JSON parse of cleanedJson
  try {
    const parsed = JSON.parse(cleanedJson);
    const list = extractQuestionsFromParsed(parsed);
    if (list && list.length > 0) return list;
  } catch (_) {}

  // 2. Direct JSON parse of raw response
  if (rawResponse && rawResponse !== cleanedJson) {
    try {
      const parsed = JSON.parse(rawResponse.trim());
      const list = extractQuestionsFromParsed(parsed);
      if (list && list.length > 0) return list;
    } catch (_) {}
  }

  // 3. Truncation repair: find last complete object closing brace '}' and close JSON array/object
  const target = cleanedJson || rawResponse || "";
  const lastCompleteBrace = target.lastIndexOf("}");
  if (lastCompleteBrace !== -1) {
    const partial = target.slice(0, lastCompleteBrace + 1);
    try {
      const repaired = JSON.parse(partial + "]}");
      const list = extractQuestionsFromParsed(repaired);
      if (list && list.length > 0) return list;
    } catch (_) {}
    try {
      const repaired = JSON.parse(partial + "]");
      const list = extractQuestionsFromParsed(repaired);
      if (list && list.length > 0) return list;
    } catch (_) {}

    const qArrStart = partial.indexOf('"questions"');
    if (qArrStart !== -1) {
      const subBracket = partial.indexOf("[", qArrStart);
      if (subBracket !== -1) {
        try {
          const repaired = JSON.parse(partial.slice(subBracket) + "]");
          if (Array.isArray(repaired) && repaired.length > 0) return repaired;
        } catch (_) {}
      }
    }
  }

  // 4. Balanced scanner extraction of individual valid question objects
  const extracted = extractQuestionObjectsFromTruncated(target);
  if (extracted.length > 0) return extracted;

  // Classify failure category safely
  let failureCategory = "MALFORMED_JSON";
  if (!target || !target.trim()) {
    failureCategory = "EMPTY_OUTPUT";
  } else if (!target.includes("{") && !target.includes("[")) {
    failureCategory = "NON_JSON_TEXT";
  } else if (diagnosticsContext.finishReason === "length" || (!target.includes("}") && target.includes("{"))) {
    failureCategory = "TRUNCATED_JSON";
  }

  const err = new Error("The AI response could not be parsed into valid question data. Please retry.");
  err.code = "AI_MALFORMED_RESPONSE";
  err.status = 502;
  err.failureCategory = failureCategory;
  err.outputLength = (rawResponse || "").length;
  throw err;
}

function parseRawQuestionsArray(parsed) {
  if (!parsed) return [];
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed.questions)) return parsed.questions;
  return [];
}

function questionBankIdentity(params) {
  const canonical = {
    role: params.role.toLocaleLowerCase("en-US"),
    category: params.category.toLocaleLowerCase("en-US"),
    topics: [...params.topics].map((item) => item.toLocaleLowerCase("en-US")).sort(),
    difficulty: params.difficulty,
    experienceLevel: params.experienceLevel,
    count: params.count,
    questionType: params.questionType,
    previousQuestions: [...params.previousQuestions].map((item) => item.toLocaleLowerCase("en-US")).sort(),
    lessonSessionId: params.lessonSessionId || null,
  };
  return crypto.createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function isValidQuestionBank(bank, expectedCount) {
  if (!bank || !Array.isArray(bank.questions) || bank.questions.length !== expectedCount) return false;
  return bank.questions.every((question) => {
    if (!question?.question || !question?.explanation || !question.id) return false;
    if (question.type === "mcq") return Array.isArray(question.options) && question.options.length === 4 && Number.isInteger(question.correctAnswer) && question.correctAnswer >= 0 && question.correctAnswer < 4;
    return question.type === "descriptive" && Boolean(question.modelAnswer);
  });
}

function providerFailure(error) {
  if (error?.code === "AI_MALFORMED_RESPONSE") return error;
  return toAIProviderError(error);
}

function safeQuestionBankDiagnostics(error) {
  if (error?.code === "AI_MALFORMED_RESPONSE") {
    return {
      code: error.code,
      status: error.status || 502,
      failureCategory: error.failureCategory || "MALFORMED_JSON",
      outputLength: error.outputLength || 0,
      safeDetails: redactDiagnostic(error.message),
    };
  }
  return getProviderDiagnostics(error);
}

function calculateBoundedOutputTokens(count, questionType = "all") {
  const perQuestion = questionType === "mcq" ? 280 : 350;
  const baseOverhead = 150;
  const computed = baseOverhead + count * perQuestion;
  return Math.min(2400, Math.max(600, computed));
}

function buildRepairPrompt(sanitized, neededCount) {
  return `The previous AI response could not be parsed as valid JSON or was incomplete.
Please generate ${neededCount} interview questions for "${sanitized.role}" (${sanitized.experienceLevel}, ${sanitized.difficulty}).
Return ONLY a valid raw JSON object starting directly with { and ending with }:
{"role":"${sanitized.role}","questions":[{"id":"q1","question":"...","type":"${sanitized.questionType === "mcq" ? "mcq" : "descriptive"}","options":["A","B","C","D"],"correctAnswer":0,"explanation":"...","modelAnswer":"...","keyPoints":["..."],"difficulty":"${sanitized.difficulty}","topic":"${sanitized.role}","interviewTip":"..."}]}
Rules:
1. Output strictly raw JSON (no \`\`\`json or \`\`\` code fences).
2. Start directly with { and end with }.
3. Keep answers concise (2-3 sentences) so that generation completes fully without truncation.`;
}

class QuestionBankGeneratorService {
  constructor({ ai = AI, sessionModel = LearningSession, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), random = Math.random, maxProviderRetries = PROVIDER_MAX_RETRIES } = {}) {
    this.ai = ai;
    this.sessionModel = sessionModel;
    this.sleep = sleep;
    this.random = random;
    this.maxProviderRetries = maxProviderRetries;
    this.indexReady = null;
    this.inFlightRequests = new Map();
  }

  async generateQuestions(params = {}) {
    const sanitized = sanitizeOptions(params);
    const key = questionBankIdentity({
      ...sanitized,
      lessonSessionId: params.lessonSessionId || null,
      userId: params.userId ? String(params.userId) : "anon",
    });

    if (this.inFlightRequests.has(key)) {
      return this.inFlightRequests.get(key);
    }

    const task = (async () => {
      if (params.userId && this.sessionModel) return this.generateForUser(params.userId, sanitized, params.lessonSessionId || null);
      return this.generateSanitized(sanitized);
    })();

    this.inFlightRequests.set(key, task);
    try {
      return await task;
    } finally {
      this.inFlightRequests.delete(key);
    }
  }

  ensureIndexes() {
    if (!this.indexReady) this.indexReady = typeof this.sessionModel?.createIndexes === "function" ? this.sessionModel.createIndexes() : Promise.resolve();
    return this.indexReady;
  }

  async invokeProvider(messages, options) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.ai.generate(messages, options);
      } catch (cause) {
        const error = providerFailure(cause);
        if (!error.retryable || attempt >= this.maxProviderRetries) throw error;
        // For longer provider cooldowns, return the Retry-After to the browser instead of keeping its request open.
        if (Number(error.retryAfterMs) > MAX_INLINE_RETRY_AFTER_MS) throw error;
        const backoff = Math.min(5_000, PROVIDER_BASE_DELAY_MS * (2 ** attempt)) + Math.floor(this.random() * 250);
        await this.sleep(Math.max(backoff, Number(error.retryAfterMs) || 0));
      }
    }
  }

  async findBank(userId, identity) {
    const record = await this.sessionModel.findOne({ userId, questionBankIdentity: identity });
    return record?.toObject ? record.toObject() : record;
  }

  async reserveBank(userId, sanitized, identity, lessonSessionId) {
    const waitStarted = Date.now();
    while (Date.now() - waitStarted < BANK_WAIT_LIMIT_MS) {
      let record = await this.findBank(userId, identity);
      if (!record) {
        const token = crypto.randomUUID();
        const sessionId = `question-bank-${crypto.randomUUID()}`;
        try {
          const created = await this.sessionModel.findOneAndUpdate(
            { userId, questionBankIdentity: identity },
            { $setOnInsert: { userId, sessionId, skill: sanitized.role.toLowerCase(), title: `Question Bank: ${sanitized.role}`, level: "intermediate", questionBankIdentity: identity, linkedLearningSessionId: lessonSessionId, questionBankStatus: "generating", questionBankGenerationToken: token, questionBankGenerationStartedAt: new Date(), questionBankState: null } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          );
          record = created?.toObject ? created.toObject() : created;
          if (record?.questionBankGenerationToken === token) return { record, token };
        } catch (error) {
          if (error?.code !== 11000) throw error;
          record = await this.findBank(userId, identity);
        }
      }
      if (isValidQuestionBank(record?.questionBankState, sanitized.count)) return { record, token: null };
      const age = record?.questionBankGenerationStartedAt ? Date.now() - new Date(record.questionBankGenerationStartedAt).getTime() : Infinity;
      if (record && (record.questionBankStatus !== "generating" || age >= 90_000)) {
        const token = crypto.randomUUID();
        const filter = record.questionBankStatus === "generating"
          ? { _id: record._id, questionBankStatus: "generating", questionBankGenerationStartedAt: record.questionBankGenerationStartedAt }
          : { _id: record._id, questionBankStatus: record.questionBankStatus };
        const claimed = await this.sessionModel.findOneAndUpdate(filter, { $set: { questionBankStatus: "generating", questionBankGenerationToken: token, questionBankGenerationStartedAt: new Date() } }, { new: true });
        const plain = claimed?.toObject ? claimed.toObject() : claimed;
        if (plain?.questionBankGenerationToken === token) return { record: plain, token };
      }
      await new Promise((resolve) => setTimeout(resolve, BANK_POLL_MS));
    }
    const current = await this.findBank(userId, identity);
    if (isValidQuestionBank(current?.questionBankState, sanitized.count)) return { record: current, token: null };
    throw Object.assign(new Error("This question bank is already being generated. Please wait a moment and retry."), { code: "QUESTION_BANK_IN_PROGRESS", status: 409 });
  }

  async generateForUser(userId, sanitized, lessonSessionId = null) {
    await this.ensureIndexes();
    if (lessonSessionId) {
      const lessonSession = await this.sessionModel.findOne({ userId, sessionId: lessonSessionId });
      if (!lessonSession) throw Object.assign(new Error("The selected learning session was not found for this account."), { code: "LEARNING_SESSION_NOT_FOUND", status: 404 });
    }
    const identity = questionBankIdentity({ ...sanitized, lessonSessionId });
    const reservation = await this.reserveBank(userId, sanitized, identity, lessonSessionId);
    if (!reservation.token) {
      if (lessonSessionId && reservation.record?.questionBankState) {
        if (typeof this.sessionModel.findOneAndUpdate === "function") {
          await this.sessionModel.findOneAndUpdate(
            { userId, sessionId: lessonSessionId },
            { $set: { questionBankState: reservation.record.questionBankState } }
          ).catch(() => {});
        }
      }
      return { ...reservation.record.questionBankState, sessionId: reservation.record.sessionId, reused: true };
    }
    try {
      const bank = await this.generateSanitized(sanitized);
      if (!isValidQuestionBank(bank, sanitized.count)) {
        throw Object.assign(new Error("The AI returned an incomplete or invalid question bank. Please adjust the question count or try again."), { code: "AI_MALFORMED_RESPONSE", status: 502 });
      }
      const questions = bank.questions.map((question) => ({ ...question, id: `${reservation.record.sessionId}-${question.id}` }));
      const persistedBank = { ...bank, questions };
      const saved = await this.sessionModel.findOneAndUpdate(
        { userId, questionBankIdentity: identity, questionBankGenerationToken: reservation.token, questionBankStatus: "generating" },
        { $set: { questionBankState: persistedBank, questionBankStatus: "ready", questionBankGenerationToken: null, questionBankGenerationStartedAt: null } },
        { new: true }
      );
      const plain = saved?.toObject ? saved.toObject() : saved;
      if (!isValidQuestionBank(plain?.questionBankState, sanitized.count)) throw Object.assign(new Error("The generated question bank could not be saved. Please retry."), { code: "QUESTION_BANK_SAVE_FAILED", status: 503 });
      if (lessonSessionId && typeof this.sessionModel.findOneAndUpdate === "function") {
        await this.sessionModel.findOneAndUpdate(
          { userId, sessionId: lessonSessionId },
          { $set: { questionBankState: persistedBank } }
        ).catch(() => {});
      }
      return { ...plain.questionBankState, sessionId: plain.sessionId };
    } catch (error) {
      await this.sessionModel.deleteOne({ userId, questionBankIdentity: identity, questionBankGenerationToken: reservation.token, questionBankStatus: "generating", questionBankState: null }).catch(() => {});
      throw error;
    }
  }

  async listBanksForUser(userId) {
    if (!userId || typeof this.sessionModel?.find !== "function") return [];
    try {
      const query = {
        userId,
        questionBankStatus: "ready",
        questionBankState: { $ne: null },
      };
      let cursor = this.sessionModel.find(query);
      if (typeof cursor?.sort === "function") {
        cursor = cursor.sort({ updatedAt: -1, createdAt: -1 });
      }
      if (typeof cursor?.limit === "function") {
        cursor = cursor.limit(50);
      }
      const records = await cursor;
      if (!Array.isArray(records)) return [];
      return records.map((r) => {
        const plain = r?.toObject ? r.toObject() : r;
        return {
          sessionId: plain.sessionId,
          title: plain.title || `Question Bank: ${plain.questionBankState?.role || plain.skill || "Technical"}`,
          role: plain.questionBankState?.role || plain.skill || "Technical",
          category: plain.questionBankState?.category || "Technical Roles",
          topics: plain.questionBankState?.topics || [],
          difficulty: plain.questionBankState?.difficulty || "mixed",
          experienceLevel: plain.questionBankState?.experienceLevel || "Intermediate",
          totalQuestions: plain.questionBankState?.questions?.length || 0,
          createdAt: plain.createdAt,
          updatedAt: plain.updatedAt,
          questionBankState: plain.questionBankState,
        };
      });
    } catch (err) {
      logger.error?.("[QuestionBankGeneratorService] listBanksForUser failed", { error: err.message });
      return [];
    }
  }

  async getBankBySessionId(userId, sessionId) {
    if (!userId || !sessionId || typeof this.sessionModel?.findOne !== "function") return null;
    const record = await this.sessionModel.findOne({
      userId,
      sessionId,
      questionBankStatus: "ready",
    });
    const plain = record?.toObject ? record.toObject() : record;
    if (!plain || !plain.questionBankState) return null;
    return {
      ...plain.questionBankState,
      sessionId: plain.sessionId,
    };
  }

  async generateSanitized(sanitized) {
    const allValidQuestions = [];
    const seenQuestionTexts = [...sanitized.previousQuestions];

    logger.info("Generating dynamic questions via AI with strict relevance & deduplication", {
      role: sanitized.role,
      category: sanitized.category,
      level: sanitized.experienceLevel,
      difficulty: sanitized.difficulty,
      type: sanitized.questionType,
      count: sanitized.count,
      topicsCount: sanitized.topics.length,
      previousCount: sanitized.previousQuestions.length,
    });

    const runGenerationBatch = async (batchCount, excludeList) => {
      const prompt = buildPrompt({
        ...sanitized,
        count: batchCount,
        previousQuestions: excludeList,
      });

      const messages = [
        {
          role: "system",
          content:
            "You are an expert technical interviewer and question author. Output strictly valid, well-formed raw JSON matching the required schema. Do not include markdown code block formatting (no ```json or ``` fences), do not include preamble, thinking process, monologue, or conversational commentary. Start directly with { and end with }.",
        },
        { role: "user", content: prompt },
      ];

      const boundedMaxTokens = calculateBoundedOutputTokens(batchCount, sanitized.questionType);
      const rawResult = await this.invokeProvider(messages, {
        requestPath: "question_bank_generate",
        temperature: 0.35,
        maxTokens: boundedMaxTokens,
        maxPromptTokens: 2000,
        modelKwargs: { reasoning: { effort: "low" } },
        returnMetadata: true,
      });

      const rawText = typeof rawResult === "object" && rawResult?.text !== undefined ? rawResult.text : String(rawResult || "");
      const metadata = typeof rawResult === "object" && rawResult?.finishReason !== undefined ? rawResult : {};

      const cleanedJson = cleanJsonOutput(rawText);
      const parsed = parseJsonSafely(cleanedJson, rawText, {
        finishReason: metadata.finishReason,
      });
      const questions = parseRawQuestionsArray(parsed);

      logger.info("Question bank AI generation response parsed", {
        feature: "question_bank_generate",
        responseShape: metadata.responseShape || (typeof rawText === "string" ? "string" : typeof rawText),
        finishReason: metadata.finishReason || "unknown",
        outputLength: typeof rawText === "string" ? rawText.length : 0,
        modelName: metadata.modelName || "unknown",
        questionsParsed: questions.length,
      });

      return questions;
    };

    // Primary generation pass
    let rawList = [];
    let primaryFailed = false;
    let primaryError = null;

    try {
      rawList = await runGenerationBatch(sanitized.count, seenQuestionTexts);
    } catch (err) {
      const normalized = providerFailure(err);
      if (normalized.code !== "AI_MALFORMED_RESPONSE") {
        logger.error("AI question-bank generation failed", safeQuestionBankDiagnostics(normalized));
        const error = new Error(normalized.message || "Failed to generate interview questions.");
        error.code = normalized.code || "AI_GENERATION_FAILED";
        error.status = normalized.status || 503;
        error.providerStatus = normalized.providerStatus;
        error.providerCode = normalized.providerCode;
        error.safeDetails = normalized.safeDetails;
        error.retryable = normalized.retryable;
        error.retryAfterMs = normalized.retryAfterMs;
        throw error;
      }
      primaryFailed = true;
      primaryError = normalized;
    }

    // At most ONE controlled repair attempt if primary pass failed due to truncated/empty/malformed JSON output
    // Pure non-JSON plain text ("NON_JSON_TEXT") fails fast without extra provider calls.
    if (
      primaryFailed &&
      primaryError?.code === "AI_MALFORMED_RESPONSE" &&
      ["TRUNCATED_JSON", "MALFORMED_JSON", "EMPTY_OUTPUT"].includes(
        primaryError.failureCategory || (primaryError.finishReason === "length" ? "TRUNCATED_JSON" : "")
      )
    ) {
      logger.warn("Controlled repair attempt for malformed question bank output", {
        failureCategory: primaryError.failureCategory || "MALFORMED_JSON",
        outputLength: primaryError.outputLength || 0,
      });

      try {
        const repairPrompt = buildRepairPrompt(sanitized, sanitized.count);
        const repairMessages = [
          {
            role: "system",
            content:
              "You are an expert technical interviewer. Output strictly valid raw JSON matching the required schema. No markdown fences, no preamble.",
          },
          { role: "user", content: repairPrompt },
        ];
        const repairTokens = calculateBoundedOutputTokens(sanitized.count, sanitized.questionType);
        const repairRaw = await this.invokeProvider(repairMessages, {
          requestPath: "question_bank_generate_repair",
          temperature: 0.2,
          maxTokens: Math.min(3600, Math.max(1800, repairTokens + 800)),
          maxPromptTokens: 2000,
          modelKwargs: { reasoning: { effort: "low" } },
          returnMetadata: true,
        });

        const repairText = typeof repairRaw === "object" && repairRaw?.text !== undefined ? repairRaw.text : String(repairRaw || "");
        const repairMetadata = typeof repairRaw === "object" && repairRaw?.finishReason !== undefined ? repairRaw : {};
        const cleanedRepair = cleanJsonOutput(repairText);
        const parsedRepair = parseJsonSafely(cleanedRepair, repairText, {
          finishReason: repairMetadata.finishReason,
        });
        rawList = parseRawQuestionsArray(parsedRepair);
        primaryFailed = false;
      } catch (repairErr) {
        logger.error("Controlled repair attempt failed", safeQuestionBankDiagnostics(providerFailure(repairErr)));
        throw primaryError;
      }
    }

    if (primaryFailed) {
      throw primaryError;
    }

    // Validate raw questions
    for (const rawQ of rawList) {
      const formatted = formatSingleQuestion(
        rawQ,
        sanitized.role,
        sanitized.questionType,
        allValidQuestions.length + 1
      );
      if (!formatted) continue;

      const relevance = validateQuestionRelevance(formatted, sanitized);
      if (!relevance.valid) {
        logger.warn("Question rejected for irrelevance", {
          question: formatted.question,
          reason: relevance.reason,
        });
        continue;
      }

      if (isDuplicateQuestion(formatted.question, seenQuestionTexts)) {
        logger.warn("Question rejected as duplicate", { question: formatted.question });
        continue;
      }

      seenQuestionTexts.push(formatted.question);
      allValidQuestions.push(formatted);
      if (allValidQuestions.length >= sanitized.count) break;
    }

    // Targeted single retry if fewer valid questions were obtained
    if (allValidQuestions.length < sanitized.count) {
      const needed = sanitized.count - allValidQuestions.length;
      logger.info(`Targeted retry for ${needed} missing questions`, {
        role: sanitized.role,
        currentValid: allValidQuestions.length,
        needed,
      });

      try {
        const retryList = await runGenerationBatch(needed, seenQuestionTexts);
        for (const rawQ of retryList) {
          const formatted = formatSingleQuestion(
            rawQ,
            sanitized.role,
            sanitized.questionType,
            allValidQuestions.length + 1
          );
          if (!formatted) continue;

          const relevance = validateQuestionRelevance(formatted, sanitized);
          if (!relevance.valid) continue;

          if (isDuplicateQuestion(formatted.question, seenQuestionTexts)) continue;

          seenQuestionTexts.push(formatted.question);
          allValidQuestions.push(formatted);
          if (allValidQuestions.length >= sanitized.count) break;
        }
      } catch (retryErr) {
        logger.error("AI question-bank targeted provider request failed", {
          ...safeQuestionBankDiagnostics(retryErr),
        });
        throw retryErr;
      }
    }

    if (allValidQuestions.length !== sanitized.count) {
      const err = new Error(
        "The AI returned too few valid questions for this selection. Reduce the requested count or adjust the topics, then retry."
      );
      err.code = allValidQuestions.length ? "AI_INCOMPLETE_RESPONSE" : "AI_RELEVANCE_FAILED";
      err.status = 502;
      throw err;
    }

    let warning = null;
    if (allValidQuestions.length < sanitized.count) {
      warning = `Generated ${allValidQuestions.length} strictly verified questions for your selection.`;
    }

    return {
      role: sanitized.role,
      category: sanitized.category,
      experienceLevel: sanitized.experienceLevel,
      difficulty: sanitized.difficulty,
      questionType: sanitized.questionType,
      count: allValidQuestions.length,
      topics: sanitized.topics,
      questions: allValidQuestions,
      warning,
      generatedAt: new Date().toISOString(),
    };
  }
}

const questionBankGeneratorService = new QuestionBankGeneratorService();

module.exports = {
  QuestionBankGeneratorService,
  questionBankGeneratorService,
  sanitizeOptions,
  buildPrompt,
  buildRepairPrompt,
  validateQuestionRelevance,
  computeSimilarity,
  isDuplicateQuestion,
  formatSingleQuestion,
  cleanJsonOutput,
  parseJsonSafely,
  calculateBoundedOutputTokens,
  questionBankIdentity,
  isValidQuestionBank,
};

