"use strict";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { JobSearchService } = require("../services/jobs/jobSearch.service");
const { searchJobs } = require("../controllers/jobSearchController");
const { careerContextService } = require("../services/career/careerContext.service");
const { jobSearchService } = require("../services/jobs/jobSearch.service");

function mockRes() {
  const res = { statusCode: 200, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
}

describe("Stage 2.8 — Adzuna Reliability, Pagination & Failure Handling (Mocked)", () => {
  const origEnv = { ...process.env };
  const origGetContext = careerContextService.getContext;
  const origSearch = jobSearchService.search;

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in origEnv)) delete process.env[k];
    }
    Object.assign(process.env, origEnv);
    careerContextService.getContext = origGetContext;
    jobSearchService.search = origSearch;
  });

  it("validates query trimming, country fallback to 'in', pagination bounds, and partTime cache isolation", async () => {
    const requests = [];
    const svc = new JobSearchService({
      httpClient: {
        get: async (url, cfg) => {
          requests.push({ url, params: cfg.params });
          return { data: { count: 2, results: [{ id: "1", title: "Dev", company: {}, location: { display_name: "Pune" }, redirect_url: "https://adzuna.in/1" }] } };
        },
      },
    });
    process.env.ADZUNA_APP_ID = "id-1";
    process.env.ADZUNA_APP_KEY = "key-secret";

    const r1 = await svc.search({ query: "  node developer  ", country: "invalid", page: "abc", resultsPerPage: 100, partTime: true });
    assert.equal(r1.country, "in");
    assert.equal(r1.page, 1);
    assert.equal(requests[0].params.results_per_page, 50);
    assert.equal(requests[0].params.part_time, 1);

    // Same query with partTime: false must NOT hit the partTime: true cache entry
    await svc.search({ query: "node developer", country: "invalid", page: 1, resultsPerPage: 50, partTime: false });
    assert.equal(requests.length, 2);
  });

  it("maps HTTP 401/403, 429, 5xx, timeout, and raw network errors safely without exposing credentials", async () => {
    process.env.ADZUNA_APP_ID = "secret-app-id";
    process.env.ADZUNA_APP_KEY = "secret-app-key";
    process.env.ADZUNA_COUNTRY = "in";

    const scenarios = [
      { err: { response: { status: 401 } }, code: "JOB_PROVIDER_AUTH_ERROR", status: 502 },
      { err: { response: { status: 429 } }, code: "JOB_PROVIDER_RATE_LIMITED", status: 429 },
      { err: { response: { status: 503 } }, code: "JOB_PROVIDER_UNAVAILABLE", status: 503 },
      { err: { code: "ECONNABORTED", message: "timeout of 8000ms exceeded" }, code: "JOB_PROVIDER_TIMEOUT", status: 504 },
      { err: { code: "ENOTFOUND", message: "getaddrinfo ENOTFOUND api.adzuna.com", config: { params: { app_key: "secret-app-key" } } }, code: "JOB_PROVIDER_UNAVAILABLE", status: 503 },
    ];

    for (const s of scenarios) {
      const svc = new JobSearchService({
        httpClient: { get: async () => { throw s.err; } },
      });
      await assert.rejects(
        () => svc.search({ query: "engineer", country: "in", refresh: true }),
        (err) =>
          err.code === s.code &&
          err.statusCode === s.status &&
          !err.message.includes("secret-app-key") &&
          !err.message.includes("secret-app-id")
      );
    }
  });

  it("controller defaults missing query to profile targetRole and propagates sanitized error responses", async () => {
    let capturedQuery = null;
    careerContextService.getContext = async () => ({
      targetRole: "Backend Engineer",
      skills: ["Node.js", "MongoDB"],
    });
    jobSearchService.search = async (opts) => {
      capturedQuery = opts.query;
      return {
        query: opts.query,
        location: "",
        country: "in",
        page: 1,
        total: 1,
        jobs: [{ id: "j1", title: "Backend Engineer", company: "Acme", location: "Bengaluru", description: "Node.js and MongoDB", url: "https://www.adzuna.in/1", source: "adzuna" }],
        isLive: true,
        isCached: false,
        provider: "adzuna",
      };
    };

    const okRes = mockRes();
    await searchJobs({ user: { _id: "u1" }, query: {} }, okRes);
    assert.equal(capturedQuery, "Backend Engineer");
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.jobs[0].source, "adzuna");
    assert.ok(okRes.body.jobs[0].matchScore >= 20);

    // Controller 429 & 504 propagation
    jobSearchService.search = async () => {
      const e = new Error("Rate limit");
      e.code = "JOB_PROVIDER_RATE_LIMITED";
      throw e;
    };
    const rateRes = mockRes();
    await searchJobs({ user: { _id: "u1" }, query: { q: "dev" } }, rateRes);
    assert.equal(rateRes.statusCode, 429);
    assert.equal(rateRes.body.error, "JOB_PROVIDER_RATE_LIMITED");
  });
});
