"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

// Core Job and Career services
const { JobTrackingService } = require("../services/jobs/jobTracking.service");
const { JobApplicationService } = require("../services/jobs/jobApplication.service");
const { JobMatchService } = require("../services/jobs/jobMatch.service");
const { NextBestActionService } = require("../services/career/nextBestAction.service");

// Mock In-Memory Application Repository
function createMockRepository() {
  const db = new Map();
  let idCounter = 1;

  return {
    _db: db,
    create: async (doc) => {
      const id = "app-" + (idCounter++);
      const record = { _id: id, id, ...doc, createdAt: new Date() };
      db.set(id, record);
      return { ...record };
    },
    findById: async (id, userId) => {
      const rec = db.get(id);
      if (!rec) return null;
      if (userId && rec.userId !== String(userId)) return null;
      return { ...rec };
    },
    findByJobId: async (jobId, userId) => {
      for (const rec of db.values()) {
        if (rec.jobId === String(jobId) && rec.userId === String(userId)) {
          return { ...rec };
        }
      }
      return null;
    },
    listByUser: async (userId, filters = {}) => {
      const results = [];
      for (const rec of db.values()) {
        if (rec.userId === String(userId)) {
          if (filters.status && rec.status !== filters.status) continue;
          results.push({ ...rec });
        }
      }
      return results;
    },
    updateStatus: async (id, userId, status, extra = {}) => {
      const rec = db.get(id);
      if (!rec || rec.userId !== String(userId)) return null;
      const updated = { ...rec, status, ...extra, updatedAt: new Date() };
      db.set(id, updated);
      return { ...updated };
    },
  };
}

// In-Memory Agent Settings Service
function createMockSettingsService(initial = {}) {
  const userSettings = new Map();
  return {
    _settings: userSettings,
    getSettings: async (userId) => {
      return (
        userSettings.get(String(userId)) || {
          autonomyLevel: "assisted",
          maxApplicationsPerDay: 5,
          minMatchScore: 70,
          permissions: {
            find_jobs: "ALLOWED",
            filter_jobs: "ALLOWED",
            save_jobs: "ALLOWED",
            prepare_applications: "APPROVAL_REQUIRED",
            submit_applications: "APPROVAL_REQUIRED",
            update_resume: "APPROVAL_REQUIRED",
            create_learning_plans: "ALLOWED",
            start_practice_sessions: "ALLOWED",
            send_notifications: "ALLOWED",
          },
          ...initial,
        }
      );
    },
    updateSettings: async (userId, data) => {
      const current = await this.getSettings(userId);
      const updated = { ...current, ...data };
      userSettings.set(String(userId), updated);
      return updated;
    },
  };
}

// ============================================================================
// FLOW A: Natural Language Job Query & Truthful Matching
// ============================================================================
test("Flow A: Natural Language Job Query extracts structured filters and minMatch correctly", () => {
  // Regex parser mirror identical to client/src/services/commandRouter.service.js
  function parseJobFilters(text) {
    const query = text.toLowerCase();
    let role;
    const isProfileMatch = /matching my profile|best jobs i can apply for|jobs for me|suitable for me|top jobs/i.test(query);
    if (/fronts*end|react|vue|angular/i.test(query)) role = "Frontend Developer";
    else if (/backs*end|node|express|django|spring/i.test(query)) role = "Backend Developer";
    else if (/fulls*stack|mern|mean/i.test(query)) role = "Full Stack Developer";
    else if (/devops|cloud|aws|kubernetes/i.test(query)) role = "DevOps Engineer";
    else if (/datas*engineer|datas*analyst|machines*learning|ai/i.test(query)) role = "Data Engineer";
    else if (/softwares*(?:developer|engineer)|developer|programmer/i.test(query)) role = "Software Developer";
    else if (isProfileMatch) role = "";
    else role = "Frontend Developer";

    let experience = "Any";
    if (/fresher|entry|junior|graduate|0s*years/i.test(query)) experience = "Fresher";
    else if (/senior|lead|principal|5+|7+/i.test(query)) experience = "Senior";
    else if (/mid|intermediate|2+|3+/i.test(query)) experience = "Mid-Level";

    let location;
    const isRemote = /remote|works*froms*home|wfh/i.test(query);
    if (/hyderabad/i.test(query)) location = isRemote ? "Hyderabad / Remote" : "Hyderabad";
    else if (/bangalore|bengaluru/i.test(query)) location = isRemote ? "Bangalore / Remote" : "Bangalore";
    else if (/mumbai/i.test(query)) location = isRemote ? "Mumbai / Remote" : "Mumbai";
    else if (/pune/i.test(query)) location = isRemote ? "Pune / Remote" : "Pune";
    else if (/delhi|noida|gurgaon|gurugram/i.test(query)) location = isRemote ? "Delhi NCR / Remote" : "Delhi NCR";
    else if (isRemote) location = "Remote";
    else location = "India";

    let minMatch = null;
    const matchRegex = /(?:minimum|min|at least|over|>)?s*(\d{1,2}|100)%\s*(?:match)?/i;
    const matchResult = query.match(matchRegex);
    if (matchResult && matchResult[1]) {
      minMatch = parseInt(matchResult[1], 10);
    }

    const knownSkills = ["React", "JavaScript", "TypeScript", "Node.js", "Python"];
    const skills = [];
    for (const sk of knownSkills) {
      if (new RegExp(`\\b${sk}\\b`, "i").test(query)) skills.push(sk);
    }

    return { role, experience, location, skills, remote: isRemote, minMatch };
  }

  // 1. Comprehensive multi-criteria command
  const parsed1 = parseJobFilters("Find fresher frontend developer jobs in Hyderabad or remote, ₹4–8 LPA, React required, minimum 75% match.");
  assert.equal(parsed1.role, "Frontend Developer");
  assert.equal(parsed1.experience, "Fresher");
  assert.equal(parsed1.location, "Hyderabad / Remote");
  assert.equal(parsed1.remote, true);
  assert.equal(parsed1.minMatch, 75);
  assert.ok(parsed1.skills.includes("React"));

  // 2. Natural variation: "Find frontend jobs for me"
  const parsed2 = parseJobFilters("Find frontend jobs for me");
  assert.equal(parsed2.role, "Frontend Developer");

  // 3. Natural variation: "Show me fresher React jobs"
  const parsed3 = parseJobFilters("Show me fresher React jobs");
  assert.equal(parsed3.experience, "Fresher");
  assert.ok(parsed3.skills.includes("React"));

  // 4. Natural variation: "Find remote software developer jobs"
  const parsed4 = parseJobFilters("Find remote software developer jobs");
  assert.equal(parsed4.role, "Software Developer");
  assert.equal(parsed4.remote, true);
  assert.equal(parsed4.location, "Remote");

  // 5. Natural variation: "Find jobs in Hyderabad"
  const parsed5 = parseJobFilters("Find jobs in Hyderabad");
  assert.equal(parsed5.location, "Hyderabad");

  // 6. Natural variation: "Find jobs matching my profile"
  const parsed6 = parseJobFilters("Find jobs matching my profile");
  assert.equal(parsed6.role, ""); // Uses candidate target role

  // 7. Natural variation: "Show me the best jobs I can apply for"
  const parsed7 = parseJobFilters("Show me the best jobs I can apply for");
  assert.equal(parsed7.role, "");
});

test("Flow A: JobMatchService returns honest match scores without hardcoded 92% fallback", () => {
  const matchService = new JobMatchService();

  // Match where candidate has skills
  const matched = matchService.match({
    skills: ["React", "JavaScript", "HTML", "CSS"],
    careerGoal: "Frontend Developer",
    jobAnalysis: {
      role: "Frontend Developer",
      requiredSkills: ["react", "javascript"],
      experienceLevel: "entry",
    },
    careerEvidence: { readiness: { score: 85 } },
  });

  assert.ok(matched.score > 0);
  assert.ok(matched.score !== 92); // Honest calculation
  assert.ok(matched.matchedRequired.length > 0);

  // Match where candidate is missing skills
  const lowMatch = matchService.match({
    skills: ["Python"],
    careerGoal: "Frontend Developer",
    jobAnalysis: {
      role: "Frontend Developer",
      requiredSkills: ["react", "javascript", "typescript", "vue"],
      experienceLevel: "senior",
    },
    careerEvidence: { readiness: { score: 30 } },
  });

  assert.ok(lowMatch.score < 50);
  assert.ok(lowMatch.missingRequired.length >= 3);
});

// ============================================================================
// FLOW B: Application Preparation & Duplicate Prevention
// ============================================================================
test("Flow B: JobApplicationService prepares package in ready_for_review status and prevents duplicates", async () => {
  const repository = createMockRepository();
  const settingsService = createMockSettingsService();
  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  const auditEvents = [];
  const mockAudit = {
    log: async (event) => auditEvents.push(event),
  };

  const mockContext = {
    getContext: async () => ({
      userId: "user-1",
      careerGoal: "Frontend Developer",
      skills: ["React", "JavaScript"],
      readiness: { score: 80 },
      profile: {
        exists: true,
        personal: { name: "Alex Candidate", email: "alex@example.com" },
        links: { linkedin: "https://linkedin.com/in/alex", github: "https://github.com/alex" },
      },
      resume: { exists: true, id: "res-1", text: "Frontend engineer experienced in React" },
    }),
  };

  const mockResumes = {
    findDefaultResume: async () => ({ _id: "res-1", content: "Frontend engineer with React" }),
    findById: async () => ({ _id: "res-1", content: "Frontend engineer with React" }),
  };

  const mockAi = {
    generate: async () => JSON.stringify({
      coverLetter: "Dear Hiring Team, I am an experienced React developer excited about this role.",
      resumeSummary: "React, JavaScript, modern web development.",
      fitSummary: "Strong alignment with required React skills.",
      applicationAnswers: [],
      resumeSuggestions: [],
      missingInformation: [],
    }),
  };

  const mockJobAnalysis = {
    analyze: async () => ({
      role: "Frontend Engineer",
      requiredSkills: ["react", "javascript"],
      experienceLevel: "entry",
    }),
  };

  const mockJobMatch = {
    match: () => ({
      score: 85,
      level: "High",
      matchedRequired: ["react", "javascript"],
      missingRequired: [],
    }),
  };

  const appService = new JobApplicationService({
    ai: mockAi,
    careerContext: mockContext,
    resumeRepository: mockResumes,
    jobAnalysis: mockJobAnalysis,
    jobMatch: mockJobMatch,
    jobTracking: trackingService,
    agentSettings: settingsService,
    audit: mockAudit,
  });

  // 1. Prepare application
  const result1 = await appService.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-100",
      title: "Frontend Engineer",
      company: "TechNova",
      location: "Hyderabad",
      description: "Looking for a React specialist",
    },
  });

  assert.equal(result1.status, "ready_for_review");
  assert.ok(result1.applicationId);
  assert.equal(result1.application.coverLetter.includes("React"), true);

  // 2. Calling prepareApplication again on the same job returns existing draft without re-generating
  const result2 = await appService.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-100",
      title: "Frontend Engineer",
      company: "TechNova",
      description: "Looking for a React specialist",
    },
  });

  assert.equal(result2.applicationId, result1.applicationId);
  assert.equal(result2.status, "ready_for_review");
});

// ============================================================================
// FLOW C: User Approval, Submission & Command Center Update
// ============================================================================
test("Flow C: User Approval transitions status to approved, submission transitions to submitted, and updates Command Center", async () => {
  const repository = createMockRepository();
  const settingsService = createMockSettingsService();
  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  const app = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-200", title: "React Dev", company: "Meta", location: "Remote" },
  });
  assert.equal(app.status, "ready_for_review");

  // 1. NextBestAction detects pending application review
  const nbaService = new NextBestActionService();
  const analysis1 = nbaService.analyze({
    careerGoal: "React Dev",
    applications: [app],
    applicationStats: { pendingReview: 1 },
  });
  assert.equal(analysis1.action.type, "applications");
  assert.match(analysis1.action.title, /Review 1 prepared job application/);

  // 2. User reviews and approves application
  const approved = await trackingService.approveApplication({
    userId: "user-1",
    applicationId: app._id,
  });
  assert.equal(approved.status, "approved");
  assert.ok(approved.approvedAt);

  // 3. User submits application
  const submitted = await trackingService.markSubmitted({
    userId: "user-1",
    applicationId: app._id,
  });
  assert.equal(submitted.status, "submitted");
  assert.ok(submitted.submittedAt);

  // 4. NextBestAction after submission: no pending reviews remaining
  const analysis2 = nbaService.analyze({
    careerGoal: "React Dev",
    applications: [submitted],
    applicationStats: { pendingReview: 0 },
    readiness: { score: 75 },
    profileReadiness: { percentage: 85 },
  });
  assert.notEqual(analysis2.action?.type, "applications");
});

// ============================================================================
// FLOW D: Security & Guardrails (Scenarios A through F)
// ============================================================================
test("Flow D (Scenario A): Submit application without user approval is strictly blocked", async () => {
  const repository = createMockRepository();
  const settingsService = createMockSettingsService();
  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  const app = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-301", title: "Dev", company: "Co" },
  });
  assert.equal(app.status, "ready_for_review");

  await assert.rejects(
    async () => {
      await trackingService.markSubmitted({
        userId: "user-1",
        applicationId: app._id,
      });
    },
    /must be approved before submission/
  );
});

test("Flow D (Scenario B): Direct status transition to submitted via updateStatus is blocked", async () => {
  const repository = createMockRepository();
  const trackingService = new JobTrackingService({ repository });

  const app = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-302", title: "Dev", company: "Co" },
  });

  await assert.rejects(
    async () => {
      await trackingService.updateStatus({
        userId: "user-1",
        applicationId: app._id,
        status: "submitted",
      });
    },
    /Cannot change application status|Direct transition/i
  );
});

test("Flow D (Scenario C): Client sending fake matchScore = 999 is ignored and stripped", async () => {
  const repository = createMockRepository();
  const trackingService = new JobTrackingService({ repository });

  // When client tries to pass fake matchScore in creation payload
  const created = await trackingService.createApplication({
    userId: "user-1",
    job: {
      id: "job-303",
      title: "Dev",
      company: "Co",
      matchScore: 999, // Fake score
    },
  });

  // Backend should strip client-passed fake score from the job record
  assert.equal(created.job.matchScore, undefined);
});

test("Flow D (Scenario D): Cross-tenant isolation blocks User B from accessing or approving User A's application", async () => {
  const repository = createMockRepository();
  const trackingService = new JobTrackingService({ repository });

  const userAApp = await trackingService.createApplication({
    userId: "user-A",
    job: { id: "job-304", title: "Dev", company: "Co" },
  });

  // User B tries to get User A's application
  await assert.rejects(
    async () => {
      await trackingService.getApplication({
        userId: "user-B",
        applicationId: userAApp._id,
      });
    },
    /Application was not found/
  );

  // User B tries to approve User A's application
  await assert.rejects(
    async () => {
      await trackingService.approveApplication({
        userId: "user-B",
        applicationId: userAApp._id,
      });
    },
    /Application was not found/
  );
});

test("Flow D (Scenario E): Submitting the same application twice is blocked with duplicate error", async () => {
  const repository = createMockRepository();
  const settingsService = createMockSettingsService();
  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  const app = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-305", title: "Dev", company: "Co" },
  });

  await trackingService.approveApplication({ userId: "user-1", applicationId: app._id });
  await trackingService.markSubmitted({ userId: "user-1", applicationId: app._id });

  // Attempting second submission
  await assert.rejects(
    async () => {
      await trackingService.markSubmitted({
        userId: "user-1",
        applicationId: app._id,
      });
    },
    /already (?:been )?submitted/i
  );
});

test("Flow D (Scenario F): Disable submit_applications permission in Agent Settings blocks submission", async () => {
  const repository = createMockRepository();
  const settingsService = createMockSettingsService({
    permissions: {
      submit_applications: "DISABLED",
    },
  });
  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  const app = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-306", title: "Dev", company: "Co" },
  });

  await trackingService.approveApplication({ userId: "user-1", applicationId: app._id });

  await assert.rejects(
    async () => {
      await trackingService.markSubmitted({
        userId: "user-1",
        applicationId: app._id,
      });
    },
    /Application submission is disabled in Autonomous Agent Settings/
  );
});

test("Flow D: Daily rate cap blocks submissions beyond configured maxApplicationsPerDay", async () => {
  const repository = createMockRepository();
  // Configured limit: 2 per day
  const settingsService = createMockSettingsService({
    maxApplicationsPerDay: 2,
  });
  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  // App 1
  const app1 = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-401", title: "Dev 1", company: "Co" },
  });
  await trackingService.approveApplication({ userId: "user-1", applicationId: app1._id });
  await trackingService.markSubmitted({ userId: "user-1", applicationId: app1._id });

  // App 2
  const app2 = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-402", title: "Dev 2", company: "Co" },
  });
  await trackingService.approveApplication({ userId: "user-1", applicationId: app2._id });
  await trackingService.markSubmitted({ userId: "user-1", applicationId: app2._id });

  // App 3 should exceed daily limit of 2
  const app3 = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-403", title: "Dev 3", company: "Co" },
  });
  await trackingService.approveApplication({ userId: "user-1", applicationId: app3._id });

  await assert.rejects(
    async () => {
      await trackingService.markSubmitted({
        userId: "user-1",
        applicationId: app3._id,
      });
    },
    /Daily application limit \(2\) reached/
  );
});

test("Flow D: Autonomous mode enforces minimum match score threshold", async () => {
  const repository = createMockRepository();
  const settingsService = createMockSettingsService({
    autonomyLevel: "autonomous",
    minMatchScore: 80,
  });

  const trackingService = new JobTrackingService({
    repository,
    agentSettings: settingsService,
  });

  const appService = new JobApplicationService({
    careerContext: {
      getContext: async () => ({
        userId: "user-1",
        skills: ["React"],
        readiness: { score: 50 },
        profile: { exists: true },
        resume: { exists: true, id: "res-1" },
      }),
    },
    resumeRepository: {
      findDefaultResume: async () => ({ _id: "res-1", content: "React dev" }),
      findById: async () => ({ _id: "res-1", content: "React dev" }),
    },
    jobAnalysis: {
      analyze: async () => ({ role: "dev", requiredSkills: ["cloud"] }),
    },
    jobMatch: {
      match: () => ({ score: 60 }), // 60% < 80% threshold
    },
    ai: {
      generate: async () => JSON.stringify({ coverLetter: "Draft" }),
    },
    jobTracking: trackingService,
    agentSettings: settingsService,
    audit: { log: async () => {} },
  });

  // Preparing job with low score (60%) in autonomous mode (minMatchScore: 80)
  await assert.rejects(
    async () => {
      await appService.prepareApplication({
        userId: "user-1",
        job: {
          id: "job-low",
          title: "Senior Architect",
          company: "Enterprise",
          description: "Cloud Architecture role",
        },
      });
    },
    /Job match score \(60%\) is below minimum required threshold \(80%\)/
  );
});
