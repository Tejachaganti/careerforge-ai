import api from "./api";

const unwrap = (response, fallback = null) => {
  if (!response) return fallback;
  if (response.data && typeof response.data === "object" && "data" in response.data) {
    return response.data.data ?? fallback;
  }
  return response.data ?? fallback;
};

const opportunitiesService = {
  /**
   * Search unified verified official ATS + market opportunities.
   */
  async searchOpportunities({
    q,
    query,
    location,
    company,
    jobFamily,
    skills,
    workMode,
    experienceLevel,
    fresherOnly = false,
    graduationYear,
    education,
    employmentType,
    salaryMin,
    datePosted,
    minMatch,
    officialOnly = false,
    hasDeadline = false,
    includeAdzuna = true,
    refresh = false,
    sortBy = "fit",
    page = 1,
    limit = 20,
    signal,
  } = {}) {
    const params = new URLSearchParams();
    const searchQ = q || query;
    if (searchQ) params.set("q", searchQ);
    if (location) params.set("location", location);
    if (company) params.set("company", company);
    if (jobFamily && jobFamily !== "all") params.set("jobFamily", jobFamily);
    if (skills) params.set("skills", skills);
    if (workMode && workMode !== "all") params.set("workMode", workMode);
    if (experienceLevel && experienceLevel !== "all") params.set("experienceLevel", experienceLevel);
    if (fresherOnly) params.set("fresherOnly", "true");
    if (graduationYear) params.set("graduationYear", String(graduationYear));
    if (education && education !== "all") params.set("education", education);
    if (employmentType && employmentType !== "all") params.set("employmentType", employmentType);
    if (salaryMin) params.set("salaryMin", String(salaryMin));
    if (datePosted && datePosted !== "all") params.set("datePosted", datePosted);
    if (minMatch) params.set("minMatch", String(minMatch));
    if (officialOnly) params.set("officialOnly", "true");
    if (hasDeadline) params.set("hasDeadline", "true");
    if (includeAdzuna === false) params.set("includeAdzuna", "false");
    if (refresh) params.set("refresh", "true");
    if (sortBy) params.set("sortBy", sortBy);
    if (page) params.set("page", String(page));
    if (limit) params.set("limit", String(limit));

    const response = await api.get(`/opportunities/search?${params.toString()}`, { signal });
    return unwrap(response, { jobs: [], total: 0, pagination: {}, providerSummary: {} });
  },

  /**
   * List supported verified official employer ATS boards.
   */
  async listEmployers() {
    const response = await api.get("/opportunities/employers");
    const payload = unwrap(response, []);
    if (Array.isArray(payload)) return payload;
    return payload?.employers || [];
  },

  /**
   * Fetch Opportunity Intelligence metrics, candidate readiness snapshot, and automated agent history.
   */
  async getIntelligence() {
    const response = await api.get("/opportunities/intelligence");
    return unwrap(response, null);
  },

  /**
   * Fetch full verifiable job detail + candidate match + eligibility.
   */
  async getJobDetail(jobId) {
    const response = await api.get(`/opportunities/jobs/${encodeURIComponent(jobId)}`);
    return unwrap(response, null);
  },

  /**
   * Live-verify an opportunity application URL and detect closed/expired vacancies.
   */
  async verifyJob({ jobId, url } = {}) {
    const response = await api.post("/opportunities/verify", { jobId, url });
    return unwrap(response, null);
  },

  /**
   * Static canonical & SSRF validation of an external job URL.
   */
  async verifyUrl({ url, company } = {}) {
    const response = await api.post("/opportunities/verify-url", { url, company });
    return unwrap(response, null);
  },

  /**
   * Trigger a candidate-aware Automated Job Agent discovery sweep (never auto-applies).
   */
  async runAgentSweep({ query, location, notify = false } = {}) {
    const response = await api.post("/opportunities/agent/run", {
      query,
      location,
      notify,
    });
    return unwrap(response, null);
  },
};

export default opportunitiesService;
