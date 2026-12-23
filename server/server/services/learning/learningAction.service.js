"use strict";

const {
  learningSessionService,
} = require("./learningSession.service");

const {
  learningPracticeService,
} = require("./learningPractice.service");


class LearningActionService {
  constructor({
    session = learningSessionService,
    practice = learningPracticeService,
  } = {}) {
    this.session = session;
    this.practice = practice;
  }


  async execute({
    userId,
    action,
    skill,
    level = "beginner",
    goal = "",
  } = {}) {

    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!action || !action.type) {
      throw new Error("Learning action is required.");
    }

    if (!skill) {
      throw new Error("skill is required.");
    }


    const normalizedSkill =
      String(skill)
        .trim()
        .toLowerCase();


    switch (action.type) {

      /*
       * ----------------------------------------------------
       * LEARN
       * ----------------------------------------------------
       */

      case "learn_skill":

        return {
          type: "learn_skill",

          skill: normalizedSkill,

          session:
            await this.session.startSession({
              userId,

              skill:
                normalizedSkill,

              level,

              goal:
                goal ||
                `Become job-ready in ${normalizedSkill}.`,
            }),
        };


      /*
       * ----------------------------------------------------
       * REVIEW
       * ----------------------------------------------------
       *
       * Review intentionally uses the existing
       * learning-session engine.
       *
       * We are NOT creating another review engine.
       */

      case "review":

        return {
          type: "review",

          skill: normalizedSkill,

          session:
            await this.session.startSession({
              userId,

              skill:
                normalizedSkill,

              level,

              goal:
                goal ||
                `Review ${normalizedSkill} fundamentals, focus on weak areas, and retake the assessment.`,
            }),
        };


      /*
       * ----------------------------------------------------
       * PRACTICE
       * ----------------------------------------------------
       *
       * Reuse the existing LearningPracticeService.
       */

      case "practice":

        return {
          type: "practice",

          skill: normalizedSkill,

          practice:
            await this.practice.createPracticeSession({
              userId,

              skill:
                normalizedSkill,

              level,

              count: 5,
            }),
        };


      /*
       * ----------------------------------------------------
       * PROJECT
       * ----------------------------------------------------
       *
       * Project execution is intentionally not invented here.
       *
       * The router returns a project action until the existing
       * project/coding engine is connected.
       */

      case "project":

        return {
          type: "project",

          skill: normalizedSkill,

          status: "ready",

          action:
            `Build and complete a practical project using ${normalizedSkill}.`,
        };


      /*
       * ----------------------------------------------------
       * UNKNOWN ACTION
       * ----------------------------------------------------
       */

      default:

        throw new Error(
          `Unsupported learning action: ${action.type}`
        );
    }
  }
}


module.exports = {
  LearningActionService,

  learningActionService:
    new LearningActionService(),
};