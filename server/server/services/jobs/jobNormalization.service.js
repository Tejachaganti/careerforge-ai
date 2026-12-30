"use strict";

function extractDisplayName(value, fallback) {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if (typeof value.display_name === "string" && value.display_name.trim()) {
      return value.display_name.trim();
    }
  }
  return fallback;
}

function normalizeJob(job = {}) {
  if (!job || typeof job !== "object") throw new TypeError("Job data is required.");

  const id = String(job.id || job.jobId || job._id || "").trim();
  const title = String(job.title || job.role || "").trim() || "Untitled Opportunity";
  const company = extractDisplayName(job.company, "Company Not Disclosed");
  const location = extractDisplayName(job.location, "Location Unspecified");
  const description = String(job.description || "").trim();
  const redirectUrl = String(job.redirect_url || job.redirectUrl || job.url || "").trim();
  const url = redirectUrl;

  const created = job.created ? String(job.created).trim() : null;

  const rawSalaryMin = job.salary_min !== undefined ? job.salary_min : job.salaryMin;
  const rawSalaryMax = job.salary_max !== undefined ? job.salary_max : job.salaryMax;

  const salaryMin = Number.isFinite(Number(rawSalaryMin)) && Number(rawSalaryMin) > 0
    ? Number(rawSalaryMin)
    : null;
  const salaryMax = Number.isFinite(Number(rawSalaryMax)) && Number(rawSalaryMax) > 0
    ? Number(rawSalaryMax)
    : null;

  const salaryCurrency = String(job.salary_currency || job.salaryCurrency || "INR").trim();

  let category = "General";
  if (job.category && typeof job.category === "object" && job.category.label) {
    category = String(job.category.label).trim();
  } else if (typeof job.category === "string" && job.category.trim()) {
    category = job.category.trim();
  }

  const contractType = job.contract_type || job.contractType || null;
  const contractTime = job.contract_time || job.contractTime || null;
  const source = job.source || job.sourceProvider || "adzuna";
  const isOfficialAts = ["greenhouse", "lever", "ashby", "smartrecruiters", "workday", "official_career_site"].includes(
    String(source).toLowerCase()
  );

  let salary = "";
  const salaryDisclosed =
    salaryMin !== null ||
    salaryMax !== null ||
    Boolean(job.salaryDisclosed) ||
    Boolean(job.salary && typeof job.salary === "string" && job.salary.trim() && !/^(competitive|not disclosed)$/i.test(job.salary.trim()));

  if (salaryMin !== null && salaryMax !== null) {
    salary = salaryMin === salaryMax
      ? `₹${salaryMin.toLocaleString("en-IN")}`
      : `₹${salaryMin.toLocaleString("en-IN")} – ₹${salaryMax.toLocaleString("en-IN")}`;
  } else if (salaryMin !== null) {
    salary = `From ₹${salaryMin.toLocaleString("en-IN")}`;
  } else if (salaryMax !== null) {
    salary = `Up to ₹${salaryMax.toLocaleString("en-IN")}`;
  } else if (job.salary && typeof job.salary === "string" && job.salary.trim()) {
    salary = job.salary.trim();
  } else {
    salary = isOfficialAts || job.salaryDisclosed === false ? "Not disclosed" : "Competitive";
  }

  const lowerText = `${title} ${description} ${location}`.toLowerCase();
  let workMode = job.workMode || "onsite";
  if (!job.workMode) {
    if (lowerText.includes("remote") || lowerText.includes("work from home") || lowerText.includes("wfh")) {
      workMode = "remote";
    } else if (lowerText.includes("hybrid")) {
      workMode = "hybrid";
    }
  }

  let experienceLevel = job.experienceLevel || "unspecified";
  if (!job.experienceLevel) {
    if (/\b(fresher|entry|junior|intern|internship|graduate|associate|0-1|0-2|1-2 years?)\b/i.test(lowerText)) {
      experienceLevel = /\bfresher\b/i.test(lowerText) ? "fresher" : "entry";
    } else if (/\b(senior|lead|principal|staff|architect|director|manager|5\+|6\+|7\+|8\+|10\+ years?)\b/i.test(lowerText)) {
      experienceLevel = "senior";
    } else if (/\b(mid|intermediate|experienced|2-5|3-5|3-6 years?)\b/i.test(lowerText)) {
      experienceLevel = "mid";
    }
  }

  return {
    id,
    jobKey: job.jobKey || (id ? `${source}:${id}` : ""),
    requisitionId: job.requisitionId || null,
    title,
    company,
    employerDomain: job.employerDomain || null,
    location,
    description,
    url,
    canonicalUrl: job.canonicalUrl || url,
    redirectUrl,
    created,
    publishedAt: job.publishedAt || created || null,
    deadlineAt: job.deadlineAt || null,
    lastVerifiedAt: job.lastVerifiedAt || null,
    salary,
    salaryDisclosed,
    salaryMin,
    salaryMax,
    salaryCurrency,
    category,
    contractType,
    contractTime,
    workMode,
    employmentType: job.employmentType || (contractTime === "part_time" ? "part_time" : contractType === "contract" ? "contract" : "unspecified"),
    experienceLevel,
    minExperienceYears: job.minExperienceYears ?? null,
    experienceRequirements: job.experienceRequirements || null,
    educationRequirements: job.educationRequirements || null,
    graduationYearEligibility: Array.isArray(job.graduationYearEligibility) ? job.graduationYearEligibility : [],
    requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills : [],
    preferredSkills: Array.isArray(job.preferredSkills) ? job.preferredSkills : [],
    source,
    sourceProvider: job.sourceProvider || source,
    sourceType: job.sourceType || (isOfficialAts ? "official_ats" : "authorized_api_feed"),
    sourceVerificationStatus:
      job.sourceVerificationStatus || (isOfficialAts ? "Official Source Verified" : "API Feed (Third-Party Verified Link)"),
    applicationAvailabilityStatus: job.applicationAvailabilityStatus || "Status Unconfirmed",
    isExpired: Boolean(job.isExpired),
    fieldEvidence: job.fieldEvidence || null,
    verificationHistory: Array.isArray(job.verificationHistory) ? job.verificationHistory : [],
  };
}
function basicAnalysis(job) {
  const value = normalizeJob(job); const text = `${value.title} ${value.description}`.toLowerCase();
  const skills = ["react", "javascript", "typescript", "html", "css", "node.js", "node", "python", "java", "sql", "mongodb", "postgresql", "aws", "docker", "git"];
  const found = skills.filter((skill) => text.includes(skill));
  return { role: value.title || "Not specified", summary: "Basic keyword match only; AI analysis is unavailable.", requiredSkills: found, preferredSkills: [], technologies: found, experienceLevel: "Not specified", education: "Not specified", responsibilities: [], employmentType: "Not specified", remote: /\bremote|work from home\b/i.test(text), analysisMode: "basic_match" };
}
module.exports = { normalizeJob, basicAnalysis };
