import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import api from "../services/api";
import jobAgentService from "../services/jobAgent.service";
import {
  Card,
  Badge,
  Button,
  ProgressRing,
  ProgressBar,
  SkillChip,
  Alert,
} from "../components/ui/DesignSystem";
import {
  FiTarget,
  FiBriefcase,
  FiCheckCircle,
  FiZap,
  FiSearch,
  FiMapPin,
  FiShield,
  FiBookOpen,
  FiAlertCircle,
  FiRefreshCw,
  FiAward,
  FiArrowLeft,
  FiFileText,
  FiExternalLink,
  FiHelpCircle,
  FiSliders,
  FiCpu,
  FiCheck,
} from "react-icons/fi";

export function JobMatchAnalyzerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const routerLocation = useLocation();

  // 1. Context Resolution from Route State, Query Params, or Global Window Store
  const windowJob = typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null;
  const passedJob = routerLocation.state?.job || windowJob || null;

  const initialRole =
    searchParams.get("role") ||
    passedJob?.title ||
    passedJob?.role ||
    "";

  const initialLoc =
    searchParams.get("location") ||
    (typeof passedJob?.location === "object"
      ? passedJob?.location?.display_name
      : passedJob?.location) ||
    "";

  const initialComp =
    searchParams.get("company") ||
    (typeof passedJob?.company === "object"
      ? passedJob?.company?.display_name
      : passedJob?.company) ||
    "";

  const initialJobId =
    searchParams.get("jobId") ||
    passedJob?.id ||
    passedJob?._id ||
    "";

  // 2. Component State
  const [savedJobs, setSavedJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [jobTitle, setJobTitle] = useState(initialRole);
  const [location, setLocation] = useState(initialLoc);
  const [company, setCompany] = useState(initialComp);
  const [activeJob, setActiveJob] = useState(passedJob);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [showOpportunitySelector, setShowOpportunitySelector] = useState(!initialRole);
  const [preparingApplication, setPreparingApplication] = useState(false);
  const [preparedApplication, setPreparedApplication] = useState(null);
  const [prepareError, setPrepareError] = useState(null);

  const initialAnalyzeTriggered = useRef(false);

  // 3. Core Match Analysis Invocation
  const executeAnalysis = useCallback(
    async ({ roleToAnalyze, locToAnalyze, compToAnalyze, jobObj, jId }) => {
      const targetRole = (roleToAnalyze || jobTitle || "").trim();
      if (!targetRole) return;

      try {
        setLoading(true);
        setSearchError(null);
        setPrepareError(null);

        const currentJob = jobObj || activeJob || passedJob || null;
        const payload = {
          job: currentJob,
          jobId: jId || selectedJobId || currentJob?.id || currentJob?._id || undefined,
          role: targetRole,
          location: (locToAnalyze ?? location ?? "").trim() || undefined,
          company: (compToAnalyze ?? company ?? "").trim() || undefined,
        };

        const result = await jobAgentService.matchJob(payload);
        if (result && result.job) {
          const resolvedUrl =
            result.job.url ||
            currentJob?.url ||
            currentJob?.redirect_url ||
            currentJob?.originalUrl ||
            (result.job.id && String(result.job.id).startsWith("http") ? result.job.id : null) ||
            "https://www.adzuna.com";
          const resolvedSource =
            currentJob?.source ||
            result.job.source ||
            "Adzuna";

          const enrichedResult = {
            ...result,
            job: {
              ...currentJob,
              ...result.job,
              url: resolvedUrl,
              source: resolvedSource,
            },
          };

          setAnalysisResult(enrichedResult);
          if (result.job.title) setJobTitle(result.job.title);
          if (result.job.company) setCompany(result.job.company);
          if (result.job.location) setLocation(result.job.location);
          if (currentJob) setActiveJob(currentJob);

          // Sync with window.__CAREERFORGE_SELECTED_JOB__
          if (typeof window !== "undefined") {
            window.__CAREERFORGE_SELECTED_JOB__ = enrichedResult.job;
          }
        } else {
          setSearchError("No match evaluation returned. Please verify role details and try again.");
        }
      } catch (err) {
        console.error("Match analysis error:", err);
        setSearchError(
          err?.response?.data?.message ||
            err.message ||
            "Failed to complete multidimensional match analysis. Please check network connectivity and retry."
        );
      } finally {
        setLoading(false);
      }
    },
    [jobTitle, location, company, activeJob, passedJob, selectedJobId]
  );

  // 4. Initial Context Ingestion & Saved Jobs Load
  useEffect(() => {
    let isMounted = true;

    // Trigger analysis immediately if initialRole is present
    if (initialRole && !initialAnalyzeTriggered.current) {
      initialAnalyzeTriggered.current = true;
      executeAnalysis({
        roleToAnalyze: initialRole,
        locToAnalyze: initialLoc,
        compToAnalyze: initialComp,
        jobObj: passedJob,
        jId: initialJobId,
      });
    }

    async function init() {
      try {
        const [jobsRes, profileRes] = await Promise.allSettled([
          api.get("/jobs"),
          api.get("/profile"),
        ]);

        if (jobsRes.status === "fulfilled" && isMounted) {
          const list = Array.isArray(jobsRes.value?.data)
            ? jobsRes.value.data
            : Array.isArray(jobsRes.value?.data?.items)
            ? jobsRes.value.data.items
            : [];
          setSavedJobs(list);
        }

        if (profileRes.status === "fulfilled" && profileRes.value?.data && isMounted) {
          const prof = profileRes.value.data;
          const defaultRole = prof.targetRole || prof.careerGoal || "";
          setJobTitle((prev) => prev || defaultRole);
          setLocation((prev) => prev || prof.location || "");
        }
      } catch (err) {
        console.error("Failed to load initial match context:", err);
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, [initialRole, initialLoc, initialComp, initialJobId, passedJob, executeAnalysis]);

  // 5. Select Job from Saved Opportunities
  const handleSelectSavedJob = (e) => {
    const id = e.target.value;
    setSelectedJobId(id);
    if (!id) return;
    const found = savedJobs.find((j) => (j._id || j.id) === id);
    if (found) {
      const nextTitle = found.role || found.title || "";
      const nextLoc = found.location || "";
      const nextComp = found.company || "";
      setJobTitle(nextTitle);
      setLocation(nextLoc);
      setCompany(nextComp);
      setActiveJob(found);
      executeAnalysis({
        roleToAnalyze: nextTitle,
        locToAnalyze: nextLoc,
        compToAnalyze: nextComp,
        jobObj: found,
        jId: found.id || found._id || id,
      });
    }
  };

  // 6. Manual Role Input Submission
  const handleManualSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    executeAnalysis({
      roleToAnalyze: jobTitle,
      locToAnalyze: location,
      compToAnalyze: company,
      jobObj: activeJob,
      jId: selectedJobId,
    });
  };

  // 7. Prepare Application Package (AI Generation with Human Approval Gate)
  const handlePrepareApplication = async () => {
    try {
      setPreparingApplication(true);
      setPrepareError(null);

      const resolvedTitle = analysisResult?.job?.title || activeJob?.title || jobTitle || "Target Role";
      const resolvedCompany = analysisResult?.job?.company || activeJob?.company || company || "Target Organization";
      const resolvedLocation = analysisResult?.job?.location || activeJob?.location || location || "Remote";
      const resolvedDesc =
        activeJob?.description ||
        analysisResult?.job?.description ||
        `Role responsibilities and technical opportunities for ${resolvedTitle} at ${resolvedCompany}. Core focus areas include technical implementation, design best practices, and team collaboration.`;

      const targetJob = {
        id: analysisResult?.job?.id || activeJob?.id || activeJob?._id || selectedJobId || "job-" + Date.now(),
        title: resolvedTitle,
        company: resolvedCompany,
        location: resolvedLocation,
        salary: analysisResult?.job?.salary || activeJob?.salary || undefined,
        url: analysisResult?.job?.url || activeJob?.url || undefined,
        description: resolvedDesc,
      };

      const result = await jobAgentService.prepareApplication({ job: targetJob });
      setPreparedApplication(result);
    } catch (err) {
      console.error("Failed to prepare application:", err);
      setPrepareError(
        err?.response?.data?.message ||
          err.message ||
          "Failed to prepare application package. Please retry."
      );
    } finally {
      setPreparingApplication(false);
    }
  };

  // 8. Eligibility Tri-State Classification
  const classifyEligibility = (check) => {
    const note = (check.note || "").toLowerCase();
    const isUnknown =
      note.includes("insufficient") ||
      note.includes("incomplete") ||
      note.includes("pending") ||
      note.includes("unrecorded") ||
      note.includes("not found");

    if (isUnknown) {
      return {
        status: "UNKNOWN",
        tone: "slate",
        icon: FiHelpCircle,
        label: "UNKNOWN",
        sublabel: "Not Found in Profile (Unrecorded)",
      };
    }
    if (check.passed) {
      return {
        status: "MATCHED",
        tone: "emerald",
        icon: FiCheckCircle,
        label: "MATCHED",
        sublabel: "Requirement Met",
      };
    }
    return {
      status: "MISSING",
      tone: "amber",
      icon: FiAlertCircle,
      label: "MISSING",
      sublabel: "Does Not Meet Requirement",
    };
  };

  // 9. Match Level Tone Mapping
  const getMatchLevelBadge = (score, level) => {
    if (score >= 80) {
      return { tone: "emerald", label: level || "Strong Alignment" };
    }
    if (score >= 65) {
      return { tone: "blue", label: level || "Competitive Fit" };
    }
    if (score >= 45) {
      return { tone: "indigo", label: level || "Developing Fit" };
    }
    return { tone: "amber", label: level || "Low Alignment" };
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header & Opportunity Context */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="xs"
              onClick={() => navigate(window?.location?.pathname === "/opportunities" ? "/opportunities?view=discover" : "/jobs")}
              className="text-slate-600 hover:text-slate-900"
            >
              <FiArrowLeft className="mr-1" /> Back to Jobs
            </Button>
            <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">
              JOB MATCH INTELLIGENCE
            </span>
            {activeJob && (
              <Badge tone="indigo" size="xs">
                Active Opportunity Selected
              </Badge>
            )}
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
            {analysisResult?.job?.title || jobTitle ? (
              <span>
                Fit Analysis:{" "}
                <span className="text-indigo-600">
                  {analysisResult?.job?.title || jobTitle}
                </span>
                {(analysisResult?.job?.company || company) && (
                  <span className="text-slate-600 font-semibold">
                    {" "}
                    at {analysisResult?.job?.company || company}
                  </span>
                )}
              </span>
            ) : (
              "Job Match Intelligence Center"
            )}
          </h1>
          <p className="text-xs md:text-sm text-slate-500">
            Objective 4-factor weighted match, hard eligibility verification, and actionable gap closure.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowOpportunitySelector((prev) => !prev)}
          >
            <FiSliders className="mr-1.5" />
            {showOpportunitySelector ? "Hide Selector" : "Change Target Job"}
          </Button>

          {analysisResult && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleManualSubmit()}
              disabled={loading}
            >
              <FiRefreshCw className={`mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Re-analyze Fit
            </Button>
          )}

          <Button
            variant="gradient"
            size="sm"
            onClick={handlePrepareApplication}
            disabled={loading || preparingApplication || preparedApplication !== null || (!jobTitle && !analysisResult)}
          >
            <FiCpu className="mr-1.5" />
            {preparingApplication ? "Preparing Package…" : preparedApplication ? "Package Prepared" : "Prepare Application"}
          </Button>
        </div>
      </div>

      {/* 2. Opportunity Selector Drawer / Card */}
      {showOpportunitySelector && (
        <Card variant="default" className="p-5 md:p-6 space-y-4 bg-slate-50/50 border-indigo-100">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <FiSearch className="text-indigo-600" /> Select Opportunity or Enter Target Role
            </h3>
            <span className="text-xs text-slate-500 hidden sm:inline">
              Weighted Criteria: Skills (50%) • Exp (10%) • Title (15%) • Location (25%)
            </span>
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Select from saved jobs */}
              {savedJobs.length > 0 && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Saved Opportunities
                  </label>
                  <select
                    value={selectedJobId}
                    onChange={handleSelectSavedJob}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="">Select a saved opportunity…</option>
                    {savedJobs.map((j) => (
                      <option key={j._id || j.id} value={j._id || j.id}>
                        {j.role || j.title} — {j.company}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Target Role / Job Title */}
              <div className={savedJobs.length > 0 ? "md:col-span-1" : "md:col-span-2"}>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Target Role / Job Title *
                </label>
                <input
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior Full Stack Engineer"
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              {/* Location */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Location (or Remote)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Remote or Bangalore, India"
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-400">
                Matches directly against your verified profile and parsed resume evidence.
              </span>
              <Button
                type="submit"
                disabled={loading || !jobTitle.trim()}
                variant="primary"
                size="sm"
              >
                {loading ? "Analyzing Role Fit…" : "Run Match Analysis"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Prepare Application Success Notification */}
      {preparedApplication && (
        <Alert tone="emerald" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2.5">
            <FiCheckCircle className="text-emerald-600 text-lg shrink-0" />
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-emerald-950">
                Application Package Prepared Successfully!
              </p>
              <p className="text-xs text-emerald-800">
                Status: <span className="font-semibold">Ready for Review</span>. Tailored cover letter and screening responses have been staged for your explicit sign-off.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="xs"
              onClick={() => {
                const appId = preparedApplication.applicationId || preparedApplication.id || preparedApplication._id;
                const destUrl = window?.location?.pathname === "/opportunities"
                  ? (appId ? `/opportunities?view=applications&filter=Ready%20for%20Review&appId=${appId}` : "/opportunities?view=applications&filter=Ready%20for%20Review")
                  : (appId ? `/applications?filter=Ready%20for%20Review&appId=${appId}` : "/applications?filter=Ready%20for%20Review");
                navigate(destUrl);
              }}
              className="font-bold shrink-0"
            >
              Review in Applications →
            </Button>
          </div>
        </Alert>
      )}

      {/* Prepare Error Alert */}
      {prepareError && (
        <Alert tone="rose" className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="text-rose-600 shrink-0" />
            <span className="text-xs text-rose-900 font-medium">{prepareError}</span>
          </div>
          <Button variant="ghost" size="xs" onClick={() => setPrepareError(null)}>
            Dismiss
          </Button>
        </Alert>
      )}

      {/* Search / Analysis Error Alert */}
      {searchError && (
        <Alert tone="rose" className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="text-rose-600 text-base shrink-0" />
            <span className="text-xs text-rose-900 font-medium">{searchError}</span>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => handleManualSubmit()}
            className="border-rose-300 text-rose-700 hover:bg-rose-100"
          >
            <FiRefreshCw className="mr-1" /> Retry
          </Button>
        </Alert>
      )}

      {/* Polished Contextual Loading State */}
      {loading && (
        <Card variant="default" className="p-8 md:p-12 text-center bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-4 max-w-2xl mx-auto animate-in fade-in duration-200">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F3FF] text-[#6D5CE7] text-2xl shadow-xs">
            <FiRefreshCw className="animate-spin" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base md:text-lg font-bold text-slate-900">
              Evaluating Compatibility for {jobTitle || "Target Role"}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Analyzing verified technical skills, experience alignment, role requirements, and hard eligibility checks...
            </p>
          </div>
          <div className="pt-2 max-w-xs mx-auto">
            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#6D5CE7] animate-pulse w-3/4" />
            </div>
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mt-2">
              Objective 4-Factor Assessment
            </span>
          </div>
        </Card>
      )}

      {/* Analysis Results Display */}
      {!loading && analysisResult && (
        <div className="space-y-6">
          {/* Section 1: Prominent Match Overview */}
          <Card variant="default" className="p-6 md:p-8 bg-gradient-to-br from-white via-slate-50/50 to-indigo-50/20 border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                    4-FACTOR EVALUATION RESULT
                  </span>
                  {(() => {
                    const badge = getMatchLevelBadge(analysisResult.score, analysisResult.level);
                    return (
                      <Badge tone={badge.tone} size="xs">
                        {badge.label}
                      </Badge>
                    );
                  })()}
                  {analysisResult.job?.salary && (
                    <Badge tone="slate" size="xs">
                      {analysisResult.job.salary}
                    </Badge>
                  )}
                  {analysisResult.job?.source && (
                    <Badge tone="slate" size="xs">
                      Source: {analysisResult.job.sourceType === "official_ats" ? `Official ATS (${analysisResult.job.source})` : analysisResult.job.source}
                    </Badge>
                  )}
                  {analysisResult.overallSuitabilityScore != null && (
                    <Badge tone="blue" size="xs">
                      Suitability: {analysisResult.overallSuitabilityScore}%
                    </Badge>
                  )}
                  {analysisResult.evidenceConfidence != null && (() => {
                    const confVal =
                      typeof analysisResult.evidenceConfidence === "object"
                        ? analysisResult.evidenceConfidence.score
                        : analysisResult.evidenceConfidence;
                    return confVal != null ? (
                      <Badge tone="slate" size="xs">
                        Evidence Confidence: {confVal}%
                      </Badge>
                    ) : null;
                  })()}
                  {analysisResult.eligibility?.eligibilityLabel && (
                    <Badge tone={analysisResult.eligibility?.eligible ? "emerald" : "rose"} size="xs">
                      {analysisResult.eligibility.eligibilityLabel}
                    </Badge>
                  )}
                </div>

                <div>
                  <h2 className="text-2xl md:text-3xl font-black text-slate-900">
                    {analysisResult.job?.title || jobTitle}
                  </h2>
                  <p className="text-xs md:text-sm text-slate-600 flex items-center gap-2 mt-1 flex-wrap">
                    <span className="font-semibold text-slate-800">
                      {analysisResult.job?.company || company || "Target Organization"}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <FiMapPin className="text-slate-400" />
                      {analysisResult.job?.location || location || "Location Unspecified"}
                    </span>
                    {analysisResult.job?.url && (
                      <>
                        <span>•</span>
                        <a
                          href={analysisResult.job.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-semibold underline"
                        >
                          View Original Listing on {analysisResult.job?.source || "Adzuna"} <FiExternalLink className="text-xs" />
                        </a>
                      </>
                    )}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed">
                  <span className="font-bold text-slate-900 block mb-0.5">
                    Executive Alignment Summary:
                  </span>
                  Based on 4-factor criteria analysis against your verified profile and resume evidence,
                  you demonstrate{" "}
                  <strong className="text-indigo-700 font-bold">{analysisResult.score ?? 0}%</strong> overall
                  alignment for this role. Technical skills contribute{" "}
                  <strong>{analysisResult.criteria?.skills?.points ?? 0} of 50</strong> points, while
                  location and experience compatibility are fully indexed.
                </div>
              </div>

              <div className="shrink-0 flex items-center justify-center p-4 bg-white rounded-2xl border border-slate-200 shadow-xs self-center lg:self-auto">
                <ProgressRing
                  value={analysisResult.score ?? 0}
                  size={110}
                  strokeWidth={10}
                  color={
                    analysisResult.score >= 75
                      ? "emerald"
                      : analysisResult.score >= 60
                      ? "indigo"
                      : "amber"
                  }
                  label="Match"
                />
              </div>
            </div>
          </Card>

          {/* Section 2: 4-Factor Weighted Breakdown Grid */}
          <div>
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200/60">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                4-Factor Weighted Criteria Breakdown
              </h3>
              <span className="text-[11px] text-slate-400">
                Normalized to 100 maximum total points
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Factor 1: Skills (50%) */}
              <Card variant="default" className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Skills Match</span>
                  <Badge tone="blue" size="xs">
                    50% Weight
                  </Badge>
                </div>
                <div className="flex items-baseline justify-between">
                  <div className="text-2xl font-black text-slate-900">
                    {analysisResult.criteria?.skills?.score ?? 0}%
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {analysisResult.criteria?.skills?.points ?? 0} / 50 pts
                  </span>
                </div>
                <ProgressBar
                  value={analysisResult.criteria?.skills?.score ?? 0}
                  color="blue"
                  size="xs"
                />
                <p className="text-[11px] text-slate-500 font-medium leading-tight">
                  Core technical stack and required competency alignment.
                </p>
              </Card>

              {/* Factor 2: Experience (10%) */}
              <Card variant="default" className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Experience Match</span>
                  <Badge tone="purple" size="xs">
                    10% Weight
                  </Badge>
                </div>
                <div className="flex items-baseline justify-between">
                  <div className="text-2xl font-black text-slate-900">
                    {analysisResult.criteria?.experience?.score ?? 0}%
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {analysisResult.criteria?.experience?.points ?? 0} / 10 pts
                  </span>
                </div>
                <ProgressBar
                  value={analysisResult.criteria?.experience?.score ?? 0}
                  color="purple"
                  size="xs"
                />
                <p className="text-[11px] text-slate-500 font-medium leading-tight">
                  Seniority requirements and tenure baseline verification.
                </p>
              </Card>

              {/* Factor 3: Title (15%) */}
              <Card variant="default" className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Title Match</span>
                  <Badge tone="indigo" size="xs">
                    15% Weight
                  </Badge>
                </div>
                <div className="flex items-baseline justify-between">
                  <div className="text-2xl font-black text-slate-900">
                    {analysisResult.criteria?.title?.score ?? 0}%
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {analysisResult.criteria?.title?.points ?? 0} / 15 pts
                  </span>
                </div>
                <ProgressBar
                  value={analysisResult.criteria?.title?.score ?? 0}
                  color="indigo"
                  size="xs"
                />
                <p className="text-[11px] text-slate-500 font-medium leading-tight">
                  Role nomenclature and career goal trajectory alignment.
                </p>
              </Card>

              {/* Factor 4: Location (25%) */}
              <Card variant="default" className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Location Match</span>
                  <Badge tone="emerald" size="xs">
                    25% Weight
                  </Badge>
                </div>
                <div className="flex items-baseline justify-between">
                  <div className="text-2xl font-black text-slate-900">
                    {analysisResult.criteria?.location?.score ?? 0}%
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {analysisResult.criteria?.location?.points ?? 0} / 25 pts
                  </span>
                </div>
                <ProgressBar
                  value={analysisResult.criteria?.location?.score ?? 0}
                  color="emerald"
                  size="xs"
                />
                <p className="text-[11px] text-slate-500 font-medium leading-tight">
                  Geographic proximity and remote work compatibility.
                </p>
              </Card>
            </div>
          </div>

          {/* Section 3: Hard Eligibility Verification Grid */}
          <Card variant="default" className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FiShield className="text-emerald-600" /> Hard Eligibility Verification
                </h3>
                <p className="text-xs text-slate-500">
                  Automated screening gates enforced before recruiter review.
                </p>
              </div>

              <Badge
                tone={analysisResult.eligibility?.eligible ? "emerald" : "amber"}
                size="sm"
              >
                {analysisResult.eligibility?.eligible
                  ? `Screening Gate: ${analysisResult.eligibility?.recommendation || "Eligible"}`
                  : `Screening Gate: ${analysisResult.eligibility?.recommendation || "Review Required"}`}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(analysisResult.eligibility?.checks || []).map((item, idx) => {
                const statusInfo = classifyEligibility(item);
                const IconComponent = statusInfo.icon;

                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs transition-colors ${
                      statusInfo.status === "MATCHED"
                        ? "bg-emerald-50/50 border-emerald-200/80 text-emerald-950"
                        : statusInfo.status === "UNKNOWN"
                        ? "bg-slate-50 border-slate-200 text-slate-800"
                        : "bg-amber-50/50 border-amber-200/80 text-amber-950"
                    }`}
                  >
                    <IconComponent
                      className={`text-base mt-0.5 shrink-0 ${
                        statusInfo.status === "MATCHED"
                          ? "text-emerald-600"
                          : statusInfo.status === "UNKNOWN"
                          ? "text-slate-500"
                          : "text-amber-600"
                      }`}
                    />
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{item.check}</span>
                        <div className="flex items-center gap-1.5">
                          {statusInfo.sublabel && (
                            <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                              {statusInfo.sublabel}
                            </span>
                          )}
                          <Badge tone={statusInfo.tone} size="xs">
                            {statusInfo.label}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-[11px] opacity-90 leading-normal">{item.note}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Section 4: Competency Gap Analysis & Resume Fit */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Matched vs Missing Skills */}
            <Card variant="default" className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                  Competency Gap Analysis
                </h3>
                <Badge tone="indigo" size="xs">
                  {(analysisResult.matchedSkills?.length || 0)} Matched • {(analysisResult.missingSkills?.length || 0)} Gaps
                </Badge>
              </div>

              <div className="space-y-4">
                {/* Matched Skills */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                      <FiCheckCircle className="text-emerald-600" /> Matched Skills (
                      {analysisResult.matchedSkills?.length || 0})
                    </span>
                    <span className="text-[11px] text-slate-400">Verified from candidate profile</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 min-h-[40px] p-2.5 rounded-xl bg-emerald-50/30 border border-emerald-100">
                    {(analysisResult.matchedSkills || []).length > 0 ? (
                      analysisResult.matchedSkills.map((sk) => (
                        <SkillChip key={sk} skill={sk} tone="emerald" size="sm" />
                      ))
                    ) : (
                      <span className="text-xs text-slate-400 italic">
                        No direct matching skills recorded in candidate profile.
                      </span>
                    )}
                  </div>
                </div>

                {/* Missing Skills with Action Bridges */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                      <FiAlertCircle className="text-amber-600" /> Skills Not Found in Profile (Gaps) (
                      {analysisResult.missingSkills?.length || 0})
                    </span>
                    <span className="text-[11px] text-slate-400">Targeted closure bridges</span>
                  </div>

                  {(analysisResult.missingSkills || []).length > 0 ? (
                    <div className="space-y-2">
                      {analysisResult.missingSkills.map((sk) => (
                        <div
                          key={sk}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 gap-2"
                        >
                          <span className="text-xs font-bold text-slate-800">{sk}</span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => navigate(`/learning?skill=${encodeURIComponent(sk)}`)}
                              className="text-[11px] h-7 text-indigo-700 hover:bg-indigo-50"
                            >
                              <FiBookOpen className="mr-1" /> Learn
                            </Button>
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => navigate(`/practice?skill=${encodeURIComponent(sk)}`)}
                              className="text-[11px] h-7 text-slate-700"
                            >
                              <FiZap className="mr-1" /> Practice
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                      <FiCheck className="mx-auto text-emerald-600 text-lg mb-1" />
                      <p className="text-xs font-bold text-emerald-900">
                        All required technical competencies matched!
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        Your profile covers all core skills extracted from this job specification.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            {/* Resume Fit & Optimization Bridge */}
            <Card variant="default" className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FiFileText className="text-indigo-600" /> Resume Fit & Evidence Alignment
                </h3>
                <Badge tone="blue" size="xs">
                  ATS Ready
                </Badge>
              </div>

              <div className="space-y-3 text-xs text-slate-700">
                <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100/80 space-y-1.5">
                  <span className="font-bold text-indigo-950 block">
                    Candidate Resume Evidence Analysis:
                  </span>
                  <p className="text-[11px] text-indigo-900 leading-relaxed">
                    {analysisResult.score >= 70
                      ? `Candidate demonstrates strong keyword and achievement alignment for ${analysisResult.job?.title || "this position"}. Resume evidence satisfies primary technical screening filters.`
                      : `Candidate demonstrates baseline alignment. Realigning resume project bullet points with ${analysisResult.missingSkills?.slice(0, 2).join(" and ") || "role keywords"} will significantly increase recruiter response.`}
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Candidate Qualifications On File
                  </span>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Verified Skills Count:</span>
                      <span className="font-bold text-slate-800">
                        {analysisResult.candidate?.skills?.length || 0} skills
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Target Career Goal:</span>
                      <span className="font-bold text-slate-800">
                        {analysisResult.candidate?.careerGoal || "Software Engineering"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Candidate Location:</span>
                      <span className="font-bold text-slate-800">
                        {analysisResult.candidate?.location || "India"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-center"
                    onClick={() => {
                      const params = new URLSearchParams()
                      if (jobTitle) params.set("role", jobTitle)
                      if (company) params.set("company", company)
                      if (location) params.set("location", location)
                      navigate(`/resume-analyzer?${params.toString()}`, {
                        state: { job: activeJob, role: jobTitle, company, location },
                      })
                    }}
                  >
                    <FiFileText className="mr-1.5" /> Optimize Resume for this Role in Resume Analyzer →
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Section 5: Why This Job Matches You vs Potential Gaps & Risks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Why This Job Matches You */}
            <Card variant="default" className="p-6 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-2 pb-2 border-b border-slate-100">
                <FiCheckCircle className="text-emerald-600" /> Why This Job Matches You
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <FiCheck className="text-emerald-600 mt-0.5 shrink-0" />
                  <span>
                    <strong>Competency Alignment:</strong> Matched{" "}
                    {analysisResult.matchedSkills?.length || 0} core technical skills directly from
                    your verified profile.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <FiCheck className="text-emerald-600 mt-0.5 shrink-0" />
                  <span>
                    <strong>Role Compatibility:</strong> Title match score of{" "}
                    {analysisResult.criteria?.title?.score ?? 0}% confirms strong alignment with your
                    career trajectory.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <FiCheck className="text-emerald-600 mt-0.5 shrink-0" />
                  <span>
                    <strong>Geographic Fit:</strong> Location match score of{" "}
                    {analysisResult.criteria?.location?.score ?? 0}% confirms geographic and remote
                    compatibility.
                  </span>
                </li>
              </ul>
            </Card>

            {/* Potential Gaps & Risks */}
            <Card variant="default" className="p-6 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-800 flex items-center gap-2 pb-2 border-b border-slate-100">
                <FiAlertCircle className="text-amber-600" /> Potential Gaps & Risks
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-700">
                {(analysisResult.missingSkills || []).length > 0 ? (
                  <li className="flex items-start gap-2">
                    <FiAlertCircle className="text-amber-600 mt-0.5 shrink-0" />
                    <span>
                      <strong>Missing Prerequisites:</strong> Underrepresented in{" "}
                      <strong>{analysisResult.missingSkills.join(", ")}</strong>. (Use Learning Hub
                      bridges to close these gaps).
                    </span>
                  </li>
                ) : (
                  <li className="flex items-start gap-2">
                    <FiCheck className="text-emerald-600 mt-0.5 shrink-0" />
                    <span>
                      <strong>No Skill Deficits:</strong> All required core skills are present in
                      candidate profile.
                    </span>
                  </li>
                )}
                {!analysisResult.eligibility?.eligible && (
                  <li className="flex items-start gap-2">
                    <FiAlertCircle className="text-rose-600 mt-0.5 shrink-0" />
                    <span>
                      <strong>Screening Warning:</strong> {analysisResult.eligibility?.reason}
                    </span>
                  </li>
                )}
                <li className="flex items-start gap-2">
                  <FiHelpCircle className="text-slate-400 mt-0.5 shrink-0" />
                  <span>
                    <strong>Distinction:</strong> Deficits are strictly categorized between
                    unrecorded candidate profile evidence versus confirmed skill gaps.
                  </span>
                </li>
              </ul>
            </Card>
          </div>

          {/* Section 6: Strategic Action Plan & Application Preparation Engine */}
          <Card variant="default" className="p-6 md:p-7 space-y-5 bg-gradient-to-br from-white via-indigo-50/20 to-slate-50 border-indigo-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                  STRATEGIC ROADMAP
                </span>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FiZap className="text-indigo-600" /> Recommended Action Plan & Next Steps
                </h3>
              </div>
              <Badge tone="indigo" size="xs">
                AI Orchestrated
              </Badge>
            </div>

            {/* Recommendations List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
              {(analysisResult.recommendations || []).map((rec, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-start gap-2.5"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed font-medium">{rec}</span>
                </div>
              ))}
            </div>

            {/* Interactive Bridge Actions Grid */}
            <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/interview-prep?role=${encodeURIComponent(
                        analysisResult.job?.title || jobTitle || ""
                      )}&company=${encodeURIComponent(
                        analysisResult.job?.company || company || ""
                      )}&jobId=${encodeURIComponent(
                        analysisResult.job?.id || selectedJobId || ""
                      )}`
                    )
                  }
                >
                  <FiAward className="mr-1.5" /> Practice Mock Interview
                </Button>

                {analysisResult.missingSkills && analysisResult.missingSkills.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      navigate(
                        `/learning?skill=${encodeURIComponent(analysisResult.missingSkills[0] || "")}`
                      )
                    }
                  >
                    <FiBookOpen className="mr-1.5" /> Learn {analysisResult.missingSkills[0]}
                  </Button>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/practice")}
                >
                  <FiZap className="mr-1.5" /> Practice Technical Tests
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="gradient"
                  size="sm"
                  onClick={handlePrepareApplication}
                  disabled={loading || preparingApplication || preparedApplication !== null}
                >
                  <FiCpu className="mr-1.5" />
                  {preparingApplication ? "Preparing Package…" : preparedApplication ? "Package Prepared" : "Prepare Application Package"}
                </Button>
              </div>
            </div>

            {/* Human Approval Gate Notice */}
            <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
              <FiShield className="text-indigo-600 shrink-0 text-sm" />
              <span>
                <strong>Human Approval Gate:</strong> CareerForge AI generates tailored resumes and cover letters in{" "}
                <span className="font-semibold text-slate-900">Ready for Review</span> status. No application is ever submitted without your explicit final sign-off.
              </span>
            </div>
          </Card>
        </div>
      )}

      {/* Section 7: Clean Empty State (When no job analyzed yet) */}
      {!loading && !analysisResult && !searchError && (
        <Card variant="default" className="p-10 md:p-12 text-center space-y-4 max-w-2xl mx-auto">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 text-2xl shadow-xs">
            <FiTarget />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-slate-900">
              Select an Opportunity to Evaluate Compatibility
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Choose an opportunity from your saved jobs, or enter a target role above to generate an
              objective 4-factor match evaluation against your verified profile and resume evidence.
            </p>
          </div>

          {savedJobs.length > 0 && (
            <div className="max-w-md mx-auto pt-2 text-left">
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Select a saved opportunity:
              </label>
              <select
                value={selectedJobId}
                onChange={handleSelectSavedJob}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Select a saved opportunity…</option>
                {savedJobs.map((j) => (
                  <option key={j._id || j.id} value={j._id || j.id}>
                    {j.role || j.title} — {j.company}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-2 flex justify-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate("/jobs")}
            >
              <FiBriefcase className="mr-1.5" /> Browse Jobs in Job Tracker / Discover Roles →
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowOpportunitySelector(true)}
            >
              <FiSearch className="mr-1.5" /> Enter Role Manually
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

export default JobMatchAnalyzerPage;
