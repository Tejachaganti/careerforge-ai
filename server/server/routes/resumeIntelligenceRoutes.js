"use strict";

const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/resumeIntelligenceController");
const { resumeUpload, handleResumeUploadError } = require("../middleware/resumeUpload");

router.use(protect);
router.post("/upload", resumeUpload, handleResumeUploadError, controller.upload);
router.get("/history", controller.history);
router.get("/compare", controller.compare);
router.get("/search", controller.search);
router.post("/:id/chat", controller.chat);
router.post("/:id/export", controller.exportImproved);
router.get("/:id/export", controller.exportImproved);
router.delete("/:id", controller.remove);
module.exports = router;
