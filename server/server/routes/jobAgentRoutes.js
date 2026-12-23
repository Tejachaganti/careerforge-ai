"use strict";

const express = require("express");

const {
  prepareApplication,
  generateMessage,
  improveMessage,
  exportTailoredResume,
} = require("../controllers/jobApplicationController");

const {
  protect,
} = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimiters");

const {
  findJobs,
  matchJob,
  listApplications,
  getApplication,
  getApplicationPackage,
  approveApplication,
  submitApplication,
  updateApplicationStatus,
  deleteApplication,
} = require("../controllers/jobAgentController");

const router = express.Router();

router.use(protect);

router.post(
  "/match",
  matchJob
);

router.post(
  "/application/prepare",
  prepareApplication
);

router.post(
  "/application/generate-message",
  aiLimiter,
  generateMessage
);

router.post(
  "/application/improve-message",
  aiLimiter,
  improveMessage
);

router.get(
  "/jobs",
  findJobs
);

router.get(
  "/applications",
  listApplications
);

router.get(
  "/applications/:id",
  getApplication
);

router.get(
  "/applications/:id/package",
  getApplicationPackage
);

router.get(
  "/applications/:id/resume",
  exportTailoredResume
);

router.get(
  "/applications/:id/resume/pdf",
  (req, res, next) => {
    req.params.format = "pdf";
    return exportTailoredResume(req, res, next);
  }
);

router.get(
  "/applications/:id/resume/docx",
  (req, res, next) => {
    req.params.format = "docx";
    return exportTailoredResume(req, res, next);
  }
);

router.post(
  "/applications/:id/approve",
  approveApplication
);

router.post(
  "/applications/:id/submit",
  submitApplication
);

router.patch(
  "/applications/:id/status",
  updateApplicationStatus
);

router.delete(
  "/applications/:id",
  deleteApplication
);

module.exports = router;