import { useRef, useState, useEffect, useMemo } from "react"
import { useNavigate, useLocation, useSearchParams } from "react-router-dom"
import api, { getApiError } from "../../services/api"
import jobAgentService from "../../services/jobAgent.service"
import ResumeChat from "./ResumeChat"
import {
  AnalysisTrustBanner,
  ExplainableCriteriaPanel,
  SkillEvidenceBreakdown,
  JdComparisonPanel,
  RecommendationsAndLimitationsPanel,
} from "./ResumeIntelligencePanels"
import {
  Card,
  Button,
  ProgressBar,
  ProgressRing,
  Alert,
  Badge,
  Skeleton,
} from "../ui/DesignSystem"
import {
  FiFileText,
  FiUploadCloud,
  FiCheckCircle,
  FiZap,
  FiClock,
  FiAlertCircle,
  FiTarget,
  FiBookOpen,
  FiCode,
  FiBriefcase,
  FiTrendingUp,
  FiShield,
  FiRefreshCw,
  FiTrash2,
  FiEye,
  FiCheck,
  FiUser,
  FiX,
  FiDownload,
  FiSliders,
} from "react-icons/fi"

const SKILL_CATEGORY_LABELS = {
  languages: "Languages",
  frameworks: "Frameworks & Libraries",
  databases: "Databases & Storage",
  cloud_devops: "Cloud & DevOps",
  tools_testing: "Tools & Testing",
  soft_skills: "Professional & Soft Skills",
}

function buildAiSuggestions(result) {
  const structured =
    result?.analysis?.structuredRecommendations ||
    result?.review?.structuredRecommendations ||
    []

  if (Array.isArray(structured) && structured.length > 0) {
    return structured.map((rec) => ({
      id: rec.id,
      title: rec.title,
      type: rec.category,
      current: rec.currentSnippet || rec.finding,
      suggested: rec.suggestedImprovement,
      reason: `${rec.reason} (Supporting evidence: ${rec.supportingEvidence})`,
    }))
  }

  const parsed = result?.extractedData || result?.parsedData || {}
  const exp = parsed.experience || {}
  const skills = parsed.skills || {}
  const gaps = result?.analysis?.missingSkills || result?.ats?.missingSkills || []
  const summaryText = result?.review?.executiveSummary || ""
  const list = []

  if (exp.highlights && exp.highlights.length > 0) {
    const firstBullet = exp.highlights[0]
    list.push({
      id: "bullet-improve-1",
      title: "Conditional Outcome & Clarity Refinement",
      type: "Experience Bullet",
      current: `"${firstBullet}"`,
      suggested: `If measurable metrics are available for this item, quantify your verified scope or reliability impact: ${firstBullet}`,
      reason: "Strengthens bullet specificity using verified facts without inventing unconfirmed numbers.",
    })
  }

  if (gaps.length > 0) {
    list.push({
      id: "skill-add-1",
      title: `Competency Alignment Check: ${gaps[0]}`,
      type: "Keyword Alignment",
      current: `Skill keyword "${gaps[0]}" is missing from your active resume text.`,
      suggested: `Only if you have genuine hands-on project or work experience with ${gaps[0]}, describe where you applied it cleanly.`,
      reason: "Aligns verified competencies honestly with target role requirements.",
    })
  }

  if (summaryText) {
    list.push({
      id: "summary-improve-1",
      title: "Executive Professional Summary Alignment",
      type: "Professional Summary",
      current: `"${summaryText}"`,
      suggested: `Software professional experienced in ${(skills.allSkills || []).slice(0, 4).join(", ") || "verified technical stacks"} focusing on reliable delivery grounded in documented projects.`,
      reason: "Provides a focused top-third overview anchored strictly in extracted resume competencies.",
    })
  }

  return list
}

function ResumeAnalyzer() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  // Primary Resume States
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState("")
  const [successNotice, setSuccessNotice] = useState("")

  // Upload & Ingestion Modal States
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [file, setFile] = useState(null)
  const [resumeText, setResumeText] = useState("")
  const [jobDescriptionInput, setJobDescriptionInput] = useState("")
  const inputRef = useRef(null)

  // Progressive Disclosure Drawers / Modals
  const [showAtsDrawer, setShowAtsDrawer] = useState(false)
  const [showContentDrawer, setShowContentDrawer] = useState(false)
  const [showSkillsDrawer, setShowSkillsDrawer] = useState(false)
  const [showImproveWorkspace, setShowImproveWorkspace] = useState(false)
  const [currentSuggestionIndex, setCurrentSuggestionIndex] = useState(0)
  const [showChatDrawer, setShowChatDrawer] = useState(false)
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false)

  // Compare States in History Drawer
  const [compareSelection, setCompareSelection] = useState([])
  const [comparisonData, setComparisonData] = useState(null)
  const [comparing, setComparing] = useState(false)

  // Target Job Context (Resume ↔ Job Bridge)
  const [jobMatchResult, setJobMatchResult] = useState(null)

  // Non-Destructive AI Suggestions Applied Tracker
  const [appliedSuggestions, setAppliedSuggestions] = useState(new Set())

  // ---------------------------------------------------------------------------
  // 1. Target Opportunity Resolution (Route State / Query Params / Global Window)
  // ---------------------------------------------------------------------------
  const roleParam = searchParams.get("role") || ""
  const compParam = searchParams.get("company") || ""
  const locParam = searchParams.get("location") || ""
  const idParam = searchParams.get("jobId") || ""

  const targetJob = useMemo(() => {
    if (location.state?.job) return location.state.job
    if (location.state?.targetJob) return location.state.targetJob
    if (roleParam) {
      return {
        id: idParam || undefined,
        title: roleParam,
        company: compParam || "Target Company",
        location: locParam || "Remote",
        description: "",
        skills: [],
      }
    }
    if (typeof window !== "undefined" && window.__CAREERFORGE_SELECTED_JOB__) {
      return window.__CAREERFORGE_SELECTED_JOB__
    }
    return null
  }, [roleParam, compParam, locParam, idParam, location.state])

  // ---------------------------------------------------------------------------
  // 2. Initial Data Ingestion & History Load (Runs on mount + retry)
  // ---------------------------------------------------------------------------
  const [reloadTick, setReloadTick] = useState(0)

  const loadHistory = () => {
    setLoading(true)
    setError("")
    setReloadTick((t) => t + 1)
  }

  useEffect(() => {
    let isMounted = true

    async function initialize() {
      try {
        // Fetch resume history and saved jobs in parallel
        const [historyRes] = await Promise.allSettled([
          api.get("/resumes/history"),
          api.get("/jobs"),
        ])

        if (!isMounted) return

        if (historyRes.status === "fulfilled" && historyRes.value?.data) {
          const rawData = historyRes.value.data
          const loadedHistory = Array.isArray(rawData) ? rawData : rawData.items || []
          setHistory(loadedHistory)

          if (loadedHistory.length > 0) {
            const activeResume = loadedHistory[0]
            setResult(activeResume)

            if (typeof window !== "undefined") {
              window.__CAREERFORGE_ACTIVE_RESUME__ = activeResume
            }
          }
        } else if (historyRes.status === "rejected") {
          setError(getApiError(historyRes.reason, "Failed to load resume history."))
        }
      } catch (err) {
        if (isMounted) {
          setError(getApiError(err, "Failed to load resume history."))
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    initialize()

    return () => {
      isMounted = false
    }
  }, [reloadTick])

  // Always keep global active resume synced
  useEffect(() => {
    if (typeof window !== "undefined" && result) {
      window.__CAREERFORGE_ACTIVE_RESUME__ = result
    }
  }, [result])

  // ---------------------------------------------------------------------------
  // 3. Evaluate Target Role Fit when Target Job or Active Resume Changes
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let isMounted = true

    async function evaluateFit() {
      if (!targetJob || !result) return

      try {
        const matchRes = await jobAgentService.matchJob({
          job: targetJob,
          jobId: targetJob.id || targetJob._id,
          role: targetJob.title,
          company: targetJob.company,
          location: targetJob.location,
          description: targetJob.description || `Position for ${targetJob.title} at ${targetJob.company}`,
        })
        if (isMounted && matchRes) {
          setJobMatchResult(matchRes)
        }
      } catch (err) {
        console.warn("Target role fit evaluation error:", err?.message)
      }
    }

    evaluateFit()

    return () => {
      isMounted = false
    }
  }, [targetJob, result])

  // ---------------------------------------------------------------------------
  // 4. Ingestion & File Upload Handlers
  // ---------------------------------------------------------------------------
  const selectFile = (selected) => {
    if (!selected) return
    if (!/\.(pdf|docx|txt)$/i.test(selected.name)) {
      setError("Please select a valid PDF, DOCX, or TXT file.")
      return
    }
    setFile(selected)
    setError("")
  }

  const submitUpload = async () => {
    if (!file && !resumeText.trim()) {
      setError("Please select a resume file (PDF, DOCX, TXT) or paste raw text.")
      return
    }

    try {
      setAnalyzing(true)
      setError("")

      const form = new FormData()
      if (file) form.append("resume", file)
      form.append("resumeText", resumeText)
      form.append("jobDescription", jobDescriptionInput || targetJob?.description || "")
      form.append("title", file?.name || "Uploaded Resume")

      await new Promise((r) => setTimeout(r, 400))

      const { data } = await api.post("/resumes/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      })

      setResult(data)
      setHistory((prev) => [data, ...prev.filter((item) => item.id !== data.id)])
      setShowUploadModal(false)
      setFile(null)
      setResumeText("")
      setJobDescriptionInput("")

      if (typeof window !== "undefined") {
        window.__CAREERFORGE_ACTIVE_RESUME__ = data
      }

      const score = data?.atsScore ?? data?.ats?.overallScore ?? data?.score ?? 0
      localStorage.setItem("resumeScore", String(score))
      setSuccessNotice(`Successfully analyzed "${data.title || "Resume"}". Overall ATS score: ${score}%.`)
    } catch (err) {
      setError(getApiError(err, "Resume analysis failed. Please verify format and try again."))
    } finally {
      setAnalyzing(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Version History & Compare Handlers
  // ---------------------------------------------------------------------------
  const handleSelectVersion = (versionItem) => {
    setResult(versionItem)
    if (typeof window !== "undefined") {
      window.__CAREERFORGE_ACTIVE_RESUME__ = versionItem
    }
    setSuccessNotice(`Loaded version ${versionItem.version || 1}: "${versionItem.title}".`)
    setShowHistoryDrawer(false)
  }

  const toggleCompareId = (id) => {
    setCompareSelection((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      if (prev.length >= 2) return [prev[1], id]
      return [...prev, id]
    })
  }

  const runComparison = async () => {
    if (compareSelection.length !== 2) {
      setError("Select exactly two resume versions to run comparative analysis.")
      return
    }

    try {
      setComparing(true)
      setError("")
      const { data } = await api.get(
        `/resumes/compare?left=${compareSelection[0]}&right=${compareSelection[1]}`
      )
      setComparisonData(data)
    } catch (err) {
      setError(getApiError(err, "Version comparison failed."))
    } finally {
      setComparing(false)
    }
  }

  const handleDeleteResume = async (id) => {
    try {
      await api.delete(`/resumes/${id}`)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      setCompareSelection((prev) => prev.filter((item) => item !== id))
      if (result?.id === id) {
        const remaining = history.filter((item) => item.id !== id)
        setResult(remaining.length > 0 ? remaining[0] : null)
      }
      if (comparisonData) setComparisonData(null)
      setSuccessNotice("Resume version deleted.")
    } catch (err) {
      setError(getApiError(err, "Failed to delete resume version."))
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Non-Destructive AI Suggestion Handlers
  // ---------------------------------------------------------------------------
  const handleApplySuggestion = async (suggestionText, suggestionId) => {
    try {
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(suggestionText)
      }
      setAppliedSuggestions((prev) => new Set([...prev, suggestionId]))
      setSuccessNotice("Suggestion copied to clipboard! Paste it into your working draft.")
    } catch {
      setAppliedSuggestions((prev) => new Set([...prev, suggestionId]))
      setSuccessNotice("Suggestion applied to working review.")
    }
  }

  const handleIgnoreSuggestion = () => {
    setSuccessNotice("Suggestion skipped.")
  }

  // ---------------------------------------------------------------------------
  // 7. Application Preparation (Human Approval Gate)
  // ---------------------------------------------------------------------------
  const handlePrepareApplication = async () => {
    if (!targetJob) {
      setError("Please select a target opportunity before preparing an application.")
      return
    }

    try {
      setError("")
      const payload = {
        job: {
          ...targetJob,
          description:
            targetJob.description ||
            `Full-time opportunity for ${targetJob.title} at ${targetJob.company}. Location: ${targetJob.location}.`,
        },
      }

      await jobAgentService.prepareApplication(payload)
      setSuccessNotice("Tailored application generated with status ready_for_review! Human Approval Gate enforced.")
    } catch (err) {
      setError(getApiError(err, "Failed to prepare application. Ensure target role details are provided."))
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Download Rewritten Job-Ready Resume (PDF / DOCX) & ATS Summary JSON
  // ---------------------------------------------------------------------------
  const [exportingFormat, setExportingFormat] = useState(null)

  // Non-Destructive AI Suggestions (Current vs Suggested vs Reason)
  const aiSuggestions = useMemo(() => buildAiSuggestions(result), [result])

  const handleDownloadImprovedResume = async (exportFormat = "pdf") => {
    if (!result?.id) return
    try {
      setExportingFormat(exportFormat)
      setError("")
      const appliedTexts = aiSuggestions
        .filter((s) => appliedSuggestions.has(s.id))
        .map((s) => s.suggested)

      const response = await api.post(
        `/resumes/${result.id}/export`,
        {
          format: exportFormat,
          jobDescription: jobDescriptionInput || targetJob?.description || "",
          appliedSuggestions: appliedTexts,
          targetRole: targetJob?.title || "",
          company: targetJob?.company || "",
        },
        { responseType: "blob" }
      )

      const blob = response.data instanceof Blob ? response.data : new Blob([response.data])
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const baseTitle = (result.title || "Improved_Resume").replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_")
      a.download = `${baseTitle}_Improved_Resume.${exportFormat}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setSuccessNotice(`Downloaded rewritten job-ready resume (${exportFormat.toUpperCase()}).`)
    } catch (err) {
      setError(getApiError(err, `Failed to export improved ${exportFormat.toUpperCase()} resume.`))
    } finally {
      setExportingFormat(null)
    }
  }

  const handleBenchmarkJd = async (newJobDescription) => {
    if (!result || !newJobDescription) return
    const fallbackText = [
      result.review?.executiveSummary || "",
      Object.values(result.extractedData?.sections || {}).filter(Boolean).join("\n"),
    ].filter(Boolean).join("\n\n")
    if (fallbackText.length < 80) {
      setShowUploadModal(true)
      setJobDescriptionInput(newJobDescription)
      setError("Re-upload or paste full resume text in the modal to benchmark against this Job Description.")
      return
    }
    try {
      setAnalyzing(true)
      setError("")
      const { data } = await api.post("/resumes/upload", {
        documentId: result.documentId,
        title: result.title || "Resume",
        resumeText: fallbackText,
        jobDescription: newJobDescription,
      })
      setResult(data)
      setHistory((prev) => [data, ...prev.filter((item) => item.id !== data.id)])
      setSuccessNotice("Benchmarked active resume against target Job Description.")
    } catch (err) {
      setError(getApiError(err, "Job description benchmark failed."))
    } finally {
      setAnalyzing(false)
    }
  }

  const handleDownloadSummary = () => {
    if (!result) return
    const summaryData = {
      title: result.title,
      version: result.version || 1,
      scoreLabel: result.analysis?.scoreLabel || "Estimated ATS Compatibility Score",
      atsScore: result.atsScore,
      confidence: result.analysis?.confidence || null,
      analysisSource: result.rag?.analysisSource || result.review?.analysisSource || "deterministic_fallback",
      analysisDate: result.createdAt,
      overallVerdict: result.review?.overallVerdict || "Standard",
      categoryScores: result.analysis?.categoryScores || {},
      criteriaBreakdown: result.analysis?.criteriaBreakdown || [],
      skillEvidence: result.analysis?.skillEvidence || null,
      jdComparison: result.analysis?.jdComparison || null,
      structuredRecommendations: result.analysis?.structuredRecommendations || [],
      limitations: result.analysis?.limitations || [],
      strengths: result.analysis?.strengths || [],
      missingKeywords: result.analysis?.missingKeywords || [],
      skills: result.extractedData?.skills?.allSkills || [],
      experienceYears: result.extractedData?.experience?.estimatedYears || 0,
    }

    const blob = new Blob([JSON.stringify(summaryData, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${result.title || "resume"}-intelligence-summary.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // ---------------------------------------------------------------------------
  // 9. Computed Metrics & Data Alignment
  // ---------------------------------------------------------------------------
  const atsScore = result?.atsScore ?? result?.ats?.overallScore ?? 0
  const categoryScores = result?.analysis?.categoryScores || result?.ats?.categoryScores || {}
  const strengths = result?.analysis?.strengths || result?.ats?.strengths || []
  const weaknesses = result?.analysis?.weaknesses || result?.ats?.weaknesses || []
  const missingSkills = useMemo(
    () => result?.analysis?.missingSkills || result?.ats?.missingSkills || [],
    [result]
  )
  const extractedData = useMemo(
    () => result?.extractedData || result?.parsedData || {},
    [result]
  )
  const extractedSkills = useMemo(() => extractedData.skills || {}, [extractedData])
  const experienceData = useMemo(() => extractedData.experience || {}, [extractedData])
  const educationData = useMemo(() => extractedData.education || {}, [extractedData])
  const projectsData = useMemo(() => extractedData.projects || {}, [extractedData])
  const contactData = useMemo(() => extractedData.contact || {}, [extractedData])

  // Section Completeness Calculation
  const completenessChecks = useMemo(() => {
    const certs = extractedData.certifications || {}
    const internships = extractedData.internships || {}
    return [
      { name: "Profile / Contact", detected: Boolean(contactData.email || contactData.phone), details: contactData.email || "Email present" },
      { name: "Education", detected: Boolean(educationData.hasEducation || (educationData.degrees && educationData.degrees.length > 0)), details: educationData.degrees?.join(", ") || "Degrees verified" },
      { name: "Experience", detected: Boolean(experienceData.hasWorkHistory || internships.hasInternships || (experienceData.detectedRoles && experienceData.detectedRoles.length > 0)), details: `~${experienceData.estimatedYears || 0} years` },
      { name: "Projects", detected: Boolean(projectsData.hasProjects || (projectsData.projectItems && projectsData.projectItems.length > 0)), details: `${projectsData.projectItems?.length || projectsData.entries?.length || 0} projects found` },
      { name: "Skills", detected: Boolean(extractedSkills.totalCount > 0 || (extractedSkills.allSkills && extractedSkills.allSkills.length > 0)), details: `${extractedSkills.totalCount || extractedSkills.allSkills?.length || 0} skills` },
      { name: "Certifications", detected: Boolean(certs.hasCertifications || (certs.items && certs.items.length > 0)), details: certs.count > 0 ? `${certs.count} verified` : "Not found in available evidence" },
    ]
  }, [contactData, educationData, experienceData, projectsData, extractedSkills, extractedData])

  const completenessPercentage = useMemo(() => {
    const verified = completenessChecks.filter((c) => c.detected).length
    return Math.round((verified / completenessChecks.length) * 100)
  }, [completenessChecks])

  // Categorized Skills from backend parsed data
  const categorizedSkills = useMemo(() => {
    const categories = ["languages", "frameworks", "databases", "cloud_devops", "tools_testing", "soft_skills"]
    const map = {}
    categories.forEach((cat) => {
      map[cat] = extractedSkills[cat] || []
    })
    return map
  }, [extractedSkills])

  // ---------------------------------------------------------------------------
  // 10. Loading Skeleton State
  // ---------------------------------------------------------------------------
  if (loading && !result) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-32" />
          </div>
        </div>
        <Card className="p-4">
          <Skeleton className="h-12 w-full" />
        </Card>
        <Card className="p-8 text-center space-y-4">
          <Skeleton className="h-28 w-28 rounded-full mx-auto" />
          <Skeleton className="h-5 w-48 mx-auto" />
          <div className="grid grid-cols-3 gap-3 pt-4 max-w-md mx-auto">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </Card>
      </div>
    )
  }

  // Shared Upload / Replace Resume Modal (available across empty & populated states)
  const uploadModalElement = showUploadModal ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Document Ingestion
            </span>
            <h3 className="text-lg font-bold text-slate-900">
              {result ? "Replace Resume" : "Upload Resume"}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close upload modal"
            onClick={() => setShowUploadModal(false)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {error && (
          <Alert variant="danger" dismissible onDismiss={() => setError("")}>
            {error}
          </Alert>
        )}

        {/* File Dropzone */}
        <div
          onClick={() => inputRef.current?.click()}
          className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50"
        >
          <FiUploadCloud className="text-3xl text-indigo-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            {file ? file.name : "Click to browse or drop resume file"}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Supports PDF, DOCX, or TXT (up to 5MB)
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            className="hidden"
            onChange={(e) => selectFile(e.target.files?.[0])}
          />
        </div>

        {/* Or Paste Raw Text */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">
            Or Paste Raw Resume Text
          </label>
          <textarea
            rows={4}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste the raw text of your resume here..."
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
          />
        </div>

        {/* Optional Target Job Description */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">
            Optional Target Job Description
          </label>
          <textarea
            rows={2}
            value={jobDescriptionInput}
            onChange={(e) => setJobDescriptionInput(e.target.value)}
            placeholder="Target job requirements or description..."
            className="w-full text-xs p-2 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowUploadModal(false)}
          >
            Cancel
          </Button>
          <Button
            variant="gradient"
            size="sm"
            loading={analyzing}
            disabled={!file && !resumeText.trim()}
            onClick={submitUpload}
          >
            <FiZap className="mr-1.5" /> Analyze Resume
          </Button>
        </div>
      </div>
    </div>
  ) : null

  // ---------------------------------------------------------------------------
  // 11. Empty State (No Resumes Found)
  // ---------------------------------------------------------------------------
  if (!result) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-12">
        {error && (
          <Alert variant="danger" dismissible onDismiss={() => setError("")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={loadHistory}>
                <FiRefreshCw className="mr-1.5" /> Retry
              </Button>
            </div>
          </Alert>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Resume Analyzer
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Get a clear view of your resume and improve it for your target roles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="gradient"
              onClick={() => setShowUploadModal(true)}
            >
              <FiUploadCloud className="mr-1.5" /> Upload Resume
            </Button>
          </div>
        </div>

        <Card variant="default" className="p-10 text-center max-w-lg mx-auto space-y-4 my-8 rounded-2xl border border-slate-200 shadow-xs">
          <div className="h-14 w-14 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto text-2xl">
            <FiFileText />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              {error ? "Could not load your saved resumes." : "No resume analyzed yet."}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Upload your resume to view your ATS score, discover key improvements, and align with your target roles.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              variant="gradient"
              onClick={() => setShowUploadModal(true)}
            >
              <FiUploadCloud className="mr-1.5" /> Upload Resume
            </Button>
            {error && (
              <Button variant="outline" onClick={loadHistory}>
                <FiRefreshCw className="mr-1.5" /> Retry Load
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => navigate("/profile")}
            >
              <FiUser className="mr-1.5" /> View Career Profile
            </Button>
          </div>
        </Card>

        {uploadModalElement}
      </div>
    )
  }

  // Active AI suggestion for focused workspace
  const currentSug = aiSuggestions[currentSuggestionIndex] || aiSuggestions[0]

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Notifications */}
      {error && (
        <Alert variant="danger" dismissible onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}
      {successNotice && (
        <Alert variant="success" dismissible onDismiss={() => setSuccessNotice("")}>
          {successNotice}
        </Alert>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* 1. HEADER                                                         */}
      {/* ----------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Resume Analyzer
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Get a clear view of your resume and improve it for your target roles.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowHistoryDrawer(true)}
          >
            <FiClock className="mr-1.5" /> View History ({history.length})
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={() => setShowUploadModal(true)}
          >
            <FiUploadCloud className="mr-1.5" /> Upload Resume
          </Button>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 2. CURRENT RESUME CARD (Compact)                                  */}
      {/* ----------------------------------------------------------------- */}
      <Card variant="default" className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 text-xl shrink-0">
              <FiFileText />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 truncate max-w-xs sm:max-w-md">
                  {result?.title || result?.fileName || "Resume Document"}
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  v{result?.version || 1}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Last analyzed: {result?.createdAt ? new Date(result.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Today"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowUploadModal(true)}
            >
              <FiRefreshCw className="mr-1.5" /> Replace Resume
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowContentDrawer(true)}
            >
              <FiEye className="mr-1.5" /> View Resume Details
            </Button>
          </div>
        </div>
      </Card>

      {/* ----------------------------------------------------------------- */}
      {/* 2B. TRUST TELEMETRY & PARSING DIAGNOSTICS                         */}
      {/* ----------------------------------------------------------------- */}
      <AnalysisTrustBanner result={result} />

      {/* ----------------------------------------------------------------- */}
      {/* 3. MAIN SCORE CARD (Visual Focus)                                 */}
      {/* ----------------------------------------------------------------- */}
      <Card variant="default" className="p-6 sm:p-8 bg-white border border-slate-200/80 rounded-2xl shadow-xs text-center space-y-6">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {result.analysis?.scoreLabel || "Estimated ATS Compatibility Score"}
          </span>
          <h2 className="text-lg font-bold text-slate-900">
            Resume Score
          </h2>
        </div>

        <div className="flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            <ProgressRing
              progress={atsScore}
              size={130}
              strokeWidth={10}
              colorClass={
                atsScore >= 80 ? "text-emerald-500" :
                atsScore >= 65 ? "text-teal-500" :
                atsScore >= 50 ? "text-amber-500" : "text-rose-500"
              }
            />
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                {atsScore}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                out of 100
              </span>
            </div>
          </div>

          <p className="text-sm font-medium text-slate-700 mt-3 max-w-md">
            {result.review?.overallVerdict || (
              atsScore >= 80 ? "Good resume — a few areas can be improved." :
              atsScore >= 65 ? "Solid foundation — optimizations needed for higher ATS match." :
              "Critical gaps detected — follow improvement recommendations."
            )}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 max-w-lg mx-auto">
          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100/80">
            <span className="text-[11px] font-medium text-slate-500 uppercase block">
              ATS Score
            </span>
            <span className="text-lg font-bold text-slate-900 mt-0.5 block">
              {atsScore}%
            </span>
          </div>
          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100/80">
            <span className="text-[11px] font-medium text-slate-500 uppercase block">
              Completeness
            </span>
            <span className="text-lg font-bold text-slate-900 mt-0.5 block">
              {completenessPercentage}%
            </span>
          </div>
          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100/80">
            <span className="text-[11px] font-medium text-slate-500 uppercase block">
              Skills Coverage
            </span>
            <span className="text-lg font-bold text-slate-900 mt-0.5 block">
              {extractedSkills.totalCount || extractedSkills.allSkills?.length || 0}
            </span>
          </div>
        </div>
      </Card>

      {/* ----------------------------------------------------------------- */}
      {/* 4. KEY IMPROVEMENTS                                               */}
      {/* ----------------------------------------------------------------- */}
      <Card variant="default" className="p-6 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Key Improvements
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              The most important findings to optimize your interview chances
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAtsDrawer(true)}
          >
            <FiSliders className="mr-1.5" /> View All
          </Button>
        </div>

        <div className="space-y-2.5">
          {/* Top 2-3 weaknesses / warnings */}
          {weaknesses.slice(0, 3).map((w, idx) => (
            <div
              key={`weak-item-${idx}`}
              className="flex items-start gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-200/60 text-xs"
            >
              <FiAlertCircle className="text-amber-600 text-sm mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <span className="font-semibold text-amber-900 block">
                  {w}
                </span>
              </div>
            </div>
          ))}

          {/* Top 1-2 verified strengths */}
          {strengths.slice(0, 2).map((s, idx) => (
            <div
              key={`strength-item-${idx}`}
              className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/60 text-xs"
            >
              <FiCheckCircle className="text-emerald-600 text-sm mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <span className="font-semibold text-emerald-900 block">
                  {s}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 text-center">
          <Button
            variant="ghost"
            size="sm"
            className="text-indigo-600 hover:text-indigo-700 text-xs font-semibold"
            onClick={() => setShowAtsDrawer(true)}
          >
            View detailed 10-category ATS breakdown →
          </Button>
        </div>
      </Card>

      {/* ----------------------------------------------------------------- */}
      {/* 5. CONTEXTUAL TARGET JOB & SKILLS SUMMARY                         */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Target Job Card */}
        <Card variant="default" className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Target Role
            </span>
            {targetJob && (
              <Badge variant="indigo" size="sm">
                {jobMatchResult?.score ? `${jobMatchResult.score}% Fit` : "Context Active"}
              </Badge>
            )}
          </div>

          {targetJob ? (
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {targetJob.title}
              </h3>
              <p className="text-xs text-slate-500">
                {targetJob.company} {targetJob.location ? `· ${targetJob.location}` : ""}
              </p>
              <p className="text-xs text-slate-600 pt-1">
                Resume fit available.
              </p>
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-center"
                  onClick={() => navigate(`/job-match-analyzer?role=${encodeURIComponent(targetJob.title)}&company=${encodeURIComponent(targetJob.company)}`)}
                >
                  <FiTarget className="mr-1.5" /> View Job Fit
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Analyze your resume against a job
              </h3>
              <p className="text-xs text-slate-500">
                Compare your resume skills and experience against a specific target role.
              </p>
              <div className="pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-center"
                  onClick={() => navigate("/job-tracker")}
                >
                  <FiBriefcase className="mr-1.5" /> Choose Job
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Skills Summary Card */}
        <Card variant="default" className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Skills
            </span>
            <Badge variant="default" size="sm">
              {extractedSkills.totalCount || extractedSkills.allSkills?.length || 0} Detected
            </Badge>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              {extractedSkills.totalCount || extractedSkills.allSkills?.length || 0} skills detected
            </h3>
            <p className="text-xs text-slate-500">
              {missingSkills.length > 0
                ? `${missingSkills.length} target-role skill${missingSkills.length === 1 ? '' : 's'} missing`
                : "All primary competencies verified in resume."}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(extractedSkills.allSkills || []).slice(0, 5).map((skill, idx) => (
                <span key={`pill-${idx}`} className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                  {skill}
                </span>
              ))}
              {(extractedSkills.allSkills || []).length > 5 && (
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 text-slate-400 font-medium">
                  +{ (extractedSkills.allSkills || []).length - 5 } more
                </span>
              )}
            </div>
            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center"
                onClick={() => setShowSkillsDrawer(true)}
              >
                <FiCode className="mr-1.5" /> View Skills
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 6. NEXT ACTIONS ("What do you want to do next?")                  */}
      {/* ----------------------------------------------------------------- */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            What do you want to do next?
          </h2>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-indigo-600 hover:text-indigo-700"
            onClick={() => setShowChatDrawer(true)}
          >
            <FiBookOpen className="mr-1.5" /> Ask about my resume
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Improve Resume */}
          <div
            onClick={() => setShowImproveWorkspace(true)}
            className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer space-y-2 group"
          >
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center text-lg group-hover:scale-105 transition-transform">
              <FiZap />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Improve Resume
              </h4>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                Review step-by-step AI metric bullet rewrites.
              </p>
            </div>
          </div>

          {/* 2. Check Against a Job */}
          <div
            onClick={() => navigate(targetJob ? `/job-match-analyzer?role=${encodeURIComponent(targetJob.title)}&company=${encodeURIComponent(targetJob.company)}` : "/job-tracker")}
            className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer space-y-2 group"
          >
            <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center text-lg group-hover:scale-105 transition-transform">
              <FiTarget />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Check Against a Job
              </h4>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                Benchmark keyword match in Job Match Analyzer.
              </p>
            </div>
          </div>

          {/* 3. Practice Missing Skills */}
          <div
            onClick={() => {
              const skill = missingSkills[0] || (extractedSkills.allSkills && extractedSkills.allSkills[0]) || "React"
              navigate(`/practice?skill=${encodeURIComponent(skill)}`)
            }}
            className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-emerald-300 hover:shadow-sm transition-all cursor-pointer space-y-2 group"
          >
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-lg group-hover:scale-105 transition-transform">
              <FiTrendingUp />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                Practice Missing Skills
              </h4>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {missingSkills.length > 0 ? `Practice ${missingSkills[0]}` : "Take assessments on skills."}
              </p>
            </div>
          </div>

          {/* 4. Prepare Application */}
          <div
            onClick={handlePrepareApplication}
            className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer space-y-2 group"
          >
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center text-lg group-hover:scale-105 transition-transform">
              <FiShield />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                Prepare Application
              </h4>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                Create package with Human Approval Gate.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 7. ADVANCED RAG INTELLIGENCE PANELS                               */}
      {/* ----------------------------------------------------------------- */}
      <ExplainableCriteriaPanel criteriaBreakdown={result?.analysis?.criteriaBreakdown || result?.ats?.criteriaBreakdown || []} />

      <SkillEvidenceBreakdown skillEvidence={result?.analysis?.skillEvidence || result?.ats?.skillEvidence} />

      <JdComparisonPanel result={result} onBenchmarkJd={handleBenchmarkJd} analyzing={analyzing} />

      <RecommendationsAndLimitationsPanel result={result} />

      {/* ----------------------------------------------------------------- */}
      {/* DRAWER 1: ATS DETAILS DRAWER                                      */}
      {/* ----------------------------------------------------------------- */}
      {showAtsDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-xl h-full bg-white shadow-2xl p-6 flex flex-col justify-between space-y-4 overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Comprehensive ATS Evaluation
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">
                    ATS Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAtsDrawer(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                >
                  <FiX className="text-lg" />
                </button>
              </div>

              {/* 10 Category Breakdown */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase text-slate-400">
                  10 Heuristic Diagnostic Categories
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { key: "formatting", label: "Formatting & Parsability" },
                    { key: "experience", label: "Work Experience Quality" },
                    { key: "projects", label: "Project Portfolio Evidence" },
                    { key: "skills", label: "Technical Skills Coverage" },
                    { key: "education", label: "Education & Credentials" },
                    { key: "keywords", label: "Industry Keyword Density" },
                    { key: "readability", label: "Readability & Scannability" },
                    { key: "actionVerbs", label: "Action Verbs & Impact" },
                    { key: "grammar", label: "Grammar & Presentation" },
                    { key: "achievements", label: "Measurable Achievements" },
                  ].map((cat) => {
                    const score = categoryScores[cat.key] ?? atsScore
                    const status = score >= 80 ? "GOOD" : score >= 60 ? "NEEDS ATTENTION" : "MISSING"
                    const badgeVariant = score >= 80 ? "emerald" : score >= 60 ? "amber" : "rose"
                    return (
                      <div key={cat.key} className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-800">
                            {cat.label}
                          </span>
                          <Badge variant={badgeVariant} size="sm">
                            {status}
                          </Badge>
                        </div>
                        <ProgressBar value={score} max={100} size="sm" variant={score >= 80 ? "success" : score >= 60 ? "warning" : "danger"} />
                        <span className="text-[10px] text-slate-400 text-right block font-mono">
                          {score}%
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Verified Strengths */}
              {strengths.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase text-emerald-700">
                    Verified ATS Strengths
                  </h4>
                  <div className="space-y-1.5">
                    {strengths.map((s, idx) => (
                      <div key={`str-drawer-${idx}`} className="flex items-start gap-2 p-2.5 rounded-lg bg-emerald-50/70 text-xs text-emerald-900 border border-emerald-100">
                        <FiCheckCircle className="text-emerald-600 mt-0.5 shrink-0" />
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Areas Needing Attention */}
              {weaknesses.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase text-amber-700">
                    Areas Needing Attention
                  </h4>
                  <div className="space-y-1.5">
                    {weaknesses.map((w, idx) => (
                      <div key={`weak-drawer-${idx}`} className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50/70 text-xs text-amber-900 border border-amber-100">
                        <FiAlertCircle className="text-amber-600 mt-0.5 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => setShowAtsDrawer(false)}
              >
                Close ATS Details
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* DRAWER 2: RESUME CONTENT DETAILS DRAWER                           */}
      {/* ----------------------------------------------------------------- */}
      {showContentDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-xl h-full bg-white shadow-2xl p-6 flex flex-col justify-between space-y-4 overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Parsed Document Audit
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">
                    Resume Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowContentDrawer(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                >
                  <FiX className="text-lg" />
                </button>
              </div>

              {/* Section Evidence List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase text-slate-400">
                  Section Verification
                </h4>
                <div className="space-y-2">
                  {completenessChecks.map((sec, idx) => (
                    <div key={`sec-${idx}`} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-800 block">
                          {sec.name}
                        </span>
                        <span className="text-slate-500 text-[11px]">
                          {sec.details}
                        </span>
                      </div>
                      <Badge variant={sec.detected ? "emerald" : "default"} size="sm">
                        {sec.detected ? "Detected" : "Not Found"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Experience Highlight Bullets */}
              {experienceData.highlights && experienceData.highlights.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase text-slate-600">
                    Experience Highlights
                  </h4>
                  <div className="space-y-1.5">
                    {experienceData.highlights.map((h, idx) => (
                      <div key={`hl-${idx}`} className="p-2.5 rounded-lg bg-slate-50 text-xs text-slate-700 border border-slate-100">
                        • {h}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Projects */}
              {projectsData.projectItems && projectsData.projectItems.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase text-slate-600">
                    Project Evidence
                  </h4>
                  <div className="space-y-1.5">
                    {projectsData.projectItems.map((p, idx) => (
                      <div key={`proj-${idx}`} className="p-2.5 rounded-lg bg-slate-50 text-xs text-slate-700 border border-slate-100">
                        • {typeof p === "string" ? p : p.name || JSON.stringify(p)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Document Stats */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-center">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-[11px] text-slate-500 uppercase block">Word Count</span>
                  <span className="text-sm font-bold text-slate-800">{extractedData.wordCount || 0}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-[11px] text-slate-500 uppercase block">Character Count</span>
                  <span className="text-sm font-bold text-slate-800">{extractedData.characterCount || 0}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="gradient"
                  size="sm"
                  className="justify-center"
                  loading={exportingFormat === "pdf"}
                  onClick={() => handleDownloadImprovedResume("pdf")}
                >
                  <FiDownload className="mr-1.5" /> Improved PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-center"
                  loading={exportingFormat === "docx"}
                  onClick={() => handleDownloadImprovedResume("docx")}
                >
                  <FiDownload className="mr-1.5" /> Improved DOCX
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex-1 justify-center text-xs"
                  onClick={handleDownloadSummary}
                >
                  <FiDownload className="mr-1.5" /> ATS Report JSON
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1 justify-center"
                  onClick={() => setShowContentDrawer(false)}
                >
                  Close Details
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* DRAWER 3: SKILLS DETAILS DRAWER                                   */}
      {/* ----------------------------------------------------------------- */}
      {showSkillsDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-xl h-full bg-white shadow-2xl p-6 flex flex-col justify-between space-y-4 overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Competency Matrix
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">
                    Skills Intelligence
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSkillsDrawer(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                >
                  <FiX className="text-lg" />
                </button>
              </div>

              {/* Categorized Skills */}
              <div className="space-y-4">
                {Object.values(categorizedSkills).flat().length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                      No parsed skills detected in this resume version.
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Upload an updated resume or build target role skills in Practice Center.
                    </p>
                    <div className="pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate("/practice")}
                      >
                        Explore Practice Center
                      </Button>
                    </div>
                  </div>
                ) : (
                  Object.entries(categorizedSkills).map(([catKey, skills]) => {
                    if (!skills || skills.length === 0) return null
                    return (
                      <div key={catKey} className="space-y-2">
                      <span className="text-xs font-bold uppercase text-slate-500">
                        {SKILL_CATEGORY_LABELS[catKey] || catKey}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {skills.map((skill, idx) => (
                          <div
                            key={`${catKey}-${idx}`}
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
                          >
                            <span>{skill}</span>
                            <button
                              type="button"
                              title={`Learn ${skill}`}
                              onClick={() => navigate(`/learning?skill=${encodeURIComponent(skill)}`)}
                              className="text-[10px] text-indigo-600 hover:underline ml-1"
                            >
                              Learn
                            </button>
                            <button
                              type="button"
                              title={`Practice ${skill}`}
                              onClick={() => navigate(`/practice?skill=${encodeURIComponent(skill)}`)}
                              className="text-[10px] text-emerald-600 hover:underline ml-1"
                            >
                              Practice
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                    )
                  })
                )}
              </div>

              {/* Missing Skills */}
              {missingSkills.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <span className="text-xs font-bold uppercase text-rose-600">
                    Missing Role Skills & Gaps
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {missingSkills.map((ms, idx) => (
                      <div
                        key={`ms-${idx}`}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
                      >
                        <span>+ {ms}</span>
                        <button
                          type="button"
                          onClick={() => navigate(`/practice?skill=${encodeURIComponent(ms)}`)}
                          className="text-[10px] text-rose-700 hover:underline ml-1 font-semibold"
                        >
                          Practice
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => setShowSkillsDrawer(false)}
              >
                Close Skills
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 4: IMPROVE MY RESUME FOCUSED WORKSPACE                      */}
      {/* ----------------------------------------------------------------- */}
      {showImproveWorkspace && currentSug && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Focused Optimization Workspace
                </span>
                <h3 className="text-lg font-bold text-slate-900">
                  Improve My Resume
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowImproveWorkspace(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            {/* Step Counter */}
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Suggestion {currentSuggestionIndex + 1} of {aiSuggestions.length}
              </span>
              <Badge variant="indigo" size="sm">
                {currentSug.type}
              </Badge>
            </div>

            {/* Suggestion Card: Current -> Suggested -> Reason */}
            <div className="space-y-3.5">
              <div>
                <span className="text-xs font-bold text-slate-500 block uppercase">
                  Current Text
                </span>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 mt-1 italic">
                  {currentSug.current}
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-indigo-600 block uppercase">
                  AI Suggested Optimization
                </span>
                <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-200 text-xs text-slate-900 font-medium mt-1">
                  {currentSug.suggested}
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-slate-500 block uppercase">
                  Reason
                </span>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {currentSug.reason}
                </p>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                disabled={currentSuggestionIndex === 0}
                onClick={() => setCurrentSuggestionIndex((prev) => Math.max(0, prev - 1))}
              >
                Previous
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    handleIgnoreSuggestion()
                    if (currentSuggestionIndex < aiSuggestions.length - 1) {
                      setCurrentSuggestionIndex((prev) => prev + 1)
                    } else {
                      setShowImproveWorkspace(false)
                    }
                  }}
                >
                  Skip
                </Button>
                <Button
                  variant="gradient"
                  size="sm"
                  onClick={() => {
                    handleApplySuggestion(currentSug.suggested, currentSug.id)
                  }}
                >
                  <FiCheck className="mr-1.5" />
                  {appliedSuggestions.has(currentSug.id) ? "Applied to Draft" : "Apply Suggestion"}
                </Button>
              </div>

              <Button
                variant="outline"
                size="sm"
                disabled={currentSuggestionIndex >= aiSuggestions.length - 1}
                onClick={() => setCurrentSuggestionIndex((prev) => Math.min(aiSuggestions.length - 1, prev + 1))}
              >
                Next
              </Button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-500">
                Export rewritten job-ready resume with applied edits:
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="xs"
                  loading={exportingFormat === "pdf"}
                  onClick={() => handleDownloadImprovedResume("pdf")}
                >
                  <FiDownload className="mr-1" /> Export PDF
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  loading={exportingFormat === "docx"}
                  onClick={() => handleDownloadImprovedResume("docx")}
                >
                  <FiDownload className="mr-1" /> Export DOCX
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* DRAWER 5: RESUME VERSION HISTORY DRAWER                           */}
      {/* ----------------------------------------------------------------- */}
      {showHistoryDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-xl h-full bg-white shadow-2xl p-6 flex flex-col justify-between space-y-4 overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Version Ledger & Comparison
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">
                    Resume History
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                >
                  <FiX className="text-lg" />
                </button>
              </div>

              <div className="space-y-3">
                {history.map((item) => {
                  const isSelected = compareSelection.includes(item.id)
                  const isActive = result?.id === item.id
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isActive
                          ? "border-indigo-500 bg-indigo-50/20"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FiFileText className="text-indigo-600" />
                          <h4 className="text-sm font-semibold text-slate-900 truncate max-w-xs">
                            {item.title}
                          </h4>
                          {isActive && (
                            <Badge variant="indigo" size="sm">
                              Active
                            </Badge>
                          )}
                        </div>
                        <Badge variant="default" size="sm">
                          ATS: {item.atsScore || item.score || 0}%
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 text-xs">
                        <span className="text-slate-400">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Saved"}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleCompareId(item.id)}
                            className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                              isSelected
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {isSelected ? "Comparing" : "Compare"}
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => handleSelectVersion(item)}
                              className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                            >
                              Load
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteResume(item.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="Delete version"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    </div>
                    )
                  })}
              </div>

              {/* Comparative Analysis Result */}
              {compareSelection.length === 2 && (
                <div className="pt-2 border-t border-slate-100">
                  <Button
                    variant="gradient"
                    size="sm"
                    className="w-full justify-center"
                    loading={comparing}
                    onClick={runComparison}
                  >
                    Run Comparative Analysis
                  </Button>
                </div>
              )}

              {comparisonData && (
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2 mt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900">
                      Comparative Delta Overview
                    </h4>
                    <Badge variant={(comparisonData.scoreChange ?? 0) >= 0 ? "emerald" : "rose"} size="sm">
                      {(comparisonData.scoreChange ?? 0) >= 0 ? `+${comparisonData.scoreChange || 0}` : comparisonData.scoreChange} pts
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2 bg-white rounded-lg border border-slate-100">
                      <span className="text-slate-400 block text-[10px]">Left Score</span>
                      <span className="font-bold text-slate-800">{comparisonData.left?.atsScore ?? comparisonData.left?.score ?? 0}%</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg border border-slate-100">
                      <span className="text-slate-400 block text-[10px]">Right Score</span>
                      <span className="font-bold text-slate-800">{comparisonData.right?.atsScore ?? comparisonData.right?.score ?? 0}%</span>
                    </div>
                  </div>
                  {comparisonData.addedSkills?.length > 0 && (
                    <p className="text-[11px] text-emerald-700">
                      <span className="font-semibold">Added Skills:</span> {comparisonData.addedSkills.join(", ")}
                    </p>
                  )}
                  {comparisonData.resolvedWeaknesses?.length > 0 && (
                    <p className="text-[11px] text-indigo-700">
                      <span className="font-semibold">Resolved Weaknesses:</span> {comparisonData.resolvedWeaknesses.length}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => setShowHistoryDrawer(false)}
              >
                Close History
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* DRAWER 6: ASK ABOUT RESUME (RAG CHAT)                             */}
      {/* ----------------------------------------------------------------- */}
      {showChatDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-xl h-full bg-white shadow-2xl p-6 flex flex-col justify-between space-y-4 overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Interactive Resume Q&A
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">
                    Ask About Your Resume
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChatDrawer(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                >
                  <FiX className="text-lg" />
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Ask targeted questions about your skills, bullet phrasing, and experience evidence.
              </p>

              <ResumeChat resumeId={result?.id} />
            </div>

            <div className="pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => setShowChatDrawer(false)}
              >
                Close Chat
              </Button>
            </div>
          </div>
        </div>
      )}

      {uploadModalElement}
    </div>
  )
}

export default ResumeAnalyzer
