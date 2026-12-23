"use strict";

const {
  learningSessionService,
} = require("../services/learning/learningSession.service");

const {
  learningEvaluationService,
} = require("../services/learning/learningEvaluation.service");

const {
  learningProgressService,
} = require("../services/learning/learningProgress.service");

const {
  learningPracticeService,
} = require("../services/learning/learningPractice.service");

const {
  learningActionService,
} = require("../services/learning/learningAction.service");



const startSession = async (req, res) => {
  try {
    const result =
      await learningSessionService.startSession({
        userId: req.user._id,
        skill: req.body.skill,
        level: req.body.level,
        goal: req.body.goal,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error(
      "LEARNING SESSION ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        error?.message ||
        "Learning session failed.",
    });
  }
};

const evaluateSession = async (req, res) => {
  try {
    const {
      sessionId,
      answers = [],
    } = req.body || {};

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: "sessionId is required.",
      });
    }

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "answers must be an array.",
      });
    }

    const result =
      await learningSessionService.evaluateSession({
        userId: req.user._id,
        sessionId,
        answers,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error(
      "LEARNING SESSION EVALUATION ERROR:",
      error
    );

    return res.status(400).json({
      success: false,
      message:
        error?.message ||
        "Learning session evaluation failed.",
    });
  }
};

const startLearningPractice = async (req, res) => {
  try {
    const {
      skill,
      level = "medium",
      count = 5,
    } = req.body || {};

    const result =
      await learningPracticeService.createPracticeSession({
        userId: req.user._id,
        skill,
        level,
        count,
      });

    return res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error(
      "LEARNING PRACTICE ERROR:",
      error
    );

    return res.status(400).json({
      success: false,
      message:
        error?.message ||
        "Learning practice failed.",
    });
  }
};

const submitLearningPractice = async (req, res) => {
  try {
    const {
      sessionId,
      skill,
      answers = [],
    } = req.body || {};

    const result =
      await learningPracticeService.submitPracticeSession({
        userId: req.user._id,
        sessionId,
        skill,
        answers,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error(
      "LEARNING PRACTICE SUBMIT ERROR:",
      error
    );

    return res.status(400).json({
      success: false,
      message:
        error?.message ||
        "Learning practice submission failed.",
    });
  }
};

const executeNextLearningAction = async (req, res) => {
  try {

    const {
      skill,
      level = "beginner",
      goal = "",
      action,
    } = req.body || {};


    if (!skill) {
      return res.status(400).json({
        success: false,
        message: "skill is required.",
      });
    }


    if (!action || !action.type) {
      return res.status(400).json({
        success: false,
        message: "action.type is required.",
      });
    }


    const result =
      await learningActionService.execute({

        userId:
          req.user._id,

        action,

        skill,

        level,

        goal,
      });


    return res.status(200).json({
      success: true,

      data: {
        action:
          action.type,

        skill,

        result,
      },
    });

  } catch (error) {

    console.error(
      "NEXT LEARNING ACTION ERROR:",
      error
    );


    return res.status(400).json({
      success: false,

      message:
        error?.message ||
        "Unable to execute learning action.",
    });
  }
};

module.exports = {
  startSession,
  evaluateSession,
  startLearningPractice,
  submitLearningPractice,
  executeNextLearningAction,
};