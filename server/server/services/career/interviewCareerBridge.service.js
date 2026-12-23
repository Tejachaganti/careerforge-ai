"use strict";

const {
  interviewPerformanceService,
} = require("../interview/interviewPerformance.service");

const {
  careerReadinessService,
} = require("./careerReadiness.service");

const {
  nextBestActionService,
} = require("./nextBestAction.service");


class InterviewCareerBridgeService {

  constructor({
    performanceService = interviewPerformanceService,
    readinessService = careerReadinessService,
    nextActionService = nextBestActionService,
  } = {}) {

    this.performanceService =
      performanceService;

    this.readinessService =
      readinessService;

    this.nextActionService =
      nextActionService;
  }


  /*
   * ---------------------------------------------------------
   * Convert Interview Performance into Career Evidence
   * ---------------------------------------------------------
   */

  buildInterviewEvidence(
    performance
  ) {

    if (
      !performance ||
      !performance.available
    ) {
      return null;
    }

    const score =
      performance.overall?.score;

    if (
      score == null ||
      !Number.isFinite(
        Number(score)
      )
    ) {
      return null;
    }

    return {
      score: Number(score),

      level:
        performance.overall?.level ||
        null,

      sessions:
        performance.sessions || 0,

      dimensions:
        performance.dimensions || {},

      byType:
        performance.byType || {},

      strengths:
        performance.strengths || [],

      weakAreas:
        performance.weakAreas || [],

      recommendations:
        performance.recommendations ||
        [],

      trend:
        performance.trend || null,

      verified: true,

      source:
        "interview_performance",
    };
  }


  /*
   * ---------------------------------------------------------
   * Build Career Intelligence
   * ---------------------------------------------------------
   */

  async analyze({
    userId,

    profile = null,

    resume = null,

    roleFit = [],

    skillGap = null,

    jobs = null,

    practice = null,

    github = null,

    linkedin = null,

    portfolio = null,

    profileReadiness = null,

    careerGoal = null,

    targetRole = null,

    interviewType = null,
  } = {}) {

    if (!userId) {
      throw new Error(
        "userId is required."
      );
    }


    /*
     * 1. Get aggregated interview performance
     */

    const performance =
      await this.performanceService.analyze(
        userId,
        {
          type:
            interviewType || undefined,

          targetRole:
            targetRole || undefined,
        }
      );


    /*
     * 2. Convert performance into
     *    Career Intelligence evidence
     */

    const interview =
      this.buildInterviewEvidence(
        performance
      );


    /*
     * 3. Calculate career readiness
     */

    const readiness =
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


    /*
     * 4. Calculate next best action
     */

    const nextBestAction =
      this.nextActionService.analyze({

        careerGoal:
          careerGoal ||
          profile?.careerGoal ||
          null,

        roleFit,

        skillGap,

        readiness,

        profileReadiness,

        interview,

        practice,

        github,

        linkedin,

        portfolio,

        resume,
      });


    return {

      available:
        Boolean(interview),

      interviewPerformance:
        performance,

      interviewEvidence:
        interview,

      readiness,

      nextBestAction,

      integration: {

        interview:
          Boolean(interview),

        careerReadiness:
          Boolean(readiness),

        nextBestAction:
          Boolean(
            nextBestAction?.available
          ),
      },
    };
  }
}


module.exports = {

  InterviewCareerBridgeService,

  interviewCareerBridgeService:
    new InterviewCareerBridgeService(),
};