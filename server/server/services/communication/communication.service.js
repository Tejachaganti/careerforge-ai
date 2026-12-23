"use strict";

const { randomUUID } = require("crypto");
const AI = require("../../ai");
const CommunicationAttempt = require("../../models/CommunicationAttempt");
const {
  COMMUNICATION_MODES,
  analyzeFillerWords,
  getPersonalizedScenario,
} = require("./communicationScenarios");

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

function normalizeResult(value, text = "") {
  const result = value && typeof value === "object" ? value : {};

  const commScore = normalizeScore(result.communicationScore ?? result.overallScore, 75);
  const fluScore = normalizeScore(result.fluencyScore ?? result.communicationScore, 75);
  const gramScore = normalizeScore(result.grammarScore ?? (100 - (result.grammarFeedback?.length || 0) * 10), 80);
  const vocScore = normalizeScore(result.vocabularyScore ?? (100 - (result.vocabularyFeedback?.length || 0) * 8), 78);
  const claScore = normalizeScore(result.clarityScore ?? result.communicationScore, 80);
  const relScore = normalizeScore(result.relevanceScore, 85);
  const confScore = normalizeScore(result.confidenceScore, 80);
  const overallScore = normalizeScore(
    result.overallScore ?? Math.round((commScore + fluScore + gramScore + vocScore + claScore + relScore + confScore) / 7),
    78
  );

  const rawFillers = Array.isArray(result.fillerWords) ? result.fillerWords : analyzeFillerWords(text);

  return {
    reply: String(result.reply || "").trim(),
    correctedSentence: String(result.correctedSentence || "").trim(),
    grammarFeedback: normalizeArray(result.grammarFeedback),
    vocabularyFeedback: normalizeArray(result.vocabularyFeedback),
    fluencyFeedback: String(result.fluencyFeedback || "").trim(),
    communicationScore: commScore,
    fluencyScore: fluScore,
    grammarScore: gramScore,
    vocabularyScore: vocScore,
    clarityScore: claScore,
    relevanceScore: relScore,
    confidenceScore: confScore,
    overallScore: overallScore,
    fillerWords: normalizeArray(rawFillers),
    improvedAnswer: String(result.improvedAnswer || "").trim(),
    nextQuestion: String(result.nextQuestion || "").trim(),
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
  async createSession({ userId, mode = "casual", targetRole = "", careerGoal = "", skills = [] }) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const normalizedMode = String(mode || "casual").toLowerCase().trim();
    const scenario = getPersonalizedScenario({
      mode: normalizedMode,
      targetRole,
      careerGoal,
      skills,
    });

    const sessionId = `comm_${randomUUID()}`;
    const openingTurn = {
      role: "assistant",
      content: scenario.scenarioPrompt,
      timestamp: new Date(),
    };

    let sessionDoc = null;
    if (this.attemptModel && isModelReady(this.attemptModel)) {
      try {
        sessionDoc = await this.attemptModel.create({
          userId,
          sessionId,
          mode: scenario.mode,
          scenario: scenario.scenarioTitle,
          scenarioTitle: scenario.scenarioTitle,
          scenarioPrompt: scenario.scenarioPrompt,
          targetRole: scenario.targetRole,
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
      scenarioTitle: scenario.scenarioTitle,
      scenarioPrompt: scenario.scenarioPrompt,
      openingMessage: scenario.scenarioPrompt,
      targetRole: scenario.targetRole,
      hints: scenario.hints,
      turns: [openingTurn],
      status: "in_progress",
      createdAt: sessionDoc?.createdAt || new Date(),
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
  async respond({ userId, sessionId, message, conversation = [], mode = "casual" }) {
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

    // Preserve multi-turn conversation without resetting context
    let priorTurns = [];
    if (attempt && Array.isArray(attempt.turns) && attempt.turns.length > 0) {
      priorTurns = attempt.turns.map((t) => ({
        role: t.role === "assistant" ? "assistant" : "user",
        content: String(t.content || "").slice(0, 3000),
      }));
    } else if (Array.isArray(conversation) && conversation.length > 0) {
      priorTurns = conversation.slice(-10).map((item) => ({
        role: item?.role === "assistant" ? "assistant" : "user",
        content: String(item?.content || "").slice(0, 3000),
      }));
    }

    const prompt = this.buildPrompt({
      text,
      safeConversation: priorTurns,
      mode: resolvedMode,
      targetRole: attempt?.targetRole || "",
    });

    let normalized;
    let usedFallback = false;
    try {
      const response = await this.ai.generate(prompt, {
        temperature: 0.4,
        maxPromptTokens: 2000,
        maxTokens: 900,
        timeoutMs: 20000,
        modelKwargs: { reasoning: { effort: "low" } },
      });
      const parsed = JSON.parse(cleanJsonText(response));
      normalized = normalizeResult(parsed, text);
    } catch (err) {
      console.warn("Communication AI generation fallback:", err.message);
      usedFallback = true;
      normalized = this.buildDeterministicFallback({ text, mode: resolvedMode, priorTurns });
    }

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
              scenario: resolvedMode,
              scenarioTitle: resolvedMode,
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
          attempt.turns.push({
          role: "user",
          content: text,
          correctedSentence: normalized.correctedSentence,
          grammarFeedback: normalized.grammarFeedback,
          vocabularyFeedback: normalized.vocabularyFeedback,
          fluencyFeedback: normalized.fluencyFeedback,
          fluencyScore: normalized.fluencyScore,
          grammarScore: normalized.grammarScore,
          vocabularyScore: normalized.vocabularyScore,
          clarityScore: normalized.clarityScore,
          relevanceScore: normalized.relevanceScore,
          confidenceScore: normalized.confidenceScore,
          overallScore: normalized.overallScore,
          fillerWords: normalized.fillerWords,
          improvedAnswer: normalized.improvedAnswer,
          timestamp: new Date(),
        });

        if (normalized.reply) {
          attempt.turns.push({
            role: "assistant",
            content: normalized.reply,
            timestamp: new Date(),
          });
        }

        const userTurns = attempt.turns.filter((t) => t.role === "user" && typeof t.overallScore === "number");
        if (userTurns.length > 0) {
          attempt.averageFluency = Math.round(userTurns.reduce((s, t) => s + (t.fluencyScore || 75), 0) / userTurns.length);
          attempt.averageGrammar = Math.round(userTurns.reduce((s, t) => s + (t.grammarScore || 80), 0) / userTurns.length);
          attempt.averageVocabulary = Math.round(userTurns.reduce((s, t) => s + (t.vocabularyScore || 75), 0) / userTurns.length);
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
      scenarioTitle: attempt.scenarioTitle || attempt.scenario || "Conversation",
      scenarioPrompt: attempt.scenarioPrompt || "",
      targetRole: attempt.targetRole || "",
      turns: (attempt.turns || []).map((t) => ({
        role: t.role,
        content: t.content,
        correctedSentence: t.correctedSentence,
        grammarFeedback: t.grammarFeedback,
        vocabularyFeedback: t.vocabularyFeedback,
        fluencyFeedback: t.fluencyFeedback,
        fluencyScore: t.fluencyScore,
        grammarScore: t.grammarScore,
        vocabularyScore: t.vocabularyScore,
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
        clarity: attempt.averageClarity,
        relevance: attempt.averageRelevance,
        confidence: attempt.averageConfidence,
        overall: attempt.averageOverall,
      },
      createdAt: attempt.createdAt,
      updatedAt: attempt.updatedAt,
    };
  }

  buildPrompt({ text, safeConversation, mode, targetRole = "" }) {
    const meta = COMMUNICATION_MODES[mode] || COMMUNICATION_MODES.casual;

    return `
You are CareerForge AI's Communication & Fluency Coach.

MODE: ${meta.title} (${meta.mode.toUpperCase()})
CONTEXT DESCRIPTION: ${meta.description}
${targetRole ? `TARGET ROLE CONTEXT: Candidate is aiming for/working as: ${targetRole}` : ""}

YOUR OBJECTIVES:
1. Carry on a genuine, natural multi-turn conversation. Do NOT act like a rigid exam tester.
2. Formulate a contextual reply that directly responds to the candidate's last message, remembering prior turns.
3. Keep the conversation moving forward with an appropriate follow-up question or observation.
4. In the background, perform objective linguistic analysis of the candidate's message:
   - Grammar (detect tense inconsistencies, agreement mistakes, structural faults)
   - Vocabulary (identify repetitive words and recommend professional alternatives)
   - Fluency (note flow, continuity, and detected filler words e.g. "basically", "like", "um")
   - Clarity (assess directness and understandable phrasing)
   - Communication Confidence Indicator (cautiously infer from assertive, direct delivery)
   - Relevance (evaluate how well the response addresses the ongoing conversation)
5. Return ONLY a valid JSON object.

PREVIOUS CONVERSATION:
${JSON.stringify(safeConversation, null, 2)}

CANDIDATE'S LATEST MESSAGE:
"${text}"

JSON STRUCTURE:
{
  "reply": "Natural conversational response continuing the dialogue.",
  "correctedSentence": "A polished version of the candidate's sentence if corrections are needed, or empty string.",
  "grammarFeedback": ["Concise grammar observation if any"],
  "vocabularyFeedback": ["Useful professional word/phrase suggestion"],
  "fluencyFeedback": "Short constructive note on conversational flow.",
  "fluencyScore": 82,
  "grammarScore": 85,
  "vocabularyScore": 80,
  "clarityScore": 85,
  "relevanceScore": 90,
  "confidenceScore": 85,
  "overallScore": 84,
  "fillerWords": ["basically", "like"],
  "improvedAnswer": "A natural, professional alternative phrasing."
}
`;
  }

  buildDeterministicFallback({ text, mode, priorTurns = [] }) {
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const hasPunctuation = /[.!?]$/.test(text.trim());
    const fillerWords = analyzeFillerWords(text);

    const grammarTips = [];
    if (!hasPunctuation) {
      grammarTips.push("End your thoughts with proper punctuation for cleaner delivery.");
    }
    if (wordCount < 4) {
      grammarTips.push("Try elaborating slightly to provide complete conversational context.");
    }
    if (/i done|i seen|me and him/i.test(text)) {
      grammarTips.push("Watch standard past tense and pronoun usage (e.g. 'I did', 'He and I').");
    }

    const vocabTips = [];
    if (wordCount < 6) {
      vocabTips.push("Incorporate active verbs to clarify ownership and intent.");
    }
    if (fillerWords.length > 0) {
      vocabTips.push(`Minimize conversational filler phrases like ${fillerWords[0]}.`);
    }

    // Context-aware conversational reply progression
    const userTurnCount = Array.isArray(priorTurns)
      ? priorTurns.filter((t) => t?.role === "user").length
      : 0;

    let replyText = "";
    const lower = text.toLowerCase();

    if (/auth|login|jwt|token|oauth|credential|security/i.test(lower)) {
      replyText = "Handling authentication and security reliably is critical. How did you structure token lifecycle, credential validation, or session revocation?";
    } else if (/database|mongo|postgres|sql|schema|index|query/i.test(lower)) {
      replyText = "Data modeling directly drives system performance. How did you approach schema design, data consistency, or indexing?";
    } else if (/cache|redis|latency|performance|speed|bottleneck/i.test(lower)) {
      replyText = "Performance optimization always involves trade-offs. What metrics did you monitor, and how did caching improve overall response times?";
    } else if (/architecture|microservice|api|service|endpoint/i.test(lower)) {
      replyText = "That architectural pattern offers solid modularity. How did you handle error resilience, service boundaries, or contracts between components?";
    } else if (/team|conflict|disagree|align|stakeholder/i.test(lower)) {
      replyText = "Navigating team dynamics effectively requires empathy and clarity. How did you ensure everyone was aligned on the final direction?";
    } else if (/test|qa|bug|deploy|pipeline|ci\/cd|docker/i.test(lower)) {
      replyText = "Reliable deployment pipelines save significant debugging time. How did automated testing or deployment safeguards prevent regressions?";
    } else if (userTurnCount === 0) {
      const replies = {
        casual: "That's great! What did you find most engaging about that experience?",
        workplace: "Thanks for the update. How does that impact our upcoming milestone or dependencies?",
        meetings: "That's a thoughtful perspective. How do you propose we align the timeline across teams?",
        team: "I understand the situation. What's the best way to sync with them and address the root cause?",
        networking: "Fascinating background! What specific technical challenges are you most energized by lately?",
        interview: "Strong explanation. Can you share a concrete outcome or key lesson learned from that experience?",
      };
      replyText = replies[mode] || replies.casual;
    } else if (userTurnCount === 1) {
      replyText = "What was the most challenging technical or operational hurdle you encountered while executing that?";
    } else {
      replyText = "That provides great clarity on your approach. Reflecting on the outcome, what is the biggest takeaway you would apply to your next project?";
    }

    const gramScore = Math.max(50, 90 - grammarTips.length * 10);
    const fluScore = Math.max(50, 85 - fillerWords.length * 8 + (wordCount >= 10 ? 10 : 0));
    const vocScore = Math.max(50, 80 - (wordCount < 5 ? 10 : 0));
    const claScore = Math.max(50, hasPunctuation ? 85 : 75);
    const relScore = 85;
    const confScore = Math.max(50, 80 - fillerWords.length * 5);
    const overall = Math.round((gramScore + fluScore + vocScore + claScore + relScore + confScore) / 6);

    return {
      reply: replyText,
      correctedSentence: "",
      grammarFeedback: grammarTips,
      vocabularyFeedback: vocabTips,
      fluencyFeedback: fillerWords.length > 0 ? "Good pace, but watch for repetitive filler words." : "Clear, direct conversational pacing.",
      communicationScore: overall,
      fluencyScore: fluScore,
      grammarScore: gramScore,
      vocabularyScore: vocScore,
      clarityScore: claScore,
      relevanceScore: relScore,
      confidenceScore: confScore,
      overallScore: overall,
      fillerWords,
      improvedAnswer: text,
      nextQuestion: "What would be your next step on that?",
    };
  }
}

module.exports = {
  CommunicationService,
  communicationService: new CommunicationService(),
};