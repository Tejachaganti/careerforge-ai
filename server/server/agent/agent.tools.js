"use strict";

/**
 * CareerForge AI — Canonical Tool Registry
 * 
 * Strict allowlisted tools connecting to real production backend services.
 * Every tool validates its inputs, enforces tenant isolation, and classifies
 * side-effects (read_only, draft_creation, approval_required).
 */

const mongoose = require("mongoose");
const { AGENTS } = require("./agent.registry");

// Verified Domain Services
const { careerContextService } = require("../services/career/careerContext.service");
const { careerAgentService } = require("../services/career/careerAgent.service");
const { careerIntelligenceService } = require("../services/career/careerIntelligence.service");
const { resumeRepository } = require("../repositories/resume.repository");
const { atsAnalyzerService } = require("../services/resume/atsAnalyzer.service");
const Job = require("../models/Job");
const { agentSettingsService } = require("../services/career/agentSettings.service");
const { stripClientPolicyOverrides, countUserApplicationsToday } = require("./agent.policy");
const { jobSearchService } = require("../services/jobs/jobSearch.service");
const { jobMatchService } = require("../services/jobs/jobMatch.service");
const { jobRecommendationService } = require("../services/jobs/jobRecommendation.service");
const { jobApplicationService } = require("../services/jobs/jobApplication.service");
const { jobTrackingService } = require("../services/jobs/jobTracking.service");
const { learningResourceService } = require("../services/learning/learningResource.service");
const { transcriptService } = require("../services/learning/content/transcript.service");
const { practiceQuestionService } = require("../services/practice/practiceQuestion.service");
const { codingProblemService } = require("../services/coding/codingProblem.service");
const { codingProblemSelectionService } = require("../services/coding/codingProblemSelection.service");
const { INTERVIEW_QUESTION_BANK, getCuratedInterviewQuestions } = require("../services/interview/interviewQuestionBank");
const { communicationService } = require("../services/communication/communication.service");
const { linkedInAnalyzerService } = require("../services/linkedin/linkedinAnalyzer.service");
const { githubAnalyzerService } = require("../services/github/githubAnalyzer.service");
const { portfolioAnalyzerService } = require("../services/portfolio/portfolioAnalyzer.service");
const RAG = require("../rag");
const { navigationPreferenceService, CANONICAL_NAV_ITEMS } = require("../services/navigation/navigationPreference.service");
const { notificationService, parseScheduleFromPrompt } = require("../services/notification/notification.service");
const { careerResearchService } = require("../services/research/careerResearch.service");

function sanitizeUserId(userId) {
  if (!userId) {
    const err = new Error("Authentication required: userId is missing.");
    err.statusCode = 401;
    err.code = "UNAUTHORIZED";
    throw err;
  }
  return String(userId);
}

async function resolveRunCareerContext(uid, context = {}) {
  if (typeof context?.getCareerContext === "function") {
    if (context.authenticatedUserId && String(context.authenticatedUserId) !== uid) {
      const err = new Error("Cross-user CareerContext access denied.");
      err.statusCode = 403;
      err.code = "CROSS_USER_CONTEXT_FORBIDDEN";
      throw err;
    }
    return await context.getCareerContext(uid);
  }
  return await careerContextService.getContext(uid);
}

async function verifyJobIdOwnership(jobId, uid) {
  if (!jobId || !mongoose.Types.ObjectId.isValid(String(jobId))) {
    return;
  }
  if (!Job?.db || Job.db.readyState !== 1) {
    return;
  }
  const existing = await Job.findOne({ _id: jobId }).select("userId").lean();
  if (existing && String(existing.userId) !== uid) {
    const err = new Error("Cross-user job reference denied.");
    err.statusCode = 403;
    err.code = "CROSS_USER_JOB_FORBIDDEN";
    throw err;
  }
}

const NAV_ITEM_ALIASES = {
  dashboard: "dashboard",
  home: "dashboard",
  "ai assistant": "ai-assistant",
  "ai-assistant": "ai-assistant",
  assistant: "ai-assistant",
  "resume analyzer": "resume-analyzer",
  "resume-analyzer": "resume-analyzer",
  resume: "resume-analyzer",
  "cover letter": "cover-letter",
  "cover-letter": "cover-letter",
  "job tracker": "job-tracker",
  "job-tracker": "job-tracker",
  jobs: "job-tracker",
  applications: "job-tracker",
  "job applications": "job-tracker",
  "job match analyzer": "job-match-analyzer",
  "job-match-analyzer": "job-match-analyzer",
  "job match": "job-match-analyzer",
  "career roadmap": "career-roadmap",
  "career-roadmap": "career-roadmap",
  roadmap: "career-roadmap",
  "mock interview studio": "interview-prep",
  "interview studio": "interview-prep",
  "interview prep": "interview-prep",
  "interview-prep": "interview-prep",
  "interview preparation": "interview-prep",
  interview: "interview-prep",
  "learning hub": "learning",
  learning: "learning",
  "youtube learning": "youtube-learning",
  "youtube-learning": "youtube-learning",
  youtube: "youtube-learning",
  "ai tutor": "ai-tutor",
  "ai-tutor": "ai-tutor",
  tutor: "ai-tutor",
  "practice center": "practice",
  "practice-center": "practice",
  practice: "practice",
  "coding platform": "coding",
  "coding-platform": "coding",
  coding: "coding",
  "skill progress": "skill-progress",
  "skill-progress": "skill-progress",
  skills: "skill-progress",
  "communication coach": "communication",
  communication: "communication",
  "profile analyzer": "profile-analyzer",
  "profile-analyzer": "profile-analyzer",
  profile: "profile-analyzer",
  analytics: "analytics",
  "command center": "command-center",
  "career command center": "command-center",
  "command-center": "command-center",
  settings: "settings",
};

function resolveNavKey(raw) {
  if (!raw) return null;
  const clean = String(raw).toLowerCase().replace(/['"]/g, "").trim();
  if (CANONICAL_NAV_ITEMS.includes(clean)) return clean;
  if (NAV_ITEM_ALIASES[clean]) return NAV_ITEM_ALIASES[clean];
  for (const [alias, key] of Object.entries(NAV_ITEM_ALIASES)) {
    if (clean.includes(alias)) return key;
  }
  return null;
}

const TOOL_DEFINITIONS = [
  // 1. Career Context
  {
    id: "career_context",
    name: "Get Career Context",
    description: "Loads the user's verified career profile, resume summary, and target goals.",
    owningAgent: AGENTS.CAREER,
    sideEffect: "read_only",
    timeoutMs: 8000,
    async execute({ userId, context = {} }) {
      const uid = sanitizeUserId(userId);
      try {
        return await resolveRunCareerContext(uid, context);
      } catch (err) {
        if (err?.statusCode === 401 || err?.statusCode === 403) {
          throw err;
        }
        return {
          userId: uid,
          careerGoal: "",
          skills: [],
          completeness: { completed: 0, total: 6, percentage: 0 },
          profile: { exists: false, skills: [], links: {} },
          resume: { exists: false },
          jobs: { count: 0, items: [] },
        };
      }
    },
  },

  // 2. Career Intelligence
  {
    id: "career_intelligence",
    name: "Analyze Career Readiness",
    description: "Evaluates readiness scores, priority weak areas, skill gaps, and next best action.",
    owningAgent: AGENTS.CAREER,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, context = {} }) {
      const uid = sanitizeUserId(userId);
      if (typeof context?.getCareerContext === "function") {
        const careerCtx = await resolveRunCareerContext(uid, context);
        return await careerAgentService.analyze(uid, { context: careerCtx });
      }
      return await careerAgentService.analyze(uid);
    },
  },

  // 3. Resume Analysis
  {
    id: "resume_analysis",
    name: "Analyze Resume",
    description: "Fetches user resume and runs ATS analysis, extracting technical skills and gaps.",
    owningAgent: AGENTS.RESUME,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      let resume = null;

      if (args.resumeId) {
        resume = await resumeRepository.findById(args.resumeId, uid);
        if (!resume) {
          const err = new Error("Resume not found or access denied for this user.");
          err.statusCode = 403;
          err.code = "UNAUTHORIZED_RESUME_ACCESS";
          throw err;
        }
      } else {
        resume = await resumeRepository.getLatestResume(uid);
      }

      if (!resume) {
        return {
          userId: uid,
          hasResume: false,
          message: "No uploaded resume found for user. Candidate should upload a resume to enable ATS analysis.",
        };
      }

      const text = resume.extractedText || resume.text || "";
      const atsResult = text.length > 50
        ? atsAnalyzerService.analyzeResumeText(text, args.jobDescription || "")
        : null;

      return {
        userId: String(resume.userId || uid),
        hasResume: true,
        resumeId: String(resume._id),
        documentId: resume.documentId ? String(resume.documentId) : null,
        fileName: resume.fileName || resume.title || "Resume",
        atsScore: atsResult?.score || resume.ats?.score || null,
        skills: resume.parsedData?.skills || [],
        experience: resume.parsedData?.experience || [],
        feedback: atsResult?.feedback || [],
        missingSkills: atsResult?.missingSkills || [],
      };
    },
  },

  // 4. Job Search
  {
    id: "job_search",
    name: "Search Job Listings",
    description: "Queries live job listings matching role, location, or remote preference.",
    owningAgent: AGENTS.JOBS,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, args = {}, context = {} }) {
      sanitizeUserId(userId);
      let query = String(args.query || args.role || args.prompt || context.userMessage || "software engineer").trim();
      let location = String(args.location || "").trim();
      let country = String(args.country || "").trim();

      // Detect "in <country/city>" from query if not provided
      const locMatch = query.match(/\bin\s+([a-zA-Z\s]+)$/i);
      if (locMatch && !location) {
        const foundLoc = locMatch[1].trim();
        if (foundLoc.toLowerCase() === "india") {
          country = "in";
        } else {
          location = foundLoc;
        }
        query = query.replace(/\bin\s+[a-zA-Z\s]+$/i, "").trim();
      }
      if (location.toLowerCase() === "india") {
        country = "in";
        location = "";
      }

      // Clean leading search commands
      query = query.replace(/^(?:find|search|look for)\s+(?:me\s+)?(?:current\s+)?/i, "").trim();
      if (!query) query = "software engineer";

      try {
        const results = await jobSearchService.search({
          query,
          location,
          country: country || undefined,
          resultsPerPage: Math.min(Number(args.limit) || 5, 10),
        });

        return {
          query,
          location: location || country || "any",
          count: results?.total || results?.jobs?.length || 0,
          jobs: (results?.jobs || []).slice(0, 5).map((job) => ({
            id: job.id || job._id,
            title: job.title,
            company: job.company?.display_name || job.company || "Company",
            location: job.location?.display_name || job.location || "Remote",
            redirectUrl: job.redirectUrl || job.redirect_url || "",
            descriptionSnippet: String(job.description || "").slice(0, 300),
          })),
        };
      } catch (err) {
        return {
          query,
          location: location || country || "any",
          count: 0,
          jobs: [],
          available: false,
          error: err.message,
          message: err.message,
        };
      }
    },
  },

  // 5. Job Matching
  {
    id: "job_matching",
    name: "Match Jobs to Profile",
    description: "Evaluates match score and candidate eligibility against target jobs.",
    owningAgent: AGENTS.JOB_MATCHING,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, args = {}, context = {} }) {
      const uid = sanitizeUserId(userId);
      const runContext = await resolveRunCareerContext(uid, context);

      let verifiedResumeSkills = null;
      if (args.resumeId) {
        const ownedResume = await resumeRepository.findById(args.resumeId, uid);
        if (!ownedResume) {
          const err = new Error("Resume not found or access denied for this user.");
          err.statusCode = 403;
          err.code = "UNAUTHORIZED_RESUME_ACCESS";
          throw err;
        }
        const rawSk = ownedResume.parsedData?.skills;
        verifiedResumeSkills = Array.isArray(rawSk)
          ? rawSk
          : Array.isArray(rawSk?.allSkills)
          ? rawSk.allSkills
          : [];
      } else if (
        args.verifiedResume &&
        String(args.verifiedResume.ownerUserId || "") === uid &&
        Array.isArray(args.verifiedResume.skills)
      ) {
        verifiedResumeSkills = args.verifiedResume.skills;
      } else {
        const latestResume = await resumeRepository.getLatestResume(uid);
        const rawSk = latestResume?.parsedData?.skills;
        verifiedResumeSkills = Array.isArray(rawSk)
          ? rawSk
          : Array.isArray(rawSk?.allSkills)
          ? rawSk.allSkills
          : [];
      }

      const hasUpstreamSearch = context?.handoff?.sourceTool === "job_search";
      if (hasUpstreamSearch && Array.isArray(args.jobs) && args.jobs.length === 0) {
        return {
          matchedCount: 0,
          results: [],
          emptyUpstream: true,
          sourceTool: "job_search",
          message: "Upstream job search returned 0 job listings to match.",
        };
      }

      const jobsToMatch = Array.isArray(args.jobs) && (args.jobs.length > 0 || hasUpstreamSearch)
        ? args.jobs
        : (runContext.jobs?.items || []);

      const userSkills = Array.from(
        new Set([
          ...(runContext.profile?.skills || runContext.skills || []),
          ...(verifiedResumeSkills || []),
        ])
      );

      const matchResults = [];
      for (const j of jobsToMatch.slice(0, 5)) {
        const title = j.title || j.role || "Software Engineer";
        const match = jobMatchService.match({
          skills: userSkills,
          careerGoal: runContext.careerGoal || runContext.targetRole || null,
          jobAnalysis: {
            title,
            role: title,
            location: j.location || "",
            requiredSkills:
              Array.isArray(j.requiredSkills) && j.requiredSkills.length > 0
                ? j.requiredSkills
                : [title],
            preferredSkills: Array.isArray(j.preferredSkills) ? j.preferredSkills : [],
            technologies: Array.isArray(j.technologies) ? j.technologies : [],
          },
          candidateLocation: runContext.profile?.personal?.location || "",
          jobLocation: j.location || "",
        });
        const computedScore = match.score ?? match.matchScore ?? null;
        const isEligible =
          match.status !== "insufficient_user_profile" &&
          match.status !== "insufficient_job_analysis";

        matchResults.push({
          jobId: j.id || j._id || null,
          id: j.id || j._id || null,
          jobTitle: title,
          title,
          company: j.company || "Company",
          location: j.location || "Remote",
          redirectUrl: j.redirectUrl || "",
          description: j.description || j.descriptionSnippet || "",
          requiredSkills: Array.isArray(j.requiredSkills) ? j.requiredSkills : [title],
          score: computedScore,
          matchScore: computedScore,
          level: match.level || null,
          status: match.status || "calculated",
          eligible: isEligible,
          matchedSkills: match.matchedRequired || [],
          missingSkills: match.missingRequired || [],
        });
      }

      return {
        matchedCount: matchResults.length,
        results: matchResults,
      };
    },
  },

  // 6. Job Recommendations
  {
    id: "job_recommendations",
    name: "Recommend Best-Fit Jobs",
    description: "Produces ranked job opportunities calibrated to user skills and goal.",
    owningAgent: AGENTS.JOB_MATCHING,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const jobs = Array.isArray(args.jobs) ? args.jobs : [];
      return await jobRecommendationService.recommend({
        jobs,
        maxRecommendations: Math.min(Number(args.limit) || 5, 10),
      });
    },
  },

  // 7. Application Package Preparation (STRICT: Human Approval Required, No External Submit)
  {
    id: "application_prepare",
    name: "Prepare Application Draft",
    description: "Prepares tailored cover letter and resume highlights. Strictly saved in review status; never submits externally.",
    owningAgent: AGENTS.APPLICATION,
    sideEffect: "draft_creation",
    requiresApproval: true,
    timeoutMs: 15000,
    async execute({ userId, args = {}, context = {} }) {
      const uid = sanitizeUserId(userId);
      const safeArgs = stripClientPolicyOverrides(args);
      if (!safeArgs.jobTitle && !safeArgs.jobId && !safeArgs.job?.title) {
        const err = new Error("jobTitle or jobId is required to prepare an application.");
        err.statusCode = 400;
        throw err;
      }

      // Reject cross-user resume or job references before drafting
      if (safeArgs.resumeId) {
        const ownedResume = await resumeRepository.findById(safeArgs.resumeId, uid);
        if (!ownedResume) {
          const err = new Error("Resume not found or access denied for this user.");
          err.statusCode = 403;
          err.code = "UNAUTHORIZED_RESUME_ACCESS";
          throw err;
        }
      }

      const rawJobId = safeArgs.job?.id || safeArgs.jobId;
      await verifyJobIdOwnership(rawJobId, uid);

      // Enforce server-side agent settings, daily cap, and match threshold (ignore any client overrides)
      const settings =
        typeof context?.getAgentSettings === "function"
          ? await context.getAgentSettings(uid)
          : await agentSettingsService.getSettings(uid);
      if (settings?.permissions?.prepare_applications === "DISABLED") {
        const err = new Error("Application preparation is disabled in Autonomous Agent Settings.");
        err.statusCode = 403;
        err.code = "POLICY_PERMISSION_DISABLED";
        throw err;
      }

      const maxPerDay = Number.isFinite(Number(settings?.maxApplicationsPerDay))
        ? Number(settings.maxApplicationsPerDay)
        : 5;
      const dailyCount =
        typeof context?.getDailyApplicationCount === "function"
          ? await context.getDailyApplicationCount(uid)
          : await countUserApplicationsToday({ userId: uid });
      if (Number(dailyCount) >= maxPerDay) {
        const err = new Error(`Daily application limit (${maxPerDay}) reached.`);
        err.statusCode = 429;
        err.code = "DAILY_APPLICATION_LIMIT_REACHED";
        throw err;
      }

      const handoffMatch = context?.handoff?.matchedJob;
      if (handoffMatch) {
        if (handoffMatch.eligible === false || handoffMatch.status === "insufficient_user_profile") {
          const err = new Error("Selected job is not eligible based on verified candidate profile.");
          err.statusCode = 422;
          err.code = "JOB_NOT_ELIGIBLE";
          throw err;
        }
        if (
          settings?.autonomyLevel === "autonomous" &&
          Number.isFinite(settings?.minMatchScore) &&
          Number.isFinite(handoffMatch.score) &&
          handoffMatch.score < settings.minMatchScore
        ) {
          const err = new Error(
            `Job match score (${handoffMatch.score}%) is below minimum required threshold (${settings.minMatchScore}%).`
          );
          err.statusCode = 422;
          err.code = "MATCH_THRESHOLD_NOT_MET";
          throw err;
        }
      }

      const rawJob = safeArgs.job && typeof safeArgs.job === "object"
        ? (() => {
            const cleanJob = { ...safeArgs.job };
            delete cleanJob.matchScore;
            delete cleanJob.score;
            return cleanJob;
          })()
        : {
            id: safeArgs.jobId || "job-" + Date.now(),
            title: safeArgs.jobTitle || safeArgs.title || "Target Role",
            company: safeArgs.company || "Company",
            location: safeArgs.location || "Remote",
            description: safeArgs.jobDescription || safeArgs.description || `Opportunity for ${safeArgs.jobTitle || "role"}.`,
          };

      const applicationDraft = await jobApplicationService.prepareApplication(
        {
          userId: uid,
          job: rawJob,
          ...(safeArgs.resumeId ? { resumeId: safeArgs.resumeId } : {}),
        },
        {
          getCareerContext: context?.getCareerContext,
        }
      );

      return {
        status: "ready_for_review",
        message: "Application package drafted and ready for your review. Human approval required before submission.",
        requiresApproval: true,
        application: applicationDraft,
      };
    },
  },

  // 8. Application Tracking
  {
    id: "application_tracking",
    name: "List Tracked Applications",
    description: "Retrieves user's submitted and in-progress job application statuses.",
    owningAgent: AGENTS.APPLICATION,
    sideEffect: "read_only",
    timeoutMs: 8000,
    async execute({ userId }) {
      const uid = sanitizeUserId(userId);
      return await jobTrackingService.listApplications({ userId: uid });
    },
  },

  // 9. Learning Resources
  {
    id: "learning_resources",
    name: "Get Learning Resources",
    description: "Curates validated documentation, practice sets, and tutorials for a specific skill.",
    owningAgent: AGENTS.LEARNING,
    sideEffect: "read_only",
    timeoutMs: 8000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);

      // Upstream career_intelligence handoff provides explicit skillGaps[]
      if (Array.isArray(args.skillGaps)) {
        const gaps = Array.from(
          new Set(args.skillGaps.map((s) => String(s || "").trim()).filter(Boolean))
        ).slice(0, 5);

        if (gaps.length > 0) {
          const perSkillLimit = Math.min(Number(args.limit) || 3, 5);
          const plan = learningResourceService.getResourcesForPlan(
            gaps.map((g) => ({ skill: g })),
            { limitPerSkill: perSkillLimit }
          );
          const combined = [];
          for (const item of plan) {
            for (const r of item.resources || []) {
              if (combined.length < 8) combined.push(r);
            }
          }
          return {
            skill: gaps[0],
            skills: gaps,
            usedTargetRoleFallback: false,
            resourcesCount: combined.length,
            resources: combined,
            plan,
          };
        }

        // Only fall back to targetRole when verified gap list is genuinely empty
        const targetRole =
          args.fallbackToTargetRole && typeof args.targetRole === "string"
            ? args.targetRole.trim()
            : "";
        if (!targetRole) {
          return {
            skill: null,
            skills: [],
            usedTargetRoleFallback: false,
            resourcesCount: 0,
            resources: [],
            message: "No verified skill gaps or target role available to recommend learning resources.",
          };
        }

        const fallbackResources = learningResourceService.getResources({
          skill: targetRole,
          level: args.level,
          limit: args.limit || 5,
        });
        return {
          skill: targetRole,
          skills: [targetRole],
          usedTargetRoleFallback: true,
          resourcesCount: fallbackResources?.length || 0,
          resources: (fallbackResources || []).slice(0, 5),
        };
      }

      const skill = String(args.skill || args.topic || "").trim();
      if (!skill) {
        const err = new Error("skill is required for learning resources.");
        err.statusCode = 400;
        throw err;
      }

      const resources = learningResourceService.getResources({
        skill,
        level: args.level,
        limit: args.limit || 5,
      });

      return {
        skill,
        resourcesCount: resources?.length || 0,
        resources: (resources || []).slice(0, 5),
      };
    },
  },

  // 10. YouTube Lesson Synthesis
  {
    id: "youtube_transcribe",
    name: "Synthesize YouTube Video Lesson",
    description: "Extracts video transcript and synthesizes key conceptual takeaways.",
    owningAgent: AGENTS.LEARNING,
    sideEffect: "read_only",
    timeoutMs: 15000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      const url = String(args.url || args.videoUrl || "").trim();
      if (!url) {
        const err = new Error("url is required for YouTube lesson synthesis.");
        err.statusCode = 400;
        throw err;
      }

      return await transcriptService.getTranscript({
        url,
        language: args.language || null,
      });
    },
  },

  // 11. Practice Questions
  {
    id: "practice_questions",
    name: "Generate Practice Questions",
    description: "Generates multiple-choice aptitude, technical, or verbal practice questions.",
    owningAgent: AGENTS.CAREER,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      return await practiceQuestionService.generate({
        userId: uid,
        topic: args.topic || "JavaScript",
        type: args.type || "technical",
        difficulty: args.difficulty || "medium",
        count: Math.min(Number(args.count) || 3, 5),
      });
    },
  },

  // 12. Coding Challenges
  {
    id: "coding_challenges",
    name: "Fetch Coding Challenges",
    description: "Loads algorithmic coding challenges with test cases for interview preparation.",
    owningAgent: AGENTS.CODING,
    sideEffect: "read_only",
    timeoutMs: 8000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      if (args.adaptive || (!args.topic && !args.difficulty)) {
        const adaptive = await codingProblemSelectionService.getAdaptiveProblem({
          userId,
          targetRole: args.targetRole || null,
          preferredLanguage: args.language || null,
        });
        if (adaptive) {
          return [adaptive];
        }
      }
      return await codingProblemService.getProblems({
        difficulty: args.difficulty || "medium",
        topic: args.topic || args.tag || "",
      });
    },
  },

  // 13. Interview Questions
  {
    id: "interview_questions",
    name: "Generate Interview Questions",
    description: "Generates role-calibrated technical or behavioral interview questions.",
    owningAgent: AGENTS.INTERVIEW,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      const role = String(args.role || "Software Engineer").trim();
      const count = Math.min(Number(args.count) || 3, 5);
      const type = String(args.type || "technical").toLowerCase().trim();
      const difficulty = String(args.difficulty || "medium").toLowerCase().trim();

      const questions = getCuratedInterviewQuestions({
        type: ["technical", "behavioral", "hr", "mixed"].includes(type) ? type : "technical",
        targetRole: role,
        difficulty: ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium",
        count,
        weakSkills: Array.isArray(args.weakSkills) ? args.weakSkills : [],
      });

      return {
        role,
        count: questions.length,
        questions: questions.map((q) => ({
          questionId: q.questionId,
          question: q.question,
          category: q.category,
          difficulty: q.difficulty,
          expectedTopics: q.expectedTopics || [],
        })),
      };
    },
  },

  // 14. Communication Coach
  {
    id: "communication_coach",
    name: "Communication Coaching Turn",
    description: "Conducts conversational coaching with grammar, fluency, and filler word detection.",
    owningAgent: AGENTS.COMMUNICATION,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const message = String(args.message || args.text || "").trim();
      if (!message) {
        const err = new Error("message is required for communication coaching.");
        err.statusCode = 400;
        throw err;
      }

      return await communicationService.respond({
        userId: uid,
        sessionId: args.sessionId || null,
        message,
        mode: args.mode || "casual",
      });
    },
  },

  // 15. LinkedIn Analysis
  {
    id: "linkedin_analysis",
    name: "Analyze LinkedIn Profile",
    description: "Audits a LinkedIn profile URL for headline, experience, and keyword strength.",
    owningAgent: AGENTS.PROFILE_INTELLIGENCE,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const url = String(args.url || "").trim();
      if (!url) {
        const err = new Error("url is required for LinkedIn analysis.");
        err.statusCode = 400;
        throw err;
      }

      return await linkedInAnalyzerService.analyzeProfile(url, { userId: uid });
    },
  },

  // 16. GitHub Analysis
  {
    id: "github_analysis",
    name: "Analyze GitHub Profile",
    description: "Audits a GitHub account or URL for repository activity and verified technical skills.",
    owningAgent: AGENTS.PROFILE_INTELLIGENCE,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const username = String(args.username || args.url || "").trim();
      if (!username) {
        const err = new Error("username or url is required for GitHub analysis.");
        err.statusCode = 400;
        throw err;
      }

      return await githubAnalyzerService.analyzeUser(username, { userId: uid });
    },
  },

  // 17. Portfolio Analysis
  {
    id: "portfolio_analysis",
    name: "Analyze Portfolio Site",
    description: "Audits a personal portfolio URL for project showcases and technical presentation.",
    owningAgent: AGENTS.PROFILE_INTELLIGENCE,
    sideEffect: "read_only",
    timeoutMs: 12000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const url = String(args.url || "").trim();
      if (!url) {
        const err = new Error("url is required for portfolio analysis.");
        err.statusCode = 400;
        throw err;
      }

      return await portfolioAnalyzerService.analyzeUrl(url, { userId: uid });
    },
  },

  // 18. RAG Knowledge Retrieval
  {
    id: "rag_retrieval",
    name: "Retrieve Knowledge Context",
    description: "Queries indexed vector stores for relevant resume or learning chunks.",
    owningAgent: AGENTS.GENERAL_ASSISTANT,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const question = String(args.question || args.query || "").trim();
      if (!question) {
        return { sources: [] };
      }

      return await RAG.retrieve({
        question,
        userId: uid,
        documentType: args.documentType || "resume",
        topK: Math.min(Number(args.topK) || 4, 8),
      });
    },
  },
];

const PHASE19_TOOLS = [
  // 19. Navigation Preferences
  {
    id: "navigation_preferences",
    name: "Manage Navigation Preferences",
    description: "Reads, updates, or resets personalized UI navigation preferences (hiddenItems, orderedItems).",
    owningAgent: AGENTS.UI_PREFERENCE,
    sideEffect: "read_only",
    timeoutMs: 5000,
    async execute({ userId, args = {}, context = {} }) {
      const uid = sanitizeUserId(userId);
      const prompt = String(args.prompt || args.query || args.text || context.userMessage || "").trim();
      let action = args.action;

      if (!action && prompt) {
        if (/\b(?:reset|show all)\b/i.test(prompt)) {
          action = "reset";
        } else if (/\bhide\b/i.test(prompt)) {
          action = "hide";
        } else if (/\b(?:show|unhide)\b/i.test(prompt)) {
          action = "show";
        } else if (/\bmove\b/i.test(prompt) || /\breorder\b/i.test(prompt)) {
          action = "reorder";
        } else {
          action = "get";
        }
      } else if (!action) {
        if (args.hiddenItems || args.orderedItems) {
          action = "update";
        } else {
          action = "get";
        }
      }

      if (action === "reset") {
        const pref = await navigationPreferenceService.resetPreferences(uid);
        return {
          action: "reset",
          preferences: pref,
          uiAction: { type: "NAV_RESET", payload: { hiddenItems: [], orderedItems: pref.orderedItems } },
        };
      }

      if (action === "hide") {
        let itemKey = resolveNavKey(args.item || args.target);
        if (!itemKey && prompt) {
          const match = prompt.match(/\bhide\s+(?:the\s+|my\s+)?([a-z0-9\s-]+?)(?:\s+(?:from|in|on)\s+(?:the\s+|my\s+)?(?:sidebar|navigation|nav)|$)/i);
          if (match) itemKey = resolveNavKey(match[1]);
        }
        if (!itemKey) {
          throw new Error("Could not determine which navigation item to hide.");
        }
        const existing = await navigationPreferenceService.getPreferences(uid);
        const newHidden = Array.from(new Set([...(existing.hiddenItems || []), itemKey]));
        const pref = await navigationPreferenceService.updatePreferences(uid, {
          hiddenItems: newHidden,
          orderedItems: existing.orderedItems,
        });
        return {
          action: "hide",
          item: itemKey,
          preferences: pref,
          uiAction: {
            type: "NAV_HIDE",
            payload: { item: itemKey, hiddenItems: pref.hiddenItems, orderedItems: pref.orderedItems },
          },
        };
      }

      if (action === "show" || action === "unhide") {
        let itemKey = resolveNavKey(args.item || args.target);
        if (!itemKey && prompt) {
          const match = prompt.match(/\b(?:show|unhide)\s+(?:the\s+|my\s+)?([a-z0-9\s-]+?)(?:\s+(?:in|on|to)\s+(?:the\s+|my\s+)?(?:sidebar|navigation|nav)|$)/i);
          if (match) itemKey = resolveNavKey(match[1]);
        }
        if (!itemKey) {
          throw new Error("Could not determine which navigation item to show.");
        }
        const existing = await navigationPreferenceService.getPreferences(uid);
        const newHidden = (existing.hiddenItems || []).filter((k) => k !== itemKey);
        const pref = await navigationPreferenceService.updatePreferences(uid, {
          hiddenItems: newHidden,
          orderedItems: existing.orderedItems,
        });
        return {
          action: "show",
          item: itemKey,
          preferences: pref,
          uiAction: {
            type: "NAV_SHOW",
            payload: { item: itemKey, hiddenItems: pref.hiddenItems, orderedItems: pref.orderedItems },
          },
        };
      }

      if (action === "reorder") {
        const existing = await navigationPreferenceService.getPreferences(uid);
        let items = [...(existing.orderedItems || CANONICAL_NAV_ITEMS)];

        if (Array.isArray(args.orderedItems)) {
          items = args.orderedItems;
        } else if (prompt) {
          const topMatch = prompt.match(/\bmove\s+([a-z0-9\s-]+?)\s+(?:to\s+(?:the\s+)?top)\b/i);
          const aboveMatch = prompt.match(/\bmove\s+([a-z0-9\s-]+?)\s+(?:above|before)\s+([a-z0-9\s-]+)\b/i);
          const belowMatch = prompt.match(/\bmove\s+([a-z0-9\s-]+?)\s+(?:below|after)\s+([a-z0-9\s-]+)\b/i);
          if (topMatch) {
            const itemA = resolveNavKey(topMatch[1]);
            if (itemA) {
              items = items.filter((k) => k !== itemA);
              items.unshift(itemA);
            }
          } else if (aboveMatch) {
            const itemA = resolveNavKey(aboveMatch[1]);
            const itemB = resolveNavKey(aboveMatch[2]);
            if (itemA && itemB && itemA !== itemB) {
              items = items.filter((k) => k !== itemA);
              const idxB = items.indexOf(itemB);
              if (idxB !== -1) {
                items.splice(idxB, 0, itemA);
              } else {
                items.unshift(itemA);
              }
            }
          } else if (belowMatch) {
            const itemA = resolveNavKey(belowMatch[1]);
            const itemB = resolveNavKey(belowMatch[2]);
            if (itemA && itemB && itemA !== itemB) {
              items = items.filter((k) => k !== itemA);
              const idxB = items.indexOf(itemB);
              if (idxB !== -1) {
                items.splice(idxB + 1, 0, itemA);
              } else {
                items.push(itemA);
              }
            }
          }
        }

        const pref = await navigationPreferenceService.updatePreferences(uid, {
          hiddenItems: existing.hiddenItems,
          orderedItems: items,
        });
        return {
          action: "reorder",
          preferences: pref,
          uiAction: {
            type: "NAV_REORDER",
            payload: { hiddenItems: pref.hiddenItems, orderedItems: pref.orderedItems },
          },
        };
      }

      if (action === "update" || args.hiddenItems || args.orderedItems) {
        const pref = await navigationPreferenceService.updatePreferences(uid, {
          hiddenItems: args.hiddenItems,
          orderedItems: args.orderedItems,
        });
        return {
          action: "update",
          preferences: pref,
          uiAction: {
            type: "NAV_REORDER",
            payload: { hiddenItems: pref.hiddenItems, orderedItems: pref.orderedItems },
          },
        };
      }

      const pref = await navigationPreferenceService.getPreferences(uid);
      return { action: "get", preferences: pref };
    },
  },

  // 20. Page Navigation
  {
    id: "page_navigation",
    name: "Generate Page Navigation",
    description: "Validates and outputs a typed, structured navigation action to open an allowlisted platform page.",
    owningAgent: AGENTS.UI_PREFERENCE,
    sideEffect: "read_only",
    timeoutMs: 5000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      const targetRaw = String(args.page || args.target || args.query || args.path || "").toLowerCase().trim();

      const ROUTE_MAP = {
        "job applications": { path: "/job-tracker", title: "Job Applications", key: "job-tracker" },
        "job application": { path: "/job-tracker", title: "Job Applications", key: "job-tracker" },
        applications: { path: "/job-tracker", title: "Job Applications", key: "job-tracker" },
        "my applications": { path: "/job-tracker", title: "Job Applications", key: "job-tracker" },
        "career command center": { path: "/command-center", title: "Career Command Center", key: "command-center" },
        "command center": { path: "/command-center", title: "Career Command Center", key: "command-center" },
        "automations": { path: "/automations", title: "Automations", key: "automations" },
        "automation": { path: "/automations", title: "Automations", key: "automations" },
        "scheduled tasks": { path: "/automations", title: "Automations", key: "automations" },
        "scheduled reminders": { path: "/automations", title: "Automations", key: "automations" },
        reminders: { path: "/automations", title: "Automations", key: "automations" },
        "resume analyzer": { path: "/resume-analyzer", title: "Resume Analyzer", key: "resume-analyzer" },
        "cover letter": { path: "/cover-letter", title: "Cover Letter", key: "cover-letter" },
        "job match analyzer": { path: "/job-match-analyzer", title: "Job Match Analyzer", key: "job-match-analyzer" },
        "job match": { path: "/job-match-analyzer", title: "Job Match Analyzer", key: "job-match-analyzer" },
        "career roadmap": { path: "/career-roadmap", title: "Career Roadmap", key: "career-roadmap" },
        "mock interview studio": { path: "/interview-prep", title: "Mock Interview Studio", key: "interview-prep" },
        "interview studio": { path: "/interview-prep", title: "Mock Interview Studio", key: "interview-prep" },
        "interview preparation": { path: "/interview-prep", title: "Interview Prep", key: "interview-prep" },
        "interview prep": { path: "/interview-prep", title: "Interview Prep", key: "interview-prep" },
        "learning hub": { path: "/learning", title: "Learning Hub", key: "learning" },
        "youtube learning": { path: "/youtube-learning", title: "YouTube Learning", key: "youtube-learning" },
        "ai tutor": { path: "/ai-tutor", title: "AI Tutor", key: "ai-tutor" },
        "practice center": { path: "/practice", title: "Practice Center", key: "practice" },
        "coding platform": { path: "/coding", title: "Coding Platform", key: "coding" },
        "coding practice": { path: "/coding", title: "Coding Platform", key: "coding" },
        "skill progress": { path: "/skill-progress", title: "Skill Progress", key: "skill-progress" },
        "communication coach": { path: "/communication", title: "Communication Coach", key: "communication" },
        "communication practice": { path: "/communication", title: "Communication & English", key: "communication" },
        communication: { path: "/communication", title: "Communication & English", key: "communication" },
        "profile analyzer": { path: "/profile-analyzer", title: "Profile Analyzer", key: "profile-analyzer" },
        "ai assistant": { path: "/ai-assistant", title: "AI Assistant", key: "ai-assistant" },
        "job tracker": { path: "/job-tracker", title: "Job Tracker", key: "job-tracker" },
        dashboard: { path: "/dashboard", title: "Dashboard", key: "dashboard" },
        home: { path: "/dashboard", title: "Dashboard", key: "dashboard" },
        assistant: { path: "/ai-assistant", title: "AI Assistant", key: "ai-assistant" },
        resume: { path: "/resume-analyzer", title: "Resume Analyzer", key: "resume-analyzer" },
        jobs: { path: "/job-tracker", title: "Job Tracker", key: "job-tracker" },
        roadmap: { path: "/career-roadmap", title: "Career Roadmap", key: "career-roadmap" },
        interview: { path: "/interview-prep", title: "Interview Prep", key: "interview-prep" },
        learning: { path: "/learning", title: "Learning Hub", key: "learning" },
        youtube: { path: "/youtube-learning", title: "YouTube Learning", key: "youtube-learning" },
        tutor: { path: "/ai-tutor", title: "AI Tutor", key: "ai-tutor" },
        practice: { path: "/practice", title: "Practice Center", key: "practice" },
        coding: { path: "/coding", title: "Coding Platform", key: "coding" },
        skills: { path: "/skill-progress", title: "Skill Progress", key: "skill-progress" },
        profile: { path: "/profile-analyzer", title: "Profile Analyzer", key: "profile-analyzer" },
        analytics: { path: "/analytics", title: "Analytics", key: "analytics" },
        settings: { path: "/settings", title: "Settings", key: "settings" },
      };

      const sortedKeys = Object.keys(ROUTE_MAP).sort((a, b) => b.length - a.length);
      let matched = null;
      for (const alias of sortedKeys) {
        if (targetRaw.includes(alias)) {
          matched = ROUTE_MAP[alias];
          break;
        }
      }

      if (!matched) {
        matched = ROUTE_MAP.dashboard;
      }

      return {
        navigated: true,
        page: matched.key,
        path: matched.path,
        title: matched.title,
        uiAction: {
          type: "PAGE_OPEN",
          payload: { page: matched.key, path: matched.path, title: matched.title },
        },
      };
    },
  },

  // 21. Notification Create
  {
    id: "notification_create",
    name: "Create Notification or Reminder",
    description: "Creates and schedules an in-app or reminder notification.",
    owningAgent: AGENTS.NOTIFICATION,
    sideEffect: "draft_creation",
    timeoutMs: 6000,
    async execute({ userId, args = {}, context = {} }) {
      const uid = sanitizeUserId(userId);
      const prompt = String(args.prompt || args.query || args.text || context.userMessage || "").trim();
      const parsed = prompt ? parseScheduleFromPrompt(prompt) : {};

      const title = args.title || "Career Reminder";
      const message = args.message || args.text || args.prompt || "Check your career goals and progress.";
      const scheduledFor = args.scheduledFor || parsed.scheduledFor || (args.delayMinutes ? new Date(Date.now() + args.delayMinutes * 60000) : null);
      const recurring = args.recurring || parsed.recurring;

      const notif = await notificationService.createNotification(uid, {
        type: args.type || "reminder",
        title,
        message,
        channel: args.channel || "in_app",
        scheduledFor,
        recurring,
        metadata: args.metadata || {},
      });
      return {
        created: true,
        notification: notif,
        notificationId: notif._id ? notif._id.toString() : notif.id,
        title: notif.title,
        message: notif.message,
        scheduledFor: notif.scheduledFor,
        recurring: notif.recurring,
      };
    },
  },

  // 22. Notification List
  {
    id: "notification_list",
    name: "List Notifications",
    description: "Lists active and scheduled notifications for the user.",
    owningAgent: AGENTS.NOTIFICATION,
    sideEffect: "read_only",
    timeoutMs: 5000,
    async execute({ userId, args = {} }) {
      const uid = sanitizeUserId(userId);
      const result = await notificationService.listNotifications(uid, {
        unreadOnly: Boolean(args.unreadOnly),
        limit: args.limit || 10,
      });
      const unreadCount = await notificationService.getUnreadCount(uid);
      return {
        count: result.notifications.length,
        total: result.total,
        unreadCount,
        notifications: result.notifications,
      };
    },
  },

  // 23. Notification Cancel
  {
    id: "notification_cancel",
    name: "Cancel Notification",
    description: "Cancels or deletes a notification or scheduled reminder.",
    owningAgent: AGENTS.NOTIFICATION,
    sideEffect: "draft_creation",
    timeoutMs: 5000,
    async execute({ userId, args = {}, context = {} }) {
      const uid = sanitizeUserId(userId);
      let targetId = args.id || args.notificationId;

      if (!targetId) {
        const prompt = String(args.prompt || args.query || args.keyword || args.text || context.userMessage || "").toLowerCase();
        const activeList = await notificationService.listNotifications(uid, { limit: 20 });
        const items = activeList.notifications || [];

        if (items.length === 0) {
          return { cancelled: false, message: "No active notifications found to cancel." };
        }

        let found = null;
        if (prompt) {
          const keywords = prompt
            .replace(/\b(?:cancel|delete|remove|clear|my|the|reminder|notification)\b/gi, "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);

          if (keywords.length > 0) {
            found = items.find((item) => {
              const fullText = `${item.title} ${item.message} ${item.recurring?.frequency || ""}`.toLowerCase();
              return keywords.some((kw) => fullText.includes(kw));
            });
          }
        }

        if (!found && items.length > 0) {
          found = items[0];
        }

        if (found) {
          targetId = found._id.toString();
        } else {
          throw new Error("No matching notification found to cancel.");
        }
      }

      const deleted = await notificationService.deleteNotification(uid, targetId);
      return { cancelled: deleted, notificationId: targetId };
    },
  },

  // 24. Career Web Search
  {
    id: "career_web_search",
    name: "Search Career Web",
    description: "Searches the live web for career, compensation, and industry intelligence with SSRF protection.",
    owningAgent: AGENTS.RESEARCH,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      const query = String(args.query || args.topic || "tech careers").trim();
      return await careerResearchService.searchWeb(query, { maxResults: args.limit || 5 });
    },
  },

  // 25. Company Research
  {
    id: "company_research",
    name: "Research Company Intelligence",
    description: "Gathers verified information on company tech stacks, culture, and interview loops.",
    owningAgent: AGENTS.RESEARCH,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      const company = String(args.company || args.companyName || "Tech Company").trim();
      return await careerResearchService.researchCompany(company);
    },
  },

  // 26. Career Page Research
  {
    id: "career_page_research",
    name: "Analyze Public Career Page",
    description: "Fetches and analyzes a public career page or job listing URL with strict SSRF defense.",
    owningAgent: AGENTS.RESEARCH,
    sideEffect: "read_only",
    timeoutMs: 10000,
    async execute({ userId, args = {} }) {
      sanitizeUserId(userId);
      const url = String(args.url || "").trim();
      if (!url) {
        throw new Error("url is required for career page research.");
      }
      return await careerResearchService.researchCareerPage(url);
    },
  },

  // 27. External Page Open (Phase 19.4)
  {
    id: "external_page_open",
    name: "Open External Page Safely",
    description: "Validates an external URL with SSRF guards and prepares a typed EXTERNAL_PAGE_OPEN action for safe browsing.",
    owningAgent: AGENTS.RESEARCH,
    sideEffect: "read_only",
    timeoutMs: 5000,
    async execute({ userId, args = {}, context = {} }) {
      sanitizeUserId(userId);
      let targetUrl = String(args.url || args.target || "").trim();
      let title = String(args.title || "").trim();
      let source = String(args.source || "").trim();

      // If no explicit URL, extract from prior steps (e.g. recent research or job search)
      if (!targetUrl && Array.isArray(context.priorSteps)) {
        for (const step of context.priorSteps) {
          if (["career_web_search", "company_research"].includes(step.tool) && step.data?.results?.length > 0) {
            const first = step.data.results[0];
            targetUrl = first.url;
            title = title || first.title;
            source = source || first.source;
            break;
          } else if (step.tool === "job_search" && step.data?.jobs?.length > 0) {
            const first = step.data.jobs[0];
            targetUrl = first.redirectUrl || first.url;
            title = title || `${first.title} at ${first.company}`;
            source = source || first.company || "Adzuna";
            break;
          } else if (step.tool === "career_page_research" && step.data?.url) {
            targetUrl = step.data.url;
            title = title || "Career Page";
            source = source || "Web";
            break;
          }
        }
      }

      // If still no URL, check if prompt has an explicit URL
      if (!targetUrl) {
        const prompt = String(args.prompt || args.query || args.question || context.userMessage || "");
        const urlMatch = prompt.match(/https?:\/\/[^\s]+/i);
        if (urlMatch) {
          targetUrl = urlMatch[0];
        }
      }

      if (!targetUrl) {
        throw new Error("Could not find a valid external URL to open from recent research or command.");
      }

      // Enforce strict SSRF check on the external URL
      const { validateUrlForSSRF } = require("../services/research/careerResearch.service");
      const validated = await validateUrlForSSRF(targetUrl);

      if (!source) {
        try {
          source = validated.url.hostname.replace(/^www\./, "");
        } catch (_) {
          source = "Web Source";
        }
      }
      if (!title) {
        title = source;
      }

      return {
        validated: true,
        url: validated.url.href,
        title,
        source,
        uiAction: {
          type: "EXTERNAL_PAGE_OPEN",
          payload: {
            url: validated.url.href,
            title,
            source,
          },
        },
      };
    },
  },
];

class ToolRegistry {
  constructor(tools = [...TOOL_DEFINITIONS, ...PHASE19_TOOLS]) {
    this.tools = new Map();
    for (const tool of tools) {
      this.register(tool);
    }
  }

  register(tool) {
    const fn = tool?.execute || tool?.handler;
    if (!tool || !tool.id || !tool.name || typeof fn !== "function") {
      throw new Error("Tool definition must include 'id', 'name', and an executable function ('execute' or 'handler').");
    }
    const safeTimeout = Math.min(Number(tool.timeoutMs) || 8000, 10000);
    const normalized = {
      ...tool,
      timeoutMs: safeTimeout,
      requiresApproval: Boolean(tool.requiresApproval),
      execute: fn,
      handler: fn,
    };
    this.tools.set(tool.id, Object.freeze(normalized));
  }

  get(toolId) {
    return this.tools.get(toolId) || null;
  }

  list(options = {}) {
    if (options && options.all) {
      return Array.from(this.tools.values());
    }
    // Return canonical 18 tools by default for backward compatibility
    return Array.from(this.tools.values()).filter((t) =>
      TOOL_DEFINITIONS.some((c) => c.id === t.id)
    );
  }

  async executeTool(toolId, { userId, args = {}, context = {} }) {
    if (!userId) {
      const err = new Error("userId is required to execute tools.");
      err.statusCode = 401;
      err.code = "UNAUTHORIZED";
      throw err;
    }

    const tool = this.get(toolId);
    if (!tool) {
      const err = new Error(`Tool '${toolId}' is not registered in the canonical tool registry.`);
      err.statusCode = 400;
      err.code = "UNAUTHORIZED_TOOL";
      throw err;
    }

    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        const err = new Error(`Tool '${toolId}' timed out after ${tool.timeoutMs || 10000}ms.`);
        err.statusCode = 504;
        err.code = "TOOL_TIMEOUT";
        reject(err);
      }, tool.timeoutMs || 10000);
    });

    return await Promise.race([
      tool.execute({ userId, args, context }),
      timeoutPromise,
    ]);
  }
}

const TOOLS = Object.freeze({
  CAREER_CONTEXT: "career_context",
  CAREER_INTELLIGENCE: "career_intelligence",
  RESUME_ANALYSIS: "resume_analysis",
  JOB_SEARCH: "job_search",
  JOB_MATCHING: "job_matching",
  JOB_RECOMMENDATIONS: "job_recommendations",
  APPLICATION_PREPARE: "application_prepare",
  APPLICATION_TRACKING: "application_tracking",
  LEARNING_RESOURCES: "learning_resources",
  YOUTUBE_TRANSCRIBE: "youtube_transcribe",
  PRACTICE_QUESTIONS: "practice_questions",
  CODING_CHALLENGES: "coding_challenges",
  INTERVIEW_QUESTIONS: "interview_questions",
  COMMUNICATION_COACH: "communication_coach",
  LINKEDIN_ANALYSIS: "linkedin_analysis",
  GITHUB_ANALYSIS: "github_analysis",
  PORTFOLIO_ANALYSIS: "portfolio_analysis",
  RAG_RETRIEVAL: "rag_retrieval",
  NAVIGATION_PREFERENCES: "navigation_preferences",
  PAGE_NAVIGATION: "page_navigation",
  NOTIFICATION_CREATE: "notification_create",
  NOTIFICATION_LIST: "notification_list",
  NOTIFICATION_CANCEL: "notification_cancel",
  CAREER_WEB_SEARCH: "career_web_search",
  COMPANY_RESEARCH: "company_research",
  CAREER_PAGE_RESEARCH: "career_page_research",
  EXTERNAL_PAGE_OPEN: "external_page_open",
});

const toolRegistry = new ToolRegistry();

module.exports = {
  TOOLS,
  TOOL_DEFINITIONS,
  PHASE19_TOOLS,
  ToolRegistry,
  toolRegistry,
};
