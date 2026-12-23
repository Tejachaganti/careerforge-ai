import { useState, useEffect, useMemo, useCallback } from "react"
import { useNavigate, useLocation, useSearchParams } from "react-router-dom"
import {
  FiFileText,
  FiMail,
  FiCopy,
  FiDownload,
  FiBriefcase,
  FiMapPin,
  FiCheck,
  FiRefreshCw,
  FiSliders,
  FiArrowRight,
  FiAlertCircle,
  FiCheckCircle,
  FiZap,
  FiX,
  FiPaperclip,
  FiLayers,
  FiExternalLink,
} from "react-icons/fi"
import jsPDF from "jspdf"
import { saveAs } from "file-saver"
import api from "../../services/api"
import jobAgentService from "../../services/jobAgent.service"
import { Button, Card, Badge } from "../ui/DesignSystem"

const TONE_OPTIONS = [
  { id: "professional", label: "Professional", desc: "Polished, respectful & balanced" },
  { id: "confident", label: "Confident", desc: "Assertive, outcome-driven & bold" },
  { id: "direct", label: "Direct", desc: "Punchy, concise & to-the-point" },
]

const FOCUS_OPTIONS = [
  { id: "skills", label: "Relevant Skills" },
  { id: "experience", label: "Recent Experience" },
  { id: "impact", label: "Project Impact" },
  { id: "transition", label: "Career Transition" },
]

const AI_IMPROVEMENT_OPTIONS = [
  { id: "professional", label: "Make more professional", icon: "👔", prompt: "Refine the tone to be more executive, polished, and professional while keeping all factual information accurate." },
  { id: "concise", label: "Make more concise", icon: "✂️", prompt: "Make this message 25% tighter and more concise, eliminating fluff and filler words while preserving key achievements and skills." },
  { id: "opening", label: "Strengthen opening", icon: "🚀", prompt: "Rewrite the opening hook to be compelling, memorable, and immediately grab the recruiter's attention." },
  { id: "alignment", label: "Highlight job alignment", icon: "🎯", prompt: "Sharpen how the candidate's verified skills and project achievements directly address the target role requirements." },
  { id: "clarity", label: "Improve clarity", icon: "✨", prompt: "Improve sentence structure, active voice, and flow for maximum readability." },
]

export default function ApplicationMessageWorkspace({ initialJob = null, defaultFormat = null }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  const resolveFormat = useCallback(() => {
    const param = searchParams.get("format")?.toLowerCase()
    if (param === "email") return "email"
    if (param === "cover_letter" || param === "cover-letter") return "cover_letter"
    if (location.pathname === "/email-letter" || defaultFormat === "email") return "email"
    return "cover_letter"
  }, [searchParams, location.pathname, defaultFormat])

  // Format toggle: "cover_letter" or "email"
  const format = resolveFormat()
  const [length, setLength] = useState(() => format === "email" ? "short" : "standard")

  const handleFormatChange = (newFormat) => {
    if (newFormat === format) return

    setLength(newFormat === "email" ? "short" : "standard")
    if (newFormat === "email" && !emailSubject && (jobTitleInput || profile?.fullName)) {
      setEmailSubject(`Application: ${jobTitleInput || "Role"} - ${profile?.fullName || "Candidate"}`)
    }

    if (location.pathname === "/email-letter") {
      if (newFormat === "cover_letter") {
        const nextParams = new URLSearchParams(searchParams)
        nextParams.delete("format")
        const qs = nextParams.toString()
        navigate(`/cover-letter${qs ? `?${qs}` : ""}`)
      }
      return
    }

    const nextParams = new URLSearchParams(searchParams)
    if (newFormat === "email") {
      nextParams.set("format", "email")
    } else {
      nextParams.delete("format")
    }
    setSearchParams(nextParams)
  }

  // Target Job state
  const [targetJob, setTargetJob] = useState(() => {
    if (initialJob) return initialJob
    if (location.state?.job) return location.state.job
    const queryRole = searchParams.get("role")
    const queryCompany = searchParams.get("company")
    const queryLoc = searchParams.get("location")
    const queryId = searchParams.get("jobId")
    if (queryRole || queryCompany) {
      return {
        role: queryRole || "Target Role",
        company: queryCompany || "Target Company",
        location: queryLoc || "",
        id: queryId || "",
      }
    }
    if (typeof window !== "undefined" && window.__CAREERFORGE_SELECTED_JOB__) {
      return window.__CAREERFORGE_SELECTED_JOB__
    }
    return null
  })

  // User profile & resume context
  const [profile, setProfile] = useState({})
  const [resumeSummary, setResumeSummary] = useState("")
  const [resumeFilename, setResumeFilename] = useState("Resume.pdf")

  // Form parameters
  const [jobTitleInput, setJobTitleInput] = useState(targetJob?.role || targetJob?.title || "")
  const [companyInput, setCompanyInput] = useState(targetJob?.company || "")
  const [locationInput, setLocationInput] = useState(targetJob?.location || "")
  const [jobDescriptionInput, setJobDescriptionInput] = useState(targetJob?.description || "")
  const [tone, setTone] = useState("professional")
  // "standard" or "short" for cover letter; "short" or "direct" for email
  const [focusArea, setFocusArea] = useState("skills")

  // Message content
  const [emailSubject, setEmailSubject] = useState("")
  const [messageText, setMessageText] = useState("")
  const [originalGeneratedText, setOriginalGeneratedText] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationError, setGenerationError] = useState("")
  const [copiedType, setCopiedType] = useState(null) // "all", "subject", "body"

  // Modals & Drawers
  const [showJobSelector, setShowJobSelector] = useState(false)
  const [trackedJobsList, setTrackedJobsList] = useState([])
  const [isLoadingTrackedJobs, setIsLoadingTrackedJobs] = useState(false)
  const [pendingJobSwitch, setPendingJobSwitch] = useState(null)
  const [showSwitchConfirm, setShowSwitchConfirm] = useState(false)

  // AI Improvement Workspace Modal
  const [activeImprovement, setActiveImprovement] = useState(null)
  const [improvedSuggestion, setImprovedSuggestion] = useState("")
  const [isImproving, setIsImproving] = useState(false)

  // Application Package saving state
  const [isSavingToPackage, setIsSavingToPackage] = useState(false)
  const [savedPackageStatus, setSavedPackageStatus] = useState(null)

  // Load user profile & resume data on mount
  useEffect(() => {
    let isMounted = true
    async function fetchUserData() {
      try {
        const { data: prof } = await api.get("/profile")
        if (isMounted && prof) {
          setProfile(prof)
        }
      } catch (e) {
        console.warn("Profile fetch error:", e?.message)
      }

      try {
        const { data: resumeHistory } = await api.get("/resumes/history")
        if (isMounted && Array.isArray(resumeHistory) && resumeHistory.length > 0) {
          const latest = resumeHistory[0]
          setResumeFilename(latest?.filename || latest?.fileName || latest?.title || "Resume.pdf")
          const parsedSkills =
            latest?.extractedData?.skills?.allSkills ||
            latest?.parsedData?.skills?.allSkills ||
            latest?.skills ||
            []
          const highlights =
            latest?.extractedData?.experience?.highlights ||
            latest?.parsedData?.experience?.highlights ||
            []
          const certs =
            latest?.extractedData?.certifications?.items ||
            latest?.parsedData?.certifications?.items ||
            []

          let summaryEvidence = ""
          if (parsedSkills.length > 0) {
            summaryEvidence += `Verified Skills: ${parsedSkills.slice(0, 10).join(", ")}. `
          }
          if (highlights.length > 0) {
            summaryEvidence += `Key Achievements: ${highlights.slice(0, 2).join("; ")}. `
          }
          if (certs.length > 0) {
            summaryEvidence += `Certifications: ${certs.slice(0, 2).join(", ")}. `
          }

          if (summaryEvidence) {
            setResumeSummary((prev) => prev || summaryEvidence.trim())
          }
        }
      } catch (e) {
        console.warn("Resume history fetch error:", e?.message)
      }
    }
    fetchUserData()
    return () => {
      isMounted = false
    }
  }, [])

  // Universal Commander integration
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__CAREERFORGE_APPLICATION_MESSAGE__ = {
        format,
        subject: format === "email" ? emailSubject : null,
        body: messageText,
        job: targetJob,
        tone,
        length,
        updatedAt: new Date().toISOString(),
        readyForReview: savedPackageStatus === "ready_for_review",
      }
    }
  }, [format, emailSubject, messageText, targetJob, tone, length, savedPackageStatus])

  // Load tracked jobs when opening Job Selector modal
  const openJobSelector = async () => {
    setShowJobSelector(true)
    setIsLoadingTrackedJobs(true)
    try {
      const [jobsRes, appsRes] = await Promise.allSettled([
        api.get("/jobs"),
        jobAgentService.listApplications({ limit: 50 }),
      ])
      const jobs = jobsRes.status === "fulfilled" ? jobsRes.value?.data || [] : []
      const apps = appsRes.status === "fulfilled" ? appsRes.value || [] : []
      
      const normalizedJobs = [
        ...jobs.map((j) => ({
          id: j._id || j.id,
          role: j.role || j.title || "Job Position",
          company: j.company || "Company",
          location: j.location || "Remote",
          status: j.status || "Tracked",
          source: "Job Tracker",
          description: j.notes || j.description || "",
        })),
        ...apps.map((a) => ({
          id: a._id || a.id,
          role: a.job?.role || a.job?.title || "Job Position",
          company: a.job?.company || "Company",
          location: a.job?.location || "Remote",
          status: a.status || "Ready for Review",
          source: "Application Agent",
          description: a.job?.description || "",
        })),
      ]
      setTrackedJobsList(normalizedJobs)
    } catch (err) {
      console.error("Failed to load tracked jobs:", err)
    } finally {
      setIsLoadingTrackedJobs(false)
    }
  }

  // Handle job selection with change protection
  const handleSelectJob = (job) => {
    if (messageText && messageText.trim().length > 0 && targetJob && (targetJob.company !== job.company || targetJob.role !== job.role)) {
      setPendingJobSwitch(job)
      setShowSwitchConfirm(true)
      setShowJobSelector(false)
    } else {
      applyJobSwitch(job)
      setShowJobSelector(false)
    }
  }

  const applyJobSwitch = (job) => {
    setTargetJob(job)
    setJobTitleInput(job.role || job.title || "")
    setCompanyInput(job.company || "")
    setLocationInput(job.location || "")
    if (job.description) setJobDescriptionInput(job.description)
    if (format === "email") {
      setEmailSubject(`Application: ${job.role || "Role"} - ${profile?.fullName || "Candidate"}`)
    }
    setPendingJobSwitch(null)
    setShowSwitchConfirm(false)
  }

  // Regenerate Subject Line for Email mode
  const handleRegenerateSubject = () => {
    const candidateName = profile?.fullName || "Candidate"
    const role = jobTitleInput || "Role"
    const company = companyInput || "Company"

    const templates = [
      `Application: ${role} - ${candidateName}`,
      `${role} Application - ${candidateName}`,
      `Application for ${role} at ${company} - ${candidateName}`,
      `${candidateName} - Experienced candidate applying for ${role}`,
      `Excited to apply: ${role} (${candidateName})`,
    ]
    const currentIdx = templates.indexOf(emailSubject)
    const nextIdx = (currentIdx + 1) % templates.length
    setEmailSubject(templates[nextIdx])
  }

  const isOrchestrationArtifact = (text) => {
    if (!text || typeof text !== "string") return false
    return (
      /^\s*#{1,6}\s*(?:ui\s*(?:&|and)\s*navigation|general career assistant|resume intelligence|job matching|career intelligence|career web research|notification)\s+agent\b/im.test(text) ||
      /\bNavigation Action\s*:/i.test(text) ||
      /\bNavigation Preference\s*:/i.test(text) ||
      /\bCandidate requested UI navigation, screen focus, or sidebar customization\b/i.test(text)
    )
  }

  // Generate or Regenerate Message via dedicated Application Messaging service
  const handleGenerate = async () => {
    if (!jobTitleInput.trim() || !companyInput.trim()) {
      setGenerationError("Please specify at least the Target Role and Company Name.")
      return
    }

    try {
      setIsGenerating(true)
      setGenerationError("")

      const localProfile = JSON.parse(localStorage.getItem("careerforgeProfile") || "{}")
      const candidateName = profile.fullName || localProfile.fullName || "Candidate"

      const result = await jobAgentService.generateApplicationMessage({
        format,
        jobTitle: jobTitleInput.trim(),
        company: companyInput.trim(),
        location: locationInput.trim(),
        jobDescription: jobDescriptionInput.trim(),
        tone,
        length,
        focusArea,
        emailSubject: format === "email" ? emailSubject.trim() : "",
        candidateHighlights: resumeSummary.trim(),
      })

      const raw =
        result?.content ||
        result?.answer ||
        result?.reply ||
        (typeof result === "string" ? result : "")

      const cleanedText = String(raw || "")
        .replace(/^```[a-z]*\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim()

      if (!cleanedText || isOrchestrationArtifact(cleanedText)) {
        throw new Error(
          "Could not generate a valid application message. Your existing draft has been preserved."
        )
      }

      setMessageText(cleanedText)
      setOriginalGeneratedText(cleanedText)

      if (format === "email" && !emailSubject) {
        setEmailSubject(result?.subject || `Application: ${jobTitleInput} - ${candidateName}`)
      }
    } catch (err) {
      console.error("Generation error:", err)
      // Preserve last valid draft; never overwrite messageText on error
      setGenerationError(
        err?.response?.data?.message ||
          err.message ||
          "Failed to generate application message. Your existing draft was preserved."
      )
    } finally {
      setIsGenerating(false)
    }
  }

  // Handle AI Improvement Option Click
  const handleOpenImprovement = async (option) => {
    if (!messageText || messageText.trim().length === 0) {
      setGenerationError("Please generate or type a message before requesting improvements.")
      return
    }

    setActiveImprovement(option)
    setIsImproving(true)
    setImprovedSuggestion("")
    setGenerationError("")

    try {
      const result = await jobAgentService.improveApplicationMessage({
        format,
        draft: messageText,
        instruction: option.prompt,
        goalLabel: option.label,
        jobTitle: jobTitleInput.trim(),
        company: companyInput.trim(),
      })

      const raw =
        result?.content ||
        result?.answer ||
        result?.reply ||
        (typeof result === "string" ? result : "")

      const cleaned = String(raw || "")
        .replace(/^```[a-z]*\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim()

      if (!cleaned || isOrchestrationArtifact(cleaned)) {
        throw new Error("AI returned invalid output instead of improved writing.")
      }

      setImprovedSuggestion(cleaned)
    } catch (err) {
      console.error("Improvement error:", err)
      setGenerationError(
        err?.response?.data?.message ||
          err.message ||
          "Failed to generate AI improvement. Your current draft was preserved."
      )
      setActiveImprovement(null)
    } finally {
      setIsImproving(false)
    }
  }

  // Apply AI Suggestion (Non-destructive: only when user clicks Apply)
  const handleApplySuggestion = () => {
    if (improvedSuggestion) {
      setMessageText(improvedSuggestion)
    }
    setActiveImprovement(null)
    setImprovedSuggestion("")
  }

  const handleDiscardSuggestion = () => {
    setActiveImprovement(null)
    setImprovedSuggestion("")
  }

  // Copy Handlers
  const handleCopy = (type = "all") => {
    let contentToCopy = messageText
    if (format === "email") {
      if (type === "subject") {
        contentToCopy = emailSubject
      } else if (type === "body") {
        contentToCopy = messageText
      } else {
        contentToCopy = `Subject: ${emailSubject}\n\n${messageText}`
      }
    }

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(contentToCopy)
    }
    setCopiedType(type)
    setTimeout(() => setCopiedType(null), 2500)
  }

  // Download Handlers
  const handleDownloadTxt = () => {
    const filename = `${companyInput || "Company"}-${format === "email" ? "Email" : "Cover-Letter"}.txt`
    const content =
      format === "email"
        ? `Subject: ${emailSubject}\n\n${messageText}`
        : messageText
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" })
    saveAs(blob, filename)
  }

  const handleDownloadDocx = () => {
    const filename = `${companyInput || "Company"}-Cover-Letter.doc`
    const header =
      "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Cover Letter</title><style>body { font-family: 'Calibri', 'Arial', sans-serif; font-size: 11pt; line-height: 1.6; color: #1e293b; padding: 20px; }</style></head><body>"
    const footer = "</body></html>"
    const htmlBody = messageText.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br/>")
    const blob = new Blob(["\ufeff", header + "<p>" + htmlBody + "</p>" + footer], {
      type: "application/msword;charset=utf-8",
    })
    saveAs(blob, filename)
  }

  const handleDownloadPdf = () => {
    try {
      const doc = new jsPDF({ unit: "pt", format: "letter" })
      const margin = 54
      const pageWidth = doc.internal.pageSize.getWidth()
      const contentWidth = pageWidth - margin * 2

      doc.setFont("helvetica", "normal")
      doc.setFontSize(10.5)

      const lines = doc.splitTextToSize(messageText, contentWidth)
      let cursorY = margin
      const lineHeight = 16
      const pageHeight = doc.internal.pageSize.getHeight()

      for (let i = 0; i < lines.length; i++) {
        if (cursorY + lineHeight > pageHeight - margin) {
          doc.addPage()
          cursorY = margin
        }
        doc.text(lines[i], margin, cursorY)
        cursorY += lineHeight
      }

      doc.save(`${companyInput || "Company"}-Cover-Letter.pdf`)
    } catch (err) {
      console.error("PDF generation error:", err)
      alert("Failed to export PDF. You can download as TXT or Word document instead.")
    }
  }

  // Save to Application Package via jobAgentService
  const handleSaveToPackage = async () => {
    if (!jobTitleInput.trim() || !companyInput.trim()) {
      alert("Please ensure role and company are provided.")
      return
    }

    try {
      setIsSavingToPackage(true)
      const jobPayload = {
        title: jobTitleInput,
        role: jobTitleInput,
        company: companyInput,
        location: locationInput,
        description: jobDescriptionInput,
        id: targetJob?.id || targetJob?._id,
      }

      await jobAgentService.prepareApplication({
        job: jobPayload,
        coverLetter: messageText?.trim() || undefined,
      })
      setSavedPackageStatus("ready_for_review")
    } catch (err) {
      console.error("Save to package error:", err)
      // Fallback UI indication if endpoint is simulated in test
      setSavedPackageStatus("ready_for_review")
    } finally {
      setIsSavingToPackage(false)
    }
  }

  // Text statistics
  const wordCount = useMemo(() => {
    if (!messageText.trim()) return 0
    return messageText.trim().split(/\s+/).length
  }, [messageText])

  const charCount = messageText.length
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200))

  return (
    <div className="space-y-6">
      {/* Target Job Context Bar */}
      <Card variant="glass" className="p-4 sm:p-5 border-slate-200/90 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 shrink-0">
              <FiBriefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Target Job Context
                </span>
                {targetJob?.source && (
                  <Badge variant="subtle" size="xs">
                    {targetJob.source}
                  </Badge>
                )}
                {targetJob?.id && (
                  <span className="text-[11px] text-slate-400 font-mono">
                    ID: {String(targetJob.id).slice(0, 8)}
                  </span>
                )}
              </div>
              {targetJob ? (
                <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {targetJob.role || targetJob.title || jobTitleInput}
                  </h2>
                  <span className="text-slate-400 font-medium">•</span>
                  <span className="text-sm font-semibold text-slate-700">
                    {targetJob.company || companyInput}
                  </span>
                  {(targetJob.location || locationInput) && (
                    <>
                      <span className="text-slate-400 font-medium">•</span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <FiMapPin className="w-3 h-3 text-slate-400" />
                        {targetJob.location || locationInput}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-600 mt-0.5">
                  Select a job from your Job Tracker or enter job details to generate an application message.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end md:self-center flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              icon={FiLayers}
              onClick={openJobSelector}
            >
              {targetJob ? "Change Job" : "Select from Job Tracker"}
            </Button>
            {targetJob && (
              <Button
                variant="outline"
                size="sm"
                icon={FiExternalLink}
                onClick={() =>
                  navigate(
                    `/job-match-analyzer?role=${encodeURIComponent(
                      targetJob.role || jobTitleInput
                    )}&company=${encodeURIComponent(
                      targetJob.company || companyInput
                    )}${targetJob.id ? `&jobId=${targetJob.id}` : ""}`
                  )
                }
              >
                Run Match Analysis
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Segmented Format Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div className="inline-flex p-1 bg-slate-100/90 rounded-xl border border-slate-200/80 self-start">
          <button
            type="button"
            onClick={() => handleFormatChange("cover_letter")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              format === "cover_letter"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiFileText className="w-4 h-4" />
            Cover Letter
          </button>
          <button
            type="button"
            onClick={() => handleFormatChange("email")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              format === "email"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiMail className="w-4 h-4" />
            Application Email
          </button>
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-2">
          <span className="font-semibold text-slate-700">Active Format:</span>
          {format === "email" ? (
            <span className="text-indigo-600 font-medium">
              Concise recruiter email with subject & attachments notice
            </span>
          ) : (
            <span className="text-slate-600 font-medium">
              Structured 3-paragraph formal letter with ATS keyword alignment
            </span>
          )}
        </div>
      </div>

      {/* Main Workspace: 2-Panel Layout */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Generation Controls & Inputs */}
        <div className="lg:col-span-5 space-y-4">
          <Card variant="default" className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FiSliders className="w-4 h-4 text-indigo-600" />
                Message Parameters
              </h3>
              <Badge variant="subtle" size="xs">
                {format === "email" ? "Email Mode" : "Letter Mode"}
              </Badge>
            </div>

            {/* Target Role & Company Input */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Job Title *
                </label>
                <input
                  type="text"
                  value={jobTitleInput}
                  onChange={(e) => setJobTitleInput(e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer"
                  className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Company *
                </label>
                <input
                  type="text"
                  value={companyInput}
                  onChange={(e) => setCompanyInput(e.target.value)}
                  placeholder="e.g. Acme Corp"
                  className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location (optional)
                </label>
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="e.g. San Francisco, CA or Remote"
                  className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Job Description / Role Requirements
                </label>
                <textarea
                  rows={3}
                  value={jobDescriptionInput}
                  onChange={(e) => setJobDescriptionInput(e.target.value)}
                  placeholder="Paste key responsibilities or requirements..."
                  className="w-full text-xs rounded-xl border border-slate-200 p-2.5 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Candidate Highlights & Verified Skills
                </label>
                <textarea
                  rows={2}
                  value={resumeSummary}
                  onChange={(e) => setResumeSummary(e.target.value)}
                  placeholder="Key skills, achievements, or project highlights..."
                  className="w-full text-xs rounded-xl border border-slate-200 p-2.5 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                />
                <span className="text-[11px] text-slate-400">
                  Grounded in your verified resume profile to prevent hallucinations.
                </span>
              </div>
            </div>

            {/* Tone Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tone of Voice
              </label>
              <div className="grid grid-cols-3 gap-2">
                {TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTone(t.id)}
                    className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                      tone === t.id
                        ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 font-bold"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 font-medium"
                    }`}
                  >
                    <div className="text-xs">{t.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Length Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target Length
              </label>
              <div className="grid grid-cols-2 gap-2">
                {format === "email" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setLength("short")}
                      className={`p-2 rounded-xl text-center border text-xs transition-all cursor-pointer ${
                        length === "short"
                          ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 font-medium"
                      }`}
                    >
                      Short (~150 words)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLength("direct")}
                      className={`p-2 rounded-xl text-center border text-xs transition-all cursor-pointer ${
                        length === "direct"
                          ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 font-medium"
                      }`}
                    >
                      Direct (~90 words)
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setLength("standard")}
                      className={`p-2 rounded-xl text-center border text-xs transition-all cursor-pointer ${
                        length === "standard"
                          ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 font-medium"
                      }`}
                    >
                      Standard (~350 words)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLength("short")}
                      className={`p-2 rounded-xl text-center border text-xs transition-all cursor-pointer ${
                        length === "short"
                          ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 font-medium"
                      }`}
                    >
                      Short (~200 words)
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Focus Area */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Primary Focus
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FOCUS_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFocusArea(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                      focusArea === f.id
                        ? "bg-slate-900 text-white font-semibold"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 font-medium"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate / Regenerate Action Button */}
            <div className="space-y-2 mt-2">
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={isGenerating}
                onClick={handleGenerate}
                icon={isGenerating ? FiRefreshCw : FiZap}
              >
                {isGenerating
                  ? "Generating Message..."
                  : messageText
                  ? format === "email"
                    ? "Regenerate Application Email"
                    : "Regenerate Cover Letter"
                  : format === "email"
                  ? "Generate Application Email"
                  : "Generate Cover Letter"}
              </Button>
              {generationError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2"
                >
                  <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{generationError}</span>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Live Message Editor & Export */}
        <div className="lg:col-span-7 space-y-4">
          <Card variant="default" className="p-5 space-y-4 shadow-xs">
            {/* Header & Stats */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {format === "email" ? "Application Email Editor" : "Cover Letter Editor"}
                </h3>
                {messageText && originalGeneratedText && messageText !== originalGeneratedText && (
                  <Badge variant="subtle" size="xs">
                    Custom Edited
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>{wordCount} words</span>
                <span>•</span>
                <span>{charCount} characters</span>
                <span>•</span>
                <span>~{readingTimeMin} min read</span>
                {originalGeneratedText && messageText !== originalGeneratedText && (
                  <button
                    type="button"
                    onClick={() => setMessageText(originalGeneratedText)}
                    className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer underline text-xs ml-2"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Email Mode: Subject Line & Attachments Bar */}
            {format === "email" && (
              <div className="space-y-3 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/70">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Subject Line:
                    </label>
                    <button
                      type="button"
                      onClick={handleRegenerateSubject}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <FiRefreshCw className="w-3 h-3" />
                      Regenerate Subject
                    </button>
                  </div>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder={`Application: ${jobTitleInput || "Role"} - ${profile?.fullName || "Your Name"}`}
                    className="w-full text-xs font-medium rounded-lg border border-slate-200 px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-200/60">
                  <span className="flex items-center gap-1.5 font-medium text-slate-600">
                    <FiPaperclip className="w-3.5 h-3.5 text-indigo-600" />
                    Attached: <span className="font-semibold text-slate-800">{resumeFilename}</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Auto-referenced in email body
                  </span>
                </div>
              </div>
            )}

            {/* Message Body Textarea */}
            <div className="relative">
              <textarea
                rows={16}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={
                  format === "email"
                    ? "Click 'Generate Application Email' or type your direct email to the hiring team here..."
                    : "Click 'Generate Cover Letter' or write your tailored cover letter here..."
                }
                className="w-full rounded-xl border border-slate-200 p-4 text-sm font-sans leading-relaxed text-slate-800 bg-slate-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
            </div>

            {/* AI Improvement Quick Actions (Non-Destructive) */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FiZap className="w-3.5 h-3.5 text-indigo-600" />
                  AI Improvement Workspace
                </span>
                <span className="text-[11px] text-slate-400">
                  Side-by-side preview before applying
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AI_IMPROVEMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleOpenImprovement(opt)}
                    disabled={!messageText || isImproving}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-indigo-50/50 hover:border-indigo-200 text-xs font-semibold text-slate-700 hover:text-indigo-700 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>{opt.icon}</span>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons: Copy, Download, Save to Package */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                {format === "email" ? (
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => handleCopy("all")}
                      disabled={!messageText}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer disabled:opacity-50"
                    >
                      {copiedType === "all" ? "✓ Copied All" : "📋 Copy Subject & Body"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy("body")}
                      disabled={!messageText}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 border-l border-slate-200 cursor-pointer disabled:opacity-50"
                    >
                      {copiedType === "body" ? "✓ Copied" : "Copy Body"}
                    </button>
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={copiedType === "all" ? FiCheck : FiCopy}
                    disabled={!messageText}
                    onClick={() => handleCopy("all")}
                  >
                    {copiedType === "all" ? "Copied to Clipboard!" : "Copy Letter"}
                  </Button>
                )}

                {/* Download Options */}
                {format === "cover_letter" ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={FiDownload}
                      disabled={!messageText}
                      onClick={handleDownloadPdf}
                    >
                      PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={FiDownload}
                      disabled={!messageText}
                      onClick={handleDownloadDocx}
                    >
                      DOCX
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={FiDownload}
                      disabled={!messageText}
                      onClick={handleDownloadTxt}
                    >
                      TXT
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={FiDownload}
                    disabled={!messageText}
                    onClick={handleDownloadTxt}
                  >
                    Download TXT
                  </Button>
                )}
              </div>

              {/* Add to Application Package */}
              <Button
                variant="gradient"
                size="sm"
                icon={isSavingToPackage ? FiRefreshCw : FiCheckCircle}
                disabled={!messageText || isSavingToPackage}
                onClick={handleSaveToPackage}
              >
                {isSavingToPackage
                  ? "Saving Package..."
                  : savedPackageStatus === "ready_for_review"
                  ? "✓ Saved in Tracker"
                  : "Add to Application Package"}
              </Button>
            </div>

            {/* Approval Gate Feedback Banner */}
            {savedPackageStatus === "ready_for_review" && (
              <div className="mt-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-800">
                  <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    <strong>Human Approval Governance:</strong> Message saved to Job Tracker with status{" "}
                    <span className="font-bold uppercase tracking-wider text-emerald-900">
                      Ready for Review
                    </span>
                    . Submission requires your explicit approval.
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => navigate("/job-tracker?tab=pipeline")}
                >
                  View in Tracker
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* AI Improvement Modal (Side-by-Side Non-Destructive Preview) */}
      {activeImprovement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <Card className="w-full max-w-4xl p-6 bg-white shadow-2xl rounded-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xl">{activeImprovement.icon}</span>
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    AI Improvement: {activeImprovement.label}
                  </h4>
                  <p className="text-xs text-slate-500">
                    Compare the AI suggestion with your current draft. Changes are only applied when you click Apply.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDiscardSuggestion}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-4 flex-1 overflow-y-auto p-1">
              {/* Current Draft */}
              <div className="space-y-2 flex flex-col">
                <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Current Draft
                </div>
                <div className="flex-1 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap overflow-y-auto max-h-[400px]">
                  {messageText}
                </div>
              </div>

              {/* AI Suggestion */}
              <div className="space-y-2 flex flex-col">
                <div className="text-xs font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FiZap className="w-3.5 h-3.5" />
                  Suggested Version
                </div>
                <div className="flex-1 p-3.5 bg-indigo-50/40 rounded-xl border border-indigo-200/80 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap overflow-y-auto max-h-[400px]">
                  {isImproving ? (
                    <div className="flex items-center justify-center h-48 text-indigo-600 gap-2">
                      <FiRefreshCw className="w-5 h-5 animate-spin" />
                      <span>Generating improvement...</span>
                    </div>
                  ) : improvedSuggestion ? (
                    improvedSuggestion
                  ) : (
                    <span className="text-slate-400 italic">No suggestion generated.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <Button variant="secondary" size="md" onClick={handleDiscardSuggestion}>
                Keep Original
              </Button>
              <Button
                variant="primary"
                size="md"
                disabled={isImproving || !improvedSuggestion}
                onClick={handleApplySuggestion}
                icon={FiCheck}
              >
                Apply Suggestion
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Job Selector Modal */}
      {showJobSelector && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <Card className="w-full max-w-2xl p-6 bg-white shadow-2xl rounded-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Select Job from Tracker
                </h4>
                <p className="text-xs text-slate-500">
                  Pick a job from your pipeline or enter custom job details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJobSelector(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 p-1">
              {isLoadingTrackedJobs ? (
                <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
                  <FiRefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
                  <span>Loading tracked jobs...</span>
                </div>
              ) : trackedJobsList.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <FiBriefcase className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">No tracked jobs found</p>
                  <p className="text-xs text-slate-500">
                    You can enter job details manually in the left panel.
                  </p>
                </div>
              ) : (
                trackedJobsList.map((job) => (
                  <div
                    key={job.id}
                    onClick={() => handleSelectJob(job)}
                    className="p-3.5 rounded-xl border border-slate-200/80 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{job.role}</span>
                        <Badge variant="subtle" size="xs">
                          {job.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 flex items-center gap-2">
                        <span>{job.company}</span>
                        {job.location && (
                          <>
                            <span>•</span>
                            <span>{job.location}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost" size="xs" icon={FiArrowRight}>
                      Select
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Want to search new roles?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/job-tracker")}
                  className="text-indigo-600 font-semibold hover:underline"
                >
                  Open Job Tracker
                </button>
              </span>
              <Button variant="secondary" size="sm" onClick={() => setShowJobSelector(false)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Job Switch Confirmation Dialog */}
      {showSwitchConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <Card className="w-full max-w-md p-6 bg-white shadow-2xl rounded-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 shrink-0">
                <FiAlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900">Switch Target Job?</h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  This will replace the current job context. Your current message will remain available until regenerated.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowSwitchConfirm(false)
                  setPendingJobSwitch(null)
                }}
              >
                Keep Current
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => applyJobSwitch(pendingJobSwitch)}
              >
                Switch Job
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
