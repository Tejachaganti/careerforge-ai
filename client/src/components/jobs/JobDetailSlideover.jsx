import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import jobAgentService from "../../services/jobAgent.service";
import { getSafeExternalUrl } from "../../utils/safeExternalUrl";
import {
  Badge,
  Button,
  Alert,
} from "../ui/DesignSystem";
import {
  FiX,
  FiExternalLink,
  FiBookmark,
  FiFileText,
  FiBriefcase,
  FiMapPin,
  FiDollarSign,
  FiClock,
  FiTarget,
  FiEdit3,
} from "react-icons/fi";

export function JobDetailSlideover({
  job,
  onClose,
  onJobSaved,
  onApplicationPrepared,
  onOpenApplicationPackage,
  isAlreadySaved = false,
}) {
  const navigate = useNavigate();
  const [preparing, setPreparing] = useState(false);
  const [prepareResult, setPrepareResult] = useState(null);
  const [error, setError] = useState(null);
  const [isSaved, setIsSaved] = useState(isAlreadySaved);

  useEffect(() => {
    if (typeof window !== "undefined" && job) {
      window.__CAREERFORGE_SELECTED_JOB__ = job;
      window.dispatchEvent(new CustomEvent("careerforge:job-selected", { detail: { job } }));
    }
    return () => {
      if (typeof window !== "undefined") {
        window.__CAREERFORGE_SELECTED_JOB__ = null;
        window.dispatchEvent(new CustomEvent("careerforge:job-deselected"));
      }
    };
  }, [job]);

  useEffect(() => {
    let isMounted = true;
    async function checkExisting() {
      if (!job) return;
      const targetId = String(job.id || job._id || job.jobId || "");
      if (!targetId) return;
      try {
        const apps = await jobAgentService.listApplications({ limit: 50 });
        const found = (apps || []).find(
          (a) => String(a.jobId) === targetId || String(a.job?.id) === targetId
        );
        if (found && isMounted) {
          setPrepareResult(found);
        }
      } catch {
        // Ignore background check failure
      }
    }
    checkExisting();
    return () => {
      isMounted = false;
    };
  }, [job]);

  if (!job) return null;

  const handleOpenMatchAnalyzer = () => {
    const role = job.title || job.role || "";
    const loc = typeof job.location === "object" ? job.location?.display_name : (job.location || "");
    const comp = typeof job.company === "object" ? job.company?.display_name : (job.company || "");
    const jobId = job.id || job._id || job.jobId || "";
    const targetUrl = window?.location?.pathname === "/opportunities"
      ? `/opportunities?view=matches&role=${encodeURIComponent(role)}&location=${encodeURIComponent(loc)}&company=${encodeURIComponent(comp)}&jobId=${encodeURIComponent(jobId)}`
      : `/job-match?role=${encodeURIComponent(role)}&location=${encodeURIComponent(loc)}&company=${encodeURIComponent(comp)}&jobId=${encodeURIComponent(jobId)}`;
    navigate(targetUrl, { state: { job } });
  };

  const handleOpenCoverLetter = () => {
    const role = job.title || job.role || "";
    const loc = typeof job.location === "object" ? job.location?.display_name : (job.location || "");
    const comp = typeof job.company === "object" ? job.company?.display_name : (job.company || "");
    const jobId = job.id || job._id || job.jobId || "";
    navigate(
      `/cover-letter?role=${encodeURIComponent(role)}&location=${encodeURIComponent(loc)}&company=${encodeURIComponent(comp)}&jobId=${encodeURIComponent(jobId)}`,
      { state: { job } }
    );
  };

  const handlePrepareApplication = async () => {
    try {
      setPreparing(true);
      setError(null);
      const result = await jobAgentService.prepareApplication({ job });
      setPrepareResult(result);
      if (onApplicationPrepared) {
        onApplicationPrepared(result);
      }
    } catch (err) {
      console.error("Failed to prepare application:", err);
      setError(err?.response?.data?.message || err.message || "Could not prepare application.");
    } finally {
      setPreparing(false);
    }
  };

  const handleSave = () => {
    setIsSaved(true);
    if (onJobSaved) {
      onJobSaved(job);
    }
  };

  const matchScore = job.matchScore || job.matchPercentage;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div data-testid="job-detail-slideover" className="w-full max-w-xl h-full bg-white shadow-2xl overflow-y-auto flex flex-col justify-between p-6 space-y-6 animate-in slide-in-from-right duration-200">
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-600">
                  Opportunity Profile
                </span>
                {matchScore != null ? (
                  <Badge tone={matchScore >= 80 ? "emerald" : matchScore >= 60 ? "blue" : "amber"} size="sm">
                    {matchScore}% Match
                  </Badge>
                ) : (
                  <Badge tone="slate" size="sm">
                    Match unavailable
                  </Badge>
                )}
              </div>
              <h2 data-testid="job-slideover-title" className="text-xl font-black tracking-tight text-slate-900">
                {job.title || job.role}
              </h2>
              <p className="text-sm font-semibold text-slate-700">
                {job.company}
              </p>
            </div>

            <button
              onClick={onClose}
              data-testid="slideover-close-btn"
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <FiX className="text-lg" />
            </button>
          </div>

          {/* Key Job Meta Tiles */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <FiMapPin /> Location & Mode
              </span>
              <p className="font-bold text-slate-900 truncate">
                {job.location || "Unspecified"}
                {job.workMode && job.workMode !== "all" ? ` (${job.workMode})` : ""}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <FiDollarSign /> Compensation
              </span>
              <p className="font-bold text-slate-900 truncate">
                {job.salary || "Competitive"}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <FiBriefcase /> Experience Level
              </span>
              <p className="font-bold text-slate-900 truncate capitalize">
                {job.experienceLevel && job.experienceLevel !== "unspecified"
                  ? `${job.experienceLevel} Level`
                  : job.experience || "Not Specified"}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <FiClock /> Source / Date
              </span>
              <p className="font-bold text-indigo-700 truncate capitalize">
                {job.source || "Adzuna"}
                {job.datePosted ? ` • ${String(job.datePosted).slice(0, 10)}` : ""}
              </p>
            </div>
          </div>

          {/* Match Reasoning & Strengths */}
          {(job.matchReasons?.length > 0 || job.analysis?.strengths?.length > 0) && (
            <div className="space-y-1.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 p-3 text-xs">
              <span className="font-bold text-indigo-900 block uppercase tracking-wider text-[10px]">
                Why It Matches
              </span>
              <ul className="space-y-1 text-slate-700">
                {(job.matchReasons || job.analysis?.strengths || []).map((reason, rIdx) => (
                  <li key={rIdx} className="flex items-start gap-1.5">
                    <span className="text-indigo-600 font-bold">•</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Key Skills */}
          {Array.isArray(job.skills) && job.skills.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Required Technologies
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {job.skills.map((sk) => (
                  <span
                    key={sk}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          )}


          {/* Job Description */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Role Summary & Description
            </h4>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 text-xs text-slate-700 leading-relaxed max-h-56 overflow-y-auto whitespace-pre-wrap">
              {job.description || "No full job description provided by source."}
            </div>
          </div>

          {/* Governance Notice */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-600 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-indigo-600 shrink-0" />
            <span>Internal Tracking Only: Preparing an application creates a review draft. Human approval is strictly required before moving to active tracking; applications are never submitted to external employers automatically.</span>
          </div>

          {/* Feedback or Prepare Output */}
          {prepareResult && (
            <Alert
              tone="emerald"
              title={prepareResult.status === "submitted" ? "Application Submitted" : "Application Prepared & Ready for Review"}
              message={`Application tailored for ${typeof job.company === "object" ? job.company?.display_name : (job.company || "Target Company")} is ${prepareResult.status === "submitted" ? "tracked in your active pipeline." : "saved with status Ready for Review."}`}
              action={
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {onOpenApplicationPackage && (
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => onOpenApplicationPackage(prepareResult.applicationId || prepareResult.id || prepareResult._id)}
                    >
                      Review Application Package →
                    </Button>
                  )}
                  <button
                    onClick={() => navigate("/approvals")}
                    className="text-xs font-bold text-slate-700 hover:text-slate-900 underline cursor-pointer"
                  >
                    View in Human Approval Center →
                  </button>
                </div>
              }
            />
          )}

          {error && (
            <Alert
              tone="rose"
              title="Preparation Notice"
              message={error}
            />
          )}
        </div>

        {/* Action Buttons Panel */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                data-testid="slideover-save-btn"
                onClick={handleSave}
                disabled={isSaved}
              >
                <FiBookmark className="mr-1" />
                {isSaved ? "Saved to Tracker" : "Save Job"}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                data-testid="slideover-analyze-btn"
                onClick={handleOpenMatchAnalyzer}
              >
                <FiTarget className="mr-1" /> Full Match & Eligibility
              </Button>

              <Button
                variant="secondary"
                size="sm"
                data-testid="slideover-cover-letter-btn"
                onClick={handleOpenCoverLetter}
              >
                <FiEdit3 className="mr-1" /> Cover Letter
              </Button>
            </div>

            {(() => {
              const safeJobUrl = getSafeExternalUrl(job.url);
              return safeJobUrl ? (
                <a
                  href={safeJobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 underline"
                >
                  View Original Listing on {job.source || "Adzuna"} <FiExternalLink />
                </a>
              ) : null;
            })()}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              data-testid="slideover-prepare-btn"
              disabled={preparing || prepareResult !== null}
              onClick={handlePrepareApplication}
            >
              <FiFileText className="mr-1.5" />
              {preparing ? "Preparing Tailored Application..." : "Prepare AI Application"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default JobDetailSlideover;
