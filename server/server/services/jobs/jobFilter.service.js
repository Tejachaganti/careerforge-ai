"use strict";

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

class JobFilterService {
  filter({
    jobs = [],
    location = "",
    keywords = [],
    remoteOnly = false,
    workMode = "all",
    experienceLevel = "all",
    company = "",
    datePosted = "all",
    employmentType = "all",
    salaryMin,
    minMatch,
  } = {}) {
    if (!Array.isArray(jobs)) {
      return [];
    }

    const normalizedLocation = normalizeText(location);
    const normalizedCompany = normalizeText(company);

    const normalizedKeywords = Array.isArray(keywords)
      ? keywords.map(normalizeText).filter(Boolean)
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
      const companyText = typeof job.company === "object" ? (job.company?.display_name || "") : (job.company || "");
      const locationText = typeof job.location === "object" ? (job.location?.display_name || "") : (job.location || "");

      const searchableText = [
        job.title || "",
        job.description || "",
        companyText,
        locationText,
        job.category || "",
      ]
        .map(normalizeText)
        .join(" ");

      // 1. Location filter
      if (
        normalizedLocation &&
        !normalizeText(locationText).includes(normalizedLocation) &&
        !searchableText.includes(normalizedLocation)
      ) {
        return false;
      }

      // 2. Company filter
      if (
        normalizedCompany &&
        !normalizeText(companyText).includes(normalizedCompany)
      ) {
        return false;
      }

      // 3. Keywords filter
      if (
        normalizedKeywords.length &&
        !normalizedKeywords.some((keyword) => {
          const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp(`\\b${escaped}\\b`, "i");
          return regex.test(searchableText);
        })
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

      // 5. Experience Level filter
      if (experienceLevel && experienceLevel !== "all") {
        const isEntry =
          /\b(junior|entry|fresher|intern|internship|graduate|associate|0-1|0-2|1-2 years?)\b/i.test(
            searchableText
          );
        const isMid =
          /\b(mid|intermediate|experienced|2-5|3-5|3-6 years?)\b/i.test(
            searchableText
          );
        const isSenior =
          /\b(senior|lead|principal|staff|architect|director|head|manager|5\+|6\+|7\+|8\+|10\+ years?)\b/i.test(
            searchableText
          );

        if (experienceLevel === "entry" && !isEntry) return false;
        if (experienceLevel === "senior" && !isSenior) return false;
        if (experienceLevel === "mid") {
          if (isSenior && !isMid) return false;
          if (isEntry && !isMid) return false;
        }
      }

      // 6. Employment Type filter
      if (employmentType && employmentType !== "all") {
        const contractType = normalizeText(job.contractType || job.contract_type);
        const contractTime = normalizeText(job.contractTime || job.contract_time);

        if (employmentType === "full_time") {
          const match =
            contractTime.includes("full") ||
            searchableText.includes("full-time") ||
            searchableText.includes("full time");
          if (!match && (contractTime.includes("part") || contractType.includes("contract"))) {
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

      // 7. Date Posted filter
      if (maxAgeMs && job.created) {
        const createdTime = new Date(job.created).getTime();
        if (!isNaN(createdTime) && now - createdTime > maxAgeMs) {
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
