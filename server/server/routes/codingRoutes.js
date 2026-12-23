"use strict";

const express = require("express");

const {
  createSubmission,
  executeSubmission,
  getSubmission,
  history,
  getCapability,
  getProblems,
  getProblem,
  createCustomProblem,
  getRandomCodingProblem,
  getInterviewCodingProblems,
  getCodingProblemStats,
  getAdaptiveCodingProblem,
} = require("../controllers/codingController");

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
| Coding API
|--------------------------------------------------------------------------
*/

// Execution capability status
router.get("/capability", getCapability);

// Create a coding submission
router.post(
  "/submissions",
  createSubmission
);

// Execute a submission
router.post(
  "/submissions/:submissionId/execute",
  executeSubmission
);

// Get coding problems
router.get(
  "/problems",
  getProblems
);

// Create custom coding problem
router.post(
  "/problems",
  createCustomProblem
);

// Get adaptive coding problem (evidence-aware & level-calibrated)
router.get(
  "/problems/adaptive",
  getAdaptiveCodingProblem
);

// Get random coding problem
router.get(
  "/problems/random",
  getRandomCodingProblem
);

// Get interview coding problems
router.get(
  "/problems/interview",
  getInterviewCodingProblems
);

// Get coding problem statistics
router.get(
  "/problems/stats",
  getCodingProblemStats
);

// Get one coding problem
router.get(
  "/problems/:problemId",
  getProblem
);

// Get a submission/result
router.get(
  "/submissions/:submissionId",
  getSubmission
);

// Submission history
router.get(
  "/submissions",
  history
);

module.exports = router;