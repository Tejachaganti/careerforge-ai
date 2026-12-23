"use strict";

const { notificationService } = require("../services/notification/notification.service");

async function listNotifications(req, res) {
  try {
    const data = await notificationService.listNotifications(req.user._id, {
      status: req.query.status,
      unreadOnly: req.query.unreadOnly === "true",
      category: req.query.category,
      limit: req.query.limit,
      page: req.query.page,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
}

async function getUnreadCount(req, res) {
  try {
    const count = await notificationService.getUnreadCount(req.user._id);
    return res.json({ count });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
}

async function createNotification(req, res) {
  try {
    const data = await notificationService.createNotification(req.user._id, req.body);
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ message: err.message });
  }
}

async function markAsRead(req, res) {
  try {
    const data = await notificationService.markAsRead(req.user._id, req.params.id);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 404).json({ message: err.message });
  }
}

async function markAllAsRead(req, res) {
  try {
    const data = await notificationService.markAllAsRead(req.user._id);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
}

async function deleteNotification(req, res) {
  try {
    const deleted = await notificationService.deleteNotification(req.user._id, req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Notification not found or unauthorized." });
    }
    return res.status(204).end();
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
}

module.exports = {
  listNotifications,
  getUnreadCount,
  createNotification,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};

