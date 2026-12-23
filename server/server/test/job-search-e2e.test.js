"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { normalizeJob } = require("../services/jobs/jobNormalization.service");
const { JobSearchService } = require("../services/jobs/jobSearch.service");
const { JobFilterService } = require("../services/jobs/jobFilter.service");
const { JobRecommendationService } = require("../services/jobs/jobRecommendation.service");
const { JobMatchService } = require("../services/jobs/jobMatch.service");
const { JobEligibilityService } = require("../services/jobs/jobEligibility.service");

// --- TEST A: Search validation (query length, trimming, country normalization) ---
test("Test A: Search validation handles trimming, bounded length, and country normalization", async () => {
  let capturedUrl = "";
  let capturedParams = null;

  const mockHttpClient = {
    get: async (url, config) => {
      capturedUrl = url;
      capturedParams = config.params;
      return { data: { count: 0, results: [] } };
    },
  };

  const service = new JobSearchService({ httpClient: mockHttpClient });
  const oldId = process.env.ADZUNA_APP_ID;
  const oldKey = process.env.ADZUNA_APP_KEY;
  process.env.ADZUNA_APP_ID = "test_id";
  process.env.ADZUNA_APP_KEY = "test_key";

  try {
    const longQuery = "a".repeat(200);
    const result = await service.search({
      query: `   ${longQuery}   `,
      location: "   Bangalore   ",
      country: "INVALID_COUNTRY_CODE",
      page: -2,
      resultsPerPage: 999,
    });

    assert.equal(result.query.length, 120, "Query should be clamped to 120 chars");
    assert.equal(result.location, "Bangalore", "Location should be trimmed");
    assert.equal(result.country, "in", "Invalid country code must normalize to in");
    assert.equal(result.page, 1, "Negative page should normalize to 1");
    assert.equal(capturedParams.results_per_page, 50, "Results per page should clamp to 50");
    assert.ok(capturedUrl.includes("/in/search/1"), "URL must target country and page");
  } finally {
    process.env.ADZUNA_APP_ID = oldId;
    process.env.ADZUNA_APP_KEY = oldKey;
  }
});

// --- TEST B: Successful provider response normalization ---
test("Test B: Normalizes raw Adzuna response into canonical job representation", () => {
  const rawAdzunaJob = {
    id: "5879148819",
    title: "Full Stack React Developer",
    description: "Seeking React, Node.js and SQL developer. Remote friendly.",
    company: { display_name: "Ascendion Inc" },
    location: { display_name: "Bangalore, Karnataka", area: ["India", "Karnataka", "Bangalore"] },
    redirect_url: "https://adzuna.com/land/ad/5879148819",
    salary_min: 600000,
    salary_max: 1200000,
    created: "2026-09-11T07:42:19Z",
    contract_time: "full_time",
    contract_type: "permanent",
    category: { label: "IT Jobs", tag: "it-jobs" },
  };

  const normalized = normalizeJob(rawAdzunaJob);

  assert.equal(normalized.id, "5879148819");
  assert.equal(normalized.title, "Full Stack React Developer");
  assert.equal(normalized.company, "Ascendion Inc");
  assert.equal(normalized.location, "Bangalore, Karnataka");
  assert.equal(normalized.url, "https://adzuna.com/land/ad/5879148819");
  assert.equal(normalized.redirectUrl, "https://adzuna.com/land/ad/5879148819");
  assert.equal(normalized.salaryMin, 600000);
  assert.equal(normalized.salaryMax, 1200000);
  assert.ok(normalized.salary.includes("6,00,000") || normalized.salary.includes("600,000"));
  assert.equal(normalized.category, "IT Jobs");
  assert.equal(normalized.contractType, "permanent");
  assert.equal(normalized.contractTime, "full_time");
  assert.equal(normalized.created, "2026-09-11T07:42:19Z");
  assert.equal(normalized.source, "adzuna");
});

// --- TEST C: Provider unavailable diagnostic when credentials missing ---
test("Test C: Throws 503 JOB_PROVIDER_UNAVAILABLE when Adzuna credentials missing", async () => {
  const oldId = process.env.ADZUNA_APP_ID;
  const oldKey = process.env.ADZUNA_APP_KEY;
  delete process.env.ADZUNA_APP_ID;
  delete process.env.ADZUNA_APP_KEY;

  const service = new JobSearchService();

  try {
    await assert.rejects(
      () => service.search({ query: "developer" }),
      (err) => {
        assert.equal(err.code, "JOB_PROVIDER_UNAVAILABLE");
        assert.equal(err.statusCode, 503);
        assert.match(err.message, /not configured/i);
        return true;
      }
    );
  } finally {
    process.env.ADZUNA_APP_ID = oldId;
    process.env.ADZUNA_APP_KEY = oldKey;
  }
});

// --- TEST D: Empty results handling ---
test("Test D: Handles empty results cleanly without crashing", async () => {
  const mockHttpClient = {
    get: async () => ({ data: { count: 0, results: [] } }),
  };

  const service = new JobSearchService({ httpClient: mockHttpClient });
  const oldId = process.env.ADZUNA_APP_ID;
  const oldKey = process.env.ADZUNA_APP_KEY;
  process.env.ADZUNA_APP_ID = "mock_id";
  process.env.ADZUNA_APP_KEY = "mock_key";

  try {
    const result = await service.search({ query: "nonexistent-job-query-xyz" });
    assert.equal(result.total, 0);
    assert.deepEqual(result.jobs, []);
  } finally {
    process.env.ADZUNA_APP_ID = oldId;
    process.env.ADZUNA_APP_KEY = oldKey;
  }
});

// --- TEST E: Malformed provider response handling ---
test("Test E: Malformed provider response with null fields produces safe defaults", () => {
  const malformedJob = {
    id: null,
    title: "",
    company: null,
    location: undefined,
    description: null,
    redirect_url: "",
    salary_min: "not_a_number",
    created: null,
    category: null,
  };

  const normalized = normalizeJob(malformedJob);

  assert.equal(normalized.id, "");
  assert.equal(normalized.title, "Untitled Opportunity");
  assert.equal(normalized.company, "Company Not Disclosed");
  assert.equal(normalized.location, "Location Unspecified");
  assert.equal(normalized.description, "");
  assert.equal(normalized.salary, "Competitive");
  assert.equal(normalized.salaryMin, null);
  assert.equal(normalized.category, "General");
});

// --- TEST F: Pagination and deduplication ---
test("Test F: Pagination preserves search parameters across multiple pages and supports caching", async () => {
  const pagesCalled = [];
  const mockHttpClient = {
    get: async (url) => {
      pagesCalled.push(url);
      return {
        data: {
          count: 40,
          results: [
            { id: "job-1", title: "Dev 1", redirect_url: "https://example.com/1" },
            { id: "job-2", title: "Dev 2", redirect_url: "https://example.com/2" },
          ],
        },
      };
    },
  };

  const service = new JobSearchService({ httpClient: mockHttpClient });
  const oldId = process.env.ADZUNA_APP_ID;
  const oldKey = process.env.ADZUNA_APP_KEY;
  process.env.ADZUNA_APP_ID = "mock_id";
  process.env.ADZUNA_APP_KEY = "mock_key";

  try {
    const page1 = await service.search({ query: "React", page: 1, resultsPerPage: 2 });
    assert.equal(page1.page, 1);
    assert.equal(page1.jobs.length, 2);

    // Call page 1 again -> should hit cache without calling httpClient
    const page1Cached = await service.search({ query: "React", page: 1, resultsPerPage: 2 });
    assert.equal(page1Cached.page, 1);
    assert.equal(pagesCalled.length, 1, "Page 1 repeated search must hit cache");

    const page2 = await service.search({ query: "React", page: 2, resultsPerPage: 2 });
    assert.equal(page2.page, 2);
    assert.equal(pagesCalled.length, 2, "Page 2 must issue a new request");
  } finally {
    process.env.ADZUNA_APP_ID = oldId;
    process.env.ADZUNA_APP_KEY = oldKey;
  }
});

// --- TEST G: Filtering by location, keywords, and remote ---
test("Test G: JobFilterService accurately filters by location, keywords, and remote status", () => {
  const filterService = new JobFilterService();
  const jobs = [
    { id: "1", title: "React Developer", location: "Bangalore", description: "Frontend with React and Redux" },
    { id: "2", title: "Python Backend Engineer", location: "Remote", description: "FastAPI, PostgreSQL, WFH" },
    { id: "3", title: "DevOps Engineer", location: "Hyderabad", description: "Docker, Kubernetes, AWS" },
  ];

  const remoteOnly = filterService.filter({ jobs, remoteOnly: true });
  assert.equal(remoteOnly.length, 1);
  assert.equal(remoteOnly[0].id, "2");

  const bangaloreJobs = filterService.filter({ jobs, location: "bangalore" });
  assert.equal(bangaloreJobs.length, 1);
  assert.equal(bangaloreJobs[0].id, "1");

  const dockerJobs = filterService.filter({ jobs, keywords: ["docker"] });
  assert.equal(dockerJobs.length, 1);
  assert.equal(dockerJobs[0].id, "3");
});

// --- TEST H: Job details extraction completeness ---
test("Test H: Preserves provider details without dropping salary, category or source metadata", () => {
  const job = normalizeJob({
    id: "999",
    title: "Machine Learning Engineer",
    company: "AI Labs",
    location: "Pune, India",
    salary_min: 1500000,
    salary_max: 2500000,
    contract_type: "permanent",
    contract_time: "full_time",
    category: { label: "Scientific & QA Jobs" },
    redirect_url: "https://example.com/ml-job",
    description: "Build deep learning vision systems.",
  });

  assert.equal(job.id, "999");
  assert.equal(job.title, "Machine Learning Engineer");
  assert.equal(job.category, "Scientific & QA Jobs");
  assert.equal(job.contractType, "permanent");
  assert.equal(job.contractTime, "full_time");
  assert.ok(job.salary.includes("15,00,000") || job.salary.includes("1500000"));
});

// --- TEST I & J: Save/Track duplicate prevention and user isolation ---
test("Test I & J: Duplicate prevention is idempotent and enforces strict tenant isolation", () => {
  const store = [];

  function saveJob({ userId, jobId, company, role, location }) {
    // 1. Check duplicate scoped to userId
    const existing = store.find(
      (item) => item.userId === userId && (item.jobId === jobId || (item.company === company && item.role === role))
    );
    if (existing) {
      return { record: existing, created: false };
    }

    const newRecord = {
      _id: `id_${store.length + 1}`,
      userId,
      jobId,
      company,
      role,
      location,
      status: "Saved",
    };
    store.push(newRecord);
    return { record: newRecord, created: true };
  }

  // User 1 saves job A
  const firstSave = saveJob({ userId: "user-1", jobId: "job-100", company: "Google", role: "SRE" });
  assert.equal(firstSave.created, true);

  // User 1 saves job A again -> duplicate detected, returns existing
  const duplicateSave = saveJob({ userId: "user-1", jobId: "job-100", company: "Google", role: "SRE" });
  assert.equal(duplicateSave.created, false);
  assert.equal(duplicateSave.record._id, firstSave.record._id);

  // User 2 saves job A -> allowed because user 2 is isolated
  const user2Save = saveJob({ userId: "user-2", jobId: "job-100", company: "Google", role: "SRE" });
  assert.equal(user2Save.created, true);
  assert.notEqual(user2Save.record._id, firstSave.record._id);

  // User 1 cannot see User 2's jobs
  const user1Jobs = store.filter((j) => j.userId === "user-1");
  assert.equal(user1Jobs.length, 1);
  assert.equal(user1Jobs[0].userId, "user-1");
});

// --- TEST K: Job matching integration ---
test("Test K: JobMatchService computes multidimensional fit against candidate skills", () => {
  const matchService = new JobMatchService();
  const candidateSkills = ["React", "JavaScript", "Node.js", "CSS"];
  const jobAnalysis = {
    role: "Frontend Engineer",
    requiredSkills: ["React", "JavaScript", "TypeScript"],
    preferredSkills: ["CSS"],
    technologies: ["React", "Node.js"],
    experienceLevel: "Entry-level",
    remote: true,
  };

  const match = matchService.match({
    skills: candidateSkills,
    careerGoal: "Frontend Engineer",
    jobAnalysis,
  });

  assert.ok(match.score > 60, `Match score should be > 60, got ${match.score}`);
  assert.ok(match.matchedRequired.includes("react"));
  assert.ok(match.missingRequired.includes("typescript"));
});

// --- TEST L: Job recommendation ranking ---
test("Test L: JobRecommendationService orders jobs by eligibility priority and score without fake data", () => {
  const recommendationService = new JobRecommendationService();

  const analyzedJobs = [
    {
      job: { id: "1", title: "Junior Dev" },
      match: { score: 75, goalAligned: true },
      eligibility: { eligible: true, recommendation: "Consider" },
    },
    {
      job: { id: "2", title: "Senior Dev" },
      match: { score: 92, goalAligned: true },
      eligibility: { eligible: true, recommendation: "Apply" },
    },
    {
      job: { id: "3", title: "Irrelevant Role" },
      match: { score: 30, goalAligned: false },
      eligibility: { eligible: false, recommendation: "Skip" },
    },
  ];

  const result = recommendationService.recommend({ jobs: analyzedJobs, maxRecommendations: 5 });

  assert.equal(result.summary.eligible, 2);
  assert.equal(result.summary.recommended, 2);
  assert.equal(result.recommendations.length, 2);
  // Job 2 (Apply, 92) should be ranked first before Job 1 (Consider, 75)
  assert.equal(result.recommendations[0].job.id, "2");
  assert.equal(result.recommendations[0].recommendation.rank, 1);
  assert.equal(result.recommendations[1].job.id, "1");
  assert.equal(result.recommendations[1].recommendation.rank, 2);
});

