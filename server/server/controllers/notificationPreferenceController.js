"use strict";

const { notificationPreferenceService } = require("../services/notification/notificationPreference.service");

async function getPreferences(req, res) {
  try { return res.json(await notificationPreferenceService.get(req.user._id)); }
  catch (error) { return res.status(500).json({ message: error.message }); }
}

async function updatePreferences(req, res) {
  try { return res.json(await notificationPreferenceService.update(req.user._id, req.body || {})); }
  catch (error) { return res.status(error.statusCode || 400).json({ message: error.message }); }
}

module.exports = { getPreferences, updatePreferences };
