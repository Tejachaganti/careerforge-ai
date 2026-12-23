"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { JobMatchService, locationFit } = require("../services/jobs/jobMatch.service");
const { JobEligibilityService } = require("../services/jobs/jobEligibility.service");
const { JobAgentService } = require("../services/jobs/jobAgent.service");
const { normalizeJob } = require("../services/jobs/jobNormalization.service");

// --- TEST A: Canonical score calculation ---
test("Test A: Computes canonical 4-factor score (Skills 50%, Seniority 10%, Title 15%, Location 25%)", () => {
  const matchService = new JobMatchService();

  const match = matchService.match({
    skills: ["Python", "FastAPI"],
    careerGoal: "Python Developer",
    jobAnalysis: {
      role: "Python Developer",
      requiredSkills: ["Python", "FastAPI"],
      experienceLevel: "Entry",
      location: "Remote",
      isRemote: true,
    },
    candidateLocation: "Bangalore",
  });

  assert.equal(match.score, 100, "Full alignment across 4 factors must equal 100%");
  assert.equal(match.level, "Strong");
  assert.equal(match.criteria.skills.weight, "50%");
  assert.equal(match.criteria.skills.score, 100);
  assert.equal(match.criteria.experience.weight, "10%");
  assert.equal(match.criteria.experience.score, 100);
  assert.equal(match.criteria.title.weight, "15%");
  assert.equal(match.criteria.title.score, 100);
  assert.equal(match.criteria.location.weight, "25%");
  assert.equal(match.criteria.location.score, 100);
});

// --- TEST B: Skill matching ---
test("Test B: Skill matching handles normalization, aliases, case-insensitivity, and deduplication", () => {
  const matchService = new JobMatchService();

  const match = matchService.match({
    skills: ["JS", "ReactJS", "NodeJS", "mongo", "DOCKER"],
    careerGoal: "Full Stack Engineer",
    jobAnalysis: {
      role: "Full Stack Engineer",
      requiredSkills: ["JavaScript", "React", "Node.js", "MongoDB", "Docker", "Kubernetes"],
    },
  });

  // Aliases should resolve:
  // JS -> javascript
  // ReactJS -> react
  // NodeJS -> node.js
  // mongo -> mongodb
  // DOCKER -> docker
  assert.ok(match.matchedRequired.includes("javascript"));
  assert.ok(match.matchedRequired.includes("react"));
  assert.ok(match.matchedRequired.includes("node.js"));
  assert.ok(match.matchedRequired.includes("mongodb"));
  assert.ok(match.matchedRequired.includes("docker"));
  assert.ok(match.missingRequired.includes("kubernetes"));
  assert.equal(match.matchedRequired.length, 5);
  assert.equal(match.missingRequired.length, 1);
});

// --- TEST C: Java vs JavaScript false-positive prevention ---
test("Test C: Prevents Java vs JavaScript false-positive token substring matches", () => {
  const matchService = new JobMatchService();

  // Candidate only knows JavaScript
  const candidateSkills = ["JavaScript", "TypeScript", "HTML"];

  const match = matchService.match({
    skills: candidateSkills,
    careerGoal: "Backend Developer",
    jobAnalysis: {
      role: "Backend Developer",
      requiredSkills: ["Java", "Spring Boot"],
    },
  });

  assert.equal(match.matchedRequired.length, 0, "JavaScript must strictly NOT match Java");
  assert.ok(match.missingRequired.includes("java"));
  assert.ok(match.missingRequired.includes("spring boot"));
});

// --- TEST D: Mandatory skill eligibility ---
test("Test D: Rejects eligibility when candidate lacks mandatory core technical skills", () => {
  const eligibilityService = new JobEligibilityService();

  const result = eligibilityService.evaluate({
    jobAnalysis: {
      role: "React Developer",
      requiredSkills: ["React", "Redux", "TypeScript"],
    },
    match: {
      score: 35,
      matchedRequired: [],
      missingRequired: ["react", "redux", "typescript"],
      roleAlignment: { aligned: true, level: "Exact" },
      seniorityFit: { suitable: true, level: "Entry" },
    },
  });

  assert.equal(result.eligible, false, "Must be ineligible when missing all required skills");
  assert.equal(result.status, "missing_mandatory_skills");
  assert.equal(result.recommendation, "Skip");
  assert.match(result.reason, /none of the required core technical skills/i);
});

// --- TEST E: Experience eligibility ---
test("Test E: Rejects eligibility when role seniority/years exceed candidate profile", () => {
  const eligibilityService = new JobEligibilityService();

  const result = eligibilityService.evaluate({
    jobAnalysis: {
      role: "Senior Staff Architect",
      experienceLevel: "8+ years",
      requiredSkills: ["Node.js"],
    },
    match: {
      score: 65,
      matchedRequired: ["node.js"],
      missingRequired: [],
      roleAlignment: { aligned: true },
      seniorityFit: { suitable: false, level: "Senior" },
    },
  });

  assert.equal(result.eligible, false, "Must be ineligible when seniority mismatch occurs");
  assert.equal(result.status, "seniority_mismatch");
  assert.match(result.reason, /senior/i);
});

// --- TEST F: Location scoring & eligibility ---
test("Test F: Location scoring distinguishes remote, geographic match, and on-site divergence", () => {
  const eligibilityService = new JobEligibilityService();

  // 1. Remote role: 25 pts, fully aligned
  const remoteFit = locationFit("Delhi", "Mumbai", { isRemote: true });
  assert.equal(remoteFit.score, 25);
  assert.equal(remoteFit.aligned, true);

  // 2. Geographic local match
  const localFit = locationFit("Bangalore, Karnataka", "Bangalore", {});
  assert.equal(localFit.score, 25);
  assert.equal(localFit.aligned, true);

  // 3. Geographic mismatch on non-remote role
  const mismatchFit = locationFit("London, UK", "Tokyo, Japan", { isRemote: false });
  assert.equal(mismatchFit.score, 5);
  assert.equal(mismatchFit.aligned, false);

  // Verify eligibility screens out location mismatch
  const eligResult = eligibilityService.evaluate({
    jobAnalysis: { role: "Engineer", location: "Tokyo, Japan", isRemote: false },
    match: {
      score: 75,
      matchedRequired: ["python"],
      roleAlignment: { aligned: true },
      seniorityFit: { suitable: true },
      locationFit: mismatchFit,
    },
    candidateLocation: "London, UK",
  });

  assert.equal(eligResult.eligible, false);
  assert.equal(eligResult.status, "location_mismatch");
});

// --- TEST G: Malformed jobs ---
test("Test G: Handles malformed jobs with null/empty fields gracefully without crashing", () => {
  const matchService = new JobMatchService();

  const match = matchService.match({
    skills: ["JavaScript"],
    careerGoal: null,
    jobAnalysis: {
      role: null,
      requiredSkills: null,
      preferredSkills: null,
      technologies: ["JavaScript"],
      location: undefined,
    },
    candidateLocation: null,
  });

  assert.ok(Number.isFinite(match.score), "Score must be a finite number");
  assert.ok(match.criteria.skills);
  assert.ok(match.criteria.experience);
  assert.ok(match.criteria.title);
  assert.ok(match.criteria.location);
});

// --- TEST H: Missing profile / empty user skills ---
test("Test H: Reports insufficient candidate profile when user has 0 recorded skills", () => {
  const matchService = new JobMatchService();
  const eligibilityService = new JobEligibilityService();

  const match = matchService.match({
    skills: [],
    careerGoal: "Frontend Developer",
    jobAnalysis: {
      role: "Frontend Developer",
      requiredSkills: ["React", "CSS"],
    },
  });

  assert.equal(match.score, null);
  assert.equal(match.status, "insufficient_user_profile");

  const eligibility = eligibilityService.evaluate({ match });
  assert.equal(eligibility.eligible, false);
  assert.equal(eligibility.status, "insufficient_candidate_data");
  assert.equal(eligibility.recommendation, "Complete profile");
});

// --- TEST I: User isolation ---
test("Test I: Enforces tenant isolation so matching only accesses authenticated user context", async () => {
  let accessedUserId = null;

  const mockCareerContext = {
    getContext: async (uId) => {
      accessedUserId = String(uId);
      return {
        skills: ["React"],
        careerGoal: "Frontend Developer",
        profile: { personal: { location: "Bangalore" } },
        resume: { ats: { parsedSkills: ["JavaScript"] } },
      };
    },
  };

  const agentService = new JobAgentService({
    careerContext: mockCareerContext,
    analysisService: {
      analyze: async () => ({
        role: "Frontend Developer",
        requiredSkills: ["React", "JavaScript"],
      }),
    },
  });

  const authUserId = "user-tenant-xyz-987";
  const result = await agentService.matchJob({
    userId: authUserId,
    job: { title: "Frontend Developer", location: "Bangalore" },
  });

  assert.equal(accessedUserId, authUserId, "Service must query database strictly with JWT userId");
  assert.ok(result.score >= 80);
});

// --- TEST J: Job Search -> Match integration ---
test("Test J: Seamlessly analyzes real normalized Adzuna job representation", async () => {
  const rawAdzuna = {
    id: "5857982475",
    title: "AI Engineer",
    company: { display_name: "Cornerstone OnDemand" },
    location: { display_name: "Hyderabad, Telangana" },
    description: "Seeking AI Engineer with Python, Machine Learning, and APIs expertise.",
    redirect_url: "https://adzuna.in/land/ad/5857982475",
    salary_min: 800000,
    salary_max: 1500000,
    created: "2026-08-27T12:12:20Z",
    contract_time: "full_time",
    category: { label: "IT Jobs" },
  };

  const normalized = normalizeJob(rawAdzuna);

  const mockCareerContext = {
    getContext: async () => ({
      skills: ["Python", "Machine Learning", "APIs"],
      careerGoal: "AI Engineer",
      profile: { personal: { location: "Hyderabad, Telangana" } },
      resume: null,
    }),
  };

  const agentService = new JobAgentService({
    careerContext: mockCareerContext,
    analysisService: {
      analyze: async () => ({
        role: "AI Engineer",
        requiredSkills: ["Python", "Machine Learning", "APIs"],
        experienceLevel: "Entry",
        location: "Hyderabad, Telangana",
      }),
    },
  });

  const matchResult = await agentService.matchJob({
    userId: "test-candidate",
    job: normalized,
  });

  assert.equal(matchResult.job.id, "5857982475");
  assert.equal(matchResult.job.title, "AI Engineer");
  assert.equal(matchResult.job.company, "Cornerstone OnDemand");
  assert.equal(matchResult.job.location, "Hyderabad, Telangana");
  assert.equal(matchResult.score, 100);
  assert.equal(matchResult.eligibility.eligible, true);
  assert.equal(matchResult.eligibility.recommendation, "Apply");
});

// --- TEST K: Recommendation logic based on score and eligibility ---
test("Test K: Recommendations adapt appropriately to score thresholds and eligibility blockers", () => {
  const eligibilityService = new JobEligibilityService();

  // Strong match (>= 80)
  const strong = eligibilityService.evaluate({
    jobAnalysis: { role: "Dev", requiredSkills: ["node"] },
    match: { score: 88, matchedRequired: ["node"], roleAlignment: { aligned: true }, seniorityFit: { suitable: true } },
  });
  assert.equal(strong.recommendation, "Apply");

  // Moderate match (45 - 64)
  const moderate = eligibilityService.evaluate({
    jobAnalysis: { role: "Dev", requiredSkills: ["node", "python", "k8s"] },
    match: { score: 50, matchedRequired: ["node"], roleAlignment: { aligned: true }, seniorityFit: { suitable: true } },
  });
  assert.equal(moderate.recommendation, "Consider");

  // Ineligible with multiple failures
  const blocked = eligibilityService.evaluate({
    jobAnalysis: { role: "Senior Director", requiredSkills: ["c++"], location: "Berlin", isRemote: false },
    match: {
      score: 25,
      matchedRequired: [],
      missingRequired: ["c++"],
      roleAlignment: { aligned: false },
      seniorityFit: { suitable: false },
      locationFit: { aligned: false, reason: "Berlin on-site differs" },
    },
    candidateLocation: "Singapore",
  });
  assert.equal(blocked.eligible, false);
  assert.equal(blocked.status, "multiple_eligibility_failures");
  assert.equal(blocked.recommendation, "Skip");
});

// --- TEST L: Deep-link parameter parsing and query transfer ---
test("Test L: Resolves target job and criteria correctly from deep-link query parameters", async () => {
  const mockCareerContext = {
    getContext: async () => ({
      skills: ["React", "JavaScript", "CSS"],
      careerGoal: "Frontend Developer",
      profile: { personal: { location: "Bangalore" } },
      resume: null,
    }),
  };

  const agentService = new JobAgentService({
    careerContext: mockCareerContext,
    analysisService: {
      analyze: async (j) => ({
        role: j.title,
        requiredSkills: ["React", "JavaScript"],
        location: j.location,
      }),
    },
  });

  const result = await agentService.matchJob({
    userId: "deep-link-user",
    role: "Frontend Developer",
    company: "Acme Labs",
    location: "Bangalore",
    jobId: "deep-link-job-42",
  });

  assert.equal(result.job.id, "deep-link-job-42");
  assert.equal(result.job.title, "Frontend Developer");
  assert.equal(result.job.company, "Acme Labs");
  assert.equal(result.job.location, "Bangalore");
  assert.ok(result.score >= 80);
});

// --- TEST M: External JD matching with pasted job description & role ---
test("Test M: Analyzes external pasted JD with grounded 4-factor and enriched breakdown", async () => {
  const mockCareerContext = {
    getContext: async () => ({
      skills: ["React", "TypeScript", "Node.js", "Docker"],
      careerGoal: "Senior Full Stack Engineer",
      profile: {
        personal: { location: "Bangalore" },
        experience: [{ title: "Full Stack Engineer", duration: "3 years" }],
        education: [{ degree: "B.Tech Computer Science" }],
      },
      resume: null,
    }),
  };

  const agentService = new JobAgentService({
    careerContext: mockCareerContext,
    analysisService: {
      analyze: async (j) => ({
        role: j.title || "Full Stack Engineer",
        requiredSkills: ["React", "TypeScript", "Node.js", "PostgreSQL"],
        preferredSkills: ["Docker", "Kubernetes"],
        experienceLevel: "Mid-Senior",
        responsibilities: [
          "Develop React frontend components",
          "Build scalable Node.js microservices",
        ],
        technologies: ["React", "TypeScript", "Node.js", "PostgreSQL", "Docker"],
        education: "Bachelor's in Computer Science",
        isRemote: true,
      }),
    },
  });

  const externalJD = `
    Senior Full Stack Engineer at NextGen Cloud Inc.
    We are looking for an experienced developer with React, TypeScript, Node.js, and PostgreSQL skills.
    You will build scalable microservices and responsive web UIs.
  `;

  const result = await agentService.matchJob({
    userId: "ext-user-1",
    external: true,
    role: "Senior Full Stack Engineer",
    company: "NextGen Cloud Inc",
    location: "Remote",
    description: externalJD,
  });

  assert.ok(result, "Result should be returned");
  assert.equal(result.job.source, "external");
  assert.equal(result.job.company, "NextGen Cloud Inc");
  assert.equal(result.job.title, "Senior Full Stack Engineer");
  assert.ok(result.score > 0, "Score should be calculated");
  assert.ok(["Strong", "Moderate", "Weak"].includes(result.category));

  // Verify skills breakdown
  assert.ok(result.skillsAnalysis.matched.includes("react"));
  assert.ok(result.skillsAnalysis.matched.includes("typescript"));
  assert.ok(result.skillsAnalysis.missing.includes("postgresql"));

  // Verify grounded enrichment
  assert.ok(result.responsibilitiesAnalysis.responsibilities.length > 0);
  assert.ok(result.responsibilitiesAnalysis.alignment.length > 0);
  assert.ok(result.keywordsAnalysis.technologies.length > 0);
  assert.ok(result.strengths.length > 0);
  assert.ok(result.recommendations.length > 0);
});

// --- TEST N: External JD matching with pasted resume override ---
test("Test N: Honors pasted resume override for external match comparison", async () => {
  const mockCareerContext = {
    getContext: async () => ({
      skills: ["Java", "Spring Boot"], // Default context does not have Go
      careerGoal: "Backend Engineer",
      profile: { personal: { location: "Hyderabad" } },
      resume: null,
    }),
  };

  const agentService = new JobAgentService({
    careerContext: mockCareerContext,
    analysisService: {
      analyze: async (j) => ({
        role: "Go Developer",
        requiredSkills: ["Golang", "Kubernetes", "gRPC"],
        experienceLevel: "Mid-level",
        technologies: ["Golang", "Kubernetes", "gRPC"],
        responsibilities: ["Develop microservices in Golang"],
        isRemote: true,
      }),
    },
  });

  // Candidate provides pasted resume with Go and Kubernetes
  const pastedResumeText = `
    John Doe
    Skills: Golang, Kubernetes, Docker, gRPC, PostgreSQL
    Experience: Backend Engineer at TechCorp for 3 years
  `;

  const result = await agentService.matchJob({
    userId: "ext-user-2",
    external: true,
    role: "Go Developer",
    company: "CloudNative Systems",
    location: "Remote",
    description: "Looking for Go Developer with Kubernetes and gRPC",
    pastedResume: pastedResumeText,
  });

  assert.ok(result);
  // Matched should reflect the pasted resume's skills, not just the profile's Java skills
  assert.ok(
    result.matchedSkills.includes("golang") || result.matchedSkills.includes("go"),
    "Should match Golang from pasted resume"
  );
  assert.ok(result.score >= 50, "Should have a solid match score with matched skills");
});

// --- TEST O: Preserves deterministic basicAnalysis fallback when analysis service fails ---
test("Test O: Free-first deterministic fallback works safely for external JD analysis", async () => {
  const mockCareerContext = {
    getContext: async () => ({
      skills: ["Python", "Django"],
      careerGoal: "Python Engineer",
      profile: { personal: { location: "Remote" } },
      resume: null,
    }),
  };

  // Analysis service throws to simulate AI quota or network error
  const agentService = new JobAgentService({
    careerContext: mockCareerContext,
    analysisService: {
      analyze: async () => {
        const err = new Error("AI provider quota exhausted");
        err.code = "AI_DAILY_QUOTA_EXHAUSTED";
        throw err;
      },
    },
  });

  const result = await agentService.matchJob({
    userId: "ext-user-3",
    external: true,
    role: "Python Engineer",
    company: "PyWorks",
    location: "Remote",
    description: "Python and Django engineer needed for high-traffic API development.",
  });

  assert.ok(result, "Must return fallback match result");
  assert.ok(result.score > 0, "Deterministic match must produce non-zero grounded score");
  assert.equal(result.job.company, "PyWorks");
  assert.ok(result.skillsAnalysis, "Must provide skillsAnalysis even on fallback");
  assert.ok(result.recommendations.length > 0, "Must provide recommendations");
});


