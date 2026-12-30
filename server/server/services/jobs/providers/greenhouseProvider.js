"use strict";

const axios = require("axios");
const { extractStructuredJobFields } = require("./jobHtmlParser");
const { normalizeCompanyName } = require("./officialEmployerRegistry");

class GreenhouseProvider {
  constructor({ httpClient = axios } = {}) {
    this.id = "greenhouse";
    this.httpClient = httpClient;
  }

  async fetchBoardJobs(employerConfig, { limit = 250, timeoutMs = 8000 } = {}) {
    const token = String(employerConfig?.boardToken || "").trim();
    if (!token) throw new Error("Greenhouse boardToken is required.");

    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`;
    const fetchedAt = new Date().toISOString();
    const res = await this.httpClient.get(url, { timeout: timeoutMs });
    if (!res?.data || typeof res.data !== "object" || !Array.isArray(res.data.jobs)) {
      throw new Error(`Malformed Greenhouse response for board "${token}".`);
    }
    const rawList = res.data.jobs.filter(
      (raw) => raw && typeof raw === "object" && raw.id != null && String(raw.title || "").trim() && String(raw.absolute_url || "").trim()
    );

    return rawList.slice(0, Math.max(1, Math.min(Number(limit) || 250, 500))).map((raw) => {
      const title = String(raw.title || "").trim() || "Untitled Opportunity";
      const location = String(raw.location?.name || "").trim() || "Location Unspecified";
      const rawContent = raw.content || "";
      const extracted = extractStructuredJobFields({ title, description: rawContent, location });

      return {
        id: `gh:${token}:${raw.id}`,
        jobKey: `greenhouse:${token}:${raw.id}`,
        requisitionId: raw.requisition_id ? String(raw.requisition_id) : String(raw.id),
        requisitionKey: `${normalizeCompanyName(employerConfig.company)}:${raw.requisition_id || raw.id}`,
        title,
        company: employerConfig.company,
        normalizedCompany: normalizeCompanyName(employerConfig.company),
        employerDomain: employerConfig.officialDomain,
        boardToken: token,
        location,
        description: extracted.plainDescription,
        url: String(raw.absolute_url || "").trim(),
        redirectUrl: String(raw.absolute_url || "").trim(),
        category: Array.isArray(raw.departments) && raw.departments[0]?.name ? raw.departments[0].name : "Engineering",
        workMode: extracted.workMode,
        employmentType: extracted.employmentType,
        experienceLevel: extracted.experienceLevel,
        minExperienceYears: extracted.minExperienceYears,
        experienceRequirements: extracted.experienceRequirements,
        educationRequirements: extracted.educationRequirements,
        graduationYearEligibility: extracted.graduationYearEligibility,
        requiredSkills: extracted.requiredSkills,
        preferredSkills: extracted.preferredSkills,
        salary: "Not disclosed",
        salaryDisclosed: false,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        created: raw.updated_at || raw.first_published || null,
        publishedAt: raw.first_published || raw.updated_at || null,
        deadlineAt: extracted.deadlineAt,
        lastVerifiedAt: fetchedAt,
        source: "greenhouse",
        sourceProvider: "greenhouse",
        sourceType: "official_ats",
        sourceVerificationStatus: "Official Source Verified",
        applicationAvailabilityStatus: "Accepting Applications",
        fieldEvidence: {
          api: "greenhouse_boards_v1",
          boardToken: token,
          employerDomain: employerConfig.officialDomain,
          fetchedAt,
        },
      };
    });
  }
}

module.exports = { GreenhouseProvider };
