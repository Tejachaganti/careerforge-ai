"use strict";

const { jobSearchService } = require("../jobSearch.service");
const { extractStructuredJobFields } = require("./jobHtmlParser");
const { normalizeCompanyName } = require("./officialEmployerRegistry");

class AdzunaProvider {
  constructor({ searchService = jobSearchService } = {}) {
    this.id = "adzuna";
    this.searchService = searchService;
  }

  async search({ query, location, country, page = 1, resultsPerPage = 20, sortBy, refresh = false } = {}) {
    const res = await this.searchService.search({
      query,
      location,
      country,
      page,
      resultsPerPage,
      sortBy,
      refresh,
    });

    const fetchedAt = res.lastRefreshed || new Date().toISOString();
    const enriched = (res.jobs || []).map((job) => {
      const extracted = extractStructuredJobFields({
        title: job.title,
        description: job.description,
        location: job.location,
      });
      const hasDisclosedSalary = Boolean(job.salaryMin !== null || job.salaryMax !== null);
      return {
        ...job,
        jobKey: `adzuna:${job.id}`,
        requisitionId: job.id || null,
        requisitionKey: job.id ? `adzuna:${job.id}` : null,
        normalizedCompany: normalizeCompanyName(job.company),
        employerDomain: null,
        canonicalUrl: job.url,
        workMode: job.workMode !== "onsite" ? job.workMode : extracted.workMode,
        employmentType: job.contractTime === "part_time" ? "part_time" : job.contractType === "contract" ? "contract" : extracted.employmentType,
        experienceLevel: job.experienceLevel !== "unspecified" ? job.experienceLevel : extracted.experienceLevel,
        minExperienceYears: extracted.minExperienceYears,
        experienceRequirements: extracted.experienceRequirements,
        educationRequirements: extracted.educationRequirements,
        graduationYearEligibility: extracted.graduationYearEligibility,
        requiredSkills: extracted.requiredSkills,
        preferredSkills: [],
        salary: hasDisclosedSalary ? job.salary : "Not disclosed",
        salaryDisclosed: hasDisclosedSalary,
        publishedAt: job.created || null,
        deadlineAt: extracted.deadlineAt,
        lastVerifiedAt: fetchedAt,
        source: "adzuna",
        sourceProvider: "adzuna",
        sourceType: "authorized_api_feed",
        sourceVerificationStatus: "API Feed (Third-Party Verified Link)",
        applicationAvailabilityStatus: "Status Unconfirmed",
        fieldEvidence: {
          api: "adzuna_search_v1",
          fetchedAt,
        },
      };
    });

    return {
      jobs: enriched,
      providerMeta: {
        provider: "adzuna",
        available: true,
        count: enriched.length,
        cached: Boolean(res.isCached),
        fetchedAt,
      },
    };
  }
}

module.exports = { AdzunaProvider, adzunaProvider: new AdzunaProvider() };
