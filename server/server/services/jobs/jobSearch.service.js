"use strict";

const axios = require("axios");
const { normalizeJob } = require("./jobNormalization.service");

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 100;

function normalizeAndDeduplicateJobs(rawResults) {
  const seen = new Set();
  const deduplicatedJobs = [];
  const rawArray = Array.isArray(rawResults) ? rawResults : [];
  for (const raw of rawArray) {
    const norm = normalizeJob(raw);
    const dedupeKey =
      norm.id ||
      `${norm.title.toLowerCase()}|${norm.company.toLowerCase()}|${norm.location.toLowerCase()}`;
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      deduplicatedJobs.push(norm);
    }
  }
  return {
    jobs: deduplicatedJobs,
    rawCount: rawArray.length,
    deduplicatedCount: deduplicatedJobs.length,
  };
}

class JobSearchService {
  constructor({
    httpClient = axios,
  } = {}) {
    this.httpClient = httpClient;
    this.cache = new Map();
  }

  clearCache() {
    this.cache.clear();
  }

  async search({
    query = "software engineer",
    location = "",
    country = "",
    page = 1,
    resultsPerPage = 10,
    sortBy,
    salaryMin,
    salaryMax,
    fullTime,
    partTime,
    contract,
    permanent,
    refresh = false,
  } = {}) {
    const appId = process.env.ADZUNA_APP_ID;
    const appKey = process.env.ADZUNA_APP_KEY;

    if (!appId || !appKey) {
      const error = new Error("Job search provider is not configured.");
      error.code = "JOB_PROVIDER_UNAVAILABLE";
      error.statusCode = 503;
      throw error;
    }

    const rawCountry = String(country || process.env.ADZUNA_COUNTRY || "in").toLowerCase().trim();
    const normalizedCountry = /^[a-z]{2}$/.test(rawCountry) ? rawCountry : "in";

    const normalizedQuery = String(query || "software engineer").trim().slice(0, 120);
    const normalizedLocation = String(location || "").trim().slice(0, 100);
    const normalizedPage = Math.max(Number(page) || 1, 1);
    const normalizedResultsPerPage = Math.min(Math.max(Number(resultsPerPage) || 10, 1), 50);

    const cacheKey = [
      normalizedCountry,
      normalizedQuery.toLowerCase(),
      normalizedLocation.toLowerCase(),
      normalizedPage,
      normalizedResultsPerPage,
      sortBy || "",
      salaryMin || "",
      salaryMax || "",
      fullTime ? 1 : 0,
      partTime ? 1 : 0,
      contract ? 1 : 0,
      permanent ? 1 : 0,
    ].join(":");

    const cached = this.cache.get(cacheKey);
    if (!refresh && cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return {
        ...cached.data,
        isCached: true,
        isLive: false,
        lastRefreshed: new Date(cached.timestamp).toISOString(),
      };
    }

    const params = {
      app_id: appId,
      app_key: appKey,
      what: normalizedQuery,
      results_per_page: normalizedResultsPerPage,
    };

    if (normalizedLocation) {
      params.where = normalizedLocation;
    }

    if (sortBy === "date" || sortBy === "relevance" || sortBy === "salary") {
      params.sort_by = sortBy;
    }
    if (Number.isFinite(Number(salaryMin)) && Number(salaryMin) > 0) {
      params.salary_min = Number(salaryMin);
    }
    if (Number.isFinite(Number(salaryMax)) && Number(salaryMax) > 0) {
      params.salary_max = Number(salaryMax);
    }
    if (fullTime) params.full_time = 1;
    if (partTime) params.part_time = 1;
    if (contract) params.contract = 1;
    if (permanent) params.permanent = 1;

    try {
      const fetchStart = Date.now();
      const response = await this.httpClient.get(
        `https://api.adzuna.com/v1/api/jobs/${normalizedCountry}/search/${normalizedPage}`,
        {
          params,
          timeout: 8000,
        }
      );
      const fetchMs = Date.now() - fetchStart;

      const normStart = Date.now();
      const { jobs: deduplicatedJobs, rawCount, deduplicatedCount } = normalizeAndDeduplicateJobs(
        response.data?.results
      );
      const normalizeAndDeduplicateMs = Date.now() - normStart;

      const nowIso = new Date().toISOString();
      const result = {
        query: normalizedQuery,
        location: normalizedLocation,
        country: normalizedCountry,
        page: normalizedPage,
        total: Number(response.data?.count) || deduplicatedJobs.length,
        jobs: deduplicatedJobs,
        lastRefreshed: nowIso,
        isLive: true,
        isCached: false,
        provider: "adzuna",
        metrics: {
          fetchMs,
          normalizeAndDeduplicateMs,
          rawCount,
          deduplicatedCount,
        },
      };

      if (this.cache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.cache.keys().next().value;
        this.cache.delete(oldestKey);
      }
      this.cache.set(cacheKey, { timestamp: Date.now(), data: result });

      return result;
    } catch (err) {
      if (err.code === "JOB_PROVIDER_UNAVAILABLE") throw err;

      const status = err.response?.status;
      if (status === 401 || status === 403) {
        const error = new Error("Job search provider authentication failed.");
        error.code = "JOB_PROVIDER_AUTH_ERROR";
        error.statusCode = 502;
        throw error;
      }
      if (status === 429) {
        const error = new Error("Job search provider rate limit exceeded. Please try again later.");
        error.code = "JOB_PROVIDER_RATE_LIMITED";
        error.statusCode = 429;
        throw error;
      }
      if (status === 400) {
        const error = new Error("Invalid job search parameters.");
        error.code = "JOB_SEARCH_BAD_REQUEST";
        error.statusCode = 400;
        throw error;
      }
      if (status >= 500 && status <= 504) {
        if (normalizedCountry !== "us" && !country) {
          try {
            const fbFetchStart = Date.now();
            const fallbackResp = await this.httpClient.get(
              `https://api.adzuna.com/v1/api/jobs/us/search/${normalizedPage}`,
              { params, timeout: 6000 }
            );
            const fbFetchMs = Date.now() - fbFetchStart;
            const fbNormStart = Date.now();
            const { jobs: fallbackJobs, rawCount, deduplicatedCount } = normalizeAndDeduplicateJobs(
              fallbackResp.data?.results
            );
            const fallbackResult = {
              query: normalizedQuery,
              location: normalizedLocation,
              country: "us",
              page: normalizedPage,
              total: Number(fallbackResp.data?.count) || fallbackJobs.length,
              jobs: fallbackJobs,
              metrics: {
                fetchMs: fbFetchMs,
                normalizeAndDeduplicateMs: Date.now() - fbNormStart,
                rawCount,
                deduplicatedCount,
              },
            };
            this.cache.set(cacheKey, { timestamp: Date.now(), data: fallbackResult });
            return fallbackResult;
          } catch {
            // Ignore fallback failure and throw original 503 error
          }
        }
        const error = new Error("Job search provider is temporarily unavailable. Please try again.");
        error.code = "JOB_PROVIDER_UNAVAILABLE";
        error.statusCode = 503;
        throw error;
      }
      if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
        if (normalizedCountry !== "us" && !country) {
          try {
            const fbFetchStart = Date.now();
            const fallbackResp = await this.httpClient.get(
              `https://api.adzuna.com/v1/api/jobs/us/search/${normalizedPage}`,
              { params, timeout: 6000 }
            );
            const fbFetchMs = Date.now() - fbFetchStart;
            const fbNormStart = Date.now();
            const { jobs: fallbackJobs, rawCount, deduplicatedCount } = normalizeAndDeduplicateJobs(
              fallbackResp.data?.results
            );
            const fallbackResult = {
              query: normalizedQuery,
              location: normalizedLocation,
              country: "us",
              page: normalizedPage,
              total: Number(fallbackResp.data?.count) || fallbackJobs.length,
              jobs: fallbackJobs,
              metrics: {
                fetchMs: fbFetchMs,
                normalizeAndDeduplicateMs: Date.now() - fbNormStart,
                rawCount,
                deduplicatedCount,
              },
            };
            this.cache.set(cacheKey, { timestamp: Date.now(), data: fallbackResult });
            return fallbackResult;
          } catch {
            // Ignore fallback failure
          }
        }
        const error = new Error("Job search provider timed out. Please try again.");
        error.code = "JOB_PROVIDER_TIMEOUT";
        error.statusCode = 504;
        throw error;
      }

      if (!err.response) {
        const error = new Error("Job search provider is temporarily unavailable. Please try again.");
        error.code = "JOB_PROVIDER_UNAVAILABLE";
        error.statusCode = 503;
        throw error;
      }

      throw err;
    }
  }
}

module.exports = {
  JobSearchService,

  jobSearchService:
    new JobSearchService(),
};
