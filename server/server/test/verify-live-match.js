"use strict";

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const assert = require("node:assert/strict");
const { JobSearchService } = require("../services/jobs/jobSearch.service");
const { JobMatchService, locationFit } = require("../services/jobs/jobMatch.service");
const { JobEligibilityService } = require("../services/jobs/jobEligibility.service");
const { JobAgentService } = require("../services/jobs/jobAgent.service");

async function runLiveVerification() {
  console.log("===============================================================");
  console.log("CAREERFORGE AI — JOB MATCH ANALYZER LIVE E2E VERIFICATION");
  console.log("===============================================================");
  console.log("Environment check:");
  console.log("- Adzuna App ID:", process.env.ADZUNA_APP_ID ? "CONFIGURED (present)" : "MISSING");
  console.log("- Adzuna App Key:", process.env.ADZUNA_APP_KEY ? "CONFIGURED (present)" : "MISSING");
  console.log("- Adzuna Country:", process.env.ADZUNA_COUNTRY || "in (with US fallback)");

  const searchService = new JobSearchService();
  const matchService = new JobMatchService();
  const eligibilityService = new JobEligibilityService();

  const testRoles = [
    {
      query: "AI Engineer",
      candidateProfile: {
        skills: ["Python", "PyTorch", "TensorFlow", "Machine Learning", "FastAPI", "Docker", "Azure"],
        careerGoal: "AI Engineer",
        personal: { location: "Hyderabad, Telangana" },
      },
    },
    {
      query: "Software Engineer",
      candidateProfile: {
        skills: ["JavaScript", "TypeScript", "React", "Node.js", "MongoDB", "Express", "REST APIs", "AWS"],
        careerGoal: "Software Engineer",
        personal: { location: "Bangalore, Karnataka" },
      },
    },
    {
      query: "Data Analyst",
      candidateProfile: {
        skills: ["Python", "SQL", "Tableau", "Power BI", "Excel", "Data Visualization", "Statistics"],
        careerGoal: "Data Analyst",
        personal: { location: "Mumbai" },
      },
    },
  ];

  const results = [];

  for (const item of testRoles) {
    console.log(`\n---------------------------------------------------------------`);
    console.log(`[LIVE TEST] Searching Adzuna for: "${item.query}"`);
    console.log(`---------------------------------------------------------------`);

    const searchResponse = await searchService.search({
      query: item.query,
      resultsPerPage: 5,
    });

    console.log(`Adzuna returned ${searchResponse.total} total jobs (${searchResponse.jobs.length} in this batch).`);
    assert.ok(searchResponse.jobs.length > 0, `Expected at least 1 job for query "${item.query}"`);

    // Pick a real live job that has substantial description
    const liveJob = searchResponse.jobs.find((j) => (j.description || "").length > 80) || searchResponse.jobs[0];
    console.log(`Target Real Job Selected:`);
    console.log(`  - ID: ${liveJob.id}`);
    console.log(`  - Title: ${liveJob.title}`);
    console.log(`  - Company: ${liveJob.company}`);
    console.log(`  - Location: ${liveJob.location}`);
    console.log(`  - Salary: ${liveJob.salary}`);
    console.log(`  - Description snippet: ${liveJob.description?.slice(0, 150)}...`);

    // Create Agent Service with Mock Context returning candidate profile
    const mockContextService = {
      getContext: async () => ({
        skills: item.candidateProfile.skills,
        careerGoal: item.candidateProfile.careerGoal,
        profile: { personal: item.candidateProfile.personal },
        resume: null,
      }),
    };

    const agentService = new JobAgentService({
      careerContext: mockContextService,
      searchService,
      matchService,
      eligibilityService,
    });

    // Run Match Job
    const matchOutput = await agentService.matchJob({
      userId: "live-test-user",
      job: liveJob,
    });

    console.log(`\nMatch Analysis Results:`);
    console.log(`  - Overall Score: ${matchOutput.score !== null ? matchOutput.score + "%" : "null"} (${matchOutput.level})`);
    console.log(`  - Criteria Breakdown (Canonical 4-Factor):`);
    console.log(`      * Skills (50%):     ${matchOutput.criteria.skills.score}% (${matchOutput.criteria.skills.points} pts)`);
    console.log(`      * Seniority (10%):  ${matchOutput.criteria.experience.score}% (${matchOutput.criteria.experience.points} pts)`);
    console.log(`      * Title (15%):      ${matchOutput.criteria.title.score}% (${matchOutput.criteria.title.points} pts)`);
    console.log(`      * Location (25%):   ${matchOutput.criteria.location.score}% (${matchOutput.criteria.location.points} pts)`);
    console.log(`  - Matched Skills: ${JSON.stringify(matchOutput.matchedSkills)}`);
    console.log(`  - Missing Skills: ${JSON.stringify(matchOutput.missingSkills)}`);
    console.log(`  - Eligibility: ${matchOutput.eligibility.eligible ? "ELIGIBLE" : "INELIGIBLE"} (${matchOutput.eligibility.status})`);
    console.log(`  - Recommendation: ${matchOutput.eligibility.recommendation}`);
    console.log(`  - Action Items:`);
    matchOutput.recommendations.forEach((r, idx) => console.log(`      ${idx + 1}. ${r}`));

    // Assertions
    assert.equal(matchOutput.criteria.skills.weight, "50%", "Skills weight must be 50%");
    assert.equal(matchOutput.criteria.experience.weight, "10%", "Experience weight must be 10%");
    assert.equal(matchOutput.criteria.title.weight, "15%", "Title weight must be 15%");
    assert.equal(matchOutput.criteria.location.weight, "25%", "Location weight must be 25%");
    assert.ok(matchOutput.job.id, "Job ID must be preserved");
    assert.ok(matchOutput.job.title, "Job Title must be preserved");
    assert.ok(Array.isArray(matchOutput.recommendations), "Recommendations must be an array");

    if (matchOutput.score !== null) {
      assert.ok(typeof matchOutput.score === "number" && matchOutput.score >= 0 && matchOutput.score <= 100);
      assert.equal(
        matchOutput.score,
        Math.round(
          matchOutput.criteria.skills.points +
          matchOutput.criteria.experience.points +
          matchOutput.criteria.title.points +
          matchOutput.criteria.location.points
        ),
        "Score must equal the sum of canonical criteria points"
      );
    } else {
      // Insufficient data handling (strict requirement)
      assert.equal(matchOutput.eligibility.eligible, false);
      assert.ok(
        matchOutput.eligibility.status === "insufficient_data" ||
        matchOutput.eligibility.status === "insufficient_candidate_data"
      );
    }

    results.push({
      role: item.query,
      jobId: liveJob.id,
      jobTitle: liveJob.title,
      company: liveJob.company,
      location: liveJob.location,
      score: matchOutput.score !== null ? `${matchOutput.score}%` : "null (Insufficient data)",
      level: matchOutput.level,
      skillsPts: `${matchOutput.criteria.skills.points}/50`,
      expPts: `${matchOutput.criteria.experience.points}/10`,
      titlePts: `${matchOutput.criteria.title.points}/15`,
      locPts: `${matchOutput.criteria.location.points}/25`,
      eligible: matchOutput.eligibility.eligible ? "ELIGIBLE" : "INELIGIBLE",
      recommendation: matchOutput.eligibility.recommendation,
      matchedCount: matchOutput.matchedSkills.length,
      missingCount: matchOutput.missingSkills.length,
    });
  }

  // --- ADDITIONAL EDGE CASE VALIDATION ---
  console.log(`\n===============================================================`);
  console.log(`EDGE CASE AUDIT: Java vs JavaScript False-Positive Check`);
  console.log(`===============================================================`);
  const javaCandidateContext = {
    getContext: async () => ({
      skills: ["Java", "Spring Boot", "Hibernate"],
      careerGoal: "Java Developer",
      profile: { personal: { location: "Hyderabad" } },
      resume: null,
    }),
  };
  const javaAgent = new JobAgentService({
    careerContext: javaCandidateContext,
    searchService,
    matchService,
    eligibilityService,
  });
  const jsJobMatch = await javaAgent.matchJob({
    userId: "java-candidate",
    job: {
      id: "js-role-1",
      title: "JavaScript Developer",
      location: "Hyderabad",
      description: "Requires JavaScript, TypeScript, and React.",
    },
  });
  console.log(`Candidate skills: ["Java", "Spring Boot", "Hibernate"]`);
  console.log(`Job requires: ["JavaScript", "TypeScript", "React"]`);
  console.log(`Matched skills: ${JSON.stringify(jsJobMatch.matchedSkills)}`);
  console.log(`Missing skills: ${JSON.stringify(jsJobMatch.missingSkills)}`);
  assert.ok(!jsJobMatch.matchedSkills.includes("javascript"), "Java MUST NOT match JavaScript");
  assert.ok(!jsJobMatch.matchedSkills.includes("java"), "Java MUST NOT falsely match JavaScript");
  console.log(`-> PASSED: Exact token boundaries strictly prevent false-positive matching.`);

  console.log(`\n===============================================================`);
  console.log(`SUMMARY OF LIVE VERIFICATION`);
  console.log(`===============================================================`);
  console.table(results);
  console.log("\nALL LIVE TESTS AND AUDIT CHECKS PASSED PERFECTLY.");
}

runLiveVerification().catch((err) => {
  console.error("Live verification failed:", err);
  process.exit(1);
});
