import { useNavigate } from "react-router-dom";
import { Card, Badge } from "../ui/DesignSystem";
import {
  FiActivity,
  FiFileText,
  FiBriefcase,
  FiBookOpen,
  FiAward,
  FiCpu,
  FiArrowRight,
  FiCode,
  FiMessageSquare,
  FiSend,
  FiUserCheck,
  FiClock,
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

function getEventMeta(type = "") {
  const t = String(type).toLowerCase();
  if (t.includes("automation") || t.includes("workflow") || t.includes("task")) {
    return { icon: FiCpu, color: "text-violet-600 bg-violet-50", badgeTone: "purple", label: "Automation" };
  }
  if (t.includes("resume")) {
    return { icon: FiFileText, color: "text-purple-600 bg-purple-50", badgeTone: "purple", label: "Resume" };
  }
  if (t.includes("application")) {
    return { icon: FiSend, color: "text-emerald-600 bg-emerald-50", badgeTone: "emerald", label: "Application" };
  }
  if (t.includes("job") || t.includes("match")) {
    return { icon: FiBriefcase, color: "text-blue-600 bg-blue-50", badgeTone: "blue", label: "Job Match" };
  }
  if (t.includes("profile") || t.includes("evidence")) {
    return { icon: FiUserCheck, color: "text-teal-600 bg-teal-50", badgeTone: "emerald", label: "Profile" };
  }
  if (t.includes("learn") || t.includes("course") || t.includes("video")) {
    return { icon: FiBookOpen, color: "text-indigo-600 bg-indigo-50", badgeTone: "indigo", label: "Learning" };
  }
  if (t.includes("interview")) {
    return { icon: FiAward, color: "text-emerald-600 bg-emerald-50", badgeTone: "emerald", label: "Interview" };
  }
  if (t.includes("practice") || t.includes("coding") || t.includes("algorithm")) {
    return { icon: FiCode, color: "text-amber-600 bg-amber-50", badgeTone: "amber", label: "Coding" };
  }
  if (t.includes("comm") || t.includes("fluency") || t.includes("english")) {
    return { icon: FiMessageSquare, color: "text-cyan-600 bg-cyan-50", badgeTone: "blue", label: "Speech" };
  }
  return { icon: FiActivity, color: "text-slate-600 bg-slate-50", badgeTone: "slate", label: "Career Event" };
}

export function UnifiedActivityFeed({ activities = [] }) {
  const navigate = useNavigate();

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-bold">
            <FiActivity className="text-base" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900 leading-tight">
              Recent Career Activity
            </h3>
            <p className="text-xs text-slate-500">
              Chronological log of verified events, drills & workflow triggers
            </p>
          </div>
        </div>

        <Badge tone="slate" size="xs">
          {activities.length} Recorded
        </Badge>
      </div>

      {/* Activity List */}
      {activities.length > 0 ? (
        <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {activities.slice(0, 6).map((item, index) => {
            const meta = getEventMeta(item.type);
            const Icon = meta.icon;

            return (
              <div key={item.id || item._id || index} className="relative group text-xs">
                {/* Timeline node icon */}
                <div
                  className={`absolute -left-6 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-2xs ${meta.color}`}
                >
                  <Icon className="text-[9px]" />
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 leading-snug">
                        {item.title || item.action || "Career Action"}
                      </span>
                      <Badge tone={meta.badgeTone} size="xs">
                        {meta.label}
                      </Badge>
                    </div>

                    {item.detail && (
                      <p className="text-[11px] text-slate-500 leading-relaxed truncate">
                        {item.detail}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pt-0.5">
                    <span className="text-[10px] text-slate-400 whitespace-nowrap flex items-center gap-0.5">
                      <FiClock className="text-[9px]" />
                      {formatRelativeTime(item.timestamp || item.createdAt)}
                    </span>
                    {item.route && (
                      <button
                        onClick={() => navigate(item.route)}
                        className="text-indigo-600 hover:text-indigo-800 cursor-pointer p-0.5"
                        title="View item"
                      >
                        <FiArrowRight className="text-xs" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-slate-50/70 border border-dashed border-slate-200 p-6 text-center space-y-2">
          <FiActivity className="text-2xl text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-700">No activity recorded yet</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Take a practice session, scan your resume, or trigger a career search to record activity.
          </p>
          <button
            onClick={() => navigate("/practice")}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            Start First Practice Session
          </button>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
        <span className="text-slate-400 text-[11px]">
          Multi-agent event stream
        </span>

        <button
          onClick={() => navigate("/command-center")}
          className="text-indigo-600 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
        >
          <span>Command Center</span>
          <FiArrowRight className="text-xs" />
        </button>
      </div>
    </Card>
  );
}

export default UnifiedActivityFeed;
