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

const {
  protect,
} = require("../middleware/authMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(protect);

/*
|--------------------------------------------------------------------------
| Practice API
|--------------------------------------------------------------------------
*/

// Generate questions + create practice session
router.post(
  "/session",
  createSession
);

// Evaluate single answer with adaptive feedback and next-question adjustment
router.post(
  "/session/:sessionId/answer",
  answerQuestion
);

// Submit practice answers
router.post(
  "/session/:sessionId/submit",
  submitSession
);

// Get a practice session/result
router.get(
  "/session/:sessionId",
  getSession
);

// Practice history
router.get(
  "/history",
  history
);

// Overall practice performance
router.get(
  "/performance",
  performance
);

// Adaptive practice workspace intelligence
router.get(
  "/adaptive",
  adaptiveOverview
);

module.exports = router;