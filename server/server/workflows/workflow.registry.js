"use strict";

const { AGENTS } = require("../agent/agent.registry");

/**
 * CareerForge AI — Canonical Workflow Templates
 * 
 * 6 production workflow templates chaining allowlisted agent tools.
 * approval_required is strictly enforced on side-effecting actions (e.g. application_prepare).
 */

const WORKFLOW_TEMPLATES = {
  job_search_and_match: {
    type: "job_search_and_match",
    title: "Autonomous Job Search & Matching",
    description: "Fetches user career context, searches live market jobs, evaluates candidate eligibility, and produces ranked job recommendations.",
    requiresApproval: false,
    defaultParams: { query: "Software Engineer", location: "", limit: 5 },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_search",
        name: "Search Market Job Listings",
        tool: "job_search",
        agent: AGENTS.JOBS,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 3,
        backoffMs: 2000,
      },
      {
        stepId: "step_3_match",
        name: "Evaluate Job Compatibility",
        tool: "job_matching",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_4_recommend",
        name: "Rank Recommendations",
        tool: "job_recommendations",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  resume_to_job_match: {
    type: "resume_to_job_match",
    title: "Resume ATS & Target Job Match",
    description: "Extracts parsed resume skills, runs ATS gap analysis, and compares against candidate's target job opportunities.",
    requiresApproval: false,
    defaultParams: { resumeId: null, jobDescription: "" },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_ats",
        name: "ATS Resume Analysis",
        tool: "resume_analysis",
        agent: AGENTS.RESUME,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_match",
        name: "Match Resume to Target Jobs",
        tool: "job_matching",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  profile_audit_and_skill_gap: {
    type: "profile_audit_and_skill_gap",
    title: "Full Profile Audit & Skill Gap Analysis",
    description: "Audits LinkedIn and GitHub profiles alongside career context to evaluate candidate readiness and skill weak points.",
    requiresApproval: false,
    defaultParams: { url: "", username: "" },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_linkedin",
        name: "Audit LinkedIn Profile",
        tool: "linkedin_analysis",
        agent: AGENTS.PROFILE_INTELLIGENCE,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 2000,
      },
      {
        stepId: "step_3_github",
        name: "Audit GitHub Repositories",
        tool: "github_analysis",
        agent: AGENTS.PROFILE_INTELLIGENCE,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 2000,
      },
      {
        stepId: "step_4_intelligence",
        name: "Synthesize Career Readiness",
        tool: "career_intelligence",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  learning_plan: {
    type: "learning_plan",
    title: "Targeted Skill Learning Plan",
    description: "Identifies readiness weak points, fetches curated learning material, and generates interactive verification quizzes.",
    requiresApproval: false,
    defaultParams: { skill: "JavaScript", topic: "React", difficulty: "medium" },
    steps: [
      {
        stepId: "step_1_readiness",
        name: "Assess Career Readiness",
        tool: "career_intelligence",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_resources",
        name: "Curate Learning Resources",
        tool: "learning_resources",
        agent: AGENTS.LEARNING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_questions",
        name: "Generate Practice Questions",
        tool: "practice_questions",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  youtube_learning_workflow: {
    type: "youtube_learning_workflow",
    title: "YouTube Curriculum & Concept Breakdown",
    description: "Extracts video transcript, breaks down core technical concepts, and generates assessment quiz questions.",
    requiresApproval: false,
    defaultParams: { url: "", topic: "Technical Concepts" },
    steps: [
      {
        stepId: "step_1_transcript",
        name: "Extract & Synthesize YouTube Lesson",
        tool: "youtube_transcribe",
        agent: AGENTS.LEARNING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 2000,
      },
      {
        stepId: "step_2_questions",
        name: "Generate Concept Check Questions",
        tool: "practice_questions",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  application_preparation: {
    type: "application_preparation",
    title: "Job Application Package Drafting",
    description: "Prepares verified cover letter and resume highlights. Strictly pauses for human review; does not submit externally.",
    requiresApproval: true,
    defaultParams: { jobTitle: "Software Engineer", company: "Company", jobDescription: "" },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_resume",
        name: "Verify Resume Profile",
        tool: "resume_analysis",
        agent: AGENTS.RESUME,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_match",
        name: "Evaluate Role Alignment",
        tool: "job_matching",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_4_prepare",
        name: "Draft Application Package",
        tool: "application_prepare",
        agent: AGENTS.APPLICATION,
        sideEffect: "approval_required",
        requiresApproval: true,
        maxRetries: 1,
        backoffMs: 1000,
      },
    ],
  },

  // 7. Scheduled Notification Delivery (Phase 19)
  scheduled_notification: {
    type: "scheduled_notification",
    title: "Scheduled Reminder & Notification Delivery",
    description: "Dispatches a scheduled career reminder or notification to the candidate's in-app inbox.",
    requiresApproval: false,
    defaultParams: { title: "Career Reminder", message: "Check your progress." },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_deliver",
        name: "Dispatch Notification",
        tool: "notification_create",
        agent: AGENTS.NOTIFICATION,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  // 8. Automated Job Match Alert (Phase 19)
  job_match_alert: {
    type: "job_match_alert",
    title: "Automated Job Match Alert",
    description: "Checks latest live job market opportunities against candidate profile and delivers high-fit alerts.",
    requiresApproval: false,
    defaultParams: { query: "Software Engineer" },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_search",
        name: "Search Live Listings",
        tool: "job_search",
        agent: AGENTS.JOBS,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_match",
        name: "Compute Eligibility Match",
        tool: "job_matching",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_4_alert",
        name: "Dispatch Match Alert",
        tool: "notification_create",
        agent: AGENTS.NOTIFICATION,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  // 9. Daily Job Digest (Phase 19)
  daily_job_digest: {
    type: "daily_job_digest",
    title: "Daily Job Opportunity Digest",
    description: "Aggregates daily recommended roles calibrated to candidate profile and dispatches digest notification.",
    requiresApproval: false,
    defaultParams: { limit: 5 },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_recommend",
        name: "Rank Role Opportunities",
        tool: "job_recommendations",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_digest",
        name: "Deliver Digest Notification",
        tool: "notification_create",
        agent: AGENTS.NOTIFICATION,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  // 10. Weekly Job Search Sweep (Phase 19)
  weekly_job_search: {
    type: "weekly_job_search",
    title: "Weekly Job Market Sweep",
    description: "Executes weekly scheduled search across active roles, computes fit scores, and updates ranked matches.",
    requiresApproval: false,
    defaultParams: { query: "Software Engineer", limit: 5 },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_search",
        name: "Scan Market Listings",
        tool: "job_search",
        agent: AGENTS.JOBS,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_match",
        name: "Evaluate Fit & Eligibility",
        tool: "job_matching",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_4_recommend",
        name: "Rank Weekly Recommendations",
        tool: "job_recommendations",
        agent: AGENTS.JOB_MATCHING,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },

  // 11. Multi-Source Career Research (Phase 19)
  career_research: {
    type: "career_research",
    title: "Multi-Source Career & Company Research",
    description: "Conducts deep public web and company intelligence research with strict SSRF defense.",
    requiresApproval: false,
    defaultParams: { query: "Tech Career Trends", company: "" },
    steps: [
      {
        stepId: "step_1_context",
        name: "Retrieve Career Context",
        tool: "career_context",
        agent: AGENTS.CAREER,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_2_web",
        name: "Search Public Career Web",
        tool: "career_web_search",
        agent: AGENTS.RESEARCH,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
      {
        stepId: "step_3_company",
        name: "Research Company Intelligence",
        tool: "company_research",
        agent: AGENTS.RESEARCH,
        sideEffect: "read_only",
        requiresApproval: false,
        maxRetries: 2,
        backoffMs: 1000,
      },
    ],
  },
};

const CANONICAL_TEMPLATE_TYPES = [
  "job_search_and_match",
  "resume_to_job_match",
  "profile_audit_and_skill_gap",
  "learning_plan",
  "youtube_learning_workflow",
  "application_preparation",
];

function getTemplate(type) {
  return WORKFLOW_TEMPLATES[type] || null;
}

function listTemplates(options = {}) {
  const allTemplates = Object.values(WORKFLOW_TEMPLATES);
  const selected = options?.all
    ? allTemplates
    : allTemplates.filter((t) => CANONICAL_TEMPLATE_TYPES.includes(t.type));

  return selected.map((t) => ({
    type: t.type,
    title: t.title,
    description: t.description,
    stepCount: t.steps.length,
    requiresApproval: t.requiresApproval,
    defaultParams: t.defaultParams,
  }));
}

function isTemplate(type) {
  return Boolean(WORKFLOW_TEMPLATES[type]);
}

/**
 * Instantiate step definitions for a given template or custom input.
 */
function instantiateSteps(templateType, customSteps = [], inputParams = {}) {
  let baseSteps = [];
  if (isTemplate(templateType)) {
    baseSteps = WORKFLOW_TEMPLATES[templateType].steps;
  } else if (Array.isArray(customSteps) && customSteps.length > 0) {
    baseSteps = customSteps;
  }

  return baseSteps.map((step, idx) => ({
    stepId: step.stepId || `step_${idx + 1}_${step.tool}`,
    name: step.name || `Step ${idx + 1}: ${step.tool}`,
    tool: step.tool,
    agent: step.agent,
    params: { ...(step.params || {}), ...(inputParams || {}) },
    status: "pending",
    requiresApproval: Boolean(step.requiresApproval),
    sideEffect: step.sideEffect || (step.requiresApproval ? "approval_required" : "read_only"),
    retryCount: 0,
    maxRetries: step.maxRetries !== undefined ? step.maxRetries : 3,
    backoffMs: step.backoffMs || 1000,
    result: null,
    error: null,
  }));
}

module.exports = {
  WORKFLOW_TEMPLATES,
  getTemplate,
  listTemplates,
  isTemplate,
  instantiateSteps,
};

