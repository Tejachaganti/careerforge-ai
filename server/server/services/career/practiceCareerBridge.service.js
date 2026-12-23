"use strict";

const {
  practicePerformanceService,
} = require("../practice/practicePerformance.service");

const {
  careerIntelligenceService,
} = require("./careerIntelligence.service");

const {
  careerReadinessService,
} = require("./careerReadiness.service");

const {
  nextBestActionService,
} = require("./nextBestAction.service");


function assertUserId(userId) {
  if (!userId) {
    throw new Error("userId is required.");
  }
}


/*
|--------------------------------------------------------------------------
| Convert Practice Performance into Career Evidence
|--------------------------------------------------------------------------
*/

function buildPracticeEvidence(performance) {
  if (!performance || !performance.available) {
    return {
      available: false,
      sessions: 0,
      overall: null,
      byType: {},
      topics: [],
      strengths: [],
      weakAreas: [],
      trend: null,
      recommendedFocus: null,
    };
  }

  return {
    available: true,

    sessions:
      performance.sessions || 0,

    overall:
      performance.overall || null,

    byType:
      performance.byType || {},

    topics:
      performance.topics || [],

    strengths:
      performance.strengths || [],

    weakAreas:
      performance.weakAreas || [],

    trend:
      performance.trend || null,

    recommendedFocus:
      performance.recommendedFocus || null,
  };
}


/*
|--------------------------------------------------------------------------
| Practice → Skill Gap Evidence
|--------------------------------------------------------------------------
|
| We don't replace the existing Skill Gap engine.
| We simply provide practice evidence that it can use.
|--------------------------------------------------------------------------
*/

function buildSkillGapEvidence(performance) {
  const evidence =
    buildPracticeEvidence(
      performance
    );

  return {
    practiceAvailable:
      evidence.available,

    practiceScore:
      evidence.overall?.score ?? null,

    practiceAccuracy:
      evidence.overall?.accuracy ?? null,

    weakAreas:
      evidence.weakAreas,

    strongAreas:
      evidence.strengths,

    topics:
      evidence.topics,

    byType:
      evidence.byType,
  };
}


/*
|--------------------------------------------------------------------------
| Practice → Readiness Evidence
|--------------------------------------------------------------------------
*/

function buildReadinessEvidence(performance) {
  const evidence =
    buildPracticeEvidence(
      performance
    );

  if (!evidence.available) {
    return {
      available: false,
      score: null,
      accuracy: null,
      level: "unknown",
      weakAreas: [],
      strengths: [],
    };
  }

  return {
    available: true,

    score:
      evidence.overall?.score ?? null,

    accuracy:
      evidence.overall?.accuracy ?? null,

    level:
      evidence.overall?.level || "unknown",

    weakAreas:
      evidence.weakAreas,

    strengths:
      evidence.strengths,

    trend:
      evidence.trend,
  };
}


/*
|--------------------------------------------------------------------------
| Practice → Next Best Action Evidence
|--------------------------------------------------------------------------
*/

function buildActionEvidence(performance) {
  const evidence =
    buildPracticeEvidence(
      performance
    );

  if (!evidence.available) {
    return {
      available: false,
      recommendedFocus: null,
      weakAreas: [],
    };
  }

  return {
    available: true,

    recommendedFocus:
      evidence.recommendedFocus,

    weakAreas:
      evidence.weakAreas,

    trend:
      evidence.trend,
  };
}


/*
|--------------------------------------------------------------------------
| Practice Career Bridge
|--------------------------------------------------------------------------
*/

class PracticeCareerBridgeService {
  constructor({
    performanceService =
      practicePerformanceService,

    intelligenceService =
      careerIntelligenceService,

    readinessService =
      careerReadinessService,

    actionService =
      nextBestActionService,
  } = {}) {
    this.performanceService =
      performanceService;

    this.intelligenceService =
      intelligenceService;

    this.readinessService =
      readinessService;

    this.actionService =
      actionService;
  }


  /*
  |--------------------------------------------------------------------------
  | Get Practice Evidence
  |--------------------------------------------------------------------------
  */

  async getPracticeEvidence(
    userId,
    options = {}
  ) {
    assertUserId(userId);

    const performance =
      await this.performanceService.analyze(
        userId,
        options
      );

    return buildPracticeEvidence(
      performance
    );
  }


  /*
  |--------------------------------------------------------------------------
  | Analyze Career Impact
  |--------------------------------------------------------------------------
  */

  async analyze({
    userId,
    profile = {},
    resume = {},
    roleFit = [],
    skillGap = {},
    jobs = {},
    interview = null,
    github = null,
    linkedin = null,
    portfolio = null,
    type,
  }) {
    assertUserId(userId);

    /*
    |--------------------------------------------------------------------------
    | 1. Get real practice performance
    |--------------------------------------------------------------------------
    */

    const performance =
      await this.performanceService.analyze(
        userId,
        { type }
      );

    const practice =
      buildPracticeEvidence(
        performance
      );


    /*
    |--------------------------------------------------------------------------
    | 2. Build shared evidence
    |--------------------------------------------------------------------------
    */

    const practiceSkillEvidence =
      buildSkillGapEvidence(
        performance
      );

    const practiceReadinessEvidence =
      buildReadinessEvidence(
        performance
      );

    const practiceActionEvidence =
      buildActionEvidence(
        performance
      );


    /*
    |--------------------------------------------------------------------------
    | 3. Career Intelligence
    |--------------------------------------------------------------------------
    */

    let intelligence = null;

    if (
      this.intelligenceService &&
      typeof this.intelligenceService.analyze ===
        "function"
    ) {
      intelligence =
        this.intelligenceService.analyze({
          profile,
          resume,
          jobs,
          interview,
          practice,
          github,
          linkedin,
          portfolio,
          roleFit,
          skillGap,
        });
    }


    /*
    |--------------------------------------------------------------------------
    | 4. Career Readiness
    |--------------------------------------------------------------------------
    */

    let readiness = null;

    if (
      this.readinessService &&
      typeof this.readinessService.analyze ===
        "function"
    ) {
      readiness =
        this.readinessService.analyze({
          profile,
          resume,
          roleFit,
          skillGap,
          jobs,
          interview,
          practice,
          github,
          linkedin,
          portfolio,
        });
    }


    /*
    |--------------------------------------------------------------------------
    | 5. Next Best Action
    |--------------------------------------------------------------------------
    */

    let nextBestAction = null;

    if (
      this.actionService &&
      typeof this.actionService.analyze ===
        "function"
    ) {
      nextBestAction =
        this.actionService.analyze({
          careerGoal:
            profile?.careerGoal ||
            profile?.careerGoals ||
            null,

          roleFit,

          skillGap,

          readiness,

          profileReadiness:
            intelligence?.profileReadiness ||
            null,

          resume,

          jobs,

          interview,

          practice,

          github,

          linkedin,

          portfolio,
        });
    }


    /*
    |--------------------------------------------------------------------------
    | 6. Return unified career evidence
    |--------------------------------------------------------------------------
    */

    return {
      version: "1.0",

      generatedAt:
        new Date().toISOString(),

      practice,

      practiceEvidence: {
        skillGap:
          practiceSkillEvidence,

        readiness:
          practiceReadinessEvidence,

        nextBestAction:
          practiceActionEvidence,
      },

      intelligence,

      readiness,

      nextBestAction,
    };
  }
}


module.exports = {
  buildPracticeEvidence,

  buildSkillGapEvidence,

  buildReadinessEvidence,

  buildActionEvidence,

  PracticeCareerBridgeService,

  practiceCareerBridgeService:
    new PracticeCareerBridgeService(),
};