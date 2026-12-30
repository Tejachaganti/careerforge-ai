"use strict";

const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const { uploadLimiter, aiLimiter } = require("../middleware/rateLimiters");
const controller = require("../controllers/resumeIntelligenceController");
const { resumeUpload, handleResumeUploadError } = require("../middleware/resumeUpload");

router.use(protect);
router.post("/upload", uploadLimiter, resumeUpload, handleResumeUploadError, controller.upload);
router.get("/history", controller.history);
router.get("/compare", controller.compare);
router.get("/search", controller.search);
router.post("/:id/chat", aiLimiter, controller.chat);
router.post("/:id/export", controller.exportImproved);
router.get("/:id/export", controller.exportImproved);
router.delete("/:id", controller.remove);
module.exports = router;
