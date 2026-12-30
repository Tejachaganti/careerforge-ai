"use strict";

const axios = require("axios");
const { extractStructuredJobFields } = require("./jobHtmlParser");
const { normalizeCompanyName } = require("./officialEmployerRegistry");

class SmartRecruitersProvider {
  constructor({ httpClient = axios } = {}) {
    this.id = "smartrecruiters";
    this.httpClient = httpClient;
  }

  async fetchBoardJobs(employerConfig, { query = "", limit = 25, timeoutMs = 8000 } = {}) {
    const token = String(employerConfig?.boardToken || "").trim();
    if (!token) throw new Error("SmartRecruiters company token is required.");

    const boundedLimit = Math.max(1, Math.min(Number(limit) || 25, 100));
    const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(token)}/postings`;
    const fetchedAt = new Date().toISOString();
    const params = { limit: boundedLimit };
    if (query && String(query).trim()) params.q = String(query).trim().slice(0, 80);

    const res = await this.httpClient.get(url, { params, timeout: timeoutMs });
    if (!res?.data || typeof res.data !== "object" || !Array.isArray(res.data.content)) {
      throw new Error(`Malformed SmartRecruiters response for board "${token}".`);
    }
    const rawList = res.data.content.filter(
      (raw) => raw && typeof raw === "object" && raw.id != null && String(raw.name || "").trim()
    );

    return rawList.map((raw) => {
      const title = String(raw.name || "").trim() || "Untitled Opportunity";
      const locParts = [raw.location?.city, raw.location?.region, raw.location?.country].filter(Boolean);
      const location = locParts.join(", ") || "Location Unspecified";
      const summaryLine = [
        raw.function?.label,
        raw.experienceLevel?.label,
        raw.typeOfEmployment?.label,
        raw.industry?.label,
      ]
        .filter(Boolean)
        .join(" · ");
      const extracted = extractStructuredJobFields({ title, description: summaryLine, location });

      let workMode = extracted.workMode;
      if (raw.location?.remote === true) workMode = "remote";

      const refUrl = `https://jobs.smartrecruiters.com/${encodeURIComponent(token)}/${encodeURIComponent(raw.id)}`;

      return {
        id: `sr:${token}:${raw.id}`,
        jobKey: `smartrecruiters:${token}:${raw.id}`,
        requisitionId: String(raw.refNumber || raw.id),
        requisitionKey: `${normalizeCompanyName(employerConfig.company)}:${raw.refNumber || raw.id}`,
        title,
        company: employerConfig.company,
        normalizedCompany: normalizeCompanyName(employerConfig.company),
        employerDomain: employerConfig.officialDomain,
        boardToken: token,
        location,
        description: summaryLine || `${title} at ${employerConfig.company} (${location}).`,
        url: refUrl,
        redirectUrl: refUrl,
        category: String(raw.department?.label || raw.function?.label || "Engineering").trim(),
        workMode,
        employmentType: extracted.employmentType,
        experienceLevel: extracted.experienceLevel,
        minExperienceYears: extracted.minExperienceYears,
        experienceRequirements: raw.experienceLevel?.label || extracted.experienceRequirements,
        educationRequirements: extracted.educationRequirements,
        graduationYearEligibility: extracted.graduationYearEligibility,
        requiredSkills: extracted.requiredSkills,
        preferredSkills: extracted.preferredSkills,
        salary: "Not disclosed",
        salaryDisclosed: false,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        created: raw.releasedDate || null,
        publishedAt: raw.releasedDate || null,
        deadlineAt: null,
        lastVerifiedAt: fetchedAt,
        source: "smartrecruiters",
        sourceProvider: "smartrecruiters",
        sourceType: "official_ats",
        sourceVerificationStatus: "Official Source Verified",
        applicationAvailabilityStatus: "Accepting Applications",
        fieldEvidence: {
          api: "smartrecruiters_postings_v1",
          boardToken: token,
          employerDomain: employerConfig.officialDomain,
          fetchedAt,
        },
      };
    });
  }
}

module.exports = { SmartRecruitersProvider };
