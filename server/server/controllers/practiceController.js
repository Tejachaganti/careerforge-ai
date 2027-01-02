"use strict";

const { getProviderDiagnostics, redactDiagnostic } = require("../ai/utils/providerError");
const {
  practiceQuestionService,
} = require("../services/practice/practiceQuestion.service");
const { practiceService } = require("../services/practice/practice.service");
const {
  adaptivePracticeService,
} = require("../services/practice/adaptivePractice.service");
const {
  getPracticeCareerContext,
} = require("../services/practice/careerContextAdapter");

function sendError(res, error) {
  console.error("PRACTICE ERROR:", getProviderDiagnostics(error));

  const message = redactDiagnostic(error?.message || "Practice request failed.");
  const status =
    error?.statusCode ||
    (message.includes("required") ||
    message.includes("Invalid") ||
    message.includes("must be")
      ? 400
      : message.includes("not found")
        ? 404
        : 500);

  return res.status(status).json({ message });
}

const activeSessionCreations = new Map();

const createSession = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      type,
      topic,
      difficulty = "medium",
      count = 10,
      adaptiveMode,
    } = req.body || {};

    const careerContext = await getPracticeCareerContext(userId);
    const requestedDifficulty = String(difficulty || "medium").toLowerCase();
    const isAdaptiveMode =
      adaptiveMode !== undefined
        ? Boolean(adaptiveMode)
        : requestedDifficulty === "adaptive";
    const adaptation = await adaptivePracticeService.analyze({
      userId,
      topic,
      requestedDifficulty:
        requestedDifficulty === "adaptive" ? "adaptive" : requestedDifficulty,
    });
    const resolvedDifficulty =
      requestedDifficulty === "adaptive"
        ? adaptation.recommendedDifficulty
        : requestedDifficulty;

    let topicWeakConcepts = [];
    if (typeof adaptivePracticeService.getWeakConceptsForUser === "function") {
      topicWeakConcepts = await adaptivePracticeService
        .getWeakConceptsForUser({ userId, topic })
        .catch(() => []);
    }

    const verifiedWeakAreas = [
      ...topicWeakConcepts,
      ...(careerContext?.practice?.available ? careerContext.practice.weaknesses || [] : []),
    ]
      .map((item) => (typeof item === "string" ? item : item?.area))
      .filter(Boolean)
      .filter(
        (item, index, all) =>
          all.findIndex((candidate) => candidate.toLowerCase() === item.toLowerCase()) === index
      );

    const concurrencyKey = `${String(userId)}:${type}:${String(topic || "")
      .toLowerCase()
      .trim()}:${resolvedDifficulty}:${count}:${isAdaptiveMode}`;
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
        adaptiveMode: isAdaptiveMode,
        weakConceptsTargeted: topicWeakConcepts,
      });

      return {
        ...session,
        questionSource: generated.source,
        whyThisPractice: {
          difficultyReason: adaptation.reason,
          weakConcepts: topicWeakConcepts,
          deduplicated: true,
        },
      };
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

const submitSession = async (req, res) => {
  try {
    const userId = req.user._id;
    const { sessionId } = req.params;
    const { answers = [] } = req.body || {};

    const result = await practiceService.submit({ userId, sessionId, answers });
    return res.status(200).json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

const answerQuestion = async (req, res) => {
  try {
    const userId = req.user._id;
    const { sessionId } = req.params;
    const { questionId, selectedOption, answer, timeTakenSeconds } = req.body || {};

    const result = await practiceService.submitAnswer({
      userId,
      sessionId,
      questionId,
      selectedOption,
      answer,
      timeTakenSeconds,
    });
    return res.status(200).json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

const getSession = async (req, res) => {
  try {
    const userId = req.user._id;
    const { sessionId } = req.params;
    const result = await practiceService.getResult(userId, sessionId);
    return res.status(200).json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

const history = async (req, res) => {
  try {
    const userId = req.user._id;
    const { type, limit } = req.query;
    const result = await practiceService.history(userId, { type, limit });
    return res.status(200).json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

const performance = async (req, res) => {
  try {
    const userId = req.user._id;
    const { type } = req.query;
    const result = await practiceService.getPerformance(userId, { type });
    return res.status(200).json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

const adaptiveOverview = async (req, res) => {
  try {
    const userId = req.user._id;
    const { topic, type } = req.query || {};
    const careerContext = await getPracticeCareerContext(userId);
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
  answerQuestion,
  submitSession,
  getSession,
  history,
  performance,
  adaptiveOverview,
};
