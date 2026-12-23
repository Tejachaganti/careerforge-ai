"use strict";

const {
  practiceQuestionService,
} = require("../services/practice/practiceQuestion.service");

const {
  practiceService,
} = require("../services/practice/practice.service");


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
      careerGoal,
      skills = [],
    } = req.body || {};

    const concurrencyKey = `${String(userId)}:${type}:${String(topic || "").toLowerCase().trim()}:${difficulty}:${count}`;
    if (activeSessionCreations.has(concurrencyKey)) {
      const existingSession = await activeSessionCreations.get(concurrencyKey);
      return res.status(201).json({
        ...existingSession,
        generated: true,
      });
    }

    const creationPromise = (async () => {
      const generated = await practiceQuestionService.generate({
        userId,
        type,
        topic,
        difficulty,
        count,
        careerGoal,
        skills,
      });

      const session = await practiceService.createSession({
        userId,
        type: generated.type,
        topic: generated.topic,
        difficulty: generated.difficulty,
        questions: generated.questions,
      });

      return session;
    })();

    activeSessionCreations.set(concurrencyKey, creationPromise);
    try {
      const session = await creationPromise;
      return res.status(201).json({
        ...session,
        generated: true,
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


module.exports = {
  createSession,
  submitSession,
  getSession,
  history,
  performance,
};