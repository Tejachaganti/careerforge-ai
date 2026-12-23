"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeJob, basicAnalysis } = require("../services/jobs/jobNormalization.service");
const { JobTrackingService } = require("../services/jobs/jobTracking.service");
const { JobEligibilityService } = require("../services/jobs/jobEligibility.service");
const { JobMatchService } = require("../services/jobs/jobMatch.service");
const { JobFilterService } = require("../services/jobs/jobFilter.service");

test("JobNormalization: outputs canonical normalized job shape", () => {
  const raw = {
    id: 101,
    title: "Senior Full Stack Engineer",
    description: "Looking for Node.js and React expertise with MongoDB.",
    company: { display_name: "Tech Corp" },
    location: { display_name: "Hyderabad, India" },
    redirect_url: "https://example.com/apply/101",
  };
  const normalized = normalizeJob(raw);
  assert.equal(normalized.id, "101");
  assert.equal(normalized.title, "Senior Full Stack Engineer");
  assert.equal(normalized.description, "Looking for Node.js and React expertise with MongoDB.");
  assert.equal(normalized.company, "Tech Corp");
  assert.equal(normalized.location, "Hyderabad, India");
  assert.equal(normalized.url, "https://example.com/apply/101");
  assert.equal(normalized.redirectUrl, "https://example.com/apply/101");
  assert.equal(normalized.salary, "Competitive");
  assert.equal(normalized.source, "adzuna");
});

test("JobNormalization: basicAnalysis provides truthful fallback and marks analysisMode as basic_match", () => {
  const job = {
    id: "202",
    title: "React Developer",
    description: "Frontend engineer with React, JavaScript, and CSS skills. Remote friendly.",
  };
  const analysis = basicAnalysis(job);
  assert.equal(analysis.analysisMode, "basic_match");
  assert.ok(analysis.requiredSkills.includes("react"));
  assert.ok(analysis.requiredSkills.includes("javascript"));
  assert.ok(analysis.requiredSkills.includes("css"));
  assert.equal(analysis.remote, true);
  assert.match(analysis.summary, /Basic keyword match only/);
});

test("JobTrackingService: enforces SEARCH -> REVIEW -> APPROVE -> SUBMIT workflow", async () => {
  const db = new Map();
  const repository = {
    create: async (doc) => {
      const id = "app-1";
      const record = { _id: id, ...doc };
      db.set(id, record);
      return record;
    },
    findById: async (id) => db.get(id) || null,
    findByJobId: async (jobId, userId) => {
      for (const rec of db.values()) {
        if (rec.jobId === String(jobId) && rec.userId === userId) return rec;
      }
      return null;
    },
    updateStatus: async (id, userId, status, extra = {}) => {
      const rec = db.get(id);
      if (!rec) return null;
      const updated = { ...rec, status, ...extra };
      db.set(id, updated);
      return updated;
    },
  };

  const trackingService = new JobTrackingService({ repository });

  // 1. Create application -> enters "ready_for_review"
  const created = await trackingService.createApplication({
    userId: "user-1",
    job: { id: "job-100", title: "Dev", company: "Corp", location: "Remote", url: "https://example.com" },
  });
  assert.equal(created.status, "ready_for_review");

  // 2. Cannot submit directly without approval
  await assert.rejects(
    () => trackingService.markSubmitted({ userId: "user-1", applicationId: created._id }),
    /must be approved before submission/
  );

  // 3. User explicitly approves
  const approved = await trackingService.approveApplication({ userId: "user-1", applicationId: created._id });
  assert.equal(approved.status, "approved");
  assert.ok(approved.approvedAt);

  // 4. Now submission is permitted
  const submitted = await trackingService.markSubmitted({ userId: "user-1", applicationId: created._id });
  assert.equal(submitted.status, "submitted");
  assert.ok(submitted.submittedAt);
});

test("JobTrackingService: duplicate creation is idempotent and returns existing record", async () => {
  const existingRecord = { _id: "app-dup-1", userId: "user-1", jobId: "job-dup", status: "ready_for_review" };
  const repository = {
    findByJobId: async () => existingRecord,
    create: async () => { throw new Error("Should not call create when record exists"); },
  };

  const service = new JobTrackingService({ repository });
  const result = await service.createApplication({
    userId: "user-1",
    job: { id: "job-dup", title: "Engineer" },
  });
  assert.equal(result._id, "app-dup-1");
});

test("JobFilterService: filters jobs by keywords and remote criteria accurately", () => {
  const filterService = new JobFilterService();
  const jobs = [
    { id: "1", title: "React Developer", location: "Remote", description: "React JavaScript" },
    { id: "2", title: "Java Backend", location: "New York", description: "Java Spring Boot" },
  ];

  const remoteOnly = filterService.filter({ jobs, remoteOnly: true });
  assert.equal(remoteOnly.length, 1);
  assert.equal(remoteOnly[0].id, "1");

  const javaJobs = filterService.filter({ jobs, keywords: ["java"] });
  assert.equal(javaJobs.length, 1);
  assert.equal(javaJobs[0].id, "2");
});

test("JobAnalysisService: enforces 500-token prompt budget even with large job descriptions", async () => {
  const { JobAnalysisService } = require("../services/jobs/jobAnalysis.service");
  const { assertPromptBudget } = require("../ai/utils/promptBudget");

  let calledWithTokens = 0;
  const mockAi = {
    generate: async (prompt, options = {}) => {
      const messages = [
        { role: "system", content: options.systemPrompt || "system" },
        { role: "user", content: prompt },
      ];
      calledWithTokens = assertPromptBudget(messages, 500);
      return JSON.stringify({
        role: "Senior Full Stack Engineer",
        summary: "Build scalable web applications",
        requiredSkills: ["Node.js", "React", "TypeScript"],
        preferredSkills: ["Docker", "Kubernetes"],
        technologies: ["Node.js", "React", "MongoDB"],
        experienceLevel: "3-5 years",
        education: "Bachelor's degree",
        responsibilities: ["Develop microservices"],
        employmentType: "Full-time",
        remote: true,
      });
    },
  };

  const service = new JobAnalysisService({ ai: mockAi });
  const largeDescription = "We are seeking a seasoned engineer. ".repeat(150); // ~5,400 chars!
  const result = await service.analyze({
    title: "Senior Full Stack Engineer",
    company: { display_name: "Tech Corp" },
    location: { display_name: "Remote" },
    description: largeDescription,
  });

  assert.ok(calledWithTokens <= 500, `Expected tokens <= 500, got ${calledWithTokens}`);
  assert.equal(result.role, "Senior Full Stack Engineer");
  assert.ok(result.requiredSkills.includes("Node.js"));
});

test("JobApplicationService: prepares application within 500-token prompt budget", async () => {
  const { JobApplicationService } = require("../services/jobs/jobApplication.service");
  const { assertPromptBudget } = require("../ai/utils/promptBudget");

  let calledWithTokens = 0;
  const mockAi = {
    generate: async (prompt, options = {}) => {
      const messages = [
        { role: "system", content: options.systemPrompt || "system" },
        { role: "user", content: prompt },
      ];
      calledWithTokens = assertPromptBudget(messages, 500);
      return JSON.stringify({
        fitSummary: "Strong fit based on verified React and Node.js skills.",
        resumeSuggestions: ["Highlight Node.js microservices experience."],
        coverLetter: "Dear Hiring Team,\nI am writing to apply...",
        applicationAnswers: [{ question: "Why this role?", answer: "Excited to contribute." }],
        missingInformation: [],
      });
    },
  };

  const mockCareerContext = {
    getContext: async () => ({
      profile: { exists: true, personal: { name: "Alex Developer", email: "alex@example.com" } },
      resume: { exists: true, id: "res-1" },
      careerGoal: "Full Stack Developer",
      skills: ["React", "Node.js", "JavaScript", "SQL"],
    }),
  };

  const mockResumes = {
    findById: async () => ({
      _id: "res-1",
      skills: ["React", "Node.js"],
      text: "Experienced engineer with 5 years in React and Node.js. ".repeat(60), // ~3,600 chars!
    }),
  };

  const mockJobAnalysis = {
    analyze: async () => ({
      role: "Full Stack Engineer",
      requiredSkills: ["React", "Node.js"],
      preferredSkills: ["Docker"],
      technologies: ["React", "Node.js"],
      summary: "Full stack web development",
      remote: true,
    }),
  };

  const mockJobMatch = {
    match: () => ({
      score: 85,
      matchedSkills: ["React", "Node.js"],
      missingSkills: ["Docker"],
    }),
  };

  const mockJobTracking = {
    repository: {
      findByJobId: async () => null,
    },
    createApplication: async ({ userId, job, application }) => ({
      _id: "app-test-1",
      userId,
      job,
      application,
      status: "ready_for_review",
    }),
  };

  const appService = new JobApplicationService({
    ai: mockAi,
    careerContext: mockCareerContext,
    resumes: mockResumes,
    jobAnalysis: mockJobAnalysis,
    jobMatch: mockJobMatch,
    jobTracking: mockJobTracking,
  });

  const result = await appService.prepareApplication({
    userId: "user-123",
    job: {
      id: "job-999",
      title: "Full Stack Engineer",
      company: "Acme Tech",
      location: "Remote",
      description: "Looking for skilled developers. ".repeat(100), // ~3,200 chars!
    },
  });

  assert.ok(calledWithTokens <= 500, `Expected tokens <= 500, got ${calledWithTokens}`);
  assert.equal(result.status, "ready_for_review");
  assert.ok(result.application?.coverLetter);
  assert.ok(result.application?.fitSummary);
});
