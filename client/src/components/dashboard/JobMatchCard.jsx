import { useNavigate } from "react-router-dom";
import { Card, Badge, SkillChip, Button, ProgressRing } from "../ui/DesignSystem";
import { FiTarget, FiArrowRight, FiCheckCircle, FiAlertCircle, FiBriefcase } from "react-icons/fi";

export function JobMatchCard({ roleFit = {}, targetRole = null }) {
  const navigate = useNavigate();

  const score = roleFit?.score ?? null;
  const isCalibrating = score === null;
  const matchedSkills = roleFit?.matchedSkills || [];
  const missingSkills = roleFit?.missingSkills || [];

  const getStatusBadge = () => {
    if (isCalibrating) {
      return { label: "Calibrating", tone: "amber" };
    }
    if (score >= 75) {
      return { label: "Strong Fit", tone: "emerald" };
    }
    if (score >= 50) {
      return { label: "Moderate Fit", tone: "blue" };
    }
    return { label: "Developing", tone: "purple" };
  };

  const statusBadge = getStatusBadge();

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 font-bold">
            <FiTarget className="text-lg" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Job Matching & Alignment</h3>
            <p className="text-xs text-slate-500">
              {targetRole ? `Benchmarked against ${targetRole}` : "Configure target role to calculate fit"}
            </p>
          </div>
        </div>

        <Badge tone={statusBadge.tone} size="xs">
          {statusBadge.label}
        </Badge>
      </div>

      {/* Main Fit Indicator */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center bg-slate-50/70 p-4 rounded-xl border border-slate-200/60">
        <div className="flex items-center justify-center sm:justify-start gap-3">
          <ProgressRing
            progress={isCalibrating ? 0 : score}
            size={58}
            strokeWidth={5}
            tone={score >= 70 ? "emerald" : score >= 50 ? "indigo" : "amber"}
          >
            <span className="text-xs font-black text-slate-900">
              {isCalibrating ? "--" : `${score}%`}
            </span>
          </ProgressRing>
          <div>
            <p className="text-xs font-bold text-slate-900">
              {isCalibrating ? "Awaiting Data" : `${score}% Alignment`}
            </p>
            <p className="text-[11px] text-slate-500">
              {isCalibrating ? "Complete profile or scan resume" : "Direct role suitability"}
            </p>
          </div>
        </div>

        <div className="sm:col-span-2 flex flex-col justify-center space-y-1 sm:border-l sm:border-slate-200/80 sm:pl-4 text-center sm:text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Target Direction
          </span>
          <p className="text-sm font-bold text-slate-800 truncate">
            {targetRole || "Role Not Specified"}
          </p>
          <p className="text-[11px] text-slate-500">
            {matchedSkills.length} verified requirement{matchedSkills.length === 1 ? "" : "s"} satisfied • {missingSkills.length} gap{missingSkills.length === 1 ? "" : "s"} remaining
          </p>
        </div>
      </div>

      {/* Skills breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {/* Matched Skills */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <FiCheckCircle className="text-emerald-500 text-xs" />
              Matched Requirements ({matchedSkills.length})
            </span>
          </div>

          {matchedSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {matchedSkills.slice(0, 6).map((skill) => (
                <SkillChip key={skill} skill={skill} tone="emerald" size="sm" />
              ))}
              {matchedSkills.length > 6 && (
                <span className="text-[10px] text-slate-400 self-center font-semibold">
                  +{matchedSkills.length - 6} more
                </span>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-1">
              No matching skills indexed yet.
            </p>
          )}
        </div>

        {/* Missing Skills */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <FiAlertCircle className="text-amber-500 text-xs" />
              Key Skill Gaps ({missingSkills.length})
            </span>
          </div>

          {missingSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {missingSkills.slice(0, 6).map((skill) => (
                <SkillChip key={skill} skill={skill} tone="amber" size="sm" />
              ))}
              {missingSkills.length > 6 && (
                <span className="text-[10px] text-slate-400 self-center font-semibold">
                  +{missingSkills.length - 6} more
                </span>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-1">
              No active skill deficits detected.
            </p>
          )}
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
        <button
          onClick={() => navigate("/profile")}
          className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
        >
          Edit Target Role
        </button>

        <Button
          variant="secondary"
          size="xs"
          onClick={() => navigate("/jobs")}
          className="gap-1 font-bold text-indigo-600 hover:text-indigo-700"
        >
          <FiBriefcase className="text-xs" />
          <span>Explore Recommended Jobs</span>
          <FiArrowRight className="text-xs" />
        </Button>
      </div>
    </Card>
  );
}

export default JobMatchCard;

