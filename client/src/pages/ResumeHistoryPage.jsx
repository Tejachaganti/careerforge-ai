import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import api, { getApiError } from "../services/api"
import {
  Card,
  Badge,
  Button,
  PageHeader,
  EmptyState,
  Alert,
} from "../components/ui/DesignSystem"
import {
  FiFileText,
  FiTrash2,
  FiCheck,
  FiArrowLeft,
  FiTrendingUp,
} from "react-icons/fi"

function ResumeHistoryPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState([])
  const [comparison, setComparison] = useState(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const { data } = await api.get("/resumes/history")
        setItems(Array.isArray(data) ? data : [])
      } catch (requestError) {
        setError(getApiError(requestError, "Failed to load resume history."))
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  const toggle = (id) => {
    setSelected((values) =>
      values.includes(id)
        ? values.filter((value) => value !== id)
        : values.length < 2
        ? [...values, id]
        : [values[1], id]
    )
  }

  const compare = async () => {
    if (selected.length !== 2) {
      return setError("Select exactly two resume versions to compare.")
    }
    try {
      const { data } = await api.get("/resumes/compare", {
        params: { left: selected[0], right: selected[1] },
      })
      setComparison(data)
      setError("")
    } catch (requestError) {
      setError(getApiError(requestError, "Version comparison failed."))
    }
  }

  const remove = async (id) => {
    if (!window.confirm("Delete this resume version?")) return
    try {
      await api.delete(`/resumes/${id}`)
      setItems((values) => values.filter((item) => item.id !== id))
      setSelected((values) => values.filter((value) => value !== id))
      if (comparison) setComparison(null)
    } catch (requestError) {
      setError(getApiError(requestError, "Failed to delete version."))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resume Intelligence"
        title="Resume Version History"
        description="Inspect iterations of your resume, track ATS score improvements over time, or compare two versions side-by-side."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/resume-analyzer")}
            >
              <FiArrowLeft /> Back to Analyzer
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={selected.length !== 2}
              onClick={compare}
            >
              Compare Selected ({selected.length}/2)
            </Button>
          </div>
        }
      />

      {error && <Alert tone="rose" title="Notice" message={error} />}

      {/* Comparison Drawer/Card */}
      {comparison && (
        <Card variant="default" className="p-6 border-indigo-200/80 bg-indigo-50/30 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white text-sm">
                <FiTrendingUp />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Version Comparison Diagnostics
                </h3>
                <p className="text-xs text-slate-500">
                  Relative change between selected iterations
                </p>
              </div>
            </div>
            <Badge tone={comparison.scoreChange >= 0 ? "emerald" : "rose"}>
              Score Delta: {comparison.scoreChange > 0 ? `+${comparison.scoreChange}` : comparison.scoreChange} pts
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-white p-3.5 border border-slate-200/70 space-y-1">
              <span className="font-bold text-emerald-700 block">Improved Dimensions</span>
              <p className="text-slate-600">
                {comparison.improvedCategories?.length
                  ? comparison.improvedCategories.join(", ")
                  : "No category improvements detected."}
              </p>
            </div>
            <div className="rounded-xl bg-white p-3.5 border border-slate-200/70 space-y-1">
              <span className="font-bold text-amber-700 block">Requires Attention</span>
              <p className="text-slate-600">
                {comparison.declinedCategories?.length
                  ? comparison.declinedCategories.join(", ")
                  : "No regressions detected."}
              </p>
            </div>
            <div className="rounded-xl bg-white p-3.5 border border-slate-200/70 space-y-1">
              <span className="font-bold text-indigo-700 block">Added Skills &amp; Sections</span>
              <p className="text-slate-600">
                {comparison.addedSkills?.length
                  ? `Skills added: ${comparison.addedSkills.join(", ")}`
                  : "No newly detected skills between versions."}
              </p>
            </div>
            <div className="rounded-xl bg-white p-3.5 border border-slate-200/70 space-y-1">
              <span className="font-bold text-slate-800 block">Resolved vs. Remaining Issues</span>
              <p className="text-slate-600">
                Resolved weaknesses: {comparison.resolvedWeaknesses?.length ?? 0} · Remaining weaknesses: {comparison.remainingWeaknesses?.length ?? 0}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Version List Grid */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      ) : items.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const isSelected = selected.includes(item.id)
            return (
              <Card
                key={item.id}
                variant="default"
                className={`p-5 flex flex-col justify-between space-y-4 transition-all ${
                  isSelected
                    ? "ring-2 ring-indigo-600 border-indigo-600 bg-indigo-50/10"
                    : "hover:border-slate-300"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center font-bold text-slate-700 text-sm shrink-0">
                        <FiFileText />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 leading-snug">
                          {item.title || "Resume Document"}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Version {item.version || 1} • {new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xl font-black text-slate-900 block leading-tight">
                        {item.atsScore}/100
                      </span>
                      <Badge tone={item.atsScore >= 75 ? "emerald" : item.atsScore >= 60 ? "indigo" : "amber"} size="xs">
                        {item.atsScore >= 75 ? "Strong" : "Developing"}
                      </Badge>
                    </div>
                  </div>

                  {item.analysis?.improvementSuggestions?.[0] && (
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {item.analysis.improvementSuggestions[0]}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer text-xs ${
                      isSelected
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {isSelected && <FiCheck className="text-xs" />}
                    {isSelected ? "Selected for Compare" : "Select to Compare"}
                  </button>

                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                    title="Delete Version"
                  >
                    <FiTrash2 className="text-xs" />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={FiFileText}
          title="No resume versions indexed yet"
          description="Upload your first resume in the Resume Analyzer to begin tracking iterations and ATS diagnostic progress."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate("/resume-analyzer")}
            >
              Go to Resume Analyzer →
            </Button>
          }
        />
      )}
    </div>
  )
}

export default ResumeHistoryPage
