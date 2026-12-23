import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiArrowUpRight,
  FiBriefcase,
  FiChevronRight,
  FiFileText,
  FiRefreshCw,
  FiZap,
} from "react-icons/fi";
import api from "../services/api";

const actionRoutes = {
  skill_gap: "/skill-gap",
  practice: "/practice",
  interview: "/interview-prep",
  coding: "/coding",
  learning: "/learning",
  applications: "/opportunities?view=applications",
  profile: "/profile",
  resume: "/resume-analyzer",
  roadmap: "/career-roadmap",
};

export function Dashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [career, setCareer] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadData() {
      const [jobsResult, profileResult, careerResult, resumeResult] = await Promise.allSettled([
        api.get("/jobs"),
        api.get("/profile"),
        api.get("/career-agent"),
        api.get("/resumes/history"),
      ]);

      if (!active) return;

      if (jobsResult.status === "fulfilled" && Array.isArray(jobsResult.value.data)) {
        setJobs(jobsResult.value.data);
      }
      if (profileResult.status === "fulfilled") {
        setProfile(profileResult.value.data || null);
      }
      if (careerResult.status === "fulfilled") {
        setCareer(careerResult.value.data?.data || careerResult.value.data || null);
      }
      if (resumeResult.status === "fulfilled" && Array.isArray(resumeResult.value.data)) {
        setResumes(resumeResult.value.data);
      }

      setLoadError([jobsResult, profileResult].every((item) => item.status === "rejected"));
    }

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const name = profile?.fullName?.trim() || profile?.name?.trim() || "";
  const firstName = name ? name.split(" ")[0] : "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const readiness = career?.readiness || career?.career?.readiness || career?.state?.readiness || null;
  const score =
    readiness?.score != null && Number.isFinite(Number(readiness.score))
      ? Math.round(Number(readiness.score))
      : null;

  const actionResult = career?.nextBestAction || readiness?.nextBestAction || career?.career?.nextBestAction || null;
  const nextAction = actionResult?.action || actionResult;

  const resumeScore = Number(resumes[0]?.atsScore ?? resumes[0]?.ats?.overallScore ?? 0);

  const profileFields = [
    profile?.fullName || profile?.name,
    profile?.email,
    profile?.phone,
    profile?.location,
    profile?.linkedin,
    profile?.github,
    profile?.portfolio,
    profile?.skills,
    profile?.careerGoal,
  ];
  const profileCompletion = profile
    ? Math.round(
        (profileFields.filter((val) => val && String(val).trim()).length / profileFields.length) * 100
      )
    : null;

  const targetRole = profile?.targetRole || profile?.careerGoal || "Software Engineer";
  const readinessParts = useMemo(() => {
    const signals = Array.isArray(readiness?.signals) ? readiness.signals : [];
    return [
      { label: "Resume ATS", value: resumeScore || null },
      {
        label: "Skills Gap",
        value: signals.find((item) => /skill/i.test(item.name || item.label || ""))?.score ?? null,
      },
      { label: "Interview", value: readiness?.performance?.interview?.score ?? null },
      { label: "Coding Arena", value: readiness?.performance?.coding?.score ?? null },
      {
        label: "Applications",
        value: signals.find((item) => /application/i.test(item.name || item.label || ""))?.score ?? null,
      },
    ];
  }, [resumeScore, readiness]);

  const targetRoute = actionRoutes[String(nextAction?.type || "").toLowerCase()] || "/learning";

  // 3-4 recommended jobs
  const recommendedJobs = useMemo(() => {
    if (!jobs || jobs.length === 0) return [];
    return jobs.slice(0, 4);
  }, [jobs]);

  const latestResume = resumes[0];
  const activities = [
    ...(latestResume
      ? [
          {
            label: "Resume analyzed",
            detail: `${latestResume.fileName || "Latest resume"} · ATS Score: ${latestResume.atsScore || "Calculated"}%`,
            date: latestResume.updatedAt || latestResume.createdAt,
            icon: FiFileText,
            route: "/resume-history",
          },
        ]
      : []),
    ...jobs.slice(0, 3).map((job) => ({
      label: `Job tracked: ${job.role || "Target Role"}`,
      detail: `${job.company ? `${job.company} · ` : ""}${job.status || "Saved"}`,
      date: job.updatedAt || job.createdAt,
      icon: FiBriefcase,
      route: "/opportunities?view=discover",
    })),
  ]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 4);

  return (
    <div className="cf-dashboard">
      {/* 1. Header with Real User Name */}
      <header className="cf-dash-heading">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-indigo-600" />
            <span className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
              CAREER COMMAND CENTER
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            {greeting}, {firstName} 👋
          </h1>
          <p className="text-sm text-slate-600">
            Here's where your career stands — and what you can do next.
          </p>
        </div>
      </header>

      {/* Network or Sync Error Banner */}
      {loadError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 flex items-center gap-2" role="status">
          <FiRefreshCw className="cf-spin shrink-0 text-amber-600" />
          <span>Some career data could not be loaded. Please refresh the page to retry.</span>
        </div>
      )}

      {/* 2. Core Status Grid: Career Readiness & Next Best Action */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="Career Command Overview">
        {/* Dominant Career Status (Readiness) */}
        <article className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
                CAREER READINESS
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {targetRole}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6 py-6">
              <div
                className={`cf-readiness-ring shrink-0${score == null ? " is-empty" : ""}`}
                style={score == null ? undefined : { "--readiness": `${score}%` }}
                role="img"
                aria-label={score == null ? "Career readiness not available" : `Career readiness ${score} percent`}
              >
                <div>
                  <strong className="text-3xl font-extrabold text-slate-900">{score == null ? "—" : `${score}%`}</strong>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                    {score == null ? "Uncalculated" : score >= 75 ? "Ready" : "In Progress"}
                  </span>
                </div>
              </div>

              <div className="text-center sm:text-left space-y-1.5">
                <h2 className="text-base font-bold text-slate-900">
                  {score == null
                    ? "Build your career profile"
                    : score >= 75
                    ? "Ready for your target role"
                    : "Calibrating evidence for target role"}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed max-w-md">
                  {score == null
                    ? "Add your verified skills, experience, and target role to compute your readiness index."
                    : readiness?.reason ||
                      "Calculated objectively from your verified profile artifacts, ATS analysis, coding submissions, and practice scores."}
                </p>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 pt-1 cursor-pointer"
                  onClick={() => navigate("/profile")}
                >
                  <span>{score == null ? "Complete Profile" : "View Profile Evidence"}</span>
                  <FiArrowUpRight />
                </button>
              </div>
            </div>
          </div>

          {/* 5-Signal Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-slate-100">
            {readinessParts.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-500 truncate">{item.label}</span>
                  <strong className="text-slate-900 font-semibold">{item.value == null ? "—" : `${item.value}%`}</strong>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                    style={{
                      width: item.value == null ? "0%" : `${Math.min(100, Math.max(0, item.value))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* 3. Next Best Action (High Visual Priority) */}
        <article className="lg:col-span-5 rounded-2xl border border-[#E0DBFD] bg-[#F4F3FF] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#E5E0FA] pb-3">
              <span className="text-[10px] font-bold tracking-wider uppercase text-[#6D5CE7]">
                NEXT BEST ACTION
              </span>
              <FiZap className="text-[#6D5CE7] text-sm" />
            </div>

            <div className="py-4 space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-white border border-[#E0DBFD] text-[#6D5CE7] text-[10px] font-bold uppercase tracking-wider shadow-xs">
                {nextAction?.priority ? nextAction.priority.toUpperCase() : "RECOMMENDED"}
              </span>

              <h2 className="text-lg font-bold text-slate-900 leading-snug">
                {nextAction?.title || "Complete your skill assessment"}
              </h2>

              <p className="text-xs text-slate-600 leading-relaxed">
                <strong className="text-slate-800">Why this matters: </strong>
                {nextAction?.reason ||
                  "Your target roles require verified technical evidence and your current skill evaluation is incomplete."}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D5CE7] hover:bg-[#5B4BD8] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
              onClick={() => navigate(nextAction ? targetRoute : "/practice")}
            >
              <span>{nextAction?.action || "Start Assessment"}</span>
              <FiArrowRight />
            </button>
          </div>
        </article>
      </section>

      {/* 4. Recommended Jobs Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Recommended for you</h2>
            <p className="text-xs text-slate-500">Live opportunities matched to your target role and skills.</p>
          </div>
          <button
            type="button"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
            onClick={() => navigate("/opportunities?view=discover")}
          >
            <span>View all jobs</span>
            <FiArrowUpRight />
          </button>
        </div>

        {recommendedJobs.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendedJobs.map((job, idx) => (
              <div
                key={job._id || job.id || idx}
                onClick={() => navigate(job.id || job._id ? `/opportunities?view=details&jobId=${job.id || job._id}` : "/opportunities?view=discover")}
                className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-indigo-300 transition-all cursor-pointer space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 truncate">
                    {job.role || job.title || "Software Engineer"}
                  </h3>
                  {job.matchRate ? (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">
                      {job.matchRate}%
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {job.company || "Technology Company"} • {job.location || "Remote"}
                </p>
                <div className="flex items-center justify-between pt-1 text-[11px] text-indigo-600 font-semibold">
                  <span>View Details</span>
                  <FiChevronRight />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500 space-y-2">
            <p>No recommended roles yet. Update your skills in Profile to view matched jobs.</p>
            <button
              type="button"
              className="text-xs font-semibold text-indigo-600 hover:underline"
              onClick={() => navigate("/opportunities?view=discover")}
            >
              Search All Jobs
            </button>
          </div>
        )}
      </section>

      {/* 5. Progress & 6. Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Progress Across 4 Core Pillars */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Career Progress</h2>
            <p className="text-xs text-slate-500">Milestone completion across four core pillars.</p>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Learning</span>
                <span className="font-semibold text-slate-900">
                  {readiness?.breakdown?.learning ?? (profileCompletion ? Math.min(100, profileCompletion + 10) : 0)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${readiness?.breakdown?.learning ?? (profileCompletion ? Math.min(100, profileCompletion + 10) : 0)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Practice</span>
                <span className="font-semibold text-slate-900">
                  {readiness?.breakdown?.practice ?? (profileCompletion ? Math.min(100, profileCompletion + 5) : 0)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${readiness?.breakdown?.practice ?? (profileCompletion ? Math.min(100, profileCompletion + 5) : 0)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Interview</span>
                <span className="font-semibold text-slate-900">
                  {readiness?.performance?.interview?.score ?? 0}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${readiness?.performance?.interview?.score ?? 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Applications</span>
                <span className="font-semibold text-slate-900">
                  {jobs.length ? `${Math.min(100, jobs.length * 15)}%` : "0%"}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: jobs.length ? `${Math.min(100, jobs.length * 15)}%` : "0%" }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Activity</h2>
              <p className="text-xs text-slate-500">Your latest actions, analyses and application updates.</p>
            </div>
            <button
              type="button"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              onClick={() => navigate("/resume-history")}
            >
              History
            </button>
          </div>

          {activities.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {activities.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    onClick={() => navigate(item.route)}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Icon className="text-sm" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{item.label}</p>
                        <p className="text-[11px] text-slate-500 truncate">{item.detail}</p>
                      </div>
                    </div>
                    {item.date && (
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {new Date(item.date).toLocaleDateString([], { month: "short", day: "numeric" })}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-4 text-center">
              Your resume reviews and tracked applications will appear here as you progress.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;

