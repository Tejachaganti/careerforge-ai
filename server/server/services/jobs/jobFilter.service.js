"use strict";

const { matchSkillInText, isIndiaLocation, isGenuineFresherJob } = require("./providers/jobHtmlParser");

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

const CITY_SYNONYMS = {
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bangalore", "bengaluru"],
  gurugram: ["gurugram", "gurgaon"],
  gurgaon: ["gurgaon", "gurugram"],
  delhi: ["delhi", "new delhi", "ncr", "noida", "gurgaon", "gurugram"],
};

const FAMILY_MATCHERS = {
  software_engineering: ["software engineer", "software developer", "sde", "application developer", "member of technical staff", "mts"],
  fullstack: ["full stack", "full-stack", "fullstack", "mern"],
  frontend: ["frontend", "front-end", "front end", "react", "ui engineer"],
  backend: ["backend", "back-end", "back end", "api", "distributed systems", "microservices"],
  qa_testing: ["qa", "quality assurance", "sdet", "test engineer", "automation test", "selenium", "playwright", "cypress"],
  ai_ml: ["ai", "machine learning", "ml", "deep learning", "data scientist", "nlp", "llm", "genai"],
};

function matchesIndiaAwareLocation(locationText = "", requestedLocation = "") {
  const reqNorm = normalizeText(requestedLocation);
  if (!reqNorm) return true;
  const locNorm = normalizeText(locationText);
  if (reqNorm === "india") {
    return locNorm.includes("india") || isIndiaLocation(locNorm);
  }
  const variants = CITY_SYNONYMS[reqNorm] || [reqNorm];
  return variants.some((v) => locNorm.includes(v));
}

class JobFilterService {
  filter({
    jobs = [],
    location = "",
    keywords = [],
    skills = [],
    jobFamily = "",
    remoteOnly = false,
    workMode = "all",
    experienceLevel = "all",
    fresherOnly = false,
    graduationYear = null,
    education = "",
    company = "",
    datePosted = "all",
    employmentType = "all",
    salaryMin,
    minMatch,
    officialOnly = false,
    activeOnly = true,
    hasDeadline = false,
  } = {}) {
    if (!Array.isArray(jobs)) {
      return [];
    }

    const normalizedLocation = normalizeText(location);
    const normalizedCompany = normalizeText(company);
    const normalizedFamily = normalizeText(jobFamily);
    const normalizedEdu = normalizeText(education);
    const gradYearNum =
      graduationYear !== null && graduationYear !== undefined && graduationYear !== ""
        ? Number(graduationYear)
        : null;

    const normalizedKeywords = Array.isArray(keywords)
      ? keywords.map(normalizeText).filter(Boolean)
      : [];
    const normalizedSkills = Array.isArray(skills)
      ? skills.map(normalizeText).filter(Boolean)
      : [];

    const now = Date.now();
    const dateLimits = {
      "24h": 24 * 60 * 60 * 1000,
      "7d": 7 * 24 * 60 * 60 * 1000,
      "14d": 14 * 24 * 60 * 60 * 1000,
      "30d": 30 * 24 * 60 * 60 * 1000,
    };
    const maxAgeMs = dateLimits[datePosted] || null;

    return jobs.filter((job) => {
      if (
        activeOnly &&
        (job.isExpired ||
          job.applicationAvailabilityStatus === "Expired/Withdrawn" ||
          job.applicationAvailabilityStatus === "Closed")
      ) {
        return false;
      }

      if (officialOnly) {
        const isOfficial =
          job.sourceType === "official_ats" ||
          job.sourceType === "official_career_site" ||
          job.sourceVerificationStatus === "Official Source Verified" ||
          job.sourceVerificationStatus === "Open — Last Checked";
        if (!isOfficial) return false;
      }

      if (hasDeadline && !job.deadlineAt) {
        return false;
      }

      const companyText = typeof job.company === "object" ? (job.company?.display_name || "") : (job.company || "");
      const locationText = typeof job.location === "object" ? (job.location?.display_name || "") : (job.location || "");

      const searchableText = [
        job.title || "",
        job.description || "",
        companyText,
        locationText,
        job.category || "",
        ...(Array.isArray(job.requiredSkills) ? job.requiredSkills : []),
        ...(Array.isArray(job.preferredSkills) ? job.preferredSkills : []),
      ]
        .map(normalizeText)
        .join(" ");

      if (normalizedFamily) {
        const familyPatterns = FAMILY_MATCHERS[normalizedFamily];
        if (familyPatterns) {
          const hit = familyPatterns.some((p) => matchSkillInText(searchableText, p));
          if (!hit) return false;
        } else if (!searchableText.includes(normalizedFamily)) {
          return false;
        }
      }

      // 1. India-aware Location filter (city aliases + India country matching Indian hubs)
      if (normalizedLocation && !matchesIndiaAwareLocation(locationText, normalizedLocation)) {
        return false;
      }

      // 2. Company filter
      if (
        normalizedCompany &&
        !normalizeText(companyText).includes(normalizedCompany)
      ) {
        return false;
      }

      // 3. Keywords & Skills filter (boundary-safe for C++, .NET, Node.js, C#)
      if (
        normalizedKeywords.length &&
        !normalizedKeywords.some((keyword) => matchSkillInText(searchableText, keyword))
      ) {
        return false;
      }
      if (
        normalizedSkills.length &&
        !normalizedSkills.some((sk) => matchSkillInText(searchableText, sk))
      ) {
        return false;
      }

      // 4. Remote / Work Mode filter
      const isRemote =
        searchableText.includes("remote") ||
        searchableText.includes("work from home") ||
        searchableText.includes("wfh") ||
        job.workMode === "remote";

      const isHybrid =
        searchableText.includes("hybrid") ||
        job.workMode === "hybrid";

      if (remoteOnly && !isRemote) {
        return false;
      }

      if (workMode === "remote" && !isRemote) {
        return false;
      }

      if (workMode === "hybrid" && !isHybrid) {
        return false;
      }

      if (workMode === "onsite" && (isRemote || isHybrid)) {
        return false;
      }

      // 5. Experience Level & Fresher filter (grounded in actual body requirements and senior title guards)
      const isSeniorOrManagerTitle = /\b(senior|sr\.?|lead|staff|principal|architect|director|vp|vice\s+president|head\s+of|manager|mgr|senior\s+associate|associate\s+director|associate\s+manager)\b/i.test(
        String(job.title || "")
      );
      const explicitlyExperiencedYears =
        Number.isFinite(Number(job.minExperienceYears)) && Number(job.minExperienceYears) >= 2;
      const bodyExpMatch = String(job.description || "").match(/\b(\d{1,2})\s*\+\s*years?(?:\s+of)?\s+(?:experience|industry|software)/i);
      const bodyRequiresMidPlus = bodyExpMatch && Number(bodyExpMatch[1]) >= 2;

      const isFresherOrEntry =
        !isSeniorOrManagerTitle &&
        !explicitlyExperiencedYears &&
        !bodyRequiresMidPlus &&
        (isGenuineFresherJob(job) ||
          job.experienceLevel === "fresher" ||
          job.experienceLevel === "entry" ||
          job.minExperienceYears === 0 ||
          /\b(freshers?|entry[\s-]level|new\s+grad|graduate\s+(?:engineer|trainee|developer)|intern(?:ship)?|0-1|0-2)\b/i.test(
            String(job.description || "")
          ) ||
          /\b(fresher|graduate\s+trainee|intern(?:ship)?)\b/i.test(String(job.title || "")));
      if (fresherOnly && !isFresherOrEntry) {
        return false;
      }

      if (experienceLevel && experienceLevel !== "all") {
        const isMid =
          job.experienceLevel === "mid" ||
          /\b(mid|intermediate|experienced|2-5|3-5|3-6 years?)\b/i.test(
            searchableText
          );
        const isSenior =
          job.experienceLevel === "senior" ||
          job.experienceLevel === "lead" ||
          /\b(senior|lead|principal|staff|architect|director|head|manager|5\+|6\+|7\+|8\+|10\+ years?)\b/i.test(
            searchableText
          );

        if ((experienceLevel === "entry" || experienceLevel === "fresher") && !isFresherOrEntry) return false;
        if (experienceLevel === "senior" && !isSenior) return false;
        if (
          experienceLevel === "lead" &&
          job.experienceLevel !== "lead" &&
          !/\b(lead|principal|staff|architect|director)\b/i.test(searchableText)
        ) {
          return false;
        }
        if (experienceLevel === "mid") {
          if (isSenior && !isMid) return false;
          if (isFresherOrEntry && !isMid) return false;
        }
      }

      // 5b. Graduation year & education filter
      if (Number.isInteger(gradYearNum)) {
        const jobGradYears = Array.isArray(job.graduationYearEligibility) ? job.graduationYearEligibility : [];
        if (jobGradYears.length > 0 && !jobGradYears.includes(gradYearNum)) {
          return false;
        }
        if (jobGradYears.length === 0 && !isFresherOrEntry && /\b\d+\+\s*years?\b/i.test(searchableText)) {
          return false;
        }
      }
      if (normalizedEdu && job.educationRequirements && !normalizeText(job.educationRequirements).includes(normalizedEdu) && !searchableText.includes(normalizedEdu)) {
        return false;
      }

      // 6. Employment Type filter
      if (employmentType && employmentType !== "all") {
        const contractType = normalizeText(job.contractType || job.contract_type);
        const contractTime = normalizeText(job.contractTime || job.contract_time);
        const jobEmpType = normalizeText(job.employmentType);

        if (employmentType === "internship") {
          if (jobEmpType !== "internship" && !/\bintern(ship)?\b/i.test(searchableText)) {
            return false;
          }
        } else if (employmentType === "full_time") {
          const match =
            jobEmpType === "full_time" ||
            contractTime.includes("full") ||
            searchableText.includes("full-time") ||
            searchableText.includes("full time");
          if (!match && (contractTime.includes("part") || contractType.includes("contract") || jobEmpType === "internship")) {
            return false;
          }
        } else if (employmentType === "part_time") {
          const match =
            contractTime.includes("part") ||
            searchableText.includes("part-time") ||
            searchableText.includes("part time");
          if (!match) return false;
        } else if (employmentType === "contract") {
          const match =
            contractType.includes("contract") ||
            contractType.includes("freelance") ||
            searchableText.includes("contract") ||
            searchableText.includes("contractor") ||
            searchableText.includes("freelance");
          if (!match) return false;
        } else if (employmentType === "permanent") {
          const match =
            contractType.includes("permanent") ||
            searchableText.includes("permanent");
          if (!match && contractType.includes("contract")) return false;
        }
      }

      // 7. Date Posted filter (handles publishedAt or created)
      const dateRaw = job.publishedAt || job.created;
      if (maxAgeMs) {
        if (!dateRaw) return false;
        const createdTime = new Date(dateRaw).getTime();
        if (isNaN(createdTime) || now - createdTime > maxAgeMs) {
          return false;
        }
      }

      // 8. Min Salary filter
      if (salaryMin !== undefined && salaryMin !== null && !isNaN(Number(salaryMin)) && Number(salaryMin) > 0) {
        const minVal = Number(salaryMin);
        const jMax = Number(job.salaryMax);
        const jMin = Number(job.salaryMin);
        if (Number.isFinite(jMax) && jMax < minVal) return false;
        if (!Number.isFinite(jMax) && Number.isFinite(jMin) && jMin < minVal) return false;
      }

      // 9. Min Match threshold filter
      if (minMatch !== undefined && minMatch !== null && !isNaN(Number(minMatch)) && Number(minMatch) > 0) {
        const threshold = Number(minMatch);
        if (job.matchScore !== null && job.matchScore !== undefined && job.matchScore < threshold) {
          return false;
        }
      }

      return true;
    });
  }
}

module.exports = {
  JobFilterService,
  jobFilterService: new JobFilterService(),
};
