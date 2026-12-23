import { useNavigate } from "react-router-dom";
import {
  FiBriefcase,
  FiBookmark,
  FiSend,
  FiEye,
  FiAward,
  FiCheckCircle,
  FiArrowRight,
} from "react-icons/fi";
import { Card, Badge } from "../ui/DesignSystem";

export function ApplicationPipelineCard({ applications, jobs = [] }) {
  const navigate = useNavigate();

  // Extract funnel counts with fallback to jobs array
  const funnel = applications?.funnel || {};

  const savedCount =
    funnel.saved ??
    jobs.filter((j) => (j.status || "").toLowerCase() === "saved").length;

  const appliedCount =
    funnel.applied ??
    jobs.filter((j) => (j.status || "").toLowerCase() === "applied").length;

  const reviewingCount =
    funnel.reviewing ??
    jobs.filter((j) => {
      const s = (j.status || "").toLowerCase();
      return s === "reviewing" || s === "under review" || s === "screening";
    }).length;

  const interviewCount =
    funnel.interviewing ??
    jobs.filter((j) => (j.status || "").toLowerCase() === "interview").length;

  const offerCount =
    funnel.offered ??
    jobs.filter((j) => {
      const s = (j.status || "").toLowerCase();
      return s === "offer" || s === "offered" || s === "accepted";
    }).length;

  const totalTracked = savedCount + appliedCount + reviewingCount + interviewCount + offerCount;

  const stages = [
    {
      id: "saved",
      name: "Saved",
      count: savedCount,
      icon: FiBookmark,
      tone: "slate",
      border: "border-slate-200",
      bg: "bg-slate-50",
      text: "text-slate-700",
    },
    {
      id: "applied",
      name: "Applied",
      count: appliedCount,
      icon: FiSend,
      tone: "blue",
      border: "border-blue-200",
      bg: "bg-blue-50/70",
      text: "text-blue-700",
    },
    {
      id: "review",
      name: "Under Review",
      count: reviewingCount,
      icon: FiEye,
      tone: "amber",
      border: "border-amber-200",
      bg: "bg-amber-50/70",
      text: "text-amber-800",
    },
    {
      id: "interview",
      name: "Interview",
      count: interviewCount,
      icon: FiAward,
      tone: "purple",
      border: "border-purple-200",
      bg: "bg-purple-50/70",
      text: "text-purple-700",
    },
    {
      id: "offer",
      name: "Offer / Done",
      count: offerCount,
      icon: FiCheckCircle,
      tone: "emerald",
      border: "border-emerald-200",
      bg: "bg-emerald-50/70",
      text: "text-emerald-700",
    },
  ];

  return (
    <Card
      variant="interactive"
      className="p-5 md:p-6 space-y-4"
      onClick={() => navigate("/job-tracker")}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-purple-50 text-purple-600 text-sm font-bold">
            <FiBriefcase />
          </span>
          <div>
            <h3 className="text-base font-black text-slate-900 leading-tight">
              Application Pipeline
            </h3>
            <p className="text-xs text-slate-500">
              {totalTracked > 0
                ? `${totalTracked} active application${totalTracked > 1 ? "s" : ""} across hiring stages`
                : "Track and organize your job applications in one place"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone={totalTracked > 0 ? "indigo" : "slate"} size="xs">
            {totalTracked} Total
          </Badge>
          <span className="text-xs text-indigo-600 font-semibold flex items-center gap-0.5">
            <span>Job Tracker</span>
            <FiArrowRight className="text-[11px]" />
          </span>
        </div>
      </div>

      {/* 5-Stage Visual Funnel */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {stages.map((stg) => {
          const Icon = stg.icon;
          return (
            <div
              key={stg.id}
              className={`p-3 rounded-xl border ${stg.border} ${stg.bg} flex flex-col justify-between space-y-1.5 transition-transform hover:scale-[1.02]`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 text-[11px] truncate">
                  {stg.name}
                </span>
                <Icon className={`${stg.text} text-xs shrink-0`} />
              </div>

              <div className="flex items-baseline justify-between">
                <span className={`text-xl font-black ${stg.text}`}>
                  {stg.count}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {totalTracked > 0 && stg.count > 0
                    ? `${Math.round((stg.count / totalTracked) * 100)}%`
                    : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default ApplicationPipelineCard;

