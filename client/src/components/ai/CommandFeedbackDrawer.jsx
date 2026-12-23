import { useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
} from "../ui/DesignSystem";
import {
  FiZap,
  FiCheckCircle,
  FiArrowRight,
  FiBriefcase,
  FiBookOpen,
  FiAward,
  FiFileText,
  FiX,
  FiSliders,
  FiCompass,
  FiGlobe,
  FiTrendingUp,
  FiCode,
  FiMic,
  FiExternalLink,
} from "react-icons/fi";
import ResearchResultsCard from "./AIAssistant/ResearchResultsCard";
import SkillComparisonCard from "./AIAssistant/SkillComparisonCard";

export function CommandFeedbackDrawer({ executionState, onDismiss }) {
  const navigate = useNavigate();

  if (!executionState || executionState.step === "idle") {
    return null;
  }

  const {
    step, // 'understanding' | 'executing' | 'completed' | 'error'
    query,
    result,
  } = executionState;

  const filters = result?.filters;
  const jobs = result?.data?.jobs || [];
  const pendingCount = result?.data?.pendingCount || 0;
  const research = result?.data?.research;
  const matchData = result?.data?.matchData || result?.data?.stepResults?.find((s) => s.tool === "job_matching")?.data;
  const confidence = typeof result?.confidence === "number" ? Math.round(result.confidence * 100) : 95;
  const toolsUsed = Array.isArray(result?.toolsUsed) ? result.toolsUsed : [];

  return (
    <div className="rounded-2xl border border-indigo-200/90 bg-gradient-to-b from-white via-indigo-50/20 to-white p-5 md:p-6 shadow-lg shadow-indigo-950/5 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
      {/* Header with intent, agent, and close button */}
      <div className="flex items-center justify-between gap-3 border-b border-indigo-100/70 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white text-xs shadow-xs">
            <FiZap />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-indigo-700">
                {result?.agentName || "CareerForge AI"}
              </span>
              <Badge tone={step === "completed" ? "emerald" : step === "error" ? "rose" : "indigo"} size="xs">
                {step === "understanding" && "Understanding..."}
                {step === "executing" && "Executing..."}
                {step === "completed" && "Completed"}
                {step === "error" && "Notice"}
              </Badge>
              {step === "completed" && (
                <Badge tone="slate" size="xs">
                  {confidence}% Confidence
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium italic truncate max-w-md">
              &ldquo;{query}&rdquo;
            </p>
          </div>
        </div>

        <button
          onClick={onDismiss}
          className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          title="Dismiss result"
        >
          <FiX className="text-base" />
        </button>
      </div>

      {/* Progressive Step Message */}
      {result?.statusMessage && (
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
          {step !== "completed" && step !== "error" && (
            <span className="h-2 w-2 rounded-full bg-indigo-600 animate-ping shrink-0" />
          )}
          {step === "completed" && (
            <FiCheckCircle className="text-emerald-600 text-sm shrink-0" />
          )}
          <span>{result.statusMessage}</span>
        </div>
      )}

      {/* Interpreted Filters Display (For Job Queries) */}
      {filters && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <FiSliders className="text-indigo-600" /> Filters Applied
            </span>
            <span className="text-[11px] text-slate-400">Interpreted from prompt</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {filters.role && (
              <div className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-800 text-xs font-semibold flex items-center gap-1">
                <span className="text-indigo-500 font-normal">Role:</span> {filters.role}
              </div>
            )}
            {filters.experience && filters.experience !== "Any" && (
              <div className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200/70 text-purple-800 text-xs font-semibold flex items-center gap-1">
                <span className="text-purple-500 font-normal">Experience:</span> {filters.experience}
              </div>
            )}
            {filters.location && (
              <div className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-800 text-xs font-semibold flex items-center gap-1">
                <span className="text-emerald-500 font-normal">Location:</span> {filters.location}
              </div>
            )}
            {filters.salary && filters.salary !== "Competitive" && (
              <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-900 text-xs font-semibold flex items-center gap-1">
                <span className="text-amber-600 font-normal">Salary:</span> {filters.salary}
              </div>
            )}
            {filters.minMatch && (
              <div className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-800 text-xs font-semibold flex items-center gap-1">
                <span className="text-teal-500 font-normal">Min Match:</span> {filters.minMatch}%+
              </div>
            )}
            {(filters.skills || []).map((sk) => (
              <div
                key={sk}
                className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold"
              >
                {sk}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Result Card */}
      <div className="rounded-xl border border-indigo-100 bg-white p-4 space-y-3 shadow-2xs">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              {result?.intent === "ui_navigation" && <FiCompass className="text-indigo-600" />}
              {result?.intent === "external_page_open" && <FiExternalLink className="text-indigo-600" />}
              {result?.intent === "sidebar_preference" && <FiSliders className="text-emerald-600" />}
              {result?.intent === "job_search" && <FiBriefcase className="text-indigo-600" />}
              {result?.intent === "career_research" && <FiGlobe className="text-blue-600" />}
              {result?.intent === "compound_search_and_research" && <FiGlobe className="text-blue-600" />}
              {result?.intent === "compound_search_and_skill_gap" && <FiTrendingUp className="text-emerald-600" />}
              {result?.intent === "profile_aware_research" && <FiCompass className="text-purple-600" />}
              {result?.intent === "market_skill_comparison" && <FiTrendingUp className="text-purple-600" />}
              {result?.intent === "job_apply" && <FiCheckCircle className="text-emerald-600" />}
              {result?.intent === "job_prepare" && <FiCheckCircle className="text-amber-600" />}
              {result?.intent === "learning" && <FiBookOpen className="text-indigo-600" />}
              {result?.intent === "practice" && <FiCode className="text-purple-600" />}
              {result?.intent === "interview" && <FiAward className="text-blue-600" />}
              {result?.intent === "communication" && <FiMic className="text-pink-600" />}
              {result?.intent === "resume" && <FiFileText className="text-amber-600" />}
              <span>{result?.title || "Command Outcome"}</span>
            </h4>
          </div>

          <p className="text-xs md:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {result?.summary}
          </p>
        </div>

        {/* Tools executed tag list */}
        {toolsUsed.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Tools:
            </span>
            {toolsUsed.map((toolName) => (
              <span
                key={toolName}
                className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700"
              >
                {toolName}
              </span>
            ))}
          </div>
        )}

        {/* Research Results Card */}
        {research && (
          <ResearchResultsCard research={research} />
        )}

        {/* Skill Comparison Card */}
        {matchData && (
          <SkillComparisonCard matchData={matchData} />
        )}

        {/* Jobs Preview if job_search intent */}
        {jobs.length > 0 && (
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Live Opportunities ({jobs.length})
              </p>
              <span className="text-[10px] font-semibold text-indigo-600">Adzuna Verified</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {jobs.slice(0, 4).map((j, idx) => (
                <div
                  key={j.id || idx}
                  className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-indigo-300 transition-all flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-slate-900 truncate">{j.title}</p>
                    <p className="text-slate-500 truncate">
                      {j.company} • {j.location}
                    </p>
                  </div>
                  {j.redirectUrl ? (
                    <a
                      href={j.redirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-800 p-1 shrink-0 flex items-center gap-1 font-semibold text-[11px]"
                      title="Open job listing"
                    >
                      <span>View</span>
                      <FiExternalLink className="text-[10px]" />
                    </a>
                  ) : j.matchPercentage ? (
                    <Badge tone="emerald" size="xs">
                      {j.matchPercentage}% Match
                    </Badge>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Application Package Preview if job_prepare intent */}
        {result?.intent === "job_prepare" && result?.data?.job && (
          <div className="p-3.5 rounded-xl border border-indigo-100 bg-indigo-50/40 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900 text-sm">
                  {result.data.job.title || result.data.job.role}
                </p>
                <p className="text-slate-600 font-medium">
                  {result.data.job.company} • {result.data.job.location || "Remote"}
                </p>
              </div>
              {result.data.job.matchScore != null ? (
                <Badge tone="emerald" size="xs">
                  {result.data.job.matchScore}% Match
                </Badge>
              ) : (
                <Badge tone="slate" size="xs">
                  Match unavailable
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-[11px]">
              <FiCheckCircle className="text-amber-600" /> Human Review Required: External submission blocked until your review and approval.
            </div>
          </div>
        )}

        {/* Pending Applications count alert if job_apply */}
        {result?.intent === "job_apply" && pendingCount > 0 && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span>
              <strong>{pendingCount} applications</strong> are prepared and awaiting your explicit approval.
            </span>
            <Badge tone="amber" size="xs">Approval Required</Badge>
          </div>
        )}

        {/* Action Button */}
        {result?.action && (
          <div className="pt-2 flex justify-end">
            <Button
              variant="gradient"
              size="sm"
              onClick={() => {
                if (result.action.url) {
                  window.open(result.action.url, "_blank", "noopener,noreferrer");
                } else if (result.action.route) {
                  navigate(result.action.route);
                }
              }}
            >
              <span>{result.action.label}</span>
              {result.action.url ? <FiExternalLink className="text-xs" /> : <FiArrowRight />}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default CommandFeedbackDrawer;
