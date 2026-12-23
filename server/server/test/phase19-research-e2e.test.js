"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  careerResearchService,
  validateUrlForSSRF,
  SSRFSecurityError,
  isPrivateIPv4,
  isPrivateIPv6,
} = require("../services/research/careerResearch.service");
const { jobSearchService } = require("../services/jobs/jobSearch.service");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");

test("Phase 19 Research: Real Job Search Engine & Sourced Career Requirements", async () => {
  // Test jobSearchService parameter normalization and structure
  assert.equal(typeof jobSearchService.search, "function");

  // Query live Adzuna listings or verify honest API behavior
  try {
    const results = await jobSearchService.search({
      query: "software engineer",
      country: "in",
      resultsPerPage: 5,
    });
    assert.ok(results, "Search results object must exist");
    assert.ok(Array.isArray(results.jobs), "Jobs array must be returned");
    if (results.jobs.length > 0) {
      const first = results.jobs[0];
      assert.ok(first.title, "Job must have a title");
      assert.ok(first.company, "Job must have a company");
    }
  } catch (err) {
    // If external credentials expire or rate limit, must return standard error code
    assert.ok(["JOB_PROVIDER_UNAVAILABLE", "ERR_BAD_REQUEST"].includes(err.code) || err.statusCode === 503);
  }
});

test("Phase 19 Research: Router Intent Classification for External Research", () => {
  const r1 = agentRouter.classify("Research company Infosys tech stack and interview process");
  assert.equal(r1.intent, "career_research");
  assert.equal(r1.agent, "research_agent");
  assert.ok(r1.tools.includes("career_web_search") || r1.tools.includes("company_research"));

  const r2 = agentRouter.classify("What skills are currently required for AI Engineer jobs?");
  assert.equal(r2.intent, "career_research");
  assert.equal(r2.agent, "research_agent");

  const r3 = agentRouter.classify("Web search for remote Go backend roles");
  assert.equal(r3.intent, "career_research");
  assert.equal(r3.agent, "research_agent");
});

test("Phase 19 Research: Career Web Search Provider Availability Truthfulness", async () => {
  // If TAVILY_API_KEY is not set, must report honestly without generating fake search results
  const originalKey = process.env.TAVILY_API_KEY;
  try {
    delete process.env.TAVILY_API_KEY;
    const res = await careerResearchService.searchWeb("Golang backend salary trends");
    assert.equal(res.available, false);
    assert.equal(res.code, "RESEARCH_PROVIDER_NOT_CONFIGURED");
    assert.equal(res.results.length, 0);
    assert.ok(res.message.includes("No simulated or fake web results"));
  } finally {
    if (originalKey) process.env.TAVILY_API_KEY = originalKey;
  }
});

test("Phase 19 Research: Public Page Extraction with SSRF Guard", async () => {
  // 1. Prohibited private address must throw SSRFSecurityError
  await assert.rejects(
    async () => {
      await careerResearchService.researchCareerPage("http://127.0.0.1:8080/admin");
    },
    (err) => err instanceof SSRFSecurityError && err.code === "SSRF_PROHIBITED"
  );

  // 2. Cloud metadata endpoint must throw SSRFSecurityError
  await assert.rejects(
    async () => {
      await careerResearchService.researchCareerPage("http://169.254.169.254/latest/meta-data/");
    },
    (err) => err instanceof SSRFSecurityError && err.code === "SSRF_PROHIBITED"
  );

  // 3. Prohibited schemes
  await assert.rejects(
    async () => {
      await careerResearchService.researchCareerPage("file:///etc/passwd");
    },
    (err) => err instanceof SSRFSecurityError
  );
});

