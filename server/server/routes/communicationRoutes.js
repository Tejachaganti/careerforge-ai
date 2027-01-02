"use strict";

const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter, uploadLimiter } = require("../middleware/rateLimiters");
const controller = require("../controllers/communicationController");

router.use(protect);

router.get("/scenarios", controller.getScenarios);
router.post("/session", controller.createSession);
router.get("/session/active", controller.getActiveSession);
router.get("/session/:id", controller.getSession);
router.post("/session/:id/turn", aiLimiter, controller.submitTurn);
router.post("/session/:id/complete", controller.completeSession);
router.get("/history", controller.history);
router.get("/performance", controller.getPerformance);

router.post("/translate", aiLimiter, controller.translateText);
router.post("/conversation", aiLimiter, controller.conversation);
router.post("/message", aiLimiter, controller.conversation);
router.post(
  "/pronunciation",
  uploadLimiter,
  controller.handleAudioUpload,
  controller.pronunciation
);

module.exports = router;
