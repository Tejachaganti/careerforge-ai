"use strict";

const InterviewAttempt =
  require("../../models/InterviewAttempt");

const INTERVIEW_TYPES = [
  "technical",
  "behavioral",
  "hr",
  "mixed",
];

function calculateLevel(score) {
  if (score >= 85) return "strong";
  if (score >= 70) return "good";
  if (score >= 50) return "developing";
  return "weak";
}

function average(values) {
  const valid = values.filter(
    (value) => Number.isFinite(value)
  );

  if (!valid.length) {
    return null;
  }

  return Math.round(
    valid.reduce(
      (sum, value) => sum + value,
      0
    ) / valid.length
  );
}

function calculateTrend(sessions) {
  if (sessions.length < 2) {
    return {
      available: false,
      direction: "unknown",
      message:
        "Complete at least two interviews to measure improvement.",
    };
  }

  const recent = sessions
    .slice(0, Math.min(3, sessions.length))
    .map(
      (session) =>
        session.evaluation?.overallScore
    )
    .filter(
      (score) => Number.isFinite(score)
    );

  const previous = sessions
    .slice(
      Math.min(3, sessions.length),
      Math.min(6, sessions.length)
    )
    .map(
      (session) =>
        session.evaluation?.overallScore
    )
    .filter(
      (score) => Number.isFinite(score)
    );

  if (!recent.length || !previous.length) {
    return {
      available: false,
      direction: "unknown",
      message:
        "More completed interviews are required to calculate a reliable trend.",
    };
  }

  const recentAverage =
    average(recent);

  const previousAverage =
    average(previous);

  const difference =
    recentAverage - previousAverage;

  let direction = "stable";

  if (difference >= 5) {
    direction = "improving";
  }

  if (difference <= -5) {
    direction = "declining";
  }

  return {
    available: true,
    direction,
    difference,
    recentAverage,
    previousAverage,
  };
}

class InterviewPerformanceService {
  constructor({
    model = InterviewAttempt,
  } = {}) {
    this.model = model;
  }

  async analyze(
    userId,
    {
      type,
      targetRole,
      limit = 100,
    } = {}
  ) {
    if (!userId) {
      throw new Error(
        "userId is required."
      );
    }

    const filter = {
      userId,
      status: "completed",
    };

    if (type) {
      if (!INTERVIEW_TYPES.includes(type)) {
        throw new Error(
          "Invalid interview type."
        );
      }

      filter.type = type;
    }

    if (targetRole) {
      filter.targetRole =
        String(targetRole).trim();
    }

    const safeLimit = Math.min(
      Math.max(
        Number(limit) || 100,
        1
      ),
      500
    );

    const sessions =
      await this.model
        .find(filter)
        .sort({
          createdAt: -1,
        })
        .limit(safeLimit)
        .lean();

    if (!sessions.length) {
      return {
        available: false,

        version: "1.0",

        sessions: 0,

        overall: null,

        dimensions: {
          technical: null,
          communication: null,
          confidence: null,
          relevance: null,
          problemSolving: null,
        },

        byType: {},

        strengths: [],

        weakAreas: [],

        recommendations: [],

        trend: {
          available: false,
          direction: "unknown",
        },
      };
    }

    const evaluations =
      sessions
        .map(
          (session) =>
            session.evaluation || {}
        );

    const overallScore =
      average(
        evaluations.map(
          (evaluation) =>
            evaluation.overallScore
        )
      );

    const dimensions = {
      technical:
        average(
          evaluations.map(
            (evaluation) =>
              evaluation.technicalScore
          )
        ),

      communication:
        average(
          evaluations.map(
            (evaluation) =>
              evaluation.communicationScore
          )
        ),

      confidence:
        average(
          evaluations.map(
            (evaluation) =>
              evaluation.confidenceScore
          )
        ),

      relevance:
        average(
          evaluations.map(
            (evaluation) =>
              evaluation.relevanceScore
          )
        ),

      problemSolving:
        average(
          evaluations.map(
            (evaluation) =>
              evaluation.problemSolvingScore
          )
        ),
    };

    /*
    |--------------------------------------------------------------------------
    | Performance by interview type
    |--------------------------------------------------------------------------
    */

    const byType = {};

    for (
      const interviewType of
        INTERVIEW_TYPES
    ) {
      const matching =
        sessions.filter(
          (session) =>
            session.type ===
            interviewType
        );

      if (!matching.length) {
        continue;
      }

      const typeEvaluations =
        matching.map(
          (session) =>
            session.evaluation || {}
        );

      const score =
        average(
          typeEvaluations.map(
            (evaluation) =>
              evaluation.overallScore
          )
        );

      byType[interviewType] = {
        sessions:
          matching.length,

        score,

        level:
          score === null
            ? "unknown"
            : calculateLevel(score),

        technical:
          average(
            typeEvaluations.map(
              (evaluation) =>
                evaluation.technicalScore
            )
          ),

        communication:
          average(
            typeEvaluations.map(
              (evaluation) =>
                evaluation.communicationScore
            )
          ),

        confidence:
          average(
            typeEvaluations.map(
              (evaluation) =>
                evaluation.confidenceScore
            )
          ),

        relevance:
          average(
            typeEvaluations.map(
              (evaluation) =>
                evaluation.relevanceScore
            )
          ),

        problemSolving:
          average(
            typeEvaluations.map(
              (evaluation) =>
                evaluation.problemSolvingScore
            )
          ),
      };
    }

    /*
    |--------------------------------------------------------------------------
    | Strengths
    |--------------------------------------------------------------------------
    */

    const strengthFrequency =
      {};

    for (const evaluation of evaluations) {
      const strengths =
        Array.isArray(
          evaluation.strengths
        )
          ? evaluation.strengths
          : [];

      for (const strength of strengths) {
        const key =
          String(strength).trim();

        if (!key) continue;

        strengthFrequency[key] =
          (strengthFrequency[key] || 0) +
          1;
      }
    }

    const strengths =
      Object.entries(
        strengthFrequency
      )
        .sort(
          (a, b) => b[1] - a[1]
        )
        .slice(0, 10)
        .map(
          ([area, frequency]) => ({
            area,
            frequency,
            reason:
              "This strength has appeared repeatedly in interview evaluations.",
          })
        );

    /*
    |--------------------------------------------------------------------------
    | Weak Areas
    |--------------------------------------------------------------------------
    */

    const weakFrequency = {};

    for (const evaluation of evaluations) {
      const weakAreas =
        Array.isArray(
          evaluation.weakAreas
        )
          ? evaluation.weakAreas
          : [];

      for (const area of weakAreas) {
        const key =
          String(area).trim();

        if (!key) continue;

        weakFrequency[key] =
          (weakFrequency[key] || 0) +
          1;
      }
    }

    const weakAreas =
      Object.entries(
        weakFrequency
      )
        .sort(
          (a, b) => b[1] - a[1]
        )
        .slice(0, 10)
        .map(
          ([area, frequency]) => ({
            area,
            frequency,
            reason:
              "This weakness has appeared repeatedly in interview evaluations.",
          })
        );

    /*
    |--------------------------------------------------------------------------
    | Recommendations
    |--------------------------------------------------------------------------
    */

    const recommendationFrequency =
      {};

    for (const evaluation of evaluations) {
      const recommendations =
        Array.isArray(
          evaluation.recommendations
        )
          ? evaluation.recommendations
          : [];

      for (
        const recommendation
        of recommendations
      ) {
        const key =
          String(
            recommendation
          ).trim();

        if (!key) continue;

        recommendationFrequency[key] =
          (recommendationFrequency[key] || 0) +
          1;
      }
    }

    const recommendations =
      Object.entries(
        recommendationFrequency
      )
        .sort(
          (a, b) => b[1] - a[1]
        )
        .slice(0, 10)
        .map(
          ([recommendation]) =>
            recommendation
        );

    /*
    |--------------------------------------------------------------------------
    | Dimension Weakness Detection
    |--------------------------------------------------------------------------
    */

    const dimensionEntries = [
      [
        "technical",
        dimensions.technical,
      ],
      [
        "communication",
        dimensions.communication,
      ],
      [
        "confidence",
        dimensions.confidence,
      ],
      [
        "relevance",
        dimensions.relevance,
      ],
      [
        "problemSolving",
        dimensions.problemSolving,
      ],
    ];

    const weakDimensions =
      dimensionEntries
        .filter(
          ([, score]) =>
            score !== null &&
            score < 70
        )
        .sort(
          (a, b) =>
            a[1] - b[1]
        )
        .map(
          ([dimension, score]) => ({
            area: dimension,
            score,
            reason:
              `Interview performance in ${dimension} is below the 70% target.`,
          })
        );

    /*
    |--------------------------------------------------------------------------
    | Trend
    |--------------------------------------------------------------------------
    */

    const trend =
      calculateTrend(
        sessions
      );

    /*
    |--------------------------------------------------------------------------
    | Recommended Focus
    |--------------------------------------------------------------------------
    */

    let recommendedFocus = null;

    if (weakDimensions.length) {
      const weakest =
        weakDimensions[0];

      recommendedFocus = {
        type: "interview",
        priority:
          weakest.score < 50
            ? "HIGH"
            : "MEDIUM",

        title:
          `Improve ${weakest.area}`,

        reason:
          `Your average ${weakest.area} score is ${weakest.score}%.`,

        action:
          `Complete another interview focused on improving ${weakest.area}.`,

        expectedOutcome:
          "Improve interview performance and career readiness.",
      };
    } else if (
      weakAreas.length
    ) {
      const weakest =
        weakAreas[0];

      recommendedFocus = {
        type: "interview",
        priority: "MEDIUM",

        title:
          `Practice ${weakest.area}`,

        reason:
          `This weakness has appeared in ${weakest.frequency} interview evaluation(s).`,

        action:
          `Practice interview questions related to ${weakest.area}.`,

        expectedOutcome:
          "Reduce recurring interview weaknesses.",
      };
    } else if (
      trend.available &&
      trend.direction ===
        "declining"
    ) {
      recommendedFocus = {
        type: "interview",
        priority: "HIGH",

        title:
          "Reverse interview performance decline",

        reason:
          "Recent interview performance is lower than earlier performance.",

        action:
          "Review recent interview mistakes and complete targeted mock interviews.",

        expectedOutcome:
          "Restore and improve interview performance.",
      };
    } else {
      recommendedFocus = {
        type: "interview",
        priority: "LOW",

        title:
          "Continue interview practice",

        reason:
          "No major interview weakness has been detected from the available evidence.",

        action:
          "Continue mixed technical and behavioral interview practice.",

        expectedOutcome:
          "Maintain and improve interview readiness.",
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
        score:
          overallScore,

        level:
          overallScore === null
            ? "unknown"
            : calculateLevel(
                overallScore
              ),
      },

      dimensions,

      byType,

      strengths,

      weakAreas: [
        ...weakDimensions,
        ...weakAreas,
      ].slice(0, 10),

      recommendations,

      trend,

      recommendedFocus,
    };
  }
}

module.exports = {
  InterviewPerformanceService,

  interviewPerformanceService:
    new InterviewPerformanceService(),

  calculateLevel,
  calculateTrend,
};