"use strict";

const mongoose = require("mongoose");
const PortfolioAnalysis = require("../../models/PortfolioAnalysis");
const {
  fetchSafePage,
  parsePortfolioHtml,
  verifySafeHost,
} = require("./portfolioExtractor.service");

function cleanText(val) {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim();
}

function normalizeUrl(rawUrl) {
  const trimmed = cleanText(rawUrl);
  if (!trimmed) {
    throw new TypeError("portfolioUrl is required.");
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid portfolio URL format: "${trimmed}"`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Portfolio URL must use http or https protocol.");
  }

  return parsed.href;
}

function calculateCompleteness({ profile, projects, sections }) {
  const checks = [
    { name: "about", valid: Boolean(sections.about || (profile.about && profile.about.length >= 20)) },
    { name: "projects", valid: Boolean(sections.projects || (Array.isArray(projects) && projects.length > 0)) },
    { name: "skills", valid: Boolean(sections.skills) },
    { name: "contact", valid: Boolean(sections.contact || profile.email) },
    { name: "resume", valid: Boolean(sections.resume) },
  ];

  const completed = checks.filter((c) => c.valid).length;
  const score = Math.round((completed / checks.length) * 100);
  const missing = checks.filter((c) => !c.valid).map((c) => c.name);

  return { score, missing };
}

function calculateProjectQuality(projects) {
  if (!Array.isArray(projects) || projects.length === 0) {
    return {
      score: 0,
      strengths: [],
      weaknesses: ["No project cards or portfolio works detected."],
    };
  }

  let totalPoints = 0;
  const strengths = [];
  const weaknesses = [];

  const withDescriptions = projects.filter((p) => p.description && p.description.length >= 20);
  const withGithub = projects.filter((p) => Boolean(p.githubUrl));
  const withLiveDemo = projects.filter((p) => Boolean(p.liveUrl));

  if (withDescriptions.length >= 2) {
    totalPoints += 35;
    strengths.push("Projects contain informative descriptions.");
  } else {
    weaknesses.push("Several project items lack problem and solution descriptions.");
  }

  if (withGithub.length >= 1) {
    totalPoints += 35;
    strengths.push("Project source code is accessible via GitHub.");
  } else {
    weaknesses.push("Missing repository or code inspection links on projects.");
  }

  if (withLiveDemo.length >= 1) {
    totalPoints += 30;
    strengths.push("Live demonstrations or deployment links are accessible.");
  }

  const score = Math.min(Math.round(totalPoints), 100);
  return { score, strengths, weaknesses };
}

function calculateLevel(score) {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Strong";
  if (score >= 50) return "Good";
  if (score >= 30) return "Developing";
  return "Weak";
}

function analyzeCareerAlignment({ technologies = [], careerGoal }) {
  if (!careerGoal || typeof careerGoal !== "string") {
    return { score: null, matchedSkills: [], missingSkills: [] };
  }

  const goal = careerGoal.toLowerCase();
  const roles = {
    frontend: ["react", "javascript", "typescript", "html", "css", "tailwind css", "next.js"],
    backend: ["node.js", "express", "python", "sql", "postgresql", "mongodb", "docker", "apis"],
    fullstack: ["react", "node.js", "javascript", "typescript", "sql", "docker", "git"],
    "software engineer": ["git", "testing", "apis", "docker", "ci/cd", "python", "javascript"],
    devops: ["docker", "kubernetes", "aws", "ci/cd", "linux", "terraform"],
  };

  let required = [];
  for (const [key, skills] of Object.entries(roles)) {
    if (goal.includes(key)) {
      required = skills;
      break;
    }
  }

  if (required.length === 0) {
    return { score: null, matchedSkills: [], missingSkills: [] };
  }

  const lowerTech = new Set(technologies.map((t) => String(t).toLowerCase()));
  const matchedSkills = required.filter((s) => lowerTech.has(s));
  const missingSkills = required.filter((s) => !lowerTech.has(s));
  const score = Math.round((matchedSkills.length / required.length) * 100);

  return { score, matchedSkills, missingSkills };
}

class PortfolioAnalyzerService {
  constructor({
    analysisModel = PortfolioAnalysis,
    fetchPageFn = fetchSafePage,
    validateUrlFn = verifySafeHost,
    cacheTtlMs = 15 * 60 * 1000,
  } = {}) {
    this.Analysis = analysisModel;
    this.fetchPage = fetchPageFn;
    this.validateUrl = validateUrlFn;
    this.cache = new Map();
    this.cacheTtlMs = cacheTtlMs;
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

  async analyze({
    userId = "anonymous",
    portfolioUrl,
    portfolioData,
    careerGoal = null,
  }) {
    if (!portfolioUrl || typeof portfolioUrl !== "string" || !portfolioUrl.trim()) {
      return {
        source: "portfolio",
        url: "",
        status: "INVALID_URL",
        message: "portfolioUrl is required.",
        extractedAt: new Date().toISOString(),
        evidence: { profile: {}, projects: [], skills: [], sections: {}, links: [] },
        analysis: {
          score: 0,
          level: "Weak",
          strengths: [],
          weaknesses: ["portfolioUrl is required."],
          missingEvidence: ["Valid portfolio website URL"],
          recommendations: ["Enter a valid HTTP or HTTPS portfolio URL to analyze."],
        },
      };
    }

    let normalized;
    try {
      normalized = normalizeUrl(portfolioUrl);
    } catch (err) {
      return {
        source: "portfolio",
        url: portfolioUrl,
        status: "INVALID_URL",
        message: err.message,
        extractedAt: new Date().toISOString(),
        evidence: { profile: {}, projects: [], skills: [], sections: {}, links: [] },
        analysis: {
          score: 0,
          level: "Weak",
          strengths: [],
          weaknesses: [err.message],
          missingEvidence: ["Valid URL format"],
          recommendations: ["Verify the portfolio URL format and protocol."],
        },
      };
    }

    // Check in-memory cache
    const cacheKey = `portfolio:analysis:${normalized.toLowerCase()}`;
    const cached = this.getCached(cacheKey);
    if (cached) {
      return cached;
    }

    // SSRF verification
    const parsed = new URL(normalized);
    try {
      await this.validateUrl(parsed.hostname);
    } catch (ssrfErr) {
      return {
        source: "portfolio",
        url: normalized,
        status: "UNSUPPORTED",
        message: ssrfErr.message,
        extractedAt: new Date().toISOString(),
        evidence: { profile: {}, projects: [], skills: [], sections: {}, links: [] },
        analysis: {
          score: 0,
          level: "Weak",
          strengths: [],
          weaknesses: [ssrfErr.message],
          missingEvidence: ["Publicly accessible domain"],
          recommendations: ["Ensure your portfolio is hosted on a public web domain, not a local or internal network."],
        },
      };
    }

    // Fetch and parse real live HTML
    let fetchResult;
    try {
      fetchResult = await this.fetchPage(normalized);
    } catch (fetchErr) {
      return {
        source: "portfolio",
        url: normalized,
        status: "FETCH_ERROR",
        message: `Failed to retrieve portfolio: ${fetchErr.message}`,
        extractedAt: new Date().toISOString(),
        evidence: { profile: {}, projects: [], skills: [], sections: {}, links: [] },
        analysis: {
          score: 0,
          level: "Weak",
          strengths: [],
          weaknesses: [`Target URL could not be retrieved: ${fetchErr.message}`],
          missingEvidence: ["Reachable web server response"],
          recommendations: ["Verify that the portfolio site is online and responding over HTTPS."],
        },
      };
    }

    const parsedHtml = parsePortfolioHtml(fetchResult.html, fetchResult.finalUrl);

    // Merge manual portfolioData (if any provided) with parsed evidence
    const manualProfile = portfolioData?.profile || {};
    const manualProjects = Array.isArray(portfolioData?.projects) ? portfolioData.projects : [];
    const manualSections = portfolioData?.sections || {};

    const profile = {
      name: manualProfile.name || (parsedHtml.title ? parsedHtml.title.split(/[-|•–]/)[0].trim() : null),
      headline: manualProfile.headline || parsedHtml.metaDescription || (parsedHtml.headings[0] || null),
      about: manualProfile.about || parsedHtml.metaDescription || (parsedHtml.headings.slice(0, 2).join(". ") || null),
      email: manualProfile.email || parsedHtml.contactEmail || null,
      location: manualProfile.location || null,
    };

    // Combine extracted projects with any client-supplied projects
    const projects = [
      ...parsedHtml.projects,
      ...manualProjects.filter((mp) => !parsedHtml.projects.some((p) => p.name.toLowerCase() === (mp.name || "").toLowerCase())),
    ];

    const sections = {
      about: Boolean(parsedHtml.sections.about || manualSections.about || profile.about),
      projects: Boolean(parsedHtml.sections.projects || manualSections.projects || projects.length > 0),
      skills: Boolean(parsedHtml.sections.skills || manualSections.skills || parsedHtml.technologies.length > 0),
      contact: Boolean(parsedHtml.sections.contact || manualSections.contact || profile.email),
      resume: Boolean(parsedHtml.sections.resume || manualSections.resume),
    };

    const technologies = [
      ...new Set([...parsedHtml.technologies, ...(portfolioData?.technologies || [])]),
    ];

    // Evaluate Quality
    const completeness = calculateCompleteness({ profile, projects, sections });
    const projectQuality = calculateProjectQuality(projects);
    const alignment = analyzeCareerAlignment({ technologies, careerGoal });

    let score = 0;
    score += completeness.score * 0.40;
    score += projectQuality.score * 0.40;
    if (alignment.score !== null) {
      score += alignment.score * 0.20;
    } else {
      score += 15;
    }
    score = Math.min(Math.round(score), 100);
    const level = calculateLevel(score);

    const strengths = [...projectQuality.strengths];
    if (completeness.score >= 80) strengths.push("Comprehensive portfolio section coverage.");
    if (technologies.length >= 5) strengths.push(`Identified ${technologies.length} modern engineering technologies.`);
    if (sections.resume) strengths.push("Direct resume / CV access is provided.");

    const weaknesses = [...projectQuality.weaknesses];
    if (completeness.missing.length > 0) {
      weaknesses.push(`Missing key sections: ${completeness.missing.join(", ")}.`);
    }

    const recommendations = [];
    if (!sections.projects || projects.length < 2) {
      recommendations.push("Showcase at least two detailed engineering projects with architecture descriptions.");
    }
    if (!sections.contact && !profile.email) {
      recommendations.push("Add a prominent contact method or mailto link so recruiters can reach you.");
    }
    if (!sections.resume) {
      recommendations.push("Provide a direct link to view or download your updated resume / CV.");
    }
    if (technologies.length < 3) {
      recommendations.push("Explicitly list your core technologies and frameworks in a dedicated Skills or Stack section.");
    }
    if (recommendations.length === 0) {
      recommendations.push("Ensure project demo links are regularly updated and test mobile layout responsiveness.");
    }

    // Determine status: PARTIAL if JS-only or minimal text was parsed
    const status = parsedHtml.isJavaScriptOnly ? "PARTIAL" : "ANALYZED";
    if (status === "PARTIAL") {
      weaknesses.unshift("Portfolio requires client-side JavaScript rendering to display full project components.");
      recommendations.unshift("Add static HTML meta tags and server-rendered descriptions to ensure search crawlers and recruiter bots index your projects.");
    }

    const analyzedAt = new Date();

    const result = {
      portfolioUrl: normalized,
      source: "portfolio",
      status,
      profile,
      projects,
      technologies,
      sections,
      completeness,
      projectQuality,
      careerAlignment: alignment,
      score,
      level,
      strengths,
      weaknesses,
      recommendations,
      analyzedAt,
    };

    // Safe Mongoose persistence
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
      source: "portfolio",
      url: normalized,
      status,
      extractedAt: analyzedAt.toISOString(),
      evidence: {
        profile,
        projects: projects.map((p) => ({
          name: p.name,
          description: p.description,
          technologies: p.technologies || [],
          liveUrl: p.liveUrl || null,
          githubUrl: p.githubUrl || null,
        })),
        skills: technologies,
        detectedTechnologies: technologies,
        sections,
        headings: parsedHtml.headings,
        links: parsedHtml.links,
      },
      analysis: {
        score,
        level,
        strengths,
        weaknesses,
        missingEvidence: completeness.missing,
        recommendations,
      },
      fallback: parsedHtml.isJavaScriptOnly
        ? {
            available: true,
            type: "js_rendering_notice",
            prompt: "Portfolio content appears client-rendered. Some elements may not be visible to automated bots.",
          }
        : null,
    };

    this.setCached(cacheKey, finalOutput);
    return finalOutput;
  }

  /**
   * Alias method for Universal Commander agent tools.
   */
  async analyzeUrl(url, { userId = "anonymous", portfolioData = null, careerGoal = null } = {}) {
    return this.analyze({
      userId,
      portfolioUrl: url,
      portfolioData,
      careerGoal,
    });
  }
}

module.exports = {
  PortfolioAnalyzerService,
  portfolioAnalyzerService: new PortfolioAnalyzerService(),
};