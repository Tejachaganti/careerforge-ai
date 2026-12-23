"use strict";

const { navigationPreferenceService } = require("../services/navigation/navigationPreference.service");

async function getPreferences(req, res) {
  try {
    const data = await navigationPreferenceService.getPreferences(req.user._id);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
}

async function updatePreferences(req, res) {
  try {
    const data = await navigationPreferenceService.updatePreferences(req.user._id, {
      hiddenItems: req.body.hiddenItems,
      orderedItems: req.body.orderedItems,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ message: err.message });
  }
}

async function resetPreferences(req, res) {
  try {
    const data = await navigationPreferenceService.resetPreferences(req.user._id);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
}

module.exports = {
  getPreferences,
  updatePreferences,
  resetPreferences,
};

