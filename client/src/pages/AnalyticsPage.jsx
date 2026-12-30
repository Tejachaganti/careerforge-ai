import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import api from "../services/api"
import interviewService from "../services/interview.service"
import {
  Card,
  DarkCard,
  Badge,
  Button,
  Skeleton,
} from "../components/ui/DesignSystem"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts"
import {
  FiBriefcase,
  FiZap,
  FiTarget,
  FiFileText,
  FiUserCheck,
  FiCheckCircle,
  FiTrendingUp,
  FiClock,
  FiXCircle,
  FiBookmark,
} from "react-icons/fi"

export function AnalyticsPage() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [profile, setProfile] = useState({})
  const [resumeScore, setResumeScore] = useState(null)
  const [careerState, setCareerState] = useState(null)
  const [interviewPerf, setInterviewPerf] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchAllAnalytics() {
      try {
        setLoading(true)
        const [jobsRes, profRes, resRes, carRes, intRes] = await Promise.allSettled([
          api.get("/jobs"),
          api.get("/profile"),
          api.get("/resumes/history"),
          api.get("/career-agent"),
          typeof interviewService.getPerformance === "function"
            ? interviewService.getPerformance()
            : Promise.resolve(null),
        ])

        if (jobsRes.status === "fulfilled" && Array.isArray(jobsRes.value.data)) {
          setJobs(jobsRes.value.data)
        }
        if (profRes.status === "fulfilled" && profRes.value.data) {
          setProfile(profRes.value.data)
        }
        if (resRes.status === "fulfilled" && Array.isArray(resRes.value.data) && resRes.value.data[0]) {
          setResumeScore(resRes.value.data[0]?.atsScore ?? null)
        }
        if (carRes.status === "fulfilled" && carRes.value.data?.data) {
          setCareerState(carRes.value.data.data)
        }
        if (intRes.status === "fulfilled" && intRes.value) {
          setInterviewPerf(intRes.value)
        }
      } catch (err) {
        console.error("Analytics fetch error:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchAllAnalytics()
  }, [])

  // Pipeline metrics from real jobs data
  const savedCount = jobs.filter((j) => j.status === "Saved").length
  const appliedCount = jobs.filter((j) => j.status === "Applied").length
  const interviewCount = jobs.filter((j) => j.status === "Interview").length
  const offerCount = jobs.filter((j) => j.status === "Offer").length
  const rejectedCount = jobs.filter((j) => j.status === "Rejected").length
  const totalJobsCount = jobs.length

  // Real success rate
  const resolvedCount = offerCount + rejectedCount
  const successRate = resolvedCount > 0
    ? Math.round((offerCount / resolvedCount) * 100)
    : appliedCount > 0 && offerCount > 0
    ? Math.round((offerCount / appliedCount) * 100)
    : 0

  // Evidence-based profile completeness
  const profileDimensions = [
    Boolean(profile?.fullName || profile?.name),
    Boolean(profile?.email),
    Boolean(profile?.targetRole || profile?.careerGoal || careerState?.targetRole),
    Boolean(profile?.skills?.length || careerState?.career?.skills?.length),
    Boolean(profile?.github),
    Boolean(profile?.linkedin),
  ]
  const profileCompleteness = Math.round(
    (profileDimensions.filter(Boolean).length / profileDimensions.length) * 100
  )

  // Real ATS and match score
  const cachedResumeScore = localStorage.getItem("resumeScore")
    ? parseInt(localStorage.getItem("resumeScore"), 10)
    : null
  const finalResumeScore = resumeScore ?? cachedResumeScore ?? careerState?.readiness?.breakdown?.resume ?? null
  const jobMatchScore = careerState?.roleFit?.score ?? null

  // Chart data for Bar Chart (Applications Overview)
  const barChartData = [
    { name: "Applications", count: appliedCount, fill: "#3b82f6" },
    { name: "Interviews", count: interviewCount, fill: "#8b5cf6" },
    { name: "Offers", count: offerCount, fill: "#10b981" },
    { name: "Rejected", count: rejectedCount, fill: "#ef4444" },
  ]

  // Chart data for Donut Chart (Application Status)
  const pieChartData = [
    { name: "Applied", value: appliedCount, color: "#3b82f6" },
    { name: "Interview", value: interviewCount, color: "#f59e0b" },
    { name: "Offer", value: offerCount, color: "#10b981" },
    { name: "Rejected", value: rejectedCount, color: "#ef4444" },
    { name: "Saved", value: savedCount, color: "#8b5cf6" },
  ].filter((item) => item.value > 0)

  // Fallback pie segment if no applications exist yet
  const displayPieData = pieChartData.length > 0
    ? pieChartData
    : [{ name: "No Tracked Jobs", value: 1, color: "#94a3b8" }]

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-1/3 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-0.5">
          <span className="text-xs font-black uppercase tracking-wider text-indigo-600">
            CAREER INTELLIGENCE
          </span>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
            Career Analytics
          </h1>
          <p className="text-xs md:text-sm text-slate-500">
            Real-time hiring momentum, application conversion funnel, and verified competency proof.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate("/opportunities")}
          >
            <FiBriefcase className="mr-1.5" /> Opportunities
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/command-center")}
          >
            <FiZap className="mr-1.5" /> Command Center
          </Button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TOP ROW: TWO CHARTS (Matching screenshots/analytics.png)       */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Applications Overview (Dark Navy Card with Bar Chart) */}
        <DarkCard className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h3 className="text-base font-bold text-white tracking-tight">
                Applications Overview
              </h3>
              <p className="text-xs text-slate-400">
                Pipeline activity breakdown
              </p>
            </div>
            <Badge tone="indigo" size="xs">
              {totalJobsCount} Total Tracked
            </Badge>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "#334155" }}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "#334155" }}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0b101b",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: "600",
                  }}
                  cursor={{ fill: "rgba(255, 255, 255, 0.05)" }}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  barSize={38}
                >
                  {barChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DarkCard>

        {/* Right: Application Status (White Card with Donut Chart) */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Application Status
              </h3>
              <p className="text-xs text-slate-500">
                Stage distribution percentage
              </p>
            </div>
            <Badge tone="slate" size="xs">
              Live State
            </Badge>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={displayPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {displayPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e2e8f0",
                    borderRadius: "0.75rem",
                    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  iconType="circle"
                  formatter={(val) => (
                    <span className="text-xs font-semibold text-slate-700 mx-1">{val}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* ROW 1: 5 PIPELINE METRIC CARDS WITH COLORED TOP BORDERS        */}
      {/* (Matching screenshots/analytics.png)                          */}
      {/* ------------------------------------------------------------- */}
      <div>
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
          Pipeline Funnel Metrics
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* Card 1: Saved Jobs (Purple top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-purple-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Saved Jobs</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600 text-sm">
                <FiBookmark />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {savedCount}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Bookmarked roles
              </p>
            </div>
          </div>

          {/* Card 2: Applications (Blue top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-blue-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Applications</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-sm">
                <FiBriefcase />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {appliedCount}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Submitted to employers
              </p>
            </div>
          </div>

          {/* Card 3: Interviews (Amber top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-amber-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Interviews</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 text-sm">
                <FiClock />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {interviewCount}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                In technical rounds
              </p>
            </div>
          </div>

          {/* Card 4: Offers (Emerald top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-emerald-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Offers</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 text-sm">
                <FiCheckCircle />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {offerCount}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Offers received
              </p>
            </div>
          </div>

          {/* Card 5: Rejected (Rose top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-rose-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Rejected</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 text-sm">
                <FiXCircle />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {rejectedCount}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Archived outcomes
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* ROW 2: 5 PERFORMANCE & COMPETENCY METRIC CARDS                 */}
      {/* (Matching screenshots/analytics.png)                          */}
      {/* ------------------------------------------------------------- */}
      <div>
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
          Performance & Profile Intelligence
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* Card 6: Success Rate (Emerald top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-emerald-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Success Rate</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 text-sm">
                <FiTrendingUp />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {successRate}%
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Offers / Applications
              </p>
            </div>
          </div>

          {/* Card 7: Profile Completion (Indigo top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-indigo-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Profile Completion</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 text-sm">
                <FiUserCheck />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {profileCompleteness}%
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Verified attributes
              </p>
            </div>
          </div>

          {/* Card 8: Resume Score (Blue top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-blue-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Resume Score</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-sm">
                <FiFileText />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {finalResumeScore !== null ? `${finalResumeScore}%` : "Not Scanned"}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                ATS benchmark match
              </p>
            </div>
          </div>

          {/* Card 9: Job Match Score (Purple top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-purple-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Job Match Score</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600 text-sm">
                <FiTarget />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {jobMatchScore !== null ? `${jobMatchScore}%` : "Calibrating"}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Target competency fit
              </p>
            </div>
          </div>

          {/* Card 10: Total Jobs (Slate top border) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 border-t-4 border-t-slate-500 p-5 shadow-xs flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Total Jobs</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 text-sm">
                <FiBriefcase />
              </div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-black text-slate-900">
                {totalJobsCount}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                All tracked opportunities
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Mock Interview Studio Performance Summary (Grounded in Stored Interview Data) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Mock Interview Studio
            </span>
            <h3 className="text-base font-bold text-slate-900">
              Interview Score Progression &amp; Skill Mastery
            </h3>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => navigate("/interview-prep")}>
            Open Mock Interview Studio
          </Button>
        </div>

        {interviewPerf?.available ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Average Score
              </span>
              <span className="text-2xl font-black text-indigo-600">
                {interviewPerf.overall?.score != null ? `${interviewPerf.overall.score}%` : "—"}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Completed Rounds
              </span>
              <span className="text-2xl font-black text-slate-900">{interviewPerf.sessions}</span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Mastered Skills
              </span>
              <span className="text-2xl font-black text-emerald-600">
                {interviewPerf.skillTracking?.mastered?.length ?? 0}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Trend
              </span>
              <span className="text-sm font-bold text-slate-900 capitalize block mt-1">
                {interviewPerf.trend?.direction || "building baseline"}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            No completed mock interviews recorded yet. Complete a session in Mock Interview Studio to populate score trends and skill mastery here.
          </p>
        )}
      </div>
    </div>
  )
}

export default AnalyticsPage