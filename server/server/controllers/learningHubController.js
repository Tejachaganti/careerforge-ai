"use strict";

const { studioEngineService } = require("../services/learningHub/studioEngine.service");
const { digitalLibraryService } = require("../services/learningHub/digitalLibrary.service");
const { resourceDiscoveryService } = require("../services/learningHub/resourceDiscovery.service");
const { learningIntelligenceService } = require("../services/learningHub/learningIntelligence.service");

function handleErr(res, error, fallbackStatus = 400) {
  const msg = error?.message || "Learning Hub request failed.";
  const isMissing = /not found/i.test(msg);
  const status = error?.statusCode || (isMissing ? 404 : fallbackStatus);
  return res.status(status).json({
    success: false,
    message: msg,
  });
}

const getOverview = async (req, res) => {
  try {
    const data = await learningIntelligenceService.getOverview({ userId: req.user._id });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 500);
  }
};

const askStudio = async (req, res) => {
  try {
    const {
      sessionId = null,
      message,
      topic = "",
      level = "auto",
      mode = "auto",
      includeResources = true,
    } = req.body || {};

    const data = await studioEngineService.askAndTeach({
      userId: req.user._id,
      sessionId,
      message,
      topic,
      level,
      mode,
      includeResources,
    });

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const generateVisual = async (req, res) => {
  try {
    const { topic, diagramType = "concept_map", level = "beginner", context = "" } = req.body || {};
    const data = await studioEngineService.generateVisual({
      userId: req.user._id,
      topic,
      diagramType,
      level,
      context,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const generateActivity = async (req, res) => {
  try {
    const { sessionId = null, activityType = "quiz", topic, level = "beginner" } = req.body || {};
    const data = await studioEngineService.generateActivity({
      userId: req.user._id,
      sessionId,
      activityType,
      topic,
      level,
    });
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const submitActivity = async (req, res) => {
  try {
    const {
      sessionId = null,
      activityType = "quiz",
      topic = "",
      answers = [],
      responseText = "",
    } = req.body || {};

    const data = await studioEngineService.submitActivity({
      userId: req.user._id,
      sessionId,
      activityType,
      topic,
      answers,
      responseText,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const discoverResources = async (req, res) => {
  try {
    const { query, topic = "", maxResults = 6, liveWeb = true } = req.body || {};
    const data = await resourceDiscoveryService.discover({
      query,
      topic,
      maxResults,
      liveWeb,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const listLibraryResources = async (req, res) => {
  try {
    const data = await digitalLibraryService.listResources({
      userId: req.user._id,
      type: req.query?.type,
      collectionId: req.query?.collectionId,
      tag: req.query?.tag,
      topic: req.query?.topic,
      favoritesOnly: req.query?.favoritesOnly,
      q: req.query?.q,
      limit: req.query?.limit,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 500);
  }
};

const getLibraryResource = async (req, res) => {
  try {
    const data = await digitalLibraryService.getResource({
      userId: req.user._id,
      resourceId: req.params.resourceId,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 404);
  }
};

const saveLibraryResource = async (req, res) => {
  try {
    const data = await digitalLibraryService.saveResource({
      userId: req.user._id,
      ...(req.body || {}),
    });
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const updateLibraryResource = async (req, res) => {
  try {
    const data = await digitalLibraryService.updateResource({
      userId: req.user._id,
      resourceId: req.params.resourceId,
      ...(req.body || {}),
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const deleteLibraryResource = async (req, res) => {
  try {
    const data = await digitalLibraryService.deleteResource({
      userId: req.user._id,
      resourceId: req.params.resourceId,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 404);
  }
};

const listCollections = async (req, res) => {
  try {
    const data = await digitalLibraryService.listCollections({ userId: req.user._id });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 500);
  }
};

const createCollection = async (req, res) => {
  try {
    const data = await digitalLibraryService.createCollection({
      userId: req.user._id,
      ...(req.body || {}),
    });
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 400);
  }
};

const deleteCollection = async (req, res) => {
  try {
    const data = await digitalLibraryService.deleteCollection({
      userId: req.user._id,
      collectionId: req.params.collectionId,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleErr(res, error, 404);
  }
};

module.exports = {
  getOverview,
  askStudio,
  generateVisual,
  generateActivity,
  submitActivity,
  discoverResources,
  listLibraryResources,
  getLibraryResource,
  saveLibraryResource,
  updateLibraryResource,
  deleteLibraryResource,
  listCollections,
  createCollection,
  deleteCollection,
};
