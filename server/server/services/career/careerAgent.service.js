"use strict";

const mongoose = require("mongoose");

const {
  careerContextService,
} = require("./careerContext.service");

const {
  careerIntelligenceService,
} = require("./careerIntelligence.service");

const {
  jobRepository,
  calculateFunnelFromJobs,
} = require("../../repositories/job.repository");

const PracticeAttempt = require("../../models/PracticeAttempt");
const InterviewAttempt = require("../../models/InterviewAttempt");
const CommunicationAttempt = require("../../models/CommunicationAttempt");
const CodingSubmission = require("../../models/CodingSubmission");
const Job = require("../../models/Job");
const Resume = require("../../models/Resume");
const JobApplication = require("../../models/JobApplication");
const AutonomousAction = require("../../models/AutonomousAction");
const Workflow = require("../../models/Workflow");

function isModelReady(model) {
  if (!model) return false;
  if (!model.db) return true;
  return model.db.readyState === 1;
}

function scoreLevel(score) {
  if (score == null) return "insufficient_data";
  if (score >= 85) return "Strongly Ready";
  if (score >= 70) return "Job Ready";
  if (score >= 50) return "Developing";
  if (score >= 30) return "Building";
  return "Not Ready";
}

function resolveModuleRoute(action) {
  if (!action) return { module: "practice", route: "/practice" };

  const type = String(action.type || "").toLowerCase();
  const skill = action.evidence?.skill || action.topic || action.skill;

  if (type === "skill" || type === "skill_gap") {
    return {
      module: "practice",
      route: skill ? `/practice?skill=${encodeURIComponent(skill)}` : "/practice",
    };
  }

  if (type === "practice") {
    return {
      module: "practice",
      route: skill ? `/practice?skill=${encodeURIComponent(skill)}` : "/practice",
    };
  }

  if (type === "coding") {
    return {
      module: "coding",
      route: "/coding",
    };
  }

  if (type === "interview") {
    return {
      module: "interview",
      route: "/interview-prep",
    };
  }

  if (type === "communication") {
    return {
      module: "communication",
      route: "/communication",
    };
  }

  if (type === "learning") {
    return {
      module: "learning",
      route: skill ? `/learning?skill=${encodeURIComponent(skill)}` : "/learning",
    };
  }

  if (type === "resume") {
    return {
      module: "resume",
      route: "/resume-analyzer",
    };
  }

  if (type === "career_goal" || type === "profile") {
    return {
      module: "profile",
      route: "/profile",
    };
  }

  if (type === "applications" || type === "approvals") {
    return {
      module: "approvals",
      route: "/approvals",
    };
  }

  if (type === "jobs" || type === "application") {
    return {
      module: "jobs",
      route: "/jobs",
    };
  }

  return {
    module: "practice",
    route: "/practice",
  };
}

function determineCareerLifecycle({
  context,
  intelligence,
  applicationStats,
}) {
  const profile = context.profile || {};
  const skills = profile.skills || [];
  const hasTargetRole = Boolean(context.targetRole);
  const hasResume = Boolean(context.resume?.exists);
  const readinessScore = intelligence.readiness?.score;
  const practiceSessions = context.practice?.attempts || 0;
  const interviewSessions = context.interview?.attempts || 0;
  const communicationSessions = context.communication?.attempts || 0;
  const learningProgress = context.learning?.progress || 0;
  const activeApps = applicationStats?.active || 0;
  const submittedApps = applicationStats?.submitted || 0;

  // 1. ASSESS: profile established, target role set, initial skills or resume
  const assessDone = profile.exists && hasTargetRole && (skills.length > 0 || hasResume);

  // 2. PLAN: target role configured and skill gap / roadmap initiated
  const planDone = assessDone && skills.length > 0 && (intelligence.skillGaps?.length > 0 || hasTargetRole);

  // 3. LEARN: active learning curriculum in progress or completed
  const learnDone = planDone && (learningProgress >= 50 || (context.learning?.details?.completedSkills >= 1));

  // 4. PRACTICE: domain practice and coding problem sessions active
  const practiceDone = learnDone && practiceSessions >= 2;

  // 5. PROVE: capability verified in mock interviews and communication coach
  const proveDone =
    practiceDone &&
    (interviewSessions >= 1 || communicationSessions >= 1) &&
    readinessScore != null &&
    readinessScore >= 65;

  // 6. APPLY: competitive readiness, verified resume, tracking/submitting applications
  const applyDone =
    (activeApps > 0 || submittedApps > 0) &&
    readinessScore != null &&
    readinessScore >= 70;

  // 7. IMPROVE: iterating on simulation and interview outcomes
  const improveDone = applyDone && (interviewSessions >= 2 || submittedApps >= 3);

  let currentStage = "assess";
  if (!assessDone) {
    currentStage = "assess";
  } else if (!planDone || (!learningProgress && !practiceSessions)) {
    currentStage = "plan";
  } else if (!learnDone && practiceSessions < 2) {
    currentStage = "learn";
  } else if (!practiceDone) {
    currentStage = "practice";
  } else if (!proveDone) {
    currentStage = "prove";
  } else if (!applyDone) {
    currentStage = "apply";
  } else {
    currentStage = "improve";
  }

  const stageKeys = ["assess", "plan", "learn", "practice", "prove", "apply", "improve"];
  const stageLabels = {
    assess: "Assess",
    plan: "Plan",
    learn: "Learn",
    practice: "Practice",
    prove: "Prove",
    apply: "Apply",
    improve: "Improve",
  };
  const stageDescriptions = {
    assess: assessDone ? "Profile and target role configured." : "Set your target role and profile baseline.",
    plan: planDone ? "Career roadmap and skill gap analysis generated." : "Generate roadmap for target role.",
    learn: learnDone ? "Foundational learning milestones achieved." : "Work through prioritized learning modules.",
    practice: practiceDone ? "Solid practice volume and accuracy established." : "Complete targeted domain and coding practice.",
    prove: proveDone ? "Competency verified through simulations." : "Validate skills in Interview Arena and Communication Coach.",
    apply: applyDone ? "Active applications in hiring pipeline." : "Optimize ATS resume and apply to matching roles.",
    improve: improveDone ? "Continuous refinement from interview insights." : "Iterate based on simulation and interview feedback.",
  };

  const currentIndex = stageKeys.indexOf(currentStage);

  const stages = stageKeys.map((key, idx) => {
    const isDone = idx < currentIndex;
    const isCurrent = idx === currentIndex;
    return {
      key,
      label: stageLabels[key],
      status: isDone ? "completed" : isCurrent ? "current" : "upcoming",
      isDone,
      isCurrent,
      description: stageDescriptions[key],
    };
  });

  return {
    currentStage,
    stages,
  };
}

function buildTopPriorities({ intelligence, context }) {
  const priorities = [];
  const candidates = intelligence.nextBestActionEngine?.candidates || [];
  const seenModules = new Set();

  for (const candidate of candidates) {
    const { module, route } = resolveModuleRoute(candidate);
    if (!seenModules.has(module)) {
      seenModules.add(module);
      priorities.push({
        id: `0${priorities.length + 1}`,
        title: candidate.title,
        reason: candidate.reason,
        action: candidate.action,
        expectedOutcome: candidate.expectedOutcome || null,
        priority: candidate.priority || "HIGH",
        module,
        route,
      });
    }
    if (priorities.length >= 3) break;
  }

  // If fewer than 3 candidates, backfill from top actionable skill gaps
  if (priorities.length < 3) {
    const actionableGaps = (intelligence.skillGaps || []).filter(
      (g) => g.status !== "STRONG" && !priorities.some((p) => p.title.includes(g.skill))
    );

    for (const gap of actionableGaps) {
      priorities.push({
        id: `0${priorities.length + 1}`,
        title: `Close ${gap.skill} gap`,
        reason: gap.reason || `Essential competency for ${context.targetRole || "target role"}`,
        action: gap.recommendedAction || `Practice and master ${gap.skill}`,
        priority: gap.priority || "MEDIUM",
        module: "practice",
        route: `/practice?skill=${encodeURIComponent(gap.skill)}`,
      });
      if (priorities.length >= 3) break;
    }
  }

  return priorities.slice(0, 3);
}

function buildCrossAgentIntelligence({ context, intelligence }) {
  const connections = [];

  const topGap = (intelligence.skillGaps || []).find((g) => g.status !== "STRONG");
  const practiceWeakness = (context.practice?.weaknesses || [])[0];
  const interviewWeakness = (context.interview?.weaknesses || [])[0];
  const commCorrection = (context.communication?.details?.frequentCorrections || [])[0];
  const readinessScore = intelligence.readiness?.score;
  const targetRole = context.targetRole;

  // 1. Interview Weakness -> Practice Weakness -> Learning
  if (interviewWeakness) {
    connections.push({
      id: "ca-interview-practice",
      type: "interview_to_practice",
      sourceModule: "Interview Arena",
      targetModule: "Practice Center",
      trigger: `Interview weakness detected in ${interviewWeakness.area}`,
      connection: "Correlates directly with technical simulation gaps",
      recommendation: `Targeted ${interviewWeakness.area} practice questions will strengthen interview confidence`,
      action: "Practice Targeted Questions",
      route: "/practice?type=technical",
      priority: "high",
    });
  }

  // 2. Practice Weakness -> Learning Resource
  if (practiceWeakness) {
    connections.push({
      id: "ca-practice-learning",
      type: "practice_to_learning",
      sourceModule: "Practice Center",
      targetModule: "Learning Hub",
      trigger: `Practice shows lower accuracy in ${practiceWeakness.area} (${practiceWeakness.score}%)`,
      connection: "Underlying theoretical concepts need reinforcement before next test",
      recommendation: `Study curated roadmap documentation and lessons for ${practiceWeakness.area}`,
      action: "Review Learning Material",
      route: `/learning?skill=${encodeURIComponent(practiceWeakness.area)}`,
      priority: "medium",
    });
  }

  // 3. Communication Pattern -> Natural Fluency
  if (commCorrection || (context.communication?.available && context.communication.score < 75)) {
    const pattern = commCorrection || "conversational structure";
    connections.push({
      id: "ca-comm-fluency",
      type: "communication_to_fluency",
      sourceModule: "Communication Coach",
      targetModule: "Interview Arena",
      trigger: `Recurring pattern in ${pattern}`,
      connection: "Affects executive presentation clarity and interview pacing",
      recommendation: "10-minute multi-turn speaking scenario to eliminate filler patterns",
      action: "Start Speaking Session",
      route: "/communication",
      priority: "high",
    });
  }

  // 4. Skill Gap -> Target Role Fit
  if (topGap && targetRole) {
    connections.push({
      id: "ca-skillgap-readiness",
      type: "skill_to_readiness",
      sourceModule: "Skill Gap Analyzer",
      targetModule: "Career Roadmap",
      trigger: `Identified top gap in ${topGap.skill}`,
      connection: `Required competency for ${targetRole}`,
      recommendation: `Closing this single gap directly boosts role fit and ATS alignment`,
      action: "Target This Gap",
      route: `/practice?skill=${encodeURIComponent(topGap.skill)}`,
      priority: topGap.priority?.toLowerCase() === "high" ? "high" : "medium",
    });
  }

  // 5. High Readiness -> Job Opportunity
  if (readinessScore != null && readinessScore >= 70 && targetRole) {
    connections.push({
      id: "ca-readiness-application",
      type: "readiness_to_jobs",
      sourceModule: "Career Intelligence",
      targetModule: "Job Tracker",
      trigger: `Competitive Career Readiness verified (${readinessScore}%)`,
      connection: `Profile meets or exceeds threshold for ${targetRole}`,
      recommendation: "Your verified competency makes you competitive for active hiring pipelines",
      action: "Review Matching Roles",
      route: "/job-tracker",
      priority: "high",
    });
  }

  return connections.slice(0, 4);
}

class CareerAgentService {
  constructor({
    contextService = careerContextService,
    intelligenceService = careerIntelligenceService,
    jobsRepo = jobRepository,
    practiceModel = PracticeAttempt,
    interviewModel = InterviewAttempt,
    commModel = CommunicationAttempt,
    codingModel = CodingSubmission,
    jobModel = Job,
    resumeModel = Resume,
    jobAppModel = JobApplication,
    autonomousActionModel = AutonomousAction,
  } = {}) {
    this.contextService = contextService;
    this.intelligenceService = intelligenceService;
    this.jobsRepo = jobsRepo;
    this.practiceModel = practiceModel;
    this.interviewModel = interviewModel;
    this.commModel = commModel;
    this.codingModel = codingModel;
    this.jobModel = jobModel;
    this.resumeModel = resumeModel;
    this.jobAppModel = jobAppModel;
    this.autonomousActionModel = autonomousActionModel;
  }

  async getRecentActivity(userId) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !isModelReady(this.practiceModel)) {
      return [];
    }

    try {
      const [
        practiceSessions,
        interviewSessions,
        commSessions,
        codingSubmissions,
        trackedJobs,
        resumes,
        jobApps,
        autonomousActions,
      ] = await Promise.all([
        this.practiceModel.find({ userId, status: "completed" }).sort({ createdAt: -1 }).limit(5).lean().catch(() => []),
        this.interviewModel.find({ userId, status: "completed" }).sort({ createdAt: -1 }).limit(5).lean().catch(() => []),
        this.commModel.find({ userId }).sort({ createdAt: -1 }).limit(5).lean().catch(() => []),
        this.codingModel.find({ userId, status: "completed" }).populate("problemId", "title topic").sort({ createdAt: -1 }).limit(5).lean().catch(() => []),
        this.jobModel.find({ userId }).sort({ updatedAt: -1 }).limit(5).lean().catch(() => []),
        this.resumeModel.find({ userId }).sort({ createdAt: -1 }).limit(3).lean().catch(() => []),
        this.jobAppModel && isModelReady(this.jobAppModel) ? this.jobAppModel.find({ userId }).sort({ updatedAt: -1 }).limit(5).lean().catch(() => []) : [],
        this.autonomousActionModel && isModelReady(this.autonomousActionModel) ? this.autonomousActionModel.find({ userId }).sort({ updatedAt: -1 }).limit(5).lean().catch(() => []) : [],
      ]);

      const events = [];

      for (const p of practiceSessions) {
        events.push({
          id: `practice-${p._id}`,
          type: "practice",
          title: `Completed ${p.type || "Technical"} Practice`,
          description: p.topic ? `Topic: ${p.topic} • Score: ${p.score ?? 0}%` : `Score: ${p.score ?? 0}%`,
          score: p.score ?? null,
          timestamp: p.completedAt || p.createdAt,
          route: `/practice?type=${encodeURIComponent(p.type || "technical")}`,
        });
      }

      for (const i of interviewSessions) {
        events.push({
          id: `interview-${i._id}`,
          type: "interview",
          title: `Completed ${i.type || "Mock"} Interview`,
          description: `Target: ${i.targetRole || "Role"} • Score: ${i.evaluation?.overallScore ?? i.score ?? 0}%`,
          score: i.evaluation?.overallScore ?? i.score ?? null,
          timestamp: i.completedAt || i.createdAt,
          route: "/interview-prep",
        });
      }

      for (const c of commSessions) {
        events.push({
          id: `comm-${c._id}`,
          type: "communication",
          title: `Communication Coaching Session`,
          description: c.scenarioTitle ? `${c.scenarioTitle} • Fluency: ${c.averageFluency ?? c.averageOverall ?? 0}%` : `Fluency: ${c.averageFluency ?? 0}%`,
          score: c.averageOverall ?? c.averageFluency ?? null,
          timestamp: c.createdAt,
          route: "/communication",
        });
      }

      for (const cd of codingSubmissions) {
        events.push({
          id: `coding-${cd._id}`,
          type: "coding",
          title: `Solved Coding Problem: ${cd.problemId?.title || cd.title || "Challenge"}`,
          description: cd.problemId?.topic ? `Topic: ${cd.problemId.topic}` : "Coding submission evaluated",
          score: cd.score ?? null,
          timestamp: cd.createdAt,
          route: "/coding",
        });
      }

      for (const j of trackedJobs) {
        events.push({
          id: `job-${j._id}`,
          type: "job",
          title: `${j.status === "Applied" ? "Submitted Application" : `Updated Job: ${j.status}`}`,
          description: `${j.role} at ${j.company}`,
          score: null,
          timestamp: j.updatedAt || j.appliedDate || j.createdAt,
          route: "/jobs",
        });
      }

      for (const app of (jobApps || [])) {
        let title = "Prepared Job Application";
        if (app.status === "approved") title = "Approved Job Application";
        else if (app.status === "submitted") title = "Submitted Job Application";
        else if (app.status === "ready_for_review") title = "Application Prepared (Approval Required)";

        events.push({
          id: `jobapp-${app._id}`,
          type: "job",
          title,
          description: `${app.job?.title || "Role"} at ${app.job?.company || "Company"}${app.match?.score != null ? ` • Match: ${app.match.score}%` : ""}`,
          score: app.match?.score ?? null,
          timestamp: app.submittedAt || app.approvedAt || app.updatedAt || app.createdAt,
          route: app.status === "ready_for_review" ? "/approvals" : "/jobs",
        });
      }

      for (const act of (autonomousActions || [])) {
        events.push({
          id: `action-${act.actionId || act._id}`,
          type: "job",
          title: `Autonomous ${act.actionType?.replace(/_/g, " ") || "Action"}`,
          description: `Status: ${act.status} • Category: ${act.plan?.category || "Task"}`,
          score: null,
          timestamp: act.verifiedAt || act.executedAt || act.createdAt,
          route: act.actionType === "FIND_JOBS" ? "/jobs" : "/approvals",
        });
      }

      for (const r of resumes) {
        events.push({
          id: `resume-${r._id}`,
          type: "resume",
          title: "Uploaded Resume for ATS Diagnostics",
          description: r.fileName || r.title || "Resume document",
          score: r.ats?.score ?? null,
          timestamp: r.createdAt,
          route: "/resume-analyzer",
        });
      }

      events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return events.slice(0, 10);
    } catch (err) {
      console.warn("Failed to load recent activity:", err.message);
      return [];
    }
  }

  async getCommandCenterSnapshot(userId, { context: providedContext } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const context =
      providedContext || (await this.contextService.getContext(userId));

    let applicationStats = null;
    try {
      applicationStats = await this.jobsRepo.getApplicationStats(userId);
    } catch {
      applicationStats = null;
    }

    if ((!applicationStats || applicationStats.total === 0) && context.jobs?.items?.length) {
      applicationStats = calculateFunnelFromJobs(context.jobs.items);
    }

    if (!applicationStats) {
      applicationStats = calculateFunnelFromJobs([]);
    }

    const recentActivity = await this.getRecentActivity(userId);
    const intelligence = this.intelligenceService.analyze(context);

    // 2. Target role & source
    const targetRole = context.targetRole || context.careerGoal || context.profile?.careerGoal || null;
    const targetRoleSource =
      context.targetRoleSource ||
      (context.targetRole ? "profile" : context.careerGoal ? "career_goal" : null);
    const careerGoal = context.profile?.careerGoal || context.careerGoal || null;

    // 3. Readiness from existing service
    const readinessScore = intelligence.readiness?.score ?? null;
    const readinessStatus =
      readinessScore != null
        ? intelligence.readiness?.level || scoreLevel(readinessScore)
        : "insufficient_data";

    const readiness = {
      score: readinessScore,
      status: readinessStatus,
      level: readinessStatus,
      confidence: intelligence.readiness?.confidence || "low",
      reason: intelligence.readiness?.reason || "",
      breakdown: {
        roleFit: intelligence.roleFit?.[0]?.score ?? null,
        skillReadiness: intelligence.readiness?.signals?.find((s) => s.name === "skillAlignment")?.score ?? null,
        practice: context.practice?.available ? (context.practice?.score ?? null) : null,
        interview: context.interview?.available ? (context.interview?.score ?? null) : null,
        communication: context.communication?.available ? (context.communication?.score ?? null) : null,
        resume: context.resume?.exists ? (context.resume?.ats?.score ?? null) : null,
        coding: context.coding?.available ? (context.coding?.score ?? null) : null,
      },
    };

    // 4. Role Fit
    const roleFit = {
      score: intelligence.roleFit?.[0]?.score ?? null,
      status: intelligence.roleFit?.[0]?.score != null ? (intelligence.roleFit[0].score >= 70 ? "competitive" : "developing") : "insufficient_data",
      targetRole: targetRole || null,
      matchedSkills: intelligence.roleFit?.[0]?.matchedSkills || [],
      missingSkills: intelligence.roleFit?.[0]?.missingSkills || [],
    };

    // 5. Skill Gap
    const skillGap = {
      topGaps: (intelligence.skillGaps || [])
        .filter((g) => g.status !== "STRONG")
        .slice(0, 5)
        .map((g) => ({
          skill: g.skill,
          priority: g.priority,
          reason: g.reason,
          action: g.recommendedAction,
        })),
      strongestSkills: (intelligence.skillGaps || [])
        .filter((g) => g.status === "STRONG")
        .map((g) => g.skill),
      summary: intelligence.skillGapSummary || { total: 0, high: 0, medium: 0, low: 0 },
    };

    // 6. Learning
    const learningProgress = context.learning?.progress ?? 0;
    const currentLearningFocus =
      skillGap.topGaps[0]?.skill ||
      context.learning?.details?.skills?.[0]?.skill ||
      null;

    const learning = {
      status:
        learningProgress > 0
          ? "in_progress"
          : context.learning?.available
          ? "active"
          : "not_started",
      currentFocus: currentLearningFocus,
      progress: learningProgress,
      totalSkills: context.learning?.details?.totalSkills ?? 0,
      completedSkills: context.learning?.details?.completedSkills ?? 0,
      masteredSkills: context.learning?.details?.masteredSkills ?? 0,
      totalLearningHours: context.learning?.details?.totalLearningHours ?? 0,
    };

    // 7. Practice
    const practice = {
      status: context.practice?.available ? (context.practice?.trend?.direction || "steady") : "insufficient_data",
      totalSessions: context.practice?.attempts ?? 0,
      score: context.practice?.score ?? null,
      accuracy: context.practice?.details?.overall?.accuracy ?? null,
      recentPerformance: context.practice?.details?.overall || null,
      weakAreas: context.practice?.weaknesses || [],
      strengths: context.practice?.strengths || [],
    };

    // 8. Interview
    const interview = {
      status: context.interview?.available ? (context.interview?.trend?.direction || "steady") : "insufficient_data",
      totalSessions: context.interview?.attempts ?? 0,
      recentScore: context.interview?.score ?? null,
      averageScore: context.interview?.details?.overall?.score ?? null,
      weakAreas: context.interview?.weaknesses || [],
      strengths: context.interview?.strengths || [],
      dimensions: context.interview?.details?.dimensions || {
        technical: null,
        communication: null,
        confidence: null,
        relevance: null,
        problemSolving: null,
      },
    };

    // 9. Communication
    const communication = {
      status: context.communication?.available ? (context.communication?.details?.trend || "steady") : "insufficient_data",
      totalSessions: context.communication?.attempts ?? 0,
      recentScore: context.communication?.score ?? null,
      averageScore: context.communication?.details?.averageOverall ?? null,
      fluency: context.communication?.details?.averageFluency ?? null,
      clarity: context.communication?.details?.averageClarity ?? null,
      frequentCorrections: context.communication?.details?.frequentCorrections || [],
      weakAreas: context.communication?.weaknesses || [],
      strengths: context.communication?.strengths || [],
    };

    // 10. Applications
    const applications = {
      total: applicationStats.total,
      active: applicationStats.active,
      submitted: applicationStats.submitted,
      submittedThisWeek: applicationStats.submittedThisWeek,
      awaitingResponse: applicationStats.awaitingResponse,
      saved: applicationStats.saved,
      funnel: applicationStats.funnel,
    };

    // 11. Career Lifecycle
    const lifecycle = determineCareerLifecycle({
      context,
      intelligence,
      applicationStats,
    });

    // 12. Has enough data flag for first-time onboarding
    const hasEnoughData = Boolean(
      context.profile?.exists &&
      (targetRole ||
        context.practice?.available ||
        context.interview?.available ||
        context.communication?.available ||
        applicationStats.total > 0 ||
        (context.profile?.skills || []).length > 0)
    );

    let pendingApplicationsCount = 0;
    try {
      if (this.jobAppModel && isModelReady(this.jobAppModel)) {
        pendingApplicationsCount = await this.jobAppModel.countDocuments({
          userId,
          status: "ready_for_review",
        });
      }
    } catch {
      pendingApplicationsCount = 0;
    }

    // 13. Next Best Action
    let rawAction = intelligence.nextBestAction;
    if (pendingApplicationsCount > 0) {
      rawAction = {
        type: "applications",
        priority: "CRITICAL",
        title: `Review ${pendingApplicationsCount} job application${pendingApplicationsCount > 1 ? "s" : ""} prepared by CareerForge`,
        reason: `${pendingApplicationsCount} autonomous application package${pendingApplicationsCount > 1 ? "s are" : " is"} ready and awaiting your explicit approval before submission.`,
        action: "Review tailored cover letters and resume summaries in Approvals.",
        expectedOutcome: "Dispatch verified applications to hiring employers.",
        module: "approvals",
        route: "/approvals",
      };
    } else if (!hasEnoughData || (!targetRole && !context.resume?.exists)) {
      rawAction = {
        type: "career_goal",
        priority: "CRITICAL",
        title: "Set your target role and career direction",
        reason: "CareerForge needs a target role to calculate accurate role fit, skill gaps, and learning roadmaps.",
        action: "Choose your target role in Profile.",
        expectedOutcome: "Enable personalized career readiness analysis.",
      };
    }

    const { module: nextModule, route: nextRoute } = resolveModuleRoute(rawAction);
    const nextBestAction = rawAction
      ? {
          title: rawAction.title,
          reason: rawAction.reason,
          action: rawAction.action,
          priority: String(rawAction.priority || "high").toLowerCase(),
          expectedOutcome: rawAction.expectedOutcome || null,
          module: nextModule,
          route: nextRoute,
        }
      : {
          title: "Complete your Career Profile",
          reason: "Setting your target role and skills empowers the CareerForge OS to personalize recommendations.",
          action: "Add your target role and skills in Profile.",
          priority: "high",
          expectedOutcome: "Unlock comprehensive role fit and skill gap analysis.",
          module: "profile",
          route: "/profile",
        };

    // 13. Top Priorities (max 3)
    const topPriorities = buildTopPriorities({ intelligence, context });

    // 14. Cross-Agent Intelligence connections
    const crossAgentIntelligence = buildCrossAgentIntelligence({ context, intelligence });

    // 15. Current Focus
    const currentFocus = {
      title: skillGap.topGaps[0]?.skill ? `Master ${skillGap.topGaps[0].skill}` : (targetRole ? `Prepare for ${targetRole}` : "Define Career Direction"),
      supportingContext: skillGap.topGaps[0]?.skill
        ? `This is currently your highest-impact skill gap for the ${targetRole || "target"} role.`
        : "Establish your core skills to generate an individualized learning roadmap.",
      actionText: skillGap.topGaps[0]?.skill ? `Continue Learning ${skillGap.topGaps[0].skill}` : "Explore Roadmap",
      route: skillGap.topGaps[0]?.skill ? `/learning?skill=${encodeURIComponent(skillGap.topGaps[0].skill)}` : "/career-roadmap",
    };


    // 16. Profile Intelligence (Phase 15 Analyzers)
    const linkedinScore = context.linkedin?.score ?? context.linkedin?.overallScore ?? null;
    const githubScore = context.github?.score ?? context.github?.overallScore ?? null;
    const portfolioScore = context.portfolio?.score ?? context.portfolio?.overallScore ?? null;

    const availableScores = [linkedinScore, githubScore, portfolioScore].filter((s) => typeof s === "number");
    const overallProfileScore = availableScores.length > 0
      ? Math.round(availableScores.reduce((a, b) => a + b, 0) / availableScores.length)
      : null;

    const profileIntelligence = {
      overallScore: overallProfileScore,
      linkedin: context.linkedin ? {
        score: linkedinScore,
        headline: context.linkedin.headline || null,
        profileUrl: context.linkedin.profileUrl || null,
        strengths: context.linkedin.strengths || [],
        gaps: context.linkedin.gaps || context.linkedin.recommendations || [],
      } : null,
      github: context.github ? {
        score: githubScore,
        username: context.github.username || null,
        topLanguages: context.github.topLanguages || context.github.languages || [],
        strengths: context.github.strengths || [],
      } : null,
      portfolio: context.portfolio ? {
        score: portfolioScore,
        url: context.portfolio.url || null,
        strengths: context.portfolio.strengths || [],
      } : null,
    };

    // 17. Active Autonomous Workflows (Phase 17 Engine)
    let activeWorkflows = [];
    let pendingWorkflowsCount = 0;
    try {
      if (Workflow && isModelReady(Workflow)) {
        const workflows = await Workflow.find({
          userId,
          status: { $in: ["queued", "running", "awaiting_approval", "paused"] },
        })
          .sort({ updatedAt: -1 })
          .limit(5)
          .lean();

        activeWorkflows = (workflows || []).map((wf) => ({
          workflowId: wf.workflowId,
          title: wf.title,
          type: wf.type,
          status: wf.status,
          progress: wf.progress ?? 0,
          currentStepIndex: wf.currentStepIndex ?? 0,
          totalSteps: wf.steps?.length || 0,
          currentStepName: wf.steps?.[wf.currentStepIndex]?.name || (wf.status === "completed" ? "Completed" : "Executing"),
          requiresApproval: Boolean(wf.requiresApproval),
          approvalStatus: wf.approvalDetails?.status || null,
          createdAt: wf.createdAt,
          updatedAt: wf.updatedAt,
        }));

        pendingWorkflowsCount = activeWorkflows.filter(
          (w) => w.status === "awaiting_approval"
        ).length;
      }
    } catch {
      activeWorkflows = [];
      pendingWorkflowsCount = 0;
    }

    if (pendingWorkflowsCount > 0 && pendingApplicationsCount === 0) {
      rawAction = {
        type: "workflows",
        priority: "CRITICAL",
        title: `Review ${pendingWorkflowsCount} autonomous workflow step${pendingWorkflowsCount > 1 ? "s" : ""} awaiting approval`,
        reason: `${pendingWorkflowsCount} autonomous workflow step${pendingWorkflowsCount > 1 ? "s are" : " is"} paused and awaiting your explicit review before proceeding.`,
        action: "Review and approve in Command Center.",
        expectedOutcome: "Resume background workflow execution safely.",
        module: "command_center",
        route: "/command-center",
      };
    }

    return {
      version: "2.0",
      generatedAt: new Date().toISOString(),
      userId: String(userId),
      hasEnoughData,
      targetRole,
      targetRoleSource,
      careerGoal,
      readiness,
      roleFit,
      skillGap,
      learning,
      practice,
      interview,
      communication,
      applications,
      lifecycle,
      nextBestAction,
      topPriorities,
      crossAgentIntelligence,
      recentActivity,
      currentFocus,
      profileIntelligence,
      activeWorkflows,
      pendingWorkflowsCount,
    };
  }

  /**
   * Analyze the user's current career state.
   */
  async analyze(userId, { context: providedContext } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const context = providedContext || (await this.contextService.getContext(userId));
    const intelligence = this.intelligenceService.analyze(context);
    const commandCenter = await this.getCommandCenterSnapshot(userId, { context });

    return {
      agent: "career",
      version: "1.0",
      userId: String(userId),
      targetRole: context.targetRole || context.careerGoal || context.profile?.careerGoal || null,
      targetRoleSource:
        context.targetRoleSource ||
        (context.targetRole ? "profile" : context.careerGoal ? "career_goal" : null),
      goal: context.careerGoal || context.targetRole || null,
      state: {
        profileComplete: context.completeness,
        readiness: intelligence.readiness || null,
        confidence: intelligence.confidence ?? null,
      },
      career: {
        profile: context.profile,
        declaredEvidence: context.declaredEvidence || {},
        verifiedEvidence: context.verifiedEvidence || {},
        evidence: intelligence.evidence || {},
        performance: intelligence.performance || context.performance || {},
        readiness: intelligence.readiness || null,
        roleFit: intelligence.roleFit || [],
        skillGaps: intelligence.skillGaps || [],
        nextBestAction: intelligence.nextBestAction || null,
      },
      analysis: {
        roleFit: intelligence.roleFit || [],
        skillGaps: intelligence.skillGaps || [],
        topSkillGaps: (intelligence.skillGaps || [])
          .filter((gap) => gap.priority === "HIGH" || gap.priority === "MEDIUM")
          .slice(0, 5),
        strengths: intelligence.strengths || [],
        weakAreas: intelligence.weakAreas || [],
        opportunities: intelligence.opportunities || [],
      },
      nextBestAction: intelligence.nextBestAction || null,
      nextBestActionEngine: intelligence.nextBestActionEngine || null,
      evidence: intelligence.evidence || {},
      generatedAt: intelligence.generatedAt || new Date().toISOString(),
      commandCenter,
    };
  }
}

module.exports = {
  CareerAgentService,
  careerAgentService: new CareerAgentService(),
  determineCareerLifecycle,
  resolveModuleRoute,
};
