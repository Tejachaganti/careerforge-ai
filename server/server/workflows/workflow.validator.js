"use strict";

const { toolRegistry } = require("../agent/agent.tools");
const { agentRegistry, AGENTS } = require("../agent/agent.registry");
const { isTemplate, getTemplate } = require("./workflow.registry");

class WorkflowValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = "WorkflowValidationError";
    this.statusCode = 400;
    this.code = "VALIDATION_ERROR";
    this.details = details;
  }
}

/**
 * Authorize a single workflow step's agent/tool assignment against canonical registries.
 * Reused across creation-time validation and runtime worker execution.
 */
function authorizeWorkflowStep(step, { agents = agentRegistry, tools = toolRegistry } = {}) {
  const toolId = typeof step?.tool === "string" ? step.tool.trim() : "";
  if (!toolId) {
    return {
      authorized: false,
      code: "VALIDATION_ERROR",
      agent: step?.agent || null,
      tool: null,
      toolDef: null,
      message: "Step is missing required 'tool' field.",
    };
  }

  const toolDef = tools?.get ? tools.get(toolId) : null;
  if (!toolDef) {
    return {
      authorized: false,
      code: "UNAUTHORIZED_TOOL",
      agent: step?.agent || null,
      tool: toolId,
      toolDef: null,
      message: `Tool '${toolId}' is not registered in allowlist.`,
    };
  }

  const agentId = step?.agent || toolDef.owningAgent || AGENTS.CAREER;
  const agentDef = agents?.get ? agents.get(agentId) : null;
  if (!agentDef) {
    return {
      authorized: false,
      code: "UNAUTHORIZED_AGENT",
      agent: agentId,
      tool: toolId,
      toolDef,
      message: `Unknown agent '${agentId}' is not registered in canonical AgentRegistry.`,
    };
  }

  if (typeof agents.isToolAllowed !== "function" || !agents.isToolAllowed(agentId, toolId)) {
    return {
      authorized: false,
      code: "UNAUTHORIZED_TOOL_ASSIGNMENT",
      agent: agentId,
      tool: toolId,
      toolDef,
      message: `Tool '${toolId}' is not authorized for agent '${agentId}' in AgentRegistry.`,
    };
  }

  return {
    authorized: true,
    code: null,
    agent: agentId,
    tool: toolId,
    toolDef,
    message: null,
  };
}

/**
 * Validate workflow creation request.
 */
function validateWorkflowDefinition({ type, title, steps = [], input = {} }) {
  const errors = [];

  // Validate type
  const template = getTemplate(type);
  if (!template && type !== "custom") {
    errors.push(`Invalid workflow type: '${type}'. Must be one of canonical templates or 'custom'.`);
  }

  // Validate title
  if (!title || typeof title !== "string" || title.trim().length === 0) {
    errors.push("Workflow title is required.");
  }

  // Steps to validate
  const stepsToValidate = (steps && steps.length > 0)
    ? steps
    : (template ? template.steps : []);

  if (!Array.isArray(stepsToValidate) || stepsToValidate.length === 0) {
    errors.push("Workflow must contain at least one step.");
  }

  if (stepsToValidate.length > 10) {
    errors.push("Workflow exceeds maximum allowed steps (limit: 10).");
  }

  const sanitizedSteps = [];
  let workflowRequiresApproval = false;

  for (let i = 0; i < stepsToValidate.length; i++) {
    const s = stepsToValidate[i];
    const stepNum = i + 1;

    if (!s || typeof s !== "object") {
      errors.push(`Step ${stepNum} is malformed.`);
      continue;
    }

    if (!s.tool || typeof s.tool !== "string") {
      errors.push(`Step ${stepNum} is missing required 'tool' field.`);
      continue;
    }

    const auth = authorizeWorkflowStep(s);
    if (!auth.authorized) {
      if (auth.code === "UNAUTHORIZED_TOOL") {
        errors.push(`Step ${stepNum} references unknown/unsupported tool: '${s.tool}'. Tool must be registered in allowlist.`);
      } else {
        errors.push(`Step ${stepNum}: ${auth.message}`);
      }
      if (!auth.toolDef) {
        continue;
      }
    }

    const toolDef = auth.toolDef;
    const agent = auth.agent;

    // Side-effects & approval
    const toolRequiresApproval = Boolean(toolDef.requiresApproval);
    const stepRequiresApproval = Boolean(s.requiresApproval) || toolRequiresApproval;
    const sideEffect = s.sideEffect || (toolRequiresApproval ? "approval_required" : (toolDef.sideEffect || "read_only"));

    if (stepRequiresApproval || sideEffect === "approval_required") {
      workflowRequiresApproval = true;
    }

    // Merge parameters: input params + step-level params
    const mergedParams = {
      ...(input || {}),
      ...(s.params || {}),
    };

    // Specific tool parameter validation
    if (s.tool === "youtube_transcribe" && !mergedParams.url && !mergedParams.videoUrl) {
      errors.push(`Step ${stepNum} (${s.tool}) requires 'url' or 'videoUrl' parameter.`);
    }

    if (s.tool === "application_prepare" && !mergedParams.jobTitle && !mergedParams.jobId) {
      errors.push(`Step ${stepNum} (${s.tool}) requires 'jobTitle' or 'jobId' parameter.`);
    }

    sanitizedSteps.push({
      stepId: s.stepId || `step_${stepNum}_${s.tool}`,
      name: s.name || `Step ${stepNum}: ${toolDef.name || s.tool}`,
      tool: s.tool,
      agent,
      params: mergedParams,
      status: "pending",
      requiresApproval: stepRequiresApproval,
      sideEffect,
      retryCount: 0,
      maxRetries: typeof s.maxRetries === "number" ? Math.max(0, Math.min(s.maxRetries, 5)) : 3,
      backoffMs: typeof s.backoffMs === "number" ? Math.max(500, Math.min(s.backoffMs, 10000)) : 1000,
      result: null,
      error: null,
    });
  }

  if (errors.length > 0) {
    throw new WorkflowValidationError("Workflow validation failed.", errors);
  }

  return {
    valid: true,
    workflowRequiresApproval,
    sanitizedSteps,
  };
}

module.exports = {
  WorkflowValidationError,
  validateWorkflowDefinition,
  authorizeWorkflowStep,
};

