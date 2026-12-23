"use strict";

const axios = require("axios");
const mongoose = require("mongoose");
const cheerio = require("cheerio");
const LinkedInAnalysis = require("../../models/LinkedInAnalysis");

const MAX_LINKEDIN_HTML_BYTES = 1024 * 1024;
const LINKEDIN_HTML_CONTENT_TYPE_PATTERN = /^(text\/html|application\/xhtml\+xml)(?:\s*;.*)?$/i;

const NON_PROFILE_ROUTES = new Set([
  "feed", "jobs", "company", "school", "pulse", "search", "learning", "messaging",
  "notifications", "my-items", "help", "login", "signup", "settings"
]);

function cleanText(val) {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim();
}

function normalizeArray(val) {
  if (Array.isArray(val)) {
    return val.map((v) => cleanText(v)).filter(Boolean);
  }
  if (typeof val === "string") {
    return val.split(/[,;\n]/).map((v) => cleanText(v)).filter(Boolean);
  }
  return [];
}

/**
 * Validates and normalizes LinkedIn profile URL into canonical URL and handle.
 */
function cleanLinkedInUrl(input) {
  const raw = cleanText(input).replace(/\/+$/, "");
  if (!raw) {
    throw new TypeError("LinkedIn URL or profile handle is required.");
  }

  let handle = "";
  if (/^https?:\/\//i.test(raw) || /^www\.linkedin\.com/i.test(raw) || /^linkedin\.com/i.test(raw)) {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let parsed;
    try {
      parsed = new URL(withProtocol);
    } catch {
      throw new Error("Invalid LinkedIn profile URL format.");
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) {
      throw new Error("Invalid URL: must be a linkedin.com profile URL.");
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length === 0) {
      throw new Error("Invalid LinkedIn profile URL: missing profile path.");
    }

    const firstSeg = segments[0].toLowerCase();
    if (NON_PROFILE_ROUTES.has(firstSeg)) {
      throw new Error(`Invalid LinkedIn profile URL: "/${firstSeg}" is a LinkedIn system route, not a personal profile.`);
    }

    if (firstSeg === "in" && segments[1]) {
      handle = segments[1];
    } else if (firstSeg !== "in") {
      handle = segments[0];
    } else {
      throw new Error("Invalid LinkedIn profile URL: missing profile username after /in/.");
    }
  } else {
    // Raw handle or path
    handle = raw.replace(/^@/, "").replace(/^in\//, "").replace(/\/+$/, "");
  }

  handle = handle.split("?")[0].split("#")[0].trim();
  if (!handle || NON_PROFILE_ROUTES.has(handle.toLowerCase())) {
    throw new Error(`Invalid LinkedIn profile username: "${handle}" is not a valid profile.`);
  }

  // Validate handle character rules
  if (!/^[a-zA-Z0-9_\-\u0080-\uffff]{2,100}$/.test(handle)) {
    throw new Error("Invalid LinkedIn profile URL or handle format.");
  }

  return {
    handle,
    canonicalUrl: `https://www.linkedin.com/in/${handle}`,
  };
}

/**
 * Structured parser for fallback candidate text (Headline, About, Experience, Skills).
 */
function parseFallbackText(text) {
  if (!text || typeof text !== "string") return null;

  const raw = text.trim();
  if (raw.length < 15) return null;

  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  let headline = "";
  let about = "";
  const experience = [];
  const skills = [];
  const education = [];
  const projects = [];

  let currentSection = null;
  const sectionContent = {
    headline: [],
    about: [],
    experience: [],
    skills: [],
    education: [],
    projects: [],
  };

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (/^(?:headline|role|title)\s*[:\-]/i.test(line) || lower === "headline") {
      currentSection = "headline";
      const val = line.replace(/^(?:headline|role|title)\s*[:\-]\s*/i, "").trim();
      if (val) sectionContent.headline.push(val);
      continue;
    }
    if (/^(?:about|summary|bio)\s*[:\-]/i.test(line) || lower === "about" || lower === "summary") {
      currentSection = "about";
      const val = line.replace(/^(?:about|summary|bio)\s*[:\-]\s*/i, "").trim();
      if (val) sectionContent.about.push(val);
      continue;
    }
    if (/^(?:experience|work experience|employment|work history)\s*[:\-]/i.test(line) || lower === "experience" || lower === "work experience") {
      currentSection = "experience";
      const val = line.replace(/^(?:experience|work experience|employment)\s*[:\-]\s*/i, "").trim();
      if (val) sectionContent.experience.push(val);
      continue;
    }
    if (/^(?:skills|technologies|stack|competencies)\s*[:\-]/i.test(line) || lower === "skills" || lower === "technologies") {
      currentSection = "skills";
      const val = line.replace(/^(?:skills|technologies|stack)\s*[:\-]\s*/i, "").trim();
      if (val) sectionContent.skills.push(val);
      continue;
    }
    if (/^(?:education|degrees|university|college)\s*[:\-]/i.test(line) || lower === "education") {
      currentSection = "education";
      const val = line.replace(/^(?:education|degrees)\s*[:\-]\s*/i, "").trim();
      if (val) sectionContent.education.push(val);
      continue;
    }
    if (/^(?:projects|works|portfolio)\s*[:\-]/i.test(line) || lower === "projects") {
      currentSection = "projects";
      const val = line.replace(/^(?:projects|works)\s*[:\-]\s*/i, "").trim();
      if (val) sectionContent.projects.push(val);
      continue;
    }

    if (currentSection) {
      sectionContent[currentSection].push(line);
    } else {
      // First line default to headline if short
      if (!headline && line.length < 120) {
        headline = line;
      } else {
        sectionContent.about.push(line);
      }
    }
  }

  if (sectionContent.headline.length > 0) {
    headline = sectionContent.headline.join(" ");
  }
  if (sectionContent.about.length > 0) {
    about = sectionContent.about.join(" ");
  }

  // Parse skills
  if (sectionContent.skills.length > 0) {
    const rawSkills = sectionContent.skills.join(", ");
    rawSkills.split(/[,;•|\n]/).forEach((s) => {
      const clean = cleanText(s).replace(/^[-*•]\s*/, "");
      if (clean && clean.length < 50 && !skills.includes(clean)) {
        skills.push(clean);
      }
    });
  }

  // Parse experience items
  sectionContent.experience.forEach((item) => {
    const clean = cleanText(item).replace(/^[-*•]\s*/, "");
    if (clean) {
      const parts = clean.split(/[-|@–at]/);
      experience.push({
        title: cleanText(parts[0]) || clean,
        company: cleanText(parts[1]) || "Company",
        description: clean,
      });
    }
  });

  // Parse education
  sectionContent.education.forEach((item) => {
    const clean = cleanText(item).replace(/^[-*•]\s*/, "");
    if (clean) education.push({ institution: clean });
  });

  // Parse projects
  sectionContent.projects.forEach((item) => {
    const clean = cleanText(item).replace(/^[-*•]\s*/, "");
    if (clean) projects.push({ name: clean, description: clean, technologies: [] });
  });

  return {
    headline,
    about,
    skills,
    experience,
    education,
    projects,
  };
}

function calculateCompleteness(profile) {
  const checks = [
    { name: "headline", valid: Boolean(profile.headline && profile.headline.length >= 10) },
    { name: "about", valid: Boolean(profile.about && profile.about.length >= 40) },
    { name: "experience", valid: Array.isArray(profile.experience) && profile.experience.length > 0 },
    { name: "education", valid: Array.isArray(profile.education) && profile.education.length > 0 },
    { name: "skills", valid: Array.isArray(profile.skills) && profile.skills.length >= 5 },
    { name: "certifications", valid: Array.isArray(profile.certifications) && profile.certifications.length > 0 },
  ];

  const completed = checks.filter((c) => c.valid).length;
  const score = Math.round((completed / checks.length) * 100);
  const missing = checks.filter((c) => !c.valid).map((c) => c.name);

  return { score, missing };
}

function calculateCareerAlignment({ skills = [], careerGoal }) {
  if (!careerGoal || typeof careerGoal !== "string") {
    return { score: null, matchedSkills: [], missingSkills: [] };
  }

  const goal = careerGoal.toLowerCase();
  const roles = {
    "software engineer": ["programming", "data structures", "algorithms", "git", "testing", "apis"],
    "frontend developer": ["javascript", "react", "html", "css", "typescript", "git"],
    "backend developer": ["programming", "apis", "sql", "node.js", "python", "git"],
    "full stack developer": ["javascript", "react", "node.js", "sql", "git", "apis"],
    "devops engineer": ["docker", "kubernetes", "aws", "ci/cd", "linux", "git"],
  };

  let required = [];
  for (const [key, list] of Object.entries(roles)) {
    if (goal.includes(key)) {
      required = list;
      break;
    }
  }

  if (required.length === 0) {
    return { score: null, matchedSkills: [], missingSkills: [] };
  }

  const normalized = new Set(skills.map((s) => String(s).toLowerCase().trim()));
  const matchedSkills = required.filter((s) => normalized.has(s));
  const missingSkills = required.filter((s) => !normalized.has(s));
  const score = Math.round((matchedSkills.length / required.length) * 100);

  return { score, matchedSkills, missingSkills };
}

function calculateScore({ completeness, careerAlignment, experienceCount, educationCount, certificationCount }) {
  let score = 0;
  score += completeness.score * 0.35;
  if (careerAlignment.score !== null) {
    score += careerAlignment.score * 0.30;
  } else {
    score += 15;
  }
  score += Math.min(experienceCount * 5, 15);
  score += Math.min(educationCount * 3, 9);
  score += Math.min(certificationCount * 2, 6);
  return Math.min(Math.round(score), 100);
}

function calculateLevel(score) {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Strong";
  if (score >= 55) return "Good";
  if (score >= 35) return "Developing";
  return "Weak";
}

function buildInsights({ completeness, careerAlignment, experience, certifications, profile }) {
  const strengths = [];
  const weaknesses = [];
  const recommendations = [];

  if (profile.headline && profile.headline.length >= 25) {
    strengths.push("Professional headline clearly communicates role and target domain.");
  } else {
    weaknesses.push("Headline is too brief or lacks role keywords.");
    recommendations.push("Expand your headline (up to 220 chars) with your target job title, core frameworks, and value statement.");
  }

  if (completeness.score >= 80) {
    strengths.push("LinkedIn profile sections are thoroughly populated.");
  } else {
    weaknesses.push("Profile completeness can be improved.");
    recommendations.push("Fill out missing sections (About, Experience bullet points, Skills catalog).");
  }

  if (careerAlignment.score >= 70) {
    strengths.push("Demonstrated skills strongly match your career goal.");
  } else if (careerAlignment.score !== null && careerAlignment.score < 60) {
    weaknesses.push("Several core skills expected for your target role are missing.");
    recommendations.push(`Add target competencies (${careerAlignment.missingSkills.slice(0, 4).join(", ")}) to your Skills section.`);
  }

  if (experience.length > 0) {
    strengths.push("Professional experience and tenure are documented.");
  } else {
    recommendations.push("Add detailed experience or project accomplishments highlighting quantified outcomes.");
  }

  if (certifications.length > 0) {
    strengths.push("Certifications provide verifiable industry proof.");
  }

  return { strengths, weaknesses, recommendations };
}

class LinkedInAnalyzerService {
  constructor({
    analysisModel = LinkedInAnalysis,
    httpClient = axios,
    cacheTtlMs = 15 * 60 * 1000,
  } = {}) {
    this.Analysis = analysisModel;
    this.http = httpClient;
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
    profileData = {},
    profileUrl = null,
    careerGoal = null,
  }) {
    const targetUrl = profileUrl || profileData?.profileUrl || null;
    const fallbackText = profileData?.fallbackText || profileData?.pastedText || "";

    // 1. Fallback text parsing flow
    if (fallbackText && fallbackText.trim().length >= 15) {
      const parsedText = parseFallbackText(fallbackText);
      const mergedProfile = {
        name: profileData?.name || "Candidate",
        headline: parsedText.headline || profileData?.headline || "",
        about: parsedText.about || profileData?.about || "",
        location: profileData?.location || "",
        email: profileData?.email || "",
        experience: parsedText.experience.length > 0 ? parsedText.experience : (profileData?.experience || []),
        education: parsedText.education.length > 0 ? parsedText.education : (profileData?.education || []),
        skills: parsedText.skills.length > 0 ? parsedText.skills : normalizeArray(profileData?.skills),
        certifications: profileData?.certifications || [],
      };

      const completeness = calculateCompleteness(mergedProfile);
      const careerAlignment = calculateCareerAlignment({ skills: mergedProfile.skills, careerGoal });
      const score = calculateScore({
        completeness,
        careerAlignment,
        experienceCount: mergedProfile.experience.length,
        educationCount: mergedProfile.education.length,
        certificationCount: mergedProfile.certifications.length,
      });
      const level = calculateLevel(score);
      const insights = buildInsights({
        completeness,
        careerAlignment,
        experience: mergedProfile.experience,
        certifications: mergedProfile.certifications,
        profile: mergedProfile,
      });

      const analyzedAt = new Date();
      const output = {
        source: "linkedin",
        url: targetUrl || "user_fallback_text",
        status: "ANALYZED",
        extractedAt: analyzedAt.toISOString(),
        score,
        level,
        completeness,
        careerAlignment,
        strengths: insights.strengths,
        weaknesses: insights.weaknesses,
        recommendations: insights.recommendations,
        evidence: {
          profile: {
            name: mergedProfile.name,
            headline: mergedProfile.headline,
            about: mergedProfile.about,
            location: mergedProfile.location,
            email: mergedProfile.email,
          },
          projects: parsedText.projects || [],
          skills: mergedProfile.skills,
          experience: mergedProfile.experience,
          education: mergedProfile.education,
          links: targetUrl ? [{ type: "linkedin", url: targetUrl }] : [],
        },
        analysis: {
          score,
          level,
          strengths: insights.strengths,
          weaknesses: insights.weaknesses,
          missingEvidence: completeness.missing,
          recommendations: insights.recommendations,
        },
        fallback: {
          available: true,
          type: "PASTE_TEXT",
          prompt: "Profile text analyzed successfully.",
        },
      };

      if (mongoose.isValidObjectId(userId)) {
        try {
          await this.Analysis.findOneAndUpdate(
            { userId },
            { userId, ...output, profile: mergedProfile, analyzedAt },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          );
        } catch {}
      }

      return output;
    }

    // 2. Validate URL if provided
    if (!targetUrl) {
      return {
        source: "linkedin",
        url: "",
        status: "INVALID_URL",
        message: "Profile data, LinkedIn URL, or profile text is required for analysis.",
        extractedAt: new Date().toISOString(),
        evidence: { profile: {}, projects: [], skills: [], experience: [], education: [], links: [] },
        analysis: {
          score: 0,
          level: "Weak",
          strengths: [],
          weaknesses: ["Missing LinkedIn profile URL or text."],
          missingEvidence: ["Valid profile URL"],
          recommendations: ["Enter a valid LinkedIn URL or paste your profile text."],
        },
        fallback: {
          available: true,
          type: "PASTE_TEXT",
          prompt: "Paste your public profile text / About section / Experience section.",
        },
      };
    }

    let cleaned;
    try {
      cleaned = cleanLinkedInUrl(targetUrl);
    } catch (err) {
      return {
        source: "linkedin",
        url: targetUrl,
        status: "INVALID_URL",
        message: err.message,
        extractedAt: new Date().toISOString(),
        evidence: { profile: {}, projects: [], skills: [], experience: [], education: [], links: [] },
        analysis: {
          score: 0,
          level: "Weak",
          strengths: [],
          weaknesses: [err.message],
          missingEvidence: ["Valid personal LinkedIn URL"],
          recommendations: ["Ensure the URL is a personal LinkedIn profile (e.g. https://www.linkedin.com/in/username)."],
        },
        fallback: {
          available: true,
          type: "PASTE_TEXT",
          prompt: "Paste your public profile text / About section / Experience section.",
        },
      };
    }

    // Check in-memory cache
    const cacheKey = `linkedin:${cleaned.handle.toLowerCase()}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    // 3. Attempt legitimate public HTTP request
    let publicRes = null;
    let isBlocked = false;
    let blockedReason = "LinkedIn does not expose enough public information for automatic analysis without authentication.";

    try {
      publicRes = await this.http.get(cleaned.canonicalUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 CareerForgeAI/2.0",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
        },
        timeout: 10000,
        maxRedirects: 4,
        maxContentLength: MAX_LINKEDIN_HTML_BYTES,
        responseType: "text",
        validateStatus: () => true, // capture all status codes
      });

      const responseUrl = publicRes.request?.res?.responseUrl || publicRes.config?.url || "";
      const bodyText = (publicRes.data || "").toString();
      const rawContentType = typeof publicRes.headers?.["content-type"] === "string"
        ? publicRes.headers["content-type"].trim()
        : "";

      if (rawContentType && !LINKEDIN_HTML_CONTENT_TYPE_PATTERN.test(rawContentType)) {
        isBlocked = true;
        blockedReason = `LinkedIn returned unsupported Content-Type "${rawContentType}".`;
      } else if (bodyText.length > MAX_LINKEDIN_HTML_BYTES) {
        isBlocked = true;
        blockedReason = `LinkedIn response exceeded maximum allowed size of ${MAX_LINKEDIN_HTML_BYTES} bytes.`;
      } else if (
        publicRes.status === 999 ||
        publicRes.status === 403 ||
        publicRes.status === 401 ||
        responseUrl.includes("/authwall") ||
        responseUrl.includes("checkpoint/challenge") ||
        bodyText.includes("Sign in to view") ||
        bodyText.includes("join-form")
      ) {
        isBlocked = true;
      }
    } catch (err) {
      isBlocked = true;
      blockedReason = `Connection error retrieving LinkedIn profile: ${err.message}`;
    }

    // 4. If Blocked or Authwalled -> Return Honest BLOCKED status with fallback form
    if (isBlocked || !publicRes || publicRes.status !== 200) {
      const blockedOutput = {
        source: "linkedin",
        url: cleaned.canonicalUrl,
        status: "BLOCKED",
        fallbackAvailable: true,
        message: blockedReason,
        extractedAt: new Date().toISOString(),
        evidence: {
          profile: {
            name: null,
            headline: null,
            about: null,
            location: null,
            email: null,
          },
          projects: [],
          skills: [],
          experience: [],
          education: [],
          links: [{ type: "linkedin", url: cleaned.canonicalUrl }],
        },
        analysis: {
          score: 0,
          level: null,
          strengths: [],
          weaknesses: ["Automated public access is restricted by LinkedIn anti-bot/authwall protections."],
          missingEvidence: ["Publicly scrapeable profile content"],
          recommendations: [
            "Paste your public profile text / About section / Experience section into the fallback form to generate your complete diagnostic audit.",
          ],
        },
        fallback: {
          available: true,
          type: "PASTE_TEXT",
          prompt: "LinkedIn does not expose enough public information for automatic analysis. Paste your public profile text / About section / Experience section to evaluate your profile.",
        },
      };

      this.setCached(cacheKey, blockedOutput);
      return blockedOutput;
    }

    // 5. If public HTML was returned, extract whatever is genuinely available
    const $ = cheerio.load(publicRes.data);
    const ogTitle = $('meta[property="og:title"]').attr("content") || $("title").text().trim();
    const ogDescription = $('meta[property="og:description"]').attr("content") || $('meta[name="description"]').attr("content") || "";
    const h1Name = $("h1").first().text().trim();

    let extractedName = h1Name || (ogTitle ? ogTitle.split(/[-|–]/)[0].trim() : cleaned.handle);
    let extractedHeadline = ogDescription ? ogDescription.split(/[·|•]/)[0].trim() : "";
    let extractedAbout = ogDescription || "";

    const publicProfile = {
      name: extractedName,
      headline: extractedHeadline,
      about: extractedAbout,
      location: "",
      email: "",
      experience: [],
      education: [],
      skills: [],
      certifications: [],
    };

    const completeness = calculateCompleteness(publicProfile);
    const careerAlignment = calculateCareerAlignment({ skills: [], careerGoal });
    const score = Math.max(calculateScore({
      completeness,
      careerAlignment,
      experienceCount: 0,
      educationCount: 0,
      certificationCount: 0,
    }), 30);
    const level = calculateLevel(score);
    const insights = buildInsights({
      completeness,
      careerAlignment,
      experience: [],
      certifications: [],
      profile: publicProfile,
    });

    const finalOutput = {
      source: "linkedin",
      url: cleaned.canonicalUrl,
      status: "PARTIAL",
      fallbackAvailable: true,
      message: "Public metadata extracted. Detailed skills and experience sections require candidate verification.",
      extractedAt: new Date().toISOString(),
      score,
      level,
      completeness,
      careerAlignment,
      strengths: insights.strengths,
      weaknesses: insights.weaknesses,
      recommendations: [
        "Paste your complete About, Experience, and Skills sections to receive granular ATS and recruiter search scoring.",
        ...insights.recommendations,
      ],
      evidence: {
        profile: {
          name: publicProfile.name,
          headline: publicProfile.headline,
          about: publicProfile.about,
          location: null,
          email: null,
        },
        projects: [],
        skills: [],
        experience: [],
        education: [],
        links: [{ type: "linkedin", url: cleaned.canonicalUrl }],
      },
      analysis: {
        score,
        level,
        strengths: insights.strengths,
        weaknesses: insights.weaknesses,
        missingEvidence: ["Full work history", "Endorsed skills list"],
        recommendations: insights.recommendations,
      },
      fallback: {
        available: true,
        type: "PASTE_TEXT",
        prompt: "Paste your full profile text to unlock comprehensive recruiter keyword alignment.",
      },
    };

    this.setCached(cacheKey, finalOutput);
    return finalOutput;
  }

  /**
   * Alias method for Universal Commander agent tools.
   */
  async analyzeProfile(url, { userId = "anonymous", profileData = null, careerGoal = null } = {}) {
    return this.analyze({
      userId,
      profileUrl: url,
      profileData: profileData || {},
      careerGoal,
    });
  }
}

module.exports = {
  LinkedInAnalyzerService,
  linkedInAnalyzerService: new LinkedInAnalyzerService(),
  cleanLinkedInUrl,
  parseFallbackText,
};