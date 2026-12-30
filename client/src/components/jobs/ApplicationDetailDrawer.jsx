import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  FiX,
  FiCheckCircle,
  FiSend,
  FiCopy,
  FiCheck,
  FiExternalLink,
  FiShield,
  FiAlertCircle,
  FiTarget,
  FiFileText,
  FiHelpCircle,
  FiAward,
  FiTrash2,
  FiArrowRight,
  FiDownload,
} from "react-icons/fi";
import jobAgentService from "../../services/jobAgent.service";
import { Badge, Button } from "../ui/DesignSystem";

const statusTones = {
  ready_for_review: "amber",
  draft: "amber",
  pending_review: "amber",
  approved: "blue",
  submitted: "emerald",
  interview: "purple",
  offer: "emerald",
  rejected: "slate",
};

const statusLabels = {
  ready_for_review: "Ready for Review",
  draft: "Draft (Review Required)",
  pending_review: "Pending Review",
  approved: "Approved for Submission",
  submitted: "Submitted to Pipeline",
  interview: "Interviewing",
  offer: "Offer Received",
  rejected: "Archived / Rejected",
};

export function ApplicationDetailDrawer({
  applicationId,
  initialApplication = null,
  onClose,
  onStatusUpdated,
}) {
  const navigate = useNavigate();
  const [pkg, setPkg] = useState(initialApplication);
  const [loading, setLoading] = useState(!initialApplication && Boolean(applicationId));
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [copiedCoverLetter, setCopiedCoverLetter] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState(null);
  const [activeSection, setActiveSection] = useState("overview");

  const loadPackage = useCallback(async () => {
    if (!applicationId) return null;
    try {
      return await jobAgentService.getApplicationPackage(applicationId);
    } catch (pkgErr) {
      console.warn("Application package fetch fallback to getApplication:", pkgErr.message);
      return jobAgentService.getApplication(applicationId);
    }
  }, [applicationId]);

  useEffect(() => {
    let active = true;
    loadPackage()
      .then((data) => { if (active) setPkg(data); })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || err.message || "Could not retrieve application package.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadPackage]);

  if (!applicationId && !initialApplication) return null;

  const currentStatus = pkg?.status || initialApplication?.status || "ready_for_review";
  const jobTitle = pkg?.job?.title || pkg?.jobTitle || initialApplication?.jobTitle || initialApplication?.title || "Role";
  const companyName = pkg?.job?.company || pkg?.company || initialApplication?.company || "Company";
  const jobLocation = pkg?.job?.location || pkg?.location || initialApplication?.location || "Remote";
  const jobUrl = pkg?.job?.url || pkg?.url || initialApplication?.url || null;

  const matchScore = pkg?.fit?.matchScore != null ? pkg.fit.matchScore : (pkg?.matchScore || initialApplication?.matchScore || null);
  const rawWhy = pkg?.fit?.whyItMatches || pkg?.whyItMatches || initialApplication?.whyItMatches;
  const whyMatches = Array.isArray(rawWhy)
    ? rawWhy
    : typeof rawWhy === "string" && rawWhy.trim().length > 0
    ? (rawWhy.includes("\n") ? rawWhy.split("\n").map((s) => s.trim()).filter(Boolean) : [rawWhy.trim()])
    : [];
  const rawMatched = pkg?.fit?.matchedSkills || pkg?.match?.matchedSkills || pkg?.match?.matchedRequired;
  const matchedSkills = Array.isArray(rawMatched) ? rawMatched : [];
  const rawMissing = pkg?.fit?.missingSkills || pkg?.match?.missingSkills || pkg?.match?.missingRequired;
  const missingSkills = Array.isArray(rawMissing) ? rawMissing : [];
  const coverLetter = pkg?.coverLetter || pkg?.tailoredCoverLetter || pkg?.application?.coverLetter || "";
  const rawScreening = pkg?.screeningAnswers || pkg?.applicationAnswers || pkg?.application?.applicationAnswers;
  const screeningAnswers = Array.isArray(rawScreening) ? rawScreening : [];
  const rawSuggestions = pkg?.resume?.resumeSuggestions || pkg?.resumeSuggestions || pkg?.application?.resumeSuggestions;
  const resumeSuggestions = Array.isArray(rawSuggestions) ? rawSuggestions : [];

  const isApproved = currentStatus === "approved" || currentStatus === "submitted";
  const isSubmitted = currentStatus === "submitted";
  const canSubmit = currentStatus === "approved";
  const canApprove = currentStatus === "ready_for_review" || currentStatus === "draft" || currentStatus === "pending_review";

  const handleCopyCoverLetter = async () => {
    if (!coverLetter) return;
    try {
      await navigator.clipboard.writeText(coverLetter);
      setCopiedCoverLetter(true);
      setTimeout(() => setCopiedCoverLetter(false), 2000);
    } catch (err) {
      console.error("Failed to copy cover letter:", err);
    }
  };

  const handleDownloadTailoredResume = async (format = "pdf") => {
    const targetId = pkg?.applicationId || pkg?.id || pkg?._id || applicationId;
    if (!targetId) return;
    try {
      setDownloadingFormat(format);
      const blobData = await jobAgentService.downloadTailoredResume(targetId, format);
      const mime =
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const blob = new Blob([blobData], { type: mime });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const cleanCompany = (companyName || "Company").replace(/[^a-zA-Z0-9_-]/g, "_");
      const cleanRole = (jobTitle || "Role").replace(/[^a-zA-Z0-9_-]/g, "_");
      link.setAttribute("download", `Tailored_Resume_${cleanRole}_${cleanCompany}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(`Failed to download tailored resume (${format}):`, err);
      setActionMessage({
        type: "error",
        text: `Failed to download tailored resume in ${format.toUpperCase()} format.`,
      });
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleDownloadPackageBundle = () => {
    const content = [
      `================================================================================`,
      `CAREERFORGE AI — APPLICATION PACKAGE BUNDLE`,
      `================================================================================`,
      `Role: ${jobTitle}`,
      `Company: ${companyName}`,
      `Location: ${jobLocation}`,
      `Status: ${statusLabels[currentStatus] || currentStatus}`,
      `Exported: ${new Date().toLocaleString()}`,
      `Original URL: ${jobUrl || "N/A"}`,
      `\n--------------------------------------------------------------------------------`,
      `1. TAILORED COVER LETTER`,
      `--------------------------------------------------------------------------------\n`,
      coverLetter || "No tailored cover letter generated.",
      `\n--------------------------------------------------------------------------------`,
      `2. SCREENING QUESTION RESPONSES`,
      `--------------------------------------------------------------------------------\n`,
      screeningAnswers.length > 0
        ? screeningAnswers.map((item, idx) => `Q${idx + 1}: ${item.question || "Question"}\nA: ${item.answer || "N/A"}\n`).join("\n")
        : "No screening questions captured.",
      `\n--------------------------------------------------------------------------------`,
      `3. TARGETED RESUME TAILORING SUGGESTIONS`,
      `--------------------------------------------------------------------------------\n`,
      resumeSuggestions.length > 0
        ? resumeSuggestions.map((sug) => `• ${typeof sug === "string" ? sug : sug.suggestion || sug.text || JSON.stringify(sug)}`).join("\n")
        : "Standard profile resume applies.",
      `\n================================================================================`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const cleanCompany = (companyName || "Company").replace(/[^a-zA-Z0-9_-]/g, "_");
    link.setAttribute("download", `Application_Package_${cleanCompany}.txt`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleApprove = async () => {
    const targetId = pkg?.applicationId || pkg?.id || pkg?._id || applicationId;
    if (!targetId) return;
    try {
      setActionLoading(true);
      setActionMessage(null);
      await jobAgentService.approveApplication(targetId);
      setActionMessage({ type: "success", text: "Application package approved! You can now submit it to the employer pipeline." });
      setPkg(await loadPackage());
      if (onStatusUpdated) onStatusUpdated("approved");
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.message || err.message || "Failed to approve application." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmit = async () => {
    const targetId = pkg?.applicationId || pkg?.id || pkg?._id || applicationId;
    if (!targetId) return;
    try {
      setActionLoading(true);
      setActionMessage(null);
      await jobAgentService.submitApplication(targetId);
      setActionMessage({ type: "success", text: "Application submitted! Moved to active tracking pipeline." });
      setPkg(await loadPackage());
      if (onStatusUpdated) onStatusUpdated("submitted");
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.message || err.message || "Failed to submit application." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    const targetId = pkg?.applicationId || pkg?.id || pkg?._id || applicationId;
    if (!targetId) return;
    try {
      setActionLoading(true);
      setActionMessage(null);
      await jobAgentService.updateStatus(targetId, newStatus);
      setActionMessage({ type: "success", text: `Application stage updated to ${statusLabels[newStatus] || newStatus}.` });
      setPkg(await loadPackage());
      if (onStatusUpdated) onStatusUpdated(newStatus);
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.message || err.message || "Failed to update stage." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    const targetId = pkg?.applicationId || pkg?.id || pkg?._id || applicationId;
    if (!targetId) return;
    if (!window.confirm("Are you sure you want to delete this application package?")) return;
    try {
      setActionLoading(true);
      await jobAgentService.deleteApplication(targetId);
      if (onStatusUpdated) onStatusUpdated("deleted");
      if (onClose) onClose();
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.message || err.message || "Failed to delete application." });
      setActionLoading(false);
    }
  };

  const appDrawerNode = (
    <div className="cf-modal-portal">
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div data-testid="application-drawer" className="w-full max-w-2xl h-full bg-white shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/70 space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 flex items-center gap-1">
                  <FiFileText className="text-xs" /> Application Package
                </span>
                <Badge tone={statusTones[currentStatus] || "slate"} size="xs">
                  {statusLabels[currentStatus] || currentStatus}
                </Badge>
                {matchScore != null && (
                  <Badge tone={matchScore >= 80 ? "emerald" : matchScore >= 60 ? "blue" : "amber"} size="xs">
                    {matchScore}% Fit
                  </Badge>
                )}
              </div>
              <h2 data-testid="application-drawer-title" className="text-lg font-black tracking-tight text-slate-900 leading-snug">
                {jobTitle}
              </h2>
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-2">
                <span>{companyName}</span>
                {jobLocation && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span>{jobLocation}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {jobUrl && (
                <a
                  href={jobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition cursor-pointer"
                  title="View Original Job Post"
                >
                  <FiExternalLink className="text-base" />
                </a>
              )}
              <button
                onClick={onClose}
                data-testid="drawer-close-btn"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition cursor-pointer"
                title="Close Drawer"
              >
                <FiX className="text-lg" />
              </button>
            </div>
          </div>

          {/* Section Navigation Tabs */}
          <div className="flex items-center gap-1 pt-1 border-t border-slate-200/60 text-xs">
            <button
              onClick={() => setActiveSection("overview")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                activeSection === "overview"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              Overview & Fit
            </button>
            <button
              onClick={() => setActiveSection("cover_letter")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                activeSection === "cover_letter"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              Cover Letter {coverLetter && "✓"}
            </button>
            <button
              onClick={() => setActiveSection("screening")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                activeSection === "screening"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              Q&A Answers ({screeningAnswers.length})
            </button>
            <button
              onClick={() => setActiveSection("resume")}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                activeSection === "resume"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              Resume Fit
            </button>
          </div>
        </div>

        {/* Action Alerts */}
        {actionMessage && (
          <div
            className={`px-6 py-2.5 text-xs font-semibold flex items-center justify-between border-b ${
              actionMessage.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            <span>{actionMessage.text}</span>
            <button
              onClick={() => setActionMessage(null)}
              className="text-xs hover:underline cursor-pointer ml-2"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 bg-slate-100 rounded-2xl" />
              <div className="h-44 bg-slate-100 rounded-2xl" />
              <div className="h-32 bg-slate-100 rounded-2xl" />
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                <FiAlertCircle className="text-base shrink-0" /> Failed to Load Full Package
              </div>
              <p className="text-rose-700">{error}</p>
              <Button variant="outline" size="xs" onClick={loadPackage}>
                Retry
              </Button>
            </div>
          ) : (
            <>
              {/* SECTION: Overview & Fit */}
              {activeSection === "overview" && (
                <div className="space-y-5">
                  {/* Governance / Safety Notice */}
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-indigo-900 font-bold">
                      <FiShield className="text-indigo-600 text-sm shrink-0" />
                      Human Approval Gate Enforced
                    </div>
                    <p className="text-slate-600 leading-relaxed font-normal">
                      CareerForge strictly requires candidate sign-off before submission. Applications are never automatically dispatched to external portals without your explicit authorization.
                    </p>
                  </div>

                  {/* Fit & Match Reasoning */}
                  {whyMatches.length > 0 && (
                    <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-xs shadow-xs">
                      <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                        <FiTarget className="text-indigo-600" /> Match Analysis & Strengths
                      </h4>
                      <ul className="space-y-1.5 text-slate-700 pt-1">
                        {whyMatches.map((reason, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-indigo-600 font-bold shrink-0">•</span>
                            <span className="leading-relaxed">{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Skills Alignment Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 space-y-2">
                      <h5 className="font-bold text-emerald-900 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                        <FiCheckCircle className="text-emerald-600" /> Matched Skills ({matchedSkills.length})
                      </h5>
                      {matchedSkills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {matchedSkills.map((sk) => (
                            <span
                              key={sk}
                              className="rounded-lg bg-emerald-100/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 border border-emerald-200/60"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-500 italic text-[11px]">No explicit skills mapped.</p>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/70 space-y-2">
                      <h5 className="font-bold text-amber-900 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                        <FiAlertCircle className="text-amber-600" /> Missing Skills / Gaps ({missingSkills.length})
                      </h5>
                      {missingSkills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {missingSkills.map((sk) => (
                            <button
                              key={sk}
                              onClick={() => navigate(`/learning?skill=${encodeURIComponent(sk)}`)}
                              className="rounded-lg bg-amber-100/90 hover:bg-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-950 border border-amber-200 flex items-center gap-1 transition cursor-pointer"
                              title={`Bridge skill gap: Learn ${sk} in Learning Hub`}
                            >
                              {sk} <FiArrowRight className="text-[10px]" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-emerald-700 font-semibold text-[11px]">
                          Complete competency match! No missing skills detected.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Submission Audit Meta */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 space-y-2 text-xs">
                    <h5 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                      Application Lifecycle Audit
                    </h5>
                    <div className="grid grid-cols-2 gap-3 text-slate-600">
                      <div>
                        <span className="text-slate-400 block text-[10px] font-bold uppercase">Preparation Date</span>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {pkg?.createdAt ? new Date(pkg.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "Recently Prepared"}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] font-bold uppercase">Human Approval</span>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {isApproved ? "Approved & Verified" : "Awaiting Candidate Sign-off"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION: Tailored Cover Letter */}
              {activeSection === "cover_letter" && (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-bold text-slate-900 text-sm">
                      Tailored Cover Letter
                    </h4>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={handleDownloadPackageBundle}
                      >
                        <FiDownload className="mr-1" /> Export Bundle (.txt)
                      </Button>
                      {coverLetter && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={handleCopyCoverLetter}
                        >
                          {copiedCoverLetter ? (
                            <>
                              <FiCheck className="mr-1 text-emerald-600" /> Copied!
                            </>
                          ) : (
                            <>
                              <FiCopy className="mr-1" /> Copy Cover Letter
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  {coverLetter ? (
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap font-mono shadow-xs">
                      {coverLetter}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500 space-y-2">
                      <FiFileText className="text-2xl mx-auto text-slate-400" />
                      <p>No customized cover letter generated for this record.</p>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION: Screening Questions & Answers */}
              {activeSection === "screening" && (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm">
                      Application & Screening Answers
                    </h4>
                    <span className="text-slate-500 font-semibold text-[11px]">
                      {screeningAnswers.length} responses generated
                    </span>
                  </div>

                  {screeningAnswers.length > 0 ? (
                    <div className="space-y-3">
                      {screeningAnswers.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              <FiHelpCircle className="text-indigo-600 shrink-0" />
                              {item.question || `Question ${idx + 1}`}
                            </h5>
                            {item.confidence != null && (
                              <Badge tone="indigo" size="xs">
                                {Math.round(item.confidence * 100)}% Confidence
                              </Badge>
                            )}
                          </div>
                          <p className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100 font-normal">
                            {item.answer || "No response recorded."}
                          </p>
                          {item.source && (
                            <span className="text-[10px] text-slate-400 italic block">
                              Source: {item.source}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500 space-y-2">
                      <FiHelpCircle className="text-2xl mx-auto text-slate-400" />
                      <p>No screening questions required or captured for this listing.</p>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION: Resume Suggestions */}
              {activeSection === "resume" && (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Targeted Resume Tailoring
                      </h4>
                      <p className="text-slate-500 text-[11px]">
                        Download customized resume calibrated with verified competencies for this role.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={downloadingFormat === "pdf"}
                        onClick={() => handleDownloadTailoredResume("pdf")}
                      >
                        <FiDownload className="mr-1" />
                        {downloadingFormat === "pdf" ? "Exporting…" : "Download PDF"}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={downloadingFormat === "docx"}
                        onClick={() => handleDownloadTailoredResume("docx")}
                      >
                        <FiDownload className="mr-1" />
                        {downloadingFormat === "docx" ? "Exporting…" : "Download DOCX"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate("/resume-analyzer")}
                      >
                        Analyzer →
                      </Button>
                    </div>
                  </div>

                  {resumeSuggestions.length > 0 ? (
                    <div className="space-y-2.5">
                      {resumeSuggestions.map((sug, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs flex items-start gap-2.5"
                        >
                          <FiAward className="text-indigo-600 mt-0.5 shrink-0 text-sm" />
                          <div className="space-y-1">
                            <p className="text-slate-800 font-semibold leading-relaxed">
                              {typeof sug === "string" ? sug : sug.suggestion || sug.text || JSON.stringify(sug)}
                            </p>
                            {sug.impact && (
                              <span className="text-[10px] text-emerald-700 font-bold block">
                                Impact: {sug.impact}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500 space-y-2">
                      <FiAward className="text-2xl mx-auto text-slate-400" />
                      <p>Your current resume aligns well with this job specification.</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="p-5 border-t border-slate-200/80 bg-white space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {/* Quick Status Stage Dropdown */}
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-600 text-[11px] uppercase tracking-wider">
                Stage:
              </span>
              <select
                value={currentStatus}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={actionLoading}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none hover:border-slate-300 focus:border-indigo-500 cursor-pointer"
              >
                <option value="ready_for_review">Ready for Review</option>
                <option value="approved">Approved</option>
                <option value="submitted">Submitted</option>
                <option value="interview">Interview</option>
                <option value="offer">Offer</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleDelete}
                disabled={actionLoading}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                title="Delete Application"
              >
                <FiTrash2 className="text-sm" />
              </button>

              {canApprove && (
                <Button
                  variant="primary"
                  size="sm"
                  data-testid="drawer-approve-btn"
                  onClick={handleApprove}
                  disabled={actionLoading}
                >
                  <FiCheckCircle className="mr-1.5" />
                  {actionLoading ? "Approving..." : "Approve Application"}
                </Button>
              )}

              {canSubmit && (
                <Button
                  variant="primary"
                  size="sm"
                  data-testid="drawer-submit-btn"
                  onClick={handleSubmit}
                  disabled={actionLoading}
                >
                  <FiSend className="mr-1.5" />
                  {actionLoading ? "Submitting..." : "Submit Application"}
                </Button>
              )}

              {isSubmitted && (
                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <FiCheck className="text-sm" /> Submitted to Tracker
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(appDrawerNode, document.body) : appDrawerNode;
}

export default ApplicationDetailDrawer;
