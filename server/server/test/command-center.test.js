"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  CareerAgentService,
  determineCareerLifecycle,
  resolveModuleRoute,
} = require("../services/career/careerAgent.service");
const {
  CareerIntelligenceService,
} = require("../services/career/careerIntelligence.service");
const {
  calculateFunnelFromJobs,
} = require("../repositories/job.repository");

test("Command Center - Target Role Resolution: respects priority order and preserves authentic source", async () => {
  // 1. Explicit profile targetRole takes top precedence
  const contextWithProfileTarget = {
    userId: "user-target-1",
    targetRole: "Cloud Solutions Architect",
    targetRoleSource: "profile",
    profile: {
      exists: true,
      targetRole: "Cloud Solutions Architect",
      careerGoal: "Software Engineer",
      skills: ["aws", "terraform"],
    },
    resume: { exists: true, ats: { targetRole: "Full Stack Developer" } },
    jobs: { count: 0, items: [] },
  };

  const agentService = new CareerAgentService({
    contextService: { getContext: async () => contextWithProfileTarget },
    intelligenceService: new CareerIntelligenceService(),
  });

  const snapshot1 = await agentService.getCommandCenterSnapshot("user-target-1", {
    context: contextWithProfileTarget,
  });

  assert.equal(snapshot1.targetRole, "Cloud Solutions Architect");
  assert.equal(snapshot1.targetRoleSource, "profile");

  // 2. Career Goal is used when explicit targetRole is absent
  const contextWithGoalOnly = {
    userId: "user-target-2",
    targetRole: "Machine Learning Engineer",
    targetRoleSource: "career_goal",
    profile: {
      exists: true,
      careerGoal: "Machine Learning Engineer",
      skills: ["python", "pytorch"],
    },
    resume: { exists: true, ats: { targetRole: "Data Scientist" } },
    jobs: { count: 0, items: [] },
  };

  const snapshot2 = await agentService.getCommandCenterSnapshot("user-target-2", {
    context: contextWithGoalOnly,
  });

  assert.equal(snapshot2.targetRole, "Machine Learning Engineer");
  assert.equal(snapshot2.targetRoleSource, "career_goal");

  // 3. Unconfigured target role
  const contextUnconfigured = {
    userId: "user-target-3",
    targetRole: null,
    targetRoleSource: null,
    profile: { exists: false, skills: [] },
    resume: { exists: false },
    jobs: { count: 0, items: [] },
  };

  const snapshot3 = await agentService.getCommandCenterSnapshot("user-target-3", {
    context: contextUnconfigured,
  });

  assert.equal(snapshot3.targetRole, null);
  assert.equal(snapshot3.targetRoleSource, null);
});

test("Command Center - Data Honesty: honest nulls and insufficient-data states when signals are unmeasured", async () => {
  const blankContext = {
    userId: "user-blank-1",
    targetRole: "Frontend Developer",
    targetRoleSource: "profile",
    profile: { exists: true, skills: ["javascript", "css"], careerGoal: "Frontend Developer" },
    resume: { exists: false },
    jobs: { count: 0, items: [] },
    interview: { available: false, attempts: 0, score: null },
    practice: { available: false, attempts: 0, score: null },
    communication: { available: false, attempts: 0, score: null },
    coding: { available: false, attempts: 0, score: null },
    learning: { available: false, progress: 0 },
  };

  const agentService = new CareerAgentService({
    contextService: { getContext: async () => blankContext },
    intelligenceService: new CareerIntelligenceService(),
  });

  const snapshot = await agentService.getCommandCenterSnapshot("user-blank-1", {
    context: blankContext,
  });

  // Never invent interview metrics when unperformed
  assert.equal(snapshot.interview.recentScore, null);
  assert.equal(snapshot.interview.status, "insufficient_data");
  assert.equal(snapshot.interview.totalSessions, 0);

  // Never invent communication metrics when unperformed
  assert.equal(snapshot.communication.recentScore, null);
  assert.equal(snapshot.communication.status, "insufficient_data");
  assert.equal(snapshot.communication.totalSessions, 0);

  // Never invent practice accuracy when unperformed
  assert.equal(snapshot.practice.score, null);
  assert.equal(snapshot.practice.accuracy, null);
  assert.equal(snapshot.practice.status, "insufficient_data");

  // Breakdown reflects unmeasured signals honestly
  assert.equal(snapshot.readiness.breakdown.interview, null);
  assert.equal(snapshot.readiness.breakdown.communication, null);
  assert.equal(snapshot.readiness.breakdown.practice, null);
  assert.equal(snapshot.readiness.breakdown.resume, null);
});

test("Command Center - Career Lifecycle: progression through the 7 authentic stages", () => {
  // Stage 1: ASSESS - User has no profile or no skills/resume
  const assessState = determineCareerLifecycle({
    context: {
      profile: { exists: false, skills: [] },
      targetRole: null,
      resume: { exists: false },
    },
    intelligence: { readiness: null, skillGaps: [] },
    applicationStats: { total: 0, active: 0 },
  });
  assert.equal(assessState.currentStage, "assess");
  assert.equal(assessState.stages[0].isCurrent, true);
  assert.equal(assessState.stages[0].status, "current");

  // Stage 2: PLAN - Profile + target role exists, but no learning or practice started
  const planState = determineCareerLifecycle({
    context: {
      profile: { exists: true, skills: ["javascript", "react"] },
      targetRole: "Frontend Developer",
      resume: { exists: true },
      learning: { progress: 0 },
      practice: { attempts: 0 },
    },
    intelligence: { readiness: { score: 45 }, skillGaps: [{ skill: "typescript", priority: "HIGH" }] },
    applicationStats: { total: 0, active: 0 },
  });
  assert.equal(planState.currentStage, "plan");
  assert.equal(planState.stages[0].status, "completed");
  assert.equal(planState.stages[1].status, "current");

  // Stage 3: LEARN - Plan done, active learning curriculum in progress
  const learnState = determineCareerLifecycle({
    context: {
      profile: { exists: true, skills: ["javascript", "react"] },
      targetRole: "Frontend Developer",
      resume: { exists: true },
      learning: { progress: 30 },
      practice: { attempts: 1 },
    },
    intelligence: { readiness: { score: 52 }, skillGaps: [{ skill: "typescript", priority: "HIGH" }] },
    applicationStats: { total: 0, active: 0 },
  });
  assert.equal(learnState.currentStage, "learn");
  assert.equal(learnState.stages[2].status, "current");

  // Stage 4: PRACTICE - Learning progress achieved, building volume in practice
  const practiceState = determineCareerLifecycle({
    context: {
      profile: { exists: true, skills: ["javascript", "react"] },
      targetRole: "Frontend Developer",
      resume: { exists: true },
      learning: { progress: 75 },
      practice: { attempts: 1 },
      interview: { attempts: 0 },
      communication: { attempts: 0 },
    },
    intelligence: { readiness: { score: 58 }, skillGaps: [] },
    applicationStats: { total: 0, active: 0 },
  });
  assert.equal(practiceState.currentStage, "practice");
  assert.equal(practiceState.stages[3].status, "current");

  // Stage 5: PROVE - Practice volume achieved, ready for mock interviews and communication proof
  const proveState = determineCareerLifecycle({
    context: {
      profile: { exists: true, skills: ["javascript", "react"] },
      targetRole: "Frontend Developer",
      resume: { exists: true },
      learning: { progress: 80 },
      practice: { attempts: 4 },
      interview: { attempts: 0 },
      communication: { attempts: 0 },
    },
    intelligence: { readiness: { score: 68 }, skillGaps: [] },
    applicationStats: { total: 0, active: 0 },
  });
  assert.equal(proveState.currentStage, "prove");
  assert.equal(proveState.stages[4].status, "current");

  // Stage 6: APPLY - High readiness + simulations verified + tracking applications
  const applyState = determineCareerLifecycle({
    context: {
      profile: { exists: true, skills: ["javascript", "react", "html", "css"] },
      targetRole: "Frontend Developer",
      resume: { exists: true },
      learning: { progress: 90 },
      practice: { attempts: 6 },
      interview: { attempts: 1 },
      communication: { attempts: 1 },
    },
    intelligence: { readiness: { score: 76 }, skillGaps: [] },
    applicationStats: { total: 2, active: 0, submitted: 0 },
  });
  assert.equal(applyState.currentStage, "apply");
  assert.equal(applyState.stages[5].status, "current");

  // Stage 7: IMPROVE - Active applications submitted, iterating on feedback
  const improveState = determineCareerLifecycle({
    context: {
      profile: { exists: true, skills: ["javascript", "react", "html", "css"] },
      targetRole: "Frontend Developer",
      resume: { exists: true },
      learning: { progress: 95 },
      practice: { attempts: 8 },
      interview: { attempts: 2 },
      communication: { attempts: 2 },
    },
    intelligence: { readiness: { score: 82 }, skillGaps: [] },
    applicationStats: { total: 5, active: 3, submitted: 3 },
  });
  assert.equal(improveState.currentStage, "improve");
  assert.equal(improveState.stages[6].status, "current");
});

test("Command Center - Next Best Action & Top Priorities: evidence-based recommendations with actionable routes", async () => {
  const context = {
    userId: "user-nba-1",
    targetRole: "Frontend Developer",
    targetRoleSource: "profile",
    profile: { exists: true, skills: ["javascript", "react"], careerGoal: "Frontend Developer" },
    resume: { exists: true, ats: { score: 80 } },
    jobs: { count: 1, items: [{ status: "applied", role: "Frontend Developer" }] },
    practice: {
      available: true,
      attempts: 3,
      score: 55, // low score triggers practice action
      weaknesses: [{ area: "Async Patterns", score: 45, reason: "Weak error handling in promises" }],
    },
    interview: {
      available: true,
      attempts: 1,
      score: 50,
      weaknesses: [{ area: "Problem Solving", reason: "Below target in algorithmic thinking" }],
    },
    communication: {
      available: true,
      attempts: 2,
      score: 68,
      details: { frequentCorrections: ["filler words", "like / you know"] },
    },
    learning: { available: true, progress: 40 },
  };

  const agentService = new CareerAgentService({
    contextService: { getContext: async () => context },
    intelligenceService: new CareerIntelligenceService(),
  });

  const snapshot = await agentService.getCommandCenterSnapshot("user-nba-1", { context });

  // NBA must be actionable and grounded in real evidence
  assert.ok(snapshot.nextBestAction);
  assert.ok(snapshot.nextBestAction.title);
  assert.ok(snapshot.nextBestAction.reason);
  assert.ok(snapshot.nextBestAction.action);
  assert.ok(snapshot.nextBestAction.route);
  assert.ok(["practice", "interview", "communication", "coding", "learning", "resume"].includes(snapshot.nextBestAction.module));

  // Top Priorities: Maximum 3, distinct modules, fully evidenced
  assert.ok(Array.isArray(snapshot.topPriorities));
  assert.ok(snapshot.topPriorities.length >= 1 && snapshot.topPriorities.length <= 3);

  for (const prio of snapshot.topPriorities) {
    assert.ok(prio.title, "Priority must have title");
    assert.ok(prio.reason, "Priority must have reason");
    assert.ok(prio.action, "Priority must have action");
    assert.ok(prio.route, "Priority must have route");
    assert.ok(prio.module, "Priority must have module");
  }
});

test("Command Center - Cross-Agent Intelligence: surfaces causal relationships between systems", async () => {
  const context = {
    userId: "user-cross-1",
    targetRole: "Frontend Developer",
    targetRoleSource: "profile",
    profile: { exists: true, skills: ["javascript"], careerGoal: "Frontend Developer" },
    resume: { exists: true, ats: { score: 75 } },
    jobs: { count: 0, items: [] },
    interview: {
      available: true,
      attempts: 1,
      score: 58,
      weaknesses: [{ area: "Problem Solving", reason: "Struggled with complex async state" }],
    },
    practice: {
      available: true,
      attempts: 3,
      score: 60,
      weaknesses: [{ area: "JavaScript Async", score: 50, reason: "Recurring mistakes in Promise chaining" }],
    },
    communication: {
      available: true,
      attempts: 2,
      score: 65,
      details: { frequentCorrections: ["filler words", "pauses"] },
    },
    learning: { available: true, progress: 35 },
  };

  const agentService = new CareerAgentService({
    contextService: { getContext: async () => context },
    intelligenceService: new CareerIntelligenceService(),
  });

  const snapshot = await agentService.getCommandCenterSnapshot("user-cross-1", { context });

  assert.ok(Array.isArray(snapshot.crossAgentIntelligence));
  assert.ok(snapshot.crossAgentIntelligence.length >= 2);

  // Verifies interview -> practice causality link
  const interviewLink = snapshot.crossAgentIntelligence.find(
    (c) => c.type === "interview_to_practice"
  );
  assert.ok(interviewLink);
  assert.ok(interviewLink.trigger.includes("Problem Solving"));
  assert.equal(interviewLink.route, "/practice?type=technical");

  // Verifies practice -> learning causality link
  const practiceLink = snapshot.crossAgentIntelligence.find(
    (c) => c.type === "practice_to_learning"
  );
  assert.ok(practiceLink);
  assert.ok(practiceLink.trigger.includes("JavaScript Async"));

  // Verifies communication -> fluency causality link
  const commLink = snapshot.crossAgentIntelligence.find(
    (c) => c.type === "communication_to_fluency"
  );
  assert.ok(commLink);
  assert.ok(commLink.trigger.includes("filler words"));
});

test("Command Center - Applications Aggregation: computes authentic pipeline metrics from tracked jobs", () => {
  const now = Date.now();
  const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000);
  const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000);

  const mockJobs = [
    { company: "Acme", role: "Frontend Dev", status: "Saved" },
    { company: "Stripe", role: "UI Engineer", status: "Applied", appliedDate: twoDaysAgo },
    { company: "Linear", role: "Frontend Engineer", status: "Applied", appliedDate: tenDaysAgo },
    { company: "Vercel", role: "Fullstack Eng", status: "Interview", appliedDate: twoDaysAgo },
    { company: "Google", role: "Software Eng", status: "Rejected", appliedDate: tenDaysAgo },
  ];

  const stats = calculateFunnelFromJobs(mockJobs);

  assert.equal(stats.total, 5);
  assert.equal(stats.saved, 1);
  assert.equal(stats.active, 3); // 2 Applied + 1 Interview
  assert.equal(stats.submitted, 4); // 2 Applied + 1 Interview + 1 Rejected
  assert.equal(stats.submittedThisWeek, 2); // 1 Applied + 1 Interview applied within last 7 days
  assert.equal(stats.awaitingResponse, 2); // 2 Applied
  assert.equal(stats.funnel.saved, 1);
  assert.equal(stats.funnel.applied, 2);
  assert.equal(stats.funnel.interview, 1);
  assert.equal(stats.funnel.rejected, 1);
});

test("Command Center - Route Helper: resolves correct module and encoded URL parameters", () => {
  const practiceAction = { type: "practice", topic: "React State" };
  const route1 = resolveModuleRoute(practiceAction);
  assert.equal(route1.module, "practice");
  assert.equal(route1.route, "/practice?skill=React%20State");

  const commAction = { type: "communication" };
  const route2 = resolveModuleRoute(commAction);
  assert.equal(route2.module, "communication");
  assert.equal(route2.route, "/communication");

  const interviewAction = { type: "interview" };
  const route3 = resolveModuleRoute(interviewAction);
  assert.equal(route3.module, "interview");
  assert.equal(route3.route, "/interview-prep");

  const resumeAction = { type: "resume" };
  const route4 = resolveModuleRoute(resumeAction);
  assert.equal(route4.module, "resume");
  assert.equal(route4.route, "/resume-analyzer");
});

test("Command Center - Onboarding State: provides guided setup when user has zero data", async () => {
  const newUserContext = {
    userId: "user-new-001",
    targetRole: null,
    targetRoleSource: null,
    profile: { exists: false, skills: [] },
    resume: { exists: false },
    jobs: { count: 0, items: [] },
    practice: { available: false, attempts: 0 },
    interview: { available: false, attempts: 0 },
    communication: { available: false, attempts: 0 },
    learning: { available: false, progress: 0 },
  };

  const agentService = new CareerAgentService({
    contextService: { getContext: async () => newUserContext },
    intelligenceService: new CareerIntelligenceService(),
    jobsRepo: { getApplicationStats: async () => calculateFunnelFromJobs([]) },
  });

  const snapshot = await agentService.getCommandCenterSnapshot("user-new-001", {
    context: newUserContext,
  });

  assert.equal(snapshot.hasEnoughData, false);
  assert.equal(snapshot.targetRole, null);
  assert.equal(snapshot.lifecycle.currentStage, "assess");
  assert.ok(["profile", "resume"].includes(snapshot.nextBestAction.module));
  assert.equal(snapshot.recentActivity.length, 0);
});
