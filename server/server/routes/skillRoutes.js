const express = require("express");
const router = express.Router();

const {
  extractSkills,
  getSkillProgress,
} = require("../controllers/skillController");

const {
  protect,
} = require("../middleware/authMiddleware");

const {
  resumeUpload,
  handleResumeUploadError,
} = require("../middleware/resumeUpload");

router.get("/progress", protect, getSkillProgress);

router.post(
  "/extract-skills",
  protect,
  resumeUpload,
  handleResumeUploadError,
  extractSkills
);

module.exports = router;