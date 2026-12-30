"use strict";

const axios = require("axios");
const { extractStructuredJobFields } = require("./jobHtmlParser");
const { normalizeCompanyName } = require("./officialEmployerRegistry");

class WorkdayProvider {
  constructor({ httpClient = axios } = {}) {
    this.id = "workday";
    this.httpClient = httpClient;
  }

  async fetchBoardJobs(employerConfig, { query = "", location = "", limit = 20, timeoutMs = 8000 } = {}) {
    const tenant = String(employerConfig?.workdayTenant || "").trim();
    const dc = String(employerConfig?.workdayDatacenter || "").trim();
    const site = String(employerConfig?.boardToken || "").trim();
    if (!tenant || !dc || !site) {
      throw new Error("Workday tenant, datacenter, and site token are required.");
    }

    const baseOrigin = `https://${encodeURIComponent(tenant)}.${encodeURIComponent(dc)}.myworkdayjobs.com`;
    const apiUrl = `${baseOrigin}/wday/cxs/${encodeURIComponent(tenant)}/${encodeURIComponent(site)}/jobs`;
    const fetchedAt = new Date().toISOString();
    const searchTerm = [query, location].filter(Boolean).join(" ").trim().slice(0, 80);

    const res = await this.httpClient.post(
      apiUrl,
      {
        appliedFacets: {},
        // Workday CXS strictly rejects page limits > 20 with HTTP 400
        limit: Math.max(1, Math.min(Number(limit) || 20, 20)),
        offset: 0,
        searchText: searchTerm,
      },
      {
        timeout: timeoutMs,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      }
    );

    if (!res?.data || typeof res.data !== "object" || !Array.isArray(res.data.jobPostings)) {
      throw new Error(`Malformed Workday response for tenant "${tenant}".`);
    }
    const postings = res.data.jobPostings.filter(
      (raw) => raw && typeof raw === "object" && String(raw.title || "").trim() && String(raw.externalPath || "").trim()
    );
    return postings.map((raw) => {
      const title = String(raw.title || "").trim() || "Untitled Opportunity";
      const location = String(raw.locationsText || "").trim() || "Location Unspecified";
      const extPath = String(raw.externalPath || "").trim();
      const jobUrl = extPath ? `${baseOrigin}/en-US/${site}${extPath}` : employerConfig.careerPortalUrl;
      const reqId = raw.bulletFields?.[0] ? String(raw.bulletFields[0]) : extPath.split("_").pop() || title;
      const extracted = extractStructuredJobFields({
        title,
        description: `${title} ${(raw.bulletFields || []).join(" ")}`,
        location,
      });

      return {
        id: `wd:${tenant}:${reqId}`,
        jobKey: `workday:${tenant}:${reqId}`,
        requisitionId: reqId,
        requisitionKey: `${normalizeCompanyName(employerConfig.company)}:${reqId}`,
        title,
        company: employerConfig.company,
        normalizedCompany: normalizeCompanyName(employerConfig.company),
        employerDomain: employerConfig.officialDomain,
        boardToken: site,
        location,
        description: `${title} (${location}) — Official ${employerConfig.company} Workday Career Portal listing.`,
        url: jobUrl,
        redirectUrl: jobUrl,
        category: "Engineering",
        workMode: extracted.workMode,
        employmentType: extracted.employmentType,
        experienceLevel: extracted.experienceLevel,
        minExperienceYears: extracted.minExperienceYears,
        experienceRequirements: extracted.experienceRequirements,
        educationRequirements: null,
        graduationYearEligibility: extracted.graduationYearEligibility,
        requiredSkills: extracted.requiredSkills,
        preferredSkills: [],
        salary: "Not disclosed",
        salaryDisclosed: false,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        created: null,
        publishedAt: null,
        deadlineAt: null,
        lastVerifiedAt: fetchedAt,
        source: "workday",
        sourceProvider: "workday",
        sourceType: "official_ats",
        sourceVerificationStatus: "Official Source Verified",
        applicationAvailabilityStatus: "Accepting Applications",
        fieldEvidence: {
          api: "workday_cxs_jobs",
          tenant,
          employerDomain: employerConfig.officialDomain,
          fetchedAt,
        },
      };
    });
  }
}

module.exports = { WorkdayProvider };
