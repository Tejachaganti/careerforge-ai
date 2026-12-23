import { useNavigate } from "react-router-dom";
import { FiTarget, FiArrowRight } from "react-icons/fi";

export function CareerSnapshotMinimal({
  targetRole,
  readinessScore,
  isCalibrating,
  jobMatchesCount,
  applicationsCount,
}) {
  const navigate = useNavigate();

  const roleText = targetRole || "Target Role: Not Configured";
  const readinessText = isCalibrating || readinessScore == null
    ? "Not assessed"
    : `${readinessScore}%`;

  const matchesText = jobMatchesCount != null && jobMatchesCount > 0
    ? `${jobMatchesCount} Job Matches`
    : "Job Matches Available";

  const appsText = applicationsCount != null
    ? `${applicationsCount} Application${applicationsCount === 1 ? "" : "s"} Tracked`
    : "Applications";

  return (
    <div className="max-w-2xl mx-auto w-full rounded-2xl bg-white/90 border border-slate-200/80 p-5 shadow-xs backdrop-blur-xs transition-all hover:border-slate-300">
      {/* Top Row: Target Role & Readiness Score */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <FiTarget className="text-indigo-600 text-xs shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-900 truncate">
              {roleText}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">
            Career Readiness Index
          </p>
        </div>

        <div className="text-right">
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            {readinessText}
          </span>
          <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">
            {isCalibrating ? "Awaiting Data" : "Evaluated"}
          </span>
        </div>
      </div>

      {/* Bottom Row: Inline Metrics */}
      <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-xs text-slate-600">
        <div className="flex items-center gap-2 font-medium">
          <span className="font-bold text-slate-800">{matchesText}</span>
          <span className="text-slate-300">·</span>
          <span>{appsText}</span>
        </div>

        <button
          onClick={() => navigate("/job-tracker")}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer transition-colors"
        >
          <span>View Jobs</span>
          <FiArrowRight className="text-[11px]" />
        </button>
      </div>
    </div>
  );
}

export default CareerSnapshotMinimal;

