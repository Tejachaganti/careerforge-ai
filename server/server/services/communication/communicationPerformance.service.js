"use strict";

const CommunicationAttempt = require("../../models/CommunicationAttempt");

function isModelReady(model) {
  if (!model) return false;
  if (!model.db) return true;
  return model.db.readyState === 1;
}

class CommunicationPerformanceService {
  constructor({ model = CommunicationAttempt, attemptModel } = {}) {
    this.model = attemptModel || model;
  }

  async analyze(userId) {
    const emptyResponse = {
      available: false,
      score: null,
      sessions: 0,
      totalSessions: 0,
      completedSessions: 0,
      averageOverall: null,
      averageFluency: null,
      averageGrammar: null,
      averageVocabulary: null,
      averageSentenceConstruction: null,
      vocabularyCount: 0,
      voiceSessionsCount: 0,
      speakingFluencyAvailable: false,
      averageClarity: null,
      averageConfidence: null,
      trend: null,
      trendStatus: "insufficient_data",
      frequentCorrections: [],
      strengths: [],
      weakAreas: [],
      recommendations: [],
    };

    if (!userId || !isModelReady(this.model)) {
      return emptyResponse;
    }

    try {
      const attempts = await this.model
        .find({ userId })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();

      if (!attempts || attempts.length === 0) {
        return {
          ...emptyResponse,
          trendReason: "No communication sessions recorded yet.",
        };
      }

      const validAttempts = attempts.filter((a) => typeof a.averageOverall === "number");
      const completedAttempts = attempts.filter((a) => a.status === "completed");
      const voiceAttempts = attempts.filter((a) => Boolean(a.hasVoiceEvidence));
      const vocabSet = new Set();
      const sentenceScores = [];

      for (const att of attempts) {
        if (typeof att.averageSentenceConstruction === "number") {
          sentenceScores.push(att.averageSentenceConstruction);
        }
        for (const t of att.turns || []) {
          if (Array.isArray(t?.vocabularyLearned)) {
            t.vocabularyLearned.forEach((v) => v && vocabSet.add(String(v).trim()));
          } else if (Array.isArray(t?.vocabularyFeedback)) {
            t.vocabularyFeedback.forEach((v) => v && vocabSet.add(String(v).trim()));
          }
          if (typeof t?.sentenceConstructionScore === "number") {
            sentenceScores.push(t.sentenceConstructionScore);
          }
        }
      }

      const avgSentenceConstruction =
        sentenceScores.length > 0
          ? Math.round(sentenceScores.reduce((s, n) => s + n, 0) / sentenceScores.length)
          : null;

      if (validAttempts.length < 2) {
        const single = validAttempts[0];
        return {
          available: Boolean(single),
          score: single?.averageOverall ?? null,
          averageOverall: single?.averageOverall ?? null,
          sessions: attempts.length,
          totalSessions: attempts.length,
          completedSessions: completedAttempts.length,
          averageFluency: single?.averageFluency ?? null,
          averageGrammar: single?.averageGrammar ?? null,
          averageVocabulary: single?.averageVocabulary ?? null,
          averageSentenceConstruction: avgSentenceConstruction,
          vocabularyCount: vocabSet.size,
          voiceSessionsCount: voiceAttempts.length,
          speakingFluencyAvailable: voiceAttempts.length > 0,
          averageClarity: single?.averageClarity ?? null,
          averageConfidence: single?.averageConfidence ?? null,
          trend: null,
          trendStatus: "insufficient_data",
          trendReason: "Complete at least 2 sessions to establish a communication trend.",
          frequentCorrections: single?.commonMistakes || [],
          strengths: single?.summary?.strengths || [
            "Engaging in English writing/conversation practice",
          ],
          weakAreas: single?.summary?.focusAreas || [],
          recommendations: single?.summary?.practiceRecommendation?.action
            ? [single.summary.practiceRecommendation.action]
            : ["Complete one more practice session to unlock personalized trend insights."],
          history: validAttempts.map((a) => ({
            sessionId: a.sessionId,
            mode: a.mode,
            scenario: a.scenarioTitle || a.scenario,
            overallScore: a.averageOverall,
            fluencyScore: a.averageFluency,
            grammarScore: a.averageGrammar,
            vocabularyScore: a.averageVocabulary,
            clarityScore: a.averageClarity,
            confidenceScore: a.averageConfidence,
            date: a.createdAt,
          })),
        };
      }

      const count = validAttempts.length;
      const avgScore = Math.round(
        validAttempts.reduce((acc, a) => acc + (a.averageOverall || 70), 0) / count
      );
      const avgFluency = Math.round(
        validAttempts.reduce((acc, a) => acc + (a.averageFluency || 70), 0) / count
      );
      const avgGrammar = Math.round(
        validAttempts.reduce((acc, a) => acc + (a.averageGrammar || 70), 0) / count
      );
      const avgVocabulary = Math.round(
        validAttempts.reduce((acc, a) => acc + (a.averageVocabulary || 70), 0) / count
      );
      const avgClarity = Math.round(
        validAttempts.reduce((acc, a) => acc + (a.averageClarity || a.averageOverall || 75), 0) / count
      );
      const avgConfidence = Math.round(
        validAttempts.reduce((acc, a) => acc + (a.averageConfidence || 75), 0) / count
      );

      const mistakeCounts = {};
      for (const attempt of validAttempts) {
        if (Array.isArray(attempt.commonMistakes)) {
          for (const corr of attempt.commonMistakes) {
            const clean = String(corr).trim();
            if (clean) mistakeCounts[clean] = (mistakeCounts[clean] || 0) + 1;
          }
        }
      }

      const frequentCorrections = Object.entries(mistakeCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([mistake]) => mistake);

      const strengths = [];
      const weakAreas = [];
      const recommendations = [];

      if (avgFluency >= 75) strengths.push("Natural conversational flow and pacing");
      else {
        weakAreas.push("Sentence structuring and conversational flow");
        recommendations.push("Practice multi-sentence responses in Casual or Workplace scenarios.");
      }

      if (avgGrammar >= 75) strengths.push("Consistent grammatical accuracy and tense alignment");
      else {
        weakAreas.push("Grammar consistency and sentence structure");
        recommendations.push("Review verb tenses and subject-verb agreement in sentence feedback cards.");
      }

      if (avgVocabulary >= 75) strengths.push("Diverse and professional vocabulary");
      else {
        weakAreas.push("Professional phrasing and lexical variety");
        recommendations.push("Adopt suggested alternative vocabulary phrases across new turns.");
      }

      if (avgClarity >= 75) strengths.push("Direct, easily understandable phrasing");
      else weakAreas.push("Communication clarity and directness");

      if (avgConfidence >= 80) strengths.push("High assertive communication confidence");
      if (voiceAttempts.length === 0) {
        recommendations.push("Try speaking with the microphone or Pronunciation modal to measure speaking pace.");
      }

      let trend = "steady";
      const mid = Math.floor(validAttempts.length / 2);
      const recent =
        validAttempts.slice(0, mid).reduce((s, a) => s + (a.averageOverall || 70), 0) / mid;
      const older =
        validAttempts.slice(mid).reduce((s, a) => s + (a.averageOverall || 70), 0) /
        (validAttempts.length - mid);
      const improvementDelta = Math.round(recent - older);

      if (recent >= older + 4) trend = "improving";
      else if (recent <= older - 4) trend = "declining";

      return {
        available: true,
        score: avgScore,
        averageOverall: avgScore,
        sessions: attempts.length,
        totalSessions: attempts.length,
        completedSessions: completedAttempts.length,
        averageFluency: avgFluency,
        averageGrammar: avgGrammar,
        averageVocabulary: avgVocabulary,
        averageSentenceConstruction: avgSentenceConstruction,
        vocabularyCount: vocabSet.size,
        voiceSessionsCount: voiceAttempts.length,
        speakingFluencyAvailable: voiceAttempts.length > 0,
        averageClarity: avgClarity,
        averageConfidence: avgConfidence,
        trend,
        improvementDelta,
        trendStatus: "evaluated",
        frequentCorrections,
        strengths: strengths.length ? strengths : ["Active conversational engagement"],
        weakAreas: weakAreas.length ? weakAreas : ["Advanced professional vocabulary"],
        recommendations: recommendations.length
          ? recommendations
          : ["Maintain momentum with Workplace and Interview scenarios."],
        history: validAttempts.slice(0, 10).map((a) => ({
          sessionId: a.sessionId,
          mode: a.mode,
          scenario: a.scenarioTitle || a.scenario,
          overallScore: a.averageOverall,
          fluencyScore: a.averageFluency,
          grammarScore: a.averageGrammar,
          vocabularyScore: a.averageVocabulary,
          clarityScore: a.averageClarity,
          confidenceScore: a.averageConfidence,
          date: a.createdAt,
        })),
      };
    } catch (err) {
      console.warn("Error calculating communication performance:", err.message);
      return emptyResponse;
    }
  }
}

module.exports = {
  CommunicationPerformanceService,
  communicationPerformanceService: new CommunicationPerformanceService(),
};
