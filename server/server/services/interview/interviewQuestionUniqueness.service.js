"use strict";

const crypto = require("crypto");
const {
  normalizeQuestionText,
  extractSignificantTokens,
} = require("../practice/practiceQuestionUniqueness");

const BROAD_INTERVIEW_ANCHORS = new Set([
  "javascript",
  "js",
  "react",
  "node",
  "nodejs",
  "python",
  "java",
  "sql",
  "api",
  "apis",
  "system",
  "design",
  "architecture",
  "database",
  "backend",
  "frontend",
  "engineer",
  "engineering",
  "software",
  "experience",
  "project",
  "team",
  "work",
  "approach",
  "handle",
  "explain",
  "describe",
  "production",
  "application",
  "scalable",
]);

function normalizeQuestionForHash(questionText) {
  return normalizeQuestionText(questionText || "");
}

function computeInterviewQuestionHash(questionText) {
  const normalized = normalizeQuestionForHash(questionText);
  if (!normalized) return "";
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 24);
}

function computeConceptObjectiveSignature({
  question = "",
  learningObjective = "",
  conceptTag = "",
  category = "",
}) {
  const objectiveTokens = extractSignificantTokens(
    `${learningObjective} ${conceptTag}`.trim()
  ).filter((t) => !BROAD_INTERVIEW_ANCHORS.has(t));
  if (objectiveTokens.length > 0) {
    return `${String(category || "general").toLowerCase()}::${Array.from(
      new Set(objectiveTokens)
    )
      .sort()
      .join("_")}`;
  }
  const qTokens = extractSignificantTokens(question)
    .filter((t) => !BROAD_INTERVIEW_ANCHORS.has(t))
    .slice(0, 6);
  return `${String(category || "general").toLowerCase()}::${Array.from(
    new Set(qTokens)
  )
    .sort()
    .join("_")}`;
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function computeQuestionSimilarity(questionA, questionB) {
  const tokensA = Array.from(
    new Set(
      extractSignificantTokens(questionA).filter(
        (t) => !BROAD_INTERVIEW_ANCHORS.has(t)
      )
    )
  );
  const tokensB = Array.from(
    new Set(
      extractSignificantTokens(questionB).filter(
        (t) => !BROAD_INTERVIEW_ANCHORS.has(t)
      )
    )
  );

  if (!tokensA.length || !tokensB.length) {
    const normA = normalizeQuestionForHash(questionA);
    const normB = normalizeQuestionForHash(questionB);
    return normA && normA === normB ? 1 : 0;
  }

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let overlap = 0;
  for (const t of setA) {
    if (setB.has(t)) overlap += 1;
  }
  const union = setA.size + setB.size - overlap;
  const jaccard = union > 0 ? overlap / union : 0;
  const containment = overlap / Math.min(setA.size, setB.size);

  // Weighted blend captures paraphrases cleanly while leaving distinct angles on a shared topic distinct
  return jaccard * 0.65 + containment * 0.35;
}

/**
 * Evaluates whether `candidate` duplicates any entry in `priorQuestions`.
 * Checks:
 * 1. QuestionId match
 * 2. Exact / normalized text equality
 * 3. Deterministic hash match
 * 4. Optional semantic embedding cosine similarity (>= 0.88)
 * 5. Specific token similarity (>= 0.68), while allowing distinct learning objectives
 *    testing a weak concept from a different angle unless text overlap itself is near-identical (>= 0.82).
 */
function detectDuplicateQuestion(
  candidate,
  priorQuestions = [],
  { candidateVector = null, similarityThreshold = 0.68 } = {}
) {
  if (!candidate) {
    return { isDuplicate: true, reason: "empty_candidate", similarity: 1 };
  }

  const candId = String(candidate.questionId || "").trim();
  const candText = String(candidate.question || candidate.questionText || "").trim();
  const candNormalized = normalizeQuestionForHash(candText);
  const candHash = candidate.questionHash || computeInterviewQuestionHash(candText);
  const candObjective = computeConceptObjectiveSignature({
    question: candText,
    learningObjective: candidate.learningObjective,
    conceptTag: candidate.conceptTag,
    category: candidate.category,
  });

  if (!candNormalized) {
    return { isDuplicate: true, reason: "empty_text", similarity: 1 };
  }

  for (const prev of priorQuestions || []) {
    if (!prev) continue;
    const prevId = String(prev.questionId || "").trim();
    const prevText = String(prev.question || prev.questionText || "").trim();
    const prevNormalized =
      prev.normalizedText || normalizeQuestionForHash(prevText);
    const prevHash =
      prev.questionHash ||
      prev.normalizedHash ||
      computeInterviewQuestionHash(prevText);

    if (candId && prevId && candId === prevId) {
      return {
        isDuplicate: true,
        reason: "exact_question_id",
        matchedQuestionId: prevId,
        similarity: 1,
      };
    }

    if (prevNormalized && candNormalized === prevNormalized) {
      return {
        isDuplicate: true,
        reason: "normalized_text_match",
        matchedQuestionId: prevId,
        similarity: 1,
      };
    }

    if (candHash && prevHash && candHash === prevHash) {
      return {
        isDuplicate: true,
        reason: "hash_match",
        matchedQuestionId: prevId,
        similarity: 1,
      };
    }

    if (
      Array.isArray(candidateVector) &&
      Array.isArray(prev.embedding) &&
      cosineSimilarity(candidateVector, prev.embedding) >= 0.88
    ) {
      return {
        isDuplicate: true,
        reason: "semantic_vector_match",
        matchedQuestionId: prevId,
        similarity: cosineSimilarity(candidateVector, prev.embedding),
      };
    }

    const tokenSim = computeQuestionSimilarity(candText, prevText);
    if (tokenSim >= 0.82) {
      return {
        isDuplicate: true,
        reason: "high_lexical_paraphrase",
        matchedQuestionId: prevId,
        similarity: Number(tokenSim.toFixed(3)),
      };
    }

    if (tokenSim >= similarityThreshold) {
      const prevObjective =
        prev.learningObjective && prev.conceptTag
          ? computeConceptObjectiveSignature({
              question: prevText,
              learningObjective: prev.learningObjective,
              conceptTag: prev.conceptTag,
              category: prev.category,
            })
          : null;

      // Do not confuse similar topic framing with identical learning objectives when explicitly distinct
      const hasDistinctExplicitObjective =
        candidate.learningObjective &&
        prev.learningObjective &&
        candObjective &&
        prevObjective &&
        candObjective !== prevObjective;

      if (!hasDistinctExplicitObjective) {
        return {
          isDuplicate: true,
          reason: "similar_learning_objective",
          matchedQuestionId: prevId,
          similarity: Number(tokenSim.toFixed(3)),
        };
      }
    }
  }

  return {
    isDuplicate: false,
    reason: null,
    similarity: 0,
    questionHash: candHash,
    normalizedText: candNormalized,
  };
}

module.exports = {
  normalizeQuestionForHash,
  computeInterviewQuestionHash,
  computeConceptObjectiveSignature,
  computeQuestionSimilarity,
  cosineSimilarity,
  detectDuplicateQuestion,
};
