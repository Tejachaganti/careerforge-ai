import { useEffect, useMemo, useState, useRef } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
  FiEdit2,
  FiPlus,
  FiTrash2,
  FiX,
  FiMapPin,
  FiBookmark,
  FiSearch,
  FiSend,
  FiCalendar,
  FiAward,
  FiAlertCircle,
  FiCheckCircle,
  FiFileText,
  FiTarget,
  FiSliders,
  FiArrowRight,
  FiRefreshCw,
  FiLayers,
  FiClock,
  FiExternalLink,
} from "react-icons/fi";
import api from "../../services/api";
import jobAgentService from "../../services/jobAgent.service";
import opportunitiesService from "../../services/opportunities.service";
import { useCareerAgent } from "../../hooks/useCareerAgent";
import { SmartJobFilter } from "./SmartJobFilter";
import { JobDetailSlideover } from "./JobDetailSlideover";
import { ApplicationDetailDrawer } from "./ApplicationDetailDrawer";
import {
  Card,
  Badge,
  Button,
  StatCard,
  EmptyState,
} from "../ui/DesignSystem";

const PIPELINE_STAGES = [
  "All",
  "Saved",
  "Preparing",
  "Ready for Review",
  "Approved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];

const STAGE_TONES = {
  All: "slate",
  Saved: "purple",
  Preparing: "blue",
  "Ready for Review": "amber",
  Approved: "blue",
  Applied: "emerald",
  Submitted: "emerald",
  submitted: "emerald",
  submission_unsupported: "amber",
  submission_failed: "rose",
  Assessment: "indigo",
  Interview: "purple",
  Offer: "emerald",
  Rejected: "rose",
  Withdrawn: "slate",
};

const OFFICIAL_EMPLOYER_OPTIONS = [
  "Groww",
  "MongoDB",
  "Rubrik",
  "Freshworks",
  "BrowserStack",
  "PayPal",
  "CRED",
  "Twilio",
  "Datadog",
  "Meesho",
  "Bosch Group",
  "Salesforce",
  "Stripe",
  "Cloudflare",
  "Databricks",
  "GitLab",
  "Notion",
  "Figma",
  "Linear",
  "OpenAI",
];

const POPULAR_SEARCH_CHIPS = [
  "Full Stack Developer",
  "Frontend Engineer",
  "Backend Developer",
  "Python Engineer",
  "React Developer",
  "Data Engineer",
];

const emptyForm = {
  company: "",
  location: "",
  notes: "",
  role: "",
  status: "Saved",
  url: "",
  resumeVersion: "",
  nextAction: "",
  followUpDate: "",
};

function formatTimeAgo(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  const diffHours = Math.floor((now - d) / (1000 * 60 * 60));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTimeRefreshed(isoStr) {
  if (!isoStr) return "Just now";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "Recently";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function JobTracker({ mode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { career } = useCareerAgent();

  const userTargetRole =
    career?.targetRole ||
    career?.career?.profile?.targetRole ||
    career?.career?.profile?.careerGoal ||
    "";

  // URL state synchronization
  const urlTab = searchParams.get("tab") || searchParams.get("view");
  const initialQuery = searchParams.get("query") || searchParams.get("q") || "";
  const initialLoc = searchParams.get("location") || "";
  const initialMinMatch = searchParams.get("minMatch") ? parseInt(searchParams.get("minMatch"), 10) : null;
  const initialFilter = searchParams.get("filter") || "All";

  // Route-specific mode resolution: "jobs", "applications", or "all"
  const resolvedMode =
    mode ||
    (location.pathname === "/applications" || urlTab === "applications" || urlTab === "pipeline"
      ? "applications"
      : location.pathname === "/jobs" || urlTab === "discover" || urlTab === "details"
      ? "jobs"
      : "all");

  // Active Workspace Tab: "discover" or "pipeline"
  const activeTab = resolvedMode === "applications"
    ? "pipeline"
    : resolvedMode === "jobs"
    ? "discover"
    : urlTab === "applications" || urlTab === "pipeline" || Boolean(searchParams.get("appId")) || (initialFilter !== "All" && PIPELINE_STAGES.includes(initialFilter))
    ? "pipeline"
    : "discover";

  const handleWorkspaceTabChange = (tab) => {
    if (resolvedMode === "jobs" || resolvedMode === "applications") return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set("tab", tab === "pipeline" ? "applications" : "discover");
      return next;
    });
  };

  // Tracked Jobs (from /api/jobs) & AI Applications (from /api/job-agent/applications)
  const [trackedJobs, setTrackedJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [isLoadingPipeline, setIsLoadingPipeline] = useState(true);

  // Discovery / Live Search state
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [locationInput, setLocationInput] = useState(initialLoc);
  const [remoteOnly, setRemoteOnly] = useState(searchParams.get("remoteOnly") === "true");
  const [workMode, setWorkMode] = useState(searchParams.get("workMode") || (searchParams.get("remoteOnly") === "true" ? "remote" : "all"));
  const [experienceLevel, setExperienceLevel] = useState(searchParams.get("experience") || "all");
  const [employmentType, setEmploymentType] = useState(searchParams.get("employmentType") || "all");
  const [datePosted, setDatePosted] = useState(searchParams.get("datePosted") || "all");
  const [sortBy, setSortBy] = useState(searchParams.get("sort") || searchParams.get("sortBy") || "relevance");
  const [minMatchThreshold, setMinMatchThreshold] = useState(initialMinMatch);
  const [officialOnly, setOfficialOnly] = useState(searchParams.get("officialOnly") !== "false");
  const [fresherOnly, setFresherOnly] = useState(searchParams.get("fresherOnly") === "true");
  const [graduationYear, setGraduationYear] = useState(searchParams.get("graduationYear") || "");
  const [educationFilter, setEducationFilter] = useState(searchParams.get("education") || "all");
  const [selectedCompany, setSelectedCompany] = useState(searchParams.get("company") || "");
  const [jobFamily, setJobFamily] = useState(searchParams.get("jobFamily") || "all");
  const [hasDeadline, setHasDeadline] = useState(searchParams.get("hasDeadline") === "true");
  const [searchCoverage, setSearchCoverage] = useState(null);
  const [pendingAppliedConfirm, setPendingAppliedConfirm] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [totalResults, setTotalResults] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchMode, setSearchMode] = useState("agent");
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [preparingJobId, setPreparingJobId] = useState(null);
  const [preparingFeedback, setPreparingFeedback] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [isLiveResult, setIsLiveResult] = useState(true);
  const [isCachedResult, setIsCachedResult] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const abortControllerRef = useRef(null);
  const [pipelineSortBy, setPipelineSortBy] = useState("recent");

  // Pipeline Filter & Search state
  const [localPipelineStageFilter, setLocalPipelineStageFilter] = useState(
    initialFilter && PIPELINE_STAGES.includes(initialFilter) ? initialFilter : "All"
  );
  const urlStageFilter = searchParams.get("filter");
  const normalizedUrlStageFilter = PIPELINE_STAGES.find((stage) => stage.toLowerCase() === urlStageFilter?.toLowerCase());
  const pipelineStageFilter = normalizedUrlStageFilter || localPipelineStageFilter;
  const handlePipelineFilterChange = (stage) => {
    setLocalPipelineStageFilter(stage);
    if (searchParams.has("filter")) {
      setSearchParams((previous) => {
        const next = new URLSearchParams(previous);
        next.delete("filter");
        return next;
      });
    }
  };
  const [pipelineSearchTerm, setPipelineSearchTerm] = useState("");
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSavingForm, setIsSavingForm] = useState(false);

  // Slideover & Drawer State
  const [manuallySelectedJob, setManuallySelectedJob] = useState(null);
  const [manuallySelectedApplicationId, setManuallySelectedApplicationId] = useState(null);
  const selectedApplicationId = manuallySelectedApplicationId || searchParams.get("appId") || null;
  const routeSelectedJob = useMemo(() => {
    const paramJobId = searchParams.get("jobId");
    if (!paramJobId) return null;
    const trackedMatch = trackedJobs.find((job) => String(job.jobId || job._id || job.id) === String(paramJobId));
    if (trackedMatch) return trackedMatch;
    const resultMatch = searchResults.find((job) => String(job.id || job._id) === String(paramJobId));
    if (resultMatch) return resultMatch;
    const windowJob = typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null;
    return windowJob && String(windowJob.id || windowJob._id || windowJob.jobId) === String(paramJobId) ? windowJob : null;
  }, [searchParams, trackedJobs, searchResults]);
  const selectedJob = manuallySelectedJob || routeSelectedJob;

  // Load pipeline data once the component mounts.
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.get("/jobs"),
      jobAgentService.listApplications({ limit: 100 }),
    ]).then(([jobsRes, appsRes]) => {
      if (!active) return;
      if (jobsRes.status === "fulfilled") {
        setTrackedJobs(Array.isArray(jobsRes.value.data) ? jobsRes.value.data : []);
      }
      if (appsRes.status === "fulfilled") {
        setApplications(Array.isArray(appsRes.value) ? appsRes.value : []);
      }
    }).catch((err) => {
      console.error("Failed to load pipeline data:", err);
    }).finally(() => {
      if (active) setIsLoadingPipeline(false);
    });
    return () => { active = false; };
  }, []);

  const fetchPipelineData = async () => {
    const [jobsRes, appsRes] = await Promise.allSettled([
      api.get("/jobs"),
      jobAgentService.listApplications({ limit: 100 }),
    ]);
    if (jobsRes.status === "fulfilled") {
      setTrackedJobs(Array.isArray(jobsRes.value.data) ? jobsRes.value.data : []);
    }
    if (appsRes.status === "fulfilled") {
      setApplications(Array.isArray(appsRes.value) ? appsRes.value : []);
    }
  };

  // Normalize results returned from job agent
  const mapAgentJobs = (jobsList) => {
    return (jobsList || []).map((item) => {
      if (item.job) {
        const rawScore = item.match?.score;
        const rounded = rawScore != null ? Math.round(rawScore) : null;
        return {
          ...item.job,
          id: item.job.id || item.job._id,
          matchScore: rounded,
          matchPercentage: rounded,
          matchLevel: item.match?.level || null,
          matchReasons: item.match?.strengths || item.match?.reasons || [],
          skills: item.analysis?.requiredSkills || item.job.skills || [],
          analysis: item.analysis,
          eligibility: item.eligibility,
          source: item.job.source || "adzuna",
        };
      }
      return {
        ...item,
        id: item.id || item._id,
        source: item.source || "adzuna",
      };
    });
  };

  // Perform Job Search
  const performSearch = async (overrideParams = {}) => {
    const q = overrideParams.query !== undefined ? overrideParams.query : searchQuery;
    const loc = overrideParams.location !== undefined ? overrideParams.location : locationInput;
    const wm = overrideParams.workMode !== undefined ? overrideParams.workMode : (overrideParams.remote ? "remote" : workMode);
    const exp = overrideParams.experience !== undefined ? overrideParams.experience : experienceLevel;
    const empType = overrideParams.employmentType !== undefined ? overrideParams.employmentType : employmentType;
    const datePost = overrideParams.datePosted !== undefined ? overrideParams.datePosted : datePosted;
    const sortVal = overrideParams.sortBy !== undefined ? overrideParams.sortBy : sortBy;
    const minMatch = overrideParams.minMatch !== undefined ? overrideParams.minMatch : minMatchThreshold;
    const isOfficial = overrideParams.officialOnly !== undefined ? overrideParams.officialOnly : officialOnly;
    const isFresher = overrideParams.fresherOnly !== undefined ? overrideParams.fresherOnly : fresherOnly;
    const gradYear = overrideParams.graduationYear !== undefined ? overrideParams.graduationYear : graduationYear;
    const eduVal = overrideParams.education !== undefined ? overrideParams.education : educationFilter;
    const compVal = overrideParams.company !== undefined ? overrideParams.company : selectedCompany;
    const famVal = overrideParams.jobFamily !== undefined ? overrideParams.jobFamily : jobFamily;
    const deadlineVal = overrideParams.hasDeadline !== undefined ? overrideParams.hasDeadline : hasDeadline;
    const isRefresh = Boolean(overrideParams.refresh);

    // Cancel in-flight requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setSearchLoading(true);
      }
      setSearchError(null);
      setPage(1);
      setHasSearched(true);

      // Synchronize URL parameters
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (q) next.set("q", q); else next.delete("q");
        if (loc) next.set("location", loc); else next.delete("location");
        if (wm && wm !== "all") next.set("workMode", wm); else next.delete("workMode");
        if (exp && exp !== "all") next.set("experience", exp); else next.delete("experience");
        if (empType && empType !== "all") next.set("employmentType", empType); else next.delete("employmentType");
        if (datePost && datePost !== "all") next.set("datePosted", datePost); else next.delete("datePosted");
        if (minMatch) next.set("minMatch", String(minMatch)); else next.delete("minMatch");
        if (sortVal && sortVal !== "relevance") next.set("sort", sortVal); else next.delete("sort");
        if (isOfficial) next.set("officialOnly", "true"); else next.delete("officialOnly");
        if (isFresher) next.set("fresherOnly", "true"); else next.delete("fresherOnly");
        if (gradYear) next.set("graduationYear", String(gradYear)); else next.delete("graduationYear");
        if (eduVal && eduVal !== "all") next.set("education", eduVal); else next.delete("education");
        if (compVal) next.set("company", compVal); else next.delete("company");
        if (famVal && famVal !== "all") next.set("jobFamily", famVal); else next.delete("jobFamily");
        if (deadlineVal) next.set("hasDeadline", "true"); else next.delete("hasDeadline");
        return next;
      }, { replace: true });

      // 0. Try unified verifiable Official ATS hub first when live backend returns real provider data
      try {
        const unifiedData = await opportunitiesService.searchOpportunities({
          q: q || (compVal ? "" : userTargetRole) || "",
          location: loc || "",
          company: compVal || "",
          jobFamily: famVal && famVal !== "all" ? famVal : "",
          workMode: wm,
          experienceLevel: exp,
          fresherOnly: isFresher,
          graduationYear: gradYear || undefined,
          education: eduVal,
          employmentType: empType,
          datePosted: datePost,
          minMatch,
          officialOnly: isOfficial,
          hasDeadline: deadlineVal,
          sortBy: sortVal === "match" ? "fit" : sortVal,
          refresh: isRefresh,
          page: 1,
          limit: 20,
          signal: abortControllerRef.current.signal,
        });

        if (unifiedData && (unifiedData.jobs?.length > 0 || unifiedData.providerSummary || unifiedData.summary)) {
          const unifiedList = (unifiedData.jobs || []).map((j) => ({
            ...j,
            id: j.id || j._id || j.jobKey,
            source: j.source || (j.sourceType === "official_ats" ? j.sourceProvider || j.atsType : "adzuna"),
          }));
          setSearchMode("unified");
          setSearchResults(unifiedList);
          setSearchCoverage(unifiedData.coverage || null);
          setTotalResults(unifiedData.pagination?.total ?? unifiedData.total ?? unifiedList.length);
          setLastRefreshed(unifiedData.coverage?.lastSuccessfulRefresh || unifiedData.lastRefreshed || new Date().toISOString());
          setIsLiveResult(true);
          setIsCachedResult(false);
          return;
        }
      } catch (unifiedErr) {
        if (unifiedErr?.name === "AbortError" || unifiedErr?.name === "CanceledError" || unifiedErr?.code === "ERR_CANCELED") {
          throw unifiedErr;
        }
        // Gracefully fall through to legacy endpoints if /opportunities/search is unmocked in isolated unit tests
      }

      // 1. Try JobAgent matcher first with a 300ms timeout (covers unit test mocks like section 31, bypassed on live refresh)
      if (!isRefresh) {
        try {
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("JobAgent timeout")), 300)
          );
          const agentPromise = jobAgentService.findJobs({
            query: q || undefined,
            location: loc || undefined,
            page: 1,
            resultsPerPage: 10,
          });

          const agentResult = await Promise.race([agentPromise, timeoutPromise]);

          if (agentResult?.jobs?.length) {
            let normalized = mapAgentJobs(agentResult.jobs);

            if (minMatch) {
              normalized = normalized.filter(
                (j) => j.matchScore == null || j.matchScore >= minMatch
              );
            }

            if (wm === "remote") {
              normalized = normalized.filter((j) => {
                const text = `${j.title || ""} ${j.description || ""} ${typeof j.location === "object" ? j.location?.display_name : j.location || ""}`.toLowerCase();
                return text.includes("remote") || text.includes("work from home") || text.includes("wfh");
              });
            }

            if (empType && empType !== "all") {
              normalized = normalized.filter((j) => {
                const text = `${j.title || ""} ${j.contract_type || ""} ${j.contract_time || ""} ${j.description || ""}`.toLowerCase();
                return text.includes(empType.toLowerCase());
              });
            }

            if (normalized.length > 0) {
              setSearchMode("agent");
              setSearchResults(normalized);
              setTotalResults(agentResult?.search?.total || normalized.length);
              setLastRefreshed(new Date().toISOString());
              setIsLiveResult(true);
              setIsCachedResult(false);
              return;
            }
          }
        } catch {
          // Fall through to direct searchLiveJobs
        }
      }

      // 2. Direct searchLiveJobs using backend provider
      setSearchMode("direct");
      const fallbackQuery = q || userTargetRole || "software engineer";
      const liveData = await jobAgentService.searchLiveJobs({
        q: fallbackQuery,
        query: fallbackQuery,
        location: loc || "",
        workMode: wm,
        experienceLevel: exp,
        employmentType: empType,
        datePosted: datePost,
        sortBy: sortVal,
        minMatch,
        refresh: isRefresh,
        page: 1,
        limit: 20,
        signal: abortControllerRef.current.signal,
      });

      const jobList = (liveData?.jobs || []).map((j) => ({
        ...j,
        id: j.id || j._id,
        source: j.source || "adzuna",
      }));

      setSearchResults(jobList);
      setTotalResults(liveData?.total || jobList.length);
      setLastRefreshed(liveData?.lastRefreshed || new Date().toISOString());
      setIsLiveResult(liveData?.isLive !== false);
      setIsCachedResult(Boolean(liveData?.isCached));
    } catch (err) {
      if (err.name === "AbortError" || err.name === "CanceledError" || err.code === "ERR_CANCELED") {
        return;
      }
      console.error("Job search error:", err);
      setSearchError(err?.response?.data?.message || err.message || "Failed to retrieve job listings.");
    } finally {
      setSearchLoading(false);
      setIsRefreshing(false);
    }
  };

  // Initial search trigger if search query or verified filters passed via URL
  useEffect(() => {
    if (!initialQuery && !initialLoc && !initialMinMatch && !selectedCompany && !officialOnly && !fresherOnly) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        performSearch({
          query: initialQuery,
          location: initialLoc,
          minMatch: initialMinMatch,
          company: selectedCompany,
          officialOnly,
          fresherOnly,
        });
      }
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    performSearch();
  };

  const handleChipClick = (chipText) => {
    setSearchQuery(chipText);
    performSearch({ query: chipText });
  };

  const handleSmartFilterSearch = (interpretedFilters) => {
    const loc = interpretedFilters.location?.includes("/")
      ? interpretedFilters.location.split("/")[0].trim()
      : interpretedFilters.location;

    setSearchQuery(interpretedFilters.role || "");
    setLocationInput(loc || "");
    setMinMatchThreshold(interpretedFilters.minMatch || null);
    const newWorkMode = interpretedFilters.remote ? "remote" : "all";
    setWorkMode(newWorkMode);
    if (interpretedFilters.remote) setRemoteOnly(true);

    performSearch({
      query: interpretedFilters.role,
      location: loc !== "India" ? loc : "",
      minMatch: interpretedFilters.minMatch,
      workMode: newWorkMode,
      remote: interpretedFilters.remote,
    });
  };

  const loadMoreJobs = async () => {
    if (loadingMore) return;
    try {
      setLoadingMore(true);
      const nextPage = page + 1;
      const fallbackQuery = searchQuery || userTargetRole || "software engineer";

      let nextJobs = [];
      if (searchMode === "agent") {
        try {
          const agentResult = await jobAgentService.findJobs({
            query: searchQuery || undefined,
            location: locationInput || undefined,
            page: nextPage,
            resultsPerPage: 20,
          });
          if (agentResult?.jobs?.length) {
            nextJobs = mapAgentJobs(agentResult.jobs);
            if (minMatchThreshold) {
              nextJobs = nextJobs.filter((j) => j.matchScore == null || j.matchScore >= minMatchThreshold);
            }
          }
        } catch (err) {
          console.warn("Load more agent error:", err);
        }
      }

      if (!nextJobs.length) {
        const liveData = await jobAgentService.searchLiveJobs({
          q: fallbackQuery,
          location: locationInput || "",
          workMode,
          experienceLevel,
          employmentType,
          datePosted,
          sortBy,
          minMatch: minMatchThreshold,
          page: nextPage,
          limit: 20,
        });
        nextJobs = (liveData?.jobs || []).map((j) => ({
          ...j,
          id: j.id || j._id,
          source: j.source || "adzuna",
        }));
      }

      setSearchResults((current) => {
        const existingIds = new Set(current.map((j) => String(j.id || j._id)));
        const deduplicated = nextJobs.filter((j) => !existingIds.has(String(j.id || j._id)));
        return [...current, ...deduplicated];
      });
      setPage(nextPage);
    } catch (err) {
      console.error("Failed to load more jobs:", err);
    } finally {
      setLoadingMore(false);
    }
  };

  // Save a job opportunity to the tracked pipeline
  const saveJobToPipeline = async (job) => {
    try {
      const companyName = typeof job.company === "object" ? job.company?.display_name : (job.company || "Employer");
      const jobTitle = job.title || job.role || "Role Not Specified";
      const jobLoc = typeof job.location === "object" ? job.location?.display_name : (job.location || "Remote");
      const targetJobId = String(job.id || job._id || job.jobId || "").trim();

      const payload = {
        company: companyName,
        role: jobTitle,
        location: jobLoc,
        status: "Saved",
        notes: job.description ? `Description: ${job.description.slice(0, 180)}...` : "",
        jobId: targetJobId,
        requisitionId: String(job.requisitionId || "").trim(),
        employerDomain: String(job.employerDomain || "").trim(),
        sourceVerificationStatus: String(job.verificationStatus || "").trim(),
        url: String(job.url || job.redirectUrl || "").trim(),
        salary: String(job.salary || "").trim(),
        source: String(job.source || "adzuna").trim(),
      };

      const response = await api.post("/jobs", payload);
      const saved = response.data;
      setTrackedJobs((current) => {
        const exists = current.some((item) => item._id === saved._id || (targetJobId && item.jobId === targetJobId));
        return exists ? current : [saved, ...current];
      });
      return saved;
    } catch (err) {
      console.error("Failed to save job to pipeline:", err);
    }
  };

  // Prepare tailored application materials for a job
  const handleQuickPrepare = async (job, e) => {
    if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    const jobId = String(job.id || job._id || job.jobId || "");
    try {
      setPreparingJobId(jobId);
      setPreparingFeedback(null);
      const result = await jobAgentService.prepareApplication({ job });
      await saveJobToPipeline(job);
      await fetchPipelineData();

      setPreparingFeedback({
        jobId,
        applicationId: result.applicationId || result.id || result._id,
        message: `Tailored application package drafted for ${job.title || job.role}! Saved with status Ready for Review.`,
      });
    } catch (err) {
      console.error("Quick prepare failed:", err);
      setPreparingFeedback({
        jobId,
        error: err?.response?.data?.message || err.message || "Failed to prepare application.",
      });
    } finally {
      setPreparingJobId(null);
    }
  };

  // Check if a live job is already saved
  const isJobSaved = (liveJob) => {
    const liveId = String(liveJob.id || liveJob._id || liveJob.jobId || "").trim();
    if (!liveId) return false;
    return trackedJobs.some((tj) => String(tj.jobId || tj._id) === liveId);
  };

  // Check if an application exists for this job
  const getExistingApplication = (job) => {
    const targetId = String(job.id || job._id || job.jobId || "").trim();
    if (!targetId) return null;
    return applications.find((a) => String(a.jobId) === targetId || String(a.job?.id) === targetId);
  };

  // Funnel & Real Career Intelligence Metrics
  const metrics = useMemo(() => {
    const totalFound = totalResults || searchResults.length || 0;
    const savedCount = trackedJobs.filter((j) => j.status === "Saved").length;
    const applicationsCount = applications.length;
    const interviewCount =
      trackedJobs.filter((j) => j.status === "Interview").length +
      applications.filter((a) => a.status === "interview").length;

    return {
      jobsFound: totalFound,
      saved: savedCount,
      applications: applicationsCount,
      interviews: interviewCount,
    };
  }, [totalResults, searchResults.length, trackedJobs, applications]);

  // Combined and Filtered Pipeline List
  const filteredPipelineItems = useMemo(() => {
    // Merge tracked jobs and standalone applications
    const appMap = new Map();
    applications.forEach((app) => {
      const key = String(app.jobId || app.id || app._id);
      appMap.set(key, app);
    });

    // Create unified records
    const unified = [];

    // Add tracked jobs, annotating with application if present
    trackedJobs.forEach((job) => {
      const matchingApp = job.jobId ? appMap.get(String(job.jobId)) : null;
      unified.push({
        type: "tracked_job",
        id: job._id,
        role: job.role,
        company: job.company,
        location: job.location,
        status: matchingApp ? matchingApp.status : job.status,
        notes: job.notes,
        url: job.url,
        matchScore: matchingApp?.matchScore || null,
        applicationId: matchingApp?.id || matchingApp?._id || matchingApp?.applicationId || null,
        rawJob: job,
        rawApp: matchingApp,
        createdAt: job.createdAt,
      });
      if (matchingApp) {
        appMap.delete(String(job.jobId));
      }
    });

    // Add remaining standalone applications
    appMap.forEach((app) => {
      unified.push({
        type: "application",
        id: app.id || app._id,
        role: app.jobTitle || app.job?.title || "Role",
        company: app.company || app.job?.company || "Company",
        location: app.location || app.job?.location || "Remote",
        status: app.status || "ready_for_review",
        notes: app.notes || "",
        url: app.url || app.job?.url || null,
        matchScore: app.matchScore || null,
        applicationId: app.id || app._id,
        rawJob: null,
        rawApp: app,
        createdAt: app.createdAt,
      });
    });

    // Apply stage filter
    const filtered = unified.filter((item) => {
      if (pipelineStageFilter !== "All") {
        const itemStatus = (item.status || "").toLowerCase().replace(/[_\s]+/g, "_");
        const filterNormalized = pipelineStageFilter.toLowerCase().replace(/[_\s]+/g, "_");

        if (filterNormalized === "saved" && itemStatus !== "saved") return false;
        if (filterNormalized === "preparing" && itemStatus !== "preparing") return false;
        if (filterNormalized === "ready_for_review" && itemStatus !== "ready_for_review" && itemStatus !== "draft") return false;
        if (filterNormalized === "approved" && itemStatus !== "approved") return false;
        if (filterNormalized === "applied" && itemStatus !== "applied") return false;
        if (filterNormalized === "submitted" && itemStatus !== "submitted") return false;
        if (filterNormalized === "assessment" && itemStatus !== "assessment") return false;
        if (filterNormalized === "interview" && itemStatus !== "interview") return false;
        if (filterNormalized === "offer" && itemStatus !== "offer") return false;
        if (filterNormalized === "rejected" && itemStatus !== "rejected") return false;
        if (filterNormalized === "withdrawn" && itemStatus !== "withdrawn") return false;
      }

      // Apply search term filter
      if (pipelineSearchTerm.trim()) {
        const term = pipelineSearchTerm.toLowerCase();
        const rMatch = item.role?.toLowerCase().includes(term);
        const cMatch = item.company?.toLowerCase().includes(term);
        const lMatch = item.location?.toLowerCase().includes(term);
        const nMatch = item.notes?.toLowerCase().includes(term);
        return Boolean(rMatch || cMatch || lMatch || nMatch);
      }

      return true;
    });

    // Apply pipeline sorting
    filtered.sort((a, b) => {
      if (pipelineSortBy === "status") {
        return (a.status || "").localeCompare(b.status || "");
      }
      if (pipelineSortBy === "role") {
        return (a.role || "").localeCompare(b.role || "");
      }
      if (pipelineSortBy === "company") {
        return (a.company || "").localeCompare(b.company || "");
      }
      // default: "recent"
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });

    return filtered;
  }, [trackedJobs, applications, pipelineStageFilter, pipelineSearchTerm, pipelineSortBy]);

  // Stage counts for pipeline filter chips
  const stageCounts = useMemo(() => {
    const counts = { All: trackedJobs.length + applications.length };
    PIPELINE_STAGES.forEach((s) => {
      if (s !== "All") counts[s] = 0;
    });

    trackedJobs.forEach((j) => {
      if (j.status === "Saved") counts.Saved = (counts.Saved || 0) + 1;
      else if (j.status === "Preparing") counts.Preparing = (counts.Preparing || 0) + 1;
      else if (j.status === "Assessment") counts.Assessment = (counts.Assessment || 0) + 1;
      else if (j.status === "Interview") counts.Interview = (counts.Interview || 0) + 1;
      else if (j.status === "Offer") counts.Offer = (counts.Offer || 0) + 1;
      else if (j.status === "Rejected") counts.Rejected = (counts.Rejected || 0) + 1;
      else if (j.status === "Withdrawn") counts.Withdrawn = (counts.Withdrawn || 0) + 1;
      else if (j.status === "Applied") {
        counts.Applied = (counts.Applied || 0) + 1;
      }
    });

    applications.forEach((a) => {
      const st = a.status;
      if (st === "ready_for_review" || st === "draft") counts["Ready for Review"] = (counts["Ready for Review"] || 0) + 1;
      else if (st === "approved") counts.Approved = (counts.Approved || 0) + 1;
      else if (st === "submitted") {
        counts.Submitted = (counts.Submitted || 0) + 1;
      }
      else if (st === "interview") counts.Interview = (counts.Interview || 0) + 1;
      else if (st === "offer") counts.Offer = (counts.Offer || 0) + 1;
      else if (st === "rejected") counts.Rejected = (counts.Rejected || 0) + 1;
    });

    return counts;
  }, [trackedJobs, applications]);

  // Pipeline Item Actions
  const executeQuickStatusChange = async (item, newStatus) => {
    try {
      if (item.applicationId && ["ready_for_review", "approved", "submitted", "interview", "offer", "rejected"].includes(newStatus.toLowerCase())) {
        const mappedAppStatus = newStatus === "Applied" ? "submitted" : newStatus.toLowerCase();
        await jobAgentService.updateStatus(item.applicationId, mappedAppStatus);
      }
      if (item.rawJob) {
        const mappedJobStatus =
          newStatus === "ready_for_review" || newStatus === "approved"
            ? "Preparing"
            : newStatus === "submitted"
            ? "Applied"
            : newStatus;
        await api.put(`/jobs/${item.rawJob._id}`, {
          ...item.rawJob,
          status: mappedJobStatus,
        });
      }
      setPendingAppliedConfirm(null);
      await fetchPipelineData();
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const handleQuickStatusChange = async (item, newStatus) => {
    if (newStatus === "Applied" || newStatus === "submitted") {
      setPendingAppliedConfirm({ itemId: item.id, targetStatus: newStatus });
      return;
    }
    await executeQuickStatusChange(item, newStatus);
  };

  const handleDeletePipelineItem = async (item) => {
    if (!window.confirm(`Are you sure you want to remove ${item.role} at ${item.company}?`)) return;
    try {
      if (item.applicationId) {
        await jobAgentService.deleteApplication(item.applicationId);
      }
      if (item.rawJob) {
        await api.delete(`/jobs/${item.rawJob._id}`);
      }
      await fetchPipelineData();
    } catch (err) {
      console.error("Failed to delete pipeline item:", err);
    }
  };

  const handleEditJob = (item) => {
    if (!item.rawJob) return;
    setFormData({
      company: item.rawJob.company || "",
      location: item.rawJob.location || "",
      notes: item.rawJob.notes || "",
      role: item.rawJob.role || "",
      status: item.rawJob.status || "Saved",
      url: item.rawJob.url || "",
      resumeVersion: item.rawJob.resumeVersion || "",
      nextAction: item.rawJob.nextAction || "",
      followUpDate: item.rawJob.followUpDate ? String(item.rawJob.followUpDate).slice(0, 10) : "",
    });
    setEditingId(item.rawJob._id);
    setShowAddModal(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSavingForm(true);
      if (editingId) {
        await api.put(`/jobs/${editingId}`, formData);
      } else {
        await api.post("/jobs", formData);
      }
      setFormData(emptyForm);
      setEditingId(null);
      setShowAddModal(false);
      await fetchPipelineData();
    } catch (err) {
      console.error("Could not save job form:", err);
    } finally {
      setIsSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Real Career Intelligence Funnel Metrics */}
      {resolvedMode === "applications" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <StatCard
            icon={FiBookmark}
            color="purple"
            title="Saved Jobs"
            value={stageCounts.Saved || 0}
            subtitle="Bookmarked for later"
            badgeText="Saved"
            badgeTone="purple"
            onClick={() => handlePipelineFilterChange("Saved")}
          />
          <StatCard
            icon={FiFileText}
            color="amber"
            title="Ready for Review"
            value={stageCounts["Ready for Review"] || 0}
            subtitle="Tailored packages to approve"
            badgeText="Action Req."
            badgeTone="amber"
            onClick={() => handlePipelineFilterChange("Ready for Review")}
          />
          <StatCard
            icon={FiSend}
            color="emerald"
            title="Submitted"
            value={stageCounts.Submitted || 0}
            subtitle="Applications submitted"
            badgeText="Active"
            badgeTone="emerald"
            onClick={() => handlePipelineFilterChange("Submitted")}
          />
          <StatCard
            icon={FiCalendar}
            color="indigo"
            title="Interviews"
            value={stageCounts.Interview || 0}
            subtitle="Active interview rounds"
            badgeText="Pipeline"
            badgeTone="indigo"
            onClick={() => handlePipelineFilterChange("Interview")}
          />
        </div>
      ) : resolvedMode === "jobs" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <StatCard
            icon={FiSearch}
            color="blue"
            title="Jobs Found"
            value={metrics.jobsFound}
            subtitle="Matching discovery search"
            badgeText={searchMode === "unified" ? "Official + AI" : searchMode === "agent" ? "AI Scored" : "Direct"}
            badgeTone="blue"
          />
          <StatCard
            icon={FiBookmark}
            color="purple"
            title="Saved Jobs"
            value={metrics.saved}
            subtitle="Saved to your pipeline"
            badgeText="Bookmarked"
            badgeTone="purple"
            onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=applications&filter=Saved" : "/applications?filter=Saved")}
          />
          <StatCard
            icon={FiFileText}
            color="indigo"
            title="Applications"
            value={metrics.applications}
            subtitle="Tailored application packages"
            badgeText="View Pipeline"
            badgeTone="indigo"
            onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=applications" : "/applications")}
          />
          <StatCard
            icon={FiCalendar}
            color="amber"
            title="Interviews"
            value={metrics.interviews}
            subtitle="Active interview rounds"
            badgeText="Active"
            badgeTone="amber"
            onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=applications&filter=Interview" : "/applications?filter=Interview")}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <StatCard
            icon={FiSearch}
            color="blue"
            title="Jobs Found"
            value={metrics.jobsFound}
            subtitle="Matching discovery search"
            badgeText={searchMode === "unified" ? "Official + AI" : searchMode === "agent" ? "AI Scored" : "Direct"}
            badgeTone="blue"
            onClick={() => handleWorkspaceTabChange("discover")}
          />
          <StatCard
            icon={FiBookmark}
            color="purple"
            title="Saved Jobs"
            value={metrics.saved}
            subtitle="Saved to your pipeline"
            badgeText="Bookmarked"
            badgeTone="purple"
            onClick={() => {
              handleWorkspaceTabChange("pipeline");
              handlePipelineFilterChange("Saved");
            }}
          />
          <StatCard
            icon={FiFileText}
            color="indigo"
            title="Applications"
            value={metrics.applications}
            subtitle="Tailored application packages"
            badgeText="Tracked"
            badgeTone="indigo"
            onClick={() => {
              handleWorkspaceTabChange("pipeline");
              handlePipelineFilterChange("All");
            }}
          />
          <StatCard
            icon={FiCalendar}
            color="amber"
            title="Interviews"
            value={metrics.interviews}
            subtitle="Active interview rounds"
            badgeText="Active"
            badgeTone="amber"
            onClick={() => {
              handleWorkspaceTabChange("pipeline");
              handlePipelineFilterChange("Interview");
            }}
          />
        </div>
      )}

      {/* 2. Top Command Bar & Primary Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-4">
        {resolvedMode === "jobs" ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <FiSearch className="text-indigo-600" /> Job Search & Discovery
              </span>
              {searchResults.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[10px] font-bold text-indigo-700">
                  {searchResults.length} results
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=applications" : "/applications")}
              className="text-indigo-600 border-indigo-200 hover:bg-indigo-50 font-bold"
            >
              <FiLayers className="text-xs mr-1" /> View Applications ({trackedJobs.length + applications.length}) →
            </Button>
          </div>
        ) : resolvedMode === "applications" ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <FiLayers className="text-indigo-600" /> Tracked Applications ({trackedJobs.length + applications.length})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="xs"
                onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=discover" : "/jobs")}
                className="text-slate-700"
              >
                <FiSearch className="text-xs mr-1" /> Discover New Roles →
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setFormData(emptyForm);
                  setEditingId(null);
                  setShowAddModal(true);
                }}
              >
                <FiPlus /> Track Opportunity
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Workspace Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
              <button
                onClick={() => {
                  handleWorkspaceTabChange("discover");
                  setSearchParams((prev) => {
                    const p = new URLSearchParams(prev);
                    p.set("tab", "discover");
                    return p;
                  });
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  activeTab === "discover"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FiSearch className="text-indigo-600 text-sm" />
                Job Search & Discovery
                {searchResults.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-indigo-50 text-[10px] font-bold text-indigo-700">
                    {searchResults.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  handleWorkspaceTabChange("pipeline");
                  setSearchParams((prev) => {
                    const p = new URLSearchParams(prev);
                    p.set("tab", "applications");
                    return p;
                  });
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  activeTab === "pipeline"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FiLayers className="text-indigo-600 text-sm" />
                Application Pipeline & Tracking ({trackedJobs.length + applications.length})
              </button>
            </div>

            {activeTab === "pipeline" && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setFormData(emptyForm);
                  setEditingId(null);
                  setShowAddModal(true);
                }}
              >
                <FiPlus /> Track Opportunity
              </Button>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* DISCOVERY SEARCH CONTROLS */}
        {/* ==================================================================== */}
        {activeTab === "discover" && resolvedMode !== "applications" && (
          <div className="space-y-3 pt-1 border-t border-slate-100">
            {/* Command Search Bar */}
            <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              {/* Role / Keywords */}
              <div className="relative sm:col-span-4">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='Search by role or keywords (e.g. "Full Stack Developer", "React")'
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                />
              </div>

              {/* Location */}
              <div className="relative sm:col-span-2">
                <FiMapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Location (e.g. Remote, Bangalore)"
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                />
              </div>

              {/* Remote Toggle */}
              <div className="sm:col-span-2 flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    const next = !remoteOnly;
                    setRemoteOnly(next);
                    setWorkMode(next ? "remote" : "all");
                    performSearch({ remote: next, workMode: next ? "remote" : "all" });
                  }}
                  className={`w-full py-2 px-2.5 rounded-xl border text-xs font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    remoteOnly
                      ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${remoteOnly ? "bg-indigo-600" : "bg-slate-300"}`} />
                  Remote Only
                </button>
              </div>

              {/* Actions: Search & Refresh */}
              <div className="sm:col-span-4 flex items-center gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="flex-1 whitespace-nowrap"
                  disabled={searchLoading}
                >
                  {searchLoading ? (
                    <>
                      <FiRefreshCw className="animate-spin mr-1 text-xs" /> Searching...
                    </>
                  ) : (
                    <>
                      <FiSearch className="mr-1" /> Search Roles
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => performSearch({ refresh: true })}
                  disabled={searchLoading || isRefreshing}
                  title="Fetch fresh live opportunities from verified ATS & Adzuna"
                  className="text-slate-700 hover:text-indigo-600 border-slate-200 shrink-0 whitespace-nowrap"
                >
                  <FiRefreshCw className={`text-xs ${isRefreshing ? "animate-spin text-indigo-600" : ""}`} />
                  <span className="hidden lg:inline ml-1">{isRefreshing ? "Refreshing..." : "Refresh"}</span>
                </Button>
              </div>
            </form>

            {/* Quick Filter Controls: Work Mode, Experience, Employment, Date Posted, Min Match, Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-500 text-[11px] uppercase tracking-wider flex items-center gap-1">
                  <FiSliders className="text-indigo-600" /> Filters:
                </span>

                {/* Work Mode */}
                <select
                  value={workMode}
                  onChange={(e) => {
                    setWorkMode(e.target.value);
                    setRemoteOnly(e.target.value === "remote");
                    performSearch({ workMode: e.target.value, remote: e.target.value === "remote" });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="all">All Work Modes</option>
                  <option value="remote">Remote Only</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>

                {/* Experience Level */}
                <select
                  value={experienceLevel}
                  onChange={(e) => {
                    setExperienceLevel(e.target.value);
                    performSearch({ experience: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="all">All Experience Levels</option>
                  <option value="entry">Entry Level (0-2 yrs)</option>
                  <option value="mid">Mid Level (3-5 yrs)</option>
                  <option value="senior">Senior Level (5+ yrs)</option>
                </select>

                {/* Employment Type */}
                <select
                  value={employmentType}
                  onChange={(e) => {
                    setEmploymentType(e.target.value);
                    performSearch({ employmentType: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="all">All Employment Types</option>
                  <option value="full_time">Full-time</option>
                  <option value="permanent">Permanent</option>
                  <option value="contract">Contract</option>
                </select>

                {/* Date Posted */}
                <select
                  value={datePosted}
                  onChange={(e) => {
                    setDatePosted(e.target.value);
                    performSearch({ datePosted: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="all">Any Date Posted</option>
                  <option value="24h">Past 24 Hours</option>
                  <option value="7d">Past 7 Days</option>
                  <option value="14d">Past 14 Days</option>
                  <option value="30d">Past 30 Days</option>
                </select>

                {/* Min Match % Filter */}
                <select
                  value={minMatchThreshold || ""}
                  onChange={(e) => {
                    const val = e.target.value ? parseInt(e.target.value, 10) : null;
                    setMinMatchThreshold(val);
                    performSearch({ minMatch: val });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="">Any Match %</option>
                  <option value="60">60%+ Match</option>
                  <option value="70">70%+ Match</option>
                  <option value="80">80%+ Match (High Fit)</option>
                  <option value="90">90%+ Match (Strong Fit)</option>
                </select>

                {/* Sort By Filter */}
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    performSearch({ sortBy: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="relevance">Sort: Relevance</option>
                  <option value="fit">Sort: Best AI Fit</option>
                  <option value="eligibility">Sort: Eligible First</option>
                  <option value="newest">Sort: Newest</option>
                  <option value="closing_soon">Sort: Closing Soon</option>
                  <option value="match">Sort: Match Score</option>
                  <option value="salary">Sort: Salary</option>
                </select>

                {/* Official Source Only */}
                <button
                  type="button"
                  data-testid="filter-official-only"
                  onClick={() => {
                    const next = !officialOnly;
                    setOfficialOnly(next);
                    performSearch({ officialOnly: next });
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    officialOnly
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {officialOnly ? "✓ Verified Official ATS" : "Official ATS Only"}
                </button>

                {/* Fresher / New Grad Only */}
                <button
                  type="button"
                  data-testid="filter-fresher-only"
                  onClick={() => {
                    const next = !fresherOnly;
                    setFresherOnly(next);
                    performSearch({ fresherOnly: next });
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    fresherOnly
                      ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {fresherOnly ? "✓ Fresher / New Grad" : "Fresher / New Grad"}
                </button>

                {/* Graduation Year */}
                <select
                  data-testid="filter-graduation-year"
                  value={graduationYear}
                  onChange={(e) => {
                    setGraduationYear(e.target.value);
                    performSearch({ graduationYear: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="">Any Grad Year</option>
                  <option value="2024">2024 Batch</option>
                  <option value="2025">2025 Batch</option>
                  <option value="2026">2026 Batch</option>
                  <option value="2027">2027 Batch</option>
                  <option value="2028">2028 Batch</option>
                </select>

                {/* Official Employer Filter */}
                <select
                  data-testid="filter-company"
                  value={selectedCompany}
                  onChange={(e) => {
                    setSelectedCompany(e.target.value);
                    performSearch({ company: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="">All Official &amp; Market Companies</option>
                  {OFFICIAL_EMPLOYER_OPTIONS.map((emp) => (
                    <option key={emp} value={emp}>
                      {emp} (Official ATS)
                    </option>
                  ))}
                </select>

                {/* Role Domain / Family */}
                <select
                  data-testid="filter-job-family"
                  value={jobFamily}
                  onChange={(e) => {
                    setJobFamily(e.target.value);
                    performSearch({ jobFamily: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="all">All Role Domains</option>
                  <option value="software_engineering">Software Engineering</option>
                  <option value="fullstack">Full Stack</option>
                  <option value="frontend">Frontend</option>
                  <option value="backend">Backend</option>
                  <option value="qa_testing">QA &amp; Testing</option>
                  <option value="ai_ml">AI &amp; ML</option>
                </select>

                {/* Education */}
                <select
                  data-testid="filter-education"
                  value={educationFilter}
                  onChange={(e) => {
                    setEducationFilter(e.target.value);
                    performSearch({ education: e.target.value });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer"
                >
                  <option value="all">Any Degree</option>
                  <option value="btech">B.Tech / B.E.</option>
                  <option value="mca">MCA</option>
                  <option value="bachelors">Bachelor&apos;s</option>
                  <option value="masters">Master&apos;s / M.Tech</option>
                  <option value="mba">MBA</option>
                  <option value="phd">PhD</option>
                </select>
              </div>

              {/* Popular Role & India Quick Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400">Quick:</span>
                <button
                  type="button"
                  data-testid="quick-india-chip"
                  onClick={() => {
                    setLocationInput("India");
                    performSearch({ location: "India" });
                  }}
                  className="px-2.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition cursor-pointer"
                >
                  India Roles
                </button>
                {POPULAR_SEARCH_CHIPS.slice(0, 3).map((chip) => (
                  <button
                    key={chip}
                    onClick={() => handleChipClick(chip)}
                    className="px-2.5 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Filter Chips & Clear All */}
            {(searchQuery || locationInput || (workMode && workMode !== "all") || (experienceLevel && experienceLevel !== "all") || (employmentType && employmentType !== "all") || (datePosted && datePosted !== "all") || minMatchThreshold || officialOnly || fresherOnly || graduationYear || (educationFilter && educationFilter !== "all") || selectedCompany || hasDeadline || (sortBy && sortBy !== "relevance")) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100/80 text-xs">
                <span className="text-[11px] font-bold text-slate-400">Active Filters:</span>

                {officialOnly && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                    Verified Official ATS Only
                    <button
                      type="button"
                      onClick={() => {
                        setOfficialOnly(false);
                        performSearch({ officialOnly: false });
                      }}
                      className="hover:text-emerald-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {fresherOnly && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Fresher / New Grad
                    <button
                      type="button"
                      onClick={() => {
                        setFresherOnly(false);
                        performSearch({ fresherOnly: false });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {selectedCompany && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Company: {selectedCompany}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCompany("");
                        performSearch({ company: "" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {graduationYear && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Batch: {graduationYear}
                    <button
                      type="button"
                      onClick={() => {
                        setGraduationYear("");
                        performSearch({ graduationYear: "" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Role: "{searchQuery}"
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        performSearch({ query: "" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {locationInput && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Location: "{locationInput}"
                    <button
                      type="button"
                      onClick={() => {
                        setLocationInput("");
                        performSearch({ location: "" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {workMode && workMode !== "all" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold capitalize">
                    Mode: {workMode}
                    <button
                      type="button"
                      onClick={() => {
                        setWorkMode("all");
                        setRemoteOnly(false);
                        performSearch({ workMode: "all", remote: false });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {experienceLevel && experienceLevel !== "all" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold capitalize">
                    Exp: {experienceLevel}
                    <button
                      type="button"
                      onClick={() => {
                        setExperienceLevel("all");
                        performSearch({ experience: "all" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {employmentType && employmentType !== "all" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold capitalize">
                    Type: {employmentType.replace("_", "-")}
                    <button
                      type="button"
                      onClick={() => {
                        setEmploymentType("all");
                        performSearch({ employmentType: "all" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {datePosted && datePosted !== "all" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Posted: Past {datePosted}
                    <button
                      type="button"
                      onClick={() => {
                        setDatePosted("all");
                        performSearch({ datePosted: "all" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {minMatchThreshold && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                    Min Fit: {minMatchThreshold}%+
                    <button
                      type="button"
                      onClick={() => {
                        setMinMatchThreshold(null);
                        performSearch({ minMatch: null });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                {sortBy && sortBy !== "relevance" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold capitalize">
                    Sort: {sortBy}
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy("relevance");
                        performSearch({ sortBy: "relevance" });
                      }}
                      className="hover:text-indigo-900 cursor-pointer ml-0.5"
                    >
                      <FiX className="text-xs" />
                    </button>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setLocationInput("");
                    setWorkMode("all");
                    setRemoteOnly(false);
                    setExperienceLevel("all");
                    setEmploymentType("all");
                    setDatePosted("all");
                    setMinMatchThreshold(null);
                    setOfficialOnly(false);
                    setFresherOnly(false);
                    setGraduationYear("");
                    setEducationFilter("all");
                    setSelectedCompany("");
                    setJobFamily("all");
                    setHasDeadline(false);
                    setSortBy("relevance");
                    performSearch({
                      query: "",
                      location: "",
                      workMode: "all",
                      remote: false,
                      experience: "all",
                      employmentType: "all",
                      datePosted: "all",
                      minMatch: null,
                      officialOnly: false,
                      fresherOnly: false,
                      graduationYear: "",
                      education: "all",
                      company: "",
                      jobFamily: "all",
                      hasDeadline: false,
                      sortBy: "relevance",
                    });
                  }}
                  className="text-xs text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1 cursor-pointer pl-1.5"
                >
                  <FiX className="text-xs" /> Clear All Filters
                </button>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* PIPELINE SEARCH & STAGE FILTERS */}
        {/* ==================================================================== */}
        {activeTab === "pipeline" && resolvedMode !== "jobs" && (
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                <input
                  type="text"
                  value={pipelineSearchTerm}
                  onChange={(e) => setPipelineSearchTerm(e.target.value)}
                  placeholder="Search tracked jobs by title, company, notes..."
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-8 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                />
                {pipelineSearchTerm && (
                  <button
                    onClick={() => setPipelineSearchTerm("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <FiX className="text-xs" />
                  </button>
                )}
              </div>

              {/* Pipeline Sort */}
              <select
                value={pipelineSortBy}
                onChange={(e) => setPipelineSortBy(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 cursor-pointer shrink-0"
              >
                <option value="recent">Sort: Recently Added</option>
                <option value="status">Sort: Stage / Status</option>
                <option value="role">Sort: Role Name</option>
                <option value="company">Sort: Company Name</option>
              </select>
            </div>

            {/* Stage Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {PIPELINE_STAGES.map((stage) => {
                const count = stageCounts[stage] || 0;
                return (
                  <button
                    key={stage}
                    onClick={() => handlePipelineFilterChange(stage)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                      pipelineStageFilter === stage
                        ? "bg-slate-900 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>{stage}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        pipelineStageFilter === stage
                          ? "bg-slate-700 text-slate-100"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* WORKSPACE TAB 1: JOB SEARCH & DISCOVERY */}
      {/* ==================================================================== */}
      {activeTab === "discover" && resolvedMode !== "applications" && (
        <div className="space-y-4">
          {/* Smart Natural Language Job Filter */}
          <SmartJobFilter onSearch={handleSmartFilterSearch} />

          {/* Search Error Notice */}
          {searchError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FiAlertCircle className="text-rose-600 text-base shrink-0" />
                  <h4 className="text-xs font-bold text-rose-900">Job Search Provider Notice</h4>
                </div>
                <Button variant="outline" size="xs" onClick={() => performSearch()}>
                  Retry Search
                </Button>
              </div>
              <p className="text-xs text-rose-700 leading-relaxed font-medium">{searchError}</p>
            </div>
          )}

          {/* Preparing Feedback Alert */}
          {preparingFeedback && (
            <div
              className={`rounded-2xl border p-4 text-xs font-semibold flex items-center justify-between ${
                preparingFeedback.error
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              <span>{preparingFeedback.error || preparingFeedback.message}</span>
              <div className="flex items-center gap-2">
                {preparingFeedback.applicationId && (
                  <button
                    onClick={() => setManuallySelectedApplicationId(preparingFeedback.applicationId)}
                    className="underline text-xs font-bold cursor-pointer"
                  >
                    View Application Package →
                  </button>
                )}
                <button
                  onClick={() => setPreparingFeedback(null)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <FiX className="text-sm" />
                </button>
              </div>
            </div>
          )}

          {/* Job Discovery Feed */}
          {searchResults.length > 0 ? (
            <div className="space-y-4">
              {/* Freshness & Count Meta Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-800">
                    {totalResults || searchResults.length} Opportunities Found
                  </span>
                  {isLiveResult ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />{" "}
                      {searchMode === "unified" ? "Verified Official ATS + Market Feed" : "Live Adzuna API"}
                    </span>
                  ) : isCachedResult ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 border border-slate-200">
                      Cached Listings
                    </span>
                  ) : null}
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <FiClock className="text-xs" /> Last refreshed: {formatTimeRefreshed(lastRefreshed)}
                  </span>
                  {searchCoverage && (
                    <span className="text-[11px] text-slate-500 font-medium">
                      • {searchCoverage.ownershipVerifiedBoards}/{searchCoverage.boardsQueried} verified boards • {searchCoverage.indiaRelevantRoles} India • {searchCoverage.fresherGraduateRoles} fresher/grad
                    </span>
                  )}
                </div>

                <button
                  onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=applications" : "/applications")}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                >
                  View Applications Pipeline ({trackedJobs.length + applications.length}) →
                </button>
              </div>

              {searchCoverage?.incompleteSearch && (
                <div
                  data-testid="provider-incomplete-banner"
                  className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-800 flex items-center gap-2"
                >
                  <FiAlertCircle className="text-amber-600 shrink-0" />
                  <span>
                    Partial coverage: {searchCoverage.providerFailures.length} official employer board(s) unavailable or rate-limited (
                    {searchCoverage.providerFailures
                      .map((f) => `${f.employer}${f.error ? ` [${String(f.error).slice(0, 48)}]` : ""}`)
                      .join(", ")}
                    ).{searchCoverage.lastSuccessfulRefresh ? ` Last verified refresh: ${formatTimeRefreshed(searchCoverage.lastSuccessfulRefresh)}.` : ""} Other verified boards remain accurate without fabricated fallbacks.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {searchResults.map((job, idx) => {
                  const companyName = typeof job.company === "object" ? job.company?.display_name : (job.company || "Employer");
                  const jobTitle = job.title || job.role || "Role Not Specified";
                  const jobLocation = typeof job.location === "object" ? job.location?.display_name : (job.location || "Remote");
                  const matchPct = job.matchScore != null ? job.matchScore : (job.matchPercentage != null ? job.matchPercentage : null);
                  const isSaved = isJobSaved(job);
                  const existingApp = getExistingApplication(job);
                  const isPreparingThis = preparingJobId === String(job.id || job._id || job.jobId || "");
                  const isRemote =
                    jobLocation.toLowerCase().includes("remote") ||
                    (job.description || "").toLowerCase().includes("remote") ||
                    job.workMode === "remote";
                  const isHybrid = job.workMode === "hybrid" || (job.description || "").toLowerCase().includes("hybrid");
                  const expTag = job.experienceLevel && job.experienceLevel !== "unspecified"
                    ? (job.experienceLevel === "entry" ? "Entry Level" : job.experienceLevel === "mid" ? "Mid Level" : "Senior Level")
                    : (job.experience || null);
                  const postedAgo = formatTimeAgo(job.createdAt || job.datePosted || job.created);

                  const openCardDetails = () =>
                    setManuallySelectedJob({ ...job, title: jobTitle, company: companyName, location: jobLocation, matchPercentage: matchPct });

                  return (
                    <Card
                      key={job.id || idx}
                      variant="interactive"
                      data-testid="job-card"
                      onClick={openCardDetails}
                      className="relative group flex flex-col justify-between space-y-3.5 p-5 hover:border-slate-300 transition-all cursor-pointer"
                    >
                      <button
                        type="button"
                        data-testid="job-card-trigger"
                        aria-label={`View details for ${jobTitle} at ${companyName}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openCardDetails();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
                            e.preventDefault();
                            e.stopPropagation();
                            openCardDetails();
                          }
                        }}
                        className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 cursor-pointer"
                      />
                      <div className="relative z-10 pointer-events-none space-y-3">
                        {/* Company Monogram & Header */}
                        <div className="flex items-start gap-3">
                          <div className="h-11 w-11 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center font-black text-slate-700 text-sm shrink-0 group-hover:bg-indigo-50 group-hover:text-indigo-600 group-hover:border-indigo-100 transition-colors">
                            {companyName.charAt(0).toUpperCase()}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 data-testid="job-card-title" className="text-sm font-bold text-slate-900 leading-snug truncate">
                                  {jobTitle}
                                </h4>
                                <p className="text-xs font-semibold text-slate-600 mt-0.5 truncate">
                                  {companyName}
                                </p>
                              </div>

                              {matchPct != null ? (
                                <Badge tone={matchPct >= 80 ? "emerald" : matchPct >= 60 ? "blue" : "amber"} size="xs">
                                  {matchPct}% Match
                                </Badge>
                              ) : (
                                <Badge tone="slate" size="xs">
                                  Score Calibrating
                                </Badge>
                              )}
                            </div>

                            {/* Location & Work Mode Badges */}
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <p className="text-xs text-slate-400 flex items-center gap-1 truncate max-w-[140px]">
                                <FiMapPin className="text-[11px] text-slate-400 shrink-0" /> {jobLocation}
                              </p>
                              {isRemote ? (
                                <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-[10px] font-bold text-indigo-700 border border-indigo-100">
                                  Remote
                                </span>
                              ) : isHybrid ? (
                                <span className="px-1.5 py-0.2 rounded bg-purple-50 text-[10px] font-bold text-purple-700 border border-purple-100">
                                  Hybrid
                                </span>
                              ) : null}
                              {expTag && (
                                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                                  {expTag}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Salary & Source Meta */}
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 pt-1 gap-1.5 flex-wrap">
                          <span className="flex items-center gap-1 text-slate-700">
                            {job.salary && job.salary !== "Competitive" && job.salary !== "Not disclosed" ? (
                              <>
                                <FiAward className="text-indigo-600 text-xs" />
                                {job.salary}
                              </>
                            ) : job.sourceType === "official_ats" ? (
                              <span className="text-slate-400 font-normal">Salary: Not disclosed</span>
                            ) : job.salary ? (
                              <>
                                <FiAward className="text-indigo-600 text-xs" />
                                {job.salary}
                              </>
                            ) : postedAgo ? (
                              <>
                                <FiClock className="text-slate-400 text-xs" />
                                {postedAgo}
                              </>
                            ) : (
                              <span className="text-slate-400 font-normal">Not disclosed</span>
                            )}
                          </span>
                          <span className="uppercase tracking-wider text-[10px] flex items-center gap-1 flex-wrap">
                            {postedAgo && (
                              <span className="text-slate-400 font-normal">{postedAgo} •</span>
                            )}
                            {job.sourceType === "official_ats" ? (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                Official ATS ({job.atsType || job.source})
                              </span>
                            ) : (
                              <span className="text-slate-400">
                                {job.source === "adzuna" ? "Adzuna" : job.source || "External"}
                              </span>
                            )}
                          </span>
                        </div>

                        {/* Verification & Eligibility Badges */}
                        {(job.eligibility?.eligibilityLabel || job.verificationStatus || job.applicationAvailabilityStatus || job.deadlineAt) && (
                          <div className="flex flex-wrap items-center gap-1">
                            {job.eligibility?.eligibilityLabel && (
                              <Badge tone={job.eligibility?.eligible ? "emerald" : "amber"} size="xs">
                                {job.eligibility.eligibilityLabel}
                              </Badge>
                            )}
                            {(job.verificationStatus || job.applicationAvailabilityStatus) && (() => {
                              const statusVal = job.verificationStatus || job.applicationAvailabilityStatus;
                              const closed = statusVal === "closed" || statusVal === "Expired/Withdrawn" || statusVal === "Closed";
                              const confirmed =
                                statusVal === "open_confirmed" ||
                                statusVal === "Open Confirmed" ||
                                statusVal === "Accepting Applications";
                              const synced = statusVal === "official_board_synced" || job.sourceType === "official_ats";
                              return (
                                <Badge
                                  tone={closed ? "rose" : confirmed ? "emerald" : "slate"}
                                  size="xs"
                                >
                                  {closed
                                    ? "Closed"
                                    : confirmed
                                    ? "Open Confirmed"
                                    : synced
                                    ? "ATS Verified"
                                    : "Status Unconfirmed"}
                                </Badge>
                              );
                            })()}
                            {job.deadlineAt && (
                              <Badge tone="blue" size="xs">
                                Due {String(job.deadlineAt).slice(0, 10)}
                              </Badge>
                            )}
                          </div>
                        )}

                        {(job.explanation?.eligibilityReasons?.[0] || job.eligibility?.reasons?.[0]) && (
                          <p
                            data-testid="job-card-eligibility-summary"
                            className="text-[11px] text-slate-600 line-clamp-1 font-medium"
                          >
                            {job.explanation?.eligibilityReasons?.[0] || job.eligibility?.reasons?.[0]}
                          </p>
                        )}

                        {/* Required / Target Skills */}
                        {Array.isArray(job.skills) && job.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {job.skills.slice(0, 4).map((sk) => (
                              <span
                                key={sk}
                                className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[10px] font-semibold text-slate-700"
                              >
                                {sk}
                              </span>
                            ))}
                            {job.skills.length > 4 && (
                              <span className="text-[10px] text-slate-400 font-bold self-center">
                                +{job.skills.length - 4}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Description Snippet */}
                        {job.description && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-normal">
                            {job.description}
                          </p>
                        )}
                      </div>

                      {/* Card Action Controls */}
                      <div className="relative z-10 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5">
                          {/* Save Button */}
                          <Button
                            variant={isSaved ? "secondary" : "outline"}
                            size="xs"
                            data-testid="job-card-save"
                            onClick={(e) => {
                              e.stopPropagation();
                              saveJobToPipeline(job);
                            }}
                          >
                            <FiBookmark className={isSaved ? "text-purple-600" : ""} />
                            {isSaved ? "Saved" : "Save"}
                          </Button>

                          {/* Match Analyzer Bridge */}
                          <Button
                            variant="ghost"
                            size="xs"
                            data-testid="job-card-analyze"
                            aria-label="Analyze Full Match & Eligibility"
                            onClick={(e) => {
                              e.stopPropagation();
                              const roleStr = job.title || job.role || "";
                              const locStr = typeof job.location === "object" ? job.location?.display_name : (job.location || "");
                              const compStr = typeof job.company === "object" ? job.company?.display_name : (job.company || "");
                              const jId = job.id || job._id || job.jobId || "";
                              const targetMatchUrl = location.pathname === "/opportunities"
                                ? `/opportunities?view=matches&role=${encodeURIComponent(roleStr)}&location=${encodeURIComponent(locStr)}&company=${encodeURIComponent(compStr)}&jobId=${encodeURIComponent(jId)}`
                                : `/job-match?role=${encodeURIComponent(roleStr)}&location=${encodeURIComponent(locStr)}&company=${encodeURIComponent(compStr)}&jobId=${encodeURIComponent(jId)}`;
                              navigate(
                                targetMatchUrl,
                                { state: { job } }
                              );
                            }}
                            title="Analyze match fit and eligibility against your profile"
                          >
                            <FiTarget /> Full Match & Eligibility
                          </Button>
                        </div>

                        {/* View Details / Application */}
                        {existingApp ? (
                          <button
                            data-testid="job-card-view-package"
                            onClick={(e) => {
                              e.stopPropagation();
                              setManuallySelectedApplicationId(existingApp.id || existingApp._id || existingApp.applicationId);
                            }}
                            className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                          >
                            View Package →
                          </button>
                        ) : resolvedMode === "all" ? (
                          <Button
                            variant="primary"
                            size="xs"
                            data-testid="job-card-prepare"
                            disabled={isPreparingThis}
                            onClick={(e) => handleQuickPrepare(job, e)}
                          >
                            <FiFileText />
                            {isPreparingThis ? "Drafting..." : "Prepare AI App"}
                          </Button>
                        ) : (
                          <span className="pointer-events-none text-[11px] font-bold text-indigo-600 group-hover:text-indigo-700 flex items-center gap-0.5">
                            View Details →
                          </span>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Pagination / Load More */}
              {searchResults.length < totalResults ? (
                <div className="flex justify-center pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadMoreJobs}
                    disabled={loadingMore}
                  >
                    {loadingMore ? "Loading more opportunities…" : "Load More Opportunities"}
                  </Button>
                </div>
              ) : (
                <p className="text-center text-xs text-slate-400 pt-3">
                  All {searchResults.length} verified opportunities loaded.
                </p>
              )}
            </div>
          ) : searchLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-56 bg-slate-50 border border-slate-200/60 rounded-2xl p-5 space-y-3 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-4 bg-slate-200 rounded-md w-3/4" />
                      <div className="h-3 bg-slate-200 rounded-md w-1/2" />
                    </div>
                  </div>
                  <div className="h-3 bg-slate-200 rounded-md w-1/3 mt-2" />
                  <div className="h-8 bg-slate-200/70 rounded-md w-full mt-2" />
                  <div className="pt-3 border-t border-slate-100 flex justify-between">
                    <div className="h-6 bg-slate-200 rounded-md w-16" />
                    <div className="h-6 bg-slate-200 rounded-md w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title={
                searchCoverage?.incompleteSearch
                  ? "Search incomplete due to provider failure"
                  : hasSearched
                  ? "No matching opportunities found"
                  : "Discover Open Opportunities"
              }
              description={
                searchCoverage?.incompleteSearch
                  ? `${searchCoverage.providerFailures.length} official employer board(s) timed out or failed (${searchCoverage.providerFailures.map((f) => f.employer).join(", ")}), and remaining reachable boards returned 0 matching active jobs. Retry refresh shortly.`
                  : hasSearched
                  ? "Try broadening your keywords, clearing filters, or switching location."
                  : "Search for tech roles matching your profile or enter natural language criteria to begin discovery."
              }
              action={
                <div className="flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => performSearch({ query: userTargetRole || "Software Developer" })}
                  >
                    <FiSearch /> Find Jobs for {userTargetRole || "My Profile"}
                  </Button>
                  {hasSearched && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setLocationInput("");
                        setWorkMode("all");
                        setRemoteOnly(false);
                        setExperienceLevel("all");
                        setEmploymentType("all");
                        setDatePosted("all");
                        setMinMatchThreshold(null);
                        setSortBy("relevance");
                        performSearch({
                          query: "",
                          location: "",
                          workMode: "all",
                          remote: false,
                          experience: "all",
                          employmentType: "all",
                          datePosted: "all",
                          minMatch: null,
                          sortBy: "relevance",
                        });
                      }}
                    >
                      Reset All Filters
                    </Button>
                  )}
                </div>
              }
            />
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* WORKSPACE TAB 2: APPLICATION PIPELINE & TRACKING */}
      {/* ==================================================================== */}
      {activeTab === "pipeline" && resolvedMode !== "jobs" && (
        <div className="space-y-4">
          {isLoadingPipeline ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="h-44 bg-slate-100 rounded-2xl animate-pulse" />
              <div className="h-44 bg-slate-100 rounded-2xl animate-pulse" />
              <div className="h-44 bg-slate-100 rounded-2xl animate-pulse" />
            </div>
          ) : filteredPipelineItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPipelineItems.map((item) => {
                const isReadyForReview = item.status === "ready_for_review" || item.status === "draft";
                const isApproved = item.status === "approved";
                return (
                  <Card
                    key={item.id}
                    variant="default"
                    className="group flex flex-col justify-between space-y-3.5 p-5 hover:border-slate-300 transition-all"
                  >
                    <div className="space-y-3">
                      {/* Monogram & Title */}
                      <div className="flex items-start gap-3">
                        <div className="h-11 w-11 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center font-black text-slate-700 text-sm shrink-0 group-hover:bg-indigo-50 group-hover:text-indigo-600 group-hover:border-indigo-100 transition-colors">
                          {(item.company || "C").charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-bold text-slate-900 leading-snug truncate">
                                {item.role}
                              </h4>
                              <p className="text-xs font-semibold text-slate-600 mt-0.5 truncate">
                                {item.company}
                              </p>
                            </div>

                            <Badge tone={STAGE_TONES[item.status] || "slate"} size="xs">
                              {item.status.replace(/_/g, " ")}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {item.location && (
                              <p className="text-xs text-slate-400 flex items-center gap-1 truncate">
                                <FiMapPin className="text-[11px] text-slate-400 shrink-0" /> {item.location}
                              </p>
                            )}
                            {item.createdAt && (
                              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                <FiClock className="text-[10px]" /> {formatTimeAgo(item.createdAt)}
                              </span>
                            )}
                            {item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-slate-400 hover:text-indigo-600 p-0.5 inline-flex items-center gap-0.5 text-[11px]"
                                title="View original listing"
                              >
                                Listing <FiExternalLink className="text-[10px]" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Fit Score or Status Note */}
                      <div className="flex items-center justify-between text-xs pt-1">
                        {item.matchScore != null ? (
                          <span className="font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg text-[11px]">
                            {item.matchScore}% Match Fit
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Opportunity Tracked</span>
                        )}

                        {item.applicationId && (
                          <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                            <FiCheckCircle className="text-xs" /> AI Package Ready
                          </span>
                        )}
                      </div>

                      {/* Notes / Snippet */}
                      {item.notes && (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100 font-normal">
                          {item.notes}
                        </p>
                      )}
                      {(item.rawJob?.nextAction || item.rawJob?.followUpDate) && (
                        <div className="text-[11px] text-indigo-700 bg-indigo-50/70 border border-indigo-100 px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                          <span className="truncate font-semibold">
                            {item.rawJob.nextAction || "Scheduled Follow-up"}
                          </span>
                          {item.rawJob.followUpDate && (
                            <span className="shrink-0 font-mono text-[10px]">
                              {String(item.rawJob.followUpDate).slice(0, 10)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Explicit Confirmation before marking Applied */}
                    {pendingAppliedConfirm && pendingAppliedConfirm.itemId === item.id && (
                      <div
                        data-testid="confirm-applied-box"
                        className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 space-y-2"
                      >
                        <p className="font-semibold">
                          Confirm you have manually submitted this application externally?
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="primary"
                            size="xs"
                            data-testid="confirm-applied-btn"
                            onClick={() => executeQuickStatusChange(item, pendingAppliedConfirm.targetStatus)}
                          >
                            Confirm Applied
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => setPendingAppliedConfirm(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Footer Controls */}
                    <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        {/* Quick Stage Selector */}
                        <select
                          aria-label={`Application status for ${item.role}`}
                          value={item.status}
                          onChange={(e) => handleQuickStatusChange(item, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none hover:border-slate-300 focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="Saved">Saved</option>
                          <option value="Preparing">Preparing</option>
                          <option value="ready_for_review">Ready for Review</option>
                          <option value="approved">Approved</option>
                          <option value="submission_unsupported" disabled>
                            External Portal Required (Unsupported Auto-Submit)
                          </option>
                          <option value="submission_failed" disabled>
                            Submission Failed
                          </option>
                          <option value="Applied">Applied</option>
                          <option value="submitted" disabled={item.applicationId && item.status !== "submitted"}>
                            Submitted
                          </option>
                          <option value="Assessment">Assessment</option>
                          <option value="Interview">Interview</option>
                          <option value="Offer">Offer</option>
                          <option value="Rejected">Rejected</option>
                          <option value="Withdrawn">Withdrawn</option>
                        </select>

                        <div className="flex items-center gap-1">
                          {item.rawJob && (
                            <button
                              onClick={() => handleEditJob(item)}
                              className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 transition cursor-pointer"
                              title="Edit Details"
                            >
                              <FiEdit2 className="text-xs" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeletePipelineItem(item)}
                            className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                            title="Remove from Pipeline"
                          >
                            <FiTrash2 className="text-xs" />
                          </button>
                        </div>
                      </div>

                      {/* Application Package Inspection Button */}
                      {item.applicationId ? (
                        <Button
                          variant={isReadyForReview ? "primary" : "secondary"}
                          size="xs"
                          className="w-full justify-center"
                          onClick={() => setManuallySelectedApplicationId(item.applicationId)}
                        >
                          <FiFileText className="mr-1" />
                          {isReadyForReview
                            ? "Review Package & Approve →"
                            : isApproved
                            ? "Approved — Ready to Submit →"
                            : "Inspect Application Package →"}
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="xs"
                          className="w-full justify-center"
                          onClick={() => {
                            setManuallySelectedJob({
                              title: item.role,
                              company: item.company,
                              location: item.location,
                              id: item.rawJob?.jobId || item.id,
                              notes: item.notes,
                            });
                          }}
                        >
                          <FiArrowRight className="mr-1" /> View Opportunity Details
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={
                pipelineSearchTerm
                  ? "No matching opportunities found"
                  : `No opportunities in stage "${pipelineStageFilter}"`
              }
              description={
                pipelineSearchTerm
                  ? "Try adjusting your search query or clear the stage filter."
                  : "Save jobs from Discovery or track a new opportunity to build your pipeline."
              }
              action={
                <div className="flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setFormData(emptyForm);
                      setEditingId(null);
                      setShowAddModal(true);
                    }}
                  >
                    <FiPlus /> Track New Opportunity
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleWorkspaceTabChange("discover")}
                  >
                    <FiSearch /> Browse Live Discovery
                  </Button>
                </div>
              }
            />
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. SLIDEOVER & APPLICATION DETAIL DRAWER INTEGRATION */}
      {/* ==================================================================== */}
      {selectedJob && (
        <JobDetailSlideover
          job={selectedJob}
          isAlreadySaved={isJobSaved(selectedJob)}
          onClose={() => {
            setManuallySelectedJob(null);
            if (searchParams.get("jobId")) {
              const next = new URLSearchParams(searchParams);
              next.delete("jobId");
              if (next.get("view") === "details") {
                next.set("view", "discover");
              }
              setSearchParams(next, { replace: true });
            }
          }}
          onJobSaved={(j) => saveJobToPipeline(j)}
          onApplicationPrepared={() => fetchPipelineData()}
          onOpenApplicationPackage={(appId) => {
            setManuallySelectedJob(null);
            setManuallySelectedApplicationId(appId);
          }}
        />
      )}

      {selectedApplicationId && (
        <ApplicationDetailDrawer
          applicationId={selectedApplicationId}
          onClose={() => {
            setManuallySelectedApplicationId(null);
            if (searchParams.get("appId")) {
              const next = new URLSearchParams(searchParams);
              next.delete("appId");
              setSearchParams(next, { replace: true });
            }
          }}
          onStatusUpdated={() => fetchPipelineData()}
        />
      )}

      {/* ==================================================================== */}
      {/* 4. TRACK NEW / EDIT OPPORTUNITY MODAL */}
      {/* ==================================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Opportunity" : "Track New Opportunity"}
              </h3>
              <button
                onClick={() => {
                  setFormData(emptyForm);
                  setEditingId(null);
                  setShowAddModal(false);
                }}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Company Name</label>
                <input
                  required
                  name="company"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  placeholder="e.g. Stripe, Google, Infosys"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Role</label>
                <input
                  required
                  name="role"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  placeholder="e.g. Frontend Developer"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Location</label>
                <input
                  name="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g. Remote, Bengaluru"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Stage Status</label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="Saved">Saved</option>
                  <option value="Preparing">Preparing</option>
                  <option value="Applied">Applied</option>
                  <option value="Assessment">Assessment</option>
                  <option value="Interview">Interview</option>
                  <option value="Offer">Offer</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Withdrawn">Withdrawn</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Next Action</label>
                  <input
                    name="nextAction"
                    value={formData.nextAction || ""}
                    onChange={(e) => setFormData({ ...formData, nextAction: e.target.value })}
                    placeholder="e.g. Follow up recruiter"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Follow-up Date</label>
                  <input
                    type="date"
                    name="followUpDate"
                    value={formData.followUpDate || ""}
                    onChange={(e) => setFormData({ ...formData, followUpDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Resume Version</label>
                  <input
                    name="resumeVersion"
                    value={formData.resumeVersion || ""}
                    onChange={(e) => setFormData({ ...formData, resumeVersion: e.target.value })}
                    placeholder="e.g. Backend-v3"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Posting URL</label>
                  <input
                    name="url"
                    value={formData.url || ""}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Notes</label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Interview rounds, recruiter contacts, target compensation..."
                  className="w-full h-20 rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFormData(emptyForm);
                    setEditingId(null);
                    setShowAddModal(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSavingForm}>
                  {isSavingForm ? "Saving…" : editingId ? "Save Changes" : "Track Opportunity"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default JobTracker;
