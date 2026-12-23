import { useNavigate } from "react-router-dom";
import {
  FiZap,
  FiArrowRight,
  FiTrendingUp,
  FiClock,
  FiCheckCircle,
} from "react-icons/fi";
import { Badge, Button } from "../ui/DesignSystem";

export function NextBestActionsSection({ snapshot }) {
  const navigate = useNavigate();

  // Extract real actions from backend snapshot
  const rawActions = [];

  // 1. Primary Next Best Action from intelligence engine
  if (snapshot?.nextBestAction?.title) {
    rawActions.push({
      id: "primary-nba",
      title: snapshot.nextBestAction.title,
      whyItMatters: snapshot.nextBestAction.reason || "High-impact opportunity to increase your career readiness score.",
      supportingSignal: snapshot.nextBestAction.expectedOutcome || "Target Role Optimization",
      urgency: snapshot.nextBestAction.priority || "high",
      estimatedEffort: "15-30 mins",
      actionText: snapshot.nextBestAction.action || "Take Action",
      route: snapshot.nextBestAction.route || "/career-roadmap",
      isPrimary: true,
    });
  }

  // 2. Top Priorities from cross-agent intelligence
  if (Array.isArray(snapshot?.topPriorities)) {
    snapshot.topPriorities.forEach((p, idx) => {
      if (p?.title && !rawActions.some((a) => a.title === p.title)) {
        rawActions.push({
          id: `top-priority-${idx}`,
          title: p.title,
          whyItMatters: p.reason || "Strengthens verified profile evidence against employer standards.",
          supportingSignal: p.module ? `Agent: ${p.module}` : "System Priority",
          urgency: p.priority || "medium",
          estimatedEffort: "20 mins",
          actionText: p.action || "Review",
          route: p.route || "/analytics",
        });
      }
    });
  }

  // 3. High-impact skill gaps from real market data
  if (Array.isArray(snapshot?.skillGap?.topGaps)) {
    snapshot.skillGap.topGaps.slice(0, 2).forEach((gap, idx) => {
      if (gap?.skill && !rawActions.some((a) => a.title.includes(gap.skill))) {
        rawActions.push({
          id: `skill-gap-${idx}`,
          title: `Acquire practical evidence in ${gap.skill}`,
          whyItMatters: gap.reason || `Direct skill requirement identified in market listings for ${snapshot?.targetRole || "target role"}.`,
          supportingSignal: `Skill Gap · ${gap.priority || "HIGH"} Priority`,
          urgency: gap.priority === "HIGH" ? "high" : "medium",
          estimatedEffort: "30-45 mins",
          actionText: gap.action || `Practice ${gap.skill}`,
          route: `/learning?skill=${encodeURIComponent(gap.skill)}`,
        });
      }
    });
  }

  // Limit to top 3 actions for clean information hierarchy
  const actionsToDisplay = rawActions.slice(0, 3);

  const getUrgencyBadge = (urgency) => {
    const norm = String(urgency).toLowerCase();
    if (norm === "critical") return <Badge tone="rose" size="xs">Critical Urgency</Badge>;
    if (norm === "high") return <Badge tone="amber" size="xs">High Impact</Badge>;
    return <Badge tone="indigo" size="xs">Recommended</Badge>;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-600 text-xs font-black">
            <FiZap />
          </span>
          <h3 className="text-sm md:text-base font-black uppercase tracking-wider text-slate-900">
            Next Best Actions
          </h3>
        </div>
        <span className="text-xs text-slate-500 font-medium">
          Calibrated from live career signals
        </span>
      </div>

      {actionsToDisplay.length === 0 ? (
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 text-center space-y-2">
          <FiCheckCircle className="text-3xl text-emerald-500 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800">All Recommended Actions Completed</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Your profile and verified skill signals are currently in sync. Explore new job matches or start an interview practice session.
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate("/practice")}>
              Practice Skills
            </Button>
            <Button size="sm" variant="primary" onClick={() => navigate("/job-tracker")}>
              Browse Job Market
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {actionsToDisplay.map((act) => (
            <div
              key={act.id}
              className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4 ${
                act.isPrimary
                  ? "bg-gradient-to-b from-indigo-50/70 via-white to-white border-indigo-200 shadow-sm"
                  : "bg-white border-slate-200/80 hover:border-slate-300 shadow-xs"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  {getUrgencyBadge(act.urgency)}
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <FiClock className="text-slate-400 text-xs" />
                    {act.estimatedEffort}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                  {act.title}
                </h4>

                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {act.whyItMatters}
                </p>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 truncate">
                  <FiTrendingUp className="text-indigo-500 shrink-0" />
                  <span className="truncate">{act.supportingSignal}</span>
                </div>

                <Button
                  variant={act.isPrimary ? "primary" : "secondary"}
                  size="sm"
                  className="w-full justify-between"
                  onClick={() => navigate(act.route)}
                >
                  <span className="truncate">{act.actionText}</span>
                  <FiArrowRight className="shrink-0 text-xs" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default NextBestActionsSection;
