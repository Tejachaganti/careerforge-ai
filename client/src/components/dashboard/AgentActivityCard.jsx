import { useNavigate } from "react-router-dom";
import { Card, Badge } from "../ui/DesignSystem";
import {
  FiActivity,
  FiArrowRight,
  FiCpu,
  FiFileText,
  FiBriefcase,
  FiTarget,
  FiBookOpen,
  FiShield,
  FiAward,
} from "react-icons/fi";

function formatRelativeTime(timestamp) {
  if (!timestamp) return "Recently";
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    if (diffInSeconds < 60) return "Just now";
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "Recently";
  }
}

function getAgentMeta(agentName = "") {
  const name = String(agentName).toLowerCase();
  if (name.includes("resume")) {
    return { icon: FiFileText, color: "text-purple-600 bg-purple-50", label: "Resume Agent" };
  }
  if (name.includes("match") || name.includes("matching")) {
    return { icon: FiTarget, color: "text-indigo-600 bg-indigo-50", label: "Job Matching Agent" };
  }
  if (name.includes("job") || name.includes("search")) {
    return { icon: FiBriefcase, color: "text-blue-600 bg-blue-50", label: "Jobs Agent" };
  }
  if (name.includes("application")) {
    return { icon: FiShield, color: "text-emerald-600 bg-emerald-50", label: "Application Agent" };
  }
  if (name.includes("learn") || name.includes("tutor")) {
    return { icon: FiBookOpen, color: "text-amber-600 bg-amber-50", label: "Learning Agent" };
  }
  if (name.includes("interview")) {
    return { icon: FiAward, color: "text-rose-600 bg-rose-50", label: "Interview Agent" };
  }
  return { icon: FiCpu, color: "text-slate-600 bg-slate-50", label: "Career Agent" };
}

export function AgentActivityCard({ activities = [] }) {
  const navigate = useNavigate();

  return (
    <Card variant="default" className="p-5 space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 text-xs">
            <FiActivity />
          </span>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Multi-Agent Activity
          </h4>
        </div>

        <button
          onClick={() => navigate("/agent-activity")}
          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
        >
          <span>All Events</span>
          <FiArrowRight />
        </button>
      </div>

      {activities.length > 0 ? (
        <div className="space-y-3">
          {activities.slice(0, 4).map((act, index) => {
            const meta = getAgentMeta(act.agent || act.agentName || act.type);
            const Icon = meta.icon;

            return (
              <div key={act.id || act._id || index} className="flex items-start gap-3 text-xs">
                <div className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 text-sm ${meta.color}`}>
                  <Icon />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-slate-800 truncate text-[11px]">
                      {meta.label}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {formatRelativeTime(act.timestamp || act.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {act.action || act.description || act.title || "Executed specialized agent task"}
                  </p>
                  {act.status && (
                    <Badge tone={act.status === "completed" ? "emerald" : act.status === "awaiting_approval" ? "amber" : "slate"} size="xs">
                      {act.status}
                    </Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-4 space-y-1">
          <p className="text-xs font-semibold text-slate-600">No agent actions recorded</p>
          <p className="text-[11px] text-slate-400">
            Run an analysis, practice session, or autonomous workflow to view live events.
          </p>
        </div>
      )}
    </Card>
  );
}

