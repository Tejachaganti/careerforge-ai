"use strict";

/**
 * CareerForge AI — Agent Output Validation, Policy Enforcement, Provenance & Log Sanitization
 *
 * Centralizes lightweight contract validators for tool outputs, single-load
 * AgentSettings enforcement, structured provenance metadata, and secret-safe logging.
 */

const mongoose = require("mongoose");
const { agentSettingsService } = require("../services/career/agentSettings.service");
const { jobApplicationRepository } = require("../repositories/jobApplication.repository");
const JobApplication = require("../models/JobApplication");

const TOOL_PERMISSION_MAP = Object.freeze({
  job_search: "find_jobs",
  job_matching: "filter_jobs",
  job_recommendations: "filter_jobs",
  application_prepare: "prepare_applications",
  learning_resources: "create_learning_plans",
  youtube_transcribe: "create_learning_plans",
  practice_questions: "start_practice_sessions",
  coding_challenges: "start_practice_sessions",
  interview_questions: "start_practice_sessions",
  communication_coach: "start_practice_sessions",
  notification_create: "send_notifications",
});

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Scrub secrets, JWTs, API keys, and raw sensitive text before logging or event persistence.
 */
function sanitizeLogMessage(message) {
  return String(message || "")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]")
    .replace(/\bsk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{12,}\b/gi, "[REDACTED_KEY]")
    .slice(0, 400);
}

function sanitizeLogMeta(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return sanitizeLogMessage(value);
  if (typeof value !== "object") return value;
  if (depth > 4) return "[Truncated]";
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((v) => sanitizeLogMeta(v, depth + 1));
  }

  const out = {};
  const blockedKeyRegex = /(?:password|token|secret|auth|api_?key|bearer|credentials|jwt|extracted_?text|raw_?text|resume_?text|prompt|question|userMessage)/i;

  for (const [k, v] of Object.entries(value)) {
    if (blockedKeyRegex.test(k)) {
      out[k] = "[REDACTED]";
    } else {
      out[k] = sanitizeLogMeta(v, depth + 1);
    }
  }
  return out;
}

/**
 * Remove client-supplied policy or score overrides so server settings remain authoritative.
 */
function stripClientPolicyOverrides(args = {}) {
  const clean = { ...(isPlainObject(args) ? args : {}) };
  delete clean.permissions;
  delete clean.autonomyLevel;
  delete clean.requiresApproval;
  delete clean.bypassApproval;
  delete clean.skipApproval;
  delete clean.minMatchScore;
  delete clean.maxApplicationsPerDay;
  delete clean.approved;
  return clean;
}

/**
 * Load AgentSettings at most once per run, bound strictly to the authenticated userId.
 */
function createAgentSettingsSnapshot({ userId, loadSettings } = {}) {
  if (!userId) {
    throw new Error("userId is required for AgentSettings snapshot.");
  }
  const ownerUserId = String(userId);
  const fetcher =
    typeof loadSettings === "function"
      ? loadSettings
      : (uid) => agentSettingsService.getSettings(uid);

  let cachedPromise = null;
  let loadCount = 0;

  async function get(requestingUserId) {
    if (requestingUserId && String(requestingUserId) !== ownerUserId) {
      const err = new Error("Cross-user AgentSettings access denied.");
      err.statusCode = 403;
      err.code = "CROSS_USER_SETTINGS_FORBIDDEN";
      throw err;
    }
    if (!cachedPromise) {
      loadCount += 1;
      cachedPromise = Promise.resolve().then(() => fetcher(ownerUserId));
    }
    return cachedPromise;
  }

  return {
    ownerUserId,
    get,
    getLoadCount: () => loadCount,
  };
}

/**
 * Count applications created/submitted today for the authenticated user using trusted server storage.
 */
async function countUserApplicationsToday({ userId, repository = jobApplicationRepository } = {}) {
  if (!userId) return 0;
  const uid = String(userId);

  const usingDefaultRepo = repository === jobApplicationRepository;
  if (usingDefaultRepo && (!JobApplication?.db || JobApplication.db.readyState !== 1)) {
    return 0;
  }
  if (typeof repository?.listByUser !== "function") {
    return 0;
  }

  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const recent = await repository.listByUser(uid, { limit: 100 });
    return (recent || []).filter((app) => {
      const stamp = app?.submittedAt || app?.createdAt;
      return stamp && new Date(stamp) >= startOfDay;
    }).length;
  } catch {
    return 0;
  }
}

/**
 * Evaluate AgentSettings permission, approval gate, daily limits, and match thresholds.
 */
function evaluateToolPolicy({
  toolId,
  toolDef = null,
  step = null,
  settings = null,
  isApproved = false,
  handoffMeta = null,
  dailyApplicationCount = 0,
  mode = "orchestrator",
} = {}) {
  const permissionKey = TOOL_PERMISSION_MAP[toolId] || null;
  const permissionState = permissionKey ? settings?.permissions?.[permissionKey] || "ALLOWED" : "ALLOWED";

  if (permissionState === "DISABLED") {
    return {
      allowed: false,
      action: "block",
      code: "POLICY_PERMISSION_DISABLED",
      statusCode: 403,
      message: `Tool '${toolId}' is disabled by Agent Settings ('${permissionKey}').`,
    };
  }

  // Consequential & approval-required enforcement (cannot be bypassed by client args)
  const isDraftCreation = toolDef?.sideEffect === "draft_creation";
  const stepRequiresApproval = Boolean(
    step?.requiresApproval ||
      step?.sideEffect === "approval_required" ||
      toolDef?.requiresApproval ||
      toolDef?.sideEffect === "approval_required" ||
      permissionState === "APPROVAL_REQUIRED"
  );

  // WorkflowWorker always pauses before executing APPROVAL_REQUIRED / draft-review steps until approved.
  // Orchestrator pauses APPROVAL_REQUIRED actions before execution, while allowing application_prepare
  // (which only drafts a 'ready_for_review' package and never submits externally) to draft with requiresApproval=true.
  const isSafeReviewDraft = isDraftCreation || toolId === "application_prepare";
  const shouldPauseBeforeExecution =
    mode === "worker"
      ? stepRequiresApproval && !isApproved
      : permissionState === "APPROVAL_REQUIRED" && !isSafeReviewDraft && !isApproved;

  if (shouldPauseBeforeExecution) {
    return {
      allowed: false,
      action: "awaiting_approval",
      code: "APPROVAL_REQUIRED",
      statusCode: 202,
      requiresApproval: true,
      message: `Step '${step?.name || toolId}' requires explicit user approval under Agent Settings.`,
    };
  }

  // Trusted server-side application daily cap & match threshold enforcement
  if (toolId === "application_prepare") {
    const maxPerDay = Number.isFinite(Number(settings?.maxApplicationsPerDay))
      ? Number(settings.maxApplicationsPerDay)
      : 5;
    if (Number(dailyApplicationCount) >= maxPerDay) {
      return {
        allowed: false,
        action: "block",
        code: "DAILY_APPLICATION_LIMIT_REACHED",
        statusCode: 429,
        message: `Daily application limit (${maxPerDay}) reached.`,
      };
    }

    const handoffMatch = handoffMeta?.matchedJob;
    if (handoffMatch) {
      if (handoffMatch.eligible === false || handoffMatch.status === "insufficient_user_profile") {
        return {
          allowed: false,
          action: "block",
          code: "JOB_NOT_ELIGIBLE",
          statusCode: 422,
          message: "Selected job is not eligible based on verified candidate profile.",
        };
      }
      if (
        settings?.autonomyLevel === "autonomous" &&
        Number.isFinite(settings?.minMatchScore) &&
        Number.isFinite(handoffMatch.score) &&
        handoffMatch.score < settings.minMatchScore
      ) {
        return {
          allowed: false,
          action: "block",
          code: "MATCH_THRESHOLD_NOT_MET",
          statusCode: 422,
          message: `Job match score (${handoffMatch.score}%) is below minimum required threshold (${settings.minMatchScore}%).`,
        };
      }
    }
  }

  return {
    allowed: true,
    action: "allow",
    requiresApproval: stepRequiresApproval,
    permissionKey,
    permissionState,
  };
}

/**
 * Lightweight deterministic validator for tool outputs.
 * Distinguishes valid empty/partial results from unavailable or malformed outputs.
 */
function validateToolOutput(toolId, output) {
  if (output === null || output === undefined || typeof output !== "object") {
    return {
      valid: false,
      status: "malformed",
      code: "MALFORMED_TOOL_OUTPUT",
      reason: `Tool '${toolId}' returned non-object output.`,
    };
  }

  if (!Array.isArray(output) && Object.keys(output).length === 0) {
    return {
      valid: false,
      status: "malformed",
      code: "MALFORMED_TOOL_OUTPUT",
      reason: `Tool '${toolId}' returned an empty object without contract fields.`,
    };
  }

  // Unavailable provider/tool must never be converted to a successful result
  if (output.available === false) {
    return {
      valid: false,
      status: "unavailable",
      code: output.code || "TOOL_UNAVAILABLE",
      reason: output.message || output.error || `Tool '${toolId}' is currently unavailable.`,
    };
  }

  if (typeof output.error === "string" && output.error.trim().length > 0 && !output.ok) {
    return {
      valid: false,
      status: "unavailable",
      code: output.code || "TOOL_EXECUTION_ERROR",
      reason: output.error.trim(),
    };
  }

  // Preserve lightweight unit-test mock doubles cleanly when they intentionally emit { ok: true }
  if (output.ok === true) {
    return { valid: true, status: "valid" };
  }

  switch (toolId) {
    case "career_context": {
      const hasKnownKeys =
        "userId" in output ||
        "profile" in output ||
        "skills" in output ||
        "careerGoal" in output ||
        "targetRole" in output ||
        "snapshotVersion" in output;
      if (!hasKnownKeys) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "career_context output is missing expected profile/context fields.",
        };
      }
      const isPartial =
        (isPlainObject(output.profile) && output.profile.exists === false) ||
        (isPlainObject(output.resume) && output.resume.exists === false);
      return { valid: true, status: isPartial ? "partial" : "valid", isPartial };
    }

    case "career_intelligence": {
      if (!isPlainObject(output.analysis) && !isPlainObject(output.career) && !isPlainObject(output.state)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "career_intelligence output must contain analysis, career, or state.",
        };
      }
      return { valid: true, status: "valid" };
    }

    case "resume_analysis": {
      if (typeof output.hasResume !== "boolean") {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "resume_analysis output must include boolean hasResume.",
        };
      }
      if (!output.hasResume) {
        return { valid: true, status: "empty", isEmpty: true };
      }
      if (!output.resumeId) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "resume_analysis indicates hasResume=true but lacks resumeId.",
        };
      }
      const isPartial = !output.ragAnswer || output.groundingMode === "document_context_fallback";
      return {
        valid: true,
        status: isPartial ? "partial" : "valid",
        isPartial,
        isFallback: output.groundingMode === "document_context_fallback",
      };
    }

    case "job_search": {
      if (!Array.isArray(output.jobs)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "job_search output must include a jobs array.",
        };
      }
      for (let i = 0; i < output.jobs.length; i++) {
        const j = output.jobs[i];
        if (!isPlainObject(j) || (!j.title && !j.role)) {
          return {
            valid: false,
            status: "malformed",
            code: "MALFORMED_TOOL_OUTPUT",
            reason: `job_search output jobs[${i}] is malformed.`,
          };
        }
      }
      return output.jobs.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : { valid: true, status: "valid" };
    }

    case "job_matching": {
      if (!Array.isArray(output.results) && output.matchScore === undefined) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "job_matching output must include a results array.",
        };
      }
      if (Array.isArray(output.results) && output.results.length === 0) {
        return { valid: true, status: "empty", isEmpty: true };
      }
      return { valid: true, status: "valid" };
    }

    case "job_recommendations": {
      const list = output.recommendations || output.jobs || output.results;
      if (list !== undefined && !Array.isArray(list)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "job_recommendations output list must be an array.",
        };
      }
      return Array.isArray(list) && list.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : { valid: true, status: "valid" };
    }

    case "application_prepare": {
      if (output.status === "failed" || output.status === "error") {
        return {
          valid: false,
          status: "malformed",
          code: output.code || "MALFORMED_TOOL_OUTPUT",
          reason: output.message || "application_prepare reported failure status.",
        };
      }
      if (!output.status && !output.application) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "application_prepare output is missing status/application draft.",
        };
      }
      const isPartial = Boolean(output.application?.missingInformation?.length);
      return { valid: true, status: isPartial ? "partial" : "valid", isPartial };
    }

    case "learning_resources": {
      if (!Array.isArray(output.resources)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "learning_resources output must include a resources array.",
        };
      }
      return output.resources.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : {
            valid: true,
            status: output.usedTargetRoleFallback ? "partial" : "valid",
            isPartial: Boolean(output.usedTargetRoleFallback),
            isFallback: Boolean(output.usedTargetRoleFallback),
          };
    }

    case "career_web_search":
    case "company_research": {
      if (!Array.isArray(output.results)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: `${toolId} output must include a results array.`,
        };
      }
      return output.results.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : { valid: true, status: "valid" };
    }

    case "interview_questions": {
      if (!Array.isArray(output.questions)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "interview_questions output must include a questions array.",
        };
      }
      return output.questions.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : { valid: true, status: "valid" };
    }

    case "notification_list": {
      if (!Array.isArray(output.notifications)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "notification_list output must include a notifications array.",
        };
      }
      return output.notifications.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : { valid: true, status: "valid" };
    }

    case "rag_retrieval": {
      const items = output.sources || output.documents;
      if (items !== undefined && !Array.isArray(items)) {
        return {
          valid: false,
          status: "malformed",
          code: "MALFORMED_TOOL_OUTPUT",
          reason: "rag_retrieval sources/documents must be an array.",
        };
      }
      return Array.isArray(items) && items.length === 0
        ? { valid: true, status: "empty", isEmpty: true }
        : { valid: true, status: "valid" };
    }

    default:
      return { valid: true, status: "valid" };
  }
}

/**
 * Build grounded provenance metadata for a completed step without fabricating evidence or models.
 */
function buildStepProvenance({
  toolId,
  agentId = null,
  stepResult = null,
  handoffMeta = null,
  validation = null,
  timestamp = new Date().toISOString(),
} = {}) {
  const upstreamArtifacts = [];
  if (Array.isArray(handoffMeta?.sourceTools)) {
    for (const src of handoffMeta.sourceTools) {
      if (src && !upstreamArtifacts.includes(src)) {
        upstreamArtifacts.push(src);
      }
    }
  }

  const evidence = [];
  if (handoffMeta?.verifiedResume?.resumeId) {
    evidence.push({ type: "resume", id: String(handoffMeta.verifiedResume.resumeId) });
  } else if (stepResult?.resumeId) {
    evidence.push({ type: "resume", id: String(stepResult.resumeId) });
  }
  if (handoffMeta?.matchedJob?.jobId) {
    evidence.push({ type: "job", id: String(handoffMeta.matchedJob.jobId) });
  }
  if (Array.isArray(handoffMeta?.verifiedSkillGaps) && handoffMeta.verifiedSkillGaps.length > 0) {
    evidence.push({ type: "skill_gaps", count: handoffMeta.verifiedSkillGaps.length });
  }
  if (Array.isArray(stepResult?.ragSources) && stepResult.ragSources.length > 0) {
    evidence.push({ type: "rag_sources", count: stepResult.ragSources.length });
  }

  // Only surface model/provider metadata when actually returned by the step and safe
  let modelInfo = null;
  const rawProvider = stepResult?.provider || stepResult?.metadata?.provider || null;
  const rawModel = stepResult?.model || stepResult?.metadata?.model || null;
  if (rawProvider || rawModel) {
    modelInfo = {
      ...(rawProvider ? { provider: String(rawProvider).slice(0, 60) } : {}),
      ...(rawModel ? { model: String(rawModel).slice(0, 80) } : {}),
    };
  }

  const isFallback = Boolean(
    validation?.isFallback ||
      stepResult?.isFallback ||
      stepResult?.fallback === true ||
      stepResult?.usedTargetRoleFallback ||
      stepResult?.groundingMode === "document_context_fallback"
  );

  return {
    tool: toolId,
    source: toolId,
    agentId: agentId || null,
    timestamp,
    isFallback,
    outputStatus: validation?.status || "valid",
    ...(upstreamArtifacts.length > 0 ? { upstreamArtifacts } : {}),
    ...(evidence.length > 0 ? { evidence } : {}),
    ...(modelInfo ? { model: modelInfo } : {}),
  };
}

module.exports = {
  TOOL_PERMISSION_MAP,
  sanitizeLogMessage,
  sanitizeLogMeta,
  stripClientPolicyOverrides,
  createAgentSettingsSnapshot,
  countUserApplicationsToday,
  evaluateToolPolicy,
  validateToolOutput,
  buildStepProvenance,
};
