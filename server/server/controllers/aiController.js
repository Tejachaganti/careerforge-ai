"use strict";

const assistantController = require("./assistantController");
const resumeController = require("./resumeIntelligenceController");
const { assistantService } = require("../services/assistant/assistant.service");

async function clearHistory(req, res) {
  try { await assistantService.clearHistory(req.user._id); return res.status(204).end(); }
  catch (error) { return res.status(500).json({ message: error.message }); }
}

module.exports = { askAI: assistantController.ask, getHistory: assistantController.history, clearHistory, analyzeResume: resumeController.upload };
