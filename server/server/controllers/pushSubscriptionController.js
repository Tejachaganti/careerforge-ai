"use strict";

const pushService = require("../services/notification/webPush.service");

async function config(req, res) {
  if (!pushService.vapidConfigured()) return res.status(503).json({ enabled: false, message: "Browser push is not configured on this server." });
  return res.json({ enabled: true, publicKey: pushService.vapidPublicKey() });
}

async function register(req, res) {
  try {
    const data = await pushService.register(req.user._id, req.body, req.get("user-agent"));
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ message: err.message });
  }
}

async function remove(req, res) {
  try { return res.json(await pushService.remove(req.user._id, req.body?.endpoint)); }
  catch (err) { return res.status(err.statusCode || 400).json({ message: err.message }); }
}

async function removeAll(req, res) {
  try { return res.json(await pushService.removeAll(req.user._id)); }
  catch (err) { return res.status(500).json({ message: err.message }); }
}

module.exports = { config, register, remove, removeAll };
