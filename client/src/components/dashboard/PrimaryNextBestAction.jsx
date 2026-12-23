import { useNavigate } from "react-router-dom";
import { FiZap, FiArrowRight } from "react-icons/fi";
import { Badge } from "../ui/DesignSystem";

export function PrimaryNextBestAction({ snapshot }) {
  const navigate = useNavigate();

  // Resolve ONE primary action from real backend intelligence
  let primaryAction = null;

  if (snapshot?.nextBestAction?.title) {
    primaryAction = {
      title: snapshot.nextBestAction.title,
      reason: snapshot.nextBestAction.reason || "Recommended next step based on real-time career intelligence.",
      actionText: snapshot.nextBestAction.action || "Start",
      priority: snapshot.nextBestAction.priority || "high",
      route: snapshot.nextBestAction.route || "/career-roadmap",
    };
  } else if (Array.isArray(snapshot?.topPriorities) && snapshot.topPriorities[0]?.title) {
    const p = snapshot.topPriorities[0];
    primaryAction = {
      title: p.title,
      reason: p.reason || "High priority career milestone.",
      actionText: p.action || "Start",
      priority: p.priority || "medium",
      route: p.route || "/analytics",
    };
  } else if (Array.isArray(snapshot?.skillGap?.topGaps) && snapshot.skillGap.topGaps[0]?.skill) {
    const gap = snapshot.skillGap.topGaps[0];
    primaryAction = {
      title: `Improve verified evidence in ${gap.skill}`,
      reason: gap.reason || `Target role employer requirement identified for ${snapshot?.targetRole || "target role"}.`,
      actionText: "Practice",
      priority: gap.priority === "HIGH" ? "high" : "medium",
      route: `/learning?skill=${encodeURIComponent(gap.skill)}`,
    };
  }

  if (!primaryAction) {
    return (
      <div className="max-w-2xl mx-auto w-full rounded-2xl bg-white/80 border border-slate-200/70 p-5 text-center space-y-1 backdrop-blur-xs">
        <p className="text-xs font-bold text-slate-800">Your profile and skills are in sync</p>
        <p className="text-xs text-slate-500">
          Explore job matches or start an interview drill to generate your next action.
        </p>
      </div>
    );
  }

  const normPriority = String(primaryAction.priority).toLowerCase();
  const priorityTone = normPriority === "critical" ? "rose" : normPriority === "high" ? "amber" : "indigo";

  return (
    <div className="max-w-2xl mx-auto w-full rounded-2xl bg-gradient-to-r from-indigo-50/40 via-white to-white border border-indigo-100/90 p-5 md:p-6 shadow-xs backdrop-blur-xs space-y-3 transition-all hover:border-indigo-200">
      {/* Header Label & Urgency */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 flex items-center gap-1.5">
          <FiZap className="text-amber-500 text-xs" />
          Next Best Action
        </span>
        <Badge tone={priorityTone} size="xs">
          {normPriority === "critical" ? "Critical Priority" : normPriority === "high" ? "High Impact" : "Recommended"}
        </Badge>
      </div>

      {/* Action Title & Reason */}
      <div className="space-y-1">
        <h3 className="text-base font-bold text-slate-900 leading-snug">
          {primaryAction.title}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {primaryAction.reason}
        </p>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
        <button
          onClick={() => navigate("/career-roadmap")}
          className="text-[11px] font-semibold text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
        >
          View more in Roadmap →
        </button>

        <button
          onClick={() => navigate(primaryAction.route)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-indigo-950 text-white font-bold text-xs shadow-xs transition-all cursor-pointer hover:shadow-sm"
        >
          <span>{primaryAction.actionText || "Start"}</span>
          <FiArrowRight className="text-xs" />
        </button>
      </div>
    </div>
  );
}

export default PrimaryNextBestAction;

