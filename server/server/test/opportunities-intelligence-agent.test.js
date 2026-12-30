const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  OFFICIAL_EMPLOYER_REGISTRY,
  findRegistryEmployerByCompany,
} = require("../services/jobs/providers/officialEmployerRegistry");
const {
  matchSkillInText,
  extractStructuredJobFields,
  isGenuineFresherJob,
} = require("../services/jobs/providers/jobHtmlParser");
const { GreenhouseProvider } = require("../services/jobs/providers/greenhouseProvider");
const { LeverProvider } = require("../services/jobs/providers/leverProvider");
const { AshbyProvider } = require("../services/jobs/providers/ashbyProvider");
const { SmartRecruitersProvider } = require("../services/jobs/providers/smartRecruitersProvider");
const { WorkdayProvider } = require("../services/jobs/providers/workdayProvider");
const { adzunaProvider } = require("../services/jobs/providers/adzunaProvider");
const {
  JobVerificationService,
  canonicalizeJobUrl,
  verifyAtsOwnership,
} = require("../services/jobs/jobVerification.service");
const { JobFilterService } = require("../services/jobs/jobFilter.service");
const { JobMatchService } = require("../services/jobs/jobMatch.service");
const { JobEligibilityService } = require("../services/jobs/jobEligibility.service");
const { JobRankingService } = require("../services/jobs/jobRanking.service");
const { JobDiscoveryHubService } = require("../services/jobs/jobDiscoveryHub.service");
const jobController = require("../controllers/jobController");
const opportunitiesController = require("../controllers/opportunitiesController");

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe("AI Job Intelligence Agent — Official ATS Providers & Truthfulness", () => {
  it("resolves official employers from curated ATS registry without invented domains", () => {
    assert.ok(OFFICIAL_EMPLOYER_REGISTRY.length >= 10);
    const stripe = findRegistryEmployerByCompany("Stripe");
    assert.equal(stripe.atsProvider, "greenhouse");
    assert.equal(stripe.boardToken, "stripe");
    assert.equal(stripe.officialDomain, "stripe.com");
    assert.equal(findRegistryEmployerByCompany("Completely Unknown Fake Corp 999"), null);
  });

  it("never invents salary, deadline, or remote status across Greenhouse/Lever/Ashby/SmartRecruiters/Workday adapters", async () => {
    const stripeEmp = findRegistryEmployerByCompany("Stripe");
    const ghProvider = new GreenhouseProvider({
      httpClient: {
        get: async () => ({
          data: {
            jobs: [
              {
                id: 77101,
                title: "Backend Software Engineer",
                absolute_url: "https://boards.greenhouse.io/stripe/jobs/77101?utm_source=test",
                location: { name: "Bengaluru, India" },
                updated_at: "2026-12-01T10:00:00Z",
                content: "<p>Build distributed Go and Node.js payment services. Experience with C++ or .NET is a plus.</p>",
              },
            ],
          },
        }),
      },
    });
    const [gh] = await ghProvider.fetchBoardJobs(stripeEmp);
    assert.equal(gh.sourceType, "official_ats");
    assert.equal(gh.salary, "Not disclosed");
    assert.equal(gh.salaryDisclosed, false);
    assert.equal(gh.deadlineAt, null);
    assert.equal(gh.workMode, "unspecified");

    const leverEmp = findRegistryEmployerByCompany("Meesho");
    const lvProvider = new LeverProvider({
      httpClient: {
        get: async () => ({
          data: [
            {
              id: "abc-lever-1",
              text: "Graduate Software Engineer - 2026 Batch",
              hostedUrl: "https://jobs.lever.co/meesho/abc-lever-1",
              categories: { location: "Bengaluru", commitment: "Full-time", team: "Engineering" },
              descriptionPlain: "Fresher opportunity for 2026 graduates with Node.js and React.",
            },
          ],
        }),
      },
    });
    const [lv] = await lvProvider.fetchBoardJobs(leverEmp);
    assert.equal(lv.sourceType, "official_ats");
    assert.equal(lv.salary, "Not disclosed");
    assert.equal(lv.experienceLevel, "fresher");

    const ashbyEmp = findRegistryEmployerByCompany("OpenAI");
    const abProvider = new AshbyProvider({
      httpClient: {
        get: async () => ({
          data: {
            jobs: [
              {
                id: "ashby-1",
                title: "Research Engineer",
                jobUrl: "https://jobs.ashbyhq.com/openai/ashby-1",
                location: "San Francisco",
                isRemote: false,
                descriptionPlain: "Work on Python & PyTorch systems. Requires 3+ years experience.",
              },
            ],
          },
        }),
      },
    });
    const [ab] = await abProvider.fetchBoardJobs(ashbyEmp);
    assert.equal(ab.salary, "Not disclosed");
    assert.equal(ab.experienceLevel, "mid");

    const srEmp = findRegistryEmployerByCompany("Bosch Group");
    const srProvider = new SmartRecruitersProvider({
      httpClient: {
        get: async () => ({
          data: {
            content: [
              {
                id: "sr-99",
                name: "Embedded C++ Engineer",
                location: { city: "Bengaluru", country: "IN", remote: false },
                releasedDate: "2026-12-10T00:00:00Z",
              },
            ],
          },
        }),
      },
    });
    const [sr] = await srProvider.fetchBoardJobs(srEmp);
    assert.equal(sr.salary, "Not disclosed");
    assert.match(sr.url, /jobs\.smartrecruiters\.com\/BoschGroup\/sr-99/);

    const wdEmp = findRegistryEmployerByCompany("Salesforce");
    const wdProvider = new WorkdayProvider({
      httpClient: {
        post: async () => ({
          data: {
            jobPostings: [
              {
                title: "MTS Backend Engineer",
                externalPath: "/job/Hyderabad/MTS_JR99999",
                locationsText: "Hyderabad, India",
                postedOn: "Posted Yesterday",
                bulletFields: ["JR99999"],
              },
            ],
          },
        }),
      },
    });
    const [wd] = await wdProvider.fetchBoardJobs(wdEmp);
    assert.equal(wd.sourceType, "official_ats");
    assert.equal(wd.requisitionId, "JR99999");
    assert.equal(wd.salary, "Not disclosed");
  });

  it("exposes boundary-safe tech matching on C++ / .NET / Node.js and Adzuna provider contract", () => {
    assert.equal(typeof adzunaProvider.search, "function");
    assert.equal(matchSkillInText("need c++ and .net core and node.js", "C++"), true);
    assert.equal(matchSkillInText("need c++ and .net core", ".NET"), true);
    assert.equal(matchSkillInText("need javascript and react", "C++"), false);
    assert.equal(matchSkillInText("this uses react", "R"), false);
  });

  it("extracts graduation years and experience floors accurately without false positives", () => {
    const extracted = extractStructuredJobFields({
      title: "Graduate Software Engineer",
      description:
        "Role for batch of 2025 or 2026 freshers with B.Tech degree and 0-1 years experience in Node.js and PostgreSQL.",
      location: "Bengaluru",
    });
    assert.ok(extracted.graduationYearEligibility.includes(2025));
    assert.equal(extracted.experienceLevel, "fresher");
    assert.equal(extracted.minExperienceYears, 0);
  });
});

describe("URL Verification, SSRF Defense & Live Open/Closed Signals", () => {
  it("blocks private, loopback, metadata IPs and non-http protocols cleanly", () => {
    for (const badUrl of [
      "http://127.0.0.1:5000/secret",
      "http://localhost/admin",
      "http://[::1]:8080/test",
      "http://169.254.169.254/latest/meta-data/",
      "javascript:alert(1)",
      "ftp://files.example.com/job",
    ]) {
      const check = canonicalizeJobUrl(badUrl);
      assert.equal(check.valid, false, `Expected ${badUrl} to be blocked`);
    }

    const ok = canonicalizeJobUrl("https://boards.greenhouse.io/stripe/jobs/123?utm_source=linkedin&gh_jid=9");
    assert.equal(ok.valid, true);
    assert.equal(ok.canonicalUrl, "https://boards.greenhouse.io/stripe/jobs/123?gh_jid=9");
  });

  it("verifies ATS ownership vs mismatched domains and detects closed pages vs bare HTTP 200", async () => {
    const stripeMatched = verifyAtsOwnership("boards.greenhouse.io", "/stripe/jobs/1", {
      company: "Stripe",
    });
    assert.equal(stripeMatched.verified, true);

    const stripeMismatch = verifyAtsOwnership("boards.greenhouse.io", "/otherco/jobs/1", {
      company: "Stripe",
    });
    assert.equal(stripeMismatch.verified, false);

    const closedVerifier = new JobVerificationService({
      ssrfValidator: async () => true,
      httpClient: {
        get: async () => ({
          status: 200,
          headers: {},
          data: "<html><body>Sorry, this position is no longer accepting applications.</body></html>",
        }),
      },
    });
    const closedRes = await closedVerifier.verifyLive(
      { url: "https://boards.greenhouse.io/stripe/jobs/123", company: "Stripe" },
      { skipDnsLookup: true }
    );
    assert.equal(closedRes.applicationAvailabilityStatus, "Expired/Withdrawn");
    assert.equal(closedRes.isExpired, true);

    const bare200Verifier = new JobVerificationService({
      ssrfValidator: async () => true,
      httpClient: {
        get: async () => ({
          status: 200,
          headers: {},
          data: "<html><body><h1>Software Engineer at Stripe</h1><p>Welcome to our careers page.</p></body></html>",
        }),
      },
    });
    const unconfirmedRes = await bare200Verifier.verifyLive(
      { url: "https://boards.greenhouse.io/stripe/jobs/123", company: "Stripe" },
      { skipDnsLookup: true }
    );
    assert.notEqual(unconfirmedRes.applicationAvailabilityStatus, "Open Confirmed");

    const openVerifier = new JobVerificationService({
      ssrfValidator: async () => true,
      httpClient: {
        get: async () => ({
          status: 200,
          headers: {},
          data: "<html><body><h1>Software Engineer</h1><button>Apply for this job</button></body></html>",
        }),
      },
    });
    const openRes = await openVerifier.verifyLive(
      { url: "https://boards.greenhouse.io/stripe/jobs/123", company: "Stripe" },
      { skipDnsLookup: true }
    );
    assert.equal(openRes.applicationAvailabilityStatus, "Accepting Applications");
    assert.equal(openRes.isExpired, false);
  });

  it("deduplicates cross-provider copies preferring verified official ATS over Adzuna", () => {
    const svc = new JobVerificationService();
    const deduplicated = svc.deduplicateJobs([
      {
        id: "adz-1",
        title: "Backend Engineer",
        company: "Stripe",
        location: "Bengaluru",
        source: "adzuna",
        sourceType: "authorized_api_feed",
        url: "https://www.adzuna.co.uk/jobs/1",
      },
      {
        id: "gh-1",
        title: "Backend Engineer",
        company: "Stripe",
        location: "Bengaluru",
        source: "greenhouse",
        sourceType: "official_ats",
        url: "https://boards.greenhouse.io/stripe/jobs/1",
      },
    ]);
    assert.equal(deduplicated.length, 1);
    assert.equal(deduplicated[0].sourceType, "official_ats");
  });
});

describe("Candidate Fit, Hard Eligibility, Ranking & Automation Safety", () => {
  it("filters accurately by fresherOnly, graduationYear, officialOnly, and boundary-safe skills", () => {
    const filterSvc = new JobFilterService();
    const jobs = [
      {
        title: "Graduate C++ Engineer",
        company: "Bosch Group",
        description: "Open to 2026 batch freshers with C++ and Linux.",
        skills: ["C++", "Linux"],
        graduationYearsEligible: [2026],
        isFresherEligible: true,
        sourceType: "official_ats",
        experienceLevel: "fresher",
      },
      {
        title: "Staff React Architect",
        company: "Example",
        description: "Requires 8+ years experience in React.",
        skills: ["React"],
        sourceType: "authorized_api_feed",
        experienceLevel: "senior",
      },
    ];

    const filtered = filterSvc.filter({
      jobs,
      fresherOnly: true,
      graduationYear: 2026,
      officialOnly: true,
      skills: ["C++"],
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].company, "Bosch Group");
  });

  it("separates high skill match from hard eligibility failure when graduation year mismatches", () => {
    const matchSvc = new JobMatchService();
    const eligSvc = new JobEligibilityService();

    const jobAnalysis = {
      role: "Graduate Backend Engineer",
      company: "Meesho",
      location: "Remote",
      requiredSkills: ["Node.js", "MongoDB", "Docker", "Kubernetes"],
      preferredSkills: [],
      technologies: ["Node.js", "MongoDB", "Docker", "Kubernetes"],
      experienceLevel: "fresher",
      graduationYearEligibility: [2025],
      isFresherEligible: true,
      description: "Looking for Node.js, MongoDB, Docker, Kubernetes. Strictly for 2025 batch freshers.",
    };

    const match = matchSvc.match({
      skills: ["Node.js", "MongoDB", "Docker", "Kubernetes"],
      careerGoal: "Backend Engineer",
      jobAnalysis,
      candidateLocation: "Remote",
      jobLocation: "Remote",
      candidateExperience: 0,
      candidateGraduationYear: 2023,
    });
    const elig = eligSvc.evaluate({
      jobAnalysis,
      match,
      candidateLocation: "Remote",
      candidateExperience: 0,
      candidateGraduationYear: 2023,
    });

    assert.ok(match.skillMatchScore >= 80);
    assert.equal(elig.eligible, false);
    assert.ok(elig.failures.some((c) => c.type === "graduation_year_mismatch"));
    assert.match(elig.eligibilityLabel, /Does not meet stated requirements/i);
  });

  it("excludes expired jobs from ranking and attaches explainable rationale", () => {
    const rankSvc = new JobRankingService();
    const ranked = rankSvc.rank([
      {
        job: { id: "expired-1", title: "Old Role", isExpired: true, sourceType: "official_ats" },
        match: { score: 95 },
        eligibility: { eligible: true, checks: [] },
      },
      {
        job: {
          id: "active-1",
          title: "Backend Engineer",
          company: "Stripe",
          sourceType: "official_ats",
          applicationAvailabilityStatus: "Open Confirmed",
        },
        match: {
          score: 88,
          skillMatchScore: 90,
          overallSuitabilityScore: 86,
          matchedRequired: ["Node.js", "PostgreSQL"],
          missingRequired: ["Kubernetes"],
          strengths: ["Matches Node.js and PostgreSQL"],
          gaps: ["Add Kubernetes experience"],
        },
        eligibility: {
          eligible: true,
          eligibilityLabel: "Meets stated requirements",
          checks: [],
        },
      },
    ]);

    assert.equal(ranked.rankedJobs.length, 1);
    assert.equal(ranked.rankedJobs[0].job.id, "active-1");
    assert.ok(ranked.rankedJobs[0].explanation.whyGoodMatch.includes("Node.js"));
    assert.ok(ranked.rankedJobs[0].explanation.recommendedNextStep.length > 0);
  });

  it("automated Job Agent discovery sweep ranks verified openings and never auto-submits", async () => {
    const hub = new JobDiscoveryHubService({
      searchLiveFn: async () => ({ jobs: [] }),
    });
    hub._loadCandidateContext = async () => ({
      skills: ["Node.js", "PostgreSQL"],
      careerGoal: "Backend Engineer",
      candidateLocation: "Remote",
      candidateExperience: 1,
      candidateEducation: "B.Tech",
      candidateGraduationYear: 2024,
      profilePreferences: {},
    });
    hub._fetchEmployerBoardCached = async () => ({
      jobs: [
        {
          id: "gh:stripe:1",
          jobKey: "greenhouse:stripe:1",
          title: "Backend Engineer",
          company: "Stripe",
          location: "Remote",
          description: "Build APIs with Node.js and PostgreSQL.",
          requiredSkills: ["Node.js", "PostgreSQL"],
          source: "greenhouse",
          sourceProvider: "greenhouse",
          sourceType: "official_ats",
          applicationAvailabilityStatus: "Open Confirmed",
          url: "https://boards.greenhouse.io/stripe/jobs/1",
        },
      ],
      meta: { provider: "greenhouse", company: "Stripe", available: true, count: 1 },
    });

    const result = await hub.runAutomatedAgentSweep({
      userId: "user-1",
      query: "Backend Engineer",
      location: "Remote",
      notify: false,
    });

    assert.equal(result.run.autoApplied, false);
    assert.ok(result.recommendations.length >= 1);
    assert.equal(result.recommendations[0].sourceType, "official_ats");
  });
});

describe("Controller Security — SSRF Rejection, Cross-User Ownership & Auth", () => {
  it("rejects unsafe SSRF job URLs when saving to pipeline via addJob", async () => {
    const req = {
      user: { _id: new mongoose.Types.ObjectId() },
      body: {
        company: "Evil Corp",
        role: "Backend Engineer",
        url: "http://169.254.169.254/latest/meta-data/",
      },
    };
    const res = createMockRes();
    await jobController.addJob(req, res);
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /private|local|unsafe|invalid/i);
  });

  it("rejects unauthenticated requests to opportunities endpoints cleanly", async () => {
    const req = { user: null, query: {} };
    const res = createMockRes();
    await opportunitiesController.searchOpportunities(req, res);
    assert.equal(res.statusCode, 401);
  });

  it("rejects SSRF URLs on POST /api/opportunities/verify", async () => {
    const req = {
      user: { _id: new mongoose.Types.ObjectId() },
      body: { url: "http://127.0.0.1:8080/internal" },
    };
    const res = createMockRes();
    await opportunitiesController.verifyOpportunity(req, res);
    assert.equal(res.statusCode, 400);
  });
});

describe("Strict Official Job Source & Authenticity Audit (Sections 1–6)", () => {
  it("Section 1: excludes aggregator-only vacancies and reconciles matching Adzuna leads to official ATS portals", async () => {
    const { DiscoveredJob } = { DiscoveredJob: null };
    const bulkWrites = [];
    const hub = new JobDiscoveryHubService({
      discoveredJobModel: {
        db: { readyState: 1 },
        find: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }),
        bulkWrite: async (ops) => {
          bulkWrites.push(...ops);
        },
      },
      providers: {
        greenhouse: {
          fetchBoardJobs: async () => [
            {
              id: "gh:stripe:9001",
              jobKey: "greenhouse:stripe:9001",
              requisitionId: "9001",
              title: "Senior Payments Infrastructure Engineer",
              company: "Stripe",
              normalizedCompany: "stripe",
              employerDomain: "stripe.com",
              boardToken: "stripe",
              location: "Remote",
              description: "Build Stripe distributed payments with Go and Node.js.",
              requiredSkills: ["Go", "Node.js"],
              url: "https://boards.greenhouse.io/stripe/jobs/9001",
              source: "greenhouse",
              sourceProvider: "greenhouse",
              sourceType: "official_ats",
              applicationAvailabilityStatus: "Accepting Applications",
            },
          ],
        },
        lever: { fetchBoardJobs: async () => [] },
        ashby: { fetchBoardJobs: async () => [] },
        smartrecruiters: { fetchBoardJobs: async () => [] },
        workday: { fetchBoardJobs: async () => [] },
        adzuna: {
          search: async () => ({
            jobs: [
              {
                id: "adz-only-999",
                title: "Senior Payments Infrastructure Engineer",
                company: "Random Unverified Staffing Agency",
                location: "Remote",
                description: "Aggregator only listing with Go and Node.js",
                url: "https://www.adzuna.in/details/999",
                source: "adzuna",
                sourceProvider: "adzuna",
                sourceType: "authorized_api_feed",
              },
              {
                id: "adz-stripe-lead",
                title: "Senior Payments Infrastructure Engineer",
                company: "Stripe",
                location: "Remote",
                description: "Found via Adzuna matching Stripe official board",
                url: "https://www.adzuna.in/details/888",
                source: "adzuna",
                sourceProvider: "adzuna",
                sourceType: "authorized_api_feed",
              },
            ],
            providerMeta: { provider: "adzuna", available: true, count: 2 },
          }),
        },
      },
    });
    hub._loadCandidateContext = async () => ({
      skills: ["Go", "Node.js"],
      careerGoal: "Payments Infrastructure Engineer",
      candidateLocation: "Remote",
      candidateExperience: 4,
      candidateEducation: "B.Tech",
      candidateGraduationYear: 2021,
      profilePreferences: {},
    });

    const result = await hub.searchOpportunities({
      userId: "u-audit-1",
      query: "Payments Infrastructure Engineer",
      includeAdzuna: true,
      officialOnly: false,
    });

    // Zero aggregator-only entries admitted; Stripe lead reconciled to official Greenhouse URL
    assert.equal(result.jobs.length, 1);
    assert.equal(result.jobs[0].sourceType, "official_ats");
    assert.equal(result.jobs[0].url, "https://boards.greenhouse.io/stripe/jobs/9001");
    assert.equal(result.summary.excludedAggregatorCount, 1);
    assert.equal(result.summary.reconciledFromAggregatorCount, 1);
    assert.ok(bulkWrites.every((op) => op.updateOne.update.$set.sourceType === "official_ats"));
  });

  it("Section 2: refuses ATS domain inference alone and rejects spoofed or ambiguous employer names", () => {
    // Ambiguous short token must never match OpenAI
    assert.equal(findRegistryEmployerByCompany("AI"), null);
    assert.equal(findRegistryEmployerByCompany("Open"), null);
    assert.equal(findRegistryEmployerByCompany("OpenAI").employerId, "openai");

    // Spoofed company claiming Stripe's board must fail ownership
    const spoofed = verifyAtsOwnership("boards.greenhouse.io", "/stripe/jobs/123", {
      company: "Shady Recruiter LLC",
      source: "greenhouse",
      boardToken: "stripe",
      sourceType: "official_ats",
    });
    assert.equal(spoofed.verified, false);
    assert.equal(spoofed.status, "Ownership Mismatch");

    // Unregistered ATS host claiming sourceType official_ats must NOT infer ownership
    const inferredOnly = verifyAtsOwnership("jobs.lever.co", "/unknownco/abc-1", {
      company: "UnknownCo",
      source: "lever",
      boardToken: "unknownco",
      sourceType: "official_ats",
    });
    assert.equal(inferredOnly.verified, false);

    // Every single entry in OFFICIAL_EMPLOYER_REGISTRY passes ownership when matching its own host + token
    for (const entry of OFFICIAL_EMPLOYER_REGISTRY) {
      const host = entry.allowedJobHosts[entry.allowedJobHosts.length - 1];
      const pathname =
        entry.atsProvider === "workday"
          ? `/en-US/${entry.boardToken}/job/Test_JR1`
          : `/${entry.boardToken}/jobs/12345`;
      const own = verifyAtsOwnership(host, pathname, {
        company: entry.company,
        source: entry.atsProvider,
        boardToken: entry.boardToken,
        sourceType: "official_ats",
      });
      assert.equal(own.verified, true, `Expected registered employer ${entry.company} to pass verification`);
    }
  });

  it("Section 3: verifies HTTP 200 form vs 404/410 vs closed vs unrelated redirect vs missing controls vs timeouts/malformed", async () => {
    // 1. HTTP 200 with missing controls -> Status Unconfirmed EVEN for official_ats
    const missingControlsVerifier = new JobVerificationService({
      ssrfValidator: async () => true,
      httpClient: {
        get: async () => ({ status: 200, headers: {}, data: "<html><body><h1>Stripe Role</h1><p>No form here.</p></body></html>" }),
      },
    });
    const missingRes = await missingControlsVerifier.verifyLive(
      { url: "https://boards.greenhouse.io/stripe/jobs/123", company: "Stripe", sourceType: "official_ats" },
      { skipDnsLookup: true }
    );
    assert.equal(missingRes.applicationAvailabilityStatus, "Status Unconfirmed");

    // 2. HTTP 404 / 410 -> Expired/Withdrawn
    const notFoundVerifier = new JobVerificationService({
      ssrfValidator: async () => true,
      httpClient: { get: async () => ({ status: 410, headers: {}, data: "Gone" }) },
    });
    const goneRes = await notFoundVerifier.verifyLive(
      { url: "https://boards.greenhouse.io/stripe/jobs/123", company: "Stripe", sourceType: "official_ats" },
      { skipDnsLookup: true }
    );
    assert.equal(goneRes.applicationAvailabilityStatus, "Expired/Withdrawn");
    assert.equal(goneRes.isExpired, true);

    // 3. Redirect to unrelated host / generic board index -> Status Unconfirmed
    const redirectVerifier = new JobVerificationService({
      ssrfValidator: async () => true,
      httpClient: {
        get: async () => ({
          status: 200,
          headers: {},
          request: { res: { responseUrl: "https://boards.greenhouse.io/stripe" } },
          data: "<html><body><button>Apply now</button></body></html>",
        }),
      },
    });
    const redirectRes = await redirectVerifier.verifyLive(
      { url: "https://boards.greenhouse.io/stripe/jobs/99999", company: "Stripe", sourceType: "official_ats" },
      { skipDnsLookup: true }
    );
    assert.equal(redirectRes.applicationAvailabilityStatus, "Status Unconfirmed");
    assert.match(redirectRes.sourceVerificationStatus, /Redirected/i);

    // 4. Provider timeout & malformed response -> fail closed, zero invented jobs
    const ghTimeout = new GreenhouseProvider({
      httpClient: { get: async () => { throw new Error("timeout of 8000ms exceeded"); } },
    });
    await assert.rejects(() => ghTimeout.fetchBoardJobs({ boardToken: "stripe", company: "Stripe" }), /timeout/i);

    const ghMalformed = new GreenhouseProvider({
      httpClient: { get: async () => ({ data: "<html>Bad Gateway</html>" }) },
    });
    await assert.rejects(() => ghMalformed.fetchBoardJobs({ boardToken: "stripe", company: "Stripe" }), /Malformed/i);
  });

  it("Section 5 & 6: handles employer alias dedup, expired exclusion, and all 6 candidate matching cases cleanly", async () => {
    // Employer alias dedup ("Stripe, Inc." vs "Stripe") + expired exclusion
    const verifier = new JobVerificationService();
    const deduped = verifier.deduplicateJobs([
      {
        id: "adz-alias",
        title: "Backend Engineer",
        company: "Stripe, Inc.",
        location: "Remote",
        source: "adzuna",
        sourceType: "authorized_api_feed",
        url: "https://www.adzuna.com/1",
      },
      {
        id: "gh-alias",
        title: "Backend Engineer",
        company: "Stripe",
        location: "Remote",
        source: "greenhouse",
        boardToken: "stripe",
        sourceType: "official_ats",
        url: "https://boards.greenhouse.io/stripe/jobs/444",
      },
    ]);
    assert.equal(deduped.length, 1);
    assert.equal(deduped[0].sourceType, "official_ats");

    // Candidate matching edge cases
    const matchSvc = new JobMatchService();
    const eligSvc = new JobEligibilityService();

    // Missing candidate evidence -> null score, insufficient_user_profile
    const noEvidence = matchSvc.match({
      skills: [],
      jobAnalysis: { role: "Backend Engineer", requiredSkills: ["Node.js"] },
    });
    assert.equal(noEvidence.score, null);
    assert.equal(noEvidence.status, "insufficient_user_profile");

    // Insufficient experience + wrong grad year + strong skill match -> separated scores & failed eligibility
    const srJob = {
      role: "Senior Backend Engineer",
      requiredSkills: ["Node.js", "PostgreSQL", "Docker"],
      preferredSkills: [],
      technologies: ["Node.js", "PostgreSQL", "Docker"],
      experienceLevel: "5+ years",
      minExperienceYears: 5,
      education: "B.Tech Computer Science",
      graduationYearEligibility: [2024],
    };
    const strongSkills = matchSvc.match({
      skills: ["Node.js", "PostgreSQL", "Docker"],
      careerGoal: "Backend Engineer",
      jobAnalysis: srJob,
      candidateLocation: "Remote",
      jobLocation: "Remote",
      candidateExperience: 0,
      candidateEducation: "B.Tech",
      candidateGraduationYear: 2026,
    });
    const failedElig = eligSvc.evaluate({
      jobAnalysis: srJob,
      match: strongSkills,
      candidateExperience: 0,
      candidateGraduationYear: 2026,
    });
    assert.ok(strongSkills.skillMatchScore >= 80);
    assert.equal(failedElig.eligible, false);
    assert.equal(failedElig.eligibilityLabel, "Does not meet stated requirements");

    // Eligible fresher
    const fresherJob = {
      role: "Graduate Engineer",
      requiredSkills: ["Node.js", "React"],
      preferredSkills: [],
      technologies: ["Node.js", "React"],
      experienceLevel: "Fresher",
      minExperienceYears: 0,
      graduationYearEligibility: [2026],
    };
    const fresherMatch = matchSvc.match({
      skills: ["Node.js", "React"],
      careerGoal: "Graduate Engineer",
      jobAnalysis: fresherJob,
      candidateLocation: "Remote",
      jobLocation: "Remote",
      candidateExperience: 0,
      candidateGraduationYear: 2026,
    });
    const fresherElig = eligSvc.evaluate({
      jobAnalysis: fresherJob,
      match: fresherMatch,
      candidateExperience: 0,
      candidateGraduationYear: 2026,
    });
    assert.equal(fresherElig.eligible, true);

    // India country + Bangalore<->Bengaluru geographic compatibility
    const blrMatch = matchSvc.match({
      skills: ["Node.js", "React"],
      careerGoal: "Software Engineer",
      jobAnalysis: { ...fresherJob, role: "Software Engineer", location: "Bangalore" },
      candidateLocation: "India",
      jobLocation: "Bangalore",
      candidateExperience: 0,
      candidateGraduationYear: 2026,
    });
    const blrElig = eligSvc.evaluate({
      jobAnalysis: { ...fresherJob, role: "Software Engineer", location: "Bangalore" },
      match: blrMatch,
      candidateLocation: "India",
      candidateExperience: 0,
      candidateGraduationYear: 2026,
    });
    assert.equal(blrElig.eligible, true);
  });
});

describe("Opportunities 2.1 — India-First Official Coverage, Evidence & Domain Filters", () => {
  it("stores corporate verificationEvidence on all 20 employers and validates India/EU ATS hosts cleanly", () => {
    assert.ok(OFFICIAL_EMPLOYER_REGISTRY.length >= 20);
    for (const emp of OFFICIAL_EMPLOYER_REGISTRY) {
      assert.ok(emp.verificationEvidence?.careersPageUrl, `${emp.company} missing careersPageUrl evidence`);
      assert.ok(emp.verificationEvidence?.atsApiEndpoint, `${emp.company} missing atsApiEndpoint evidence`);
      assert.ok(emp.verificationEvidence?.verifiedAt, `${emp.company} missing verifiedAt`);
    }

    // EU Greenhouse host for Groww + corporate career hosts for MongoDB, Rubrik, Datadog
    assert.equal(
      verifyAtsOwnership("job-boards.eu.greenhouse.io", "/groww/jobs/4970739101", {
        company: "Groww",
        source: "greenhouse",
        boardToken: "groww",
      }).verified,
      true
    );
    assert.equal(
      verifyAtsOwnership("job-boards.eu.greenhouse.io", "/otherboard/jobs/1", {
        company: "Groww",
        source: "greenhouse",
        boardToken: "groww",
      }).verified,
      false
    );
    assert.equal(
      verifyAtsOwnership("www.mongodb.com", "/careers/job/", {
        company: "MongoDB",
        source: "greenhouse",
        boardToken: "mongodb",
      }).verified,
      true
    );
    assert.equal(
      verifyAtsOwnership("browserstack.wd3.myworkdayjobs.com", "/en-US/External/job/India-Remote/QA_JR1", {
        company: "BrowserStack",
        source: "workday",
        boardToken: "External",
      }).verified,
      true
    );
  });

  it("supports India city synonyms, MCA/B.Tech extraction, 2026 batch lists, QA/AI families, and refuses title-only fresher tricks", () => {
    const extracted = extractStructuredJobFields({
      title: "Graduate Engineer Trainee — QA Automation",
      description: "Hiring B.Tech / B.E. / MCA graduates from 2025/2026 batch with Selenium, Playwright, Python skills.",
      location: "Bengaluru, India",
    });
    assert.deepEqual(extracted.graduationYearEligibility, [2025, 2026]);
    assert.match(extracted.educationRequirements, /b\.?tech/i);
    assert.ok(extracted.requiredSkills.includes("Selenium"));
    assert.ok(extracted.requiredSkills.includes("Playwright"));

    const filterSvc = new JobFilterService();
    const titleTrapJob = {
      title: "Graduate Trainee Software Engineer",
      company: "Example",
      location: "Hyderabad, India",
      description: "Requires 4+ years of backend software development experience in Python.",
      sourceType: "official_ats",
      minExperienceYears: 4,
      experienceLevel: "mid",
    };
    const genuine2026QaJob = {
      title: "SDET / QA Automation Trainee",
      company: "Freshworks",
      location: "Chennai, India",
      description: "Entry-level 2026 batch B.Tech/MCA opportunity using Playwright and Python. 0-1 years experience.",
      sourceType: "official_ats",
      experienceLevel: "fresher",
      minExperienceYears: 0,
      graduationYearEligibility: [2026],
      educationRequirements: "B.Tech / MCA",
      requiredSkills: ["Playwright", "Python"],
    };

    const qaIndiaFiltered = filterSvc.filter({
      jobs: [titleTrapJob, genuine2026QaJob],
      location: "India",
      fresherOnly: true,
      graduationYear: 2026,
      education: "MCA",
      jobFamily: "qa_testing",
      officialOnly: true,
    });
    assert.equal(qaIndiaFiltered.length, 1);
    assert.equal(qaIndiaFiltered[0].company, "Freshworks");

    // Verify Bangalore <-> Bengaluru synonym
    const blrFiltered = filterSvc.filter({
      jobs: [
        {
          title: "Backend Engineer",
          company: "Groww",
          location: "Bengaluru, Karnataka, India",
          description: "Go & Microservices",
          sourceType: "official_ats",
        },
      ],
      location: "Bangalore",
      officialOnly: true,
    });
    assert.equal(blrFiltered.length, 1);
  });

  it("reports transparent coverage metrics and distinguishes incompleteSearch on provider failure", async () => {
    const hub = new JobDiscoveryHubService({
      discoveredJobModel: {
        db: { readyState: 1 },
        find: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }),
        bulkWrite: async () => {},
      },
      providers: {
        greenhouse: {
          fetchBoardJobs: async (emp) => {
            if (emp.employerId === "groww") {
              throw new Error("timeout of 8000ms exceeded");
            }
            return [
              {
                id: `gh:${emp.boardToken}:1`,
                jobKey: `greenhouse:${emp.boardToken}:1`,
                title: "2026 Graduate Software Engineer",
                company: emp.company,
                normalizedCompany: emp.company.toLowerCase(),
                employerDomain: emp.officialDomain,
                boardToken: emp.boardToken,
                location: "Bengaluru, India",
                description: "Hiring 2026 B.Tech freshers with Python and Node.js. 0-1 years experience.",
                experienceLevel: "fresher",
                minExperienceYears: 0,
                graduationYearEligibility: [2026],
                requiredSkills: ["Python", "Node.js"],
                url: `https://boards.greenhouse.io/${emp.boardToken}/jobs/1`,
                source: "greenhouse",
                sourceProvider: "greenhouse",
                sourceType: "official_ats",
                applicationAvailabilityStatus: "Status Unconfirmed",
              },
            ];
          },
        },
        lever: { fetchBoardJobs: async () => [] },
        ashby: { fetchBoardJobs: async () => [] },
        smartrecruiters: { fetchBoardJobs: async () => [] },
        workday: { fetchBoardJobs: async () => [] },
        adzuna: { search: async () => ({ jobs: [], providerMeta: { provider: "adzuna", available: true, count: 0 } }) },
      },
    });
    hub._loadCandidateContext = async () => ({
      skills: ["Python", "Node.js"],
      careerGoal: "Software Engineer",
      candidateLocation: "India",
      candidateExperience: 0,
      candidateEducation: "B.Tech",
      candidateGraduationYear: 2026,
      profilePreferences: { experienceLevel: "fresher", graduationYear: 2026 },
    });

    const result = await hub.searchOpportunities({
      userId: "u-india-2026",
      query: "Software Engineer",
      location: "India",
      maxBoards: 3,
    });

    assert.equal(result.coverage.registeredEmployers, 20);
    assert.ok(result.coverage.indiaRelevantRoles >= 1);
    assert.ok(result.coverage.fresherGraduateRoles >= 1);
    assert.equal(result.coverage.incompleteSearch, true);
    assert.ok(result.coverage.providerFailures.some((f) => f.employer === "Groww"));
  });
});

describe("Opportunities 2.2 — Parsing Accuracy, Profile Propagation & Rate-Limit Resilience", () => {
  it("prevents false skill/degree extraction on English homographs and excludes senior associates from fresher buckets", () => {
    const hrFields = extractStructuredJobFields({
      title: "Senior Associate - People & Culture",
      description:
        "You will be working across India teams to spark innovation and go to market faster. Latency is under 50ms. Freshers can explore internships elsewhere.",
      location: "Bengaluru, India",
    });
    assert.equal(hrFields.requiredSkills.includes("Go"), false);
    assert.equal(hrFields.requiredSkills.includes("Spark"), false);
    assert.equal(hrFields.educationRequirements, null);
    assert.equal(hrFields.experienceLevel, "senior");
    assert.equal(isGenuineFresherJob({ title: "Senior Associate - People & Culture", ...hrFields }), false);

    const techFields = extractStructuredJobFields({
      title: "Graduate Software Engineer (Golang / Apache Spark)",
      description:
        "Requirements: B.Tech in Computer Science. Build REST APIs using Go, Python, and Apache Spark pipelines.",
      location: "Hyderabad, India",
    });
    assert.equal(techFields.requiredSkills.includes("Go"), true);
    assert.equal(techFields.requiredSkills.includes("Spark"), true);
    assert.equal(techFields.requiredSkills.includes("REST"), true);
    assert.match(String(techFields.educationRequirements || ""), /b\.?\s*tech/i);
    assert.equal(isGenuineFresherJob({ title: "Graduate Software Engineer", ...techFields }), true);
  });

  it("propagates targetRoles and preferredLocations while rejecting degree and batch mismatches honestly", () => {
    const matcher = new JobMatchService();
    const elig = new JobEligibilityService();
    const ranker = new JobRankingService();

    const qaJob = {
      title: "Associate QA Automation Engineer",
      location: "Hyderabad, India",
      requiredSkills: ["Python", "Playwright", "SQL"],
      minExperienceYears: 0,
      experienceRequirements: "0-1 years",
      educationRequirements: "B.Tech in CSE",
      graduationYearEligibility: [2026],
      url: "https://boards.greenhouse.io/razorpay/jobs/999",
      canonicalUrl: "https://boards.greenhouse.io/razorpay/jobs/999",
      sourceType: "official_ats",
      applicationAvailabilityStatus: "Accepting Applications",
    };

    const qaMatch = matcher.match({
      skills: ["Python", "SQL", "JavaScript", "Playwright"],
      careerGoal: "Software Engineer",
      targetRoles: ["Software Engineer", "QA Engineer", "Backend Developer"],
      jobAnalysis: qaJob,
      candidateLocation: "Chennai",
      candidatePreferredLocations: ["Bengaluru", "Hyderabad"],
      jobLocation: qaJob.location,
      candidateExperience: 0,
      candidateEducation: "B.Tech CSE",
      candidateGraduationYear: 2026,
    });
    const qaElig = elig.evaluate({
      jobAnalysis: qaJob,
      match: qaMatch,
      candidateLocation: "Chennai",
      candidatePreferredLocations: ["Bengaluru", "Hyderabad"],
      candidateExperience: 0,
      candidateEducation: "B.Tech CSE",
      candidateGraduationYear: 2026,
    });

    assert.equal(qaMatch.roleAligned, true);
    assert.equal(qaElig.eligible, true);

    const ranked = ranker.rank([{ job: qaJob, match: qaMatch, eligibility: qaElig }]);
    const exp = ranked.rankedJobs[0].explanation;
    assert.equal(typeof exp.skillMatchScore, "number");
    assert.ok(Array.isArray(exp.eligibilityReasons) && exp.eligibilityReasons.length > 0);
    assert.equal(exp.requiredExperience, "0-1 years");
    assert.match(String(exp.graduationYearRequirements), /2026/);
    assert.equal(exp.verifiedUrl, "https://boards.greenhouse.io/razorpay/jobs/999");

    // Degree mismatch: CA / Chartered Accountant role must be rejected for B.Tech CSE
    const caJob = {
      title: "Assistant Manager - Business Finance | CA pass-out 2026",
      location: "Bengaluru, India",
      requiredSkills: [],
      minExperienceYears: 0,
      educationRequirements: "CA / Chartered Accountant",
      graduationYearEligibility: [2026],
    };
    const caElig = elig.evaluate({
      jobAnalysis: caJob,
      match: { score: 25, matchedRequired: [], missingRequired: [], roleAligned: false },
      candidateLocation: "Bengaluru",
      candidatePreferredLocations: ["Bengaluru"],
      candidateExperience: 0,
      candidateEducation: "B.Tech",
      candidateGraduationYear: 2026,
    });
    assert.equal(caElig.eligible, false);
    assert.equal(caElig.failures.some((f) => f.type === "degree_mismatch"), true);
  });

  it("enforces HTTP 429 cooldown without re-hammering rate-limited provider endpoints", async () => {
    let callCount = 0;
    const hub = new JobDiscoveryHubService({
      providers: {
        workday: {
          fetchBoardJobs: async () => {
            callCount += 1;
            const err = new Error("Request failed with status code 429");
            err.response = { status: 429 };
            throw err;
          },
        },
      },
    });
    const employer = {
      employerId: "paypal",
      company: "PayPal",
      atsProvider: "workday",
      boardToken: "paypal",
      officialDomain: "paypal.com",
    };

    const first = await hub._fetchEmployerBoardCached(employer, { query: "software", location: "India" });
    assert.equal(first.meta.available, false);
    assert.equal(first.meta.rateLimited, true);
    assert.equal(callCount, 1);

    const second = await hub._fetchEmployerBoardCached(employer, { query: "software", location: "India" });
    assert.equal(second.meta.available, false);
    assert.equal(second.meta.rateLimited, true);
    assert.equal(callCount, 1);
  });
});

describe("Opportunities 2.3.1 — Verification Redirect SSRF & Dedicated Rate Limiter", () => {
  it("blocks private, loopback, and cloud metadata targets at intermediate redirect hops before fetching", async () => {
    const calledUrls = [];
    const verifier = new JobVerificationService({
      httpClient: {
        get: async (url) => {
          calledUrls.push(url);
          if (url === "https://boards.greenhouse.io/stripe/jobs/1") {
            return {
              status: 302,
              headers: { location: "http://169.254.169.254/latest/meta-data/" },
            };
          }
          if (url === "https://boards.greenhouse.io/stripe/jobs/2") {
            return {
              status: 302,
              headers: { location: "http://127.0.0.1:5000/api/health" },
            };
          }
          if (url === "https://boards.greenhouse.io/stripe/jobs/3") {
            return {
              status: 302,
              headers: { location: "http://10.0.0.5/internal" },
            };
          }
          return { status: 200, data: "should not reach" };
        },
      },
    });

    for (const badId of [1, 2, 3]) {
      const res = await verifier.verifyLive(
        {
          company: "Stripe",
          url: `https://boards.greenhouse.io/stripe/jobs/${badId}`,
          canonicalUrl: `https://boards.greenhouse.io/stripe/jobs/${badId}`,
          sourceType: "official_ats",
        },
        { skipDnsLookup: true }
      );
      assert.equal(res.sourceVerificationStatus, "Verification Unavailable");
      assert.equal(res.applicationAvailabilityStatus, "Status Unconfirmed");
    }

    assert.equal(calledUrls.length, 3);
    assert.equal(calledUrls.some((u) => /169\.254\.|127\.0\.0\.1|10\.0\.0\.5/.test(u)), false);
  });

  it("allows legitimate official ATS multi-hop redirects and confirms open controls", async () => {
    const visited = [];
    const verifier = new JobVerificationService({
      httpClient: {
        get: async (url) => {
          visited.push(url);
          if (url === "https://boards.greenhouse.io/rubrik/jobs/8166537") {
            return {
              status: 302,
              headers: { location: "https://www.rubrik.com/company/careers/departments/job.8166537?gh_jid=8166537" },
            };
          }
          return {
            status: 200,
            data: "<html><body><button>Apply for this job</button></body></html>",
          };
        },
      },
    });

    const verified = await verifier.verifyLive(
      {
        company: "Rubrik",
        sourceProvider: "greenhouse",
        boardToken: "rubrik",
        url: "https://boards.greenhouse.io/rubrik/jobs/8166537",
        canonicalUrl: "https://boards.greenhouse.io/rubrik/jobs/8166537",
        sourceType: "official_ats",
      },
      { skipDnsLookup: true }
    );

    assert.deepEqual(visited, [
      "https://boards.greenhouse.io/rubrik/jobs/8166537",
      "https://www.rubrik.com/company/careers/departments/job.8166537?gh_jid=8166537",
    ]);
    assert.equal(verified.applicationAvailabilityStatus, "Accepting Applications");
  });

  it("mounts dedicated verificationLimiter on /verify and /verify-url and returns HTTP 429 when exceeded", async () => {
    const opportunitiesRoutes = require("../routes/opportunitiesRoutes");
    const { createVerificationLimiter, verificationLimiter } = require("../middleware/rateLimiters");

    const verifyLayer = opportunitiesRoutes.stack.find((l) => l.route?.path === "/verify");
    const verifyUrlLayer = opportunitiesRoutes.stack.find((l) => l.route?.path === "/verify-url");
    assert.ok(verifyLayer?.route?.stack?.some((s) => s.handle === verificationLimiter));
    assert.ok(verifyUrlLayer?.route?.stack?.some((s) => s.handle === verificationLimiter));

    const express = require("express");
    const app = express();
    const tightLimiter = createVerificationLimiter({
      windowMs: 60000,
      limit: 2,
      skip: () => false,
    });
    app.post("/test-verify", tightLimiter, (_req, res) => res.status(200).json({ ok: true }));

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    try {
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}/test-verify`;
      const r1 = await fetch(baseUrl, { method: "POST" });
      const r2 = await fetch(baseUrl, { method: "POST" });
      const r3 = await fetch(baseUrl, { method: "POST" });
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      assert.ok(r3.headers.get("retry-after"));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
