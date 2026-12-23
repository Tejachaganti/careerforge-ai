"use strict";

const { savedJobAlertService } = require("../services/notification/savedJobAlert.service");

async function list(req, res) {
  try { return res.json({ success: true, data: await savedJobAlertService.list(req.user._id) }); }
  catch (error) { return res.status(500).json({ success: false, message: error.message }); }
}

async function create(req, res) {
  try { return res.status(201).json({ success: true, data: await savedJobAlertService.create(req.user._id, req.body || {}) }); }
  catch (error) { return res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
}

async function update(req, res) {
  try { return res.json({ success: true, data: await savedJobAlertService.update(req.user._id, req.params.id, req.body || {}) }); }
  catch (error) { return res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
}

async function pause(req, res) {
  try { return res.json({ success: true, data: await savedJobAlertService.setStatus(req.user._id, req.params.id, "paused") }); }
  catch (error) { return res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
}

async function resume(req, res) {
  try { return res.json({ success: true, data: await savedJobAlertService.setStatus(req.user._id, req.params.id, "active") }); }
  catch (error) { return res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
}

async function remove(req, res) {
  try { return res.json({ success: true, data: await savedJobAlertService.remove(req.user._id, req.params.id) }); }
  catch (error) { return res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
}

module.exports = { list, create, update, pause, resume, remove };
