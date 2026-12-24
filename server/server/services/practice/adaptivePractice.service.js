"use strict";

const DIFFICULTIES = ["easy", "medium", "hard"];

function normalizeTopic(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function evaluateAdaptiveEvidence({ sessions = [], topic, requestedDifficulty = "medium" } = {}) {
  const target = normalizeTopic(topic);
  const relevantSessions = sessions.filter((session) => {
    if (session?.status && session.status !== "completed") return false;
    return !target || normalizeTopic(session?.topic) === target || (session?.questions || []).some((question) => normalizeTopic(question?.topic || session.topic) === target);
  });

  const baseDifficulty = DIFFICULTIES.includes(requestedDifficulty)
    ? requestedDifficulty
    : (DIFFICULTIES.includes(relevantSessions[0]?.difficulty) ? relevantSessions[0].difficulty : "medium");
  const topicResponses = [];
  for (const session of relevantSessions) {
    const answers = new Map((session.answers || []).map((answer) => [String(answer.questionId), answer]));
    for (const question of session.questions || []) {
      const questionTopic = normalizeTopic(question.topic || session.topic);
      if (target && questionTopic !== target) continue;
      const answer = answers.get(String(question.questionId));
      if (answer && typeof answer.correct === "boolean") {
        topicResponses.push({
          correct: answer.correct,
          sessionId: session.sessionId,
          difficulty: DIFFICULTIES.includes(question.difficulty) ? question.difficulty : session.difficulty,
        });
      }
    }
  }

  const responses = topicResponses.filter((response) => response.difficulty === baseDifficulty);
  const sessionCount = new Set(responses.map((response) => response.sessionId).filter(Boolean)).size;
  const correct = responses.filter((response) => response.correct).length;
  const incorrect = responses.length - correct;
  const accuracy = responses.length ? Math.round((correct / responses.length) * 100) : null;
  const enoughEvidence = responses.length >= 5 && sessionCount >= 2;

  let recommendedDifficulty = baseDifficulty;
  let decision = "insufficient_evidence";
  let reason = "Complete at least 5 answered questions across 2 sessions in this topic before changing difficulty.";
  if (enoughEvidence && accuracy >= 85) {
    recommendedDifficulty = DIFFICULTIES[Math.min(DIFFICULTIES.indexOf(baseDifficulty) + 1, DIFFICULTIES.length - 1)];
    decision = recommendedDifficulty === baseDifficulty ? "maintain_at_maximum" : "increase";
    reason = `Accuracy is ${accuracy}% across ${sessionCount} sessions, showing consistent mastery at ${baseDifficulty} difficulty.`;
  } else if (enoughEvidence && (accuracy <= 50 || incorrect >= 3)) {
    recommendedDifficulty = DIFFICULTIES[Math.max(DIFFICULTIES.indexOf(baseDifficulty) - 1, 0)];
    decision = recommendedDifficulty === baseDifficulty ? "maintain_at_minimum" : "decrease";
    reason = `${incorrect} incorrect responses across ${sessionCount} sessions indicate this topic needs reinforcement before increasing difficulty.`;
  } else if (enoughEvidence) {
    decision = "maintain";
    reason = `Performance is developing at ${accuracy}% across ${sessionCount} sessions; keep the current difficulty and continue practice.`;
  }

  return {
    topic: topic || null,
    accuracy,
    answered: responses.length,
    topicAnswered: topicResponses.length,
    sessions: sessionCount,
    correct,
    incorrect,
    baseDifficulty,
    recommendedDifficulty,
    decision,
    reason,
    evidenceSufficient: enoughEvidence,
  };
}

class AdaptivePracticeService {
  constructor({ model } = {}) {
    this.model = model || require("../../models/PracticeAttempt");
  }

  async analyze({ userId, topic, requestedDifficulty = "medium" } = {}) {
    if (!userId) throw new Error("userId is required.");
    let sessions = [];
    const isReady = !this.model?.db || this.model.db.readyState === 1;
    if (isReady && typeof this.model?.find === "function") {
      try {
        sessions = await this.model.find({ userId, status: "completed" })
          .select("sessionId topic difficulty questions.questionId questions.topic questions.difficulty questions.concept questions.skill answers.questionId answers.correct status completedAt")
          .sort({ completedAt: -1 })
          .limit(30)
          .lean();
      } catch (_) {
        sessions = [];
      }
    }
    return evaluateAdaptiveEvidence({ sessions, topic, requestedDifficulty });
  }
}

module.exports = {
  AdaptivePracticeService,
  adaptivePracticeService: new AdaptivePracticeService(),
  evaluateAdaptiveEvidence,
};
