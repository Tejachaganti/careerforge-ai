"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/notificationController");
const pushController = require("../controllers/pushSubscriptionController");
const preferenceController = require("../controllers/notificationPreferenceController");

const router = express.Router();

router.use(protect);

router.get("/preferences", preferenceController.getPreferences);
router.put("/preferences", preferenceController.updatePreferences);

router.get("/push/config", pushController.config);
router.post("/push-subscriptions", pushController.register);
router.delete("/push-subscriptions", pushController.remove);
router.delete("/push-subscriptions/all", pushController.removeAll);

router.get("/", controller.listNotifications);
router.post("/", controller.createNotification);
router.get("/unread-count", controller.getUnreadCount);
router.patch("/:id/read", controller.markAsRead);
router.post("/mark-all-read", controller.markAllAsRead);
router.delete("/:id", controller.deleteNotification);

module.exports = router;

