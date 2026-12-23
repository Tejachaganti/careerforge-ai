"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { JobApplicationService } = require("../services/jobs/jobApplication.service");

// Mock dependencies
function createMockEnvironment({ userSkills = ["React", "TypeScript", "Node.js"] } = {}) {
  const trackedApps = new Map();

  const mockCareerContext = {
    async getContext(userId) {
      return {
        profile: {
          exists: true,
          name: "Alex Morgan",
          personal: { name: "Alex Morgan", location: "Seattle, WA" },
          location: "Seattle, WA",
        },
        resume: {
          exists: true,
          id: "resume-alex-1",
        },
        skills: userSkills,
        careerGoal: "Senior Full Stack Engineer",
      };
    },
  };

  const mockResumes = {
    async findById(id, userId) {
      return {
        _id: id,
        userId,
        title: "Alex Morgan Resume",
        text: `Alex Morgan | Full Stack Engineer\nSkills: ${userSkills.join(", ")}\nExperience: Senior Engineer with 5+ years building scalable web systems at TechCo.`,
        parsedData: {
          skills: { allSkills: userSkills },
          experience: { estimatedYears: 5, detectedRoles: ["Senior Engineer"], highlights: ["Scaled backend throughput by 40%"] },
        },
      };
    },
  };

  const mockJobAnalysis = {
    async analyze(job) {
      return {
        skills: job.description.toLowerCase().includes("python")
          ? ["python", "django", "aws"]
          : ["react", "typescript", "node.js"],
        role: job.title,
        seniority: "Senior",
      };
    },
  };

  const mockJobMatch = {
    match({ skills, jobAnalysis }) {
      const candidateLower = skills.map((s) => s.toLowerCase());
      const jobSkills = jobAnalysis.skills || [];
      const matched = jobSkills.filter((s) => candidateLower.includes(s));
      const missing = jobSkills.filter((s) => !candidateLower.includes(s));
      return {
        score: Math.round((matched.length / (jobSkills.length || 1)) * 100),
        matchedRequired: matched,
        missingRequired: missing,
      };
    },
  };

  const mockCareerIntelligence = {
    analyze() { return {}; },
  };

  const mockTrackingRepo = {
    async findByJobId(jobId, userId) {
      return trackedApps.get(`${userId}:${jobId}`) || null;
    },
    async create(data) {
      const resolvedJobId = data.jobId || data.job?.id;
      const doc = { _id: `app-${Date.now()}-${Math.random()}`, jobId: resolvedJobId, ...data };
      trackedApps.set(`${data.userId}:${resolvedJobId}`, doc);
      return doc;
    },
    async updateApplication(id, userId, updates) {
      for (const [key, doc] of trackedApps.entries()) {
        if (doc._id === id && doc.userId === userId) {
          Object.assign(doc, updates);
          return doc;
        }
      }
      return null;
    },
  };

  const mockJobTracking = {
    repository: mockTrackingRepo,
    async createApplication(data) {
      return mockTrackingRepo.create(data);
    },
  };

  const generatedPrompts = [];
  const mockAI = {
    async generate(prompt) {
      generatedPrompts.push(prompt);
      // Simulate tailored cover letter generation based on prompt
      const isPythonJob = /python/i.test(prompt);
      const companyMatch = prompt.match(/Company:\s*([^\n]+)/);
      const company = companyMatch ? companyMatch[1].trim() : "Target Company";
      const roleMatch = prompt.match(/Role:\s*([^\n]+)/);
      const role = roleMatch ? roleMatch[1].trim() : "Target Role";

      return JSON.stringify({
        fitSummary: `Strong alignment for ${role} at ${company}.`,
        resumeSuggestions: ["Emphasize relevant projects."],
        coverLetter: `Dear Hiring Team at ${company},\n\nI am writing to express my enthusiasm for the ${role} position. ${isPythonJob ? "While expanding my backend expertise into Python" : "With strong hands-on experience in React and TypeScript"}, I look forward to contributing to ${company}.\n\nSincerely,\nAlex Morgan`,
        applicationAnswers: [],
        missingInformation: isPythonJob ? ["Practical production experience in Python"] : [],
      });
    },
  };

  const service = new JobApplicationService({
    ai: mockAI,
    careerContext: mockCareerContext,
    resumes: mockResumes,
    jobAnalysis: mockJobAnalysis,
    jobMatch: mockJobMatch,
    careerIntelligence: mockCareerIntelligence,
    jobTracking: mockJobTracking,
    agentSettings: { async getSettings() { return { permissions: { prepare_applications: "ALWAYS_ALLOW" } }; } },
  });

  return { service, generatedPrompts, trackedApps };
}

test("Scenario 1: Two different job descriptions for same user produce distinct, tailored letters", async () => {
  const { service } = createMockEnvironment();

  // Job A: Frontend Role at Acme Corp
  const appA = await service.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-acme-1",
      title: "Senior Frontend Engineer",
      company: "Acme Corp",
      location: "San Francisco, CA",
      description: "Build modern web interfaces with React and TypeScript.",
    },
  });

  // Job B: Backend/Data Role at DataForge Inc
  const appB = await service.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-dataforge-2",
      title: "Python Data Engineer",
      company: "DataForge Inc",
      location: "New York, NY",
      description: "Build streaming data pipelines and APIs with Python, Django, and AWS.",
    },
  });

  // Assert tailoring to specific companies
  assert.ok(appA.tailoredCoverLetter.includes("Acme Corp"));
  assert.ok(appA.tailoredCoverLetter.includes("Senior Frontend Engineer"));
  assert.ok(appB.tailoredCoverLetter.includes("DataForge Inc"));
  assert.ok(appB.tailoredCoverLetter.includes("Python Data Engineer"));

  // The letters must be meaningfully different
  assert.notEqual(appA.tailoredCoverLetter, appB.tailoredCoverLetter);
});

test("Scenario 2: Same job regenerated produces fresh application without returning stale cached data", async () => {
  const { service, generatedPrompts } = createMockEnvironment();

  const job = {
    id: "job-repeat-1",
    title: "Full Stack Engineer",
    company: "CloudTech",
    location: "Remote",
    description: "Full stack engineering with React and Node.js.",
  };

  // First generation
  const initial = await service.prepareApplication({ userId: "user-1", job });
  assert.equal(generatedPrompts.length, 1);

  // Without regenerate flag, returns cached record without calling AI
  const cached = await service.prepareApplication({ userId: "user-1", job });
  assert.equal(generatedPrompts.length, 1);
  assert.equal(cached.id, initial.id);

  // With regenerate: true flag, executes fresh generation and updates record
  const regenerated = await service.prepareApplication({ userId: "user-1", job, regenerate: true });
  assert.equal(generatedPrompts.length, 2);
  assert.ok(regenerated.tailoredCoverLetter.includes("CloudTech"));
});

test("Scenario 3: Job with missing/short description is safely handled with truthful context", async () => {
  const { service } = createMockEnvironment();

  // Short/minimal description
  const result = await service.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-minimal-1",
      title: "Software Engineer",
      company: "Stealth Startup",
      location: "Remote",
      description: "Looking for an engineer to join our team.",
    },
  });

  assert.ok(result.tailoredCoverLetter);
  assert.ok(result.tailoredCoverLetter.includes("Stealth Startup"));
  assert.ok(result.tailoredCoverLetter.includes("Software Engineer"));
});

test("Scenario 4: Candidate skills not mentioned in the job are not falsely claimed as matched requirements", async () => {
  // Candidate has React, TypeScript, Node.js, Docker, Kubernetes, Mobile
  const { service } = createMockEnvironment({
    userSkills: ["React", "TypeScript", "Node.js", "Docker", "Kubernetes", "Mobile (React Native)"],
  });

  const result = await service.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-focused-1",
      title: "React Frontend Engineer",
      company: "ModernWeb",
      location: "Remote",
      description: "Requires expertise in React and TypeScript.",
    },
  });

  // Matched skills should only include job requirements, not unrequested skills like Docker or Mobile
  assert.ok(result.matchedSkills.includes("react"));
  assert.ok(result.matchedSkills.includes("typescript"));
  assert.ok(!result.matchedSkills.includes("mobile"));
});

test("Scenario 5: Job requiring skills absent from the resume are identified in gaps without hallucination", async () => {
  // Candidate only knows frontend: HTML, CSS, JavaScript
  const { service } = createMockEnvironment({
    userSkills: ["HTML", "CSS", "JavaScript"],
  });

  const result = await service.prepareApplication({
    userId: "user-1",
    job: {
      id: "job-python-1",
      title: "Backend Python Engineer",
      company: "PySystems",
      location: "Remote",
      description: "Must have deep experience with Python, Django, and AWS.",
    },
  });

  // Must identify Python, Django, AWS as missing required skills
  assert.ok(result.missingSkills.includes("python"));
  assert.ok(result.missingSkills.includes("django"));
  assert.ok(result.missingSkills.includes("aws"));

  // Missing information warns of practical experience gaps
  assert.ok(result.missingInformation.length > 0);
  assert.ok(result.missingInformation.some((m) => /python/i.test(m)));
});
