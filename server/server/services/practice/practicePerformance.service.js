"use strict";

const PracticeAttempt = require("../../models/PracticeAttempt");

const PRACTICE_TYPES = [
  "technical",
  "aptitude",
  "verbal",
  "logical_reasoning",
  "coding",
];

function assertUserId(userId) {
  if (!userId) {
    throw new Error("userId is required.");
  }
}

function calculateLevel(score) {
  if (score >= 85) return "strong";
  if (score >= 70) return "good";
  if (score >= 50) return "developing";
  return "weak";
}

function calculateTrend(sessions) {
  if (sessions.length < 2) {
    return {
      available: false,
      direction: "unknown",
      message:
        "Complete at least two practice sessions to measure improvement.",
    };
  }

  const recent = sessions.length <= 3
    ? sessions.slice(0, 1).map((item) => item.score)
    : sessions.slice(0, 3).map((item) => item.score);

  const previous = sessions.length <= 3
    ? sessions.slice(1).map((item) => item.score)
    : sessions.slice(3, 6).map((item) => item.score);

  if (!previous.length) {
    return {
      available: false,
      direction: "unknown",
      message:
        "More practice history is required to calculate a reliable trend.",
    };
  }

  const recentAverage =
    recent.reduce((sum, score) => sum + score, 0) /
    recent.length;

  const previousAverage =
    previous.reduce((sum, score) => sum + score, 0) /
    previous.length;

  const difference =
    Math.round(recentAverage - previousAverage);

  let direction = "stable";

  if (difference >= 5) direction = "improving";
  if (difference <= -5) direction = "declining";

  return {
    available: true,
    direction,
    difference,
    recentAverage: Math.round(recentAverage),
    previousAverage: Math.round(previousAverage),
  };
}

class PracticePerformanceService {
  constructor({ model = PracticeAttempt } = {}) {
    this.model = model;
  }

  async analyze(userId, { type, limit = 100 } = {}) {
    assertUserId(userId);

    const filter = {
      userId,
      status: "completed",
    };

    if (type) {
      if (!PRACTICE_TYPES.includes(type)) {
        throw new Error("Invalid practice type.");
      }

      filter.type = type;
    }

    const safeLimit = Math.min(
      Math.max(Number(limit) || 100, 1),
      500
    );

    const sessions = await this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    if (!sessions.length) {
      return {
        available: false,
        version: "1.0",
        sessions: 0,
        overall: null,
        byType: {},
        topics: [],
        strengths: [],
        weakAreas: [],
        trend: {
          available: false,
          direction: "unknown",
        },
        recommendedFocus: null,
      };
    }

    const totalQuestions = sessions.reduce(
      (sum, session) =>
        sum + Number(session.totalQuestions || 0),
      0
    );

    const attemptedQuestions = sessions.reduce(
      (sum, session) =>
        sum + Number(session.attemptedQuestions || 0),
      0
    );

    const correctAnswers = sessions.reduce(
      (sum, session) =>
        sum + Number(session.correctAnswers || 0),
      0
    );

    const totalTimeSeconds = sessions.reduce(
      (sum, session) =>
        sum + Number(session.totalTimeSeconds || 0),
      0
    );

    const overallScore =
      totalQuestions > 0
        ? Math.round(
            (correctAnswers / totalQuestions) * 100
          )
        : 0;

    const overallAccuracy =
      attemptedQuestions > 0
        ? Math.round(
            (correctAnswers / attemptedQuestions) * 100
          )
        : 0;

    /*
    |--------------------------------------------------------------------------
    | Performance by practice type
    |--------------------------------------------------------------------------
    */

    const byType = {};

    for (const practiceType of PRACTICE_TYPES) {
      const matching = sessions.filter(
        (session) => session.type === practiceType
      );

      if (!matching.length) continue;

      const questions = matching.reduce(
        (sum, session) =>
          sum + Number(session.totalQuestions || 0),
        0
      );

      const attempted = matching.reduce(
        (sum, session) =>
          sum + Number(session.attemptedQuestions || 0),
        0
      );

      const correct = matching.reduce(
        (sum, session) =>
          sum + Number(session.correctAnswers || 0),
        0
      );

      const score =
        questions > 0
          ? Math.round((correct / questions) * 100)
          : 0;

      const accuracy =
        attempted > 0
          ? Math.round((correct / attempted) * 100)
          : 0;

      byType[practiceType] = {
        sessions: matching.length,
        totalQuestions: questions,
        attemptedQuestions: attempted,
        correctAnswers: correct,
        score,
        accuracy,
        level: calculateLevel(score),
      };
    }

    /*
    |--------------------------------------------------------------------------
    | Topic performance
    |--------------------------------------------------------------------------
    */

    const topicStats = {};

    for (const session of sessions) {
      const questions = Array.isArray(session.questions)
        ? session.questions
        : [];

      const answers = Array.isArray(session.answers)
        ? session.answers
        : [];

      const answerMap = new Map(
        answers.map((answer) => [
          String(answer.questionId),
          answer,
        ])
      );

      for (const question of questions) {
        const topic =
          String(question.topic || session.topic || "General")
            .trim();

        if (!topicStats[topic]) {
          topicStats[topic] = {
            topic,
            type: session.type,
            questions: 0,
            attempted: 0,
            correct: 0,
          };
        }

        const stat = topicStats[topic];

        stat.questions += 1;

        const answer = answerMap.get(
          String(question.questionId)
        );

        if (answer) {
          stat.attempted += 1;

          if (answer.correct) {
            stat.correct += 1;
          }
        }
      }
    }

    const topics = Object.values(topicStats)
      .map((stat) => {
        const score =
          stat.questions > 0
            ? Math.round(
                (stat.correct / stat.questions) * 100
              )
            : 0;

        const accuracy =
          stat.attempted > 0
            ? Math.round(
                (stat.correct / stat.attempted) * 100
              )
            : 0;

        return {
          ...stat,
          score,
          accuracy,
          level: calculateLevel(score),
        };
      })
      .sort((a, b) => a.score - b.score);

    /*
    |--------------------------------------------------------------------------
    | Strong + weak areas
    |--------------------------------------------------------------------------
    */

    const weakAreas = topics
      .filter(
        (topic) =>
          topic.questions >= 2 &&
          topic.score < 70
      )
      .slice(0, 5)
      .map((topic) => ({
        area: topic.topic,
        type: topic.type,
        score: topic.score,
        accuracy: topic.accuracy,
        reason:
          topic.score < 50
            ? "Performance is currently weak in this area."
            : "Performance needs improvement in this area.",
      }));

    const strengths = topics
      .filter(
        (topic) =>
          topic.questions >= 2 &&
          topic.score >= 80
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((topic) => ({
        area: topic.topic,
        type: topic.type,
        score: topic.score,
        accuracy: topic.accuracy,
        reason:
          "Consistent practice performance indicates strength in this area.",
      }));

    /*
    |--------------------------------------------------------------------------
    | Trend
    |--------------------------------------------------------------------------
    */

    const trend = calculateTrend(sessions);

    /*
    |--------------------------------------------------------------------------
    | Recommended Focus
    |--------------------------------------------------------------------------
    */

    let recommendedFocus = null;

    if (weakAreas.length) {
      const weakest = weakAreas[0];

      recommendedFocus = {
        type: "practice",
        priority:
          weakest.score < 50
            ? "HIGH"
            : "MEDIUM",
        topic: weakest.area,
        practiceType: weakest.type,
        title: `Improve ${weakest.area}`,
        reason:
          `Your current performance in ${weakest.area} is ${weakest.score}%.`,
        action:
          `Complete another ${weakest.type} practice session focused on ${weakest.area}.`,
      };
    } else if (
      trend.available &&
      trend.direction === "declining"
    ) {
      recommendedFocus = {
        type: "practice",
        priority: "HIGH",
        title: "Reverse the performance decline",
        reason:
          "Recent practice performance is lower than your earlier results.",
        action:
          "Review recent mistakes and complete targeted practice.",
      };
    } else {
      recommendedFocus = {
        type: "practice",
        priority: "LOW",
        title: "Continue practice",
        reason:
          "No major weak area has been detected from the available practice evidence.",
        action:
          "Continue mixed practice to maintain and improve your performance.",
      };
    }

    return {
      available: true,

      version: "1.0",

      generatedAt:
        new Date().toISOString(),

      sessions:
        sessions.length,

      overall: {
        score: overallScore,
        accuracy: overallAccuracy,
        totalQuestions,
        attemptedQuestions,
        correctAnswers,
        totalTimeSeconds,
        level: calculateLevel(overallScore),
      },

      byType,

      topics,

      strengths,

      weakAreas,

      trend,

      recommendedFocus,
    };
  }
}

module.exports = {
  PracticePerformanceService,
  practicePerformanceService:
    new PracticePerformanceService(),
};