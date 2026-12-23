import { useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { useCareerAgent } from "../../hooks/useCareerAgent"
import {
  Card,
  Badge,
  Button,
  Input,
  StatCard,
  SectionHeader,
  Alert,
  Skeleton,
  EmptyState,
} from "../ui/DesignSystem"
import {
  FiAlertCircle,
  FiBookOpen,
  FiCode,
  FiSearch,
  FiFilter,
  FiArrowRight,
  FiTarget,
  FiZap,
  FiRefreshCw,
} from "react-icons/fi"

function SkillGapAnalyzer() {
  const navigate = useNavigate()
  const { career, loading, error } = useCareerAgent()

  const [priorityFilter, setPriorityFilter] = useState("ALL")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [searchQuery, setSearchQuery] = useState("")

  const targetRole =
    career?.targetRole ||
    career?.career?.profile?.targetRole ||
    career?.career?.roleFit?.[0]?.role ||
    "Software Developer"

  const rawGaps = useMemo(() => {
    const gapsList =
      career?.analysis?.skillGaps ||
      career?.career?.skillGaps ||
      []
    return Array.isArray(gapsList) ? gapsList : []
  }, [career])

  const highCount = rawGaps.filter((g) => g.priority === "HIGH").length
  const mediumCount = rawGaps.filter((g) => g.priority === "MEDIUM").length
  const lowCount = rawGaps.filter((g) => g.priority === "LOW").length

  const filteredGaps = useMemo(() => {
    return rawGaps.filter((gap) => {
      const matchesPriority =
        priorityFilter === "ALL" || gap.priority === priorityFilter

      const matchesStatus =
        statusFilter === "ALL" || gap.status === statusFilter

      const matchesSearch =
        !searchQuery.trim() ||
        gap.skill?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        gap.reason?.toLowerCase().includes(searchQuery.toLowerCase())

      return matchesPriority && matchesStatus && matchesSearch
    })
  }, [rawGaps, priorityFilter, statusFilter, searchQuery])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert
        tone="rose"
        title="Unable to load Skill Gap Intelligence"
        message={error?.message || "There was an issue communicating with the Skill Gap engine."}
        action={
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <FiRefreshCw /> Retry
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-8">
      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          icon={FiAlertCircle}
          title="Total Identified Gaps"
          value={`${rawGaps.length}`}
          subtitle={`Evaluated against ${targetRole}`}
          badgeText="Verified Gaps"
          badgeTone="indigo"
          tone="indigo"
        />

        <StatCard
          icon={FiZap}
          title="High Priority"
          value={`${highCount}`}
          subtitle="Critical for target role match"
          badgeText="Urgent Focus"
          badgeTone="rose"
          tone="rose"
          onClick={() => setPriorityFilter("HIGH")}
        />

        <StatCard
          icon={FiBookOpen}
          title="Medium Priority"
          value={`${mediumCount}`}
          subtitle="Preferred industry skills"
          badgeText="Strategic"
          badgeTone="blue"
          tone="blue"
          onClick={() => setPriorityFilter("MEDIUM")}
        />

        <StatCard
          icon={FiTarget}
          title="Low Priority"
          value={`${lowCount}`}
          subtitle="Secondary enhancements"
          badgeText="Optional"
          badgeTone="slate"
          tone="slate"
          onClick={() => setPriorityFilter("LOW")}
        />
      </div>

      {/* Filter and Search Bar */}
      <Card variant="default">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 max-w-md">
            <Input
              icon={FiSearch}
              placeholder="Search skill (e.g. Docker, APIs, TypeScript)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <FiFilter className="text-slate-400 text-sm" />
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Priority:
              </span>
            </div>
            <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
              {["ALL", "HIGH", "MEDIUM", "LOW"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPriorityFilter(p)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    priorityFilter === p
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs font-bold text-slate-700 bg-slate-100 border-none rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="MISSING">Missing</option>
                <option value="INSUFFICIENT_EVIDENCE">Needs Verification</option>
                <option value="DEVELOPING">Developing</option>
                <option value="STRONG">Strong</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* Skill Gaps List */}
      <div className="space-y-4">
        <SectionHeader
          eyebrow="Target Competencies"
          title={`Identified Skill Gaps (${filteredGaps.length})`}
          description={`Grounded gap analysis calculated for your target career direction: ${targetRole}`}
        />

        {filteredGaps.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredGaps.map((gap, idx) => {
              const priorityTone =
                gap.priority === "HIGH"
                  ? "rose"
                  : gap.priority === "MEDIUM"
                  ? "blue"
                  : "slate"

              const statusTone =
                gap.status === "STRONG"
                  ? "emerald"
                  : gap.status === "DEVELOPING"
                  ? "indigo"
                  : gap.status === "INSUFFICIENT_EVIDENCE"
                  ? "amber"
                  : "rose"

              return (
                <Card
                  key={gap.skill || idx}
                  variant="default"
                  className="flex flex-col justify-between hover:border-indigo-300 transition-all duration-200"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Competency
                        </span>
                        <h3 className="text-xl font-black text-slate-900 capitalize">
                          {gap.skill}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={priorityTone}>{gap.priority} Priority</Badge>
                        {gap.status && (
                          <Badge tone={statusTone}>
                            {gap.status.replace(/_/g, " ")}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Grounded Reason */}
                    <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100 text-xs text-slate-700 leading-relaxed">
                      <span className="font-bold text-slate-900 block mb-0.5">
                        Why this matters:
                      </span>
                      {gap.reason || `Essential skill for ${targetRole} market competitiveness.`}
                    </div>

                    {/* Recommended Action */}
                    {gap.recommendedAction && (
                      <p className="text-xs text-slate-600 font-medium">
                        <span className="text-indigo-600 font-bold">Action: </span>
                        {gap.recommendedAction}
                      </p>
                    )}

                    {/* Required By Roles */}
                    {Array.isArray(gap.requiredBy) && gap.requiredBy.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                        <span className="font-semibold">Required by:</span>
                        {gap.requiredBy.slice(0, 3).map((r) => (
                          <span
                            key={r}
                            className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Bridge: Learn & Practice */}
                  <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigate(`/practice?skill=${encodeURIComponent(gap.skill)}`)
                      }
                    >
                      <FiCode /> Practice
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        navigate(`/learning?skill=${encodeURIComponent(gap.skill)}`)
                      }
                    >
                      <FiBookOpen /> Learn Skill <FiArrowRight />
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        ) : (
          <EmptyState
            title="No skill gaps match your filter"
            description="Try changing the priority or status filter above, or refresh your Career Intelligence state."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPriorityFilter("ALL")
                  setStatusFilter("ALL")
                  setSearchQuery("")
                }}
              >
                Clear Filters
              </Button>
            }
          />
        )}
      </div>
    </div>
  )
}

export default SkillGapAnalyzer