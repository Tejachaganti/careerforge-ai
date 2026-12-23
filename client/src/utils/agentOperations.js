/**
 * Shared helpers for CareerForge Agent Operations UI:
 * ApprovalsPage, AutomationsPage, AgentActivityPage, and CareerForgeCopilot.
 */

export function redactSensitiveText(value) {
  if (!value) return "";
  return String(value)
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]")
    .replace(/\bsk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{12,}\b/gi, "[REDACTED_KEY]");
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return "";
  try {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "";
    const diffInSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffInSeconds < 60) return "Just now";
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export function formatDateTime(timestamp) {
  if (!timestamp) return "Not recorded";
  try {
    const d = new Date(timestamp);
    if (Number.isNaN(d.getTime())) return "Not recorded";
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "Not recorded";
  }
}

export function formatDurationMs(startedAt, completedAt) {
  if (!startedAt || !completedAt) return null;
  const start = new Date(startedAt).getTime();
  const end = new Date(completedAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const ms = end - start;
  if (ms < 1000) return `${ms}ms`;
  const sec = (ms / 1000).toFixed(1);
  return `${sec}s`;
}

export function getExecutionStatusMeta(status) {
  const normalized = String(status || "unknown").toLowerCase();
  switch (normalized) {
    case "completed":
    case "success":
      return { label: "Completed", tone: "emerald", key: "completed" };
    case "partial":
      return { label: "Partial", tone: "indigo", key: "partial" };
    case "awaiting_approval":
    case "awaiting_review":
    case "ready_for_review":
      return { label: "Awaiting Approval", tone: "amber", key: "awaiting_approval" };
    case "timed_out":
      return { label: "Timed Out", tone: "rose", key: "timed_out" };
    case "failed":
    case "rejected":
      return { label: normalized === "rejected" ? "Rejected" : "Failed", tone: "rose", key: "failed" };
    case "running":
    case "queued":
      return { label: normalized === "running" ? "Running" : "Queued", tone: "indigo", key: normalized };
    case "paused":
      return { label: "Paused", tone: "slate", key: "paused" };
    case "cancelled":
      return { label: "Cancelled", tone: "slate", key: "cancelled" };
    default:
      return { label: status || "Pending", tone: "slate", key: normalized };
  }
}

export function getStepProvenance(step) {
  return step?.provenance || step?.result?._provenance || null;
}

/**
 * Derive a normalized step/activity status distinguishing completed, partial,
 * failed, timed_out, and awaiting_approval states.
 */
export function resolveStepDisplayStatus(step) {
  const rawStatus = String(step?.status || "pending").toLowerCase();
  if (rawStatus === "failed") {
    const code = String(step?.error?.code || "").toUpperCase();
    if (code.includes("TIMEOUT")) return "timed_out";
    return "failed";
  }
  if (rawStatus === "completed" || rawStatus === "success") {
    const prov = getStepProvenance(step);
    if (prov?.outputStatus === "partial" || prov?.isFallback) {
      return "partial";
    }
    return "completed";
  }
  return rawStatus;
}

/**
 * Summarize step/workflow outputs safely without exposing raw prompts, tokens, or resumes.
 */
export function summarizeExecutionResult(step) {
  if (!step) return "";
  if (step.error?.message) {
    return redactSensitiveText(step.error.message);
  }
  const r = step.result || step.data;
  if (!r || typeof r !== "object") {
    return step.name || step.tool || "Executed step";
  }
  if (Array.isArray(r.jobs)) {
    return `${r.jobs.length} job listing${r.jobs.length === 1 ? "" : "s"} retrieved`;
  }
  if (Array.isArray(r.results)) {
    return `${r.results.length} evaluation result${r.results.length === 1 ? "" : "s"} computed`;
  }
  if (r.hasResume === true) {
    return `Resume verified (ATS score: ${r.atsScore ?? "scored"})`;
  }
  if (r.hasResume === false) {
    return "No uploaded resume found for candidate";
  }
  if (r.resourcesCount !== undefined) {
    return `${r.resourcesCount} learning resource${r.resourcesCount === 1 ? "" : "s"} curated`;
  }
  if (r.status === "ready_for_review") {
    return "Application package drafted in review status";
  }
  if (r.created === true && r.title) {
    return `Notification scheduled: ${redactSensitiveText(r.title)}`;
  }
  if (r.profile?.exists !== undefined) {
    return `Career context loaded (${r.targetRole || r.careerGoal || "profile active"})`;
  }
  if (r.message) {
    return redactSensitiveText(r.message);
  }
  return `${step.name || step.tool} (${resolveStepDisplayStatus(step)})`;
}

function toFiniteScore(value) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function extractMatchingScoreFromResult(result) {
  if (!result || typeof result !== "object") return null;
  const firstMatch = Array.isArray(result.results) ? result.results[0] : null;
  if (!firstMatch || typeof firstMatch !== "object") return null;
  return toFiniteScore(firstMatch.score) ?? toFiniteScore(firstMatch.matchScore);
}

/**
 * Build unified approval cards across JobApplications, AutonomousActions, and Workflows.
 */
export function buildUnifiedWorkflowApprovals(workflows = []) {
  return (Array.isArray(workflows) ? workflows : [])
    .filter((wf) => wf?.status === "awaiting_approval")
    .map((wf) => {
      const steps = Array.isArray(wf.steps) ? wf.steps : [];
      const currentStep =
        steps.find((s) => s.stepId === wf.approvalDetails?.stepId) ||
        steps[wf.currentStepIndex] ||
        steps.find((s) => s.status === "awaiting_approval") ||
        null;

      const completedUpstream = steps
        .filter((s) => s.status === "completed")
        .map((s) => ({
          tool: s.tool,
          name: s.name,
          provenance: getStepProvenance(s),
        }));

      const jobMatchingStep = steps.find(
        (s) => s?.tool === "job_matching" && extractMatchingScoreFromResult(s?.result) !== null
      );
      const matchScore =
        extractMatchingScoreFromResult(wf.output?.job_matching) ??
        extractMatchingScoreFromResult(jobMatchingStep?.result) ??
        null;

      const requestedAction = wf.approvalDetails?.action || currentStep?.tool || wf.type;
      const agent = currentStep?.agent || "application_agent";
      const isApplicationDraft = requestedAction === "application_prepare";

      return {
        id: wf.workflowId || wf._id,
        workflowId: wf.workflowId,
        title: wf.title || "Autonomous Workflow Approval",
        type: wf.type || "custom",
        requestedAction,
        stepName: currentStep?.name || requestedAction,
        originatingAgent: agent,
        requestId: wf.metadata?.requestId || null,
        requestedAt: wf.approvalDetails?.requestedAt || wf.updatedAt || wf.createdAt,
        matchScore,
        completedUpstream,
        evidenceSummary:
          completedUpstream.length > 0
            ? `Grounded in ${completedUpstream.length} completed step${completedUpstream.length === 1 ? "" : "s"}: ${completedUpstream.map((u) => u.tool).join(" → ")}`
            : "Awaiting authorization before executing step.",
        risks: isApplicationDraft
          ? "Drafts tailored job application materials using verified profile and resume data."
          : "Executes the next gated workflow step on your account.",
        consequences: isApplicationDraft
          ? "Resumes workflow to prepare a review draft. External submission still requires explicit confirmation."
          : "Advances workflow execution immediately upon approval.",
        raw: wf,
      };
    });
}

/**
 * Merge real Workflow step runs, AutonomousActions, and CommandCenter recentActivity into unified activity entries.
 */
export function buildAgentActivityRecords({ workflows = [], actions = [], recentActivity = [] } = {}) {
  const entries = [];

  for (const wf of Array.isArray(workflows) ? workflows : []) {
    const requestId = wf.metadata?.requestId || null;
    const steps = Array.isArray(wf.steps) ? wf.steps : [];

    for (let idx = 0; idx < steps.length; idx++) {
      const step = steps[idx];
      if (!step) continue;
      // Include executed, failed, awaiting_approval, or running steps (skip untouched future pending steps unless wf itself is active)
      if (step.status === "pending" && idx > (wf.currentStepIndex ?? 0)) continue;

      const displayStatus = resolveStepDisplayStatus(step);
      const prov = getStepProvenance(step);
      const upstream = Array.isArray(prov?.upstreamArtifacts)
        ? prov.upstreamArtifacts
        : steps
            .slice(0, idx)
            .filter((s) => s.status === "completed")
            .map((s) => s.tool);

      entries.push({
        id: `${wf.workflowId || wf._id}:${step.stepId || idx}`,
        kind: "workflow_step",
        workflowId: wf.workflowId,
        workflowTitle: wf.title,
        stepId: step.stepId,
        type: "workflow",
        agent: prov?.agentId || step.agent || "career_agent",
        tool: step.tool,
        title: `${wf.title || wf.type}: ${step.name || step.tool}`,
        description: summarizeExecutionResult(step),
        status: displayStatus,
        duration: formatDurationMs(step.startedAt, step.completedAt),
        requestId,
        handoffs: upstream,
        isFallback: Boolean(prov?.isFallback),
        provenance: prov,
        errorCode: step.error?.code || null,
        timestamp: step.completedAt || step.startedAt || wf.updatedAt || wf.createdAt,
        workflowRef: wf,
      });
    }
  }

  for (const act of Array.isArray(actions) ? actions : []) {
    entries.push({
      id: `action:${act.actionId || act._id}`,
      kind: "autonomous_action",
      type: "workflow",
      agent: "career_agent",
      tool: act.actionType || "autonomous_action",
      title: `Autonomous Action: ${act.actionType}`,
      description: act.error
        ? redactSensitiveText(act.error)
        : `Category: ${act.plan?.category || "Career Operations"}`,
      status: resolveStepDisplayStatus({ status: act.status }),
      duration: formatDurationMs(act.requestedAt || act.createdAt, act.verifiedAt || act.executedAt),
      requestId: null,
      handoffs: [],
      isFallback: false,
      provenance: null,
      timestamp: act.verifiedAt || act.executedAt || act.requestedAt || act.createdAt,
    });
  }

  for (const item of Array.isArray(recentActivity) ? recentActivity : []) {
    entries.push({
      id: item.id || `activity:${item.title}:${item.timestamp}`,
      kind: "domain_activity",
      type: item.type || "activity",
      agent: `${item.type || "career"}_agent`,
      tool: item.type || "activity",
      title: item.title,
      description: redactSensitiveText(item.description || ""),
      status: "completed",
      duration: null,
      requestId: null,
      handoffs: [],
      isFallback: false,
      provenance: null,
      score: item.score,
      timestamp: item.timestamp,
    });
  }

  return entries.sort((a, b) => {
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return tb - ta;
  });
}
