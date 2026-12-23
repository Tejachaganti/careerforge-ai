"use strict";

/**
 * CareerForge AI — Canonical Agent Registry
 * 
 * Defines structured metadata, authorized tool allowlists,
 * and security constraints for all domain agents.
 */

const INTENTS = Object.freeze({
  CAREER_READINESS: "career_readiness",
  CAREER_ANALYSIS: "career_analysis",
  RESUME_ANALYSIS: "resume_analysis",
  JOB_SEARCH: "job_search",
  JOB_MATCHING: "job_matching",
  JOB_RECOMMENDATIONS: "job_recommendations",
  APPLICATION_PREPARE: "application_prepare",
  APPLICATION_TRACKING: "application_tracking",
  LEARNING_RESOURCES: "learning_resources",
  YOUTUBE_LESSON: "youtube_lesson",
  TUTOR_EXPLANATION: "tutor_explanation",
  CODING_CHALLENGE: "coding_challenge",
  INTERVIEW_COACHING: "interview_coaching",
  COMMUNICATION_COACHING: "communication_coaching",
  LINKEDIN_ANALYSIS: "linkedin_analysis",
  GITHUB_ANALYSIS: "github_analysis",
  PORTFOLIO_ANALYSIS: "portfolio_analysis",
  GENERAL_ASSISTANT: "general_assistant",
  UI_NAVIGATION: "ui_navigation",
  DASHBOARD_CUSTOMIZE: "dashboard_customize",
  NAV_PREFERENCE: "nav_preference",
  CREATE_REMINDER: "create_reminder",
  LIST_NOTIFICATIONS: "list_notifications",
  CANCEL_NOTIFICATION: "cancel_notification",
  CAREER_RESEARCH: "career_research",
  COMPANY_RESEARCH: "company_research",
  CAREER_EVIDENCE: "career_evidence",
  PROFILE_JOB_COMPARE: "profile_job_compare",
  PROFILE_COMPOUND_WORKFLOW: "profile_compound_workflow",
  EXTERNAL_PAGE_OPEN: "external_page_open",
  COMPOUND_SEARCH_AND_SKILL_GAP: "compound_search_and_skill_gap",
  COMPOUND_SEARCH_AND_RESEARCH: "compound_search_and_research",
  PROFILE_AWARE_RESEARCH: "profile_aware_research",
});


const AGENTS = Object.freeze({
  CAREER: "career_agent",
  RESUME: "resume_agent",
  JOBS: "jobs_agent",
  JOB_MATCHING: "job_matching_agent",
  APPLICATION: "application_agent",
  LEARNING: "learning_agent",
  CODING: "coding_agent",
  INTERVIEW: "interview_agent",
  COMMUNICATION: "communication_agent",
  PROFILE_INTELLIGENCE: "profile_intelligence_agent",
  GENERAL_ASSISTANT: "general_assistant_agent",
  UI_PREFERENCE: "ui_preference_agent",
  NOTIFICATION: "notification_agent",
  RESEARCH: "research_agent",
});

const CANONICAL_AGENTS = [
  {
    id: AGENTS.CAREER,
    name: "Career Intelligence Agent",
    role: "Career Intelligence Agent",
    description: "Evaluates career readiness, longitudinal progress, skill gaps, priority areas, and computes next best actions.",
    supportedIntents: [
      "career_readiness",
      "career_analysis",
      "career_advice",
      "next_best_action",
      "career_health",
      "goal_planning",
      "progress_tracking",
      "market_skill_comparison",
      "profile_aware_research",
    ],
    allowedTools: [
      "career_context",
      "career_intelligence",
      "rag_retrieval",
      "job_search",
      "career_web_search",
      "practice_questions",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 3, maxToolCalls: 3 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.RESUME,
    name: "Resume Intelligence Agent",
    role: "Resume Intelligence Agent",
    description: "Parses resumes, performs ATS analysis, extracts skills, and provides targeted resume review.",
    supportedIntents: [
      "resume_analysis",
      "ats_score",
      "resume_review",
      "bullet_point_optimization",
    ],
    allowedTools: [
      "resume_analysis",
      "career_context",
      "rag_retrieval",
    ],
    requiredContext: ["resume"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 3, maxToolCalls: 2 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.JOBS,
    name: "Job Search Agent",
    role: "Job Search Agent",
    description: "Searches verified live job listings across locations, roles, and remote filters via Adzuna API.",
    supportedIntents: [
      "job_search",
      "job_listings",
      "remote_jobs",
      "salary_guidance",
    ],
    allowedTools: [
      "job_search",
      "career_context",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 2, maxToolCalls: 2 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.JOB_MATCHING,
    name: "Job Matching & Eligibility Agent",
    role: "Job Matching & Eligibility Agent",
    description: "Assesses eligibility, scores candidate fit against job requirements, and ranks recommendations.",
    supportedIntents: [
      "job_matching",
      "job_eligibility",
      "job_recommendations",
      "job_analysis",
      "search_match_and_remind",
      "compound_search_research_and_skill_gap",
      "compound_search_and_skill_gap",
      "compound_search_and_research",
      "profile_aware_research",
    ],
    allowedTools: [
      "job_search",
      "job_matching",
      "job_recommendations",
      "resume_analysis",
      "career_context",
      "notification_create",
      "career_web_search",
    ],
    requiredContext: ["careerProfile", "resume"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 4, maxToolCalls: 4 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.APPLICATION,
    name: "Application Agent",
    role: "Application Agent",
    description: "Prepares tailored application packages and tracks status. Strictly drafts in review status; never submits externally.",
    supportedIntents: [
      "application_prepare",
      "application_tracking",
      "application_strategy",
    ],
    allowedTools: [
      "application_prepare",
      "application_tracking",
      "job_matching",
      "career_context",
      "resume_analysis",
    ],
    requiredContext: ["careerProfile", "resume"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 4, maxToolCalls: 3 },
    sideEffectsAllowed: true, // creates local draft in ready_for_review status
    requiresApproval: true,   // human approval mandatory before external submission
  },
  {
    id: AGENTS.LEARNING,
    name: "Learning & Tutor Agent",
    role: "Learning & Tutor Agent",
    description: "Curates skill-gap learning resources, synthesizes YouTube video lessons, and provides contextual RAG tutoring.",
    supportedIntents: [
      "learning_resources",
      "youtube_lesson",
      "ai_tutor",
      "skill_recommendations",
      "roadmap",
    ],
    allowedTools: [
      "learning_resources",
      "youtube_transcribe",
      "career_context",
      "rag_retrieval",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 3, maxToolCalls: 3 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.CODING,
    name: "Coding Challenge Agent",
    role: "Coding Challenge Agent",
    description: "Presents role-calibrated coding problems and analyzes algorithmic solution approach.",
    supportedIntents: [
      "coding_challenge",
      "coding_practice",
      "code_review",
    ],
    allowedTools: [
      "coding_challenges",
      "career_context",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 2, maxToolCalls: 2 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.INTERVIEW,
    name: "Interview Preparation Agent",
    role: "Interview Preparation Agent",
    description: "Generates role-calibrated technical and behavioral interview questions and evaluates candidate responses.",
    supportedIntents: [
      "interview_coaching",
      "interview_questions",
      "interview_evaluation",
      "behavioral_interview",
      "technical_interview",
    ],
    allowedTools: [
      "interview_questions",
      "career_context",
      "rag_retrieval",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 3, maxToolCalls: 2 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.COMMUNICATION,
    name: "Communication & Fluency Agent",
    role: "Communication & Fluency Agent",
    description: "Conducts conversational coaching scenarios, evaluates grammar, vocabulary, filler words, and pacing.",
    supportedIntents: [
      "communication_coaching",
      "english_practice",
      "pronunciation_diagnostic",
    ],
    allowedTools: [
      "communication_coach",
      "career_context",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 2, maxToolCalls: 2 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.PROFILE_INTELLIGENCE,
    name: "Profile Intelligence Agent",
    role: "Profile Intelligence Agent",
    description: "Audits LinkedIn, GitHub, and portfolio URLs to extract skill proof and compute profile completeness.",
    supportedIntents: [
      "linkedin_analysis",
      "github_analysis",
      "portfolio_analysis",
      "profile_analysis",
      "career_evidence",
    ],

    allowedTools: [
      "linkedin_analysis",
      "github_analysis",
      "portfolio_analysis",
      "career_context",
      "career_evidence",
    ],
    requiredContext: ["careerProfile"],
    authorizationRequired: true,
    executionLimits: { maxSteps: 4, maxToolCalls: 4 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
  {
    id: AGENTS.GENERAL_ASSISTANT,
    name: "General Career Assistant",
    role: "General Career Assistant",
    description: "Handles professional conversation, capability introductions, guidance, and ambiguous request clarification.",
    supportedIntents: [
      "general_assistant",
      "greeting",
      "help",
      "clarification",
    ],
    allowedTools: [
      "career_context",
      "rag_retrieval",
    ],
    requiredContext: [],
    authorizationRequired: true,
    executionLimits: { maxSteps: 2, maxToolCalls: 1 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
];

const PHASE19_AGENTS = [
  {
    id: AGENTS.UI_PREFERENCE,
    name: "UI & Navigation Agent",
    role: "UI & Navigation Agent",
    description: "Interprets user navigation commands, manages personalized sidebar preferences, and controls dashboard layout.",
    supportedIntents: [
      "ui_navigation",
      "dashboard_customize",
      "nav_preference",
      "external_page_open",
    ],
    allowedTools: [
      "navigation_preferences",
      "page_navigation",
      "external_page_open",
      "career_context",
    ],
    requiredContext: [],
    authorizationRequired: true,
    executionLimits: { maxSteps: 2, maxToolCalls: 2 },
    sideEffectsAllowed: true,
    requiresApproval: false,
  },
  {
    id: AGENTS.NOTIFICATION,
    name: "Notification & Scheduling Agent",
    role: "Notification & Scheduling Agent",
    description: "Creates, schedules, lists, and manages personalized career reminders and recurring notifications.",
    supportedIntents: [
      "create_reminder",
      "list_notifications",
      "cancel_notification",
    ],
    allowedTools: [
      "notification_create",
      "notification_list",
      "notification_cancel",
      "career_context",
    ],
    requiredContext: [],
    authorizationRequired: true,
    executionLimits: { maxSteps: 2, maxToolCalls: 2 },
    sideEffectsAllowed: true,
    requiresApproval: false,
  },
  {
    id: AGENTS.RESEARCH,
    name: "Career Web Research Agent",
    role: "Career Web Research Agent",
    description: "Gathers external company intelligence, parses public career pages, and searches the live web with strict SSRF defense.",
    supportedIntents: [
      "career_research",
      "company_research",
      "external_page_open",
      "compound_search_and_research",
      "profile_aware_research",
    ],
    allowedTools: [
      "career_web_search",
      "company_research",
      "career_page_research",
      "external_page_open",
      "job_search",
      "career_context",
    ],
    requiredContext: [],
    authorizationRequired: true,
    executionLimits: { maxSteps: 4, maxToolCalls: 4 },
    sideEffectsAllowed: false,
    requiresApproval: false,
  },
];

class AgentRegistry {
  constructor(agents = [...CANONICAL_AGENTS, ...PHASE19_AGENTS]) {
    this.agents = new Map();
    this.intentMap = new Map();

    for (const agent of agents) {
      this.register(agent);
    }
  }

  register(agent) {
    if (!agent || !agent.id || !agent.name) {
      throw new Error("Agent definition must include 'id' and 'name'.");
    }

    const normalized = {
      ...agent,
      supportedIntents: Array.isArray(agent.supportedIntents) ? [...agent.supportedIntents] : [],
      allowedTools: Array.isArray(agent.allowedTools) ? [...agent.allowedTools] : [],
      requiredContext: Array.isArray(agent.requiredContext) ? [...agent.requiredContext] : [],
      executionLimits: {
        maxSteps: agent.executionLimits?.maxSteps || 3,
        maxToolCalls: agent.executionLimits?.maxToolCalls || 3,
      },
    };

    this.agents.set(normalized.id, Object.freeze(normalized));

    for (const intent of normalized.supportedIntents) {
      this.intentMap.set(intent, normalized.id);
    }

    return normalized;
  }

  get(agentId) {
    return this.agents.get(agentId) || null;
  }

  getForIntent(intent) {
    const agentId = this.intentMap.get(intent);
    if (agentId) {
      return this.get(agentId);
    }
    return this.get(AGENTS.GENERAL_ASSISTANT);
  }

  list(options = {}) {
    if (options && options.all) {
      return Array.from(this.agents.values());
    }
    // Return canonical agents by default for backward compatibility
    return Array.from(this.agents.values()).filter((a) =>
      CANONICAL_AGENTS.some((c) => c.id === a.id)
    );
  }

  isToolAllowed(agentId, toolId) {
    const agent = this.get(agentId);
    if (!agent) return false;
    return agent.allowedTools.includes(toolId);
  }
}

const agentRegistry = new AgentRegistry();

module.exports = {
  AGENTS,
  INTENTS,
  CANONICAL_AGENTS,
  PHASE19_AGENTS,
  AgentRegistry,
  agentRegistry,
};
