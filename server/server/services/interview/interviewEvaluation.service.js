"use strict";

const llmService = require("../../ai/llm/llm");
const { analyzeFillerWords } = require("../communication/communicationScenarios");

function computeCommunicationMetrics(answers = []) {
  const allText = answers.map((a) => String(a?.answer || "").trim()).filter(Boolean).join(" ");
  const fillerWords = typeof analyzeFillerWords === "function" ? analyzeFillerWords(allText) : [];
  const fillerWordCount = fillerWords.reduce((sum, item) => {
    const match = item.match(/\((\d+)x\)/);
    return sum + (match ? parseInt(match[1], 10) : 1);
  }, 0);

  const wordCount = allText.split(/\s+/).filter(Boolean).length;
  const fluencyPenalty = Math.min(30, fillerWordCount * 4);
  const fluencyScore = wordCount === 0 ? 0 : Math.max(35, Math.min(95, 85 - fluencyPenalty + (wordCount >= 80 ? 5 : 0)));
  const clarityScore = wordCount === 0 ? 0 : (wordCount < 20 ? 55 : Math.max(40, Math.min(95, 82 - Math.floor(fillerWordCount * 2.5))));

  return {
    fillerWords,
    fillerWordCount,
    fluencyScore,
    clarityScore,
  };
}

function extractText(response) {
  if (!response) return "";

  if (typeof response.content === "string") {
    return response.content;
  }

  if (Array.isArray(response.content)) {
    return response.content
      .map((item) =>
        typeof item === "string"
          ? item
          : item?.text || ""
      )
      .join("");
  }

  return String(response.content || "");
}

function cleanJsonText(text) {
  return String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function parseEvaluation(text) {
  const cleaned = cleanJsonText(text);

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(
        cleaned.slice(start, end + 1)
      );
    }

    throw new Error(
      "AI returned an invalid interview evaluation."
    );
  }
}

function clampScore(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return null;
  }

  return Math.max(
    0,
    Math.min(100, Math.round(number))
  );
}

function normalizeQuestionReview(raw = {}) {
  return {
    questionId: String(raw.questionId || "").trim(),
    score: clampScore(raw.score) ?? 70,
    whatWasGood: String(raw.whatWasGood || raw.strengths || "").trim() || "Clear attempt to address the prompt.",
    whatWasMissing: String(raw.whatWasMissing || raw.improvements || "").trim() || "Could provide deeper architectural specifics.",
    improvementSuggestion: String(raw.improvementSuggestion || raw.feedback || "").trim() || "Detail the trade-offs and edge cases of this approach.",
    idealAnswerOutline: String(raw.idealAnswerOutline || "").trim() || "Define the concept, outline core mechanism, and provide production examples.",
    weakSkillOrTopic: String(raw.weakSkillOrTopic || "").trim(),
    clarityScore: clampScore(raw.clarityScore) ?? clampScore(raw.score) ?? 75,
    depthScore: clampScore(raw.depthScore) ?? clampScore(raw.score) ?? 70,
    relevanceScore: clampScore(raw.relevanceScore) ?? clampScore(raw.score) ?? 80,
    starDetails: raw.starDetails || null,
  };
}

function normalizeEvaluation(raw, commMetrics = null) {
  const evaluation = raw || {};

  const reviews = Array.isArray(evaluation.questionReviews)
    ? evaluation.questionReviews.map(normalizeQuestionReview)
    : [];

  const metrics = evaluation.communicationMetrics || commMetrics || {
    fillerWords: [],
    fillerWordCount: 0,
    fluencyScore: null,
    clarityScore: null,
  };

  const commScore =
    clampScore(evaluation.communicationScore) ??
    (metrics.fluencyScore !== null ? Math.round((metrics.fluencyScore + (metrics.clarityScore || metrics.fluencyScore)) / 2) : null);

  return {
    technicalScore:
      clampScore(
        evaluation.technicalScore
      ),

    communicationScore: commScore,

    confidenceScore:
      clampScore(
        evaluation.confidenceScore
      ),

    relevanceScore:
      clampScore(
        evaluation.relevanceScore
      ),

    problemSolvingScore:
      clampScore(
        evaluation.problemSolvingScore
      ),

    overallScore:
      clampScore(
        evaluation.overallScore
      ),

    summary:
      String(
        evaluation.summary || ""
      ).trim(),

    strengths:
      Array.isArray(
        evaluation.strengths
      )
        ? evaluation.strengths
            .map(String)
            .filter(Boolean)
            .slice(0, 10)
        : [],

    weakAreas:
      Array.isArray(
        evaluation.weakAreas
      )
        ? evaluation.weakAreas
            .map(String)
            .filter(Boolean)
            .slice(0, 10)
        : [],

    recommendations:
      Array.isArray(
        evaluation.recommendations
      )
        ? evaluation.recommendations
            .map(String)
            .filter(Boolean)
            .slice(0, 10)
        : [],

    questionReviews: reviews,
    communicationMetrics: metrics,
  };
}

function calculateOverallScore(evaluation) {
  if (
    evaluation.overallScore !== null &&
    Number.isFinite(evaluation.overallScore)
  ) {
    return evaluation.overallScore;
  }

  const scores = [
    evaluation.technicalScore,
    evaluation.communicationScore,
    evaluation.confidenceScore,
    evaluation.relevanceScore,
    evaluation.problemSolvingScore,
  ].filter(
    (score) =>
      Number.isFinite(score)
  );

  if (!scores.length) {
    return null;
  }

  return Math.round(
    scores.reduce(
      (sum, score) =>
        sum + score,
      0
    ) / scores.length
  );
}

/**
 * Objective, server-owned deterministic fallback evaluation.
 * Does NOT return hardcoded scores; analyzes actual candidate answer text,
 * keyword presence from expectedTopics, answer completeness, and STAR indicators.
 */
function evaluateSingleAnswerDeterministically({ question, answer, role, type }) {
  const answerText = String(answer?.answer || "").trim();
  const wordCount = answerText ? answerText.split(/\s+/).length : 0;
  const expectedTopics = Array.isArray(question?.expectedTopics) ? question.expectedTopics : [];
  const questionId = String(question?.questionId || "");

  if (!answerText || wordCount === 0) {
    return {
      questionId,
      score: 0,
      whatWasGood: "No answer was recorded for this question.",
      whatWasMissing: expectedTopics.length
        ? `Expected discussion covering: ${expectedTopics.join(", ")}.`
        : "No response was submitted.",
      improvementSuggestion: "Formulate a response explaining core principles, specific examples, and trade-offs.",
      idealAnswerOutline: expectedTopics.length
        ? `Explain ${expectedTopics.slice(0, 3).join(", ")}, with production examples.`
        : "Provide a structured answer with clear examples.",
      weakSkillOrTopic: expectedTopics[0] || question?.category || "Fundamental concepts",
      clarityScore: 0,
      depthScore: 0,
      relevanceScore: 0,
    };
  }

  const answerLower = answerText.toLowerCase();

  // 1. Topic coverage
  const coveredTopics = expectedTopics.filter((topic) =>
    answerLower.includes(String(topic).toLowerCase().trim())
  );
  const missingTopics = expectedTopics.filter((topic) =>
    !answerLower.includes(String(topic).toLowerCase().trim())
  );
  const topicRatio = expectedTopics.length > 0 ? coveredTopics.length / expectedTopics.length : 0.6;

  // 2. Behavioral / STAR checks
  const hasActionVerbs = /(implemented|designed|built|resolved|led|architected|created|decided|debugged|prioritized|managed|spearheaded|refactored|optimized|deployed|investigated)/i.test(answerText);
  const hasSituationContext = /(during|when|project|challenge|task|deadline|incident|problem|issue|disagreement|client|production|team|outage|failure|release|system)/i.test(answerText);
  const hasOutcomeResults = /(result|outcome|improved|reduced|increased|delivered|percent|%|saved|latency|conversion|successfully|recovered|resolved)/i.test(answerText);
  const isBehavioral = question?.category === "behavioral" || type === "behavioral";

  // 3. Length & depth calibration
  let depthMultiplier = 0.7;
  if (wordCount >= 60) depthMultiplier = 1.0;
  else if (wordCount >= 35) depthMultiplier = 0.9;
  else if (wordCount >= 18) depthMultiplier = 0.8;
  else depthMultiplier = 0.55;

  let rawScore = 0;
  if (isBehavioral) {
    const starCount = [hasSituationContext, hasActionVerbs, hasOutcomeResults].filter(Boolean).length;
    rawScore = Math.round((starCount / 3) * 55 + depthMultiplier * 40);
  } else {
    rawScore = Math.round(topicRatio * 60 + depthMultiplier * 35);
  }

  const finalScore = Math.max(30, Math.min(95, rawScore));
  const clarity = Math.min(95, Math.round(depthMultiplier * 85 + (hasActionVerbs ? 10 : 0)));
  const relevance = Math.min(95, Math.round(topicRatio * 70 + (wordCount >= 20 ? 25 : 10)));
  const depth = Math.min(95, Math.round(depthMultiplier * 90));

  const whatWasGood = coveredTopics.length > 0
    ? `Accurately addressed key areas: ${coveredTopics.join(", ")}.`
    : wordCount >= 20
    ? "Good conversational flow and structure."
    : "Brief response addressing the core question.";

  const whatWasMissing = missingTopics.length > 0
    ? `Omitted key considerations: ${missingTopics.join(", ")}.`
    : !hasOutcomeResults && isBehavioral
    ? "Could emphasize measurable outcomes and quantifiable results."
    : "Could include deeper performance and edge-case considerations.";

  const improvementSuggestion = missingTopics.length > 0
    ? `Integrate ${missingTopics.slice(0, 2).join(" and ")} to demonstrate comprehensive domain depth.`
    : "Discuss operational trade-offs and alternative architectural approaches.";

  const idealAnswerOutline = expectedTopics.length > 0
    ? `1. Define the concept; 2. Detail ${expectedTopics.slice(0, 2).join(" and ")}; 3. Provide production edge-case handling.`
    : "1. State context clearly; 2. Outline specific actions taken; 3. Quantify final outcome.";

  const weakSkillOrTopic = missingTopics[0] || (finalScore < 70 ? (expectedTopics[0] || question?.category) : "");

  return {
    questionId,
    score: finalScore,
    whatWasGood,
    whatWasMissing,
    improvementSuggestion,
    idealAnswerOutline,
    weakSkillOrTopic,
    clarityScore: clarity,
    depthScore: depth,
    relevanceScore: relevance,
    starDetails: isBehavioral
      ? {
          hasSituation: hasSituationContext,
          hasAction: hasActionVerbs,
          hasOutcome: hasOutcomeResults,
        }
      : null,
  };
}

function deterministicEvaluationFallback({ type, targetRole, company, difficulty, questions = [], answers = [] }) {
  const commMetrics = computeCommunicationMetrics(answers);
  const answerMap = new Map(answers.map((a) => [String(a.questionId), a]));

  const questionReviews = questions.map((q) => {
    const ans = answerMap.get(String(q.questionId));
    return evaluateSingleAnswerDeterministically({
      question: q,
      answer: ans,
      role: targetRole,
      type,
    });
  });

  const scores = questionReviews.map((r) => r.score);
  const avgScore = scores.length
    ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
    : 70;

  const clarities = questionReviews.map((r) => r.clarityScore);
  const avgClarity = clarities.length
    ? Math.round(clarities.reduce((sum, s) => sum + s, 0) / clarities.length)
    : avgScore;

  const relevances = questionReviews.map((r) => r.relevanceScore);
  const avgRelevance = relevances.length
    ? Math.round(relevances.reduce((sum, s) => sum + s, 0) / relevances.length)
    : avgScore;

  const depths = questionReviews.map((r) => r.depthScore);
  const avgDepth = depths.length
    ? Math.round(depths.reduce((sum, s) => sum + s, 0) / depths.length)
    : avgScore;

  const weakSkills = [
    ...new Set(questionReviews.map((r) => r.weakSkillOrTopic).filter(Boolean)),
  ].slice(0, 5);

  const strengths = [];
  if (avgScore >= 75) strengths.push("Strong structural communication and clear technical explanations.");
  if (avgRelevance >= 75) strengths.push("High relevance directly addressing prompt core requirements.");
  if (avgDepth >= 75) strengths.push("Comprehensive conceptual depth with appropriate technical terminology.");
  if (strengths.length === 0) strengths.push("Completed all interview turns with structured conversational flow.");

  const weakAreas = weakSkills.length > 0
    ? weakSkills.map((w) => `Deepen architectural understanding of ${w}.`)
    : ["Elaborate on production failure modes and trade-off considerations."];

  const recommendations = [
    ...weakSkills.map((w) => `Review ${w} documentation and complete targeted practice sessions.`),
    "Practice speaking to concrete metrics and quantitative outcomes.",
  ].slice(0, 4);

  const commScore = commMetrics.fluencyScore !== null && Number.isFinite(commMetrics.fluencyScore)
    ? Math.round((commMetrics.fluencyScore + commMetrics.clarityScore) / 2)
    : avgClarity;

  return {
    technicalScore: avgDepth,
    communicationScore: commScore,
    confidenceScore: Math.min(95, Math.round(avgScore * 0.95 + 4)),
    relevanceScore: avgRelevance,
    problemSolvingScore: Math.min(95, Math.round(avgScore * 0.9 + 7)),
    overallScore: avgScore,
    summary: `Candidate demonstrated ${avgScore >= 75 ? "strong" : "developing"} interview readiness for the ${targetRole || "target"} position across ${questions.length} evaluated questions.`,
    strengths,
    weakAreas,
    recommendations,
    questionReviews,
    communicationMetrics: commMetrics,
  };
}

class InterviewEvaluationService {
  constructor({
    llm = llmService,
  } = {}) {
    this.llm = llm;
  }

  async evaluate({
    type,
    targetRole,
    company,
    difficulty,
    questions = [],
    answers = [],
  }) {
    if (!Array.isArray(questions)) {
      throw new TypeError(
        "questions must be an array."
      );
    }

    if (!Array.isArray(answers)) {
      throw new TypeError(
        "answers must be an array."
      );
    }

    if (!questions.length) {
      throw new Error(
        "At least one interview question is required."
      );
    }

    const answerMap = new Map(
      answers.map((answer) => [
        String(answer.questionId),
        answer,
      ])
    );

    const interviewData =
      questions.map((question) => {
        const answer =
          answerMap.get(
            String(question.questionId)
          );

        return {
          questionId:
            question.questionId,

          question:
            question.question,

          category:
            question.category,

          expectedTopics:
            question.expectedTopics || [],

          answer:
            answer?.answer || "",

          timeTakenSeconds:
            answer?.timeTakenSeconds ??
            null,
        };
      });

    const prompt = `
You are the Interview Evaluation Engine for CareerForge AI.

Evaluate the candidate's interview performance using ONLY the interview data provided below.

Interview type: ${type || "mixed"}
Target role: ${targetRole || "Not specified"}
Company: ${company || "Not specified"}
Difficulty: ${difficulty || "medium"}

INTERVIEW DATA:
${JSON.stringify(
  interviewData,
  null,
  2
)}

Evaluate:
1. Overall dimensions (0-100): technicalScore, communicationScore, confidenceScore, relevanceScore, problemSolvingScore, overallScore.
2. Per-question review (questionReviews array): for each question, provide score (0-100), whatWasGood, whatWasMissing, improvementSuggestion, idealAnswerOutline, weakSkillOrTopic.
3. Session summary, strengths, weakAreas, recommendations.

Important:
- Do NOT invent candidate experience.
- Judge ONLY the submitted answers.
- If an answer is blank/missing, score it 0.
- For technical questions: evaluate technical correctness and expected topic coverage.
- For behavioral questions: evaluate STAR structure, specificity, ownership, and communication clarity.

Return ONLY valid JSON in exactly this structure:
{
  "technicalScore": 0,
  "communicationScore": 0,
  "confidenceScore": 0,
  "relevanceScore": 0,
  "problemSolvingScore": 0,
  "overallScore": 0,
  "summary": "",
  "strengths": [],
  "weakAreas": [],
  "recommendations": [],
  "questionReviews": [
    {
      "questionId": "string",
      "score": 0,
      "whatWasGood": "",
      "whatWasMissing": "",
      "improvementSuggestion": "",
      "idealAnswerOutline": "",
      "weakSkillOrTopic": ""
    }
  ]
}
`;

    const commMetrics = computeCommunicationMetrics(answers);

    try {
      const client =
        this.llm?.getClient ? this.llm.getClient() : null;

      if (!client) {
        return deterministicEvaluationFallback({
          type,
          targetRole,
          company,
          difficulty,
          questions,
          answers,
        });
      }

      const response =
        await client.invoke([
          {
            role: "system",
            content:
              "You are a precise interview evaluation engine. Return valid JSON only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ]);

      const text =
        extractText(response);

      const parsed =
        parseEvaluation(text);

      const normalized =
        normalizeEvaluation(
          parsed,
          commMetrics
        );

      normalized.overallScore =
        calculateOverallScore(
          normalized
        );

      // If LLM did not return questionReviews, supplement with deterministic question reviews
      if (!normalized.questionReviews || !normalized.questionReviews.length) {
        const fallback = deterministicEvaluationFallback({
          type,
          targetRole,
          company,
          difficulty,
          questions,
          answers,
        });
        normalized.questionReviews = fallback.questionReviews;
      }

      return normalized;
    } catch (err) {
      console.warn("AI Interview evaluation fallback triggered:", err.message);
      return deterministicEvaluationFallback({
        type,
        targetRole,
        company,
        difficulty,
        questions,
        answers,
      });
    }
  }
}

module.exports = {
  InterviewEvaluationService,

  interviewEvaluationService:
    new InterviewEvaluationService(),

  normalizeEvaluation,
  calculateOverallScore,
  evaluateSingleAnswerDeterministically,
  deterministicEvaluationFallback,
  computeCommunicationMetrics,
};