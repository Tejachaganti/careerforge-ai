"use strict";

const { randomUUID } = require("crypto");
const AI = require("../../ai");
const CommunicationAttempt = require("../../models/CommunicationAttempt");
const {
  COMMUNICATION_MODES,
  analyzeFillerWords,
  getPersonalizedScenario,
} = require("./communicationScenarios");
const {
  LANGUAGE_LABELS,
  TUTOR_SCENARIOS,
  containsInternalMetadata,
  sanitizeLearnerText,
  getOpeningTranslation,
  lookupStaticTranslation,
  buildTranslationPrompt,
  analyzeEnglishMistakes,
  assessProficiencyLevel,
} = require("./englishTutorHelpers");

function isModelReady(model) {
  if (!model) return false;
  if (!model.db) return true;
  return model.db.readyState === 1;
}

function cleanText(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("message must be a non-empty string.");
  }

  const text = value.replace(/\u0000/g, "").trim();

  if (text.length > 5000) {
    throw new Error("message cannot exceed 5000 characters.");
  }

  return text;
}

function cleanJsonText(text) {
  return String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

function normalizeScore(value, fallback = 75) {
  const score = Number(value);

  if (!Number.isFinite(score)) {
    return fallback;
  }

  return Math.min(Math.max(Math.round(score), 0), 100);
}

function extractJsonObject(text) {
  const cleaned = cleanJsonText(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt balanced-brace JSON extraction if LLM included surrounding prose
    const raw = String(text || "");
    const start = raw.indexOf("{");
    if (start === -1) throw new Error("No JSON object found in AI response.");
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = start; i < raw.length; i++) {
      const ch = raw[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\" && inString) {
        escape = true;
        continue;
      }
      if (ch === "\"") {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) {
            return JSON.parse(raw.slice(start, i + 1));
          }
        }
      }
    }
    throw new Error("Malformed JSON object in AI response.");
  }
}

function normalizeCorrections(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const originalPhrase = sanitizeLearnerText(item.originalPhrase);
      const correctedPhrase = sanitizeLearnerText(item.correctedPhrase);
      const whyIncorrect = sanitizeLearnerText(item.whyIncorrect || item.why);
      const grammarExplanation = sanitizeLearnerText(item.grammarExplanation || item.rule || whyIncorrect);
      const example = sanitizeLearnerText(item.example);
      const explanationTranslation = sanitizeLearnerText(item.explanationTranslation);
      if (!originalPhrase && !correctedPhrase && !whyIncorrect) return null;
      return {
        originalPhrase,
        correctedPhrase,
        category: sanitizeLearnerText(item.category, "grammar") || "grammar",
        whyIncorrect,
        grammarExplanation,
        example,
        explanationTranslation,
      };
    })
    .filter(Boolean)
    .slice(0, 6);
}

function normalizeCompareText(value = "") {
  return String(value || "")
    .toLowerCase()
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeResult(value, text = "", { supportLanguage = "te", inputMode = "text" } = {}) {
  const result = value && typeof value === "object" ? value : {};
  const ruleAnalysis = analyzeEnglishMistakes(text);

  const safeReply = sanitizeLearnerText(result.reply);
  if (!safeReply) {
    throw new Error("AI response missing valid learner reply.");
  }

  let correctedSentence = sanitizeLearnerText(result.correctedSentence);
  let corrections = normalizeCorrections(result.corrections);
  let grammarFeedback = normalizeArray(result.grammarFeedback).filter(
    (g) => !containsInternalMetadata(g)
  );

  // Do not unnecessarily rewrite sentences that are already grammatically valid
  if (
    correctedSentence &&
    normalizeCompareText(correctedSentence) === normalizeCompareText(text) &&
    corrections.length === 0 &&
    !ruleAnalysis.hasMistakes
  ) {
    correctedSentence = "";
  }

  // Merge deterministic rule findings when AI missed clear errors
  if (!correctedSentence && ruleAnalysis.hasMistakes) {
    correctedSentence = ruleAnalysis.correctedSentence;
  }
  if (corrections.length === 0 && ruleAnalysis.corrections.length > 0) {
    corrections = ruleAnalysis.corrections;
  }
  if (grammarFeedback.length === 0 && corrections.length > 0) {
    grammarFeedback = corrections.map((c) => c.whyIncorrect).filter(Boolean);
  }

  const vocabFeedback = normalizeArray(result.vocabularyFeedback).filter(
    (v) => !containsInternalMetadata(v)
  );

  const commScore = normalizeScore(result.communicationScore ?? result.overallScore, 75);
  const fluScore = normalizeScore(result.fluencyScore ?? result.communicationScore, 75);
  const gramScore = normalizeScore(
    result.grammarScore ?? (corrections.length > 0 ? Math.max(50, 92 - corrections.length * 12) : 88),
    80
  );
  const vocScore = normalizeScore(
    result.vocabularyScore ?? (100 - vocabFeedback.length * 8),
    78
  );
  const sentenceConstructionScore = normalizeScore(
    result.sentenceConstructionScore ?? ruleAnalysis.sentenceConstructionScore,
    80
  );
  const claScore = normalizeScore(result.clarityScore ?? result.communicationScore, 80);
  const relScore = normalizeScore(result.relevanceScore, 85);
  const confScore = normalizeScore(result.confidenceScore, 80);
  const overallScore = normalizeScore(
    result.overallScore ??
      Math.round((commScore + fluScore + gramScore + vocScore + claScore + relScore + confScore) / 7),
    78
  );

  const rawFillers = Array.isArray(result.fillerWords) ? result.fillerWords : analyzeFillerWords(text);
  const isVoiceInput = inputMode === "voice";
  const improvedAnswer = sanitizeLearnerText(result.improvedAnswer);
  const nextQuestion = sanitizeLearnerText(result.nextQuestion);
  const needsSupportTranslation = supportLanguage && supportLanguage !== "en";

  const rawFluencyFeedback = sanitizeLearnerText(result.fluencyFeedback);
  const fluencyFeedback = isVoiceInput
    ? rawFluencyFeedback || "Clear spoken delivery."
    : rawFluencyFeedback && !/spoken|pronunciation|accent/i.test(rawFluencyFeedback)
    ? rawFluencyFeedback
    : "Evaluated from written response. Use microphone input to assess speaking fluency.";

  return {
    reply: safeReply,
    replyTranslation: needsSupportTranslation
      ? sanitizeLearnerText(
          result.replyTranslation || lookupStaticTranslation(safeReply, supportLanguage)
        )
      : "",
    correctedSentence,
    correctedSentenceTranslation:
      needsSupportTranslation && correctedSentence
        ? sanitizeLearnerText(
            result.correctedSentenceTranslation ||
              lookupStaticTranslation(correctedSentence, supportLanguage)
          )
        : "",
    corrections,
    hasErrors: Boolean(correctedSentence || corrections.length > 0),
    grammarFeedback,
    vocabularyFeedback: vocabFeedback,
    fluencyFeedback,
    fluencyEvaluatedFromSpeech: isVoiceInput,
    inputMode: isVoiceInput ? "voice" : "text",
    communicationScore: commScore,
    fluencyScore: fluScore,
    grammarScore: gramScore,
    vocabularyScore: vocScore,
    sentenceConstructionScore,
    clarityScore: claScore,
    relevanceScore: relScore,
    confidenceScore: confScore,
    overallScore,
    fillerWords: normalizeArray(rawFillers),
    improvedAnswer,
    improvedAnswerTranslation:
      needsSupportTranslation && improvedAnswer
        ? sanitizeLearnerText(
            result.improvedAnswerTranslation ||
              lookupStaticTranslation(improvedAnswer, supportLanguage)
          )
        : "",
    nextQuestion,
    nextQuestionTranslation:
      needsSupportTranslation && nextQuestion
        ? sanitizeLearnerText(
            result.nextQuestionTranslation ||
              lookupStaticTranslation(nextQuestion, supportLanguage)
          )
        : "",
    learningTip: sanitizeLearnerText(result.learningTip || ruleAnalysis.learningTip),
    learningTipTranslation: needsSupportTranslation
      ? sanitizeLearnerText(
          result.learningTipTranslation || ruleAnalysis.learningTipTranslation
        )
      : "",
  };
}

class CommunicationService {
  constructor({ ai = AI, attemptModel = CommunicationAttempt } = {}) {
    this.ai = ai;
    this.attemptModel = attemptModel;
  }

  /*
  |--------------------------------------------------------------------------
  | 1. Create Communication Session
  |--------------------------------------------------------------------------
  */
  async createSession({
    userId,
    mode = "casual",
    scenarioId = "",
    supportLanguage = "te",
    difficultyLevel = "beginner",
    targetRole = "",
    careerGoal = "",
    skills = [],
  }) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const normalizedMode = String(mode || "casual").toLowerCase().trim();
    const normalizedScenarioId = String(scenarioId || "").toLowerCase().trim();
    const normalizedSupportLang = String(supportLanguage || "te").toLowerCase().trim() || "te";
    const normalizedDifficulty = ["beginner", "intermediate", "advanced"].includes(difficultyLevel)
      ? difficultyLevel
      : "beginner";

    const scenarioMeta = TUTOR_SCENARIOS[normalizedScenarioId];
    const scenario = getPersonalizedScenario({
      mode: scenarioMeta?.mode || normalizedMode,
      targetRole,
      careerGoal,
      skills,
    });

    const openingPrompt = scenarioMeta?.defaultPrompt || scenario.scenarioPrompt;
    const scenarioTitle = scenarioMeta?.title || scenario.scenarioTitle;
    const openingTranslation =
      normalizedSupportLang === "te"
        ? getOpeningTranslation(normalizedScenarioId, lookupStaticTranslation(openingPrompt, "te"))
        : "";

    const sessionId = `comm_${randomUUID()}`;
    const openingTurn = {
      role: "assistant",
      content: openingPrompt,
      translation: openingTranslation,
      timestamp: new Date(),
    };

    let sessionDoc = null;
    if (this.attemptModel && isModelReady(this.attemptModel)) {
      try {
        sessionDoc = await this.attemptModel.create({
          userId,
          sessionId,
          mode: scenario.mode,
          scenarioId: normalizedScenarioId || scenario.mode,
          scenario: scenarioTitle,
          scenarioTitle,
          scenarioPrompt: openingPrompt,
          targetRole: scenario.targetRole,
          supportLanguage: normalizedSupportLang,
          difficultyLevel: normalizedDifficulty,
          turns: [openingTurn],
          status: "in_progress",
        });
      } catch (err) {
        console.warn("Could not persist new communication session:", err.message);
      }
    }

    return {
      sessionId,
      mode: scenario.mode,
      scenarioId: normalizedScenarioId || scenario.mode,
      scenarioTitle,
      scenarioPrompt: openingPrompt,
      openingMessage: openingPrompt,
      openingMessageTranslation: openingTranslation,
      supportLanguage: normalizedSupportLang,
      difficultyLevel: normalizedDifficulty,
      targetRole: scenario.targetRole,
      hints: scenario.hints,
      turns: [openingTurn],
      status: "in_progress",
      createdAt: sessionDoc?.createdAt || new Date(),
    };
  }

  /*
  |--------------------------------------------------------------------------
  | 1a. Bilingual Translation (Dedicated, Isolated from Career Agent Router)
  |--------------------------------------------------------------------------
  */
  async translateText({ text, toLanguage = "te", fromLanguage = "auto" }) {
    const clean = cleanText(text);
    const targetLang = String(toLanguage || "te").toLowerCase().trim();
    const targetMeta = LANGUAGE_LABELS[targetLang] || LANGUAGE_LABELS.te;

    const staticMatch = lookupStaticTranslation(clean, targetMeta.code);
    if (staticMatch) {
      return {
        translatedText: staticMatch,
        toLanguage: targetMeta.code,
        source: "dictionary",
      };
    }

    if (this.ai && typeof this.ai.generate === "function") {
      try {
        const prompt = buildTranslationPrompt({
          text: clean,
          toLanguage: targetMeta.code,
          fromLanguage,
        });
        const raw = await this.ai.generate(prompt, {
          temperature: 0.2,
          maxPromptTokens: 1400,
          maxTokens: 500,
          timeoutMs: 15000,
        });
        const cleaned = cleanJsonText(raw)
          .replace(/^["'`]+|["'`]+$/g, "")
          .trim();

        if (cleaned && !containsInternalMetadata(cleaned)) {
          return {
            translatedText: cleaned,
            toLanguage: targetMeta.code,
            source: "ai",
          };
        }
      } catch (err) {
        console.warn("Communication translate fallback:", err.message);
      }
    }

    return {
      translatedText: clean,
      toLanguage: targetMeta.code,
      source: "fallback",
    };
  }

  /*
  |--------------------------------------------------------------------------
  | 1b. Active Session Retrieval (Refresh Resilience)
  |--------------------------------------------------------------------------
  */
  async getActiveSession(userId) {
    if (!userId) return null;
    if (!this.attemptModel || !isModelReady(this.attemptModel)) {
      return null;
    }

    try {
      let query = this.attemptModel.findOne({ userId, status: "in_progress" });
      if (query && typeof query.sort === "function") {
        query = query.sort({ createdAt: -1 });
      }
      const attempt = await query;
      if (!attempt) return null;
      return this.formatSession(attempt);
    } catch (err) {
      console.warn("Error fetching active communication session:", err.message);
      return null;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | 2. Conversational Turn & Linguistic Feedback
  |--------------------------------------------------------------------------
  */
  async respond({
    userId,
    sessionId,
    message,
    conversation = [],
    mode = "casual",
    scenarioId = "",
    supportLanguage = "",
    inputMode = "text",
    difficultyLevel = "",
  }) {
    const text = cleanText(message);

    let attempt = null;
    if (userId && sessionId && this.attemptModel && isModelReady(this.attemptModel)) {
      attempt = await this.attemptModel.findOne({ userId, sessionId });
      if (!attempt) {
        try {
          const globalDoc = await this.attemptModel.findOne({ sessionId });
          if (globalDoc && String(globalDoc.userId) !== String(userId)) {
            throw new Error("Communication session was not found.");
          }
        } catch (err) {
          if (err.message === "Communication session was not found.") throw err;
        }
      }
    }

    const resolvedMode = String(attempt?.mode || mode || "casual").toLowerCase().trim();
    const resolvedSupportLang =
      String(supportLanguage || attempt?.supportLanguage || "te").toLowerCase().trim() || "te";
    const resolvedInputMode = inputMode === "voice" ? "voice" : "text";

    // Preserve multi-turn conversation without resetting context
    let priorTurns = [];
    if (attempt && Array.isArray(attempt.turns) && attempt.turns.length > 0) {
      priorTurns = attempt.turns.map((t) => ({
        role: t.role === "assistant" ? "assistant" : "user",
        content: String(t.content || "").slice(0, 3000),
        grammarScore: t.grammarScore,
      }));
    } else if (Array.isArray(conversation) && conversation.length > 0) {
      priorTurns = conversation.slice(-10).map((item) => ({
        role: item?.role === "assistant" ? "assistant" : "user",
        content: String(item?.content || "").slice(0, 3000),
      }));
    }

    const currentLevel =
      (["beginner", "intermediate", "advanced"].includes(difficultyLevel) && difficultyLevel) ||
      attempt?.difficultyLevel ||
      assessProficiencyLevel(priorTurns);

    const prompt = this.buildPrompt({
      text,
      safeConversation: priorTurns.map(({ role, content }) => ({ role, content })),
      mode: resolvedMode,
      scenarioId: scenarioId || attempt?.scenarioId || "",
      supportLanguage: resolvedSupportLang,
      difficultyLevel: currentLevel,
      targetRole: attempt?.targetRole || "",
    });

    let normalized;
    let usedFallback = false;
    try {
      const response = await this.ai.generate(prompt, {
        temperature: 0.35,
        maxPromptTokens: 2400,
        maxTokens: 1100,
        timeoutMs: 20000,
        modelKwargs: { reasoning: { effort: "low" } },
      });
      const parsed = extractJsonObject(response);
      normalized = normalizeResult(parsed, text, {
        supportLanguage: resolvedSupportLang,
        inputMode: resolvedInputMode,
      });
    } catch (err) {
      console.warn("Communication AI generation fallback:", err.message);
      usedFallback = true;
      normalized = this.buildDeterministicFallback({
        text,
        mode: resolvedMode,
        priorTurns,
        supportLanguage: resolvedSupportLang,
        inputMode: resolvedInputMode,
      });
    }

    const userHistoryForLevel = [
      ...priorTurns.filter((t) => t.role === "user"),
      { role: "user", content: text, grammarScore: normalized.grammarScore },
    ];
    const nextDifficultyLevel = assessProficiencyLevel(userHistoryForLevel);

    // Persist attempt synchronously / safely
    if (userId && this.attemptModel && isModelReady(this.attemptModel)) {
      try {
        if (!attempt) {
          const sid = sessionId || `comm_${randomUUID()}`;
          attempt = await this.attemptModel.findOne({ userId, sessionId: sid });
          if (!attempt) {
            const initialDoc = {
              userId,
              sessionId: sid,
              mode: resolvedMode,
              scenarioId: scenarioId || resolvedMode,
              scenario: resolvedMode,
              scenarioTitle: resolvedMode,
              supportLanguage: resolvedSupportLang,
              difficultyLevel: nextDifficultyLevel,
              hasVoiceEvidence: resolvedInputMode === "voice",
              turns: [],
              status: "in_progress",
            };
            if (typeof this.attemptModel === "function") {
              attempt = new this.attemptModel(initialDoc);
            } else if (typeof this.attemptModel.create === "function") {
              attempt = await this.attemptModel.create(initialDoc);
            } else {
              attempt = { ...initialDoc, save: async () => attempt };
            }
          }
        }

        if (attempt && Array.isArray(attempt.turns)) {
          if (resolvedInputMode === "voice") {
            attempt.hasVoiceEvidence = true;
          }
          attempt.difficultyLevel = nextDifficultyLevel;
          attempt.supportLanguage = resolvedSupportLang;

          attempt.turns.push({
            role: "user",
            content: text,
            correctedSentence: normalized.correctedSentence,
            correctedSentenceTranslation: normalized.correctedSentenceTranslation,
            naturalAlternativeTranslation: normalized.improvedAnswerTranslation,
            corrections: normalized.corrections,
            grammarFeedback: normalized.grammarFeedback,
            vocabularyFeedback: normalized.vocabularyFeedback,
            vocabularyLearned: normalized.vocabularyFeedback,
            fluencyFeedback: normalized.fluencyFeedback,
            fluencyScore: normalized.fluencyScore,
            grammarScore: normalized.grammarScore,
            vocabularyScore: normalized.vocabularyScore,
            sentenceConstructionScore: normalized.sentenceConstructionScore,
            clarityScore: normalized.clarityScore,
            relevanceScore: normalized.relevanceScore,
            confidenceScore: normalized.confidenceScore,
            overallScore: normalized.overallScore,
            fillerWords: normalized.fillerWords,
            improvedAnswer: normalized.improvedAnswer,
            learningTip: normalized.learningTip,
            learningTipTranslation: normalized.learningTipTranslation,
            inputMode: resolvedInputMode,
            timestamp: new Date(),
          });

          if (normalized.reply) {
            attempt.turns.push({
              role: "assistant",
              content: normalized.reply,
              translation: normalized.replyTranslation,
              nextQuestion: normalized.nextQuestion,
              nextQuestionTranslation: normalized.nextQuestionTranslation,
              timestamp: new Date(),
            });
          }

          const userTurns = attempt.turns.filter((t) => t.role === "user" && typeof t.overallScore === "number");
          if (userTurns.length > 0) {
            attempt.averageFluency = Math.round(userTurns.reduce((s, t) => s + (t.fluencyScore || 75), 0) / userTurns.length);
            attempt.averageGrammar = Math.round(userTurns.reduce((s, t) => s + (t.grammarScore || 80), 0) / userTurns.length);
            attempt.averageVocabulary = Math.round(userTurns.reduce((s, t) => s + (t.vocabularyScore || 75), 0) / userTurns.length);
            attempt.averageSentenceConstruction = Math.round(
              userTurns.reduce((s, t) => s + (t.sentenceConstructionScore || t.clarityScore || 80), 0) / userTurns.length
            );
            attempt.averageClarity = Math.round(userTurns.reduce((s, t) => s + (t.clarityScore || 80), 0) / userTurns.length);
            attempt.averageRelevance = Math.round(userTurns.reduce((s, t) => s + (t.relevanceScore || 85), 0) / userTurns.length);
            attempt.averageConfidence = Math.round(userTurns.reduce((s, t) => s + (t.confidenceScore || 80), 0) / userTurns.length);
            attempt.averageOverall = Math.round(userTurns.reduce((s, t) => s + (t.overallScore || 78), 0) / userTurns.length);

            const allMistakes = [];
            for (const ut of userTurns) {
              if (Array.isArray(ut.grammarFeedback)) allMistakes.push(...ut.grammarFeedback);
              if (Array.isArray(ut.fillerWords)) allMistakes.push(...ut.fillerWords);
            }
            attempt.commonMistakes = [...new Set(allMistakes)].slice(0, 10);
          }

          if (typeof attempt?.save === "function") {
            await attempt.save();
          }
        }
      } catch (persistErr) {
        console.warn("Could not persist communication turn:", persistErr.message);
      }
    }

    return {
      ...normalized,
      sessionId: attempt?.sessionId || sessionId,
      mode: resolvedMode,
      supportLanguage: resolvedSupportLang,
      difficultyLevel: nextDifficultyLevel,
      hasVoiceEvidence: Boolean(attempt?.hasVoiceEvidence || resolvedInputMode === "voice"),
      source: usedFallback ? "deterministic_fallback" : "ai",
      isFallback: usedFallback,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | 3. Complete Session & Generate Session Summary
  |--------------------------------------------------------------------------
  */
  async completeSession({ userId, sessionId }) {
    if (!userId) throw new Error("userId is required.");
    if (!sessionId) throw new Error("sessionId is required.");

    if (!this.attemptModel || !isModelReady(this.attemptModel)) {
      throw new Error("Communication persistence unavailable.");
    }

    const attempt = await this.attemptModel.findOne({ userId, sessionId });
    if (!attempt) {
      throw new Error("Communication session was not found.");
    }

    if (attempt.status === "completed" && attempt.summary) {
      return this.formatSession(attempt);
    }

    const userTurns = (attempt.turns || []).filter((t) => t.role === "user");
    const count = userTurns.length || 1;

    const avgFluency = Math.round(userTurns.reduce((s, t) => s + (t.fluencyScore || 75), 0) / count);
    const avgGrammar = Math.round(userTurns.reduce((s, t) => s + (t.grammarScore || 80), 0) / count);
    const avgVocabulary = Math.round(userTurns.reduce((s, t) => s + (t.vocabularyScore || 75), 0) / count);
    const avgClarity = Math.round(userTurns.reduce((s, t) => s + (t.clarityScore || 80), 0) / count);
    const avgRelevance = Math.round(userTurns.reduce((s, t) => s + (t.relevanceScore || 85), 0) / count);
    const avgConfidence = Math.round(userTurns.reduce((s, t) => s + (t.confidenceScore || 80), 0) / count);
    const avgOverall = Math.round((avgFluency + avgGrammar + avgVocabulary + avgClarity + avgRelevance + avgConfidence) / 6);

    const dimensionScores = [
      { name: "Grammar & Syntactic Accuracy", score: avgGrammar, key: "grammar" },
      { name: "Vocabulary & Lexical Variety", score: avgVocabulary, key: "vocabulary" },
      { name: "Conversational Fluency", score: avgFluency, key: "fluency" },
      { name: "Clarity & Directness", score: avgClarity, key: "clarity" },
      { name: "Contextual Relevance", score: avgRelevance, key: "relevance" },
      { name: "Communication Confidence Indicator", score: avgConfidence, key: "confidence" },
    ];

    dimensionScores.sort((a, b) => b.score - a.score);
    const strongest = dimensionScores[0];
    const weakest = dimensionScores[dimensionScores.length - 1];

    const strengths = [
      `${strongest.name} (${strongest.score}%) was your highest performing communication attribute.`,
    ];
    if (avgRelevance >= 80) strengths.push("Consistently addressed the scenario prompt and sustained contextual dialogue.");
    if (avgFluency >= 75) strengths.push("Smooth conversational flow with natural sentence transitions.");

    const focusAreas = [
      `${weakest.name} (${weakest.score}%) has the greatest opportunity for refinement.`,
    ];

    const allFillers = [];
    const allGrammarIssues = [];
    for (const ut of userTurns) {
      if (Array.isArray(ut.fillerWords)) allFillers.push(...ut.fillerWords);
      if (Array.isArray(ut.grammarFeedback)) allGrammarIssues.push(...ut.grammarFeedback);
    }
    const recurringIssues = [...new Set([...allFillers, ...allGrammarIssues])].slice(0, 5);

    const practiceRecommendation = {
      title: `Practice ${weakest.name}`,
      action: `Work on ${weakest.name.toLowerCase()} using targeted exercises in the Learning Hub.`,
      targetTopic: weakest.key,
      suggestedActions: [
        `Work on ${weakest.name.toLowerCase()} using targeted exercises in the Learning Hub.`,
      ],
      targetRole: attempt.targetRole || "Professional",
    };

    attempt.summary = {
      snapshot: {
        grammar: avgGrammar,
        vocabulary: avgVocabulary,
        fluency: avgFluency,
        clarity: avgClarity,
        relevance: avgRelevance,
        confidence: avgConfidence,
        overall: avgOverall,
      },
      strengths,
      focusAreas,
      recurringIssues,
      practiceRecommendation,
      completedAt: new Date(),
    };

    attempt.averageFluency = avgFluency;
    attempt.averageGrammar = avgGrammar;
    attempt.averageVocabulary = avgVocabulary;
    attempt.averageClarity = avgClarity;
    attempt.averageRelevance = avgRelevance;
    attempt.averageConfidence = avgConfidence;
    attempt.averageOverall = avgOverall;
    attempt.status = "completed";

    await attempt.save();
    return {
      ...this.formatSession(attempt),
      ...attempt.summary,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | 4. Session Retrieval & Tenant Isolation
  |--------------------------------------------------------------------------
  */
  async getSession(userId, sessionId) {
    if (!userId) throw new Error("userId is required.");
    if (!sessionId) throw new Error("sessionId is required.");
    if (!this.attemptModel || !isModelReady(this.attemptModel)) {
      throw new Error("Communication persistence unavailable.");
    }
    const attempt = await this.attemptModel.findOne({ userId, sessionId });
    if (!attempt) {
      throw new Error("Communication session was not found.");
    }
    return this.formatSession(attempt);
  }

  /*
  |--------------------------------------------------------------------------
  | 5. History
  |--------------------------------------------------------------------------
  */
  async history(userId, { mode, limit = 20 } = {}) {
    if (!userId) throw new Error("userId is required.");
    if (!this.attemptModel || !isModelReady(this.attemptModel)) {
      return [];
    }
    const filter = { userId };
    if (mode) filter.mode = String(mode).toLowerCase().trim();

    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
    const attempts = await this.attemptModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    return (attempts || []).map((a) => ({
      sessionId: a.sessionId,
      mode: a.mode,
      scenarioTitle: a.scenarioTitle || a.scenario,
      targetRole: a.targetRole,
      turnsCount: a.turns?.length || 0,
      status: a.status,
      averageOverall: a.averageOverall,
      summary: a.summary,
      createdAt: a.createdAt,
    }));
  }

  formatSession(attempt) {
    return {
      sessionId: attempt.sessionId,
      mode: attempt.mode || "casual",
      scenarioId: attempt.scenarioId || attempt.mode || "daily",
      scenarioTitle: attempt.scenarioTitle || attempt.scenario || "Conversation",
      scenarioPrompt: attempt.scenarioPrompt || "",
      supportLanguage: attempt.supportLanguage || "te",
      difficultyLevel: attempt.difficultyLevel || "beginner",
      hasVoiceEvidence: Boolean(attempt.hasVoiceEvidence),
      targetRole: attempt.targetRole || "",
      turns: (attempt.turns || []).map((t) => ({
        role: t.role,
        content: t.content,
        translation: t.translation || "",
        correctedSentence: t.correctedSentence,
        correctedSentenceTranslation: t.correctedSentenceTranslation || "",
        naturalAlternativeTranslation: t.naturalAlternativeTranslation || "",
        corrections: Array.isArray(t.corrections) ? t.corrections : [],
        nextQuestion: t.nextQuestion || "",
        nextQuestionTranslation: t.nextQuestionTranslation || "",
        learningTip: t.learningTip || "",
        learningTipTranslation: t.learningTipTranslation || "",
        inputMode: t.inputMode || "text",
        grammarFeedback: t.grammarFeedback,
        vocabularyFeedback: t.vocabularyFeedback,
        fluencyFeedback: t.fluencyFeedback,
        fluencyScore: t.fluencyScore,
        grammarScore: t.grammarScore,
        vocabularyScore: t.vocabularyScore,
        sentenceConstructionScore: t.sentenceConstructionScore,
        clarityScore: t.clarityScore,
        relevanceScore: t.relevanceScore,
        confidenceScore: t.confidenceScore,
        overallScore: t.overallScore,
        fillerWords: t.fillerWords || [],
        improvedAnswer: t.improvedAnswer,
        timestamp: t.timestamp,
      })),
      status: attempt.status,
      summary: attempt.summary || null,
      averages: {
        fluency: attempt.averageFluency,
        grammar: attempt.averageGrammar,
        vocabulary: attempt.averageVocabulary,
        sentenceConstruction: attempt.averageSentenceConstruction,
        clarity: attempt.averageClarity,
        relevance: attempt.averageRelevance,
        confidence: attempt.averageConfidence,
        overall: attempt.averageOverall,
      },
      createdAt: attempt.createdAt,
      updatedAt: attempt.updatedAt,
    };
  }

  buildPrompt({
    text,
    safeConversation,
    mode,
    scenarioId = "",
    supportLanguage = "te",
    difficultyLevel = "beginner",
    targetRole = "",
  }) {
    const meta = COMMUNICATION_MODES[mode] || COMMUNICATION_MODES.casual;
    const scenarioMeta = TUTOR_SCENARIOS[scenarioId];
    const langMeta = LANGUAGE_LABELS[supportLanguage] || LANGUAGE_LABELS.te;
    const includeSupportTranslation = langMeta.code !== "en";

    return `You are an interactive English-learning and speaking-practice tutor for CareerForge AI.

TOPIC: ${scenarioMeta?.title || meta.title}
PRACTICE CONTEXT: ${meta.description}
LEARNER DIFFICULTY LEVEL: ${difficultyLevel}
SUPPORT EXPLANATION LANGUAGE: ${includeSupportTranslation ? `${langMeta.name} (${langMeta.nativeName})` : "English only"}
${targetRole && ["workplace", "meetings", "interview"].includes(meta.mode) ? `WORK CONTEXT: Practicing for a ${targetRole} discussion.` : ""}

CRITICAL RULES:
1. NEVER output internal system notes, routing triggers, "General Career Assistant", "Target Role:", or "Verified Skills:".
2. Carry on a warm, realistic conversation asking ONE clear question at a time, adapted to the learner's level (${difficultyLevel}).
3. Carefully check the learner's latest English sentence for grammar, spelling, punctuation, tense, word usage, and sentence structure while preserving their original meaning.
4. If the learner's sentence is already grammatically sound and natural, leave "correctedSentence" as "" and "corrections" as [] — do NOT unnecessarily rewrite clean sentences.
5. For every meaningful mistake, include an entry in "corrections" with beginner-friendly "whyIncorrect", "grammarExplanation", and one extra "example"${includeSupportTranslation ? `, plus natural ${langMeta.name} in "explanationTranslation"` : ""}.
6. ${includeSupportTranslation ? `Provide natural, idiomatic ${langMeta.name} translations (never stiff literal translations) in "replyTranslation", "correctedSentenceTranslation", "improvedAnswerTranslation", "nextQuestionTranslation", and "learningTipTranslation".` : `Set translation fields to "".`}
7. Return ONLY valid JSON with no markdown outside the JSON object.

RECENT TURNS:
${JSON.stringify(safeConversation.slice(-8), null, 2)}

LEARNER MESSAGE:
"${text}"

JSON SCHEMA:
{
  "reply": "Warm response + single natural follow-up question in English.",
  "replyTranslation": "${includeSupportTranslation ? `Natural ${langMeta.name} translation of reply` : ""}",
  "nextQuestion": "The exact single follow-up question asked in reply.",
  "nextQuestionTranslation": "${includeSupportTranslation ? `Natural ${langMeta.name} translation of nextQuestion` : ""}",
  "correctedSentence": "Corrected full English sentence ONLY if mistakes exist, otherwise empty string.",
  "correctedSentenceTranslation": "${includeSupportTranslation ? `Natural ${langMeta.name} translation of correctedSentence` : ""}",
  "improvedAnswer": "A more natural alternative phrasing when helpful, otherwise empty string.",
  "improvedAnswerTranslation": "${includeSupportTranslation ? `Natural ${langMeta.name} translation of improvedAnswer` : ""}",
  "corrections": [
    {
      "originalPhrase": "exact mistake phrase",
      "correctedPhrase": "corrected phrase",
      "category": "grammar|spelling|punctuation|sentence_structure|tense|word_usage",
      "whyIncorrect": "short reason why it was wrong",
      "grammarExplanation": "simple beginner-friendly rule",
      "example": "One clear example sentence using the rule",
      "explanationTranslation": "${includeSupportTranslation ? `Natural ${langMeta.name} explanation` : ""}"
    }
  ],
  "grammarFeedback": ["Concise grammar note if any"],
  "vocabularyFeedback": ["Helpful vocabulary word or phrase suggestion"],
  "learningTip": "One concise practical tip for this response.",
  "learningTipTranslation": "${includeSupportTranslation ? `Natural ${langMeta.name} translation of learningTip` : ""}",
  "fluencyFeedback": "Brief note on written/conversational clarity",
  "fluencyScore": 82,
  "grammarScore": 85,
  "vocabularyScore": 80,
  "sentenceConstructionScore": 84,
  "clarityScore": 85,
  "relevanceScore": 90,
  "confidenceScore": 85,
  "overallScore": 84,
  "fillerWords": []
}`;
  }

  buildDeterministicFallback({
    text,
    mode,
    priorTurns = [],
    supportLanguage = "te",
    inputMode = "text",
  }) {
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const hasPunctuation = /[.!?]$/.test(text.trim());
    const fillerWords = analyzeFillerWords(text);
    const ruleAnalysis = analyzeEnglishMistakes(text);

    const vocabTips = [...ruleAnalysis.vocabularyFeedback];
    if (wordCount < 6 && vocabTips.length === 0) {
      vocabTips.push("Use specific action verbs to express your idea clearly.");
    }
    if (fillerWords.length > 0) {
      vocabTips.push(`Try reducing filler words such as '${fillerWords[0]}'.`);
    }

    // Context-aware conversational reply progression
    const userTurnCount = Array.isArray(priorTurns)
      ? priorTurns.filter((t) => t?.role === "user").length
      : 0;

    let replyText = "";
    let replyTe = "";
    const lower = text.toLowerCase();

    if (/auth|login|jwt|token|oauth|credential|security/i.test(lower)) {
      replyText = "Handling authentication and security reliably is critical. How did you structure token lifecycle, credential validation, or session revocation?";
      replyTe = "ఆథెంటికేషన్ మరియు సెక్యూరిటీని సరిగ్గా నిర్వహించడం చాలా ముఖ్యం. మీరు టోకెన్ లైఫ్‌సైకిల్ లేదా సెషన్ నిర్వహణను ఎలా రూపొందించారు?";
    } else if (/database|mongo|postgres|sql|schema|index|query/i.test(lower)) {
      replyText = "Data modeling directly drives system performance. How did you approach schema design, data consistency, or indexing?";
      replyTe = "డేటా మోడలింగ్ సిస్టమ్ పనితీరును ప్రభావితం చేస్తుంది. మీరు స్కీమా డిజైన్ లేదా ఇండెక్సింగ్ ఎలా ప్లాన్ చేశారు?";
    } else if (/cache|redis|latency|performance|speed|bottleneck/i.test(lower)) {
      replyText = "Performance optimization involves careful trade-offs. What metrics did you monitor, and how did caching improve response times?";
      replyTe = "పనితీరు మెరుగుదలలో సరైన నిర్ణయాలు అవసరం. మీరు ఏ మెట్రిక్స్ చూశారు, మరియు క్యాచింగ్ వల్ల వేగం ఎంత పెరిగింది?";
    } else if (/architecture|microservice|api|service|endpoint/i.test(lower)) {
      replyText = "That architectural pattern offers solid modularity. How did you handle error resilience or service boundaries between components?";
      replyTe = "ఆ ఆర్కిటెక్చర్ మంచి నిర్మాణాన్ని ఇస్తుంది. విభాగాల మధ్య ఎర్రర్ హ్యాండ్లింగ్ లేదా సరిహద్దులను ఎలా నిర్వహించారు?";
    } else if (/team|conflict|disagree|align|stakeholder/i.test(lower)) {
      replyText = "Navigating team discussions requires empathy and clarity. How did you make sure everyone agreed on the next steps?";
      replyTe = "టీమ్ చర్చల్లో స్పష్టత మరియు అవగాహన చాలా ముఖ్యం. అందరూ తదుపరి అడుగులపై ఏకీభవించేలా మీరు ఎలా చూశారు?";
    } else if (/test|qa|bug|deploy|pipeline|ci\/cd|docker/i.test(lower)) {
      replyText = "Reliable testing and deployment save a lot of debugging time. How did automated checks help prevent issues?";
      replyTe = "నమ్మకమైన టెస్టింగ్ మరియు డిప్లాయ్‌మెంట్ సమయాన్ని ఆదా చేస్తాయి. ఆటోమేటెడ్ చెక్స్ సమస్యలను ఎలా నివారించాయి?";
    } else if (/college|class|study|learn|exam|yesterday|morning|work|office/i.test(lower)) {
      replyText = "Thanks for sharing that! What was the most interesting or challenging part of your day?";
      replyTe = "పంచుకున్నందుకు ధన్యవాదాలు! మీ రోజులో మీకు అత్యంత ఆసక్తికరంగా లేదా సవాలుగా అనిపించిన విషయం ఏమిటి?";
    } else if (userTurnCount === 0) {
      const replies = {
        casual: {
          en: "That's great! What did you enjoy most about that experience?",
          te: "చాలా బాగుంది! ఆ అనుభవంలో మీకు బాగా నచ్చిన విషయం ఏమిటి?",
        },
        workplace: {
          en: "Thanks for the update. What is your top priority for the next milestone?",
          te: "అప్డేట్ చెప్పినందుకు ధన్యవాదాలు. తదుపరి మైలురాయి కోసం మీ ప్రధాన ప్రాధాన్యత ఏమిటి?",
        },
        meetings: {
          en: "That's a thoughtful point. How would you explain your reasoning to the team in one sentence?",
          te: "చాలా మంచి ఆలోచన. మీ అభిప్రాయాన్ని టీమ్‌కు ఒక స్పష్టమైన వాక్యంలో ఎలా వివరిస్తారు?",
        },
        team: {
          en: "I see what you mean. What is a polite first message you would send to resolve it?",
          te: "మీరు చెప్పేది అర్థమైంది. దీనిని పరిష్కరించడానికి మీరు పంపే మర్యాదపూర్వక మొదటి సందేశం ఎలా ఉంటుంది?",
        },
        networking: {
          en: "Nice introduction! Which skill or project are you most proud to talk about right now?",
          te: "చక్కని పరిచయం! ప్రస్తుతం మీరు గర్వంగా చెప్పగలిగే నైపుణ్యం లేదా ప్రాజెక్ట్ ఏమిటి?",
        },
        interview: {
          en: "Good start. Can you share one specific result or lesson learned from that situation?",
          te: "మంచి ప్రారంభం. ఆ సందర్భంలో వచ్చిన ఒక నిర్దిష్ట ఫలితం లేదా మీరు నేర్చుకున్న పాఠాన్ని చెప్పగలరా?",
        },
      };
      const picked = replies[mode] || replies.casual;
      replyText = picked.en;
      replyTe = picked.te;
    } else if (userTurnCount === 1) {
      replyText = "What was one challenge you faced there, and how did you solve it?";
      replyTe = "అందులో మీరు ఎదుర్కొన్న ఒక సవాలు ఏమిటి, మరియు దానిని మీరు ఎలా పరిష్కరించారు?";
    } else {
      replyText = "You expressed that clearly. If you had to explain it again even more simply, what would you say?";
      replyTe = "మీరు దానిని స్పష్టంగా చెప్పారు. దీనిని ఇంకా సులభంగా మళ్ళీ చెప్పాల్సి వస్తే, మీరు ఎలా చెబుతారు?";
    }

    const gramScore = ruleAnalysis.grammarScore;
    const fluScore = Math.max(50, 85 - fillerWords.length * 8 + (wordCount >= 10 ? 10 : 0));
    const vocScore = Math.max(55, 84 - (wordCount < 5 ? 12 : 0));
    const claScore = Math.max(55, hasPunctuation ? 86 : 76);
    const relScore = 85;
    const confScore = Math.max(55, 82 - fillerWords.length * 5);
    const overall = Math.round((gramScore + fluScore + vocScore + claScore + relScore + confScore) / 6);

    const needsSupportTranslation = supportLanguage && supportLanguage !== "en";
    const isVoiceInput = inputMode === "voice";
    const correctedTe = ruleAnalysis.correctedSentence
      ? lookupStaticTranslation(ruleAnalysis.correctedSentence, supportLanguage)
      : "";

    return {
      reply: replyText,
      replyTranslation: needsSupportTranslation ? replyTe : "",
      nextQuestion: replyText,
      nextQuestionTranslation: needsSupportTranslation ? replyTe : "",
      correctedSentence: ruleAnalysis.correctedSentence,
      correctedSentenceTranslation: needsSupportTranslation ? correctedTe : "",
      corrections: ruleAnalysis.corrections,
      hasErrors: ruleAnalysis.hasMistakes,
      grammarFeedback: ruleAnalysis.grammarFeedback,
      vocabularyFeedback: vocabTips,
      learningTip: ruleAnalysis.learningTip,
      learningTipTranslation: needsSupportTranslation ? ruleAnalysis.learningTipTranslation : "",
      fluencyFeedback: isVoiceInput
        ? fillerWords.length > 0
          ? "Good pace, but watch for repetitive filler words."
          : "Clear spoken pacing."
        : "Evaluated from written text. Use microphone input to assess speaking fluency.",
      fluencyEvaluatedFromSpeech: isVoiceInput,
      inputMode: isVoiceInput ? "voice" : "text",
      communicationScore: overall,
      fluencyScore: fluScore,
      grammarScore: gramScore,
      vocabularyScore: vocScore,
      sentenceConstructionScore: ruleAnalysis.sentenceConstructionScore,
      clarityScore: claScore,
      relevanceScore: relScore,
      confidenceScore: confScore,
      overallScore: overall,
      fillerWords,
      improvedAnswer: ruleAnalysis.hasMistakes ? ruleAnalysis.naturalAlternative : "",
      improvedAnswerTranslation: needsSupportTranslation && ruleAnalysis.hasMistakes ? correctedTe : "",
    };
  }
}

module.exports = {
  CommunicationService,
  communicationService: new CommunicationService(),
};