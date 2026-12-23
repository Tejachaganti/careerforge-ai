"use strict";

const {
  jobSearchService,
} = require("../services/jobs/jobSearch.service");

const {
  jobFilterService,
} = require("../services/jobs/jobFilter.service");

const {
  careerContextService,
} = require("../services/career/careerContext.service");

const searchJobs = async (req, res) => {
  try {
    const userId = req.user?._id;
    let defaultRole = "developer";
    let candidateSkills = [];
    let candidateRole = "";

    if (userId) {
      try {
        const context = await careerContextService.getContext(userId);
        if (context?.targetRole || context?.careerGoal) {
          defaultRole = context.targetRole || context.careerGoal;
          candidateRole = String(defaultRole).toLowerCase().trim();
        }
        if (Array.isArray(context?.skills) && context.skills.length > 0) {
          candidateSkills = context.skills
            .map((s) => String(s).toLowerCase().trim())
            .filter(Boolean);
        }
      } catch (ctxErr) {
        console.warn("Could not retrieve career context for job search:", ctxErr.message);
      }
    }

    const {
      q,
      location = "",
      country,
      page = 1,
      limit = 20,
      keywords,
      remoteOnly,
      workMode = "all",
      experienceLevel = "all",
      company = "",
      datePosted = "all",
      employmentType = "all",
      sortBy = "relevance",
      salaryMin,
      minSalary,
      salaryMax,
      minMatch,
      fullTime,
      partTime,
      contract,
      permanent,
      refresh,
    } = req.query;

    const effectiveQuery = typeof q === "string" && q.trim() ? q.trim() : defaultRole;
    let providerQuery = effectiveQuery;
    if ((workMode === "remote" || remoteOnly === "true") && !/\bremote\b/i.test(providerQuery)) {
      providerQuery = `${providerQuery} remote`;
    }

    const isRefresh = refresh === "true" || refresh === true || refresh === "1";

    const searchResult = await jobSearchService.search({
      query: providerQuery,
      location: String(location || "").trim(),
      country,
      page,
      resultsPerPage: limit,
      sortBy: sortBy === "newest" ? "date" : sortBy,
      salaryMin: salaryMin || minSalary,
      salaryMax,
      fullTime: fullTime === "true" || fullTime === "1" || employmentType === "full_time",
      partTime: partTime === "true" || partTime === "1" || employmentType === "part_time",
      contract: contract === "true" || contract === "1" || employmentType === "contract",
      permanent: permanent === "true" || permanent === "1" || employmentType === "permanent",
      refresh: isRefresh,
    });

    const keywordList =
      typeof keywords === "string"
        ? keywords
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];

    // Calculate candidate profile match scores deterministically (no LLM timeouts)
    const evaluatedJobs = (searchResult.jobs || []).map((job) => {
      let matchScore = null;
      let matchReasons = [];
      let matchLevel = null;

      if (candidateSkills.length > 0) {
        const jobText = `${job.title || ""} ${job.description || ""} ${job.category || ""}`.toLowerCase();
        const matched = candidateSkills.filter((skill) => {
          const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp(`\\b${escaped}\\b`, "i");
          return regex.test(jobText);
        });

        // 60% skills alignment
        const skillRatio = Math.min(matched.length / Math.max(candidateSkills.length, 3), 1);
        const skillPoints = Math.round(skillRatio * 60);

        // 25% title alignment
        let titlePoints = 0;
        if (candidateRole && (job.title || "").toLowerCase().includes(candidateRole)) {
          titlePoints = 25;
        } else if (
          candidateRole &&
          candidateRole.split(/\s+/).some((w) => w.length > 3 && (job.title || "").toLowerCase().includes(w))
        ) {
          titlePoints = 15;
        } else {
          titlePoints = 5;
        }

        // 15% baseline qualification
        const expPoints = 15;

        matchScore = Math.min(Math.max(skillPoints + titlePoints + expPoints, 20), 98);
        matchReasons = matched.slice(0, 3).map((s) => `Matches your verified skill: ${s}`);
        if (titlePoints >= 20) {
          matchReasons.unshift(`Title matches your target role: ${defaultRole}`);
        }
        matchLevel = matchScore >= 80 ? "Strong fit" : matchScore >= 60 ? "Moderate fit" : "Developing fit";
      }

      return {
        ...job,
        matchScore,
        matchPercentage: matchScore,
        matchReasons,
        matchLevel,
      };
    });

    // Filter jobs with enhanced multi-criteria filter
    let filteredJobs = jobFilterService.filter({
      jobs: evaluatedJobs,
      location,
      keywords: keywordList,
      remoteOnly: remoteOnly === "true",
      workMode,
      experienceLevel,
      company,
      datePosted,
      employmentType:
        employmentType !== "all"
          ? employmentType
          : fullTime === "true"
          ? "full_time"
          : partTime === "true"
          ? "part_time"
          : contract === "true"
          ? "contract"
          : permanent === "true"
          ? "permanent"
          : "all",
      salaryMin: salaryMin || minSalary,
      minMatch,
    });

    // Apply sorting
    if (sortBy === "match") {
      filteredJobs.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
    } else if (sortBy === "newest" || sortBy === "date") {
      filteredJobs.sort((a, b) => {
        const timeA = a.created ? new Date(a.created).getTime() : 0;
        const timeB = b.created ? new Date(b.created).getTime() : 0;
        return timeB - timeA;
      });
    } else if (sortBy === "salary") {
      filteredJobs.sort((a, b) => {
        const salA = a.salaryMax || a.salaryMin || 0;
        const salB = b.salaryMax || b.salaryMin || 0;
        return salB - salA;
      });
    }

    return res.json({
      success: true,
      query: searchResult.query,
      location: searchResult.location,
      country: searchResult.country,
      page: searchResult.page,
      total: searchResult.total,
      filteredCount: filteredJobs.length,
      jobs: filteredJobs,
      lastRefreshed: searchResult.lastRefreshed || new Date().toISOString(),
      isLive: searchResult.isLive !== false,
      isCached: searchResult.isCached === true,
      provider: searchResult.provider || "adzuna",
    });
  } catch (error) {
    console.error("JOB SEARCH ERROR:", {
      code: error?.code || "JOB_SEARCH_FAILED",
      statusCode: error?.statusCode || 500,
      message: error?.message || "Failed to search jobs.",
    });

    if (error.code === "JOB_PROVIDER_UNAVAILABLE") {
      return res.status(503).json({
        success: false,
        error: "JOB_PROVIDER_UNAVAILABLE",
        message: error.message || "Job search provider is temporarily unavailable.",
      });
    }

    if (error.code === "JOB_PROVIDER_AUTH_ERROR") {
      return res.status(502).json({
        success: false,
        error: "JOB_PROVIDER_AUTH_ERROR",
        message: "Failed to authenticate with job search provider.",
      });
    }

    if (error.code === "JOB_PROVIDER_RATE_LIMITED") {
      return res.status(429).json({
        success: false,
        error: "JOB_PROVIDER_RATE_LIMITED",
        message: "Job search provider rate limit reached. Please wait a moment and try again.",
      });
    }

    if (error.code === "JOB_PROVIDER_TIMEOUT") {
      return res.status(504).json({
        success: false,
        error: "JOB_PROVIDER_TIMEOUT",
        message: "Job search provider request timed out. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      error: "JOB_SEARCH_FAILED",
      message: error.message || "Failed to search jobs.",
    });
  }
};

module.exports = {
  searchJobs,
};