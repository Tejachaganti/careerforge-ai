"use strict";

const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const workflowController = require("../controllers/workflowController");

// All workflow routes require authentication
router.use(protect);

// Templates & collection routes
router.get("/templates", workflowController.getTemplates);
router.post("/", workflowController.createWorkflow);
router.get("/", workflowController.listWorkflows);

// Instance routes
router.get("/:id", workflowController.getWorkflow);
router.patch("/:id", workflowController.updateWorkflow);
router.put("/:id", workflowController.updateWorkflow);
router.delete("/:id", workflowController.deleteWorkflow);
router.post("/:id/approve", workflowController.approveWorkflow);
router.post("/:id/reject", workflowController.rejectWorkflow);
router.post("/:id/pause", workflowController.pauseWorkflow);
router.post("/:id/resume", workflowController.resumeWorkflow);
router.post("/:id/enable", workflowController.enableWorkflow);
router.post("/:id/disable", workflowController.disableWorkflow);
router.post("/:id/cancel", workflowController.cancelWorkflow);
router.post("/:id/retry", workflowController.retryWorkflow);
router.get("/:id/events", workflowController.getWorkflowEvents);

module.exports = router;

