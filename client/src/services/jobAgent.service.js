import api from "./api";

const jobAgentService = {
  /**
   * Search for jobs using the job agent matcher.
   */
  async findJobs({ query, location, page = 1, resultsPerPage = 20 } = {}) {
    const params = {};
    if (query) params.query = query;
    if (location) params.location = location;
    if (page) params.page = page;
    if (resultsPerPage) params.resultsPerPage = resultsPerPage;

    const response = await api.get("/job-agent/jobs", { params });
    return response.data?.data || response.data || { jobs: [], total: 0 };
  },

  /**
   * Fast, live Adzuna job discovery search with complete filtering and freshness support.
   */
  async searchLiveJobs({
    query,
    q,
    location,
    workMode,
    experienceLevel,
    employmentType,
    company,
    datePosted,
    salaryMin,
    minMatch,
    sortBy,
    page = 1,
    limit = 20,
    refresh = false,
    signal,
  } = {}) {
    const params = new URLSearchParams();
    const queryParam = query || q;
    if (queryParam) params.set("q", queryParam);
    if (location) params.set("location", location);
    if (workMode && workMode !== "all") params.set("workMode", workMode);
    if (experienceLevel && experienceLevel !== "all") params.set("experienceLevel", experienceLevel);
    if (employmentType && employmentType !== "all") params.set("employmentType", employmentType);
    if (company) params.set("company", company);
    if (datePosted && datePosted !== "all") params.set("datePosted", datePosted);
    if (salaryMin) params.set("salaryMin", salaryMin);
    if (minMatch) params.set("minMatch", minMatch);
    if (sortBy) params.set("sortBy", sortBy);
    if (page) params.set("page", page);
    if (limit) params.set("limit", limit);
    if (refresh) params.set("refresh", "true");

    const response = await api.get(`/job-search/search?${params.toString()}`, { signal });
    return response.data || { jobs: [], total: 0 };
  },

  /**
   * Run multidimensional match analysis for a target job against authenticated user profile and resume.
   */
  async matchJob({ job, jobId, role, company, location, description, resumeId, pastedResume, external } = {}) {
    const response = await api.post("/job-agent/match", {
      job,
      jobId,
      role,
      company,
      location,
      description,
      resumeId,
      pastedResume,
      external,
    });
    return response.data?.data || response.data;
  },

  /**
   * Generate a grounded cover letter or application email directly through the Application Writing service.
   */
  async generateApplicationMessage({
    format = "cover_letter",
    jobTitle,
    company,
    location = "",
    jobDescription = "",
    tone = "professional",
    length = "standard",
    focusArea = "skills",
    emailSubject = "",
    candidateHighlights = "",
  } = {}) {
    const response = await api.post("/job-agent/application/generate-message", {
      format,
      jobTitle,
      company,
      location,
      jobDescription,
      tone,
      length,
      focusArea,
      emailSubject,
      candidateHighlights,
    });
    return response.data?.data || response.data;
  },

  /**
   * Improve an existing cover letter or email draft using the dedicated Application Writing service.
   */
  async improveApplicationMessage({
    format = "cover_letter",
    draft,
    instruction,
    goalLabel = "",
    jobTitle = "",
    company = "",
  } = {}) {
    const response = await api.post("/job-agent/application/improve-message", {
      format,
      draft,
      instruction,
      goalLabel,
      jobTitle,
      company,
    });
    return response.data?.data || response.data;
  },

  /**
   * Prepare an application for a specific job (generates tailored materials and stores for review).
   */
  async prepareApplication({ job, coverLetter, screeningQuestions, regenerate } = {}) {
    const payload = { job };
    if (typeof coverLetter === "string" && coverLetter.trim()) {
      payload.coverLetter = coverLetter.trim();
    }
    if (screeningQuestions) {
      payload.screeningQuestions = screeningQuestions;
    }
    if (regenerate) {
      payload.regenerate = true;
    }
    const response = await api.post("/job-agent/application/prepare", payload);
    return response.data?.data || response.data;
  },

  /**
   * List tracked applications by status.
   */
  async listApplications({ status, limit = 50 } = {}) {
    const params = {};
    if (status) params.status = status;
    if (limit) params.limit = limit;

    const response = await api.get("/job-agent/applications", { params });
    return response.data?.data || [];
  },

  /**
   * Get a single application by ID.
   */
  async getApplication(id) {
    const response = await api.get(`/job-agent/applications/${id}`);
    return response.data?.data || null;
  },

  /**
   * Get the complete application package (cover letter, screening answers, fit, resume suggestions, approval status).
   */
  async getApplicationPackage(id) {
    const response = await api.get(`/job-agent/applications/${id}/package`);
    return response.data?.data || null;
  },

  /**
   * Approve an application (marks it approved so it can be submitted).
   */
  async approveApplication(id, { coverLetter } = {}) {
    const payload = typeof coverLetter === "string" && coverLetter.trim()
      ? { coverLetter: coverLetter.trim() }
      : undefined;
    const response = await api.post(`/job-agent/applications/${id}/approve`, payload);
    return response.data?.data || null;
  },

  /**
   * Mark an approved application as submitted.
   */
  async submitApplication(id) {
    const response = await api.post(`/job-agent/applications/${id}/submit`);
    return response.data?.data || null;
  },

  /**
   * Update the status of an application.
   */
  async updateStatus(id, status) {
    const response = await api.patch(`/job-agent/applications/${id}/status`, { status });
    return response.data?.data || null;
  },

  /**
   * Download tailored resume document (PDF or DOCX format).
   */
  async downloadTailoredResume(id, format = "pdf") {
    const response = await api.get(`/job-agent/applications/${id}/resume?format=${format}`, {
      responseType: "blob",
    });
    return response.data;
  },

  /**
   * Delete an application.
   */
  async deleteApplication(id) {
    const response = await api.delete(`/job-agent/applications/${id}`);
    return response.data;
  },
};

export default jobAgentService;
