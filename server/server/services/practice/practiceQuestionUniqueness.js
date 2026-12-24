"use strict";

const crypto = require("crypto");

/**
 * Common English stop words plus generic assessment filler words.
 * High-value domain keywords (like js, react, let, const, tdz, promise, sql, git, http) are excluded from stop words.
 */
const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
  "any", "are", "aren't", "as", "at", "be", "because", "been", "before", "being",
  "below", "between", "both", "but", "by", "can", "cannot", "could", "couldn't",
  "did", "didn't", "do", "does", "doesn't", "doing", "don't", "down", "during",
  "each", "few", "for", "from", "further", "had", "hadn't", "has", "hasn't",
  "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her", "here",
  "here's", "hers", "herself", "him", "himself", "his", "how", "how's", "i",
  "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is", "isn't", "it",
  "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my",
  "myself", "no", "nor", "not", "of", "off", "on", "once", "only", "or",
  "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same",
  "shan't", "she", "she'd", "she'll", "she's", "should", "shouldn't", "so",
  "some", "such", "than", "that", "that's", "the", "their", "theirs", "them",
  "themselves", "then", "there", "there's", "these", "they", "they'd", "they'll",
  "they're", "they've", "this", "those", "through", "to", "too", "under", "until",
  "up", "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've",
  "were", "weren't", "what", "what's", "when", "when's", "where", "where's",
  "which", "while", "who", "who's", "whom", "why", "why's", "with", "won't",
  "would", "wouldn't", "you", "you'd", "you'll", "you're", "you've", "your",
  "yours", "yourself", "yourselves",
  // Common questionnaire filler and framing words:
  "following", "correct", "statement", "true", "false", "explain", "describe",
  "which", "select", "choose", "identify", "given", "below", "following",
  "question", "answer", "option", "term", "purpose", "primarily",
  // Query outcome framing words (synonyms for asking the result):
  "output", "return", "returns", "returning", "returned",
  "result", "results", "resulting", "evaluates", "evaluate", "evaluating",
  "value", "values", "produces", "produce", "yields", "yield"
]);

/**
 * Generic broad category terms that should NOT cause two distinct questions to be deemed similar.
 */
const BROAD_TOPIC_ANCHORS = new Set([
  "javascript", "js", "react", "python", "java", "sql", "git", "api", "apis",
  "html", "css", "docker", "node", "nodejs", "programming", "code", "system", "data"
]);

/**
 * Normalizes question text into clean lowercase token stream.
 */
function normalizeQuestionText(text) {
  if (!text || typeof text !== "string") return "";

  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[`'"]/g, "") // strip quotes
    .replace(/[^\w\s\d.-]/g, " ") // replace punctuation with space, keep dots/hyphens in words
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Simple light stemmer for English suffixes to equate "returns" / "returning" / "returned".
 */
function stemWord(word) {
  if (!word || word.length <= 3) return word;
  if (word.endsWith("ing") && word.length > 5) return word.slice(0, -3);
  if (word.endsWith("tion") && word.length > 6) return word.slice(0, -4);
  if (word.endsWith("ment") && word.length > 6) return word.slice(0, -4);
  if (word.endsWith("ties") && word.length > 5) return word.slice(0, -4) + "ty";
  if (word.endsWith("ies") && word.length > 4) return word.slice(0, -3) + "y";
  if (word.endsWith("ed") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("es") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss") && word.length > 3) return word.slice(0, -1);
  return word;
}

/**
 * Extracts domain-significant tokens from text.
 */
function extractSignificantTokens(text) {
  const normalized = normalizeQuestionText(text);
  const words = normalized.split(/\s+/).filter(Boolean);
  const tokens = [];

  for (const rawWord of words) {
    const clean = rawWord.replace(/^[.-]+|[.-]+$/g, "");
    if (!clean || clean.length < 2) continue;
    if (STOP_WORDS.has(clean)) continue;

    const stemmed = stemWord(clean);
    tokens.push(stemmed);
  }

  return tokens;
}

/**
 * Computes deterministic canonical fingerprint for a question.
 */
function computeQuestionFingerprint(questionOrText, correctAnswer = "") {
  let qText = "";
  let ansText = "";

  if (typeof questionOrText === "object" && questionOrText !== null) {
    qText = questionOrText.question || "";
    ansText = questionOrText.correctAnswer || "";
  } else {
    qText = String(questionOrText || "");
    ansText = String(correctAnswer || "");
  }

  const tokens = extractSignificantTokens(qText);
  const uniqueSortedTokens = Array.from(new Set(tokens)).sort();
  const normalizedAns = normalizeQuestionText(ansText);

  const rawSig = `${uniqueSortedTokens.join(" ")}|ans:${normalizedAns}`;
  return crypto.createHash("sha256").update(rawSig).digest("hex").slice(0, 16);
}

/**
 * Jaccard token similarity: intersection / union.
 */
function calculateJaccardSimilarity(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }

  const union = new Set([...tokensA, ...tokensB]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Character N-gram (tri-gram) similarity using Dice's coefficient.
 */
function calculateNgramSimilarity(strA, strB, n = 3) {
  if (!strA || !strB) return 0;
  if (strA === strB) return 1.0;
  if (strA.length < n || strB.length < n) return strA === strB ? 1.0 : 0;

  const getNgrams = (s) => {
    const grams = new Map();
    for (let i = 0; i <= s.length - n; i++) {
      const gram = s.slice(i, i + n);
      grams.set(gram, (grams.get(gram) || 0) + 1);
    }
    return grams;
  };

  const gramsA = getNgrams(strA);
  const gramsB = getNgrams(strB);

  let intersection = 0;
  for (const [gram, countA] of gramsA.entries()) {
    if (gramsB.has(gram)) {
      intersection += Math.min(countA, gramsB.get(gram));
    }
  }

  const total = (strA.length - n + 1) + (strB.length - n + 1);
  return total > 0 ? (2 * intersection) / total : 0;
}

const GENERIC_ANSWERS = new Set([
  "true", "false", "null", "undefined", "0", "1", "none", "all",
  "yes", "no", "all of the above", "none of the above", "both a and b"
]);

/**
 * Calculates a multi-factor semantic similarity score [0.0 - 1.0] between two questions.
 * Handles paraphrasing, structural alterations, and prevents false positives on shared broad terms.
 */
function calculateQuestionSimilarity(qA, qB) {
  const textA = typeof qA === "object" ? qA.question || "" : String(qA || "");
  const textB = typeof qB === "object" ? qB.question || "" : String(qB || "");

  const normA = normalizeQuestionText(textA);
  const normB = normalizeQuestionText(textB);

  // Exact match
  if (normA && normA === normB) return 1.0;

  const ansA = typeof qA === "object" ? normalizeQuestionText(qA.correctAnswer || "") : "";
  const ansB = typeof qB === "object" ? normalizeQuestionText(qB.correctAnswer || "") : "";

  // Fingerprint match
  const fpA = computeQuestionFingerprint(textA, ansA);
  const fpB = computeQuestionFingerprint(textB, ansB);
  if (fpA === fpB && normA.length > 10) return 1.0;

  const tokensA = extractSignificantTokens(textA);
  const tokensB = extractSignificantTokens(textB);

  if (!tokensA.length || !tokensB.length) return 0;

  const jaccard = calculateJaccardSimilarity(tokensA, tokensB);
  const ngram = calculateNgramSimilarity(normA, normB, 3);

  // Token intersection count and overlap relative to shorter question
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const minLen = Math.min(tokensA.length, tokensB.length);
  const overlapRatio = minLen > 0 ? intersection / minLen : 0;

  // Distinguishing technical token check (False-positive prevention):
  // Filter out broad anchor words to find specific differentiating terms
  const specificTokensA = tokensA.filter((t) => !BROAD_TOPIC_ANCHORS.has(t));
  const specificTokensB = tokensB.filter((t) => !BROAD_TOPIC_ANCHORS.has(t));

  const setSpecificA = new Set(specificTokensA);
  const setSpecificB = new Set(specificTokensB);

  let specificIntersection = 0;
  for (const t of setSpecificA) {
    if (setSpecificB.has(t)) specificIntersection++;
  }

  // If both have specific tokens and there is zero overlap between them
  // (e.g. "map" vs "reduce", or "useeffect" vs "usememo", or "rebase" vs "commit")
  if (specificTokensA.length >= 1 && specificTokensB.length >= 1 && specificIntersection === 0) {
    // These are clearly distinct concepts in the same domain. Cap similarity.
    return Math.min(jaccard * 0.4, 0.35);
  }

  // Answer analysis
  let ansBonus = 0;
  let isAnswerIdentical = false;
  if (ansA && ansB) {
    if (ansA === ansB) {
      isAnswerIdentical = true;
      if (!GENERIC_ANSWERS.has(ansA) && overlapRatio >= 0.35 && intersection >= 2) {
        // High confidence duplicate: same non-generic answer and shared core domain tokens
        ansBonus = 0.40;
      } else {
        ansBonus = 0.20;
      }
    } else {
      const ansJaccard = calculateJaccardSimilarity(
        extractSignificantTokens(ansA),
        extractSignificantTokens(ansB)
      );
      if (ansJaccard >= 0.70) {
        ansBonus = 0.20;
      }
    }
  }

  // If overlap of shorter question is very high (>= 75%), this is a strong paraphrase
  if (overlapRatio >= 0.75 && intersection >= 3) {
    return Math.max(0.78, 0.55 * jaccard + 0.35 * ngram + ansBonus);
  }

  // If identical answer AND specific technical tokens overlap (>= 2), strong duplicate
  if (isAnswerIdentical && !GENERIC_ANSWERS.has(ansA) && specificIntersection >= 2 && overlapRatio >= 0.35) {
    return Math.max(0.78, 0.50 * jaccard + 0.30 * ngram + ansBonus);
  }

  // Weighted composite score
  const compositeScore = 0.55 * jaccard + 0.35 * ngram + ansBonus;
  return Math.min(Math.max(compositeScore, 0), 1.0);
}

/**
 * Checks if a candidate question is a duplicate or near-duplicate of any item in an existing list.
 *
 * @param {Object|string} candidate
 * @param {Array<Object|string>} existingList
 * @param {Object} options
 * @param {number} options.threshold - Similarity cutoff for duplicate detection (default: 0.70)
 * @returns {{ isDuplicate: boolean, matched: Object|null, similarity: number, reason: string|null }}
 */
function isSemanticDuplicate(candidate, existingList = [], { threshold = 0.70 } = {}) {
  if (!candidate || !Array.isArray(existingList) || existingList.length === 0) {
    return { isDuplicate: false, matched: null, similarity: 0, reason: null };
  }

  const candText = typeof candidate === "object" ? candidate.question : String(candidate);
  const candAns = typeof candidate === "object" ? candidate.correctAnswer : "";
  const candFp = computeQuestionFingerprint(candidate);
  const candId = typeof candidate === "object" ? candidate.questionId : null;

  for (const existing of existingList) {
    if (!existing) continue;

    // 1. Direct ID match
    const existingId = typeof existing === "object" ? existing.questionId : null;
    if (candId && existingId && candId === existingId) {
      return {
        isDuplicate: true,
        matched: existing,
        similarity: 1.0,
        reason: `Exact question ID match (${candId})`,
      };
    }

    // 2. Canonical fingerprint match
    const existingFp = typeof existing === "object" && existing.fingerprint
      ? existing.fingerprint
      : computeQuestionFingerprint(existing);

    if (candFp === existingFp) {
      return {
        isDuplicate: true,
        matched: existing,
        similarity: 1.0,
        reason: "Exact canonical semantic fingerprint match",
      };
    }

    // 3. Multi-factor semantic similarity score
    const sim = calculateQuestionSimilarity(candidate, existing);
    if (sim >= threshold) {
      return {
        isDuplicate: true,
        matched: existing,
        similarity: Math.round(sim * 100) / 100,
        reason: `Semantic similarity score ${(sim * 100).toFixed(1)}% exceeded threshold ${(threshold * 100).toFixed(0)}%`,
      };
    }
  }

  return { isDuplicate: false, matched: null, similarity: 0, reason: null };
}

/**
 * Extracts and prepares user-aware history signatures from previous practice attempts.
 *
 * @param {Array<Object>} pastAttempts - Attempt documents for the user
 * @param {Object} options
 * @param {string} options.topic - Target topic to filter or prioritize
 * @param {string} options.type - Target practice type
 * @returns {{ seenIds: Set<string>, seenFingerprints: Set<string>, seenQuestions: Array<Object>, recentSummaries: Array<string> }}
 */
function extractUserHistorySignatures(pastAttempts = [], { topic = "", type = "" } = {}) {
  const seenIds = new Set();
  const seenFingerprints = new Set();
  const seenQuestions = [];
  const recentSummaries = [];

  const targetTopicNorm = normalizeQuestionText(topic);
  const targetTypeNorm = String(type || "").toLowerCase().trim();

  for (const attempt of pastAttempts) {
    if (!attempt) continue;

    const questions = Array.isArray(attempt.questions) ? attempt.questions : [];
    for (const q of questions) {
      if (!q) continue;

      const qId = q.questionId ? String(q.questionId) : null;
      if (qId) seenIds.add(qId);

      if (!q.question) continue;

      const fp = computeQuestionFingerprint(q);
      seenFingerprints.add(fp);

      const questionRecord = {
        questionId: qId,
        question: q.question,
        correctAnswer: q.correctAnswer || "",
        topic: q.topic || attempt.topic || "",
        type: q.type || attempt.type || "",
        fingerprint: fp,
        createdAt: attempt.createdAt,
      };

      // Collect concise summaries for AI prompt exclusion if topic/type aligns
      const qTopicNorm = normalizeQuestionText(questionRecord.topic);
      const isTopicMatch = !targetTopicNorm || qTopicNorm.includes(targetTopicNorm) || targetTopicNorm.includes(qTopicNorm);
      const isTypeMatch = !targetTypeNorm || questionRecord.type === targetTypeNorm;

      if (isTopicMatch && isTypeMatch) {
        seenQuestions.push(questionRecord);
      }

      if (isTopicMatch && isTypeMatch && recentSummaries.length < 20) {
        // Truncate cleanly for prompt efficiency
        const summary = q.question.length > 90 ? q.question.slice(0, 87) + "..." : q.question;
        if (!recentSummaries.includes(summary)) {
          recentSummaries.push(summary);
        }
      }
    }

    const answers = Array.isArray(attempt.answers) ? attempt.answers : [];
    for (const ans of answers) {
      if (ans && ans.questionId) {
        seenIds.add(String(ans.questionId));
      }
    }
  }

  return {
    seenIds,
    seenFingerprints,
    seenQuestions,
    recentSummaries,
  };
}

module.exports = {
  STOP_WORDS,
  BROAD_TOPIC_ANCHORS,
  normalizeQuestionText,
  extractSignificantTokens,
  computeQuestionFingerprint,
  calculateJaccardSimilarity,
  calculateNgramSimilarity,
  calculateQuestionSimilarity,
  isSemanticDuplicate,
  extractUserHistorySignatures,
};
