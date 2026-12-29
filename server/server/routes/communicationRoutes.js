"use strict";

const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/communicationController");

router.use(protect);

router.post("/session", controller.createSession);
router.get("/session/active", controller.getActiveSession);
router.get("/session/:id", controller.getSession);
router.post("/session/:id/turn", controller.submitTurn);
router.post("/session/:id/complete", controller.completeSession);
router.get("/history", controller.history);
router.get("/performance", controller.getPerformance);

// Translation route (dedicated bilingual tutor translation without career-agent routing)
router.post("/translate", controller.translateText);

// Backwards-compatible routes
router.post("/conversation", controller.conversation);
router.post("/message", controller.conversation);
router.post(
  "/pronunciation",
  controller.handleAudioUpload,
  controller.pronunciation
);

module.exports = router;