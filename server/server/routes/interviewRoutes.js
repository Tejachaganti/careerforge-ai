"use strict";

const express = require("express");
const {
  createSession,
  startSession,
  submitTurn,
  completeSession,
  getSession,
  getActiveSession,
  generateFollowUp,
  history,
  performance,
} = require("../controllers/interviewController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.post("/session", createSession);
router.get("/session/active", getActiveSession);
router.get("/session/:id", getSession);
router.post("/session/:id/start", startSession);
router.post("/session/:id/submit", submitTurn);
router.post("/session/:id/follow-up", generateFollowUp);
router.post("/session/:id/complete", completeSession);
router.get("/history", history);
router.get("/performance", performance);

module.exports = router;
