import { useNavigate } from "react-router-dom";
import { Card, Button } from "../ui/DesignSystem";
import {
  FiBriefcase,
  FiArrowRight,
  FiBookmark,
  FiFileText,
  FiCheckCircle,
  FiSend,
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
    const diffInDays = Math.floor(diffInDays / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "Recently";
  }
}

export function ApplicationFunnelCard({ applications = {}, jobs = [] }) {
  const navigate = useNavigate();

  const funnel = applications.funnel || {
    saved: jobs.filter((j) => j.status === "Saved").length,
    readyForReview: 0,
    approved: 0,
    submitted: applications.submitted ?? jobs.filter((j) => j.status === "Applied").length,
    interviewing: jobs.filter((j) => j.status === "Interview").length,
    offered: jobs.filter((j) => j.status === "Offer").length,
    rejected: jobs.filter((j) => j.status === "Rejected").length,
  };

  const total = applications.total ?? jobs.length;
  const active = applications.active ?? (funnel.submitted + funnel.interviewing);
  const interviews = funnel.interviewing;
  const offers = funnel.offered;
  const responseRate = total > 0 ? Math.round(((interviews + offers) / Math.max(1, funnel.submitted || total)) * 100) : 0;

  const funnelStages = [
    { label: "Saved", count: funnel.saved, icon: FiBookmark, color: "text-purple-600 bg-purple-50" },
    { label: "Review", count: funnel.readyForReview, icon: FiFileText, color: "text-amber-600 bg-amber-50" },
    { label: "Approved", count: funnel.approved, icon: FiCheckCircle, color: "text-blue-600 bg-blue-50" },
    { label: "Submitted", count: funnel.submitted, icon: FiSend, color: "text-indigo-600 bg-indigo-50" },
    { label: "Interviewing", count: funnel.interviewing, icon: FiBriefcase, color: "text-violet-600 bg-violet-50" },
    { label: "Offers", count: funnel.offered, icon: FiAward, color: "text-emerald-600 bg-emerald-50" },
  ];

  const statusColors = {
    Applied: "bg-blue-50 text-blue-700 border-blue-200",
    Interview: "bg-amber-50 text-amber-800 border-amber-200",
    Offer: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Saved: "bg-purple-50 text-purple-700 border-purple-200",
    Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  };

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-xs font-bold">
              <FiBriefcase />
            </span>
            <h3 className="text-base font-bold text-slate-900">
              Application Pipeline & Funnel
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Real-time pipeline tracking across every application stage
          </p>
        </div>

        <button
          onClick={() => navigate("/job-tracker")}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
        >
          <span>View Job Tracker</span>
          <FiArrowRight />
        </button>
      </div>

      {/* Visual Pipeline Funnel Steps */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
        {funnelStages.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.label}
              className="relative p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 text-center space-y-1 group hover:border-indigo-300 transition-colors"
            >
              <div className={`h-6 w-6 rounded-md ${stage.color} flex items-center justify-center mx-auto text-xs font-bold`}>
                <Icon />
              </div>
              <p className="text-base font-extrabold text-slate-900">{stage.count}</p>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block truncate">
                {stage.label}
              </span>
              {idx < funnelStages.length - 1 && (
                <div className="hidden sm:block absolute -right-2 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none z-10 text-[10px]">
                  →
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pipeline Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 text-center text-xs">
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase">Total Tracked</span>
          <p className="font-extrabold text-slate-900 text-sm">{total}</p>
        </div>
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase">Active In Flight</span>
          <p className="font-extrabold text-indigo-600 text-sm">{active}</p>
        </div>
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase">Interviews</span>
          <p className="font-extrabold text-purple-600 text-sm">{interviews}</p>
        </div>
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase">Response Rate</span>
          <p className="font-extrabold text-emerald-600 text-sm">{responseRate}%</p>
        </div>
      </div>

      {/* Recent Applications List */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
          Recent Applications
        </span>

        {jobs.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {jobs.slice(0, 3).map((job) => {
              const companyName = job.company || "Company";
              const initial = companyName.charAt(0).toUpperCase();
              const roleName = job.role || job.title || "Target Role";
              const status = job.status || "Applied";

              return (
                <div
                  key={job._id || job.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-8 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 border border-slate-200">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate text-xs">
                        {roleName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {companyName} {job.location ? `• ${job.location}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="hidden sm:inline text-[10px] text-slate-400">
                      {formatRelativeTime(job.createdAt || job.updatedAt)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        statusColors[status] || "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {status}
                    </span>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => navigate("/job-tracker")}
                    >
                      Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50/60 border border-dashed border-slate-200 p-4 text-center space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">No applications tracked yet</p>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              Once you apply or prepare an application package, your pipeline funnel will update automatically.
            </p>
            <Button variant="primary" size="xs" onClick={() => navigate("/job-tracker")}>
              Find Matching Jobs
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
