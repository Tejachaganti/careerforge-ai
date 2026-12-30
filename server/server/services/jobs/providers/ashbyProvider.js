"use strict";

const axios = require("axios");
const { extractStructuredJobFields } = require("./jobHtmlParser");
const { normalizeCompanyName } = require("./officialEmployerRegistry");

class AshbyProvider {
  constructor({ httpClient = axios } = {}) {
    this.id = "ashby";
    this.httpClient = httpClient;
  }

  async fetchBoardJobs(employerConfig, { limit = 250, timeoutMs = 8000 } = {}) {
    const token = String(employerConfig?.boardToken || "").trim();
    if (!token) throw new Error("Ashby boardToken is required.");

    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}?includeCompensation=true`;
    const fetchedAt = new Date().toISOString();
    const res = await this.httpClient.get(url, { timeout: timeoutMs });
    if (!res?.data || typeof res.data !== "object" || !Array.isArray(res.data.jobs)) {
      throw new Error(`Malformed Ashby response for board "${token}".`);
    }
    const rawList = res.data.jobs.filter(
      (raw) =>
        raw &&
        typeof raw === "object" &&
        raw.id != null &&
        String(raw.title || "").trim() &&
        String(raw.jobUrl || raw.applyUrl || "").trim()
    );

    return rawList.slice(0, Math.max(1, Math.min(Number(limit) || 250, 500))).map((raw) => {
      const title = String(raw.title || "").trim() || "Untitled Opportunity";
      const location = String(raw.location || "").trim() || "Location Unspecified";
      const rawDesc = raw.descriptionPlain || raw.descriptionHtml || "";
      const extracted = extractStructuredJobFields({ title, description: rawDesc, location });

      let workMode = extracted.workMode;
      if (raw.isRemote === true) workMode = "remote";
      else if (String(raw.workplaceType || "").toLowerCase() === "hybrid") workMode = "hybrid";
      else if (String(raw.workplaceType || "").toLowerCase() === "onsite") workMode = "onsite";

      let employmentType = extracted.employmentType;
      const rawEmp = String(raw.employmentType || "").toLowerCase();
      if (rawEmp.includes("intern")) employmentType = "internship";
      else if (rawEmp.includes("contract")) employmentType = "contract";
      else if (rawEmp.includes("part")) employmentType = "part_time";
      else if (rawEmp.includes("full")) employmentType = "full_time";

      const compTier = Array.isArray(raw.compensation?.summaryComponents)
        ? raw.compensation.summaryComponents.find((c) => Number(c.minValue) > 0 || Number(c.maxValue) > 0)
        : null;
      const hasSalary = Boolean(compTier || raw.compensation?.compensationTierSummary);
      const salaryMin = compTier && Number(compTier.minValue) > 0 ? Number(compTier.minValue) : null;
      const salaryMax = compTier && Number(compTier.maxValue) > 0 ? Number(compTier.maxValue) : null;
      const salaryCurrency = compTier?.currencyCode || null;
      const salary = raw.compensation?.compensationTierSummary
        ? String(raw.compensation.compensationTierSummary)
        : hasSalary
        ? `${salaryCurrency || ""} ${salaryMin || ""}–${salaryMax || ""}`.trim()
        : "Not disclosed";

      return {
        id: `ashby:${token}:${raw.id}`,
        jobKey: `ashby:${token}:${raw.id}`,
        requisitionId: String(raw.id),
        requisitionKey: `${normalizeCompanyName(employerConfig.company)}:${raw.id}`,
        title,
        company: employerConfig.company,
        normalizedCompany: normalizeCompanyName(employerConfig.company),
        employerDomain: employerConfig.officialDomain,
        boardToken: token,
        location,
        description: extracted.plainDescription,
        url: String(raw.jobUrl || raw.applyUrl || "").trim(),
        redirectUrl: String(raw.jobUrl || raw.applyUrl || "").trim(),
        category: String(raw.department || raw.team || "Engineering").trim(),
        workMode,
        employmentType,
        experienceLevel: extracted.experienceLevel,
        minExperienceYears: extracted.minExperienceYears,
        experienceRequirements: extracted.experienceRequirements,
        educationRequirements: extracted.educationRequirements,
        graduationYearEligibility: extracted.graduationYearEligibility,
        requiredSkills: extracted.requiredSkills,
        preferredSkills: extracted.preferredSkills,
        salary,
        salaryDisclosed: hasSalary,
        salaryMin,
        salaryMax,
        salaryCurrency,
        created: raw.publishedAt || null,
        publishedAt: raw.publishedAt || null,
        deadlineAt: extracted.deadlineAt,
        lastVerifiedAt: fetchedAt,
        source: "ashby",
        sourceProvider: "ashby",
        sourceType: "official_ats",
        sourceVerificationStatus: "Official Source Verified",
        applicationAvailabilityStatus: raw.isListed === false ? "Closed" : "Accepting Applications",
        fieldEvidence: {
          api: "ashby_posting_v1",
          boardToken: token,
          employerDomain: employerConfig.officialDomain,
          fetchedAt,
        },
      };
    });
  }
}

module.exports = { AshbyProvider };
