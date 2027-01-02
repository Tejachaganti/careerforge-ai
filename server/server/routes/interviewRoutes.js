"use strict";

const express = require("express");
const {
  getContext,
  createSession,
  startSession,
  submitTurn,
  submitAnswer,
  completeSession,
  getSession,
  getActiveSession,
  generateFollowUp,
  history,
  performance,
} = require("../controllers/interviewController");
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.use(protect);

router.get("/context", getContext);
router.post("/session", aiLimiter, createSession);
router.get("/session/active", getActiveSession);
router.get("/session/:id", getSession);
router.post("/session/:id/start", startSession);
router.post("/session/:id/submit", submitTurn);
router.post("/session/:id/answer", aiLimiter, submitAnswer);
router.post("/session/:id/follow-up", aiLimiter, generateFollowUp);
router.post("/session/:id/complete", aiLimiter, completeSession);
router.get("/history", history);
router.get("/performance", performance);

module.exports = router;
