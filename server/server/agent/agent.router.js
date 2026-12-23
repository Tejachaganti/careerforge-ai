"use strict";

/**
 * CareerForge AI — Canonical Agent Router
 * 
 * Classifies user intent with confidence scoring, formulates structured
 * multi-step execution plans, and enforces safe fallback thresholds.
 */

const { AGENTS, agentRegistry } = require("./agent.registry");

const INTENT_RULES = [
  // Autonomous Workflow Intent (Phase 17)
  {
    intent: "autonomous_workflow",
    agent: AGENTS.GENERAL_ASSISTANT,
    patterns: [
      /\b(?:start|create|run|launch|initiate|trigger) (?:an? )?(?:autonomous )?workflow\b/i,
      /\bautonomous workflow for\b/i,
      /\b(?:start|create|run) (?:a |the )?(?:job search|learning plan|profile audit|resume match|youtube learning|application) workflow\b/i,
    ],
    confidence: 0.98,
    reasoning: "Candidate explicitly requested creating or running an autonomous workflow.",
    tools: ["career_context"],
    plan: [
      { step: 1, tool: "career_context", description: "Initialize and dispatch durable autonomous background workflow" },
    ],
  },

  // Compound Workflow: Job Search + Match Profile + Recurring Reminder (Phase 19 Unified Command)
  {
    intent: "search_match_and_remind",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /\b(?:find|search)\s+.*?\s+and\s+compare\s+.*?\s+and\s+(?:remind|notify)\b/i,
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?)\s+.*?\s+and\s+remind me\b/i,
    ],
    confidence: 0.98,
    reasoning: "Candidate requested compound job search, profile matching, and scheduled recurring reminder.",
    tools: ["job_search", "career_context", "notification_create"],
    plan: [
      { step: 1, tool: "job_search", description: "Search current live listings matching target criteria" },
      { step: 2, tool: "career_context", description: "Retrieve verified candidate profile and skills" },
      { step: 3, tool: "notification_create", description: "Schedule recurring reminder for matching opportunities" },
    ],
  },

  // Compound Workflow: Job Search + Live Market Research + Profile Skill Gap (Phase 19.4)
  {
    intent: "compound_search_research_and_skill_gap",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?).*?(?:,\s*|\s+and\s+)research.*?(?:,\s*|\s+and\s+)compare\s+.*?\s+with\s+my\s+(?:skills|profile)\b/i,
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?).*?research.*?compare.*?profile\b/i,
    ],
    confidence: 0.99,
    reasoning: "Candidate requested end-to-end job discovery, external market web research, and profile-calibrated skill gap matching.",
    tools: ["job_search", "career_web_search", "career_context", "job_matching"],
    plan: [
      { step: 1, tool: "job_search", description: "Search current live listings matching target criteria via Adzuna" },
      { step: 2, tool: "career_web_search", description: "Research live market skill requirements and expectations via Tavily" },
      { step: 3, tool: "career_context", description: "Retrieve candidate verified profile and skills" },
      { step: 4, tool: "job_matching", description: "Score fit and identify missing market skills" },
    ],
  },

  // Compound Workflow: Job Search + Missing Skills Extraction (Phase 19.4)
  {
    intent: "compound_search_and_skill_gap",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?)\s+(?:.*?\s+)?and\s+(?:tell me|find|check|show)\s+(?:which|what)\s+skills\s+(?:i'm|i\s+am|are)\s+missing\b/i,
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?)\s+(?:.*?\s+)?and\s+(?:compare|match)\s+(?:with|against)\s+my\s+(?:skills|profile)\b/i,
    ],
    confidence: 0.98,
    reasoning: "Candidate requested live job search combined with profile matching and missing skill extraction.",
    tools: ["job_search", "career_context", "job_matching"],
    plan: [
      { step: 1, tool: "job_search", description: "Search current live listings matching target criteria" },
      { step: 2, tool: "career_context", description: "Retrieve verified candidate profile and skills" },
      { step: 3, tool: "job_matching", description: "Score fit and identify missing market skills" },
    ],
  },

  // Compound Workflow: Job Search + Live Market Web Research (Phase 19.4)
  {
    intent: "compound_search_and_research",
    agent: AGENTS.RESEARCH,
    patterns: [
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?)\s+(?:.*?\s+)?and\s+research\b/i,
      /\b(?:find|search)\s+.*?\s+(?:jobs?|internships?)\s+(?:.*?\s+)?and\s+(?:what|which)\s+(?:companies|skills|market)\s+(?:are|asking)\b/i,
    ],
    confidence: 0.97,
    reasoning: "Candidate requested live job search chained with external market web research.",
    tools: ["job_search", "career_web_search"],
    plan: [
      { step: 1, tool: "job_search", description: "Retrieve live structured job listings from Adzuna" },
      { step: 2, tool: "career_web_search", description: "Research live web market requirements and company hiring trends" },
    ],
  },

  // Profile-Aware Web Research: Compare Market Requirements with Candidate Profile (Phase 19.4)
  {
    intent: "profile_aware_research",
    agent: AGENTS.CAREER,
    patterns: [
      /\bresearch\s+.*?\s+requirements\s+and\s+compare\s+(?:them\s+)?with\s+my\s+profile\b/i,
      /\bcompare\s+current\s+.*?\s+requirements\s+with\s+my\s+profile\b/i,
      /\bresearch\s+what\s+skills\s+i\s+should\s+learn\s+for\s+.*?\s+roles?\b/i,
    ],
    confidence: 0.96,
    reasoning: "Candidate requested researching external market role requirements and comparing them against profile evidence.",
    tools: ["career_web_search", "career_context"],
    plan: [
      { step: 1, tool: "career_web_search", description: "Research current live market requirements and industry expectations" },
      { step: 2, tool: "career_context", description: "Compare market skills against candidate verified profile and identify learning priorities" },
    ],
  },

  // Market Skill Comparison: External Requirements + Candidate Profile (Phase 19)
  {
    intent: "market_skill_comparison",
    agent: AGENTS.CAREER,
    patterns: [
      /\bcompare (?:current )?(?:[a-z0-9#+.\s-]+?) requirements with my skills\b/i,
      /\bcompare (?:my )?skills (?:with|against|to) (?:current )?[a-z0-9#+.\s-]+ (?:jobs?|roles?|requirements|internships?)\b/i,
      /\bhow do my skills compare with (?:current )?[a-z0-9#+.\s-]+ requirements\b/i,
      /\bwhat skills am i missing for [a-z0-9#+.\s-]+ (?:jobs?|roles?)\b/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested comparing real external market requirements against their verified profile skills.",
    tools: ["career_context", "job_search"],
    plan: [
      { step: 1, tool: "career_context", description: "Retrieve verified candidate profile and skills" },
      { step: 2, tool: "job_search", description: "Retrieve current market job requirements for target role" },
    ],
  },

  // Compound Workflow: Profile Evidence + Target Job Gaps + Learning Path (Parts 22 & 23)
  {
    intent: "profile_compound_workflow",
    agent: AGENTS.CAREER,
    patterns: [
      /(?:analyze|check|review) (?:my )?profile and tell me what skills i need to improve for [a-z0-9\s.-]+ jobs?/i,
      /(?:what skills do i need to improve for|how can i improve my profile for) [a-z0-9\s.-]+ jobs?/i,
      /profile (?:audit|review) and skill gaps for [a-z0-9\s.-]+/i,
    ],
    confidence: 0.96,
    reasoning: "Candidate requested end-to-end profile evidence audit chained into target job skill gaps and learning plan.",
    tools: ["career_context", "career_intelligence", "learning_resources"],
    plan: [
      { step: 1, tool: "career_context", description: "Extract unified profile evidence and verified skills across sources" },
      { step: 2, tool: "career_intelligence", description: "Evaluate target role requirements and compute evidence-backed gaps" },
      { step: 3, tool: "learning_resources", description: "Curate tailored learning path and practice recommendations" },
    ],
  },

  // Career Evidence & Skill Verification Queries (Part 22)
  {
    intent: "career_evidence",
    agent: AGENTS.PROFILE_INTELLIGENCE,
    patterns: [
      /\bwhat skills (?:do i have evidence for|are evidence backed|are supported by evidence)\b/i,
      /\bwhich of my projects are demonstrated\b/i,
      /\bwhat skills are missing evidence\b/i,
      /\bhow strong is my (?:professional )?profile\b/i,
      /\b(?:show|view|check) (?:my )?(?:career |profile )?evidence(?: graph)?\b/i,
      /\bprofile health(?: check)?\b/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested inspection of verified career evidence, demonstrated projects, or profile strength.",
    tools: ["career_context"],
    plan: [
      { step: 1, tool: "career_context", description: "Load unified evidence graph, verified skills, and project consistency" },
    ],
  },

  // Profile-to-Job Evidence Comparison (Part 22)
  {
    intent: "profile_job_compare",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /\bcompare my profile with (?:this|the) job\b/i,
      /\bmatch my profile evidence against (?:this|the) job\b/i,
      /\bcompare (?:my )?evidence with (?:this|the) job\b/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested granular evidence comparison against specific job requirements.",
    tools: ["career_context", "job_matching"],
    plan: [
      { step: 1, tool: "career_context", description: "Load candidate evidence graph across resume, github, and portfolio" },
      { step: 2, tool: "job_matching", description: "Classify required skills into Strongly Supported, Supported, Mentioned, Missing" },
    ],
  },

  // External Page Open / Sourced Job / External Link (Phase 19.4)
  {
    intent: "external_page_open",
    agent: AGENTS.RESEARCH,
    patterns: [
      /\b(?:open|launch|visit|go to)\s+(?:the\s+)?(?:first\s+result|first\s+job|first\s+source|company\s+careers?\s+page|careers?\s+page|source|this\s+job|this\s+result)\b/i,
      /\bopen\s+(?:the\s+)?(?:source|external)\s+(?:link|url|page)\b/i,
      /\bopen\s+https?:\/\/[^\s]+/i,
    ],
    confidence: 0.96,
    reasoning: "Candidate requested opening an external web research result, company careers page, or job source URL.",
    tools: ["external_page_open"],
    plan: [
      { step: 1, tool: "external_page_open", description: "Validate external URL safety and prepare EXTERNAL_PAGE_OPEN typed action" },
    ],
  },

  // Cover Letter & Application Email Drafting (Application Agent — never UI Navigation Agent)
  {
    intent: "application_prepare",
    agent: AGENTS.APPLICATION,
    patterns: [
      /\b(?:write|draft|create|generate|compose|improve|rewrite)\s+(?:a\s+|an\s+|the\s+|my\s+)?(?:tailored\s+|custom\s+|professional\s+)?(?:cover\s+letter|(?:application|recruiter|cold|follow-?up|thank-?you|outreach)\s+(?:follow-?up\s+)?email)\b/i,
    ],
    confidence: 0.96,
    reasoning: "Candidate requested drafting or tailoring an application cover letter or email.",
    requiresApproval: true,
    tools: ["career_context", "application_prepare"],
    plan: [
      { step: 1, tool: "career_context", description: "Fetch candidate profile, verified skills, and resume evidence" },
      { step: 2, tool: "application_prepare", description: "Draft tailored cover letter and application package for review" },
    ],
  },

  // UI Navigation / Page Open / Focus / Preferences (Phase 19)
  // Guarded to concise command-like utterances only so writing/JD prompts never trigger UI navigation.
  {
    intent: "ui_navigation",
    agent: AGENTS.UI_PREFERENCE,
    maxLength: 140,
    singleLineOnly: true,
    patterns: [
      /^\s*(?:please\s+|can you\s+)?(?:navigate to|go to|take me to|open page|open screen|open screen for)\s+(?:the\s+|my\s+)?([a-z0-9\s-]+)\s*$/i,
      /^\s*(?:please\s+|can you\s+)?(?:open|show|view|display)\s+(?:the\s+|me\s+)?(?:my\s+)?(?:dashboard|resume analyzer|cover letter|job tracker|job match|career roadmap|interview prep|interview preparation|learning hub|learning|youtube learning|ai tutor|practice center|practice|coding platform|coding practice|coding|skill progress|skills|communication practice|communication|profile analyzer|analytics|(?:career )?command center|settings|applications|job applications)\b/i,
      /^\s*(?:please\s+)?(?:show|view|display)\s+(?:me\s+)?(?:my\s+)?(?:job\s+)?applications\b/i,
      /^\s*(?:please\s+)?focus\s+(?:on\s+)?(?:the\s+|my\s+)?(?:dashboard|resume analyzer|cover letter|job tracker|job match|career roadmap|interview prep|interview preparation|learning hub|learning|youtube learning|ai tutor|practice center|practice|coding platform|coding practice|coding|skill progress|skills|communication practice|communication|profile analyzer|analytics|(?:career )?command center|settings|applications|job applications)\s*$/i,
      /\bhide\s+(?:the\s+|my\s+)?([a-z0-9\s-]+?)\s+(?:from|in)\s+(?:the\s+|my\s+)?(?:sidebar|navigation|nav)\b/i,
      /\bshow\s+(?:the\s+|my\s+)?([a-z0-9\s-]+?)\s+(?:in|on|to)\s+(?:the\s+|my\s+)?(?:sidebar|navigation|nav)\b/i,
      /\bmove\s+([a-z0-9\s-]+?)\s+(?:above|before|after|below)\s+([a-z0-9\s-]+)\b/i,
      /\bmove\s+([a-z0-9\s-]+?)\s+(?:to\s+(?:the\s+)?top)\b/i,
      /\breset\s+(?:my\s+|the\s+)?(?:sidebar|navigation|nav)\b/i,
      /\bshow\s+all\s+(?:navigation|sidebar)\s*(?:items)?\b/i,
      /\b(?:hide|show|reorder|reset)\s+(?:the\s+|my\s+)?(?:sidebar|navigation|nav items?)\b/i,
    ],
    confidence: 0.96,
    reasoning: "Candidate requested UI navigation, screen focus, or sidebar customization.",
    tools: ["page_navigation", "navigation_preferences"],
    plan: [
      { step: 1, tool: "page_navigation", description: "Resolve page route and prepare typed navigation action" },
      { step: 2, tool: "navigation_preferences", description: "Manage or update navigation preferences" },
    ],
  },

  // Create Reminder / Scheduled Notification (Phase 19)
  {
    intent: "create_reminder",
    agent: AGENTS.NOTIFICATION,
    patterns: [
      /\b(?:remind me to|remind me|set (?:a )?reminder|create (?:a )?reminder|schedule (?:a )?reminder)\b/i,
      /\bnotify me (?:to|about|when)\b/i,
      /\bset an? (?:daily |weekly )?alert for\b/i,
      /\bsend (?:me )?(?:a )?(?:weekly|daily)?\s*(?:career )?progress reminder\b/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested setting a career reminder or scheduled notification.",
    tools: ["notification_create"],
    plan: [
      { step: 1, tool: "notification_create", description: "Create and persist scheduled reminder in notification registry" },
    ],
  },

  // List Reminders / Notifications (Phase 19)
  {
    intent: "list_notifications",
    agent: AGENTS.NOTIFICATION,
    patterns: [
      /\b(?:show|list|view|check) (?:my )?(?:reminders|notifications)\b/i,
      /\bwhat reminders (?:do i have|are set)\b/i,
      /\bmy active reminders\b/i,
    ],
    confidence: 0.94,
    reasoning: "Candidate requested inspection of active notifications and reminders.",
    tools: ["notification_list"],
    plan: [
      { step: 1, tool: "notification_list", description: "Fetch user notifications and unread alert count" },
    ],
  },

  // Cancel Reminder / Notification (Phase 19)
  {
    intent: "cancel_notification",
    agent: AGENTS.NOTIFICATION,
    patterns: [
      /\b(?:cancel|delete|remove|clear) (?:my )?(?:weekly |daily )?(?:[a-z0-9\s-]+)?(?:reminder|notification)\b/i,
    ],
    confidence: 0.93,
    reasoning: "Candidate requested canceling an active reminder or notification.",
    tools: ["notification_cancel"],
    plan: [
      { step: 1, tool: "notification_cancel", description: "Cancel and remove scheduled notification" },
    ],
  },

  // Web Research & Company Intelligence (Phase 19)
  {
    intent: "career_research",
    agent: AGENTS.RESEARCH,
    patterns: [
      /\b(?:research|analyze) (?:the )?careers? page(?: of [a-z0-9\s.-]+)?\b/i,
      /\b(?:research company|research the company|company research on|company research for)\b/i,
      /\b(?:research|find)\s+companies\s+hiring\b/i,
      /\b(?:which|what|list)\s+companies\s+(?:are\s+)?hiring\b/i,
      /\bfind\s+companies\s+hiring\b/i,
      /\bfind\s+(?:the\s+)?careers?\s+page\s+for\b/i,
      /\bresearch\s+[a-z0-9\s.-]+?\s+careers?\b/i,
      /\bresearch\s+(?:company\s+)?[a-z0-9\s.-]+?\s+requirements\b/i,
      /\bresearch\s+[a-z0-9\s.-]+?\s+requirements\s+for\s+freshers\b/i,
      /\bresearch\s+(?:current\s+)?[a-z0-9\s.-]+?\s+(?:skills|requirements|trends|stack)\b/i,
      /\bresearch\s+current\b/i,
      /\bfind\s+current\s+[a-z0-9\s.-]+?\s+openings\s+at\s+(?:major\s+)?companies\b/i,
      /\b(?:what skills are|what are the skills)\b/i,
      /\b(?:market|industry) (?:requirements|trends) for\b/i,
      /\b(?:web\s+search|search\s+the\s+web|online\s+search)\b/i,
    ],
    confidence: 0.94,
    reasoning: "Candidate requested external web research or company intelligence with SSRF protection.",
    tools: ["career_web_search", "company_research"],
    plan: [
      { step: 1, tool: "career_web_search", description: "Perform SSRF-safe public web search or verify provider status" },
    ],
  },

  // 1. Multi-domain: Resume + Jobs + Matching
  {
    intent: "resume_and_job_match",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /analyze (?:my )?resume and (?:find|match|get|recommend) (?:suitable )?jobs/i,
      /find (?:me )?jobs (?:based on|matching|for) my resume/i,
      /match my resume (?:to|with) jobs/i,
      /find jobs that match my (?:skills|resume)/i,
      /(?:analyze|review|look at) (?:my )?resume(?:,)? (?:find|search) (?:relevant |matching )?(?:software )?(?:engineer )?jobs(?:,)? and (?:calculate|score) (?:my )?match/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested cross-domain resume analysis and job matching.",
    tools: ["resume_analysis", "job_search", "job_matching"],
    plan: [
      { step: 1, tool: "resume_analysis", description: "Extract candidate skills and qualifications from resume" },
      { step: 2, tool: "job_search", description: "Search live job listings matching candidate role" },
      { step: 3, tool: "job_matching", description: "Score fit and assess eligibility against retrieved listings" },
    ],
  },

  // 2. Multi-domain: GitHub + Learning Roadmap
  {
    intent: "github_to_learning",
    agent: AGENTS.LEARNING,
    patterns: [
      /(?:review|analyze|check) (?:my )?github and tell me what (?:to|i should) learn/i,
      /what should i learn based on my github/i,
      /github (?:skills|profile) and (?:learning|roadmap)/i,
      /(?:audit|review) (?:my )?github (?:repos|profile)?(?:,)? find (?:my )?skill gaps(?:,)? and (?:give|create|build) (?:me )?a learning roadmap/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested GitHub skill audit chained into learning recommendations.",
    tools: ["github_analysis", "career_intelligence", "learning_resources"],
    plan: [
      { step: 1, tool: "github_analysis", description: "Audit GitHub account for verified language and project skills" },
      { step: 2, tool: "career_intelligence", description: "Detect skill gaps based on audited profile" },
      { step: 3, tool: "learning_resources", description: "Curate tutorials and skill-gap resources for missing areas" },
    ],
  },

  // 3. Multi-domain: Job Matching + Application Package Preparation
  {
    intent: "match_and_apply",
    agent: AGENTS.APPLICATION,
    patterns: [
      /(?:analyze|compare) this job (?:against|with) my resume and prepare (?:an )?application/i,
      /(?:match|compare) (?:me against )?(?:open )?jobs and (?:prepare|draft) (?:an )?application/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested tailored application package preparation for a specific role.",
    requiresApproval: true,
    tools: ["resume_analysis", "job_matching", "application_prepare"],
    plan: [
      { step: 1, tool: "resume_analysis", description: "Load resume profile and ATS credentials" },
      { step: 2, tool: "job_matching", description: "Assess role fit and alignment points" },
      { step: 3, tool: "application_prepare", description: "Draft tailored cover letter and resume package for review" },
    ],
  },

  // 4. Single-domain: Application Preparation Draft (Approval Gated)
  {
    intent: "application_prepare",
    agent: AGENTS.APPLICATION,
    patterns: [
      /\b(?:prepare|draft|create|generate) (?:and draft )?(?:an )?application(?: package)?\b/i,
      /\bprepare (?:an )?application for\b/i,
      /\bdraft (?:an )?application for\b/i,
    ],
    confidence: 0.94,
    reasoning: "Candidate requested tailored application package preparation for a role.",
    requiresApproval: true,
    tools: ["career_context", "application_prepare"],
    plan: [
      { step: 1, tool: "career_context", description: "Fetch candidate profile and resume" },
      { step: 2, tool: "application_prepare", description: "Draft tailored cover letter and package in review status" },
    ],
  },

  // 5. GitHub Intelligence
  {
    intent: "github_analysis",
    agent: AGENTS.PROFILE_INTELLIGENCE,
    patterns: [
      /\b(?:analyze|review|audit|check) (?:my )?github\b/i,
      /\bgithub (?:profile|account|repos|repositories|activity)\b/i,
      /github\.com\/[\w.-]+/i,
    ],
    confidence: 0.92,
    reasoning: "Candidate requested technical GitHub profile and repository audit.",
    tools: ["github_analysis"],
    plan: [
      { step: 1, tool: "github_analysis", description: "Analyze GitHub repository commits, languages, and activity" },
    ],
  },

  // 6. LinkedIn Intelligence
  {
    intent: "linkedin_analysis",
    agent: AGENTS.PROFILE_INTELLIGENCE,
    patterns: [
      /\b(?:analyze|review|audit|improve) (?:my )?linkedin\b/i,
      /\blinkedin (?:profile|headline|summary|experience)\b/i,
      /linkedin\.com\/in\/[\w.-]+/i,
    ],
    confidence: 0.92,
    reasoning: "Candidate requested professional LinkedIn profile evaluation.",
    tools: ["linkedin_analysis"],
    plan: [
      { step: 1, tool: "linkedin_analysis", description: "Audit LinkedIn profile headline, about section, and keywords" },
    ],
  },

  // 7. Portfolio Intelligence
  {
    intent: "portfolio_analysis",
    agent: AGENTS.PROFILE_INTELLIGENCE,
    patterns: [
      /\b(?:analyze|review|audit|check) (?:my )?portfolio\b/i,
      /\bportfolio (?:site|website|link|url)\b/i,
    ],
    confidence: 0.90,
    reasoning: "Candidate requested personal portfolio website assessment.",
    tools: ["portfolio_analysis"],
    plan: [
      { step: 1, tool: "portfolio_analysis", description: "Audit portfolio website content, project showcases, and presentation" },
    ],
  },

  // 7b. Cross-Source Evidence Corroboration
  {
    intent: "career_evidence_comparison",
    agent: AGENTS.PROFILE_INTELLIGENCE,
    patterns: [
      /\b(?:check|see|verify) whether (?:my )?github supports (?:my )?resume\b/i,
      /\bcompare (?:my )?portfolio with (?:my )?resume\b/i,
      /\bcompare (?:my )?github with (?:my )?resume\b/i,
      /\b(?:show|check) (?:my )?(?:career )?evidence (?:graph|summary)?\b/i,
      /\bcross-source (?:evidence|skills|projects)\b/i,
    ],
    confidence: 0.93,
    reasoning: "Candidate requested cross-source evidence verification between resume and online profiles.",
    tools: ["career_evidence"],
    plan: [
      { step: 1, tool: "career_evidence", description: "Corroborate candidate skills and projects across Resume, GitHub, and Portfolio" },
    ],
  },

  // 8. Resume Intelligence & ATS
  {
    intent: "resume_analysis",
    agent: AGENTS.RESUME,
    patterns: [
      /\b(?:analyze|review|check|score|grade|scan) (?:my )?(?:resume|cv)\b/i,
      /\b(?:ats|ats score|keyword match)\b/i,
      /\boptimize (?:my )?resume\b/i,
      /\bresume bullet points?\b/i,
    ],
    confidence: 0.94,
    reasoning: "Candidate requested resume ATS parsing, grading, or bullet improvement.",
    tools: ["resume_analysis"],
    plan: [
      { step: 1, tool: "resume_analysis", description: "Extract skills, score ATS categories, and detect formatting gaps" },
    ],
  },

  // 9. Job Matching & Eligibility
  {
    intent: "job_matching",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /\b(?:match|matching|eligibility|fit score)\b/i,
      /\bam i eligible for (?:this|the) (?:job|role|position)\b/i,
      /\bmatch (?:me|my profile) (?:with|to|against) (?:this|the)?\s*job\b/i,
      /\bcalculate (?:my )?(?:eligibility|match) score\b/i,
    ],
    confidence: 0.93,
    reasoning: "Candidate requested eligibility determination and profile-to-job matching.",
    tools: ["career_context", "job_matching"],
    plan: [
      { step: 1, tool: "career_context", description: "Retrieve verified skills and target preferences" },
      { step: 2, tool: "job_matching", description: "Compute eligibility rates and requirement alignment" },
    ],
  },

  // 10. Job Recommendations
  {
    intent: "job_recommendations",
    agent: AGENTS.JOB_MATCHING,
    patterns: [
      /\brecommend (?:me )?(?:some |the )?(?:best )?jobs\b/i,
      /\bwhat jobs should i (?:apply to|target)\b/i,
      /\btop job opportunities\b/i,
      /\bbest fit jobs\b/i,
    ],
    confidence: 0.91,
    reasoning: "Candidate requested algorithmic job recommendations.",
    tools: ["career_context", "job_recommendations"],
    plan: [
      { step: 1, tool: "career_context", description: "Load candidate profile and target role" },
      { step: 2, tool: "job_recommendations", description: "Rank top recommended jobs calibrated to profile" },
    ],
  },

  // 11. Job Search
  {
    intent: "job_search",
    agent: AGENTS.JOBS,
    patterns: [
      /\b(?:find|search|look for)\s+(?:me\s+)?(?:current\s+)?[a-z0-9#+.\s-]*?(?:jobs?|internships?|openings?|roles?|vacancies|positions?)\b/i,
      /\b(?:job|internship)\s+listings\b/i,
      /\bhiring for\b/i,
      /\bsearch (?:for )?jobs\b/i,
      /\bfind (?:me )?(?:[a-z0-9#+.]+\s+)*jobs\b/i,
    ],
    confidence: 0.90,
    reasoning: "Candidate requested live job market search.",
    tools: ["job_search"],
    plan: [
      { step: 1, tool: "job_search", description: "Search live market listings matching role criteria" },
    ],
  },

  // 11b. Application Package Preparation (Phase 16 - Approval Required)
  {
    intent: "application_prepare",
    agent: AGENTS.APPLICATION,
    patterns: [
      /\b(?:prepare|draft|create|generate) (?:an? )?(?:job )?application(?: for [a-z0-9#+.\s-]+)?\b/i,
      /\bprepare (?:an? )?application package\b/i,
      /\btailor (?:my )?(?:resume|application|cover letter) for (?:this|the) job\b/i,
      /\bapplication preparation\b/i,
    ],
    confidence: 0.94,
    reasoning: "Candidate requested tailored job application package preparation requiring human approval.",
    tools: ["career_context", "resume_analysis", "job_matching", "application_prepare"],
    plan: [
      { step: 1, tool: "career_context", description: "Retrieve candidate profile, skills, and goals" },
      { step: 2, tool: "resume_analysis", description: "Extract verified resume qualifications" },
      { step: 3, tool: "job_matching", description: "Assess role alignment and identify key skills to emphasize" },
      { step: 4, tool: "application_prepare", description: "Draft tailored application package in ready_for_review status (Approval Required)" },
    ],
    requiresApproval: true,
  },

  // 12. Application Tracking
  {
    intent: "application_tracking",
    agent: AGENTS.APPLICATION,
    patterns: [
      /\b(?:show|list|check|view) (?:my )?applications\b/i,
      /\b(?:check|view|show|track) (?:the )?status of (?:my )?(?:active )?(?:job )?applications\b/i,
      /\b(?:active )?job applications\b/i,
      /\bapplication package\b/i,
      /\bapplication status\b/i,
      /\btracked applications\b/i,
    ],
    confidence: 0.92,
    reasoning: "Candidate requested inspection of active job applications.",
    tools: ["application_tracking"],
    plan: [
      { step: 1, tool: "application_tracking", description: "Fetch user application status pipeline" },
    ],
  },

// 19. Career Readiness & Longitudinal Progress
  {
    intent: "career_readiness",
    agent: AGENTS.CAREER,
    patterns: [
      /\bhow ready am i (?:for this career|for my role|for jobs)?\b/i,
      /\bcareer readiness(?: score)?\b/i,
      /\bcareer status\b/i,
      /\bnext best action\b/i,
      /\bshow (?:my )?progress\b/i,
      /\bcareer dashboard\b/i,
      /\bcommand center\b/i,
    ],
    confidence: 0.94,
    reasoning: "Candidate requested holistic career readiness and command center metrics.",
    tools: ["career_context", "career_intelligence"],
    plan: [
      { step: 1, tool: "career_context", description: "Aggregate profile, resume, application, and practice metrics" },
      { step: 2, tool: "career_intelligence", description: "Compute readiness score, skill gaps, and next best action" },
    ],
  },

  // 12b. Career Advice & Role Transition
  {
    intent: "career_advice",
    agent: AGENTS.CAREER,
    patterns: [
      /\bhow (?:can|do) i become (?:a|an) [a-z0-9#+.\s-]+\b/i,
      /\bcareer advice\b/i,
      /\bcareer path (?:for|to)\b/i,
      /\bhow to transition into\b/i,
    ],
    confidence: 0.92,
    reasoning: "Candidate requested career guidance and role transition advice.",
    tools: ["career_context", "career_intelligence"],
    plan: [
      { step: 1, tool: "career_context", description: "Retrieve candidate background and target goals" },
      { step: 2, tool: "career_intelligence", description: "Provide actionable career development advice" },
    ],
  },

  // 12c. Coding Challenges & Adaptive Coding Intelligence
  {
    intent: "coding_challenge",
    agent: AGENTS.CODING,
    patterns: [
      /\b(?:give me|start|practice|recommend|suggest|what is) (?:a |the |my )?(?:next |best )?(?:coding )?(?:problem|challenge|exercise)\b/i,
      /\bwhat coding (?:problem|challenge) should i (?:solve|practice|do) (?:next|today)\b/i,
      /\b(?:recommend|suggest) (?:a )?coding (?:problem|challenge) for (?:my )?(?:skill gaps?|profile|interview|target role)\b/i,
      /\b(?:practice|do|start) coding\b/i,
      /\bcoding practice\b/i,
      /\bleetcode\b/i,
      /\balgorithm practice\b/i,
      /\bdata structures problem\b/i,
      /\badaptive coding\b/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested coding challenge or evidence-calibrated algorithmic exercise.",
    tools: ["career_context", "coding_challenges"],
    plan: [
      { step: 1, tool: "career_context", description: "Extract verified technical skills and gaps" },
      { step: 2, tool: "coding_challenges", description: "Retrieve adaptive coding challenge matching candidate profile and gaps" },
    ],
  },

  // 13. Learning & Skill Gaps
  {
    intent: "learning_resources",
    agent: AGENTS.LEARNING,
    patterns: [
      /\bwhat should i learn (?:next)?\b/i,
      /\bwhat (?:skills|technologies)?\s*(?:should i learn|to learn)\b/i,
      /\b(?:learn|learning|courses?|tutorials?) (?:for|about) [a-z0-9#+.]+\b/i,
      /\bbest (?:resources?|courses?|tutorials?|guides?) (?:to learn|for) [a-z0-9#+.]+\b/i,
      /\b(?:resources?|materials?|guides?) (?:to|for) learn(?:ing)? [a-z0-9#+.]+\b/i,
      /\bhow (?:do|can) i learn [a-z0-9#+.]+\b/i,
      /\bskill gaps?\b/i,
      /\broadmap (?:for|to become|and)\b/i,
      /\blearning roadmap\b/i,
    ],
    confidence: 0.91,
    reasoning: "Candidate requested skill-building resources and roadmaps.",
    tools: ["career_context", "learning_resources"],
    plan: [
      { step: 1, tool: "career_context", description: "Inspect current skill inventory and role requirements" },
      { step: 2, tool: "learning_resources", description: "Curate verified documentation and practice resources" },
    ],
  },

  // 14. YouTube Video Lesson
  {
    intent: "youtube_lesson",
    agent: AGENTS.LEARNING,
    patterns: [
      /\b(?:teach me|summarize|explain) this (?:youtube )?video\b/i,
      /youtube\.com\/watch\?v=[\w.-]+/i,
      /youtu\.be\/[\w.-]+/i,
      /\bvideo transcript\b/i,
    ],
    confidence: 0.95,
    reasoning: "Candidate requested YouTube video transcript synthesis.",
    tools: ["youtube_transcribe"],
    plan: [
      { step: 1, tool: "youtube_transcribe", description: "Extract and synthesize structured takeaways from video" },
    ],
  },

  // 15. AI Tutor & Concept Explanations
  {
    intent: "tutor_explanation",
    agent: AGENTS.LEARNING,
    patterns: [
      /\bexplain (?:how|what|why) [a-z0-9#+.\-\s]+ works?\b/i,
      /\bteach me about\b/i,
      /\bconcept explanation\b/i,
      /\bdeep dive into\b/i,
    ],
    confidence: 0.88,
    reasoning: "Candidate requested technical concept explanation or AI tutoring.",
    tools: ["rag_retrieval"],
    plan: [
      { step: 1, tool: "rag_retrieval", description: "Retrieve authoritative technical concept docs" },
    ],
  },

  // 17. Interview Preparation
  {
    intent: "interview_coaching",
    agent: AGENTS.INTERVIEW,
    patterns: [
      /\b(?:start|practice|give me) (?:a )?(?:mock )?interview\b/i,
      /\binterview (?:practice|coaching|prep|questions?)\b/i,
      /\bprepare for (?:an? )?(?:mock )?interview\b/i,
      /\bhow (?:should|can|do) i prepare for (?:an? )?interview\b/i,
      /\bbehavioral interview\b/i,
      /\btechnical interview\b/i,
      /\bmock interview\b/i,
    ],
    confidence: 0.93,
    reasoning: "Candidate requested interview coaching and question simulation.",
    tools: ["career_context", "interview_questions"],
    plan: [
      { step: 1, tool: "career_context", description: "Identify target role for role-calibrated questions" },
      { step: 2, tool: "interview_questions", description: "Generate role-specific interview simulation questions" },
    ],
  },

  // 18. Communication & English Practice
  {
    intent: "communication_coaching",
    agent: AGENTS.COMMUNICATION,
    patterns: [
      /\b(?:help me improve|practice) (?:my )?(?:english|communication|speaking|fluency|pronunciation)\b/i,
      /\b(?:evaluate|assess|check) (?:my )?(?:english|speaking|communication|fluency)\b/i,
      /\bcommunication practice\b/i,
      /\benglish coach\b/i,
      /\bspeaking coach\b/i,
      /\bstart (?:a )?communication (?:practice )?session\b/i,
      /\bpractice (?:a )?professional conversation\b/i,
      /\b(?:analyze|show|check|view) (?:my )?communication weaknesses\b/i,
    ],
    confidence: 0.93,
    reasoning: "Candidate requested verbal communication and English practice.",
    tools: ["communication_coach"],
    plan: [
      { step: 1, tool: "communication_coach", description: "Initiate conversational fluency and grammar coaching" },
    ],
  },

  // 20. Practice Quizzes (Aptitude, Verbal, Logical)
  {
    intent: "practice_quiz",
    agent: AGENTS.CAREER,
    patterns: [
      /\b(?:aptitude|logical reasoning|quantitative|verbal) (?:practice|quiz|questions?)\b/i,
      /\bnumber series\b/i,
      /\bpercentages practice\b/i,
    ],
    confidence: 0.91,
    reasoning: "Candidate requested assessment practice questions.",
    tools: ["practice_questions"],
    plan: [
      { step: 1, tool: "practice_questions", description: "Generate structured multiple-choice practice set" },
    ],
  },
];

class AgentRouter {
  constructor({ rules = INTENT_RULES, registry = agentRegistry } = {}) {
    this.rules = rules;
    this.registry = registry;
  }

  /**
   * Classify user request and formulate an execution plan
   * @param {string} question - Raw user text prompt
   * @returns {Object} Structured routing decision
   */
  classify(question) {
    const raw = String(question || "").trim();
    if (!raw) {
      return this.buildFallbackResponse("", "Empty query provided.");
    }

    // Strip brand references to prevent brand name biasing
    const text = raw.toLowerCase().replace(/career\s*forge(\s*ai)?/gi, " ");

    // Check high-confidence rules
    for (const rule of this.rules) {
      if (rule.maxLength && text.length > rule.maxLength) continue;
      if (rule.singleLineOnly && /[\r\n]/.test(text)) continue;
      for (const pattern of rule.patterns) {
        if (pattern.test(text)) {
          const agent = this.registry.get(rule.agent);
          let workflowType = null;
          if (rule.intent === "autonomous_workflow") {
            if (/resume|ats/i.test(text) && /job/i.test(text)) workflowType = "resume_to_job_match";
            else if (/profile|audit|linkedin|github/i.test(text)) workflowType = "profile_audit_and_skill_gap";
            else if (/learning|curriculum|skill\s*gap/i.test(text)) workflowType = "learning_plan";
            else if (/youtube|video/i.test(text)) workflowType = "youtube_learning_workflow";
            else if (/apply|application/i.test(text)) workflowType = "application_preparation";
            else workflowType = "job_search_and_match";
          }
          const seenPlanTools = new Set();
          const rawPlan = rule.plan ? [...rule.plan] : [{ step: 1, tool: rule.tools[0], description: "Execute primary tool" }];
          const dedupedPlan = [];
          for (const entry of rawPlan) {
            if (!entry?.tool || seenPlanTools.has(entry.tool)) continue;
            seenPlanTools.add(entry.tool);
            dedupedPlan.push({ ...entry, step: dedupedPlan.length + 1 });
          }

          return {
            intent: rule.intent,
            agent: rule.agent,
            agentName: agent?.name || rule.agent,
            confidence: rule.confidence,
            reasoning: rule.reasoning,
            requiresClarification: false,
            requiresApproval: Boolean(rule.requiresApproval),
            tools: Array.from(new Set(rule.tools || [])),
            executionPlan: dedupedPlan,
            ...(workflowType ? { workflowType } : {}),
          };
        }
      }
    }

    // Check if query is a clear greeting or assistant inquiry
    const isGreeting = /^(?:hi|hello|hey|greetings|good morning|good afternoon|good evening)\b/i.test(text.trim())
      || /\b(?:what can you do|who are you|how can you help|what are your features)\b/i.test(text.trim());
    if (isGreeting) {
      return {
        intent: "general_assistant",
        agent: AGENTS.GENERAL_ASSISTANT,
        agentName: "General Career Assistant",
        confidence: 1.0,
        reasoning: "Conversational greeting or capability inquiry.",
        requiresClarification: false,
        requiresApproval: false,
        tools: ["career_context"],
        executionPlan: [
          { step: 1, tool: "career_context", description: "Provide general career assistance with user context" },
        ],
      };
    }

    // Check if query is extremely vague or ambiguous (e.g. "help", "I need advice")
    const isAmbiguous = /^(?:i need help|help me|help|assist me|advice|career help)$/i.test(text.trim());
    if (isAmbiguous) {
      return {
        intent: "general_assistant",
        agent: AGENTS.GENERAL_ASSISTANT,
        agentName: "General Career Assistant",
        confidence: 0.45,
        reasoning: "Ambiguous query; routing safely to general assistant without executing destructive tools.",
        requiresClarification: true,
        requiresApproval: false,
        tools: ["career_context"],
        executionPlan: [
          { step: 1, tool: "career_context", description: "Load base career profile for conversational context" },
        ],
      };
    }

    // Default safe fallback for low confidence or unrecognized queries
    return {
      intent: "general_assistant",
      agent: AGENTS.GENERAL_ASSISTANT,
      agentName: "General Career Assistant",
      confidence: 0.40,
      reasoning: "No domain-specific trigger matched with sufficient confidence; routing safely to general career assistant.",
      requiresClarification: true,
      requiresApproval: false,
      tools: ["career_context"],
      executionPlan: [
        { step: 1, tool: "career_context", description: "Provide general career assistance with user context" },
      ],
    };
  }

  buildFallbackResponse(text, reason) {
    return {
      intent: "general_assistant",
      agent: AGENTS.GENERAL_ASSISTANT,
      agentName: "General Career Assistant",
      confidence: 0.20,
      reasoning: reason,
      requiresClarification: true,
      requiresApproval: false,
      tools: [],
      executionPlan: [],
    };
  }
}

const agentRouter = new AgentRouter();

function routeIntent(question) {
  return agentRouter.classify(question);
}

module.exports = {
  INTENT_RULES,
  AgentRouter,
  agentRouter,
  routeIntent,
};
