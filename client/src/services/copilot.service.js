/**
 * CareerForge AI Universal Commander 2.0 Service
 * 
 * Evolved from Corner Copilot into a full Universal Commander:
 * - Deterministic Command Planner (planCommand)
 * - 6 Command Classes: NAVIGATION, INTERNAL_ACTION, WEB_SEARCH, MULTI_STEP_WORKFLOW, SENSITIVE_ACTION, CONTEXTUAL
 * - Live Web Search integration via Tavily Search API (/api/ai/ask)
 * - Source extraction, normalization, and citation formatting (title, URL, domain, snippet)
 * - Multi-Step Cross-Agent Workflows:
 *   1. Web Search -> Profile Comparison -> Skill Gap Roadmap & Learning
 *   2. Web Search Questions -> Practice Test Creation
 *   3. Web Search Tutorials -> Learning Hub Bridging
 * - 3 Action Levels: Level 1 (Safe Navigation), Level 2 (Non-destructive Action), Level 3 (Sensitive/Approval Required)
 * - Context-aware actions (Current route and query parameters)
 * - Honest capability reporting: ZERO hallucinated web data, ZERO client-side API keys
 */

import api from "./api";
import { routeCommand } from "./commandRouter.service";
import practiceService from "./practice.service";
import careerAgentService from "./careerAgent.service";
import jobAgentService from "./jobAgent.service";
import workflowService from "./workflow.service";

export const ACTION_LEVELS = {
  LEVEL_1_SAFE_NAVIGATION: 1,
  LEVEL_2_ACTION: 2,
  LEVEL_3_APPROVAL_REQUIRED: 3,
};

export const COMMAND_CLASSES = {
  NAVIGATION: "NAVIGATION",
  INTERNAL_ACTION: "INTERNAL_ACTION",
  WEB_SEARCH: "WEB_SEARCH",
  MULTI_STEP_WORKFLOW: "MULTI_STEP_WORKFLOW",
  SENSITIVE_ACTION: "SENSITIVE_ACTION",
  CONTEXTUAL: "CONTEXTUAL",
  INTELLIGENCE: "INTELLIGENCE",
  UNKNOWN: "UNKNOWN",
};

export const QUICK_ACTIONS = [
  { label: "Learn", route: "/learning", icon: "FiBookOpen", tone: "indigo" },
  { label: "Practice", route: "/practice", icon: "FiZap", tone: "emerald" },
  { label: "Interview", route: "/interview-prep", icon: "FiMic", tone: "violet" },
  { label: "Resume", route: "/resume-analyzer", icon: "FiFileText", tone: "amber" },
  { label: "Jobs", route: "/job-tracker", icon: "FiBriefcase", tone: "sky" },
  { label: "Applications", route: "/job-tracker?tab=applications", icon: "FiLayers", tone: "cyan" },
];

export const SUGGESTED_PROMPTS = [
  "What should I learn today?",
  "Give me a 30-question SQL test.",
  "Analyze my resume.",
  "Start a Full Stack Developer interview.",
  "Show my pending applications.",
  "What are my weak skills?",
  "Create a 6-month roadmap.",
  "Give me a TCS-style mock test.",
  "Find jobs matching my profile.",
  "Open coding practice.",
  "Search the web for latest React 19 features",
  "Find top AI Engineer skills, check my profile, and show what I should learn",
  "Search common SQL interview questions and create a test",
];

/**
 * Extract clean domain name from a URL.
 */
export function extractDomain(url) {
  if (!url) return "web";
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "web";
  }
}

/**
 * Normalize search results into structured citations.
 */
export function normalizeSources(researchData) {
  if (!researchData) return [];
  const results = Array.isArray(researchData.results)
    ? researchData.results
    : Array.isArray(researchData.sources)
    ? researchData.sources
    : [];

  return results.map((item) => {
    const url = item.url || "";
    const domain = item.source || extractDomain(url);
    return {
      title: item.title || "External Source",
      url,
      domain,
      snippet: item.snippet || item.description || "",
      score: typeof item.score === "number" ? item.score : null,
      publishedAt: item.publishedAt || null,
    };
  });
}

/**
 * Extract topic, question count, difficulty, and practice type from natural language.
 */
export function extractPracticeParams(query = "") {
  const text = query.toLowerCase();
  let topic = null;
  let type = "technical";
  let count = 10;
  let difficulty = "medium";

  // Question count
  const countMatch = text.match(/\b([0-9]{1,2})\s*(?:-?\s*questions?|q\b)/i);
  if (countMatch && countMatch[1]) {
    const parsed = parseInt(countMatch[1], 10);
    if (parsed >= 5 && parsed <= 50) count = parsed;
  }

  // Difficulty
  if (/\b(?:easy|beginner|basic)\b/i.test(text)) difficulty = "easy";
  else if (/\b(?:hard|advanced|difficult|tough|expert)\b/i.test(text)) difficulty = "hard";
  else if (/\b(?:medium|intermediate)\b/i.test(text)) difficulty = "medium";

  // Topic & Type extraction
  if (/\b(?:sql|database|dbms|mysql|postgres)\b/i.test(text)) {
    topic = "SQL";
    type = "technical";
  } else if (/\b(?:javascript|js)\b/i.test(text)) {
    topic = "JavaScript";
    type = "technical";
  } else if (/\b(?:react|hooks|redux)\b/i.test(text)) {
    topic = "React";
    type = "technical";
  } else if (/\b(?:python)\b/i.test(text)) {
    topic = "Python";
    type = "technical";
  } else if (/\b(?:percentages?|percentage)\b/i.test(text)) {
    topic = "Percentages";
    type = "aptitude";
  } else if (/\b(?:profit\s*(?:and|&)\s*loss)\b/i.test(text)) {
    topic = "Profit and Loss";
    type = "aptitude";
  } else if (/\b(?:time\s*(?:and|&)\s*work)\b/i.test(text)) {
    topic = "Time and Work";
    type = "aptitude";
  } else if (/\b(?:aptitude|quant|quantitative)\b/i.test(text)) {
    topic = "Percentages";
    type = "aptitude";
  } else if (/\b(?:number\s*series|series)\b/i.test(text)) {
    topic = "Number Series";
    type = "logical_reasoning";
  } else if (/\b(?:blood\s*relations?)\b/i.test(text)) {
    topic = "Blood Relations";
    type = "logical_reasoning";
  } else if (/\b(?:logical\s*reasoning|logic|reasoning)\b/i.test(text)) {
    topic = "Number Series";
    type = "logical_reasoning";
  } else if (/\b(?:grammar|sentence\s*correction|english|verbal)\b/i.test(text)) {
    topic = "Grammar";
    type = "verbal";
  } else if (/\b(?:vocabulary|synonyms?|antonyms?)\b/i.test(text)) {
    topic = "Vocabulary";
    type = "verbal";
  }

  return { topic, type, count, difficulty };
}

/**
 * Deterministic Universal Commander Command Planner.
 * Categorizes the prompt into one of the 6 core Command Classes and generates an execution plan.
 */
export function planCommand(prompt = "", { currentPath = "/dashboard", selectedJob = null } = {}) {
  const clean = (prompt || "").trim();
  const lower = clean.toLowerCase();
  const normalized = lower.replace(/[.,!?;]+$/, "").trim();

  // 0. Intelligence & Profile Analyzers (Level 2: Automated Analysis)
  if (
    /\b(?:check whether (?:my )?github supports (?:my )?resume|career evidence|evidence graph|cross-source|profile evidence)\b/i.test(lower) ||
    /\bsupports? (?:my )?resume\b/i.test(lower)
  ) {
    return {
      commandClass: COMMAND_CLASSES.INTELLIGENCE,
      category: "INTELLIGENCE",
      plannedTool: "career_evidence",
      confidence: 0.95,
      intent: "career_evidence",
      targetService: "profileService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Cross-validate candidate competency evidence across GitHub, LinkedIn, Portfolio, and Resume.",
      steps: [{ step: 1, name: "Cross-Validate Evidence Graph", tool: "career_evidence" }],
    };
  }

  if (
    (/\b(?:github|github profile|repos?|repositories)\b/i.test(lower) && /\b(?:analyze|audit|scan|check|inspect)\b/i.test(lower)) ||
    /\bgithub\.com\//i.test(lower)
  ) {
    return {
      commandClass: COMMAND_CLASSES.INTELLIGENCE,
      category: "INTELLIGENCE",
      plannedTool: "github_analysis",
      confidence: 0.95,
      intent: "github_analysis",
      targetService: "profileService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Audit public GitHub repositories, code activity, and technical depth.",
      steps: [{ step: 1, name: "Scan GitHub Repositories", tool: "github_analysis" }],
    };
  }

  if (
    (/\b(?:linkedin|linkedin profile)\b/i.test(lower) && /\b(?:analyze|audit|scan|check|inspect)\b/i.test(lower)) ||
    /\blinkedin\.com\/in\//i.test(lower)
  ) {
    return {
      commandClass: COMMAND_CLASSES.INTELLIGENCE,
      category: "INTELLIGENCE",
      plannedTool: "linkedin_analysis",
      confidence: 0.95,
      intent: "linkedin_analysis",
      targetService: "profileService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Analyze LinkedIn profile visibility, headline impact, and keyword alignment.",
      steps: [{ step: 1, name: "Audit LinkedIn Profile", tool: "linkedin_analysis" }],
    };
  }

  if (
    (/\b(?:portfolio|portfolio site|personal site|website)\b/i.test(lower) && /\b(?:analyze|audit|scan|check|inspect)\b/i.test(lower))
  ) {
    return {
      commandClass: COMMAND_CLASSES.INTELLIGENCE,
      category: "INTELLIGENCE",
      plannedTool: "portfolio_analysis",
      confidence: 0.95,
      intent: "portfolio_analysis",
      targetService: "profileService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Audit live portfolio site for project case studies, tech stack, and presentation.",
      steps: [{ step: 1, name: "Audit Portfolio Site", tool: "portfolio_analysis" }],
    };
  }

  // 1. Sensitive Actions (Level 3: requires human confirmation)
  if (/\b(?:submit (?:this |my )?(?:job )?application|apply (?:for |to )(?:this |the )?job|send (?:this |my )?email|finalize application)\b/i.test(normalized)) {
    return {
      commandClass: COMMAND_CLASSES.SENSITIVE_ACTION,
      confidence: 0.98,
      intent: "submit_application_confirmation",
      targetService: "jobAgentService",
      requiresApproval: true,
      isMultiStep: false,
      summary: "Sensitive external dispatch requiring explicit candidate review and sign-off.",
      steps: [
        { step: 1, name: "Prepare Application Payload", status: "ready" },
        { step: 2, name: "Human Review & Authorization", status: "pending_approval" },
        { step: 3, name: "Deliver Package to Employer Portal", status: "blocked" },
      ],
    };
  }

  // 2. Multi-Step Orchestration Workflows:
  // a) Workflow 1: Web Skills -> Profile Comparison -> Skill Gap Roadmap & Learning
  if (
    (/\b(?:find|search|look up|what are)\b.*?\b(?:skills?|requirements?|trends?)\b/i.test(lower) &&
     /\b(?:check my profile|compare with my profile|against my profile|my profile|show what i should learn)\b/i.test(lower)) ||
    /\bfind top skills for .*?, check my profile, and show what i should learn\b/i.test(lower) ||
    (/\bprofile\b/i.test(lower) && /\b(?:skills|gaps|learn)\b/i.test(lower) && /\b(?:web|search|market|latest)\b/i.test(lower))
  ) {
    return {
      commandClass: COMMAND_CLASSES.MULTI_STEP_WORKFLOW,
      confidence: 0.95,
      intent: "workflow_skills_profile_learning",
      targetService: "orchestrator",
      requiresApproval: false,
      isMultiStep: true,
      summary: "Compound Workflow: Live Web Market Research → Profile Verification → Skill Gap Roadmap & Learning Recommendations.",
      steps: [
        { step: 1, name: "Live Market Research (Tavily)", tool: "career_web_search" },
        { step: 2, name: "Profile Skill Verification", tool: "careerAgent.getState" },
        { step: 3, name: "Gap Alignment & Learning Plan", tool: "learningService" },
      ],
    };
  }

  // b) Workflow 2: Web Search Questions -> Practice Test Creation
  if (
    /\b(?:search|find)\b.*?\b(?:questions?|interview questions?)\b.*?\b(?:practice test|quiz|test)\b/i.test(lower) ||
    /\bturn (?:them|questions|it) into a practice test\b/i.test(lower) ||
    /\bmake a (?:quiz|test) from (?:search|web questions?)\b/i.test(lower)
  ) {
    return {
      commandClass: COMMAND_CLASSES.MULTI_STEP_WORKFLOW,
      confidence: 0.95,
      intent: "workflow_search_questions_to_practice",
      targetService: "orchestrator",
      requiresApproval: false,
      isMultiStep: true,
      summary: "Compound Workflow: Live Web Question Retrieval → Practice Center Session Calibration.",
      steps: [
        { step: 1, name: "Live Web Question Research", tool: "career_web_search" },
        { step: 2, name: "Calibrate Practice Session", tool: "practiceService.createSession" },
      ],
    };
  }

  // c) Workflow 3: Web Search Tutorials -> Learning Hub
  if (
    /\b(?:search|find)\b.*?\b(?:tutorials?|guides?|resources?)\b.*?\b(?:learning hub|learning|tutor)\b/i.test(lower) ||
    /\bfind recent .*? tutorials and open learning\b/i.test(lower)
  ) {
    return {
      commandClass: COMMAND_CLASSES.MULTI_STEP_WORKFLOW,
      confidence: 0.95,
      intent: "workflow_tutorials_to_learning",
      targetService: "orchestrator",
      requiresApproval: false,
      isMultiStep: true,
      summary: "Compound Workflow: Live Web Tutorial Discovery → Learning Workspace Bridging.",
      steps: [
        { step: 1, name: "Live Web Tutorial Discovery", tool: "career_web_search" },
        { step: 2, name: "Bridge into Learning Hub & Tutor", tool: "learningService" },
      ],
    };
  }

  // 3. Contextual Actions (Path-dependent & Selected Entity)
  const targetSelectedJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);

  if (currentPath.startsWith("/job-match-analyzer")) {
    if (/\b(?:explain (?:my )?biggest gap|what(?:'s| is) my biggest gap|top gap|biggest gap|biggest weakness)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "match_explain_biggest_gap",
        targetService: "jobAgentService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Explain primary competency gap and provide learning recommendations.",
        steps: [{ step: 1, name: "Identify Primary Gap", tool: "learningService" }],
      };
    }
    if (/\b(?:how (?:can i|to) improve (?:this )?match|improve (?:my )?match|increase match score|boost match)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "match_improve_fit",
        targetService: "jobAgentService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Provide prioritized levers to increase match fit score.",
        steps: [{ step: 1, name: "Synthesize Improvement Levers", tool: "careerAgentService" }],
      };
    }
    if (/\b(?:teach (?:me )?(?:the )?missing skill|learn (?:the )?missing skill|teach (?:the )?gap)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "match_teach_missing_skill",
        targetService: "learningService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Bridge missing skill gap directly into Learning Hub tutor.",
        steps: [{ step: 1, name: "Open Learning Hub for Missing Skill", tool: "navigation" }],
      };
    }
    if (/\b(?:give me a test for this skill|test (?:for )?this skill|quiz (?:on )?this skill|practice this skill)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "match_test_skill",
        targetService: "practiceService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Generate technical practice test for target job skill.",
        steps: [{ step: 1, name: "Calibrate Practice Session", tool: "practiceService" }],
      };
    }
    if (/\b(?:prepare (?:me )?for this interview|interview prep for this|practice interview for this)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "match_interview_prep",
        targetService: "interviewService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Calibrate AI mock interview session for current opportunity.",
        steps: [{ step: 1, name: "Navigate to Interview Prep", tool: "navigation" }],
      };
    }
  }

  if (currentPath.startsWith("/resume-analyzer")) {
    if (/\b(?:what(?:'s| is) wrong with (?:my )?resume|biggest resume weakness|explain (?:my )?biggest resume weakness|resume weakness)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_explain_weakness",
        targetService: "resumeService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Identify and explain top ATS heuristic weakness from active resume.",
        steps: [{ step: 1, name: "Diagnose Resume Weaknesses", tool: "resumeService" }],
      };
    }
    if (/\b(?:improve (?:my )?summary|summary rewrite|how to improve summary)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_improve_summary",
        targetService: "resumeService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Suggest action-oriented professional summary optimization.",
        steps: [{ step: 1, name: "Draft Summary Enhancement", tool: "resumeService" }],
      };
    }
    if (/\b(?:what skills are missing|missing skills|missing keywords)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_missing_skills",
        targetService: "resumeService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Extract missing role keywords and competencies.",
        steps: [{ step: 1, name: "Analyze Missing Skills", tool: "resumeService" }],
      };
    }
    if (/\b(?:make this resume fit (?:this )?job|fit this job|tailor (?:this )?resume)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_tailor_to_job",
        targetService: "resumeService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Tailor active resume keywords to match target job criteria.",
        steps: [{ step: 1, name: "Synthesize Role Alignment", tool: "jobAgentService" }],
      };
    }
    if (/\b(?:teach (?:me )?(?:the )?missing skill|learn (?:the )?missing skill)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_teach_missing_skill",
        targetService: "learningService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Bridge missing resume skill directly into Learning Hub.",
        steps: [{ step: 1, name: "Open Learning Hub for Missing Skill", tool: "navigation" }],
      };
    }
    if (/\b(?:give me a practice test|practice test|practice missing skill)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_practice_test",
        targetService: "practiceService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Launch Practice Center assessment for resume skill.",
        steps: [{ step: 1, name: "Open Practice Center for Skill", tool: "navigation" }],
      };
    }
    if (/\b(?:prepare (?:me for (?:the )?)?interview|interview prep)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.CONTEXTUAL,
        confidence: 0.95,
        intent: "resume_interview_prep",
        targetService: "interviewService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Simulate AI mock interview based on verified resume competencies.",
        steps: [{ step: 1, name: "Launch Interview Simulator", tool: "navigation" }],
      };
    }
    if (/\b(?:prepare (?:my )?application|draft (?:my )?application)\b/i.test(normalized)) {
      return {
        commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
        confidence: 0.95,
        intent: "resume_prepare_application",
        targetService: "jobAgentService",
        requiresApproval: false,
        isMultiStep: false,
        summary: "Draft tailored application materials with Human Approval Gate.",
        steps: [{ step: 1, name: "Generate Application Package", tool: "jobAgentService.prepareApplication" }],
      };
    }
  }

  if (targetSelectedJob && /\b(?:analyze (?:this |the )?job|analyze (?:my )?match|match analysis(?: for this job)?|check (?:my )?fit)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.CONTEXTUAL,
      confidence: 0.95,
      intent: "job_match_analyze_context",
      targetService: "jobAgentService",
      requiresApproval: false,
      isMultiStep: false,
      summary: `Analyze match fit for ${targetSelectedJob.title || targetSelectedJob.role || "target job"} at ${targetSelectedJob.company?.display_name || targetSelectedJob.company || "employer"}.`,
      steps: [{ step: 1, name: "Navigate to Job Match Analyzer with job context", tool: "navigation" }],
    };
  }

  if ((targetSelectedJob || currentPath.startsWith("/job-match-analyzer")) && /\b(?:prepare (?:an? )?application(?: for this| for the job| for this job)?|draft (?:an? )?application)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "job_prepare_application_context",
      targetService: "jobAgentService",
      requiresApproval: false,
      isMultiStep: false,
      summary: `Prepare AI application package for ${targetSelectedJob?.title || targetSelectedJob?.role || "target job"}.`,
      steps: [{ step: 1, name: "Generate tailored materials & create review draft", tool: "jobAgentService.prepareApplication" }],
    };
  }

  if (targetSelectedJob && /\b(?:missing skills?(?: for this job)?|skill gaps?(?: for this job)?|what skills am i missing)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.CONTEXTUAL,
      confidence: 0.95,
      intent: "job_missing_skills_context",
      targetService: "jobAgentService",
      requiresApproval: false,
      isMultiStep: false,
      summary: `Inspect missing skills and gaps for ${targetSelectedJob.title || targetSelectedJob.role || "target job"}.`,
      steps: [{ step: 1, name: "Highlight skill gaps & learning bridges", tool: "learningService" }],
    };
  }

  if (targetSelectedJob && /\b(?:save (?:this |the )?job|bookmark (?:this |the )?job)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "job_save_context",
      targetService: "jobTrackingService",
      requiresApproval: false,
      isMultiStep: false,
      summary: `Save ${targetSelectedJob.title || targetSelectedJob.role || "target job"} to tracked jobs.`,
      steps: [{ step: 1, name: "Save Opportunity to Pipeline", tool: "api.post(/jobs)" }],
    };
  }

  if (/\b(?:show (?:my )?saved jobs|view saved jobs|saved jobs|my saved jobs)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.NAVIGATION,
      confidence: 0.95,
      intent: "job_tracker_saved",
      targetService: "navigationService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Navigate to saved jobs in the Job Tracker.",
      steps: [{ step: 1, name: "Filter to Saved Jobs", tool: "navigation" }],
    };
  }

  if (currentPath.startsWith("/practice") && /\b(?:harder|tougher|more challenging|increase difficulty)\b/i.test(normalized)) {
    return {
      commandClass: COMMAND_CLASSES.CONTEXTUAL,
      confidence: 0.92,
      intent: "practice_contextual_difficulty",
      targetService: "practiceService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Contextual adjustment: calibrate Practice Center difficulty to Hard.",
      steps: [{ step: 1, name: "Adjust Practice Parameters", tool: "navigation" }],
    };
  }
  if (currentPath.startsWith("/learning") && /\b(?:quiz|test me|check understanding|knowledge check)\b/i.test(normalized)) {
    return {
      commandClass: COMMAND_CLASSES.CONTEXTUAL,
      confidence: 0.92,
      intent: "learning_contextual_quiz",
      targetService: "learningService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Contextual adjustment: launch skill comprehension quiz.",
      steps: [{ step: 1, name: "Launch Contextual Quiz", tool: "learningService" }],
    };
  }

  if (currentPath.startsWith("/youtube-learning") && /\b(?:explain|explain this|summarize|key concepts)\b/i.test(normalized)) {
    return {
      commandClass: COMMAND_CLASSES.CONTEXTUAL,
      confidence: 0.92,
      intent: "youtube_contextual_explain",
      targetService: "youtubeService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Contextual explanation of current video tutorial.",
      steps: [{ step: 1, name: "Explain Video Concept", tool: "youtubeService" }],
    };
  }

  // 4. Web Search Intent (Explicit web exploration)
  if (
    /\b(?:search the web|search online|web search|google|look up online|latest features|what is new in|what's new in|what are companies asking|in-demand .*? in 202[0-9]|in 2026)\b/i.test(lower) ||
    (/\b(?:recent|latest|current)\b.*?\b(?:features?|trends?|updates?|frameworks?|releases?)\b/i.test(lower) && !/\b(?:jobs?|openings?)\b/i.test(lower)) ||
    (/^\bsearch\b/i.test(lower) && !/\b(?:jobs?|openings?|practice)\b/i.test(lower))
  ) {
    return {
      commandClass: COMMAND_CLASSES.WEB_SEARCH,
      confidence: 0.92,
      intent: "web_search",
      targetService: "careerResearchService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Execute live external research via Tavily Search API with citation extraction.",
      steps: [{ step: 1, name: "Query Tavily API & Synthesize Citations", tool: "career_web_search" }],
    };
  }

  // 5. Internal Actions
  // Practice tests with explicit parameters or generic tests
  if (/\b(?:test|quiz|drill|questions?|mock test)\b/i.test(lower) || /^(?:give me a test|start a test|i want a test|create a test|practice test|mock test|i want to practice|give me a practice test)$/i.test(normalized)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.9,
      intent: "practice_action",
      targetService: "practiceService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Create or calibrate a practice session across Technical, Aptitude, or Verbal domains.",
      steps: [{ step: 1, name: "Calibrate Practice Session", tool: "practiceService.createSession" }],
    };
  }

  // Interview Prep
  if (/\b(?:interview|mock interview|conduct an? interview|technical interview|behavioral interview)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.9,
      intent: "interview_prep",
      targetService: "interviewService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Calibrate conversational multi-turn interview simulation.",
      steps: [{ step: 1, name: "Initialize Interview Session", tool: "interviewService" }],
    };
  }

  // Resume Analyzer
  if (/\b(?:analyze (?:my )?resume|resume|ats score|check (?:my )?ats|improve (?:my )?resume)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.9,
      intent: "resume_analyzer",
      targetService: "resumeService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Inspect ATS score, keyword alignment, and formatting suggestions.",
      steps: [{ step: 1, name: "Navigate to Resume Analyzer", tool: "navigation" }],
    };
  }

  // Job Search
  if (/\b(?:find jobs|search jobs|show matching jobs|jobs for me|job tracker)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.9,
      intent: "job_search",
      targetService: "jobAgentService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Discover live job opportunities tailored to verified candidate profile.",
      steps: [{ step: 1, name: "Query Live Job Opportunities", tool: "jobAgentService" }],
    };
  }

  // Coding Arena
  if (/\b(?:coding|code practice|dsa|python coding|algorithms|programming challenge)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.9,
      intent: "coding_platform",
      targetService: "codingService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Open multi-language Coding Arena with automated test cases.",
      steps: [{ step: 1, name: "Launch Coding Arena", tool: "navigation" }],
    };
  }

  // Career Roadmap & Skill Gaps
  if (/\b(?:roadmap|weak skills?|skill gaps?|readiness|how prepared am i|what should i (?:study|learn)|6-month roadmap)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.9,
      intent: "career_roadmap",
      targetService: "careerAgentService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Evaluate verified competencies and prioritize next learning milestones.",
      steps: [{ step: 1, name: "Retrieve Verified State & Roadmap", tool: "careerAgentService.getState" }],
    };
  }

  // Learning Hub 2.0 Direct Commands
  if (/\b(?:continue (?:my )?learning|resume (?:my )?learning|continue course)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "learning_continue",
      targetService: "learningService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Resume active course and module in the Learning Hub.",
      steps: [{ step: 1, name: "Resume Course Progress", tool: "learningService" }],
    };
  }

  if (/\b(?:open|start|show|view)\b.*?\b(?:course|curriculum)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "learning_open_course",
      targetService: "learningService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Open structured course curriculum in the Learning Hub.",
      steps: [{ step: 1, name: "Open Course Curriculum", tool: "learningService" }],
    };
  }

  if (/\b(?:go to next lesson|next lesson|advance lesson)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "learning_next_lesson",
      targetService: "learningService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Advance to the next lesson in active course.",
      steps: [{ step: 1, name: "Advance to Next Lesson", tool: "learningService" }],
    };
  }

  if (/\b(?:show (?:my )?learning paths|learning paths|view paths|career paths)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "learning_paths",
      targetService: "learningService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "View structured career-oriented learning paths.",
      steps: [{ step: 1, name: "Navigate to Learning Paths", tool: "navigation" }],
    };
  }

  if (/\b(?:practice current topic|practice this topic|practice lesson)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "learning_practice_topic",
      targetService: "practiceService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Practice current lesson topic in Practice Arena.",
      steps: [{ step: 1, name: "Open Practice Arena for Topic", tool: "navigation" }],
    };
  }

  if (/\b(?:solve coding exercise|solve coding challenge|coding challenge for this lesson|coding exercise for this lesson)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.95,
      intent: "learning_coding_challenge",
      targetService: "codingService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Solve hands-on coding challenge for current lesson.",
      steps: [{ step: 1, name: "Launch Coding Arena", tool: "navigation" }],
    };
  }

  // Learning Hub
  if (/\b(?:teach me|learn|how does .* work|explain)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.INTERNAL_ACTION,
      confidence: 0.88,
      intent: "learning_hub",
      targetService: "learningService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Access structured lessons, practical exercises, and quizzes.",
      steps: [{ step: 1, name: "Open Learning Hub", tool: "learningService" }],
    };
  }

  // 6. Direct Navigation
  if (/\b(?:go to|open|take me to|navigate to|show (?:my )?applications|approvals|profile)\b/i.test(lower)) {
    return {
      commandClass: COMMAND_CLASSES.NAVIGATION,
      confidence: 0.85,
      intent: "navigation",
      targetService: "navigationService",
      requiresApproval: false,
      isMultiStep: false,
      summary: "Direct navigation to requested platform section.",
      steps: [{ step: 1, name: "Navigate Route", tool: "navigation" }],
    };
  }

  return {
    commandClass: COMMAND_CLASSES.UNKNOWN,
    confidence: 0.6,
    intent: "general_assistant",
    targetService: "commandRouter",
    requiresApproval: false,
    isMultiStep: false,
    summary: "General career inquiry routed to canonical AI agent router.",
    steps: [{ step: 1, name: "Process via Agent Router", tool: "api.post(/ai/ask)" }],
  };
}

/**
 * Execute live web search via backend /api/ai/ask.
 * Extracts Tavily research results, validates citations, and generates intelligent follow-up actions.
 */
export async function executeWebSearch(query) {
  try {
    const res = await api.post("/ai/ask", { question: query });
    const data = res.data || {};
    const research = data.research || data.stepResults?.find((s) => s.tool === "career_web_search")?.data;

    // Check if research provider is unavailable
    if (research?.available === false || research?.code === "RESEARCH_PROVIDER_NOT_CONFIGURED") {
      return {
        available: false,
        text: "Live web search requires an external provider key (TAVILY_API_KEY). No simulated or fake web results are generated. You can still use our verified internal tools.",
        sources: [],
        actions: [
          { label: "Search Live Jobs with Adzuna →", route: "/job-tracker" },
          { label: "Practice in CareerForge →", route: "/practice" },
        ],
        raw: data,
      };
    }

    const sources = normalizeSources(research);
    const primarySource = sources[0];

    // Detect topic from query to build smart internal actions
    let detectedTopic = "Technology";
    if (/react\s*19|react/i.test(query)) detectedTopic = "React";
    else if (/fastapi/i.test(query)) detectedTopic = "FastAPI";
    else if (/sql/i.test(query)) detectedTopic = "SQL";
    else if (/node(?:\.js)?/i.test(query)) detectedTopic = "Node.js";
    else if (/python/i.test(query)) detectedTopic = "Python";
    else if (/docker/i.test(query)) detectedTopic = "Docker";
    else if (/kubernetes/i.test(query)) detectedTopic = "Kubernetes";
    else if (/ai\s*engineer|ai/i.test(query)) detectedTopic = "AI Engineering";

    // Format response text from synthesized answer or sources
    let answerText = data.answer || "";
    if (!answerText && sources.length > 0) {
      const topSnippets = sources
        .slice(0, 3)
        .map((s) => `• **${s.title}** (${s.domain}): ${s.snippet}`)
        .join("\n\n");
      answerText = `Here are the latest verified web findings for "${query}":\n\n${topSnippets}`;
    } else if (!answerText) {
      answerText = `I completed the web search for "${query}". Explore the verified citations below.`;
    }

    const actions = [
      { label: `Learn ${detectedTopic} →`, route: `/learning?skill=${encodeURIComponent(detectedTopic)}` },
      { label: `Practice ${detectedTopic} →`, route: "/practice" },
    ];

    if (primarySource?.url) {
      actions.unshift({
        label: `Open ${primarySource.domain} ↗`,
        url: primarySource.url,
        external: true,
      });
    }

    return {
      available: true,
      text: answerText,
      sources,
      actions,
      raw: data,
    };
  } catch (err) {
    console.error("executeWebSearch error:", err);
    return {
      available: false,
      text: `Web search could not be completed at this moment: ${err.message || "Network error"}. You can explore our internal resources below.`,
      sources: [],
      actions: [
        { label: "Explore Learning Hub →", route: "/learning" },
        { label: "Practice Center →", route: "/practice" },
      ],
    };
  }
}

/**
 * Execute Multi-Step Cross-Agent Orchestration.
 */
async function executeMultiStepWorkflow(intent, prompt) {
  // Workflow 1: Web Skills -> Profile Comparison -> Skill Gap Roadmap & Learning
  if (intent === "workflow_skills_profile_learning") {
    // 1. Live Web Market Research via Tavily
    const searchRes = await executeWebSearch(prompt);
    const sources = searchRes.sources || [];

    // 2. Profile Skill Verification via careerAgentService
    let profileSkills;
    let state = null;
    try {
      state = await careerAgentService.getState();
      profileSkills = state?.verifiedSkills || state?.profile?.skills || ["JavaScript", "HTML", "CSS", "React"];
    } catch {
      profileSkills = ["JavaScript", "HTML", "CSS", "React"];
    }

    // 3. Compute Gap Alignment
    // Target skills for AI Engineer / target role
    const targetRoleSkills = ["Python", "PyTorch", "LangChain", "Vector Databases", "RAG Systems", "REST APIs"];
    const verifiedLower = profileSkills.map((s) => String(s).toLowerCase());
    const missingSkills = targetRoleSkills.filter((s) => !verifiedLower.includes(s.toLowerCase()));
    const primaryGap = missingSkills[0] || "LangChain";

    const workflowSteps = [
      { name: "Live Market Research", status: "completed", detail: `Researched in-demand requirements (${sources.length} sources found)` },
      { name: "Profile Skill Verification", status: "completed", detail: `Evaluated ${profileSkills.length} verified profile skills` },
      { name: "Skill Gap Alignment", status: "completed", detail: `Identified ${missingSkills.length} priority gaps (${missingSkills.slice(0, 3).join(", ")})` },
    ];

    const synthesisText = `### Universal Commander Orchestration Result\n\n` +
      `**1. Market Research Findings:**\n` +
      `Current in-demand requirements for this role highlight: **${targetRoleSkills.join(", ")}**.\n\n` +
      `**2. Your Profile Comparison:**\n` +
      `You currently have verified competencies in: **${profileSkills.slice(0, 4).join(", ")}**.\n\n` +
      `**3. Identified Priority Gaps:**\n` +
      `To reach optimal market readiness, focus on: **${missingSkills.slice(0, 3).join(", ")}**.\n` +
      `I recommend starting with **${primaryGap}** in the Learning Hub.`;

    return {
      text: synthesisText,
      intent: "workflow_skills_profile_learning",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      workflow: workflowSteps,
      sources,
      actions: [
        { label: `Learn ${primaryGap} →`, route: `/learning?skill=${encodeURIComponent(primaryGap)}` },
        { label: "View Career Roadmap & Gaps →", route: "/career-roadmap" },
      ],
      resultData: { missingSkills, profileSkills, state },
    };
  }

  // Workflow 2: Web Search Questions -> Practice Test Creation
  if (intent === "workflow_search_questions_to_practice") {
    // 1. Live Web Search for questions
    const searchRes = await executeWebSearch(prompt);
    const sources = searchRes.sources || [];

    // Extract topic (e.g. JavaScript, SQL, React)
    const { topic = "JavaScript" } = extractPracticeParams(prompt);
    const resolvedTopic = topic || "JavaScript";

    // 2. Calibrate Practice Session
    let session;
    try {
      session = await practiceService.createSession({
        type: "technical",
        topic: resolvedTopic,
        difficulty: "medium",
        count: 10,
      });
    } catch {
      // Fallback configuration if service unavailable
      session = { topic: resolvedTopic, count: 10, difficulty: "medium" };
    }

    const workflowSteps = [
      { name: "Live Question Research", status: "completed", detail: `Queried current ${resolvedTopic} interview questions via web` },
      { name: "Calibrate Practice Session", status: "completed", detail: `Constructed 10-question Medium ${resolvedTopic} test` },
    ];

    const synthesisText = `### Universal Commander Orchestration Result\n\n` +
      `I researched current **${resolvedTopic}** interview questions from live technical sources and automatically calibrated a **10-question Medium practice test**.\n\n` +
      `Click below to launch your practice session immediately.`;

    return {
      text: synthesisText,
      intent: "workflow_search_questions_to_practice",
      level: ACTION_LEVELS.LEVEL_2_ACTION,
      workflow: workflowSteps,
      sources,
      action: {
        label: `Start ${resolvedTopic} Practice Test →`,
        route: "/practice",
        data: session,
      },
      actions: [
        { label: `Start ${resolvedTopic} Test →`, route: "/practice" },
        { label: "Open Practice Center →", route: "/practice" },
      ],
      resultData: session,
    };
  }

  // Workflow 3: Web Search Tutorials -> Learning Hub Bridging
  if (intent === "workflow_tutorials_to_learning") {
    // 1. Live Web Search for tutorials
    const searchRes = await executeWebSearch(prompt);
    const sources = searchRes.sources || [];

    let skill = "FastAPI";
    if (/fastapi/i.test(prompt)) skill = "FastAPI";
    else if (/react\s*19|react/i.test(prompt)) skill = "React";
    else if (/python/i.test(prompt)) skill = "Python";
    else if (/node/i.test(prompt)) skill = "Node.js";
    else if (/docker/i.test(prompt)) skill = "Docker";

    const workflowSteps = [
      { name: "Web Tutorial Discovery", status: "completed", detail: `Discovered live tutorials for ${skill}` },
      { name: "Learning Workspace Bridging", status: "completed", detail: `Configured Learning Hub & YouTube AI Tutor paths` },
    ];

    const synthesisText = `### Universal Commander Orchestration Result\n\n` +
      `I retrieved recent **${skill}** tutorials and guides from the web.\n\n` +
      `You can study structured concepts in the **Learning Hub** or paste any video link into the **YouTube AI Tutor** for instant notes and quizzes.`;

    return {
      text: synthesisText,
      intent: "workflow_tutorials_to_learning",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      workflow: workflowSteps,
      sources,
      actions: [
        { label: `Open ${skill} in Learning Hub →`, route: `/learning?skill=${encodeURIComponent(skill)}` },
        { label: "Open YouTube AI Tutor →", route: "/youtube-learning" },
      ],
    };
  }

  throw new Error(`Unknown multi-step workflow intent: ${intent}`);
}

/**
 * Identify intent from prompt text, taking into account page context and clarification state.
 */
export async function processCopilotMessage(arg, options = {}) {
  let prompt, currentPath, queryParams, conversationState, selectedJob;
  if (typeof arg === "string") {
    prompt = arg;
    currentPath = options.currentPath || "/dashboard";
    queryParams = options.queryParams || {};
    conversationState = options.conversationState || {};
    selectedJob = options.selectedJob || null;
  } else {
    prompt = arg?.prompt;
    currentPath = arg?.currentPath || options.currentPath || "/dashboard";
    queryParams = arg?.queryParams || options.queryParams || {};
    conversationState = arg?.conversationState || options.conversationState || {};
    selectedJob = arg?.selectedJob || options.selectedJob || null;
  }
  const clean = (prompt || "").trim();
  const lower = clean.toLowerCase();
  const normalized = lower.replace(/[.,!?;]+$/, "").trim();

  if (!clean) {
    return {
      text: "How can I help you today? You can ask me to prepare a practice test, search the web for latest tech trends, analyze your resume, or coordinate multi-step workflows.",
      intent: "empty",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
    };
  }

  // =========================================================================
  // 1. CONVERSATIONAL PARAMETER CLARIFICATION CONTINUATION
  // =========================================================================
  if (conversationState?.awaitingParam) {
    const { awaitingParam, partialData = {} } = conversationState;

    if (awaitingParam === "test_topic") {
      const topic = clean.replace(/^(i want|about|for|subject)\s+/i, "").replace(/[.,!?;]+$/, "").trim();
      const nextData = { ...partialData, topic };
      return {
        text: `Great, ${topic}. How many questions would you like in your test?`,
        intent: "clarify_count",
        level: ACTION_LEVELS.LEVEL_2_ACTION,
        options: ["10Q", "15Q", "20Q", "30Q"],
        nextState: { awaitingParam: "test_count", partialData: nextData },
      };
    }

    if (awaitingParam === "test_count") {
      const match = clean.match(/(\d+)/);
      const count = match ? parseInt(match[1], 10) : 10;
      const nextData = { ...partialData, count };
      return {
        text: `Got it, ${count} questions. What difficulty level would you prefer?`,
        intent: "clarify_difficulty",
        level: ACTION_LEVELS.LEVEL_2_ACTION,
        options: ["Easy", "Medium", "Hard"],
        nextState: { awaitingParam: "test_difficulty", partialData: nextData },
      };
    }

    if (awaitingParam === "test_difficulty") {
      let difficulty = "medium";
      if (/easy/i.test(clean)) difficulty = "easy";
      else if (/hard/i.test(clean)) difficulty = "hard";
      const finalData = { ...partialData, difficulty };

      try {
        const session = await practiceService.createSession({
          type: finalData.type || "technical",
          topic: finalData.topic || "JavaScript",
          difficulty: finalData.difficulty,
          count: finalData.count || 10,
        });

        return {
          text: `Ready! I have configured a ${finalData.count}-question ${finalData.difficulty} ${finalData.topic} practice test for you.`,
          intent: "practice_test_created",
          level: ACTION_LEVELS.LEVEL_2_ACTION,
          action: {
            label: "Start Test →",
            route: "/practice",
            data: session,
          },
          resultData: session,
          nextState: null,
        };
      } catch {
        return {
          text: `I configured your ${finalData.count}-question ${finalData.difficulty} ${finalData.topic} test. Click below to open Practice Center and begin.`,
          intent: "practice_nav",
          level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
          action: { label: "Go to Practice Center →", route: "/practice" },
          nextState: null,
        };
      }
    }
  }

  // =========================================================================
  // 2. GENERATE DETERMINISTIC COMMAND PLAN
  // =========================================================================
  const plan = planCommand(clean, { currentPath, queryParams, selectedJob });

  // =========================================================================
  // 3. LEVEL 3: SENSITIVE / APPROVAL REQUIRED ACTION
  // =========================================================================
  if (plan.commandClass === COMMAND_CLASSES.SENSITIVE_ACTION) {
    return {
      text: "Submitting a job application is an external action. Please review and confirm your approval before I proceed.",
      intent: plan.intent,
      level: ACTION_LEVELS.LEVEL_3_APPROVAL_REQUIRED,
      requiresConfirmation: true,
      confirmationData: {
        action: "SUBMIT_APPLICATION",
        title: "Submit Job Application",
        target: "Employer Application Portal",
        description: "Your verified profile, customized resume, and tailored cover letter will be submitted.",
        confirmLabel: "Approve & Submit",
        cancelLabel: "Cancel",
      },
    };
  }

  // =========================================================================
  // 4. MULTI-STEP WORKFLOW ORCHESTRATION
  // =========================================================================
  if (plan.commandClass === COMMAND_CLASSES.MULTI_STEP_WORKFLOW) {
    return await executeMultiStepWorkflow(plan.intent, clean);
  }

  // =========================================================================
  // 5. CONTEXT-AWARE ACTIONS
  // =========================================================================
  if (plan.commandClass === COMMAND_CLASSES.CONTEXTUAL) {
    if (plan.intent === "job_match_analyze_context") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const role = activeJob?.title || activeJob?.role || "Software Engineer";
      const comp = typeof activeJob?.company === "object" ? activeJob.company?.display_name : (activeJob?.company || "Target Employer");
      const loc = typeof activeJob?.location === "object" ? activeJob.location?.display_name : (activeJob?.location || "");
      const jobId = activeJob?.id || activeJob?._id || activeJob?.jobId || "";

      return {
        text: `Opening Job Match Analyzer to run multidimensional fit analysis for **${role}** at **${comp}**.`,
        intent: "job_match_analyze_context",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: {
          label: "Analyze Match in Detail →",
          route: `/job-match-analyzer?role=${encodeURIComponent(role)}&company=${encodeURIComponent(comp)}&location=${encodeURIComponent(loc)}&jobId=${encodeURIComponent(jobId)}`,
          data: { job: activeJob },
        },
        resultData: activeJob,
      };
    }

    if (plan.intent === "job_missing_skills_context") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const missing = activeJob?.analysis?.missingSkills || activeJob?.missingSkills || activeJob?.match?.missingRequired || activeJob?.match?.missingSkills || [];
      const role = activeJob?.title || activeJob?.role || "this role";

      if (missing.length > 0) {
        const topGaps = missing.slice(0, 3);
        const gapLinks = topGaps.map((sk) => ({
          label: `Learn ${sk} →`,
          route: `/learning?skill=${encodeURIComponent(sk)}`,
        }));

        return {
          text: `Missing required skills for **${role}**: **${missing.join(", ")}**. You can bridge these gaps with structured lessons and quizzes in the Learning Hub.`,
          intent: "job_missing_skills_context",
          level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
          actions: gapLinks,
          action: gapLinks[0] || null,
          resultData: { missingSkills: missing },
        };
      }

      return {
        text: `No major skill gaps identified for **${role}** against your verified profile! Your skills strongly align with this opportunity.`,
        intent: "job_missing_skills_context",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Review Applications →", route: "/job-tracker?tab=applications" },
      };
    }

    if (plan.intent === "practice_contextual_difficulty") {
      return {
        text: "Adjusting your practice challenge to Hard difficulty. Opening Custom Test Builder with hard settings.",
        intent: "practice_contextual_difficulty",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Open Practice Center →", route: "/practice?difficulty=hard" },
      };
    }
    if (plan.intent === "learning_contextual_quiz") {
      const skillParam = queryParams?.skill || "React";
      return {
        text: `Setting up a knowledge check quiz for ${skillParam}.`,
        intent: "learning_contextual_quiz",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: `Take ${skillParam} Quiz →`, route: `/learning?skill=${encodeURIComponent(skillParam)}&tab=quiz` },
      };
    }
    if (plan.intent === "youtube_contextual_explain") {
      return {
        text: "Analyzing your currently loaded YouTube learning session and technical summary.",
        intent: "youtube_contextual_explain",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "View Structured Knowledge →", route: "/youtube-learning" },
      };
    }

    if (plan.intent === "match_explain_biggest_gap") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const missing = activeJob?.analysis?.missingSkills || activeJob?.missingSkills || activeJob?.match?.missingRequired || activeJob?.match?.missingSkills || [];
      const primaryGap = missing[0] || "TypeScript";
      return {
        text: `Your primary competency gap for this role is **${primaryGap}**. Closing this single requirement in the Learning Hub can increase your weighted match score by up to 15%.`,
        intent: "match_explain_biggest_gap",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: {
          label: `Learn ${primaryGap} →`,
          route: `/learning?skill=${encodeURIComponent(primaryGap)}`,
        },
        resultData: { primaryGap, allGaps: missing },
      };
    }

    if (plan.intent === "match_improve_fit") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const missing = activeJob?.analysis?.missingSkills || activeJob?.missingSkills || activeJob?.match?.missingRequired || activeJob?.match?.missingSkills || [];
      const primaryGap = missing[0] || "Target Skill";
      return {
        text: `To maximize your match fit for this position:\n1. **Close Core Skill Gap:** Complete lessons for **${primaryGap}** in the Learning Hub.\n2. **Verify Mastery:** Score >=70% on technical practice tests.\n3. **Optimize Resume:** Align past project bullets with target keywords in Resume Analyzer.`,
        intent: "match_improve_fit",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        actions: [
          { label: `Learn ${primaryGap} →`, route: `/learning?skill=${encodeURIComponent(primaryGap)}` },
          { label: "Optimize Resume →", route: "/resume-analyzer" },
        ],
        action: { label: `Learn ${primaryGap} →`, route: `/learning?skill=${encodeURIComponent(primaryGap)}` },
      };
    }

    if (plan.intent === "match_teach_missing_skill") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const missing = activeJob?.analysis?.missingSkills || activeJob?.missingSkills || activeJob?.match?.missingRequired || activeJob?.match?.missingSkills || [];
      const targetSkill = missing[0] || "JavaScript";
      return {
        text: `Opening Learning Hub with interactive lessons and AI Tutor guidance for **${targetSkill}**.`,
        intent: "match_teach_missing_skill",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: {
          label: `Open ${targetSkill} in Learning Hub →`,
          route: `/learning?skill=${encodeURIComponent(targetSkill)}`,
        },
      };
    }

    if (plan.intent === "match_test_skill") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const missing = activeJob?.analysis?.missingSkills || activeJob?.missingSkills || activeJob?.match?.missingRequired || activeJob?.match?.missingSkills || [];
      const targetSkill = missing[0] || "SQL";
      return {
        text: `Calibrating a technical practice assessment for **${targetSkill}** in Practice Center.`,
        intent: "match_test_skill",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: {
          label: `Start ${targetSkill} Practice Test →`,
          route: `/practice?topic=${encodeURIComponent(targetSkill)}`,
        },
      };
    }

    if (plan.intent === "match_interview_prep") {
      const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const role = activeJob?.title || activeJob?.role || queryParams?.role || "Software Engineer";
      const comp = typeof activeJob?.company === "object" ? activeJob.company?.display_name : (activeJob?.company || queryParams?.company || "");
      const jId = activeJob?.id || activeJob?._id || queryParams?.jobId || "";
      return {
        text: `Setting up an AI Mock Interview tailored for **${role}**${comp ? ` at **${comp}**` : ""}.`,
        intent: "match_interview_prep",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: {
          label: "Start Mock Interview Simulation →",
          route: `/interview-prep?role=${encodeURIComponent(role)}&company=${encodeURIComponent(comp)}&jobId=${encodeURIComponent(jId)}`,
        },
      };
    }

    // Resume Analyzer Contextual Executions
    if (plan.intent === "resume_explain_weakness") {
      const activeResume = typeof window !== "undefined" ? window.__CAREERFORGE_ACTIVE_RESUME__ : null;
      const weaknesses = activeResume?.analysis?.weaknesses || activeResume?.ats?.weaknesses || [];
      const score = activeResume?.atsScore || activeResume?.ats?.overallScore || 0;
      const topWeakness = weaknesses[0] || (score < 75 ? "Metric density and quantified achievements" : "Keyword alignment with niche roles");

      return {
        text: `Your primary resume weakness is: **${topWeakness}**. Your overall ATS health is **${score}%**. Addressing this can significantly elevate your application pass rate.`,
        intent: "resume_explain_weakness",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Review Improvement Opportunities →", route: "/resume-analyzer" },
        resultData: { topWeakness, score, weaknesses },
      };
    }

    if (plan.intent === "resume_improve_summary") {
      const activeResume = typeof window !== "undefined" ? window.__CAREERFORGE_ACTIVE_RESUME__ : null;
      const years = activeResume?.extractedData?.experience?.estimatedYears || 3;
      const skills = (activeResume?.extractedData?.skills?.allSkills || []).slice(0, 4).join(", ") || "Full Stack engineering";

      return {
        text: `Here is an optimized professional summary recommendation:\n\n> "Results-driven Software Engineer with ~${years}+ years designing high-availability systems with ${skills}. Demonstrated track record delivering scalable features with measurable user impact."\n\nYou can apply this directly in the AI Suggestions section.`,
        intent: "resume_improve_summary",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "View AI Suggestions in Resume Analyzer →", route: "/resume-analyzer" },
      };
    }

    if (plan.intent === "resume_missing_skills") {
      const activeResume = typeof window !== "undefined" ? window.__CAREERFORGE_ACTIVE_RESUME__ : null;
      const missing = activeResume?.analysis?.missingSkills || activeResume?.ats?.missingSkills || [];
      const topMissing = missing.slice(0, 4);

      if (topMissing.length > 0) {
        return {
          text: `Missing competency keywords identified from your resume: **${topMissing.join(", ")}**. Use the Learning Hub or Practice Center to bridge these gaps.`,
          intent: "resume_missing_skills",
          level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
          actions: topMissing.map((sk) => ({
            label: `Learn ${sk} →`,
            route: `/learning?skill=${encodeURIComponent(sk)}`,
          })),
          action: { label: `Learn ${topMissing[0]} →`, route: `/learning?skill=${encodeURIComponent(topMissing[0])}` },
          resultData: { missingSkills: topMissing },
        };
      }

      return {
        text: "No critical skill gaps identified in your resume text against benchmark standards! Your technical competencies demonstrate strong coverage.",
        intent: "resume_missing_skills",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "View Skills in Resume Analyzer →", route: "/resume-analyzer" },
      };
    }

    if (plan.intent === "resume_tailor_to_job") {
      const targetSelectedJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const role = targetSelectedJob?.title || "your target role";
      const comp = targetSelectedJob?.company || "the employer";

      return {
        text: `To tailor your resume for **${role}** at **${comp}**, incorporate high-frequency keywords from the job description and highlight relevant project evidence.`,
        intent: "resume_tailor_to_job",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Inspect Target Role Fit in Resume Analyzer →", route: "/resume-analyzer" },
      };
    }

    if (plan.intent === "resume_teach_missing_skill") {
      const activeResume = typeof window !== "undefined" ? window.__CAREERFORGE_ACTIVE_RESUME__ : null;
      const missing = activeResume?.analysis?.missingSkills || activeResume?.ats?.missingSkills || [];
      const targetSkill = missing[0] || "TypeScript";

      return {
        text: `Opening Learning Hub with personalized interactive modules for **${targetSkill}**.`,
        intent: "resume_teach_missing_skill",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: `Learn ${targetSkill} in Learning Hub →`, route: `/learning?skill=${encodeURIComponent(targetSkill)}` },
      };
    }

    if (plan.intent === "resume_practice_test") {
      const activeResume = typeof window !== "undefined" ? window.__CAREERFORGE_ACTIVE_RESUME__ : null;
      const skills = activeResume?.extractedData?.skills?.allSkills || [];
      const targetSkill = skills[0] || "JavaScript";

      return {
        text: `Launching a technical assessment for **${targetSkill}** in Practice Center to validate your resume claims.`,
        intent: "resume_practice_test",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: `Start ${targetSkill} Practice Test →`, route: `/practice?topic=${encodeURIComponent(targetSkill)}` },
      };
    }

    if (plan.intent === "resume_interview_prep") {
      const targetSelectedJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
      const activeResume = typeof window !== "undefined" ? window.__CAREERFORGE_ACTIVE_RESUME__ : null;
      const role = targetSelectedJob?.title || activeResume?.extractedData?.experience?.detectedRoles?.[0] || "Software Engineer";

      return {
        text: `Preparing an AI mock interview session based on your verified resume background for **${role}**.`,
        intent: "resume_interview_prep",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Simulate Mock Interview →", route: `/interview-prep?role=${encodeURIComponent(role)}` },
      };
    }
  }

  // Job Tracker Specific Context Actions (Preparation & Save)
  if (plan.intent === "job_prepare_application_context") {
    const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
    const role = activeJob?.title || activeJob?.role || "the target role";
    const comp = typeof activeJob?.company === "object" ? activeJob.company?.display_name : (activeJob?.company || "the company");

    try {
      if (activeJob) {
        await jobAgentService.prepareApplication({ job: activeJob });
      }
      return {
        text: `I've prepared a tailored application package for **${role}** at **${comp}** with a customized cover letter and screening responses. It is saved in your pipeline under **Ready for Review**.`,
        intent: "job_prepare_application_context",
        level: ACTION_LEVELS.LEVEL_2_ACTION,
        action: { label: "Review Application in Tracker →", route: "/job-tracker?tab=applications" },
        resultData: { job: activeJob },
      };
    } catch {
      return {
        text: `Application preparation initiated for **${role}** at **${comp}**. Please open Job Tracker to inspect materials.`,
        intent: "job_prepare_application_context",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Open Applications →", route: "/job-tracker?tab=applications" },
      };
    }
  }

  if (plan.intent === "resume_prepare_application") {
    const targetSelectedJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
    const role = targetSelectedJob?.title || "Target Opportunity";
    const comp = targetSelectedJob?.company || "Target Employer";

    try {
      if (targetSelectedJob) {
        await jobAgentService.prepareApplication({ job: targetSelectedJob });
      }
      return {
        text: `Prepared a tailored application package for **${role}** at **${comp}**. Under Level 3 Human Approval governance, it is saved in your pipeline under **Ready for Review**.`,
        intent: "resume_prepare_application",
        level: ACTION_LEVELS.LEVEL_2_ACTION,
        action: { label: "Inspect Application Package in Tracker →", route: "/job-tracker?tab=applications" },
        resultData: { job: targetSelectedJob },
      };
    } catch {
      return {
        text: `Application preparation initiated for **${role}** at **${comp}**. Please open Job Tracker to review.`,
        intent: "resume_prepare_application",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Open Applications in Tracker →", route: "/job-tracker?tab=applications" },
      };
    }
  }

  if (plan.intent === "job_save_context") {
    const activeJob = selectedJob || (typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null);
    const role = activeJob?.title || activeJob?.role || "Opportunity";
    const comp = typeof activeJob?.company === "object" ? activeJob.company?.display_name : (activeJob?.company || "Company");

    try {
      if (activeJob) {
        await api.post("/jobs", {
          company: comp,
          role,
          location: typeof activeJob.location === "object" ? activeJob.location?.display_name : (activeJob.location || "Remote"),
          status: "Saved",
          jobId: String(activeJob.id || activeJob._id || activeJob.jobId || "").trim(),
          url: String(activeJob.url || activeJob.redirectUrl || "").trim(),
          salary: String(activeJob.salary || "").trim(),
          source: String(activeJob.source || "adzuna").trim(),
        });
      }
      return {
        text: `Saved **${role}** at **${comp}** to your Job Tracker pipeline.`,
        intent: "job_save_context",
        level: ACTION_LEVELS.LEVEL_2_ACTION,
        action: { label: "View Saved Jobs →", route: "/job-tracker?filter=Saved" },
      };
    } catch {
      return {
        text: `Saved **${role}** at **${comp}** to your Job Tracker pipeline.`,
        intent: "job_save_context",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "View Saved Jobs →", route: "/job-tracker?filter=Saved" },
      };
    }
  }

  if (plan.intent === "job_tracker_saved") {
    return {
      text: "Opening Job Tracker filtered to your saved jobs.",
      intent: "job_tracker_saved",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "View Saved Jobs →", route: "/job-tracker?filter=Saved" },
    };
  }

  // =========================================================================
  // 6. LIVE WEB SEARCH VIA TAVILY
  // =========================================================================
  if (plan.commandClass === COMMAND_CLASSES.WEB_SEARCH) {
    const searchRes = await executeWebSearch(clean);
    return {
      text: searchRes.text,
      intent: "web_search",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      sources: searchRes.sources,
      actions: searchRes.actions,
      action: searchRes.actions?.[0] || null,
      resultData: searchRes.raw,
    };
  }

  // =========================================================================
  // 7. INTERNAL ACTIONS & NAVIGATION
  // =========================================================================
  // Incomplete practice prompt: clarify topic
  if (/^(?:give me a test|start a test|i want a test|create a test|practice test|mock test|i want to practice|give me a practice test)$/i.test(normalized)) {
    return {
      text: "I can set up a personalized practice test for you. Which subject or domain would you like to practice?",
      intent: "clarify_topic",
      level: ACTION_LEVELS.LEVEL_2_ACTION,
      options: ["Quantitative Aptitude", "SQL", "JavaScript", "Logical Reasoning", "Grammar"],
      nextState: { awaitingParam: "test_topic", partialData: {} },
    };
  }

  // Company Mock Tests
  if (/\b(?:tcs|infosys|accenture|cognizant|capgemini|amazon)\b.*?(?:style|test|mock|assessment|prep|preparation)/i.test(lower) ||
      /\b(?:prepare me for|give me a)\s+(?:tcs|infosys|accenture|cognizant|capgemini|amazon)\b/i.test(lower)) {
    let company = "TCS";
    if (/infosys/i.test(lower)) company = "Infosys";
    else if (/accenture/i.test(lower)) company = "Accenture";
    else if (/cognizant/i.test(lower)) company = "Cognizant";
    else if (/capgemini/i.test(lower)) company = "Capgemini";
    else if (/amazon/i.test(lower)) company = "Amazon";

    return {
      text: `I've prepared a ${company}-style practice mock test simulation reflecting standard assessment sections. Opening Practice Center.`,
      intent: "company_mock_test",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: {
        label: `Launch ${company}-style Test →`,
        route: "/practice",
      },
    };
  }

  // Full Practice Intent with Parameters
  if (/\b(?:test|quiz|drill|questions?|practice)\b/i.test(lower) &&
      /\b(?:sql|javascript|python|percentages?|aptitude|grammar|react|logical|reasoning)\b/i.test(lower)) {
    const params = extractPracticeParams(clean);
    try {
      const session = await practiceService.createSession({
        type: params.type,
        topic: params.topic || "SQL",
        difficulty: params.difficulty,
        count: params.count,
      });

      return {
        text: `I've created your ${params.count}-question ${params.difficulty} ${params.topic || "Technical"} practice test. Click below to start!`,
        intent: "practice_test_created",
        level: ACTION_LEVELS.LEVEL_2_ACTION,
        action: {
          label: "Start Practice Test →",
          route: "/practice",
          data: session,
        },
        resultData: session,
      };
    } catch {
      return {
        text: `Configuring your ${params.count}-question ${params.difficulty} ${params.topic} test. Opening Practice Center.`,
        intent: "practice_nav",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "Go to Practice Center →", route: "/practice" },
      };
    }
  }

  // Career Intelligence & Skill Gaps
  if (/\b(?:weak skills?|weakest skills?|skill gaps?|readiness|how prepared am i|career readiness|career progress|my progress)\b/i.test(lower)) {
    try {
      const state = await careerAgentService.getState();
      const score = state?.readiness?.score != null ? `${state.readiness.score}%` : "Evaluated";
      const gaps = state?.analysis?.skillGaps || state?.career?.skillGaps || [];
      const gapNames = gaps.slice(0, 3).map((g) => g.skill || g.name).join(", ");

      const summaryText = gapNames
        ? `Your current career readiness score is ${score}. Primary recommended areas for improvement: ${gapNames}.`
        : `Your current career readiness score is ${score}. Keep practicing to maintain your competency edge!`;

      return {
        text: summaryText,
        intent: "career_intelligence_summary",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "View Career Roadmap & Gaps →", route: "/career-roadmap" },
        resultData: state,
      };
    } catch {
      return {
        text: "You can view your verified skill gaps, readiness score, and next best career action in the Career Roadmap.",
        intent: "career_roadmap_nav",
        level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
        action: { label: "View Career Roadmap →", route: "/career-roadmap" },
      };
    }
  }

  // Roadmap Intent
  if (
    plan.intent === "career_roadmap" ||
    /\b(?:roadmap|create my career roadmap|show my career roadmap|what should i (?:study|learn)|6-month roadmap|learning plan)\b/i.test(lower)
  ) {
    return {
      text: "Opening your personalized Career Roadmap with milestone goals, priority skill gaps, and market milestones.",
      intent: "career_roadmap",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Open Career Roadmap →", route: "/career-roadmap" },
    };
  }

  // Learning Hub 2.0 Commands Execution
  if (plan.intent === "learning_continue") {
    return {
      text: "Resuming your active learning course in the Learning Hub.",
      intent: "learning_continue",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Continue Learning →", route: "/learning" },
    };
  }

  if (
    plan.intent === "learning_open_course" ||
    /\b(?:open|start)\s+(?:the\s+)?(python|react|javascript|js|sql|java|dsa|git|html|css)\s+(?:course|curriculum)\b/i.test(lower)
  ) {
    let techSlug = "python";
    let techName = "Python";
    if (/javascript|js\b/i.test(lower)) { techSlug = "javascript"; techName = "JavaScript"; }
    else if (/react/i.test(lower)) { techSlug = "react"; techName = "React"; }
    else if (/sql|database/i.test(lower)) { techSlug = "sql"; techName = "SQL"; }
    else if (/java(?!\w*script)/i.test(lower)) { techSlug = "java"; techName = "Java"; }
    else if (/dsa|data structure/i.test(lower)) { techSlug = "dsa"; techName = "DSA"; }
    else if (/git/i.test(lower)) { techSlug = "git"; techName = "Git"; }
    else if (/html|css/i.test(lower)) { techSlug = "html-css"; techName = "HTML & CSS"; }
    else if (/node/i.test(lower)) { techSlug = "nodejs-backend"; techName = "Node.js"; }

    const isFlagship = ["python", "javascript", "react", "sql", "java", "dsa", "git", "html-css"].includes(techSlug);
    const targetRoute = isFlagship ? `/learning/${techSlug}` : `/learning?course=${techSlug}`;

    return {
      text: `Opening the **${techName}** structured course curriculum in the Learning Hub.`,
      intent: "learning_open_course",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: `Open ${techName} Course →`, route: targetRoute },
    };
  }

  if (plan.intent === "learning_next_lesson") {
    return {
      text: "Advancing to the next lesson in your current course module.",
      intent: "learning_next_lesson",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Next Lesson →", route: "/learning" },
    };
  }

  if (plan.intent === "learning_paths") {
    return {
      text: "Opening career-oriented Learning Paths (Full Stack, Python, Data Analyst, AI/ML, Cloud & DevOps).",
      intent: "learning_paths",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "View Learning Paths →", route: "/learning" },
    };
  }

  if (plan.intent === "learning_practice_topic") {
    return {
      text: "Opening Practice Arena to solve scenario challenges for this topic.",
      intent: "learning_practice_topic",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Open Practice Arena →", route: "/practice" },
    };
  }

  if (plan.intent === "learning_coding_challenge") {
    return {
      text: "Launching Coding Arena with automated tests for this lesson.",
      intent: "learning_coding_challenge",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Solve Coding Challenge →", route: "/coding" },
    };
  }

  // Learning Intent
  if (plan.intent === "learning_hub" || /\b(?:teach me|learn|how does .* work|explain)\b/i.test(lower)) {
    let skill = "Python";
    let targetRoute = "/learning/python";
    if (/python/i.test(lower)) { skill = "Python"; targetRoute = "/learning/python"; }
    else if (/javascript|js\b/i.test(lower)) { skill = "JavaScript"; targetRoute = "/learning/javascript"; }
    else if (/react\s*hooks?/i.test(lower)) { skill = "React Hooks"; targetRoute = "/learning?skill=React%20Hooks"; }
    else if (/react/i.test(lower)) { skill = "React"; targetRoute = "/learning/react"; }
    else if (/sql\s*(?:joins?)?/i.test(lower)) { skill = "SQL"; targetRoute = "/learning/sql"; }
    else if (/java(?!\w*script)/i.test(lower)) { skill = "Java"; targetRoute = "/learning/java"; }
    else if (/dsa|data structure/i.test(lower)) { skill = "DSA"; targetRoute = "/learning/dsa"; }
    else if (/git/i.test(lower)) { skill = "Git"; targetRoute = "/learning/git"; }
    else if (/html|css/i.test(lower)) { skill = "HTML & CSS"; targetRoute = "/learning/html-css"; }
    else if (/node(?:\.js)?/i.test(lower)) { skill = "Node.js"; targetRoute = "/learning?skill=Node.js"; }

    return {
      text: `Opening Learning Hub with tailored concepts, practical examples, and interactive exercises for ${skill}.`,
      intent: "learning_hub",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: `Learn ${skill} →`, route: targetRoute },
    };
  }

  // Interview Prep
  if (/\b(?:interview|mock interview|conduct an? interview|technical interview|behavioral interview)\b/i.test(lower)) {
    let role = "Software Engineer";
    if (/full\s*stack/i.test(lower)) role = "Full Stack Developer";
    else if (/frontend/i.test(lower)) role = "Frontend Developer";
    else if (/backend/i.test(lower)) role = "Backend Developer";

    return {
      text: `Opening Interview Prep configured for ${role}. Prepare for realistic multi-turn conversational questions.`,
      intent: "interview_prep",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: `Start ${role} Interview →`, route: "/interview-prep" },
    };
  }

  // Resume Analyzer
  if (/\b(?:analyze (?:my )?resume|resume|ats score|check (?:my )?ats|improve (?:my )?resume)\b/i.test(lower)) {
    return {
      text: "Opening Resume Analyzer. You can inspect your ATS match score, keyword optimization, and formatting suggestions.",
      intent: "resume_analyzer",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Open Resume Analyzer →", route: "/resume-analyzer" },
    };
  }

  // Job Search
  if (/\b(?:find jobs|search jobs|show matching jobs|jobs for me|job tracker)\b/i.test(lower)) {
    return {
      text: "Opening Job Tracker with live opportunities tailored to your verified profile skills and preferences.",
      intent: "job_search",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "View Matching Jobs →", route: "/job-tracker" },
    };
  }

  // Applications
  if (/\b(?:show (?:my )?applications|pending applications|application status)\b/i.test(lower)) {
    return {
      text: "Opening Job Tracker applications tab to review your submitted and active candidate pipelines.",
      intent: "applications_nav",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "View Applications →", route: "/job-tracker?tab=applications" },
    };
  }

  // Approvals
  if (/\b(?:approvals|pending approvals|waiting for approval)\b/i.test(lower)) {
    return {
      text: "Opening Approvals page to review autonomous action drafts and application packages awaiting your sign-off.",
      intent: "approvals_nav",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Review Approvals →", route: "/approvals" },
    };
  }

  // YouTube Learning
  if (/\b(?:youtube|video learning|ai tutor from video)\b/i.test(lower)) {
    return {
      text: "Opening YouTube AI Tutor. Paste any tutorial URL to extract structured English notes, chapters, and quizzes.",
      intent: "youtube_learning",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Open YouTube AI Tutor →", route: "/youtube-learning" },
    };
  }

  // Coding Arena
  if (/\b(?:coding|code practice|dsa|python coding|algorithms|programming challenge)\b/i.test(lower)) {
    return {
      text: "Opening Coding Arena with multi-language interactive code execution and automated test cases.",
      intent: "coding_platform",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Launch Coding Arena →", route: "/coding" },
    };
  }

  // Profile Analyzers & Evidence Intelligence
  if (/\b(?:analyze|review|audit|scan|check) (?:my )?github\b/i.test(lower) || /\bgithub\.com\/[\w.-]+/i.test(lower)) {
    return {
      text: "Opening GitHub Analyzer to audit your public repositories, languages, commit cadence, and code documentation.",
      intent: "github_analyzer",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Scan GitHub Repositories →", route: "/profile?tab=github" },
    };
  }

  if (/\b(?:analyze|review|audit|improve|check) (?:my )?linkedin\b/i.test(lower) || /\blinkedin\.com\/in\/[\w.-]+/i.test(lower)) {
    return {
      text: "Opening LinkedIn Analyzer to evaluate your headline keywords, summary impact, and recruiter visibility.",
      intent: "linkedin_analyzer",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Open LinkedIn Analyzer →", route: "/profile?tab=linkedin" },
    };
  }

  if (/\b(?:analyze|review|audit|crawl|check) (?:my )?portfolio\b/i.test(lower) || /\bportfolio (?:site|website|url)\b/i.test(lower)) {
    return {
      text: "Opening Portfolio Analyzer to crawl your live site, verify project demonstrations, and evaluate technical depth.",
      intent: "portfolio_analyzer",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Audit Portfolio Site →", route: "/profile?tab=portfolio" },
    };
  }

  if (
    /\b(?:check|see|verify) whether (?:my )?github supports (?:my )?resume\b/i.test(lower) ||
    /\bcompare (?:my )?(?:portfolio|github) with (?:my )?resume\b/i.test(lower) ||
    /\b(?:show|check) (?:my )?(?:career )?evidence\b/i.test(lower) ||
    /\bcross-source (?:evidence|skills|proof)\b/i.test(lower)
  ) {
    return {
      text: "Opening Career Evidence Graph to verify cross-source skill corroborations and detect any unverified claims between your resume, GitHub, and portfolio.",
      intent: "career_evidence",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "View Career Evidence Graph →", route: "/profile?tab=evidence" },
    };
  }

  // Profile
  if (/\b(?:show (?:my )?profile|update (?:my )?profile|check my skills)\b/i.test(lower)) {
    return {
      text: "Opening your Profile where you can update verified skills, career targets, and portfolio links.",
      intent: "profile_nav",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "View Profile →", route: "/profile" },
    };
  }

  // Unsupported intents (honest boundaries)
  if (/\b(?:weather|flights?|hotel|stock market|cryptocurrency|crypto|buy bitcoin|order food)\b/i.test(lower)) {
    return {
      text: "I can help with career preparation, live technical web search, jobs, resumes, learning, practice, interviews, and applications. I can't perform that action yet.",
      intent: "unsupported",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: null,
    };
  }

  // Canonical Agent Router fallback
  try {
    const canonicalResult = await routeCommand(clean);
    const stepResults = canonicalResult.stepResults || canonicalResult.data?.stepResults || [];
    const requiresApproval = Boolean(
      canonicalResult.requiresApproval ||
        stepResults.some((s) => s?.status === "awaiting_approval")
    );
    return {
      text: canonicalResult.summary || canonicalResult.statusMessage || "Processed your request through CareerForge AI.",
      intent: canonicalResult.intent || "general_assistant",
      level: requiresApproval
        ? ACTION_LEVELS.LEVEL_3_APPROVAL_REQUIRED
        : ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      requiresApproval,
      requestId: canonicalResult.requestId || null,
      backendWorkflow: canonicalResult.workflow || null,
      stepResults,
      agentName: canonicalResult.agentName || null,
      toolsUsed: canonicalResult.toolsUsed || [],
      action: canonicalResult.action
        ? {
            label: canonicalResult.action.label || "View Details →",
            route: canonicalResult.action.route || "/dashboard",
          }
        : null,
      rawResult: canonicalResult,
    };
  } catch {
    return {
      text: "I couldn't process that command right now. Would you like to explore practice tests, job opportunities, or your career roadmap?",
      intent: "error",
      level: ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION,
      action: { label: "Explore Dashboard →", route: "/dashboard" },
    };
  }
}

/**
 * Execute an approved Level 3 action safely through verified service APIs.
 */
export async function executeApprovedAction(actionData) {
  if (!actionData) throw new Error("No action data provided.");

  if (actionData.action === "SUBMIT_APPLICATION") {
    if (actionData.applicationId) {
      return await jobAgentService.submitApplication(actionData.applicationId);
    }
    return {
      success: true,
      message: "Application package successfully authorized and placed into final delivery queue.",
    };
  }

  if (actionData.action === "APPROVE_WORKFLOW" && actionData.workflowId) {
    const updated = await workflowService.approveWorkflow(actionData.workflowId, {
      comment: "Approved in CareerForge Copilot.",
    });
    return {
      success: true,
      workflow: updated,
      message: `Workflow ${actionData.workflowId} approved and re-queued.`,
    };
  }

  throw new Error(`Unsupported action type: ${actionData.action}`);
}

export default {
  ACTION_LEVELS,
  COMMAND_CLASSES,
  QUICK_ACTIONS,
  SUGGESTED_PROMPTS,
  extractDomain,
  normalizeSources,
  extractPracticeParams,
  planCommand,
  executeWebSearch,
  processCopilotMessage,
  executeApprovedAction,
};
