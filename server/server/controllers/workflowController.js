"use strict";

const {
  workflowService,
  listTemplates,
  getTemplate,
} = require("../workflows");

function getUserId(req) {
  return req.user?._id || req.user?.id;
}

function handleControllerError(res, err, defaultMessage = "Internal server error") {
  const statusCode = err.statusCode || (err.name === "ValidationError" ? 400 : 500);
  return res.status(statusCode).json({
    success: false,
    message: err.message || defaultMessage,
    code: err.code || (statusCode === 404 ? "NOT_FOUND" : "INTERNAL_ERROR"),
    ...(err.details ? { errors: err.details } : {}),
  });
}

/**
 * GET /api/workflows/templates
 * Returns allowlisted workflow templates
 */
exports.getTemplates = async (req, res) => {
  try {
    const templates = listTemplates();
    return res.status(200).json({
      success: true,
      templates,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to fetch workflow templates");
  }
};

/**
 * POST /api/workflows
 * Create a new autonomous workflow
 */
exports.createWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.createWorkflow(userId, {
      ...(req.body || {}),
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(201).json({
      success: true,
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to create workflow");
  }
};

/**
 * GET /api/workflows
 * List user workflows with status/type filtering and pagination
 */
exports.listWorkflows = async (req, res) => {
  try {
    const userId = getUserId(req);
    const result = await workflowService.listWorkflows(userId, req.query);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to list workflows");
  }
};

/**
 * GET /api/workflows/:id
 * Retrieve a specific workflow
 */
exports.getWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.getWorkflow(userId, req.params.id);
    return res.status(200).json({
      success: true,
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to get workflow");
  }
};

/**
 * POST /api/workflows/:id/approve
 * Human approval of a workflow step awaiting approval
 */
exports.approveWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.approveWorkflow(userId, req.params.id, {
      ...(req.body || {}),
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow step approved successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to approve workflow");
  }
};

/**
 * POST /api/workflows/:id/reject
 * Reject a workflow step awaiting approval
 */
exports.rejectWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.rejectWorkflow(userId, req.params.id, {
      ...(req.body || {}),
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow step rejected and workflow cancelled.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to reject workflow");
  }
};

/**
 * POST /api/workflows/:id/pause
 * Pause an in-progress workflow
 */
exports.pauseWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.pauseWorkflow(userId, req.params.id, {
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow paused successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to pause workflow");
  }
};

/**
 * POST /api/workflows/:id/resume
 * Resume a paused workflow
 */
exports.resumeWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.resumeWorkflow(userId, req.params.id, {
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow resumed successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to resume workflow");
  }
};

/**
 * POST /api/workflows/:id/cancel
 * Cancel a workflow
 */
exports.cancelWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.cancelWorkflow(userId, req.params.id, {
      ...(req.body || {}),
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow cancelled successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to cancel workflow");
  }
};

/**
 * POST /api/workflows/:id/retry
 * Retry a failed workflow
 */
exports.retryWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.retryWorkflow(userId, req.params.id, {
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow retry initiated.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to retry workflow");
  }
};

/**
 * GET /api/workflows/:id/events
 * Retrieve the event stream for a workflow
 */
exports.getWorkflowEvents = async (req, res) => {
  try {
    const userId = getUserId(req);
    const events = await workflowService.getWorkflowEvents(userId, req.params.id);
    return res.status(200).json({
      success: true,
      count: events.length,
      events,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to get workflow events");
  }
};

/**
 * PATCH /api/workflows/:id
 * Edit/update an existing workflow
 */
exports.updateWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.updateWorkflow(userId, req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: "Workflow updated successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to update workflow");
  }
};

/**
 * DELETE /api/workflows/:id
 * Delete an existing workflow and associated resources
 */
exports.deleteWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const result = await workflowService.deleteWorkflow(userId, req.params.id);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to delete workflow");
  }
};

/**
 * POST /api/workflows/:id/enable
 * Enable a disabled/paused workflow
 */
exports.enableWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.enableWorkflow(userId, req.params.id, {
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow enabled successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to enable workflow");
  }
};

/**
 * POST /api/workflows/:id/disable
 * Disable an active workflow
 */
exports.disableWorkflow = async (req, res) => {
  try {
    const userId = getUserId(req);
    const workflow = await workflowService.disableWorkflow(userId, req.params.id, {
      ...(req.id ? { requestId: req.id } : {}),
    });
    return res.status(200).json({
      success: true,
      message: "Workflow disabled successfully.",
      workflow,
    });
  } catch (err) {
    return handleControllerError(res, err, "Failed to disable workflow");
  }
};

