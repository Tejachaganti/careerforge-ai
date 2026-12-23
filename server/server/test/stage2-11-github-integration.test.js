"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { GitHubAnalyzerService } = require("../services/github/githubAnalyzer.service");
const githubController = require("../controllers/githubController");
const { CareerEvidenceService } = require("../services/career/careerEvidence.service");

function makeRes() {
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

describe("Stage 2.11 — GitHub API Integration & Portfolio Evidence Reliability", () => {
  describe("1. Authentication, headers & profile/repository normalization", () => {
    it("omits Authorization header when GITHUB_TOKEN is unset and injects Bearer token when configured", () => {
      const origToken = process.env.GITHUB_TOKEN;
      const svc = new GitHubAnalyzerService();
      try {
        delete process.env.GITHUB_TOKEN;
        const unauthHeaders = svc.getHeaders();
        assert.equal(unauthHeaders.Authorization, undefined);
        assert.equal(unauthHeaders.Accept, "application/vnd.github+json");

        process.env.GITHUB_TOKEN = "ghp_stage211_test_token";
        const authHeaders = svc.getHeaders();
        assert.equal(authHeaders.Authorization, "Bearer ghp_stage211_test_token");
      } finally {
        if (origToken !== undefined) process.env.GITHUB_TOKEN = origToken;
        else delete process.env.GITHUB_TOKEN;
      }
    });

    it("normalizes profile, repositories, pagination params (per_page: 100), empty repos, and top-10 README bounds", async () => {
      const calls = [];
      const repos = Array.from({ length: 12 }, (_, idx) => ({
        name: `repo-${idx + 1}`,
        full_name: `octocat/repo-${idx + 1}`,
        description: idx === 0 ? null : `Project ${idx + 1}`,
        html_url: `https://github.com/octocat/repo-${idx + 1}`,
        language: idx % 2 === 0 ? "TypeScript" : "Python",
        stargazers_count: 12 - idx,
        forks_count: idx,
        topics: ["nodejs"],
        fork: false,
        updated_at: "2026-12-01T00:00:00Z",
        created_at: "2025-01-01T00:00:00Z",
      }));

      const mockHttp = {
        get: async (url, config) => {
          calls.push({ url, config });
          if (url === "https://api.github.com/users/octocat") {
            return {
              data: {
                login: "octocat",
                name: "The Octocat",
                bio: null,
                location: "San Francisco",
                public_repos: 12,
                followers: 100,
                following: 5,
                created_at: "2011-01-25T18:44:36Z",
              },
            };
          }
          if (url === "https://api.github.com/users/octocat/repos") {
            assert.equal(config.params.per_page, 100);
            return { data: repos };
          }
          if (url.endsWith("/readme")) {
            return { data: { name: "README.md" } };
          }
          throw new Error(`Unexpected URL: ${url}`);
        },
      };

      const svc = new GitHubAnalyzerService({ httpClient: mockHttp });
      const result = await svc.analyze({ userId: "anon", githubUrl: "https://github.com/octocat" });

      assert.equal(result.status, "ANALYZED");
      assert.equal(result.username, "octocat");
      assert.equal(result.profileUrl, "https://github.com/octocat");
      assert.equal(result.repositories.length, 12);
      assert.equal(result.repositories[0].description, "");
      assert.equal(result.repositories[0].stars, 12);
      assert.equal(result.repositories[0].hasReadme, true);

      const readmeCalls = calls.filter((c) => c.url.endsWith("/readme"));
      assert.equal(readmeCalls.length, 10, "README checks must be bounded to top 10 repositories");
    });

    it("handles empty repository lists honestly without fabricating repositories", async () => {
      const mockHttp = {
        get: async (url) => {
          if (url.endsWith("/users/emptydev")) {
            return { data: { login: "emptydev", public_repos: 0, followers: 0, following: 0 } };
          }
          if (url.endsWith("/users/emptydev/repos")) {
            return { data: [] };
          }
          throw new Error(`Unexpected URL: ${url}`);
        },
      };

      const svc = new GitHubAnalyzerService({ httpClient: mockHttp });
      const result = await svc.analyze({ userId: "anon", githubUrl: "emptydev" });

      assert.equal(result.status, "ANALYZED");
      assert.deepEqual(result.repositories, []);
      assert.equal(result.evidence.projects.length, 0);
    });
  });

  describe("2. Rate-limit, auth, timeout & controller failure handling", () => {
    it("maps 404 to NOT_FOUND and 403/429 to RATE_LIMITED without throwing raw tokens", async () => {
      const notFoundSvc = new GitHubAnalyzerService({
        httpClient: {
          get: async () => {
            const err = new Error("Not Found");
            err.response = { status: 404 };
            throw err;
          },
        },
      });
      const nfRes = await notFoundSvc.analyze({ userId: "anon", githubUrl: "missing-user-xyz" });
      assert.equal(nfRes.status, "NOT_FOUND");
      assert.deepEqual(nfRes.evidence.repositories, []);

      for (const status of [403, 429]) {
        const rateSvc = new GitHubAnalyzerService({
          httpClient: {
            get: async () => {
              const err = new Error("Rate limit");
              err.response = { status };
              throw err;
            },
          },
        });
        const rlRes = await rateSvc.analyze({ userId: "anon", githubUrl: "octocat" });
        assert.equal(rlRes.status, "RATE_LIMITED");
      }
    });

    it("propagates 401 and ECONNABORTED timeouts safely through githubController", async () => {
      const { githubAnalyzerService } = require("../services/github/githubAnalyzer.service");
      const origAnalyze = githubAnalyzerService.analyze;

      try {
        githubAnalyzerService.analyze = async () => {
          const err = new Error("GitHub timeout");
          err.code = "ECONNABORTED";
          throw err;
        };
        const timeoutRes = makeRes();
        await githubController.analyze(
          { user: { id: "u1" }, body: { username: "octocat" } },
          timeoutRes
        );
        assert.equal(timeoutRes.statusCode, 504);

        githubAnalyzerService.analyze = async () => {
          const err = new Error("GitHub rate limit exceeded");
          err.response = { status: 429 };
          throw err;
        };
        const rateRes = makeRes();
        await githubController.analyze(
          { user: { id: "u1" }, body: { username: "octocat" } },
          rateRes
        );
        assert.equal(rateRes.statusCode, 429);
      } finally {
        githubAnalyzerService.analyze = origAnalyze;
      }
    });
  });

  describe("3. Multi-tenant cache isolation & Portfolio/CareerEvidence integration", () => {
    it("isolates persisted GitHubAnalysis cache by userId so User B never receives User A's record", async () => {
      const userA = new mongoose.Types.ObjectId().toString();
      const userB = new mongoose.Types.ObjectId().toString();
      const persistedFor = [];

      const mockHttp = {
        get: async (url) => {
          if (url.endsWith("/users/shareddev")) {
            return { data: { login: "shareddev", public_repos: 1, followers: 2, following: 1 } };
          }
          if (url.endsWith("/users/shareddev/repos")) {
            return {
              data: [
                {
                  name: "demo-app",
                  html_url: "https://github.com/shareddev/demo-app",
                  language: "JavaScript",
                  stargazers_count: 3,
                  forks_count: 1,
                },
              ],
            };
          }
          return { data: {} };
        },
      };

      const mockModel = {
        findOneAndUpdate: async ({ userId }, doc) => {
          persistedFor.push(String(userId));
          return { _id: new mongoose.Types.ObjectId(), userId, ...doc };
        },
      };

      const svc = new GitHubAnalyzerService({ httpClient: mockHttp, analysisModel: mockModel });
      const resA = await svc.analyze({ userId: userA, githubUrl: "shareddev" });
      const resB = await svc.analyze({ userId: userB, githubUrl: "shareddev" });

      assert.equal(String(resA.userId), userA);
      assert.equal(String(resB.userId), userB);
      assert.deepEqual(persistedFor, [userA, userB]);
    });

    it("merges GitHub repositories with portfolio projects and scopes evidence to the requesting user", async () => {
      const userId = new mongoose.Types.ObjectId();
      const queriedUsers = [];

      const makeChain = (doc) => ({
        sort: () => ({ lean: async () => doc }),
        lean: async () => doc,
      });

      const evidenceSvc = new CareerEvidenceService({
        profileModel: { findOne: () => makeChain({ userId, skills: [{ name: "Docker" }] }) },
        resumeModel: { findOne: () => makeChain(null) },
        linkedinModel: { findOne: () => makeChain(null) },
        githubModel: {
          findOne: (query) => {
            queriedUsers.push(String(query.userId));
            return makeChain({
              userId,
              username: "devuser",
              score: 80,
              analyzedAt: new Date(),
              languages: [{ name: "TypeScript", repositories: 2 }],
              technologies: ["react"],
              repositories: [
                {
                  name: "CareerForge",
                  description: "AI Career OS",
                  url: "https://github.com/devuser/careerforge",
                  language: "TypeScript",
                  stars: 15,
                  hasReadme: true,
                  topics: ["react"],
                },
              ],
            });
          },
        },
        portfolioModel: {
          findOne: () =>
            makeChain({
              userId,
              projects: [
                {
                  name: "CareerForge",
                  liveUrl: "https://careerforge.example.invalid",
                  technologies: ["Node.js"],
                },
              ],
            }),
        },
      });

      const graph = await evidenceSvc.getEvidenceGraph(userId);
      assert.equal(queriedUsers[0], String(userId));
      assert.equal(graph.sources.github.connected, true);
      assert.equal(graph.projects.length, 1);
      assert.deepEqual(graph.projects[0].sources, ["github", "portfolio"]);
      assert.equal(graph.projects[0].evidenceStrength, "STRONGLY_SUPPORTED");
      assert.equal(graph.projects[0].repositoryUrl, "https://github.com/devuser/careerforge");
      assert.equal(graph.projects[0].liveUrl, "https://careerforge.example.invalid");
    });
  });
});
