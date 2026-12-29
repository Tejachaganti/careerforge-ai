"use strict";

const AI = require("../../ai");
const PracticeAttempt = require("../../models/PracticeAttempt");
const { getCuratedQuestions, deriveQuestionConcept } = require("./practiceQuestionBank");
const { validateQuestion } = require("./practiceQuestionValidator");

const {
  PRACTICE_TYPES,
  DIFFICULTIES,
} = require("./practice.service");

const TYPE_TOPICS = Object.freeze({
  [PRACTICE_TYPES.TECHNICAL]: [
    "JavaScript",
    "React",
    "Git",
    "APIs",
    "HTML",
    "CSS",
    "Python",
    "Java",
    "SQL",
    "Node.js",
    "MongoDB",
    "Operating Systems",
    "Computer Networks",
    "OOP",
    "DBMS",
    "Docker",
  ],

  [PRACTICE_TYPES.APTITUDE]: [
    "Percentages",
    "Profit and Loss",
    "Ratio",
    "Averages",
    "Time and Work",
    "Time Speed Distance",
    "Simple Interest",
    "Compound Interest",
    "Probability",
    "Permutation and Combination",
  ],

  [PRACTICE_TYPES.VERBAL]: [
    "Grammar",
    "Vocabulary",
    "Synonyms",
    "Antonyms",
    "Sentence Correction",
    "Reading Comprehension",
    "Fill in the Blanks",
    "Para Jumbles",
  ],

  [PRACTICE_TYPES.LOGICAL_REASONING]: [
    "Number Series",
    "Letter Series",
    "Coding-Decoding",
    "Blood Relations",
    "Directions",
    "Seating Arrangement",
    "Analogy",
    "Syllogism",
    "Statement and Conclusion",
  ],

  [PRACTICE_TYPES.CODING]: [
    "Arrays",
    "Strings",
    "Hash Maps",
    "Linked Lists",
    "Stacks",
    "Queues",
    "Recursion",
    "Sorting",
    "Searching",
    "Two Pointers",
    "Sliding Window",
    "Dynamic Programming",
  ],
});

function normalizeType(type) {
  const value = String(type || "")
    .trim()
    .toLowerCase();

  if (!Object.values(PRACTICE_TYPES).includes(value)) {
    throw new Error("Invalid practice type.");
  }

  return value;
}

function normalizeDifficulty(difficulty) {
  const value = String(difficulty || "medium")
    .trim()
    .toLowerCase();

  if (!Object.values(DIFFICULTIES).includes(value)) {
    throw new Error("Invalid difficulty.");
  }

  return value;
}

function normalizeCount(count) {
  const value = Number(count ?? 10);

  if (!Number.isInteger(value)) {
    throw new Error("Question count must be an integer.");
  }

  return Math.min(Math.max(value, 1), 30);
}

function normalizeTopic(type, topic) {
  const value = String(topic || "").trim();

  if (value) {
    return value;
  }

  return TYPE_TOPICS[type]?.[0] || "General";
}

function resolvePracticeAIMode() {
  const configuredMode = String(process.env.PRACTICE_AI_MODE || "").toLowerCase().trim();
  if (["curated", "ai", "hybrid"].includes(configuredMode)) return configuredMode;
  if (process.env.NODE_ENV === "test" || process.env.NODE_TEST_CONTEXT) return "curated";
  return process.env.OPENROUTER_API_KEY ? "hybrid" : "curated";
}

function extractJson(text) {
  if (!text || typeof text !== "string") {
    throw new Error("AI returned an empty response.");
  }

  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");

    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }

    const objectStart = cleaned.indexOf("{");
    const objectEnd = cleaned.lastIndexOf("}");

    if (objectStart !== -1 && objectEnd > objectStart) {
      return JSON.parse(cleaned.slice(objectStart, objectEnd + 1));
    }

    throw new Error("AI response did not contain valid JSON.");
  }
}

const {
  isSemanticDuplicate,
  computeQuestionFingerprint,
  extractUserHistorySignatures,
} = require("./practiceQuestionUniqueness");

function buildPrompt({
  type,
  topic,
  difficulty,
  count,
  careerGoal,
  skills,
  weakAreas = [],
  excludedIds = [],
  excludedConcepts = [],
}) {
  const isCoding = type === PRACTICE_TYPES.CODING;
  const conceptsSection =
    Array.isArray(excludedConcepts) && excludedConcepts.length > 0
      ? `PREVIOUSLY TESTED QUESTIONS / CONCEPTS (CRITICAL: DO NOT repeat, rephrase, or re-test these exact concepts):\n- ${excludedConcepts.slice(0, 15).join("\n- ")}`
      : "No previous questions recorded for this topic.";

  return `
You are the CareerForge AI Practice Question Generator.

Generate exactly ${count} realistic, high-quality, domain-specific practice questions.

Practice type: ${type}
Topic: ${topic}
Difficulty: ${difficulty}
Target Role: ${careerGoal || "Not specified"}
User Skills: ${Array.isArray(skills) && skills.length ? skills.join(", ") : "Not specified"}
Verified weak areas to reinforce: ${Array.isArray(weakAreas) && weakAreas.length ? weakAreas.slice(0, 8).join(", ") : "No verified weak areas available"}
${conceptsSection}

CRITICAL RULES:
1. Every question must directly test ${topic} knowledge and concepts.
2. Maximize cognitive diversity: include real-world application scenarios, internal mechanics, common pitfalls/debugging, and performance considerations.
3. Every question must be distinct and test a different concept from the others in this set.
4. Provide exactly 4 plausible, distinct options per question.
5. The correctAnswer MUST exactly match one of the 4 options.
6. Provide a detailed explanation explaining why the correct answer is right.
7. Include concise optionExplanations for each incorrect option, with keys exactly matching the option text. Do not invent user-specific claims.
8. Do NOT use generic placeholder text or template phrases like "Explain an important concept".
9. Return ONLY a valid JSON array of objects.

JSON Structure:
[
  {
    "questionId": "prac_ai_${Date.now()}_1",
    "question": "Clear domain-specific question text",
    "options": ["Correct option", "Incorrect option A", "Incorrect option B", "Incorrect option C"],
    "correctAnswer": "Correct option",
    "explanation": "Detailed explanation of why this answer is correct",
    "optionExplanations": { "Incorrect option A": "Why this option is incorrect", "Incorrect option B": "Why this option is incorrect", "Incorrect option C": "Why this option is incorrect" },
    "concept": "Specific concept tested",
    "difficulty": "${difficulty}",
    "timeLimitSeconds": ${isCoding ? 900 : 90}
  }
]
`;
}

class PracticeQuestionService {
  constructor({ ai = AI, attemptModel = PracticeAttempt } = {}) {
    this.ai = ai;
    this.attemptModel = attemptModel;
    this._activeGenerations = new Map();
  }

  async generate({
    userId,
    type,
    topic,
    difficulty = "medium",
    count = 10,
    careerGoal,
    skills = [],
    weakAreas = [],
    extraExcludedIds = [],
    extraSeenQuestions = [],
  }) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const normalizedType = normalizeType(type);
    const normalizedDifficulty = normalizeDifficulty(difficulty);
    const normalizedCount = normalizeCount(count);
    const normalizedTopic = normalizeTopic(normalizedType, topic);

    // Concurrency locking: prevent identical sessions from being generated in parallel
    const concurrencyKey = `${String(userId)}:${normalizedType}:${normalizedTopic.toLowerCase()}:${normalizedDifficulty}:${normalizedCount}`;
    if (this._activeGenerations.has(concurrencyKey)) {
      return await this._activeGenerations.get(concurrencyKey);
    }

    const generationPromise = (async () => {
      // 1. Retrieve user-aware question history & signatures
      let userHistory = {
        seenIds: new Set(),
        seenFingerprints: new Set(),
        seenQuestions: [],
        recentSummaries: [],
      };

      const isMongooseModel = this.attemptModel && typeof this.attemptModel.find === "function";
      const isConnected =
        typeof this.attemptModel?.db?.readyState === "number"
          ? this.attemptModel.db.readyState === 1
          : true;

      if (isMongooseModel && isConnected) {
        try {
          const pastAttempts = await this.attemptModel
            .find({ userId })
            .select("questions.questionId questions.question questions.options questions.correctAnswer questions.topic questions.type createdAt answers.questionId")
            .lean();

          userHistory = extractUserHistorySignatures(pastAttempts || [], {
            topic: normalizedTopic,
            type: normalizedType,
          });
        } catch (err) {
          // Safe fallback if database is not connected during unit test
        }
      }

      const normalizedExtraExcluded = (Array.isArray(extraExcludedIds) ? extraExcludedIds : []).map(String);
      const normalizedExtraSeen = Array.isArray(extraSeenQuestions) ? extraSeenQuestions : [];
      for (const extraId of normalizedExtraExcluded) {
        userHistory.seenIds.add(extraId);
      }
      if (normalizedExtraSeen.length > 0) {
        userHistory.seenQuestions = [...userHistory.seenQuestions, ...normalizedExtraSeen];
        for (const q of normalizedExtraSeen) {
          userHistory.seenFingerprints.add(computeQuestionFingerprint(q));
        }
      }

      const excludedIds = Array.from(userHistory.seenIds);
      let rawQuestions = [];
      let source = "curated";

      const practiceAIMode = resolvePracticeAIMode();

      // 2. If AI mode is enabled (ai or hybrid), try AI generation with candidate over-generation & semantic deduplication
      if ((practiceAIMode === "ai" || practiceAIMode === "hybrid") && this.ai) {
        try {
          // Over-generate candidates to allow filtering duplicates
          const candidatesToGenerate = Math.min(normalizedCount + 4, 25);
          const prompt = buildPrompt({
            type: normalizedType,
            topic: normalizedTopic,
            difficulty: normalizedDifficulty,
            count: candidatesToGenerate,
            careerGoal,
            skills,
            weakAreas,
            excludedIds,
            excludedConcepts: userHistory.recentSummaries,
          });

          const response = await this.ai.generate(prompt);
          const parsed = extractJson(response);
          const candidates = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.questions)
            ? parsed.questions
            : [];

          // Validate each candidate with strict validator and deduplicate against history & current batch
          const validatedAIQuestions = [];
          for (const cand of candidates) {
            const val = validateQuestion(cand, {
              type: normalizedType,
              topic: normalizedTopic,
              difficulty: normalizedDifficulty,
            });
            if (!val.valid) continue;

            const cleanCand = val.question;

            // Direct ID exclusion check
            if (cleanCand.questionId && userHistory.seenIds.has(String(cleanCand.questionId))) {
              continue;
            }

            // Semantic deduplication against user's past attempts
            if (
              userHistory.seenQuestions.length > 0 &&
              isSemanticDuplicate(cleanCand, userHistory.seenQuestions, { threshold: 0.70 }).isDuplicate
            ) {
              continue;
            }

            // Semantic deduplication against already accepted candidates in this batch
            if (isSemanticDuplicate(cleanCand, validatedAIQuestions, { threshold: 0.70 }).isDuplicate) {
              continue;
            }

            validatedAIQuestions.push(cleanCand);
            if (validatedAIQuestions.length >= normalizedCount) break;
          }

          if (validatedAIQuestions.length >= normalizedCount) {
            rawQuestions = validatedAIQuestions.slice(0, normalizedCount);
            source = "AI";
          } else if (validatedAIQuestions.length > 0) {
            // Partial AI success: keep unique AI questions and backfill remainder
            rawQuestions = validatedAIQuestions;
            source = "hybrid";
          }
        } catch (aiErr) {
          console.warn(`[PracticeQuestion] AI generation fallback to curated bank:`, aiErr.message);
        }
      }

      // 3. Curated Question Bank fallback & primary deterministic engine with anti-repetition
      if (rawQuestions.length < normalizedCount) {
        const remainingNeeded = normalizedCount - rawQuestions.length;
        const combinedExcluded = [...excludedIds, ...rawQuestions.map((q) => q.questionId)];
        const curated = getCuratedQuestions({
          topic: normalizedTopic,
          type: normalizedType,
          difficulty: normalizedDifficulty,
          count: remainingNeeded,
          excludedIds: combinedExcluded,
          excludedFingerprints: userHistory.seenFingerprints,
          seenQuestions: [...userHistory.seenQuestions, ...rawQuestions],
          weakAreas,
        });

        for (const q of curated) {
          if (rawQuestions.length >= normalizedCount) break;
          if (!isSemanticDuplicate(q, rawQuestions, { threshold: 0.70 }).isDuplicate) {
            rawQuestions.push(q);
          }
        }

        if (rawQuestions.length > 0 && source !== "AI" && source !== "hybrid") {
          source = "curated";
        }
      }

      // 4. Normalize and finalize all questions
      const normalizedQuestions = rawQuestions.slice(0, normalizedCount).map((q, index) => {
        const validated = validateQuestion(q, {
          topic: normalizedTopic,
          type: normalizedType,
          difficulty: normalizedDifficulty,
        });

        const cleanQ = validated.valid ? validated.question : q;
        const assignedId = String(
          cleanQ.questionId ||
            `prac_${normalizedTopic.toLowerCase().replace(/[^a-z0-9]/g, "")}_${Date.now()}_${index + 1}`
        );

        return {
          questionId: assignedId,
          type: normalizedType,
          topic: normalizedTopic,
          difficulty: cleanQ.difficulty || normalizedDifficulty,
          question: cleanQ.question,
          options: cleanQ.options,
          correctAnswer: cleanQ.correctAnswer,
          explanation: cleanQ.explanation,
          optionExplanations: cleanQ.optionExplanations || {},
          concept: cleanQ.concept || cleanQ.skill || deriveQuestionConcept(cleanQ, normalizedTopic),
          category: cleanQ.category || normalizedType,
          skill: normalizedTopic,
          fingerprint: computeQuestionFingerprint(cleanQ),
          timeLimitSeconds:
            cleanQ.timeLimitSeconds || (normalizedType === PRACTICE_TYPES.CODING ? 900 : 90),
        };
      });

      console.log(
        `[PracticeQuestion] Generating ${normalizedCount} ${normalizedTopic} questions (Source: ${source}, Validated: ${normalizedQuestions.length}/${normalizedCount})`
      );

      return {
        type: normalizedType,
        topic: normalizedTopic,
        difficulty: normalizedDifficulty,
        count: normalizedQuestions.length,
        source,
        questions: normalizedQuestions,
      };
    })();

    this._activeGenerations.set(concurrencyKey, generationPromise);
    try {
      return await generationPromise;
    } finally {
      this._activeGenerations.delete(concurrencyKey);
    }
  }
}

module.exports = {
  TYPE_TOPICS,
  resolvePracticeAIMode,
  PracticeQuestionService,
  practiceQuestionService: new PracticeQuestionService(),
};
