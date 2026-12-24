"use strict";

const {
  learningAgentService,
} = require("../services/learning/learningAgent.service");
const { dynamicLearningService } = require("../services/learning/dynamicLearning.service");
const { conversationalTutorService } = require("../services/learning/conversationalTutor.service");
const { structuredLearningService } = require("../services/learning/structuredLearning.service");

const listStructuredLearning = async (req, res) => {
  try { return res.status(200).json({ success: true, data: await structuredLearningService.list({ userId: req.user._id }) }); }
  catch (_) { return res.status(500).json({ success: false, message: "Unable to load your structured learning." }); }
};

const getStructuredLearning = async (req, res) => {
  try { return res.status(200).json({ success: true, data: await structuredLearningService.get({ userId: req.user._id, sessionId: req.params.sessionId }) }); }
  catch (error) { const missing = error?.message === "Learning item not found."; return res.status(missing ? 404 : 400).json({ success: false, message: missing ? error.message : "Unable to load this learning item." }); }
};

const generateLearningPath = async (req, res) => {
  try { return res.status(201).json({ success: true, data: await structuredLearningService.generatePath({ userId: req.user._id, goal: req.body?.goal, level: req.body?.level }) }); }
  catch (error) { const invalid = /required/.test(error?.message || ""); return res.status(invalid ? 400 : 502).json({ success: false, message: invalid ? error.message : "The learning path could not be generated. Please retry." }); }
};

const generateStructuredCourse = async (req, res) => {
  try { return res.status(201).json({ success: true, data: await structuredLearningService.generateCourse({ userId: req.user._id, topic: req.body?.topic, goal: req.body?.goal, level: req.body?.level, pathSessionId: req.body?.pathSessionId, pathCourseId: req.body?.pathCourseId }) }); }
  catch (error) { const invalid = /required|not found/.test(error?.message || ""); return res.status(invalid ? 400 : 502).json({ success: false, message: invalid ? error.message : "The course could not be generated. Please retry." }); }
};

const enrollCatalogCourse = async (req, res) => {
  try { return res.status(201).json({ success: true, data: await structuredLearningService.enrollCatalogCourse({ userId: req.user._id, course: req.body?.course, pathSessionId: req.body?.pathSessionId, pathCourseId: req.body?.pathCourseId }) }); }
  catch (error) { return res.status(400).json({ success: false, message: error?.message || "This course could not be enrolled." }); }
};

const enrollCatalogPath = async (req, res) => {
  try { return res.status(201).json({ success: true, data: await structuredLearningService.enrollCatalogPath({ userId: req.user._id, path: req.body?.path }) }); }
  catch (error) { return res.status(400).json({ success: false, message: error?.message || "This learning path could not be enrolled." }); }
};

const enrollStructuredLearning = async (req, res) => {
  try { return res.status(200).json({ success: true, data: await structuredLearningService.enroll({ userId: req.user._id, sessionId: req.params.sessionId }) }); }
  catch (error) { const missing = error?.message === "Learning item not found."; return res.status(missing ? 404 : 400).json({ success: false, message: error?.message || "Unable to enroll." }); }
};

const completeStructuredLesson = async (req, res) => {
  try { return res.status(200).json({ success: true, data: await structuredLearningService.completeLesson({ userId: req.user._id, sessionId: req.params.sessionId, lessonId: req.body?.lessonId, answers: req.body?.answers, reflection: req.body?.reflection }) }); }
  catch (error) { const missing = /not found/.test(error?.message || ""); return res.status(missing ? 404 : 400).json({ success: false, message: error?.message || "Unable to complete this lesson." }); }
};

const assessStructuredCourse = async (req, res) => {
  try { return res.status(200).json({ success: true, data: await structuredLearningService.assess({ userId: req.user._id, sessionId: req.params.sessionId, scope: req.body?.scope, scopeId: req.body?.scopeId, answers: req.body?.answers }) }); }
  catch (error) { const missing = /not found/.test(error?.message || ""); return res.status(missing ? 404 : 400).json({ success: false, message: error?.message || "Unable to evaluate this assessment." }); }
};

const listTutorConversations = async (req, res) => {
  try {
    const data = await conversationalTutorService.listConversations({ userId: req.user._id });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to load tutor history." });
  }
};

const getTutorConversation = async (req, res) => {
  try {
    const data = await conversationalTutorService.getConversation({ userId: req.user._id, sessionId: req.params.sessionId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    const notFound = error?.message === "Conversation not found.";
    return res.status(notFound ? 404 : 400).json({ success: false, message: notFound ? error.message : "Unable to load conversation." });
  }
};

const createTutorConversation = async (req, res) => {
  try {
    const data = await conversationalTutorService.createConversation({ userId: req.user._id, topic: req.body?.topic, level: req.body?.level, courseContext: req.body?.courseContext });
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return res.status(400).json({ success: false, message: error?.message || "Unable to start this conversation." });
  }
};

const sendTutorMessage = async (req, res) => {
  try {
    const data = await conversationalTutorService.sendMessage({ userId: req.user._id, sessionId: req.params.sessionId, message: req.body?.message });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    const notFound = error?.message === "Conversation not found.";
    const invalidMessage = /between 1 and/.test(error?.message || "");
    return res.status(notFound ? 404 : invalidMessage ? 400 : 502).json({ success: false, message: notFound || invalidMessage ? error.message : "The tutor could not answer. Please retry." });
  }
};

const createTutorActivity = async (req, res) => {
  try {
    const data = await conversationalTutorService.createActivity({ userId: req.user._id, sessionId: req.params.sessionId, kind: req.body?.kind, topic: req.body?.topic });
    return res.status(201).json({ success: true, data });
  } catch (error) {
    const notFound = error?.message === "Conversation not found.";
    const invalidActivity = /Activity must be/.test(error?.message || "");
    const safeTutorMessage = /^The tutor (could not|returned)/.test(error?.message || "");
    return res.status(notFound ? 404 : invalidActivity ? 400 : 502).json({ success: false, message: notFound || invalidActivity || safeTutorMessage ? error.message : "Unable to create this learning activity. Please retry." });
  }
};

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
  listTutorConversations,
  getTutorConversation,
  createTutorConversation,
  sendTutorMessage,
  createTutorActivity,
  listStructuredLearning,
  getStructuredLearning,
  generateLearningPath,
  generateStructuredCourse,
  enrollCatalogCourse,
  enrollCatalogPath,
  enrollStructuredLearning,
  completeStructuredLesson,
  assessStructuredCourse,
};
