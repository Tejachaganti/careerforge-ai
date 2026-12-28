"use strict";

const {
  practiceQuestionService,
} = require("../services/practice/practiceQuestion.service");

const {
  practiceService,
} = require("../services/practice/practice.service");
const { adaptivePracticeService } = require("../services/practice/adaptivePractice.service");
const { careerContextService } = require("../services/career/careerContext.service");


function sendError(res, error) {
  console.error("PRACTICE ERROR:", error);

  const status =
    error?.message?.includes("required") ||
    error?.message?.includes("Invalid") ||
    error?.message?.includes("must be")
      ? 400
      : 500;

  return res.status(status).json({
    message:
      error?.message ||
      "Practice request failed.",
  });
}


/*
|--------------------------------------------------------------------------
| Generate + Create Practice Session
|--------------------------------------------------------------------------
*/

const activeSessionCreations = new Map();

const createSession = async (req, res) => {
  try {
    const userId = req.user._id;

    const {
      type,
      topic,
      difficulty = "medium",
      count = 10,
    } = req.body || {};

    let careerContext = null;
    try {
      careerContext = await careerContextService.getContext(userId);
    } catch (_) {
      // Optional evidence does not block practice generation.
    }
    const requestedDifficulty = String(difficulty || "medium").toLowerCase();
    const adaptation = await adaptivePracticeService.analyze({
      userId,
      topic,
      requestedDifficulty: requestedDifficulty === "adaptive" ? "adaptive" : requestedDifficulty,
    });
    const resolvedDifficulty = requestedDifficulty === "adaptive"
      ? adaptation.recommendedDifficulty
      : requestedDifficulty;
    const verifiedWeakAreas = [
      ...(careerContext?.practice?.available ? careerContext.practice.weaknesses || [] : []),
      ...(careerContext?.learning?.available ? careerContext.learning.weaknesses || [] : []),
      ...(careerContext?.coding?.available ? careerContext.coding.weaknesses || [] : []),
    ]
      .map((item) => typeof item === "string" ? item : item?.area)
      .filter(Boolean)
      .filter((item, index, all) => all.findIndex((candidate) => candidate.toLowerCase() === item.toLowerCase()) === index);

    const concurrencyKey = `${String(userId)}:${type}:${String(topic || "").toLowerCase().trim()}:${resolvedDifficulty}:${count}`;
    if (activeSessionCreations.has(concurrencyKey)) {
      const existingSession = await activeSessionCreations.get(concurrencyKey);
      return res.status(201).json({
        ...existingSession,
        generated: true,
        questionSource: existingSession.questionSource,
        adaptation,
      });
    }

    const creationPromise = (async () => {
      const generated = await practiceQuestionService.generate({
        userId,
        type,
        topic,
        difficulty: resolvedDifficulty,
        count,
        careerGoal: careerContext?.targetRole || null,
        skills: careerContext?.skills || [],
        weakAreas: verifiedWeakAreas,
      });

      const session = await practiceService.createSession({
        userId,
        type: generated.type,
        topic: generated.topic,
        difficulty: generated.difficulty,
        questions: generated.questions,
      });

      return { ...session, questionSource: generated.source };
    })();

    activeSessionCreations.set(concurrencyKey, creationPromise);
    try {
      const session = await creationPromise;
      return res.status(201).json({
        ...session,
        generated: true,
        adaptation,
      });
    } finally {
      activeSessionCreations.delete(concurrencyKey);
    }
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Submit Practice Session
|--------------------------------------------------------------------------
*/

const submitSession = async (req, res) => {
  try {
    const userId =
      req.user._id;

    const {
      sessionId,
    } = req.params;

    const {
      answers = [],
    } = req.body || {};

    const result =
      await practiceService.submit({
        userId,
        sessionId,
        answers,
      });

    return res.status(200).json(
      result
    );
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Get Session Result
|--------------------------------------------------------------------------
*/

const getSession = async (req, res) => {
  try {
    const userId =
      req.user._id;

    const {
      sessionId,
    } = req.params;

    const result =
      await practiceService.getResult(
        userId,
        sessionId
      );

    return res.status(200).json(
      result
    );
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Practice History
|--------------------------------------------------------------------------
*/

const history = async (req, res) => {
  try {
    const userId =
      req.user._id;

    const {
      type,
      limit,
    } = req.query;

    const result =
      await practiceService.history(
        userId,
        {
          type,
          limit,
        }
      );

    return res.status(200).json(
      result
    );
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Practice Performance
|--------------------------------------------------------------------------
*/

const performance = async (req, res) => {
  try {
    const userId =
      req.user._id;

    const {
      type,
    } = req.query;

    const result =
      await practiceService.getPerformance(
        userId,
        {
          type,
        }
      );

    return res.status(200).json(
      result
    );
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Adaptive Practice Workspace Overview
|--------------------------------------------------------------------------
*/

const adaptiveOverview = async (req, res) => {
  try {
    const userId = req.user._id;
    const { topic, type } = req.query || {};

    let careerContext = null;
    try {
      careerContext = await careerContextService.getContext(userId);
    } catch (_) {
      // Optional cross-feature evidence must not block adaptive overview
    }

    const overview = await adaptivePracticeService.getWorkspaceOverview({
      userId,
      topic: topic || null,
      type: type || null,
      careerContext,
    });

    return res.status(200).json(overview);
  } catch (error) {
    return sendError(res, error);
  }
};


module.exports = {
  createSession,
  submitSession,
  getSession,
  history,
  performance,
  adaptiveOverview,
};
