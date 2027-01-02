"use strict";

const express = require("express");
const {
  createSession,
  answerQuestion,
  submitSession,
  getSession,
  history,
  performance,
  adaptiveOverview,
} = require("../controllers/practiceController");
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.use(protect);

router.post("/session", aiLimiter, createSession);
router.post("/session/:sessionId/answer", aiLimiter, answerQuestion);
router.post("/session/:sessionId/submit", submitSession);
router.get("/session/:sessionId", getSession);
router.get("/history", history);
router.get("/performance", performance);
router.get("/adaptive", adaptiveOverview);

module.exports = router;
