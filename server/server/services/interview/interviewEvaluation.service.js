"use strict";

const llmService = require("../../ai/llm/llm");
const { aiEngine } = require("../../ai/services/aiEngine");
const { analyzeFillerWords } = require("../communication/communicationScenarios");

/**
 * Evaluates written response surface metrics cleanly from submitted text only.
 * Explicitly does NOT claim microphone audio or vocal tone analysis.
 */
function invokeLlmWithTimeout(client, messages, timeoutMs = 8000) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error("AI request timed out")), timeoutMs);
    timerId.unref?.();
  });
  return Promise.race([
    client.invoke(messages),
    timeoutPromise,
  ]).finally(() => {
    if (timerId) clearTimeout(timerId);
  });
}

async function generateEvaluationText(llm, messages, requestPath = "interview/evaluate") {
  if (llm === llmService && aiEngine && typeof aiEngine.generate === "function") {
    return aiEngine.generate(messages, {
      temperature: 0.25,
      maxPromptTokens: 2800,
      maxTokens: 1200,
      timeoutMs: 15000,
      modelKwargs: { reasoning: { effort: "low" } },
      requestPath,
    });
  }
  const client = llm?.getClient ? llm.getClient() : null;
  if (!client) return null;
  const res = await invokeLlmWithTimeout(client, messages, 8000);
  return extractText(res);
}

function computeCommunicationMetrics(answers = []) {
  const allText = answers
    .map((a) => String(a?.answer || "").trim())
    .filter(Boolean)
    .join(" ");
  const fillerWords =
    typeof analyzeFillerWords === "function" ? analyzeFillerWords(allText) : [];
  const fillerWordCount = fillerWords.reduce((sum, item) => {
    const match = item.match(/\((\d+)x\)/);
    return sum + (match ? parseInt(match[1], 10) : 1);
  }, 0);

  const wordCount = allText.split(/\s+/).filter(Boolean).length;
  const fluencyPenalty = Math.min(30, fillerWordCount * 4);
  const fluencyScore =
    wordCount === 0
      ? 0
      : Math.max(
          35,
          Math.min(95, 85 - fluencyPenalty + (wordCount >= 80 ? 5 : 0))
        );
  const clarityScore =
    wordCount === 0
      ? 0
      : wordCount < 20
      ? 55
      : Math.max(40, Math.min(95, 82 - Math.floor(fillerWordCount * 2.5)));

  return {
    fillerWords,
    fillerWordCount,
    fluencyScore,
    clarityScore,
    wordCount,
    measurementBasis: "written_text_analysis",
    audioVoiceAnalyzed: false,
  };
}

function extractText(response) {
  if (!response) return "";
  if (typeof response.content === "string") return response.content;
  if (Array.isArray(response.content)) {
    return response.content
      .map((item) => (typeof item === "string" ? item : item?.text || ""))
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
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI returned an invalid interview evaluation.");
  }
}

function clampScore(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(100, Math.round(number)));
}

function toStringList(value, max = 6) {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .slice(0, max);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function normalizeQuestionReview(raw = {}) {
  const score = clampScore(raw.score) ?? 0;
  const strengths = toStringList(raw.strengths || raw.whatWasGood, 5);
  const weaknesses = toStringList(raw.weaknesses || raw.whatWasMissing, 5);
  const missingConcepts = toStringList(raw.missingConcepts, 6);
  const learningRecommendations = toStringList(
    raw.learningRecommendations || raw.improvementSuggestion,
    4
  );

  const technicalCorrectnessScore =
    clampScore(raw.technicalCorrectnessScore ?? raw.criteriaScores?.technicalCorrectness) ??
    clampScore(raw.depthScore) ??
    score;
  const relevanceScore =
    clampScore(raw.relevanceScore ?? raw.criteriaScores?.relevance) ?? score;
  const conceptualUnderstandingScore =
    clampScore(raw.conceptualUnderstandingScore ?? raw.criteriaScores?.conceptualUnderstanding) ??
    clampScore(raw.depthScore) ??
    score;
  const communicationClarityScore =
    clampScore(raw.communicationClarityScore ?? raw.criteriaScores?.communicationClarity) ??
    clampScore(raw.clarityScore) ??
    score;
  const explanationQualityScore =
    clampScore(raw.explanationQualityScore ?? raw.criteriaScores?.explanationQuality) ??
    clampScore(raw.clarityScore) ??
    score;
  const problemSolvingScore =
    clampScore(raw.problemSolvingScore ?? raw.criteriaScores?.problemSolving) ??
    score;

  const whatWasGood =
    String(raw.whatWasGood || strengths[0] || "").trim() ||
    "Addressed parts of the prompt.";
  const whatWasMissing =
    String(raw.whatWasMissing || weaknesses[0] || "").trim() ||
    (missingConcepts.length > 0
      ? `Expand coverage of: ${missingConcepts.join(", ")}.`
      : "Could include deeper edge-case and trade-off analysis.");
  const suggestedImprovedAnswer =
    String(raw.suggestedImprovedAnswer || raw.idealAnswerOutline || "").trim() ||
    "Define core principles clearly, address production trade-offs, and cite measurable outcomes.";
  const improvementSuggestion =
    String(
      raw.improvementSuggestion || learningRecommendations[0] || ""
    ).trim() || "Detail concrete examples and edge-case reasoning.";
  const evaluationExplanation =
    String(raw.evaluationExplanation || "").trim() ||
    `${whatWasGood} ${whatWasMissing}`.trim();

  return {
    questionId: String(raw.questionId || "").trim(),
    category: String(raw.category || "").trim(),
    difficulty: String(raw.difficulty || "").trim(),
    skillTags: toStringList(raw.skillTags, 5),
    score,
    whatWasGood,
    whatWasMissing,
    improvementSuggestion,
    idealAnswerOutline: suggestedImprovedAnswer,
    suggestedImprovedAnswer,
    evaluationExplanation,
    strengths: strengths.length ? strengths : [whatWasGood],
    weaknesses: weaknesses.length ? weaknesses : [whatWasMissing],
    missingConcepts,
    learningRecommendations: learningRecommendations.length
      ? learningRecommendations
      : [improvementSuggestion],
    weakSkillOrTopic: String(raw.weakSkillOrTopic || missingConcepts[0] || "").trim(),
    clarityScore: communicationClarityScore,
    depthScore: conceptualUnderstandingScore,
    relevanceScore,
    criteriaScores: {
      technicalCorrectness: technicalCorrectnessScore,
      relevance: relevanceScore,
      conceptualUnderstanding: conceptualUnderstandingScore,
      communicationClarity: communicationClarityScore,
      explanationQuality: explanationQualityScore,
      problemSolving: problemSolvingScore,
    },
    starDetails: raw.starDetails || null,
  };
}

function buildCategoryScores(questions = [], questionReviews = []) {
  const reviewMap = new Map(
    questionReviews.map((r) => [String(r.questionId), r])
  );
  const buckets = {};
  questions.forEach((q, idx) => {
    const rev = reviewMap.get(String(q.questionId)) || questionReviews[idx];
    const cat = String(q.category || rev?.category || "technical").toLowerCase();
    if (!rev || !Number.isFinite(rev.score)) return;
    if (!buckets[cat]) buckets[cat] = [];
    buckets[cat].push(rev.score);
  });

  const out = {};
  for (const [cat, scores] of Object.entries(buckets)) {
    out[cat] = {
      count: scores.length,
      averageScore: Math.round(scores.reduce((s, n) => s + n, 0) / scores.length),
    };
  }
  return out;
}

function recommendNextInterviewConfig({
  type,
  targetRole,
  difficulty,
  overallScore,
  weakestAreas = [],
}) {
  const numericScore = Number(overallScore);
  let nextDifficulty = difficulty || "medium";
  let nextFocus = weakestAreas[0] || "";
  let reason = "";

  if (Number.isFinite(numericScore)) {
    if (numericScore >= 82) {
      nextDifficulty = difficulty === "easy" ? "medium" : "hard";
      reason = `Strong ${numericScore}% session indicates readiness for ${nextDifficulty} complexity.`;
    } else if (numericScore < 62) {
      nextDifficulty = difficulty === "hard" ? "medium" : "easy";
      reason = `Score of ${numericScore}% highlights foundational gaps to strengthen before escalating.`;
    } else {
      reason = `Steady ${numericScore}% performance supports targeted drill on ${nextFocus || "core trade-offs"}.`;
    }
  } else {
    reason = "Continue targeted mock rounds calibrated to your weak topics.";
  }

  return {
    type: nextFocus && type === "hr" ? "technical" : type || "technical",
    targetRole: targetRole || "Software Engineer",
    difficulty: nextDifficulty,
    specialization: nextFocus,
    reason,
  };
}

function normalizeEvaluation(raw, commMetrics = null, questions = []) {
  const evaluation = raw || {};
  const reviews = Array.isArray(evaluation.questionReviews)
    ? evaluation.questionReviews.map((rev, idx) =>
        normalizeQuestionReview({
          ...rev,
          category: rev.category || questions[idx]?.category,
          difficulty: rev.difficulty || questions[idx]?.difficulty,
          skillTags:
            rev.skillTags || questions[idx]?.expectedTopics || questions[idx]?.skillTags,
        })
      )
    : [];

  const metrics = evaluation.communicationMetrics || commMetrics || {
    fillerWords: [],
    fillerWordCount: 0,
    fluencyScore: null,
    clarityScore: null,
    measurementBasis: "written_text_analysis",
    audioVoiceAnalyzed: false,
  };

  const avgCriterion = (key) => {
    const vals = reviews
      .map((r) => r.criteriaScores?.[key])
      .filter((v) => Number.isFinite(v));
    if (!vals.length) return null;
    return Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
  };

  const technicalCorrectnessScore =
    clampScore(evaluation.technicalCorrectnessScore) ??
    clampScore(evaluation.technicalScore) ??
    avgCriterion("technicalCorrectness");
  const conceptualUnderstandingScore =
    clampScore(evaluation.conceptualUnderstandingScore) ??
    avgCriterion("conceptualUnderstanding") ??
    technicalCorrectnessScore;
  const communicationClarityScore =
    clampScore(evaluation.communicationClarityScore) ??
    clampScore(evaluation.communicationScore) ??
    avgCriterion("communicationClarity") ??
    clampScore(metrics.clarityScore);
  const explanationQualityScore =
    clampScore(evaluation.explanationQualityScore) ??
    avgCriterion("explanationQuality") ??
    communicationClarityScore;
  const relevanceScore =
    clampScore(evaluation.relevanceScore) ?? avgCriterion("relevance");
  const problemSolvingScore =
    clampScore(evaluation.problemSolvingScore) ??
    avgCriterion("problemSolving");

  const commScore =
    clampScore(evaluation.communicationScore) ?? communicationClarityScore;

  const missingConcepts = Array.from(
    new Set([
      ...toStringList(evaluation.missingConcepts, 12),
      ...reviews.flatMap((r) => r.missingConcepts || []),
    ])
  ).slice(0, 10);

  const repeatedMistakes = Array.from(
    new Set([
      ...toStringList(evaluation.repeatedMistakes, 8),
      ...reviews
        .filter((r) => r.score < 65 && r.weakSkillOrTopic)
        .map((r) => r.weakSkillOrTopic),
    ])
  ).slice(0, 6);

  const categoryScores =
    evaluation.categoryScores && Object.keys(evaluation.categoryScores).length > 0
      ? evaluation.categoryScores
      : buildCategoryScores(questions, reviews);

  const strengths = toStringList(evaluation.strengths, 10);
  const weakAreas = toStringList(evaluation.weakAreas, 10);
  const recommendations = toStringList(evaluation.recommendations, 10);

  const improvedSampleAnswers = reviews
    .filter((r) => r.suggestedImprovedAnswer)
    .map((r) => ({
      questionId: r.questionId,
      suggestedImprovedAnswer: r.suggestedImprovedAnswer,
      score: r.score,
    }));

  return {
    technicalScore:
      clampScore(evaluation.technicalScore) ?? technicalCorrectnessScore,
    communicationScore: commScore,
    confidenceScore:
      clampScore(evaluation.confidenceScore) ?? communicationClarityScore,
    relevanceScore,
    problemSolvingScore,
    technicalCorrectnessScore,
    conceptualUnderstandingScore,
    communicationClarityScore,
    explanationQualityScore,
    overallScore: clampScore(evaluation.overallScore),
    summary: String(evaluation.summary || "").trim(),
    strengths,
    weakAreas,
    strongestAreas: toStringList(evaluation.strongestAreas, 6).length
      ? toStringList(evaluation.strongestAreas, 6)
      : strengths.slice(0, 3),
    weakestAreas: toStringList(evaluation.weakestAreas, 6).length
      ? toStringList(evaluation.weakestAreas, 6)
      : weakAreas.slice(0, 3),
    repeatedMistakes,
    missingConcepts,
    improvedSampleAnswers,
    categoryScores,
    recommendations,
    questionReviews: reviews,
    communicationMetrics: metrics,
    evaluationMetadata: evaluation.evaluationMetadata || {
      evaluationSource: "deterministic_fallback",
      isAiEstimate: false,
      audioVoiceAnalyzed: false,
      clarityBasis: "written_structure_and_completeness",
    },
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
    evaluation.technicalCorrectnessScore ?? evaluation.technicalScore,
    evaluation.relevanceScore,
    evaluation.conceptualUnderstandingScore,
    evaluation.communicationClarityScore ?? evaluation.communicationScore,
    evaluation.explanationQualityScore,
    evaluation.problemSolvingScore,
  ].filter((score) => Number.isFinite(score));

  if (!scores.length) return null;
  return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
}

/**
 * Objective deterministic fallback evaluator analyzing written text structure,
 * expected topic coverage, STAR presence (for behavioral/HR), and clarity.
 * Never claims vocal tone or confidence biometrics.
 */
function evaluateSingleAnswerDeterministically({ question, answer, role, type }) {
  const answerText = String(answer?.answer || "").trim();
  const wordCount = answerText ? answerText.split(/\s+/).filter(Boolean).length : 0;
  const expectedTopics = Array.isArray(question?.expectedTopics)
    ? question.expectedTopics
    : [];
  const questionId = String(question?.questionId || "");
  const category = String(question?.category || type || "technical");

  if (!answerText || wordCount === 0) {
    return normalizeQuestionReview({
      questionId,
      category,
      difficulty: question?.difficulty,
      skillTags: expectedTopics,
      score: 0,
      whatWasGood: "No answer was recorded for this question.",
      whatWasMissing: expectedTopics.length
        ? `Expected discussion covering: ${expectedTopics.join(", ")}.`
        : "No response was submitted.",
      missingConcepts: expectedTopics,
      strengths: [],
      weaknesses: ["No response submitted."],
      improvementSuggestion:
        "Formulate a response explaining core principles, concrete examples, and trade-offs.",
      suggestedImprovedAnswer: expectedTopics.length
        ? `Define the concept clearly, walk through ${expectedTopics.slice(0, 3).join(", ")}, and illustrate with a concrete ${role || "engineering"} scenario.`
        : "Provide a structured answer with clear mechanism, reasoning, and measurable impact.",
      evaluationExplanation:
        "Scored 0 because the submitted answer was empty.",
      learningRecommendations: expectedTopics.slice(0, 3).map((t) => `Study ${t}`),
      weakSkillOrTopic: expectedTopics[0] || category || "Fundamental concepts",
      clarityScore: 0,
      depthScore: 0,
      relevanceScore: 0,
      criteriaScores: {
        technicalCorrectness: 0,
        relevance: 0,
        conceptualUnderstanding: 0,
        communicationClarity: 0,
        explanationQuality: 0,
        problemSolving: 0,
      },
    });
  }

  const answerLower = answerText.toLowerCase();
  const coveredTopics = expectedTopics.filter((topic) =>
    answerLower.includes(String(topic).toLowerCase().trim())
  );
  const missingTopics = expectedTopics.filter(
    (topic) => !answerLower.includes(String(topic).toLowerCase().trim())
  );
  const topicRatio =
    expectedTopics.length > 0 ? coveredTopics.length / expectedTopics.length : 0.6;

  const hasActionVerbs =
    /(implemented|designed|built|resolved|led|architected|created|decided|debugged|prioritized|managed|spearheaded|refactored|optimized|deployed|investigated)/i.test(
      answerText
    );
  const hasSituationContext =
    /(during|when|project|challenge|task|deadline|incident|problem|issue|disagreement|client|production|team|outage|failure|release|system)/i.test(
      answerText
    );
  const hasOutcomeResults =
    /(result|outcome|improved|reduced|increased|delivered|percent|%|saved|latency|conversion|successfully|recovered|resolved)/i.test(
      answerText
    );
  const hasReasoningMarkers =
    /(because|therefore|trade-?off|complexity|O\(|latency|consistency|bottleneck|instead of|compared to|however|consequently)/i.test(
      answerText
    );
  const isBehavioral = category === "behavioral" || type === "behavioral";

  let depthMultiplier = 0.7;
  if (wordCount >= 60) depthMultiplier = 1.0;
  else if (wordCount >= 35) depthMultiplier = 0.9;
  else if (wordCount >= 18) depthMultiplier = 0.8;
  else depthMultiplier = 0.55;

  let rawScore = 0;
  if (isBehavioral) {
    const starCount = [
      hasSituationContext,
      hasActionVerbs,
      hasOutcomeResults,
    ].filter(Boolean).length;
    rawScore = Math.round((starCount / 3) * 55 + depthMultiplier * 40);
  } else {
    rawScore = Math.round(
      topicRatio * 55 + depthMultiplier * 30 + (hasReasoningMarkers ? 10 : 0)
    );
  }

  const finalScore = Math.max(25, Math.min(95, rawScore));
  const clarity = Math.min(
    95,
    Math.round(depthMultiplier * 85 + (hasActionVerbs ? 10 : 0))
  );
  const relevance = Math.min(
    95,
    Math.round(topicRatio * 70 + (wordCount >= 20 ? 25 : 10))
  );
  const depth = Math.min(95, Math.round(depthMultiplier * 88 + (hasReasoningMarkers ? 6 : 0)));
  const technicalCorrectness = isBehavioral
    ? relevance
    : Math.min(95, Math.round(topicRatio * 65 + depthMultiplier * 28));
  const explanationQuality = Math.min(
    95,
    Math.round(depthMultiplier * 75 + (hasReasoningMarkers ? 15 : 5))
  );
  const problemSolving = Math.min(
    95,
    Math.round(finalScore * 0.9 + (hasReasoningMarkers ? 8 : 3))
  );

  const strengths = [];
  if (coveredTopics.length > 0) {
    strengths.push(`Accurately addressed key areas: ${coveredTopics.join(", ")}.`);
  }
  if (hasReasoningMarkers) {
    strengths.push("Included explicit architectural or problem-solving reasoning.");
  }
  if (wordCount >= 35) {
    strengths.push("Provided structured narrative length with concrete details.");
  }
  if (!strengths.length) {
    strengths.push("Submitted a direct response addressing the prompt.");
  }

  const weaknesses = [];
  if (missingTopics.length > 0) {
    weaknesses.push(`Did not cover: ${missingTopics.join(", ")}.`);
  }
  if (isBehavioral && !hasOutcomeResults) {
    weaknesses.push("Missing quantifiable results or measurable business/team impact.");
  } else if (!hasReasoningMarkers && !isBehavioral) {
    weaknesses.push("Could justify engineering trade-offs and edge cases explicitly.");
  }
  if (wordCount < 25) {
    weaknesses.push("Explanation is brief and needs deeper walkthrough.");
  }

  const whatWasGood = strengths[0];
  const whatWasMissing =
    weaknesses[0] || "Could include deeper edge-case considerations.";
  const improvementSuggestion =
    missingTopics.length > 0
      ? `Incorporate ${missingTopics.slice(0, 2).join(" and ")} and explain operational trade-offs.`
      : "Quantify impact or analyze failure modes and time/space trade-offs explicitly.";

  const suggestedImprovedAnswer =
    expectedTopics.length > 0
      ? `1. Define core objective; 2. Explain how ${expectedTopics.slice(0, 3).join(", ")} interact in production; 3. Contrast trade-offs and edge cases.`
      : "1. Frame the exact problem context; 2. Detail individual actions and technical reasoning; 3. Quantify the verified outcome.";

  const weakSkillOrTopic =
    missingTopics[0] ||
    (finalScore < 70 ? expectedTopics[0] || category : "");

  return normalizeQuestionReview({
    questionId,
    category,
    difficulty: question?.difficulty,
    skillTags: expectedTopics,
    score: finalScore,
    whatWasGood,
    whatWasMissing,
    strengths,
    weaknesses,
    missingConcepts: missingTopics,
    evaluationExplanation: `Evaluated via deterministic rubric (${wordCount} words, ${coveredTopics.length}/${expectedTopics.length || 1} expected concepts matched).`,
    improvementSuggestion,
    suggestedImprovedAnswer,
    idealAnswerOutline: suggestedImprovedAnswer,
    learningRecommendations:
      missingTopics.length > 0
        ? missingTopics.slice(0, 3).map((t) => `Review and practice ${t}`)
        : [improvementSuggestion],
    weakSkillOrTopic,
    clarityScore: clarity,
    depthScore: depth,
    relevanceScore: relevance,
    criteriaScores: {
      technicalCorrectness,
      relevance,
      conceptualUnderstanding: depth,
      communicationClarity: clarity,
      explanationQuality,
      problemSolving,
    },
    starDetails: isBehavioral
      ? {
          hasSituation: hasSituationContext,
          hasAction: hasActionVerbs,
          hasOutcome: hasOutcomeResults,
        }
      : null,
  });
}

function deterministicEvaluationFallback({
  type,
  targetRole,
  company,
  difficulty,
  questions = [],
  answers = [],
}) {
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

  const avgField = (extractor, fallback = 0) => {
    const vals = questionReviews
      .map(extractor)
      .filter((n) => Number.isFinite(n));
    if (!vals.length) return fallback;
    return Math.round(vals.reduce((s, n) => s + n, 0) / vals.length);
  };

  const avgScore = avgField((r) => r.score, 0);
  const avgTech = avgField((r) => r.criteriaScores?.technicalCorrectness, avgScore);
  const avgConcept = avgField(
    (r) => r.criteriaScores?.conceptualUnderstanding,
    avgScore
  );
  const avgClarity = avgField(
    (r) => r.criteriaScores?.communicationClarity,
    avgScore
  );
  const avgExplanation = avgField(
    (r) => r.criteriaScores?.explanationQuality,
    avgScore
  );
  const avgRelevance = avgField((r) => r.criteriaScores?.relevance, avgScore);
  const avgProblemSolving = avgField(
    (r) => r.criteriaScores?.problemSolving,
    avgScore
  );

  const weakSkills = [
    ...new Set(questionReviews.map((r) => r.weakSkillOrTopic).filter(Boolean)),
  ].slice(0, 5);
  const missingConcepts = [
    ...new Set(questionReviews.flatMap((r) => r.missingConcepts || [])),
  ].slice(0, 8);

  const strengths = [];
  if (avgScore >= 75) {
    strengths.push("Strong structural communication and solid technical alignment.");
  }
  if (avgRelevance >= 75) {
    strengths.push("High prompt relevance across evaluated responses.");
  }
  if (avgConcept >= 75) {
    strengths.push("Solid conceptual coverage of expected domain terminology.");
  }
  if (strengths.length === 0) {
    strengths.push("Completed the interview session with structured written answers.");
  }

  const weakAreas =
    weakSkills.length > 0
      ? weakSkills
      : ["Elaborate on production failure modes and trade-off comparisons."];

  const recommendations = [
    ...weakSkills.map(
      (w) => `Practice explaining ${w} with concrete production examples and trade-offs.`
    ),
    "Structure responses with clear definitions, reasoning, and verifiable outcomes.",
  ].slice(0, 4);

  const commScore =
    commMetrics.clarityScore > 0 ? Math.round((commMetrics.clarityScore + avgClarity) / 2) : avgClarity;

  const recommendedNextInterview = recommendNextInterviewConfig({
    type,
    targetRole,
    difficulty,
    overallScore: avgScore,
    weakestAreas: weakSkills,
  });

  return {
    technicalScore: avgTech,
    communicationScore: commScore,
    confidenceScore: avgClarity,
    relevanceScore: avgRelevance,
    problemSolvingScore: avgProblemSolving,
    technicalCorrectnessScore: avgTech,
    conceptualUnderstandingScore: avgConcept,
    communicationClarityScore: commScore,
    explanationQualityScore: avgExplanation,
    overallScore: avgScore,
    summary: `Deterministic evaluation (AI provider unavailable/bypassed) for ${targetRole || "target role"}: ${avgScore}% overall across ${questions.length} question(s). Scores reflect written concept coverage and response completeness, without voice biometrics.`,
    strengths,
    weakAreas,
    strongestAreas: strengths.slice(0, 3),
    weakestAreas: weakAreas.slice(0, 3),
    repeatedMistakes: weakSkills.slice(0, 4),
    missingConcepts,
    improvedSampleAnswers: questionReviews.map((r) => ({
      questionId: r.questionId,
      suggestedImprovedAnswer: r.suggestedImprovedAnswer,
      score: r.score,
    })),
    categoryScores: buildCategoryScores(questions, questionReviews),
    recommendations,
    questionReviews,
    recommendedNextInterview,
    communicationMetrics: commMetrics,
    evaluationMetadata: {
      evaluationSource: "deterministic_fallback",
      isAiEstimate: false,
      audioVoiceAnalyzed: false,
      clarityBasis: "written_structure_and_completeness",
    },
  };
}

class InterviewEvaluationService {
  constructor({ llm = llmService } = {}) {
    this.llm = llm;
  }

  /**
   * Evaluate a single submitted turn immediately (AI when configured, deterministic fallback otherwise)
   * to power live turn feedback and adaptive next-question selection.
   */
  async evaluateSingleTurn({
    question,
    answer,
    targetRole = "Software Engineer",
    type = "technical",
    difficulty = "medium",
    experienceLevel = "mid",
  }) {
    if (!question) {
      throw new Error("question is required for turn evaluation.");
    }

    const answerText = String(answer?.answer || "").trim();
    const deterministicReview = evaluateSingleAnswerDeterministically({
      question,
      answer: { answer: answerText },
      role: targetRole,
      type,
    });

    if (!answerText) {
      return {
        ...deterministicReview,
        evaluationMetadata: {
          evaluationSource: "deterministic_fallback",
          isAiEstimate: false,
          audioVoiceAnalyzed: false,
          clarityBasis: "written_structure_and_completeness",
        },
      };
    }

    const hasProvider =
      this.llm === llmService || Boolean(this.llm?.getClient && this.llm.getClient());
    if (!hasProvider) {
      return {
        ...deterministicReview,
        evaluationMetadata: {
          evaluationSource: "deterministic_fallback",
          isAiEstimate: false,
          audioVoiceAnalyzed: false,
          clarityBasis: "written_structure_and_completeness",
        },
      };
    }

    const prompt = `Evaluate this single interview answer strictly from the text provided.
Role: ${targetRole} (${experienceLevel}), Category: ${question.category || type}, Difficulty: ${question.difficulty || difficulty}
Question: ${question.question}
Expected Concepts: ${(question.expectedTopics || []).join(", ") || "General domain principles"}
Submitted Answer: ${answerText}

Score 0-100 across:
- technicalCorrectness, relevance, conceptualUnderstanding, communicationClarity, explanationQuality, problemSolving, overall score.
Do NOT invent candidate experience or claim audio/voice analysis.
Return ONLY valid JSON:
{
  "questionId": "${String(question.questionId || "")}",
  "score": 0,
  "criteriaScores": {
    "technicalCorrectness": 0,
    "relevance": 0,
    "conceptualUnderstanding": 0,
    "communicationClarity": 0,
    "explanationQuality": 0,
    "problemSolving": 0
  },
  "strengths": [""],
  "weaknesses": [""],
  "missingConcepts": [""],
  "evaluationExplanation": "",
  "suggestedImprovedAnswer": "",
  "learningRecommendations": [""],
  "weakSkillOrTopic": ""
}`;

    try {
      const rawText = await generateEvaluationText(
        this.llm,
        [
          {
            role: "system",
            content:
              "You are a precise interview evaluator. Return valid JSON only. Evaluate written answers strictly without inventing experience or claiming vocal tone analysis.",
          },
          { role: "user", content: prompt },
        ],
        "interview/evaluate-turn"
      );
      if (!rawText) throw new Error("Empty evaluation response.");
      const parsed = parseEvaluation(rawText);
      const normalized = normalizeQuestionReview({
        ...parsed,
        questionId: parsed.questionId || question.questionId,
        category: question.category,
        difficulty: question.difficulty,
        skillTags: question.expectedTopics,
      });
      return {
        ...normalized,
        evaluationMetadata: {
          evaluationSource: "ai",
          isAiEstimate: true,
          audioVoiceAnalyzed: false,
          clarityBasis: "written_structure_and_completeness",
        },
      };
    } catch (_) {
      return {
        ...deterministicReview,
        evaluationMetadata: {
          evaluationSource: "deterministic_fallback",
          isAiEstimate: false,
          audioVoiceAnalyzed: false,
          clarityBasis: "written_structure_and_completeness",
        },
      };
    }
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
      throw new TypeError("questions must be an array.");
    }
    if (!Array.isArray(answers)) {
      throw new TypeError("answers must be an array.");
    }
    if (!questions.length) {
      throw new Error("At least one interview question is required.");
    }

    const answerMap = new Map(
      answers.map((answer) => [String(answer.questionId), answer])
    );

    const interviewData = questions.map((question) => {
      const answer = answerMap.get(String(question.questionId));
      return {
        questionId: question.questionId,
        question: question.question,
        category: question.category,
        difficulty: question.difficulty,
        expectedTopics: question.expectedTopics || [],
        answer: answer?.answer || "",
        timeTakenSeconds: answer?.timeTakenSeconds ?? null,
      };
    });

    const commMetrics = computeCommunicationMetrics(answers);

    const prompt = `You are the Interview Evaluation Engine for CareerForge AI.

Evaluate the candidate's interview performance using ONLY the submitted written answers below.

Interview type: ${type || "mixed"}
Target role: ${targetRole || "Not specified"}
Company: ${company || "Not specified"}
Difficulty: ${difficulty || "medium"}

INTERVIEW DATA:
${JSON.stringify(interviewData, null, 2)}

Score 0-100 using these 6 structured criteria:
1. technicalCorrectnessScore
2. relevanceScore
3. conceptualUnderstandingScore
4. communicationClarityScore (written clarity only; do NOT claim vocal tone or confidence sensing)
5. explanationQualityScore
6. problemSolvingScore

Also return:
- overallScore, technicalScore, communicationScore, confidenceScore (clamped 0-100 representing written decisiveness/structure)
- summary, strengths, weakAreas, repeatedMistakes, missingConcepts, recommendations
- questionReviews array with: questionId, score, criteriaScores, strengths, weaknesses, missingConcepts, evaluationExplanation, whatWasGood, whatWasMissing, improvementSuggestion, suggestedImprovedAnswer, idealAnswerOutline, learningRecommendations, weakSkillOrTopic

Return ONLY valid JSON:
{
  "technicalScore": 0,
  "communicationScore": 0,
  "confidenceScore": 0,
  "relevanceScore": 0,
  "problemSolvingScore": 0,
  "technicalCorrectnessScore": 0,
  "conceptualUnderstandingScore": 0,
  "communicationClarityScore": 0,
  "explanationQualityScore": 0,
  "overallScore": 0,
  "summary": "",
  "strengths": [],
  "weakAreas": [],
  "repeatedMistakes": [],
  "missingConcepts": [],
  "recommendations": [],
  "questionReviews": []
}`;

    try {
      const hasProvider =
        this.llm === llmService || Boolean(this.llm?.getClient && this.llm.getClient());
      if (!hasProvider) {
        return deterministicEvaluationFallback({
          type,
          targetRole,
          company,
          difficulty,
          questions,
          answers,
        });
      }

      const rawText = await generateEvaluationText(
        this.llm,
        [
          {
            role: "system",
            content:
              "You are a precise interview evaluation engine. Return valid JSON only. Never claim vocal audio analysis when evaluating written transcripts.",
          },
          { role: "user", content: prompt },
        ],
        "interview/evaluate-session"
      );
      if (!rawText) throw new Error("Empty evaluation response.");

      const parsed = parseEvaluation(rawText);
      const normalized = normalizeEvaluation(
        {
          ...parsed,
          evaluationMetadata: {
            evaluationSource: "ai",
            isAiEstimate: true,
            audioVoiceAnalyzed: false,
            clarityBasis: "written_structure_and_completeness",
          },
        },
        commMetrics,
        questions
      );

      normalized.overallScore = calculateOverallScore(normalized);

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
        normalized.categoryScores = fallback.categoryScores;
      }

      normalized.recommendedNextInterview = recommendNextInterviewConfig({
        type,
        targetRole,
        difficulty,
        overallScore: normalized.overallScore,
        weakestAreas: normalized.weakestAreas,
      });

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
  interviewEvaluationService: new InterviewEvaluationService(),
  normalizeEvaluation,
  normalizeQuestionReview,
  calculateOverallScore,
  evaluateSingleAnswerDeterministically,
  deterministicEvaluationFallback,
  computeCommunicationMetrics,
  recommendNextInterviewConfig,
};
