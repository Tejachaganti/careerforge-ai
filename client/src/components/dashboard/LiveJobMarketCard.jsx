import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiBriefcase,
  FiMapPin,
  FiExternalLink,
  FiArrowRight,
  FiGlobe,
} from "react-icons/fi";
import { Card, Badge, Button, Skeleton } from "../ui/DesignSystem";
import jobAgentService from "../../services/jobAgent.service";

export function LiveJobMarketCard({ targetRole, initialJobs = [] }) {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState(initialJobs);
  const [loading, setLoading] = useState(initialJobs.length === 0);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const roleQuery = targetRole || "Software Engineer";

    jobAgentService
      .findJobs({ query: roleQuery, resultsPerPage: 4 })
      .then((data) => {
        if (!isMounted) return;
        const jobList = Array.isArray(data?.jobs)
          ? data.jobs
          : Array.isArray(data)
          ? data
          : [];
        setJobs(jobList.slice(0, 4));
        setError(null);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn("Live job market fetch error:", err);
        setError("Live job search temporarily unavailable.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [targetRole]);

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 text-blue-600 text-sm font-bold">
              <FiBriefcase />
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900 leading-tight">
                Live Job Market
              </h3>
              <p className="text-xs text-slate-500">
                Targeted openings for <strong className="text-slate-800">{targetRole || "your target role"}</strong>
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full flex items-center gap-1">
            <FiGlobe className="text-blue-500" />
            Adzuna Live Feed
          </span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => navigate("/job-tracker")}
          >
            <span>View Jobs</span>
            <FiArrowRight className="ml-1" />
          </Button>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-slate-50 text-center space-y-2">
          <p className="text-xs text-slate-500">{error}</p>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => navigate("/job-tracker")}
          >
            Open Job Tracker
          </Button>
        </div>
      ) : jobs.length === 0 ? (
        <div className="p-6 rounded-xl bg-slate-50/70 border border-slate-200/60 text-center space-y-2">
          <FiBriefcase className="text-2xl text-slate-300 mx-auto" />
          <p className="text-xs font-semibold text-slate-700">No live jobs found matching target criteria</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
            Try adjusting your target role in Profile or explore custom keywords in Job Tracker.
          </p>
          <Button
            size="xs"
            variant="primary"
            onClick={() => navigate("/job-tracker")}
          >
            Explore Job Tracker
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {jobs.map((job, idx) => {
            const title = job.title || job.role || "Target Role Opening";
            const company = job.company?.display_name || job.company || "Hiring Employer";
            const location = job.location?.display_name || job.location || "Remote / On-site";
            const score = typeof job.matchScore === "number" ? job.matchScore : null;
            const link = job.redirect_url || job.url || null;

            return (
              <div
                key={job.id || job._id || idx}
                className="p-3.5 rounded-xl bg-slate-50/70 hover:bg-indigo-50/40 border border-slate-200/80 hover:border-indigo-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs md:text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
                      {title}
                    </h4>
                    {score !== null ? (
                      <Badge tone={score >= 75 ? "emerald" : "indigo"} size="xs">
                        {score}% Match
                      </Badge>
                    ) : (
                      <Badge tone="blue" size="xs">
                        Live Match
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                    <span className="font-semibold text-slate-700">{company}</span>
                    <span className="flex items-center gap-1 text-slate-400">
                      <FiMapPin className="text-[11px]" />
                      {location}
                    </span>
                    {job.salary_is_predicted === "0" && job.salary_min ? (
                      <span className="text-emerald-700 font-medium">
                        ${Math.round(job.salary_min).toLocaleString()}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  {link ? (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-600 shadow-2xs transition-colors"
                    >
                      <span>Apply</span>
                      <FiExternalLink className="text-[11px]" />
                    </a>
                  ) : (
                    <button
                      onClick={() => navigate("/job-tracker")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-600 shadow-2xs transition-colors cursor-pointer"
                    >
                      <span>Track</span>
                      <FiArrowRight className="text-[11px]" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default LiveJobMarketCard;
