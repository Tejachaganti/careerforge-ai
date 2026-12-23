"use strict";

const axios = require("axios");
const mongoose = require("mongoose");

const GitHubAnalysis = require("../../models/GitHubAnalysis");


const GITHUB_API =
  "https://api.github.com";


const RESERVED_GITHUB_ROUTES = new Set([
  "settings",
  "orgs",
  "features",
  "pricing",
  "explore",
  "topics",
  "pulls",
  "issues",
  "marketplace",
  "login",
  "signup",
  "search",
  "trending",
  "collections",
  "events",
  "about",
  "security",
  "enterprise",
  "team",
  "customer-stories",
  "readme",
]);

function validateUsername(rawName) {
  const name = String(rawName).trim();
  if (!name) {
    throw new TypeError("GitHub username or URL is required.");
  }

  const lower = name.toLowerCase();
  if (RESERVED_GITHUB_ROUTES.has(lower)) {
    throw new Error(`Invalid GitHub profile URL: "${name}" is a GitHub system route, not a user profile.`);
  }

  // GitHub username regex: alphanumeric or single hyphens/underscores, 1-39 characters, cannot start or end with hyphen
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9_]|-(?=[a-zA-Z0-9_])){0,38}$/.test(name)) {
    throw new Error("Invalid GitHub username or URL format.");
  }

  return name;
}

function cleanUsername(value) {
  if (!value) {
    throw new TypeError("GitHub username or URL is required.");
  }

  let input = String(value).trim().replace(/\/+$/, "");

  // Normalize github.com/... without protocol
  if (/^(?:www\.)?github\.com\//i.test(input)) {
    input = `https://${input}`;
  }

  // URL matching
  if (/^https?:\/\//i.test(input)) {
    let parsed;
    try {
      parsed = new URL(input);
    } catch {
      throw new Error("Invalid GitHub profile URL.");
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "github.com") {
      throw new Error("Invalid URL: must be a github.com profile URL.");
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (!parts.length) {
      throw new Error("Invalid GitHub profile URL.");
    }

    return validateUsername(parts[0]);
  }

  // Username or @username input
  const cleaned = input.replace(/^@/, "").replace(/\/+$/, "");
  if (cleaned.includes("/")) {
    throw new Error("Invalid GitHub profile URL or username format.");
  }

  return validateUsername(cleaned);
}


function normalizeRepository(repo) {
  return {
    name: repo.name,
    fullName: repo.full_name || repo.fullName || repo.name,
    description: repo.description || "",
    url: repo.html_url || repo.url,
    language: repo.language || null,
    stars: Number(repo.stargazers_count ?? repo.stars ?? 0),
    forks: Number(repo.forks_count ?? repo.forks ?? 0),
    topics: Array.isArray(repo.topics) ? repo.topics : [],

    hasReadme:
      null,

    isFork:
      Boolean(
        repo.fork
      ),

    updatedAt:
      repo.updated_at
        ? new Date(
            repo.updated_at
          )
        : null,

    createdAt:
      repo.created_at
        ? new Date(
            repo.created_at
          )
        : null,
  };
}


function calculateLevel(score) {

  if (score >= 85) {
    return "Excellent";
  }

  if (score >= 70) {
    return "Strong";
  }

  if (score >= 55) {
    return "Good";
  }

  if (score >= 35) {
    return "Developing";
  }

  return "Weak";
}


function calculateLanguageStats(
  repositories
) {

  const languageMap =
    new Map();


  for (
    const repo of repositories
  ) {

    if (
      !repo.language
    ) {
      continue;
    }

    const key =
      repo.language
        .trim();


    const existing =
      languageMap.get(
        key
      ) || {

        name: key,

        repositories: 0,

        bytes: 0,
      };


    existing.repositories += 1;

    languageMap.set(
      key,
      existing
    );
  }


  const totalRepositories =
    repositories.filter(
      (repo) =>
        Boolean(
          repo.language
        )
    ).length;


  return Array.from(
    languageMap.values()
  )
    .map(
      (item) => ({

        ...item,

        percentage:
          totalRepositories
            ? Math.round(
                (
                  item.repositories /
                  totalRepositories
                ) *
                  100
              )
            : 0,
      })
    )
    .sort(
      (a, b) =>
        b.repositories -
        a.repositories
    );
}


function extractTechnologies(
  repositories
) {

  const technologySet =
    new Set();


  const knownTechnologyMap = {

    javascript:
      "JavaScript",

    typescript:
      "TypeScript",

    python:
      "Python",

    java:
      "Java",

    "c++":
      "C++",

    c:
      "C",

    "c#":
      "C#",

    go:
      "Go",

    rust:
      "Rust",

    php:
      "PHP",

    ruby:
      "Ruby",

    kotlin:
      "Kotlin",

    swift:
      "Swift",
  };


  const frameworkMap = {
    react: "React",
    nextjs: "Next.js",
    "next.js": "Next.js",
    vue: "Vue",
    angular: "Angular",
    node: "Node.js",
    nodejs: "Node.js",
    docker: "Docker",
    kubernetes: "Kubernetes",
    redis: "Redis",
    mongodb: "MongoDB",
    postgresql: "PostgreSQL",
    graphql: "GraphQL",
    tailwind: "Tailwind CSS",
    fastapi: "FastAPI",
    python: "Python",
    typescript: "TypeScript",
    javascript: "JavaScript",
  };

  for (const repo of repositories) {
    if (repo.language) {
      const key = repo.language.toLowerCase();
      technologySet.add(frameworkMap[key] || knownTechnologyMap[key] || repo.language);
    }

    for (const topic of repo.topics || []) {
      const lower = String(topic).toLowerCase();
      technologySet.add(frameworkMap[lower] || (lower.charAt(0).toUpperCase() + lower.slice(1)));
    }
  }


  return Array.from(
    technologySet
  ).sort();
}


function buildInsights({
  profile,
  repositories,
  repositoryStats,
  languages,
}) {

  const strengths = [];
  const weaknesses = [];
  const recommendations = [];


  const originalProjects =
    repositories.filter(
      (repo) =>
        !repo.isFork
    );


  if (
    originalProjects.length >= 5
  ) {

    strengths.push(
      "Strong original project presence."
    );

  } else if (
    originalProjects.length > 0
  ) {

    strengths.push(
      "GitHub contains original projects."
    );

  } else {

    weaknesses.push(
      "No original repositories were detected."
    );
  }


  if (
    repositoryStats.documented >= 3
  ) {

    strengths.push(
      "Several repositories contain documentation."
    );

  } else {

    weaknesses.push(
      "Repository documentation can be improved."
    );

    recommendations.push(
      "Add clear README files to important projects."
    );
  }


  if (
    repositoryStats.recentlyUpdated >= 3
  ) {

    strengths.push(
      "Recent GitHub activity is visible."
    );

  } else {

    weaknesses.push(
      "Recent development activity is limited."
    );

    recommendations.push(
      "Keep important projects updated with meaningful commits."
    );
  }


  if (
    languages.length >= 3
  ) {

    strengths.push(
      "Demonstrates multiple programming languages."
    );

  } else if (
    languages.length === 1
  ) {

    recommendations.push(
      "Consider adding projects that demonstrate complementary technologies."
    );
  }


  if (
    profile.followers >= 10
  ) {

    strengths.push(
      "GitHub profile has community visibility."
    );
  }


  if (
    profile.publicRepos === 0
  ) {

    recommendations.push(
      "Publish at least one complete project."
    );
  }


  return {

    strengths,

    weaknesses,

    recommendations,
  };
}


function calculateScore({
  profile,
  repositoryStats,
  languages,
}) {

  let score = 0;


  /*
   * Original projects
   */

  score += Math.min(
    repositoryStats.original *
      5,
    25
  );


  /*
   * Documentation
   */

  score += Math.min(
    repositoryStats.documented *
      3,
    15
  );


  /*
   * Activity
   */

  score += Math.min(
    repositoryStats.recentlyUpdated *
      3,
    15
  );


  /*
   * Technology diversity
   */

  score += Math.min(
    languages.length *
      4,
    15
  );


  /*
   * Community signals
   */

  if (
    repositoryStats.totalStars >
    0
  ) {

    score += Math.min(
      repositoryStats.totalStars,
      10
    );
  }


  if (
    repositoryStats.totalForks >
    0
  ) {

    score += Math.min(
      repositoryStats.totalForks *
        2,
      10
    );
  }


  /*
   * Public repositories
   */

  if (
    profile.publicRepos >= 5
  ) {

    score += 5;
  }


  return Math.min(
    Math.round(score),
    100
  );
}


class GitHubAnalyzerService {

  constructor({
    httpClient = axios,
    analysisModel =
      GitHubAnalysis,
    cacheTtlMs = 15 * 60 * 1000,
  } = {}) {

    this.http =
      httpClient;

    this.Analysis =
      analysisModel;

    this.cache = new Map();
    this.cacheTtlMs = cacheTtlMs;
  }

  getHeaders() {
    const headers = {
      Accept: "application/vnd.github+json",
      "User-Agent": "CareerForge-AI",
    };
    const token = (process.env.GITHUB_TOKEN || "").trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  getCached(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  setCached(key, data) {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }

  clearCache() {
    this.cache.clear();
  }

  async fetchProfile(username) {
    const cacheKey = `profile:${username.toLowerCase()}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.http.get(
        `${GITHUB_API}/users/${encodeURIComponent(username)}`,
        {
          headers: this.getHeaders(),
          timeout: 15000,
        }
      );
      const data = response.data;
      this.setCached(cacheKey, data);
      return data;
    } catch (err) {
      if (err.response?.status === 404) {
        const notFoundErr = new Error(`GitHub user "${username}" was not found.`);
        notFoundErr.status = 404;
        notFoundErr.statusCode = 404;
        notFoundErr.code = "NOT_FOUND";
        throw notFoundErr;
      }
      if (err.response?.status === 403 || err.response?.status === 429) {
        const rateErr = new Error("GitHub API rate limit exceeded. Please try again later or configure GITHUB_TOKEN.");
        rateErr.status = 429;
        rateErr.statusCode = 429;
        rateErr.code = "RATE_LIMITED";
        throw rateErr;
      }
      throw err;
    }
  }

  async fetchRepositories(username) {
    const cacheKey = `repos:${username.toLowerCase()}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.http.get(
        `${GITHUB_API}/users/${encodeURIComponent(username)}/repos`,
        {
          params: {
            per_page: 100,
            sort: "updated",
            direction: "desc",
          },
          headers: this.getHeaders(),
          timeout: 15000,
        }
      );

      const data = Array.isArray(response.data) ? response.data : [];
      this.setCached(cacheKey, data);
      return data;
    } catch (err) {
      if (err.response?.status === 404) {
        const notFoundErr = new Error(`Repositories for GitHub user "${username}" were not found.`);
        notFoundErr.status = 404;
        notFoundErr.statusCode = 404;
        notFoundErr.code = "NOT_FOUND";
        throw notFoundErr;
      }
      if (err.response?.status === 403 || err.response?.status === 429) {
        const rateErr = new Error("GitHub API rate limit exceeded. Please try again later or configure GITHUB_TOKEN.");
        rateErr.status = 429;
        rateErr.statusCode = 429;
        rateErr.code = "RATE_LIMITED";
        throw rateErr;
      }
      throw err;
    }
  }


  async checkReadme(
    owner,
    repo
  ) {
    const cacheKey = `readme:${owner.toLowerCase()}/${repo.toLowerCase()}`;
    const cached = this.getCached(cacheKey);
    if (cached !== null) return cached;

    try {

      await this.http.get(
        `${GITHUB_API}/repos/${encodeURIComponent(
          owner
        )}/${encodeURIComponent(
          repo
        )}/readme`,
        {
          headers: this.getHeaders(),
          timeout: 8000,
        }
      );

      this.setCached(cacheKey, true);
      return true;

    } catch {
      this.setCached(cacheKey, false);
      return false;
    }
  }


  extractUsername(value) {
    try {
      return cleanUsername(value);
    } catch {
      return null;
    }
  }

  async analyze({
    userId = "anonymous",
    githubUrl,
  }) {
    let username;
    try {
      username = cleanUsername(githubUrl);
    } catch (err) {
      return {
        source: "github",
        url: String(githubUrl || ""),
        status: "INVALID_URL",
        message: err.message,
        extractedAt: new Date().toISOString(),
        evidence: {
          profile: null,
          repositories: [],
          topLanguages: [],
          detectedTechnologies: [],
          publicRepos: 0,
        },
        analysis: {
          score: 0,
          strengths: [],
          weaknesses: [err.message],
          missingEvidence: ["Valid GitHub username or profile URL"],
          recommendations: ["Please provide a valid GitHub username or profile URL."],
        },
      };
    }


    const fullCacheKey = `github:analysis:${String(userId)}:${username.toLowerCase()}`;
    const cachedAnalysis = this.getCached(fullCacheKey);
    if (cachedAnalysis) {
      return cachedAnalysis;
    }

    let profile;
    let rawRepositories = [];
    try {
      profile = await this.fetchProfile(username);
      rawRepositories = await this.fetchRepositories(username);
    } catch (err) {
      if (err.status === 404 || err.response?.status === 404 || /not found/i.test(err.message)) {
        return {
          source: "github",
          url: `https://github.com/${username}`,
          status: "NOT_FOUND",
          message: `GitHub profile or user "${username}" was not found.`,
          extractedAt: new Date().toISOString(),
          evidence: {
            profile: null,
            repositories: [],
            topLanguages: [],
            detectedTechnologies: [],
            publicRepos: 0,
          },
          analysis: {
            score: 0,
            strengths: [],
            weaknesses: ["GitHub user not found."],
            missingEvidence: ["Public GitHub profile"],
            recommendations: ["Check that the GitHub username is spelled correctly."],
          },
        };
      }

      if (
        err.status === 403 ||
        err.status === 429 ||
        err.response?.status === 403 ||
        err.response?.status === 429 ||
        /rate limit/i.test(err.message)
      ) {
        return {
          source: "github",
          url: `https://github.com/${username}`,
          status: "RATE_LIMITED",
          message: "GitHub API rate limit exceeded. Please try again later.",
          extractedAt: new Date().toISOString(),
          evidence: {
            profile: null,
            repositories: [],
            topLanguages: [],
            detectedTechnologies: [],
            publicRepos: 0,
          },
          analysis: {
            score: 0,
            strengths: [],
            weaknesses: ["GitHub API rate limit exceeded."],
            missingEvidence: [],
            recommendations: ["Wait for rate limit to reset or configure a GITHUB_TOKEN."],
          },
        };
      }

      throw err;
    }

    const repositories = (rawRepositories || []).map(normalizeRepository);

    /*
     * README verification with bounded concurrency (top 10 repos in batches of 5)
     */
    repositories.sort(
      (a, b) =>
        (b.stars || 0) - (a.stars || 0) ||
        (b.updatedAt ? new Date(b.updatedAt).getTime() : 0) - (a.updatedAt ? new Date(a.updatedAt).getTime() : 0)
    );

    const topRepos = repositories.slice(0, 10);
    const BATCH_SIZE = 5;
    for (let i = 0; i < topRepos.length; i += BATCH_SIZE) {
      const batch = topRepos.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (repo) => {
          if (repo.hasReadme !== null && repo.hasReadme !== undefined) {
            return;
          }
          const parts = (repo.fullName || "").split("/");
          if (parts.length >= 2) {
            repo.hasReadme = await this.checkReadme(parts[0], parts[1]);
          } else {
            repo.hasReadme = Boolean(repo.hasReadme);
          }
        })
      );
    }

    for (let i = 10; i < repositories.length; i += 1) {
      repositories[i].hasReadme = false;
    }


    const original =
      repositories.filter(
        (repo) =>
          !repo.isFork
      );


    const recentCutoff =
      Date.now() -
      180 *
        24 *
        60 *
        60 *
        1000;


    const recentlyUpdated =
      repositories.filter(
        (repo) =>
          repo.updatedAt &&
          repo.updatedAt.getTime() >=
            recentCutoff
      );


    const documented =
      repositories.filter(
        (repo) =>
          repo.hasReadme
      );


    const totalStars =
      repositories.reduce(
        (sum, repo) =>
          sum +
          Number(
            repo.stars || 0
          ),
        0
      );


    const totalForks =
      repositories.reduce(
        (sum, repo) =>
          sum +
          Number(
            repo.forks || 0
          ),
        0
      );


    const languages =
      calculateLanguageStats(
        repositories
      );


    const technologies =
      extractTechnologies(
        repositories
      );


    const repositoryStats = {

      total:
        repositories.length,

      original:
        original.length,

      forks:
        repositories.filter(
          (repo) =>
            repo.isFork
        ).length,

      totalStars,

      totalForks,

      recentlyUpdated:
        recentlyUpdated.length,

      documented:
        documented.length,
    };


    const score =
      calculateScore({

        profile: {

          publicRepos:
            Number(
              profile.public_repos ||
                0
            ),

          followers:
            Number(
              profile.followers ||
                0
            ),
        },

        repositoryStats,

        languages,
      });


    const level =
      calculateLevel(
        score
      );


    const insights =
      buildInsights({

        profile: {

          publicRepos:
            Number(
              profile.public_repos ||
                0
            ),

          followers:
            Number(
              profile.followers ||
                0
            ),
        },

        repositories,

        repositoryStats,

        languages,
      });


    const result = {

      username,

      profileUrl:
        `https://github.com/${username}`,

      analyzedAt:
        new Date(),

      profile: {

        name:
          profile.name ||
          null,

        bio:
          profile.bio ||
          null,

        location:
          profile.location ||
          null,

        publicRepos:
          Number(
            profile.public_repos ||
              0
          ),

        followers:
          Number(
            profile.followers ||
              0
          ),

        following:
          Number(
            profile.following ||
              0
          ),

        accountCreatedAt:
          profile.created_at
            ? new Date(
                profile.created_at
              )
            : null,
      },

      repositoryStats,

      languages,

      technologies,

      repositories,

      score,

      level,

      strengths:
        insights.strengths,

      weaknesses:
        insights.weaknesses,

      recommendations:
        insights.recommendations,
    };


    /*
     * Persist analysis
     */

    let saved = null;
    if (mongoose.isValidObjectId(userId)) {
      try {
        saved = await this.Analysis.findOneAndUpdate(
          { userId },
          { userId, ...result },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      } catch {
        saved = result;
      }
    } else {
      saved = result;
    }

    const savedObj = saved && typeof saved.toObject === "function" ? saved.toObject() : (saved || result);

    const finalOutput = {
      ...savedObj,
      source: "github",
      url: `https://github.com/${username}`,
      status: "ANALYZED",
      extractedAt: result.analyzedAt,
      evidence: {
        profile: {
          name: profile.name || null,
          bio: profile.bio || null,
          location: profile.location || null,
          avatarUrl: profile.avatar_url || null,
          followers: Number(profile.followers || 0),
          following: Number(profile.following || 0),
          publicRepos: Number(profile.public_repos || 0),
        },
        projects: repositories.map((r) => ({
          name: r.name,
          description: r.description,
          technologies: [r.language, ...(r.topics || [])].filter(Boolean),
          url: r.url,
          repositoryUrl: r.url,
          liveUrl: null,
          stars: r.stars,
          hasReadme: r.hasReadme,
        })),
        skills: technologies,
        detectedTechnologies: technologies,
        topLanguages: languages || [],
        experience: [],
        education: [],
        links: [
          { type: "github", url: `https://github.com/${username}` },
        ],
      },
      analysis: {
        score,
        level,
        strengths: insights.strengths,
        weaknesses: insights.weaknesses,
        missingEvidence: [],
        recommendations: insights.recommendations,
      },
    };

    this.setCached(fullCacheKey, finalOutput);
    return finalOutput;
  }

  /**
   * Alias method for Universal Commander agent tools.
   */
  async analyzeUser(username, { userId = "anonymous" } = {}) {
    return this.analyze({
      userId,
      githubUrl: username,
    });
  }
}


module.exports = {

  GitHubAnalyzerService,

  githubAnalyzerService:
    new GitHubAnalyzerService(),
};