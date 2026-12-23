"use strict";

const {
  learningAgentService,
} = require("../services/learning/learningAgent.service");
const { dynamicLearningService } = require("../services/learning/dynamicLearning.service");

const generateDynamicTopic = async (req, res) => {
  try {
    const data = await dynamicLearningService.generateTopic({ userId: req.user._id, topic: req.body?.topic, level: req.body?.level, goal: req.body?.goal });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(502).json({ success: false, message: error?.message || "Unable to generate this learning topic." });
  }
};

const recordDynamicKnowledgeCheck = async (req, res) => {
  try {
    const data = await dynamicLearningService.recordKnowledgeCheck({ userId: req.user._id, sessionId: req.body?.sessionId, answers: req.body?.answers });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(400).json({ success: false, message: error?.message || "Unable to save learning progress." });
  }
};

const buildLearningContext = async (req, res) => {
  try {
    const result =
      await learningAgentService.buildLearningContext({
        userId: req.user._id,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error(
      "LEARNING AGENT ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        error?.message ||
        "Learning Agent failed.",
    });
  }
};

module.exports = {
  buildLearningContext,
  generateDynamicTopic,
  recordDynamicKnowledgeCheck,
};
