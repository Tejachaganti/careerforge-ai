"use strict";

const {
  careerAgentService,
} = require("../services/career/careerAgent.service");

const {
  autonomousActionService,
} = require("../services/career/autonomous/autonomousAction.service");

const {
  agentSettingsService,
} = require("../services/career/agentSettings.service");

function actionError(res, error) {
  const message = error?.message || "Autonomous action request failed.";
  const status = message.includes("not found") ? 404 : 400;
  return res.status(status).json({ success: false, message });
}

async function getCareerAgentState(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User authentication is required.",
      });
    }

    const result = await careerAgentService.analyze(userId);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Career Agent error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to analyze career state.",
    });
  }
}

async function getCommandCenterSnapshot(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User authentication is required.",
      });
    }

    const snapshot = await careerAgentService.getCommandCenterSnapshot(userId);

    return res.status(200).json({
      success: true,
      data: snapshot,
    });
  } catch (error) {
    console.error("Command Center snapshot error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to load Command Center snapshot.",
    });
  }
}

module.exports = {
  getCareerAgentState,
  getCommandCenterSnapshot,
  async planAction(req, res) {
    try {
      const action = await autonomousActionService.planAction({ userId: req.user?._id, actionType: req.body?.actionType, input: req.body?.input || {} });
      return res.status(201).json({ success: true, data: action });
    } catch (error) { return actionError(res, error); }
  },
  async listActions(req, res) {
    try {
      const actions = await autonomousActionService.listActions({ userId: req.user?._id, limit: req.query.limit });
      return res.status(200).json({ success: true, data: actions });
    } catch (error) { return actionError(res, error); }
  },
  async getAction(req, res) {
    try {
      const action = await autonomousActionService.getAction({ userId: req.user?._id, actionId: req.params.id });
      return res.status(200).json({ success: true, data: action });
    } catch (error) { return actionError(res, error); }
  },
  async approveAction(req, res) {
    try {
      const action = await autonomousActionService.approveAction({ userId: req.user?._id, actionId: req.params.id });
      return res.status(200).json({ success: true, data: action });
    } catch (error) { return actionError(res, error); }
  },
  async rejectAction(req, res) {
    try {
      const action = await autonomousActionService.rejectAction({ userId: req.user?._id, actionId: req.params.id, reason: req.body?.reason });
      return res.status(200).json({ success: true, data: action });
    } catch (error) { return actionError(res, error); }
  },
  async executeAction(req, res) {
    try {
      const action = await autonomousActionService.executeAction({ userId: req.user?._id, actionId: req.params.id });
      return res.status(200).json({ success: true, data: action });
    } catch (error) { return actionError(res, error); }
  },
  async verifyAction(req, res) {
    try {
      const action = await autonomousActionService.verifyAction({ userId: req.user?._id, actionId: req.params.id });
      return res.status(200).json({ success: true, data: action });
    } catch (error) { return actionError(res, error); }
  },
  async getSettings(req, res) {
    try {
      const settings = await agentSettingsService.getSettings(req.user?._id);
      return res.status(200).json({ success: true, data: settings });
    } catch (error) { return actionError(res, error); }
  },
  async updateSettings(req, res) {
    try {
      const settings = await agentSettingsService.updateSettings(req.user?._id, req.body || {});
      return res.status(200).json({ success: true, data: settings });
    } catch (error) { return actionError(res, error); }
  },
};
