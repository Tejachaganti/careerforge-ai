"use strict";

/**
 * CareerForge AI — Shared Run-Scoped Career Context Snapshot & Structured Agent Handoffs
 *
 * Centralizes request/workflow-scoped CareerContext reuse, artifact tracking,
 * dependency validation, payload compaction, and verified cross-agent handoffs.
 */

const ARTIFACT_TYPES = Object.freeze({
  career_context: "career_context",
  career_intelligence: "career_intelligence",
  resume_analysis: "resume_analysis",
  job_search: "job_search_results",
  job_matching: "job_match_results",
  job_recommendations: "job_recommendations",
  application_prepare: "application_draft",
  learning_resources: "learning_resources",
  github_analysis: "github_analysis",
  linkedin_analysis: "linkedin_analysis",
  portfolio_analysis: "portfolio_analysis",
  career_web_search: "web_research",
  company_research: "company_research",
});

class HandoffError extends Error {
  constructor(message, { code = "HANDOFF_ERROR", statusCode = 422, details = null } = {}) {
    super(message);
    this.name = "HandoffError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function dedupeStrings(values = [], limit = 25) {
  const seen = new Set();
  const out = [];
  for (const item of values) {
    const clean = typeof item === "string" ? item.trim() : "";
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Strip untrusted client-supplied match scores so downstream services never treat them as authoritative.
 */
function stripClientMatchScores(args = {}) {
  const sanitized = { ...(isPlainObject(args) ? args : {}) };
  delete sanitized.matchScore;
  delete sanitized.score;
  delete sanitized._serverVerifiedMatch;
  if (isPlainObject(sanitized.job)) {
    const cleanJob = { ...sanitized.job };
    delete cleanJob.matchScore;
    delete cleanJob.score;
    sanitized.job = cleanJob;
  }
  return sanitized;
}

/**
 * Create a lazy, single-flight CareerContext snapshot scoped strictly to one user and one run.
 * Never shared globally or across separate requests/users.
 */
function createCareerContextSnapshot({ userId, loadContext }) {
  if (!userId) {
    throw new HandoffError("Authentication required: userId is missing.", {
      code: "UNAUTHORIZED",
      statusCode: 401,
    });
  }
  if (typeof loadContext !== "function") {
    throw new TypeError("createCareerContextSnapshot requires a loadContext function.");
  }

  const ownerUserId = String(userId);
  let cachedPromise = null;
  let resolvedValue = null;
  let loadCount = 0;

  async function get(requestingUserId) {
    if (requestingUserId && String(requestingUserId) !== ownerUserId) {
      throw new HandoffError("Cross-user CareerContext access denied.", {
        code: "CROSS_USER_CONTEXT_FORBIDDEN",
        statusCode: 403,
      });
    }
    if (!cachedPromise) {
      loadCount += 1;
      cachedPromise = Promise.resolve()
        .then(() => loadContext(ownerUserId))
        .then((ctx) => {
          if (isPlainObject(ctx) && ctx.userId && String(ctx.userId) !== ownerUserId) {
            throw new HandoffError("Loaded CareerContext belongs to a different user.", {
              code: "CROSS_USER_CONTEXT_FORBIDDEN",
              statusCode: 403,
            });
          }
          resolvedValue = ctx;
          return ctx;
        });
    }
    return cachedPromise;
  }

  return {
    ownerUserId,
    get,
    peek() {
      return resolvedValue;
    },
    getLoadCount() {
      return loadCount;
    },
  };
}

/**
 * Compact bulky tool outputs before persisting into durable workflow records.
 * Retains verified identifiers and structured summaries while omitting raw document/blob copies.
 */
function compactArtifactForPersistence(toolId, output, provenance = null) {
  if (!isPlainObject(output)) {
    return output;
  }

  const attachProvenance = (obj) => {
    if (provenance && isPlainObject(provenance)) {
      return { ...obj, _provenance: provenance };
    }
    if (output._provenance && isPlainObject(output._provenance)) {
      return { ...obj, _provenance: output._provenance };
    }
    return obj;
  };

  if (toolId === "career_context") {
    const compacted = { ...output };
    // Strip heavy nested performance detail payloads & evidence graphs when real context object
    if (isPlainObject(compacted.performance)) {
      const compactPerf = {};
      for (const [k, v] of Object.entries(compacted.performance)) {
        if (isPlainObject(v)) {
          compactPerf[k] = {
            available: Boolean(v.available),
            score: v.score ?? null,
            attempts: v.attempts ?? 0,
          };
        }
      }
      compacted.performance = compactPerf;
    }
    for (const metricKey of ["practice", "interview", "coding", "learning", "communication"]) {
      if (isPlainObject(compacted[metricKey])) {
        compacted[metricKey] = {
          available: Boolean(compacted[metricKey].available),
          score: compacted[metricKey].score ?? null,
          attempts: compacted[metricKey].attempts ?? 0,
        };
      }
    }
    if (isPlainObject(compacted.resume)) {
      compacted.resume = {
        exists: Boolean(compacted.resume.exists),
        ...(compacted.resume.id ? { id: String(compacted.resume.id) } : {}),
        ...(compacted.resume.documentId ? { documentId: String(compacted.resume.documentId) } : {}),
        ...(compacted.resume.title ? { title: compacted.resume.title } : {}),
        ...(compacted.resume.fileName ? { fileName: compacted.resume.fileName } : {}),
        ...(compacted.resume.version !== undefined ? { version: compacted.resume.version } : {}),
        ...(compacted.resume.ats ? { ats: { score: compacted.resume.ats.score ?? null, targetRole: compacted.resume.ats.targetRole || null } } : {}),
      };
    }
    if (isPlainObject(compacted.jobs)) {
      compacted.jobs = {
        count: compacted.jobs.count || 0,
        items: Array.isArray(compacted.jobs.items) ? compacted.jobs.items.slice(0, 10) : [],
      };
    }
    if (isPlainObject(compacted.profile) && Array.isArray(compacted.profile.skills)) {
      compacted.profile = {
        ...compacted.profile,
        skills: compacted.profile.skills.slice(0, 30),
      };
    }
    delete compacted.evidenceGraph;
    return attachProvenance(compacted);
  }

  if (toolId === "resume_analysis") {
    const compacted = {
      hasResume: Boolean(output.hasResume),
      ...(output.userId ? { userId: String(output.userId) } : {}),
      ...(output.resumeId ? { resumeId: String(output.resumeId) } : {}),
      ...(output.documentId ? { documentId: String(output.documentId) } : {}),
      ...(output.fileName ? { fileName: output.fileName } : {}),
      ...(output.atsScore !== undefined ? { atsScore: output.atsScore } : {}),
      ...(Array.isArray(output.skills) ? { skills: output.skills.slice(0, 30) } : {}),
      ...(Array.isArray(output.missingSkills) ? { missingSkills: output.missingSkills.slice(0, 15) } : {}),
      ...(Array.isArray(output.feedback) ? { feedback: output.feedback.slice(0, 10) } : {}),
      ...(Array.isArray(output.ragSources) ? { ragSources: output.ragSources.slice(0, 8) } : {}),
      ...(output.ragAnswer ? { ragAnswer: String(output.ragAnswer).slice(0, 1500) } : {}),
      ...(output.groundingMode ? { groundingMode: output.groundingMode } : {}),
      ...(output.message ? { message: output.message } : {}),
    };
    return attachProvenance(compacted);
  }

  if (toolId === "job_search" && Array.isArray(output.jobs)) {
    return attachProvenance({
      ...output,
      jobs: output.jobs.slice(0, 10).map((j) =>
        isPlainObject(j)
          ? {
              ...j,
              ...(j.descriptionSnippet ? { descriptionSnippet: String(j.descriptionSnippet).slice(0, 400) } : {}),
              ...(j.description ? { description: String(j.description).slice(0, 400) } : {}),
            }
          : j
      ),
    });
  }

  const clone = { ...output };
  for (const heavyKey of ["extractedText", "rawText", "rawHtml", "fullTranscript"]) {
    if (heavyKey in clone) {
      delete clone[heavyKey];
      clone.textOmitted = true;
    }
  }
  return attachProvenance(clone);
}

/**
 * Run-scoped artifact map keyed by stepId, artifactType, and toolId.
 * Strictly owned by one authenticated userId.
 */
function createArtifactStore({ userId, initialSteps = [], initialOutputs = {} } = {}) {
  const ownerUserId = String(userId);
  const byStepId = new Map();
  const byType = new Map();
  const byTool = new Map();
  const failuresByTool = new Map();
  const failuresByStepId = new Map();

  function assertOwner(candidateUserId, label = "artifact") {
    if (candidateUserId && String(candidateUserId) !== ownerUserId) {
      throw new HandoffError(`Cross-user ${label} reference rejected.`, {
        code: "CROSS_USER_ARTIFACT_FORBIDDEN",
        statusCode: 403,
      });
    }
  }

  function recordSuccess({ stepId, stepIndex, tool, data, ownerUserId: itemOwner, provenance = null }) {
    assertOwner(itemOwner || data?.userId, `tool '${tool}' output`);
    const artifactType = ARTIFACT_TYPES[tool] || tool;
    const resolvedProvenance =
      provenance || (isPlainObject(data?._provenance) ? data._provenance : null);
    const entry = {
      stepId: stepId || `step_${(stepIndex ?? 0) + 1}_${tool}`,
      stepIndex,
      tool,
      artifactType,
      status: "completed",
      ownerUserId,
      data,
      ...(resolvedProvenance ? { provenance: resolvedProvenance } : {}),
    };
    byStepId.set(String(entry.stepId), entry);
    byType.set(artifactType, entry);
    byTool.set(tool, entry);
    failuresByTool.delete(tool);
    failuresByStepId.delete(String(entry.stepId));
    return entry;
  }

  function recordFailure({ stepId, stepIndex, tool, status = "failed", code = "EXECUTION_ERROR", error = "Step did not complete." }) {
    const keyStepId = String(stepId || `step_${(stepIndex ?? 0) + 1}_${tool}`);
    const failure = { stepId: keyStepId, stepIndex, tool, status, code, error };
    failuresByTool.set(tool, failure);
    failuresByStepId.set(keyStepId, failure);
    return failure;
  }

  // Hydrate previously persisted completed/failed steps for durable workflow resume/retry/recovery
  if (Array.isArray(initialSteps)) {
    initialSteps.forEach((step, idx) => {
      if (!step || !step.tool) return;
      const keyId = step.stepId || `step_${idx + 1}_${step.tool}`;
      if (step.status === "completed") {
        const persistedData =
          step.result !== undefined && step.result !== null
            ? step.result
            : isPlainObject(initialOutputs) && (initialOutputs[keyId] !== undefined ? initialOutputs[keyId] : initialOutputs[step.tool]);
        if (persistedData !== undefined && persistedData !== null) {
          recordSuccess({
            stepId: keyId,
            stepIndex: idx,
            tool: step.tool,
            data: persistedData,
            ownerUserId: persistedData?.userId || ownerUserId,
            provenance: step.provenance || persistedData?._provenance || null,
          });
        }
      } else if (["failed", "timed_out", "rejected", "skipped"].includes(step.status)) {
        recordFailure({
          stepId: keyId,
          stepIndex: idx,
          tool: step.tool,
          status: step.status,
          code: step.error?.code || "UPSTREAM_STEP_FAILED",
          error: step.error?.message || `Step '${step.tool}' is in '${step.status}' state.`,
        });
      }
    });
  }

  return {
    ownerUserId,
    recordSuccess,
    recordFailure,
    getByStepId(stepId) {
      return byStepId.get(String(stepId)) || null;
    },
    getByType(type) {
      return byType.get(type) || null;
    },
    getByTool(toolId) {
      return byTool.get(toolId) || null;
    },
    getFailure(ref) {
      return failuresByStepId.get(String(ref)) || failuresByTool.get(ref) || null;
    },
    toPriorOutputsMap() {
      const out = {};
      for (const [tool, entry] of byTool.entries()) {
        out[tool] = entry.data;
        out[entry.stepId] = entry.data;
      }
      return out;
    },
    snapshot() {
      const byStepObj = {};
      for (const [k, v] of byStepId.entries()) byStepObj[k] = v;
      const byTypeObj = {};
      for (const [k, v] of byType.entries()) byTypeObj[k] = v;
      return { byStepId: byStepObj, byType: byTypeObj };
    },
  };
}

function validateUpstreamJobsArray(jobs) {
  if (!Array.isArray(jobs)) {
    return {
      valid: false,
      error: "Upstream job_search output must contain a jobs array.",
    };
  }
  const normalized = [];
  for (let i = 0; i < jobs.length; i++) {
    const item = jobs[i];
    const title = nonEmptyString(item?.title)
      ? item.title.trim()
      : nonEmptyString(item?.role)
      ? item.role.trim()
      : "";
    if (!isPlainObject(item) || !title) {
      return {
        valid: false,
        error: `Upstream jobs[${i}] is malformed: expected an object with a non-empty title or role.`,
      };
    }
    normalized.push({
      id: item.id || item._id || `job-${i + 1}`,
      title,
      role: title,
      company: nonEmptyString(item.company?.display_name)
        ? item.company.display_name.trim()
        : nonEmptyString(item.company)
        ? item.company.trim()
        : "Company",
      location: nonEmptyString(item.location?.display_name)
        ? item.location.display_name.trim()
        : nonEmptyString(item.location)
        ? item.location.trim()
        : "Remote",
      redirectUrl: nonEmptyString(item.redirectUrl)
        ? item.redirectUrl.trim()
        : nonEmptyString(item.redirect_url)
        ? item.redirect_url.trim()
        : "",
      description: nonEmptyString(item.description)
        ? item.description.trim()
        : nonEmptyString(item.descriptionSnippet)
        ? item.descriptionSnippet.trim()
        : "",
      requiredSkills: Array.isArray(item.requiredSkills) ? item.requiredSkills : undefined,
      preferredSkills: Array.isArray(item.preferredSkills) ? item.preferredSkills : undefined,
      technologies: Array.isArray(item.technologies) ? item.technologies : undefined,
    });
  }
  return { valid: true, jobs: normalized };
}

function extractVerifiedSkillGaps(ciData) {
  if (!isPlainObject(ciData)) return [];
  const rawGaps =
    (Array.isArray(ciData.analysis?.topSkillGaps) && ciData.analysis.topSkillGaps.length > 0
      ? ciData.analysis.topSkillGaps
      : null) ||
    (Array.isArray(ciData.analysis?.skillGaps) ? ciData.analysis.skillGaps : null) ||
    (Array.isArray(ciData.career?.skillGaps) ? ciData.career.skillGaps : null) ||
    (Array.isArray(ciData.skillGaps) ? ciData.skillGaps : []);

  const names = rawGaps
    .map((g) => (typeof g === "string" ? g.trim() : nonEmptyString(g?.skill) ? g.skill.trim() : ""))
    .filter(Boolean);

  return dedupeStrings(names, 5);
}

function hasEarlierStep(planSteps = [], stepIndex = 0, targetTool) {
  for (let i = 0; i < stepIndex; i++) {
    if (planSteps[i]?.tool === targetTool) return true;
  }
  return false;
}

function resolveDependencyEntry(depRef, artifactStore) {
  const key = String(depRef);
  const found =
    artifactStore.getByStepId(key) ||
    artifactStore.getByTool(key) ||
    artifactStore.getByType(key);

  if (found && found.status === "completed") {
    return { ok: true, entry: found };
  }
  const failure = artifactStore.getFailure(key);
  if (failure) {
    return {
      ok: false,
      code: "MISSING_UPSTREAM_DEPENDENCY",
      error: `Required upstream dependency '${key}' did not complete (${failure.status}: ${failure.error}).`,
    };
  }
  return {
    ok: false,
    code: "MISSING_UPSTREAM_DEPENDENCY",
    error: `Required upstream dependency '${key}' is missing.`,
  };
}

/**
 * Resolve dependencies and build structured handoff arguments for a workflow/orchestrator step.
 * Distinguishes valid empty results from missing/failed/malformed upstream artifacts.
 */
async function resolveStepHandoff({
  step,
  stepIndex = 0,
  planSteps = [],
  artifactStore,
  baseArgs = {},
  contextSnapshot = null,
  userId,
} = {}) {
  const uid = String(userId);
  const toolId = step?.tool;
  const resolvedArgs = stripClientMatchScores(baseArgs);
  const handoffMeta = {
    sourceTools: [],
    verifiedResume: null,
    upstreamProvenance: [],
  };

  // 1. Validate explicit declared dependencies (if any)
  if (Array.isArray(step?.dependsOn) && step.dependsOn.length > 0) {
    for (const dep of step.dependsOn) {
      const check = resolveDependencyEntry(dep, artifactStore);
      if (!check.ok) return check;
    }
  }

  // 2. Flow D: resume_analysis -> downstream tools
  const hadEarlierResume = hasEarlierStep(planSteps, stepIndex, "resume_analysis");
  const resumeEntry = artifactStore.getByTool("resume_analysis");
  if (hadEarlierResume && !resumeEntry && ["job_matching", "application_prepare"].includes(toolId)) {
    const depCheck = resolveDependencyEntry("resume_analysis", artifactStore);
    if (!depCheck.ok) return depCheck;
  }
  if (resumeEntry) {
    const rData = resumeEntry.data;
    if (!isPlainObject(rData) || (rData.hasResume === undefined && !rData.resumeId && !rData.skills)) {
      return {
        ok: false,
        code: "INVALID_HANDOFF_PAYLOAD",
        error: "Upstream resume_analysis returned malformed resume evidence.",
      };
    }
    if (rData.userId && String(rData.userId) !== uid) {
      return {
        ok: false,
        code: "CROSS_USER_ARTIFACT_FORBIDDEN",
        error: "Upstream resume artifact belongs to a different user.",
      };
    }
    if (rData.hasResume) {
      if (!nonEmptyString(rData.resumeId)) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: "Upstream resume_analysis indicates a resume exists but lacks a verified resumeId.",
        };
      }
      const verifiedResume = {
        resumeId: String(rData.resumeId),
        documentId: nonEmptyString(rData.documentId) ? String(rData.documentId) : null,
        fileName: nonEmptyString(rData.fileName) ? rData.fileName : "Resume",
        atsScore: Number.isFinite(Number(rData.atsScore)) ? Number(rData.atsScore) : null,
        skills: dedupeStrings(Array.isArray(rData.skills) ? rData.skills : [], 30),
        missingSkills: dedupeStrings(Array.isArray(rData.missingSkills) ? rData.missingSkills : [], 15),
        ownerUserId: uid,
      };
      resolvedArgs.resumeId = verifiedResume.resumeId;
      resolvedArgs.verifiedResume = verifiedResume;
      handoffMeta.verifiedResume = verifiedResume;
      handoffMeta.sourceTools.push("resume_analysis");
      if (resumeEntry.provenance) {
        handoffMeta.upstreamProvenance.push(resumeEntry.provenance);
      }
    }
  }

  // 3. Flow A: job_search -> job_matching
  if (toolId === "job_matching") {
    const hadEarlierSearch = hasEarlierStep(planSteps, stepIndex, "job_search");
    const searchEntry = artifactStore.getByTool("job_search");
    if (hadEarlierSearch && !searchEntry) {
      return resolveDependencyEntry("job_search", artifactStore);
    }
    if (searchEntry) {
      const sData = searchEntry.data;
      if (!isPlainObject(sData)) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: "Upstream job_search output must be a structured object.",
        };
      }
      if (sData.available === false && nonEmptyString(sData.error)) {
        return {
          ok: false,
          code: "MISSING_UPSTREAM_DEPENDENCY",
          error: `Upstream job_search failed: ${sData.error}`,
        };
      }
      const jobsCheck = validateUpstreamJobsArray(sData.jobs);
      if (!jobsCheck.valid) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: jobsCheck.error,
        };
      }
      // Pass real upstream jobs directly (including valid empty array [])
      resolvedArgs.jobs = jobsCheck.jobs;
      handoffMeta.sourceTool = "job_search";
      handoffMeta.sourceTools.push("job_search");
      if (searchEntry.provenance) {
        handoffMeta.upstreamProvenance.push(searchEntry.provenance);
      }
      handoffMeta.upstreamEmpty = jobsCheck.jobs.length === 0;
    } else if (resolvedArgs.jobs !== undefined) {
      const directJobsCheck = validateUpstreamJobsArray(resolvedArgs.jobs);
      if (!directJobsCheck.valid) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: directJobsCheck.error,
        };
      }
      resolvedArgs.jobs = directJobsCheck.jobs;
    }
  }

  // 4. Flow B: career_intelligence -> learning_resources
  if (toolId === "learning_resources") {
    const hadEarlierCI = hasEarlierStep(planSteps, stepIndex, "career_intelligence");
    const ciEntry = artifactStore.getByTool("career_intelligence");
    if (hadEarlierCI && !ciEntry) {
      return resolveDependencyEntry("career_intelligence", artifactStore);
    }
    if (ciEntry) {
      const ciData = ciEntry.data;
      if (!isPlainObject(ciData)) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: "Upstream career_intelligence output must be a structured object.",
        };
      }
      if (ciData.userId && String(ciData.userId) !== uid) {
        return {
          ok: false,
          code: "CROSS_USER_ARTIFACT_FORBIDDEN",
          error: "Upstream career_intelligence artifact belongs to a different user.",
        };
      }

      const verifiedGaps = extractVerifiedSkillGaps(ciData);
      const snap = contextSnapshot ? contextSnapshot.peek() : null;
      const targetRole =
        (nonEmptyString(ciData.targetRole) ? ciData.targetRole.trim() : null) ||
        (nonEmptyString(ciData.goal) ? ciData.goal.trim() : null) ||
        (nonEmptyString(ciData.career?.profile?.targetRole) ? ciData.career.profile.targetRole.trim() : null) ||
        (nonEmptyString(ciData.career?.profile?.careerGoal) ? ciData.career.profile.careerGoal.trim() : null) ||
        (nonEmptyString(snap?.targetRole) ? snap.targetRole.trim() : null) ||
        (nonEmptyString(snap?.careerGoal) ? snap.careerGoal.trim() : null) ||
        null;

      resolvedArgs.skillGaps = verifiedGaps;
      if (verifiedGaps.length > 0) {
        resolvedArgs.skill = verifiedGaps[0];
        resolvedArgs.skills = verifiedGaps;
        resolvedArgs.fallbackToTargetRole = false;
      } else {
        // Verified gap list is genuinely empty: allow targetRole fallback only if present
        delete resolvedArgs.skill;
        delete resolvedArgs.skills;
        resolvedArgs.targetRole = targetRole;
        resolvedArgs.fallbackToTargetRole = Boolean(targetRole);
      }
      handoffMeta.sourceTool = "career_intelligence";
      handoffMeta.sourceTools.push("career_intelligence");
      if (ciEntry.provenance) {
        handoffMeta.upstreamProvenance.push(ciEntry.provenance);
      }
      handoffMeta.verifiedSkillGaps = verifiedGaps;
      handoffMeta.targetRole = targetRole;
    }
  }

  // 5. Flow C: job_matching -> application_prepare
  if (toolId === "application_prepare") {
    const hadEarlierMatching = hasEarlierStep(planSteps, stepIndex, "job_matching");
    const matchEntry = artifactStore.getByTool("job_matching");
    if (hadEarlierMatching && !matchEntry) {
      return resolveDependencyEntry("job_matching", artifactStore);
    }
    if (matchEntry) {
      const mData = matchEntry.data;
      if (!isPlainObject(mData) || !Array.isArray(mData.results)) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: "Upstream job_matching output is missing a valid results array.",
        };
      }
      if (mData.results.length === 0) {
        return {
          ok: false,
          code: "NO_ELIGIBLE_JOB",
          error: "Upstream job_matching returned no eligible jobs to prepare an application.",
        };
      }

      const searchEntry = artifactStore.getByTool("job_search");
      const upstreamSearchJobs = Array.isArray(searchEntry?.data?.jobs) ? searchEntry.data.jobs : [];

      let candidates = mData.results.filter((r) => isPlainObject(r) && (nonEmptyString(r.title) || nonEmptyString(r.jobTitle) || nonEmptyString(r.role)));
      if (candidates.length === 0) {
        return {
          ok: false,
          code: "INVALID_HANDOFF_PAYLOAD",
          error: "Upstream job_matching results contain no valid job entries.",
        };
      }

      // Filter by explicit jobId/jobTitle if provided, else pick highest server-scored eligible candidate
      if (nonEmptyString(resolvedArgs.jobId)) {
        const byId = candidates.find((c) => String(c.jobId || c.id || "") === String(resolvedArgs.jobId).trim());
        if (!byId) {
          return {
            ok: false,
            code: "JOB_NOT_FOUND_IN_HANDOFF",
            error: `Selected jobId '${resolvedArgs.jobId}' was not found in upstream job_matching results.`,
          };
        }
        candidates = [byId];
      }

      const eligibleCandidates = candidates
        .filter((c) => c.eligible !== false && c.status !== "insufficient_user_profile")
        .sort((a, b) => Number(b.score ?? b.matchScore ?? 0) - Number(a.score ?? a.matchScore ?? 0));

      if (eligibleCandidates.length === 0) {
        return {
          ok: false,
          code: "JOB_NOT_ELIGIBLE",
          error: "No upstream matched job satisfies eligibility requirements for application preparation.",
        };
      }

      const selected = eligibleCandidates[0];
      const selectedTitle = String(selected.title || selected.jobTitle || selected.role).trim();
      const matchedUpstreamJob =
        upstreamSearchJobs.find((j) => selected.jobId && String(j.id || j._id || "") === String(selected.jobId)) ||
        upstreamSearchJobs.find((j) => String(j.title || j.role || "").trim().toLowerCase() === selectedTitle.toLowerCase()) ||
        null;

      const resolvedJob = {
        id: selected.jobId || selected.id || matchedUpstreamJob?.id || `job-handoff-${stepIndex + 1}`,
        title: selectedTitle,
        company: nonEmptyString(selected.company)
          ? selected.company.trim()
          : matchedUpstreamJob?.company || resolvedArgs.company || "Company",
        location: nonEmptyString(selected.location)
          ? selected.location.trim()
          : matchedUpstreamJob?.location || resolvedArgs.location || "Remote",
        description: nonEmptyString(selected.description)
          ? selected.description.trim()
          : matchedUpstreamJob?.description ||
            matchedUpstreamJob?.descriptionSnippet ||
            nonEmptyString(resolvedArgs.jobDescription) ||
            `Opportunity for ${selectedTitle}.`,
        ...(matchedUpstreamJob?.redirectUrl || selected.redirectUrl
          ? { redirectUrl: selected.redirectUrl || matchedUpstreamJob.redirectUrl }
          : {}),
        ...(Array.isArray(selected.requiredSkills) ? { requiredSkills: selected.requiredSkills } : {}),
      };

      resolvedArgs.job = resolvedJob;
      resolvedArgs.jobId = resolvedJob.id;
      resolvedArgs.jobTitle = resolvedJob.title;
      resolvedArgs.company = resolvedJob.company;
      resolvedArgs.location = resolvedJob.location;
      resolvedArgs.jobDescription = resolvedJob.description;

      handoffMeta.sourceTool = "job_matching";
      handoffMeta.sourceTools.push("job_matching");
      if (matchEntry.provenance) {
        handoffMeta.upstreamProvenance.push(matchEntry.provenance);
      }
      handoffMeta.matchedJob = {
        jobId: resolvedJob.id,
        title: resolvedJob.title,
        company: resolvedJob.company,
        score: Number.isFinite(Number(selected.score ?? selected.matchScore))
          ? Number(selected.score ?? selected.matchScore)
          : null,
        status: selected.status || "calculated",
        eligible: selected.eligible !== false,
      };
    }
  }

  return {
    ok: true,
    args: resolvedArgs,
    priorOutputs: artifactStore.toPriorOutputsMap(),
    meta: handoffMeta,
  };
}

module.exports = {
  ARTIFACT_TYPES,
  HandoffError,
  createCareerContextSnapshot,
  createArtifactStore,
  compactArtifactForPersistence,
  resolveStepHandoff,
  stripClientMatchScores,
  extractVerifiedSkillGaps,
  validateUpstreamJobsArray,
};
