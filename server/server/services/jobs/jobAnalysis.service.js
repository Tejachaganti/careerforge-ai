"use strict";

const crypto = require("crypto");
const AI = require("../../ai");
const { toAIProviderError } = require("../../ai/utils/providerError");

const ANALYSIS_CACHE_TTL_MS = 10 * 60 * 1000;
const ANALYSIS_CACHE_MAX_ENTRIES = 300;

function cleanJsonText(text) {
  return String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

function normalizeAnalysis(value) {
  const analysis =
    value && typeof value === "object"
      ? value
      : {};

  return {
    role:
      String(analysis.role || "").trim(),

    summary:
      String(analysis.summary || "").trim(),

    requiredSkills:
      normalizeArray(
        analysis.requiredSkills
      ),

    preferredSkills:
      normalizeArray(
        analysis.preferredSkills
      ),

    technologies:
      normalizeArray(
        analysis.technologies
      ),

    experienceLevel:
      String(
        analysis.experienceLevel || ""
      ).trim(),

    education:
      String(
        analysis.education || ""
      ).trim(),

    responsibilities:
      normalizeArray(
        analysis.responsibilities
      ),

    employmentType:
      String(
        analysis.employmentType || ""
      ).trim(),

    remote:
      Boolean(analysis.remote),

    analysisMode:
      analysis.analysisMode || "ai",
  };
}

class JobAnalysisService {
  constructor({
    ai = AI,
  } = {}) {
    this.ai = ai;
    this.cache = new Map();
  }

  clearCache() {
    this.cache.clear();
  }

  async analyze(job, { timeoutMs = 8000 } = {}) {
    if (!job || typeof job !== "object") {
      throw new Error(
        "Job data is required."
      );
    }

    const title =
      String(job.title || "").trim();

    const description =
      String(
        job.description || ""
      ).trim();

    if (!title && !description) {
      throw new Error(
        "Job title or description is required."
      );
    }

    const company =
      String(
        job.company?.display_name ||
          job.company ||
          ""
      ).trim();

    const location =
      String(
        job.location?.display_name ||
          job.location ||
          ""
      ).trim();

    const cacheKey = job.id
      ? `id:${String(job.id)}`
      : `hash:${crypto.createHash("sha256").update(`${title}|${company}|${description}`).digest("hex")}`;

    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < ANALYSIS_CACHE_TTL_MS) {
      return cached.value;
    }

    const { compactText } = require("./jobTextCompactor");
    const compactedDescription = compactText(description, 900);

    const prompt = `Extract structured job info as JSON only.
Structure:
{"role":"string","summary":"string","requiredSkills":[],"preferredSkills":[],"technologies":[],"experienceLevel":"string","education":"string","responsibilities":[],"employmentType":"string","remote":false}
Rules: Extract strictly from the provided text. Do not invent. No markdown fences.

Title: ${title}
Company: ${company}
Location: ${location}
Description:
${compactedDescription}`;

    try {
      const response =
        await this.ai.generate(
          prompt,
          {
            systemPrompt: "You are a precise job data extraction engine. Output only valid JSON.",
            temperature: 0,
            maxPromptTokens: 1200,
            maxTokens: 600,
            timeoutMs,
            modelKwargs: { reasoning: { effort: "low" } },
          }
        );

      let parsed;
      try {
        parsed = JSON.parse(
          cleanJsonText(response)
        );
      } catch (_) {
        return basicAnalysis(job);
      }

      const normalized = normalizeAnalysis({
        ...parsed,
        analysisMode: "ai",
      });
      if (this.cache.size >= ANALYSIS_CACHE_MAX_ENTRIES) {
        const oldestKey = this.cache.keys().next().value;
        this.cache.delete(oldestKey);
      }
      this.cache.set(cacheKey, { timestamp: Date.now(), value: normalized });
      return normalized;
    } catch (error) {
      // Graceful fallback if prompt limit exceeded or AI unavailable
      const normalizedErr = toAIProviderError(error);
      const fallback = basicAnalysis(job);
      fallback.providerCode = normalizedErr?.code || error?.code || "AI_PROVIDER_ERROR";
      fallback.providerMessage = normalizedErr?.message || error?.message || "AI analysis unavailable.";
      return fallback;
    }
  }
}

function basicAnalysis(job) {
  const { compactText } = require("./jobTextCompactor");
  const title = String(job.title || job.role || "").trim();
  const description = String(job.description || "").trim();
  const company = String(job.company?.display_name || job.company || "").trim();
  const location = String(job.location?.display_name || job.location || "").trim();

  const knownSkills = [
    "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Ruby", "PHP", "Go", "Rust", "Swift", "Kotlin",
    "React", "Angular", "Vue", "Next.js", "Node.js", "Express", "Django", "Flask", "Spring", "ASP.NET",
    "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "GraphQL", "REST APIs",
    "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Git", "CI/CD", "Linux", "HTML", "CSS", "Tailwind"
  ];

  const matchedSkills = [];
  for (const skill of knownSkills) {
    const regex = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (regex.test(description) || regex.test(title)) {
      matchedSkills.push(skill);
    }
  }

  const isRemote = /remote|work from home|wfh/i.test(`${title} ${location} ${description}`);
  let experienceLevel = "Not specified";
  const expMatch = description.match(/(\d+[\s-+]*years?(?:\s+of)?(?:\s+experience)?|entry[\s-]level|junior|senior|lead|principal)/i);
  if (expMatch) {
    experienceLevel = expMatch[1].trim();
  }

  return normalizeAnalysis({
    role: title || "Software Professional",
    summary: compactText(description, 200) || `${title} at ${company || "Target Company"}`,
    requiredSkills: matchedSkills.slice(0, 8),
    preferredSkills: matchedSkills.slice(8, 12),
    technologies: matchedSkills,
    experienceLevel,
    education: /bachelor|master|degree|computer science/i.test(description) ? "Degree in relevant field preferred" : "Not specified",
    responsibilities: [],
    employmentType: /internship/i.test(description) ? "Internship" : /contract/i.test(description) ? "Contract" : "Full-time",
    remote: isRemote,
  });
}

module.exports = {
  JobAnalysisService,

  jobAnalysisService:
    new JobAnalysisService(),
};