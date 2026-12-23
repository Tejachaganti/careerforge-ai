import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import learningService from "../services/learning.service"
import PageHeader from "../components/ui/PageHeader"
import {
  Card,
  Badge,
  Button,
  Alert,
  EmptyState,
  Skeleton,
} from "../components/ui/DesignSystem"
import {
  validateYouTubeUrl,
  normalizeVideoKnowledge,
  buildVideoQuiz,
  evaluateVideoQuiz,
  SUGGESTED_TUTOR_STARTERS,
  formatVideoDuration,
  SUPPORTED_LEARNING_LANGUAGES,
  formatTutorQuery,
} from "../services/youtubeTutor"
import {
  FiYoutube,
  FiZap,
  FiHelpCircle,
  FiBookOpen,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiSend,
  FiClock,
  FiArrowRight,
  FiCheck,
  FiX,
  FiPlay,
  FiList,
  FiAward,
  FiSearch,
  FiGlobe,
  FiFileText,
  FiCopy,
  FiVolume2,
  FiChevronLeft,
} from "react-icons/fi"

const PROCESSING_STAGES = [
  { step: 1, label: "Validating video URL & metadata" },
  { step: 2, label: "Retrieving official video transcript" },
  { step: 3, label: "Understanding content & extracting concepts" },
  { step: 4, label: "Synthesizing learning guide & chapters" },
  { step: 5, label: "Ready" },
]

export function YouTubeLearningPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialContentId = searchParams.get("contentId")
  const initialSkill = searchParams.get("skill") || ""
  const initialUrl = searchParams.get("url") || ""

  // URL Ingestion Form State
  const [urlInputOverride, setUrlInputOverride] = useState(null)
  const urlInput = urlInputOverride?.url === initialUrl ? urlInputOverride.value : initialUrl
  const setUrlInput = (value) => setUrlInputOverride({ url: initialUrl, value })
  const [skillInput, setSkillInput] = useState(initialSkill || "Full Stack Development")
  const [validationError, setValidationError] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [currentStage, setCurrentStage] = useState(1)
  const [processError, setProcessError] = useState(null)
  const [processSuccess, setProcessSuccess] = useState(null)

  // Library & Active Content State
  const [library, setLibrary] = useState([])
  const [libraryLoading, setLibraryLoading] = useState(true)
  const [selectedContent, setSelectedContent] = useState(null)
  const [librarySearch, setLibrarySearch] = useState("")

  // Learning Language (Default: English)
  const [learningLanguage, setLearningLanguage] = useState("en")

  // Active View Tabs
  // 'understand' | 'explore' | 'tutor' | 'quiz' | 'transcript'
  const [activeTab, setActiveTab] = useState("understand")
  const [showVideoPlayer, setShowVideoPlayer] = useState(true)
  const [videoCurrentSeconds, setVideoCurrentSeconds] = useState(0)

  // AI Tutor State
  const [messages, setMessages] = useState([])
  const [questionInput, setQuestionInput] = useState("")
  const [tutorAsking, setTutorAsking] = useState(false)
  const [tutorError, setTutorError] = useState(null)
  const chatEndRef = useRef(null)

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState({}) // { [qIdx]: optionIdx }
  const [quizEvaluation, setQuizEvaluation] = useState(null)

  // Transcript Search & Pagination State
  const [transcriptSearch, setTranscriptSearch] = useState("")
  const [transcriptPage, setTranscriptPage] = useState(1)
  const [transcriptPageSize, setTranscriptPageSize] = useState(50)
  const [transcriptCopied, setTranscriptCopied] = useState(false)
  const [jumpTimeInput, setJumpTimeInput] = useState("")

  // 1. Fetch user video library data separately from applying it to the view.
  const loadLibraryData = useCallback(async (selectId = null) => {
    const list = await learningService.getUserContent()
    const videos = Array.isArray(list) ? list : []
    const targetId = selectId || initialContentId
    const found = targetId ? videos.find((video) => video._id === targetId || video.contentId === targetId) : videos[0]
    const chosen = found ? { ...found, _id: found._id || found.contentId } : null
    return { videos, chosen }
  }, [initialContentId])

  const applyLibraryData = useCallback(({ videos, chosen }) => {
    setLibrary(videos)
    if (!chosen) return
    setSelectedContent(chosen)
    if ((!chosen.segments || chosen.segments.length === 0) && (chosen._id || chosen.contentId)) {
      learningService.getContent(chosen._id || chosen.contentId)
        .then((full) => { if (full) setSelectedContent((prev) => ({ ...prev, ...full })) })
        .catch(() => {})
    }
  }, [])

  const fetchLibrary = useCallback(async (selectId = null) => {
    setLibraryLoading(true)
    try {
      applyLibraryData(await loadLibraryData(selectId))
    } catch (err) {
      console.warn("Error loading video library:", err)
    } finally {
      setLibraryLoading(false)
    }
  }, [applyLibraryData, loadLibraryData])

  useEffect(() => {
    let active = true
    loadLibraryData(initialContentId)
      .then((data) => { if (active) applyLibraryData(data) })
      .catch((err) => { if (active) console.warn("Error loading video library:", err) })
      .finally(() => { if (active) setLibraryLoading(false) })
    return () => { active = false }
  }, [applyLibraryData, initialContentId, loadLibraryData])

  // Scroll tutor chat into view
  useEffect(() => {
    if (activeTab === "tutor" && typeof chatEndRef.current?.scrollIntoView === "function") {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages, activeTab])

  // Normalized Knowledge Representation with Multilingual Support
  const knowledge = useMemo(() => {
    return normalizeVideoKnowledge(selectedContent, { learningLanguage })
  }, [selectedContent, learningLanguage])

  // Dynamic Quiz Questions for Active Video in Selected Language
  const quizQuestions = useMemo(() => {
    if (!knowledge) return []
    return buildVideoQuiz(knowledge, { language: learningLanguage })
  }, [knowledge, learningLanguage])

  // Filtered Library Videos
  const filteredLibrary = useMemo(() => {
    if (!librarySearch.trim()) return library
    const q = librarySearch.toLowerCase()
    return library.filter(
      (v) =>
        (v.title || "").toLowerCase().includes(q) ||
        (v.skill || "").toLowerCase().includes(q)
    )
  }, [library, librarySearch])

  // Filtered Transcript Segments
  const filteredSegments = useMemo(() => {
    if (!knowledge?.segments || knowledge.segments.length === 0) return []
    if (!transcriptSearch.trim()) return knowledge.segments
    const q = transcriptSearch.toLowerCase()
    return knowledge.segments.filter((s) => (s.text || "").toLowerCase().includes(q))
  }, [knowledge, transcriptSearch])

  // Total Pages
  const totalTranscriptPages = Math.max(1, Math.ceil(filteredSegments.length / transcriptPageSize))

  // Paginated Segments (Prevents loading thousands of segments into DOM at once)
  const paginatedSegments = useMemo(() => {
    const start = (transcriptPage - 1) * transcriptPageSize
    return filteredSegments.slice(start, start + transcriptPageSize)
  }, [filteredSegments, transcriptPage, transcriptPageSize])

  // Active playing segment index based on current playback position
  const activeSegmentIndex = useMemo(() => {
    if (!knowledge?.segments || knowledge.segments.length === 0 || videoCurrentSeconds <= 0) return -1
    const exact = knowledge.segments.findIndex((s) => {
      const start = Number(s.start || 0)
      const dur = Math.max(2, Number(s.duration || 10))
      return videoCurrentSeconds >= start && videoCurrentSeconds <= start + dur
    })
    if (exact !== -1) return exact
    let closestIdx = -1
    let closestDist = Infinity
    knowledge.segments.forEach((s, idx) => {
      const dist = Math.abs(Number(s.start || 0) - videoCurrentSeconds)
      if (dist < closestDist && dist <= 30) {
        closestDist = dist
        closestIdx = idx
      }
    })
    return closestIdx
  }, [knowledge, videoCurrentSeconds])

  // Seek video and scroll to player
  const handleSeekTo = (seconds) => {
    const sec = Math.max(0, Math.round(Number(seconds) || 0))
    setVideoCurrentSeconds(sec)
    const playerEl = document.getElementById("youtube-player-container")
    if (playerEl && typeof playerEl.scrollIntoView === "function") {
      playerEl.scrollIntoView({ behavior: "smooth", block: "nearest" })
    }
  }

  const handleTranscriptSearchChange = (value) => {
    setTranscriptSearch(value)
    setTranscriptPage(1)
  }

  // Jump pagination view to currently playing segment
  const handleJumpToActiveSegment = () => {
    if (activeSegmentIndex === -1) return
    const targetPage = Math.floor(activeSegmentIndex / transcriptPageSize) + 1
    setTranscriptPage(targetPage)
    setTimeout(() => {
      const el = document.getElementById(`transcript-seg-${activeSegmentIndex}`)
      if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "center" })
    }, 100)
  }

  // Jump to specific timestamp input
  const handleJumpTime = (e) => {
    e?.preventDefault()
    if (!jumpTimeInput || !jumpTimeInput.trim()) return
    const clean = jumpTimeInput.trim()
    const parts = clean.split(":").map(Number)
    let totalSec = 0
    if (parts.length === 3 && !parts.some(isNaN)) {
      totalSec = parts[0] * 3600 + parts[1] * 60 + parts[2]
    } else if (parts.length === 2 && !parts.some(isNaN)) {
      totalSec = parts[0] * 60 + parts[1]
    } else if (!isNaN(Number(clean))) {
      totalSec = Number(clean)
    } else {
      return
    }
    handleSeekTo(totalSec)
    if (knowledge?.segments?.length > 0) {
      let bestIdx = 0
      let bestDist = Infinity
      knowledge.segments.forEach((s, idx) => {
        const dist = Math.abs(Number(s.start || 0) - totalSec)
        if (dist < bestDist) {
          bestDist = dist
          bestIdx = idx
        }
      })
      const page = Math.floor(bestIdx / transcriptPageSize) + 1
      setTranscriptPage(page)
      setTimeout(() => {
        const el = document.getElementById(`transcript-seg-${bestIdx}`)
        if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "center" })
      }, 100)
    }
    setJumpTimeInput("")
  }

  // Copy full transcript text
  const handleCopyTranscript = () => {
    if (!knowledge?.segments || knowledge.segments.length === 0) {
      if (knowledge?.rawTranscript) {
        navigator.clipboard?.writeText(knowledge.rawTranscript)
        setTranscriptCopied(true)
        setTimeout(() => setTranscriptCopied(false), 2000)
      }
      return
    }
    const fullText = knowledge.segments
      .map((s) => `[${s.startTimeFormatted || formatVideoDuration(s.start || 0)}] ${s.text}`)
      .join("\n")
    navigator.clipboard?.writeText(fullText)
    setTranscriptCopied(true)
    setTimeout(() => setTranscriptCopied(false), 2000)
  }

  // Search match highlighter
  const renderHighlightedText = (text, query) => {
    if (!query || !query.trim()) return text
    const trimmed = query.trim()
    try {
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      const regex = new RegExp(`(${escaped})`, "gi")
      const parts = String(text || "").split(regex)
      return parts.map((part, i) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark key={i} className="bg-amber-200 text-amber-950 px-0.5 rounded font-semibold">
            {part}
          </mark>
        ) : (
          part
        )
      )
    } catch {
      return text
    }
  }

  // Handle Video Ingestion
  const handleAnalyzeVideo = async (e) => {
    e?.preventDefault()
    setValidationError(null)
    setProcessError(null)
    setProcessSuccess(null)

    // Phase 2 Validation: Check URL Format
    const validation = validateYouTubeUrl(urlInput)
    if (!validation.isValid) {
      setValidationError(validation.error)
      return
    }

    try {
      setIsProcessing(true)
      setCurrentStage(1) // 1. Validating

      const stageTimer1 = setTimeout(() => setCurrentStage(2), 500) // 2. Retrieving transcript
      const stageTimer2 = setTimeout(() => setCurrentStage(3), 1200) // 3. Understanding content
      const stageTimer3 = setTimeout(() => setCurrentStage(4), 2200) // 4. Building RAG index

      const result = await learningService.addYouTubeContent({
        sourceUrl: urlInput.trim(),
        skill: skillInput.trim() || "General Learning",
        title: "",
      })

      clearTimeout(stageTimer1)
      clearTimeout(stageTimer2)
      clearTimeout(stageTimer3)
      setCurrentStage(5) // 5. Ready

      setProcessSuccess("Video learning guide generated successfully!")
      setUrlInput("")

      // Reload library and select the newly processed video
      const activeId = result?._id || result?.contentId
      await fetchLibrary(activeId)
      if (result) {
        const normalizedResult = {
          ...result,
          _id: activeId,
        }
        setSelectedContent(normalizedResult)
        if (activeId) setSearchParams({ contentId: activeId })
      }

      // Reset tabs & quiz
      setActiveTab("understand")
      setQuizAnswers({})
      setQuizEvaluation(null)
      setMessages([])
    } catch (err) {
      console.error("Video processing failure:", err)
      const rawMsg = err?.response?.data?.message || err?.message || ""
      const isInternalLeak = /AI_CREDITS_EXHAUSTED|OpenRouter|status 402|status 502/i.test(rawMsg)
      setProcessError(
        isInternalLeak
          ? "Unable to generate AI synthesis at this moment. You can still review the transcript and explore grounded concepts."
          : rawMsg || "Failed to process YouTube video. Please confirm the URL has public captions/transcripts enabled."
      )
    } finally {
      setIsProcessing(false)
    }
  }

  // Handle Select Video from Library
  const handleSelectVideo = async (video) => {
    const activeId = video._id || video.contentId
    setSelectedContent({
      ...video,
      _id: activeId,
    })
    if (activeId) setSearchParams({ contentId: activeId })
    setActiveTab("understand")
    setQuizAnswers({})
    setQuizEvaluation(null)
    setMessages([])
    setTutorError(null)
    setValidationError(null)
    setTranscriptSearch("")
    setTranscriptPage(1)

    if ((!video.segments || video.segments.length === 0) && activeId) {
      try {
        const full = await learningService.getContent(activeId)
        if (full) {
          setSelectedContent((prev) => ({ ...prev, ...full, _id: activeId }))
        }
      } catch (err) {
        console.warn("Could not load full video content with segments:", err)
      }
    }
  }

  // Handle AI Tutor Ask
  const handleAskTutor = async (questionText) => {
    const q = (questionText || questionInput).trim()
    const activeContentId = selectedContent?._id || selectedContent?.contentId
    if (!q || !activeContentId || tutorAsking) return

    setQuestionInput("")
    setTutorError(null)

    const userMsg = {
      id: crypto.randomUUID(),
      role: "user",
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    }

    setMessages((prev) => [...prev, userMsg])
    setTutorAsking(true)

    try {
      const formattedQuestion = formatTutorQuery(q, learningLanguage, knowledge?.originalLanguage)
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role === "tutor" ? "assistant" : "user",
        content: m.content,
      }))
      const tutorRequest = {
        contentId: activeContentId,
        question: formattedQuestion,
        preferredLanguage: learningLanguage,
      }
      if (historyPayload.length > 0) {
        tutorRequest.conversationHistory = historyPayload
      }
      const response = await learningService.askContentQuestion(tutorRequest)

      const tutorMsg = {
        id: crypto.randomUUID(),
        role: "tutor",
        content:
          response?.answer ||
          response?.response ||
          "I could not find sufficient information in the selected video tutorial to answer this question.",
        citations: response?.citations || response?.relevantTimestamps || [],
        isGrounded: response?.isGrounded !== false,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }

      setMessages((prev) => [...prev, tutorMsg])
    } catch (err) {
      setTutorError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to get AI Tutor response. Please verify your question and try again."
      )
    } finally {
      setTutorAsking(false)
    }
  }

  // Handle Quiz Submission
  const handleSubmitQuiz = () => {
    if (!quizQuestions.length) return
    const evaluation = evaluateVideoQuiz(quizQuestions, quizAnswers)
    setQuizEvaluation(evaluation)
  }

  // YouTube Embed ID
  const videoId = useMemo(() => {
    return knowledge?.sourceUrl ? validateYouTubeUrl(knowledge.sourceUrl).videoId : null
  }, [knowledge])

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      {/* ============================================================ */}
      {/* 1. PAGE HEADER (CAREERFORGE V1 FOUNDATION)                   */}
      {/* ============================================================ */}
      <PageHeader
        eyebrow="CAREERFORGE VIDEO INTELLIGENCE"
        title="YouTube AI Tutor"
        description="Transform any YouTube video into structured knowledge, grounded tutoring, and verified practice."
        badge="Grounded RAG"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
              <FiYoutube className="text-rose-600" /> Library: {library.length} Videos
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/learning")}
            >
              <FiBookOpen className="mr-1.5 text-indigo-600" /> Learning Workspace
            </Button>
          </div>
        }
      />

      {/* 6-Stage Process Flow Explanation */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
          How It Works:
        </span>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
            1. Paste YouTube URL
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
            2. Get transcript
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
            3. AI understands video
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
            4. Summary
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
            5. Important concepts
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold border border-emerald-100">
            6. Learn with CareerForge
          </span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. YOUTUBE INPUT EXPERIENCE ("Learn from any YouTube video")  */}
      {/* ============================================================ */}
      <Card variant="default" className="p-6 md:p-7 space-y-5 border-indigo-100/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 border border-rose-200/70 text-rose-600 text-base">
              <FiYoutube />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                Learn from any YouTube video
              </h2>
              <p className="text-xs text-slate-500">
                Paste any educational or tutorial URL to extract structured concepts, interactive chapters, and grounded tutoring.
              </p>
            </div>
          </div>
          <Badge tone="indigo" size="xs">
            <FiCheckCircle className="mr-1" /> Grounded Video Tutor
          </Badge>
        </div>

        <form onSubmit={handleAnalyzeVideo} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                YouTube Video URL <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value)
                  if (validationError) setValidationError(null)
                }}
                disabled={isProcessing}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
                  validationError
                    ? "border-rose-300 ring-2 ring-rose-500/20"
                    : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20"
                }`}
              />
            </div>

            <div className="md:col-span-4">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                Target Skill / Topic Tag
              </label>
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                disabled={isProcessing}
                placeholder="e.g. React Hooks, System Design, SQL"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Validation Error Alert */}
          {validationError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs text-rose-700 flex items-start gap-2.5">
              <FiAlertCircle className="shrink-0 text-sm mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold">Invalid Video URL:</span>
                <p>{validationError}</p>
              </div>
            </div>
          )}

          {/* Processing Failure Alert */}
          {processError && (
            <Alert
              tone="rose"
              title="Video Analysis Failed"
              message={processError}
              action={
                <Button variant="outline" size="sm" onClick={handleAnalyzeVideo}>
                  <FiRefreshCw className="mr-1.5" /> Retry Analysis
                </Button>
              }
            />
          )}

          {/* Processing Success Alert */}
          {processSuccess && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FiCheckCircle className="text-emerald-600 text-sm shrink-0" />
                <span>{processSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setProcessSuccess(null)}
                className="text-emerald-600 hover:text-emerald-800 text-xs font-bold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Progressive Processing Indicator */}
          {isProcessing && (
            <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                  <FiRefreshCw className="animate-spin text-indigo-600" />
                  <span>Processing Video Intelligence…</span>
                </div>
                <span className="text-[11px] font-bold text-indigo-700">
                  Stage {currentStage} of 5
                </span>
              </div>

              <div className="space-y-1.5">
                {PROCESSING_STAGES.map((s) => {
                  const isCurrent = currentStage === s.step
                  const isDone = currentStage > s.step
                  return (
                    <div
                      key={s.step}
                      className={`flex items-center gap-2 text-xs transition ${
                        isCurrent
                          ? "text-indigo-950 font-bold"
                          : isDone
                          ? "text-emerald-700 font-semibold"
                          : "text-slate-400"
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                          isCurrent
                            ? "bg-indigo-600 text-white animate-pulse"
                            : isDone
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {isDone ? "✓" : s.step}
                      </span>
                      <span>{s.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Action Button */}
          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-400">
              Supports full YouTube videos, shorts, and embeds with auto or manual captions.
            </span>
            <Button
              type="submit"
              disabled={isProcessing || !urlInput.trim()}
              variant="primary"
              size="md"
            >
              {isProcessing ? (
                <>
                  <FiRefreshCw className="animate-spin mr-1.5" />
                  <span>Analyzing Video…</span>
                </>
              ) : (
                <>
                  <FiZap className="mr-1.5" />
                  <span>Analyze Video</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>

      {/* ============================================================ */}
      {/* 3. MAIN WORKSPACE: LIBRARY (LEFT) + VIDEO DASHBOARD (RIGHT)  */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Ingested Video Library (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <Card variant="default" className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Processed Library ({library.length})
              </span>
              <button
                type="button"
                onClick={() => fetchLibrary()}
                className="text-xs text-slate-400 hover:text-indigo-600 transition cursor-pointer"
                title="Refresh Library"
              >
                <FiRefreshCw />
              </button>
            </div>

            {/* Library Search Bar */}
            {library.length > 2 && (
              <div className="relative">
                <FiSearch className="absolute left-3 top-2.5 text-xs text-slate-400" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="Search processed videos..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>
            )}

            {/* Video List */}
            {libraryLoading ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : filteredLibrary.length > 0 ? (
              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                {filteredLibrary.map((video) => {
                  const activeId = video._id || video.contentId
                  const isSelected = (selectedContent?._id || selectedContent?.contentId) === activeId
                  const vTitle = video.title || video.metadata?.title || "Educational Video"
                  const vSkill = video.skill || video.metadata?.skill || "General"
                  const vDuration = video.durationSeconds ? formatVideoDuration(video.durationSeconds) : "Video"

                  return (
                    <div
                      key={activeId || vTitle}
                      onClick={() => handleSelectVideo(video)}
                      className={`p-3 rounded-xl border transition cursor-pointer text-left space-y-1.5 ${
                        isSelected
                          ? "bg-indigo-50/80 border-indigo-300 shadow-xs ring-1 ring-indigo-500/20"
                          : "bg-white hover:bg-slate-50 border-slate-200/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <Badge tone={isSelected ? "indigo" : "slate"} size="xs">
                          {vSkill}
                        </Badge>
                        <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                          <FiClock className="text-[9px]" /> {vDuration}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                        {vTitle}
                      </h4>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                <FiYoutube className="mx-auto text-3xl text-slate-300" />
                <p className="font-semibold text-slate-600">No videos in library</p>
                <p className="text-[11px] max-w-xs mx-auto">
                  Paste a YouTube URL above to extract structured knowledge and start learning.
                </p>
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN: Video Knowledge Dashboard (8 Cols) */}
        <div className="lg:col-span-8 space-y-5">
          {knowledge ? (
            <>
              {/* ============================================================ */}
              {/* VIDEO KNOWLEDGE DASHBOARD HEADER                             */}
              {/* ============================================================ */}
              <Card variant="default" className="p-5 md:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-3 border-b border-slate-100">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {knowledge.vectorStatus === "EMBEDDING_UNAVAILABLE" ? (
                        <Badge tone="indigo">
                          <FiCheckCircle className="mr-1 inline" /> Transcript Grounded
                        </Badge>
                      ) : knowledge.vectorStatus === "PARTIALLY_INDEXED" ? (
                        <Badge tone="amber">
                          <FiClock className="mr-1 inline" /> Partially Indexed
                        </Badge>
                      ) : (
                        <Badge tone="emerald">
                          <FiCheckCircle className="mr-1 inline" /> Grounded RAG Ready
                        </Badge>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                        <FiClock /> {knowledge.durationFormatted}
                      </span>
                      {/* Language Status Badge */}
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 border border-indigo-200 text-indigo-800">
                        <FiGlobe className="text-indigo-600 shrink-0" />
                        <span>Original: <strong>{knowledge.originalLanguage?.name || "English"}</strong></span>
                        <span className="text-indigo-300">•</span>
                        <span>Learning: <strong>{SUPPORTED_LEARNING_LANGUAGES.find((l) => l.code === learningLanguage)?.name || "English"}</strong></span>
                      </span>
                    </div>

                    <h2 className="text-lg md:text-xl font-black text-slate-900 leading-snug">
                      {knowledge.title}
                    </h2>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>Source: <strong className="text-slate-700">{knowledge.channel}</strong></span>
                      <span>•</span>
                      <span>Estimated: <strong className="text-indigo-600 font-semibold">{knowledge.estimatedStudyTime}</strong></span>
                    </div>
                  </div>

                  {/* Top Action Bridges & Language Selector */}
                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="learning-language-select" className="text-[11px] font-bold text-slate-500 whitespace-nowrap flex items-center gap-1">
                        <FiGlobe className="text-slate-400" /> Language:
                      </label>
                      <select
                        id="learning-language-select"
                        aria-label="Learning Language"
                        value={learningLanguage}
                        onChange={(e) => {
                          setLearningLanguage(e.target.value)
                          setQuizAnswers({})
                          setQuizEvaluation(null)
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                      >
                        {SUPPORTED_LEARNING_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowVideoPlayer((prev) => !prev)}
                      title="Toggle Embedded Player"
                    >
                      <FiPlay className="mr-1" /> {showVideoPlayer ? "Hide Video" : "Watch Video"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveTab("transcript")}
                      title="View Full Transcript"
                    >
                      <FiFileText className="mr-1 text-indigo-600" /> Full Transcript
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveTab("quiz")}
                    >
                      <FiAward className="mr-1" /> Quiz Me
                    </Button>
                  </div>
                </div>

                {/* Collapsible Embedded Video Player */}
                {showVideoPlayer && videoId && (
                  <div id="youtube-player-container" className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-950 shadow-md">
                    <iframe
                      src={`https://www.youtube.com/embed/${videoId}${videoCurrentSeconds > 0 ? `?start=${videoCurrentSeconds}&autoplay=1` : ""}`}
                      title={knowledge.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="absolute inset-0 h-full w-full border-0"
                    />
                  </div>
                )}

                {/* Learning Mode Navigation Stepper / Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100 pb-1">
                  {[
                    { id: "understand", label: "1. Executive Summary & Concepts", icon: FiZap },
                    { id: "explore", label: "2. Topics & Chapters", icon: FiList },
                    { id: "tutor", label: "3. Grounded AI Tutor", icon: FiHelpCircle },
                    { id: "quiz", label: "4. Knowledge Check Quiz", icon: FiAward },
                    {
                      id: "transcript",
                      label: "5. Search Transcript",
                      icon: FiFileText,
                      badge: knowledge.segments?.length > 0 ? `${knowledge.segments.length.toLocaleString()}` : null,
                    },
                  ].map((tab) => {
                    const isActive = activeTab === tab.id
                    const Icon = tab.icon
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                          isActive
                            ? "bg-slate-950 text-white shadow-xs"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                        }`}
                      >
                        <Icon className="text-xs" />
                        <span>{tab.label}</span>
                        {tab.badge && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-normal ${
                              isActive ? "bg-white/20 text-white" : "bg-slate-200/90 text-slate-600"
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </Card>

              {/* ============================================================ */}
              {/* TAB 1: EXECUTIVE SUMMARY & KEY CONCEPTS                      */}
              {/* ============================================================ */}
              {activeTab === "understand" && (
                <div className="space-y-5">
                  {/* Executive Summary Card */}
                  <Card variant="default" className="p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-indigo-700">
                        <FiZap /> Executive Summary
                      </div>
                      <Badge tone="slate" size="xs">High Yield Overview</Badge>
                    </div>

                    <p className="text-xs md:text-sm text-slate-700 leading-relaxed bg-slate-50/70 rounded-xl p-4 border border-slate-200/80">
                      {knowledge.executiveSummary}
                    </p>

                    {/* Key Takeaways */}
                    {knowledge.takeaways.length > 0 && (
                      <div className="pt-2 space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Primary Takeaways:
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {knowledge.takeaways.map((point, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-700"
                            >
                              <FiCheckCircle className="text-indigo-600 mt-0.5 shrink-0" />
                              <span className="leading-snug">{point}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>

                  {/* Key Concepts Cards Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                        Key Concepts Explained ({knowledge.concepts.length})
                      </h3>
                      <span className="text-xs text-slate-500">
                        Core technical foundations extracted from the video
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {knowledge.concepts.map((concept, idx) => (
                        <Card
                          key={concept.id || idx}
                          variant="default"
                          className="p-5 space-y-3 hover:border-indigo-200 transition-colors flex flex-col justify-between"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                                Concept {idx + 1}
                              </span>
                              <Badge tone="indigo" size="xs">Essential</Badge>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 leading-snug">
                              {concept.title}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {concept.explanation}
                            </p>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-100 text-[11px]">
                            <div className="bg-slate-50 rounded-lg p-2 text-slate-700">
                              <strong className="text-slate-900 block mb-0.5">Why it matters:</strong>
                              <span>{concept.whyItMatters}</span>
                            </div>

                            <button
                              type="button"
                              disabled={tutorAsking}
                              onClick={() => {
                                setActiveTab("tutor")
                                handleAskTutor(`Explain ${concept.title} in simple terms and give a practical example.`)
                              }}
                              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer pt-1"
                            >
                              <span>Ask AI Tutor about {concept.title}</span>
                              <FiArrowRight />
                            </button>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {/* Ecosystem Action Bridges */}
                  <Card variant="default" className="p-5 bg-gradient-to-r from-indigo-50/60 via-white to-purple-50/50 border-indigo-100 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                          Ready to Apply What You Learned?
                        </h4>
                        <p className="text-xs text-slate-600">
                          Connect this video's concepts directly to the CareerForge Learning and Practice platforms.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/learning?skill=${encodeURIComponent(knowledge.skill)}`)}
                        >
                          <FiBookOpen className="mr-1" /> Learn in Hub
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate(`/practice?skill=${encodeURIComponent(knowledge.skill)}`)}
                        >
                          <FiZap className="mr-1" /> Practice in Arena
                        </Button>
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              {/* ============================================================ */}
              {/* TAB 2: TOPICS & CHAPTERS                                     */}
              {/* ============================================================ */}
              {activeTab === "explore" && (
                <Card variant="default" className="p-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                        Logical Chapters & Timeline Breakdown
                      </h3>
                      <p className="text-xs text-slate-500">
                        Navigate specific sections without watching through the entire video runtime.
                      </p>
                    </div>
                    <Badge tone="slate">{knowledge.chapters.length} Sections</Badge>
                  </div>

                  <div className="divide-y divide-slate-100 space-y-1">
                    {knowledge.chapters.map((ch) => (
                      <div
                        key={ch.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-3">
                          <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg shrink-0">
                            {ch.startTimeFormatted}
                          </span>
                          <div className="space-y-0.5">
                            <h4 className="font-bold text-slate-900">{ch.title}</h4>
                            <p className="text-slate-600 text-[11px] leading-relaxed">
                              {ch.previewText}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setVideoCurrentSeconds(ch.startSeconds || 0)
                              setShowVideoPlayer(true)
                            }}
                            className="text-xs text-slate-500 hover:text-indigo-600 font-semibold flex items-center gap-1 cursor-pointer"
                            title="Jump to this video moment"
                          >
                            <FiPlay className="text-[10px]" />
                            <span>Play</span>
                          </button>
                          <button
                            type="button"
                            disabled={tutorAsking}
                            onClick={() => {
                              setActiveTab("tutor")
                              handleAskTutor(`Summarize the section on "${ch.title}" and explain what the instructor demonstrated.`)
                            }}
                            className="text-xs text-indigo-600 hover:text-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <span>Ask Tutor</span>
                            <FiArrowRight />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* ============================================================ */}
              {/* TAB 3: GROUNDED AI TUTOR (CONVERSATIONAL RAG CHAT)           */}
              {/* ============================================================ */}
              {activeTab === "tutor" && (
                <Card variant="default" className="p-5 md:p-6 flex flex-col h-[600px]">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                          Grounded AI Video Tutor
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Answers strictly grounded in <strong className="text-slate-700">{knowledge.title}</strong> • Responding in <strong className="text-indigo-600">{SUPPORTED_LEARNING_LANGUAGES.find((l) => l.code === learningLanguage)?.name || "English"}</strong>
                      </p>
                    </div>

                    <Badge tone="emerald" size="xs">
                      <FiCheckCircle className="mr-1 inline" /> Verified Video Tutor
                    </Badge>
                  </div>

                  {/* Message Thread */}
                  <div className="flex-1 overflow-y-auto space-y-4 py-4 pr-2">
                    {messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 text-2xl">
                          <FiHelpCircle />
                        </div>
                        <div className="space-y-1 max-w-md">
                          <h4 className="text-sm font-bold text-slate-900">
                            Ask Any Question About This Video
                          </h4>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            The AI Tutor retrieves relevant segments from this video's transcript and provides concise, factual answers with timestamp references.
                          </p>
                        </div>

                        {/* Suggested Questions */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg pt-2">
                          {SUGGESTED_TUTOR_STARTERS.map((starter, idx) => (
                            <button
                              key={idx}
                              type="button"
                              disabled={tutorAsking}
                              onClick={() => handleAskTutor(starter)}
                              className="p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50/70 border border-slate-200/80 hover:border-indigo-200 text-left text-xs text-slate-700 transition cursor-pointer disabled:opacity-50"
                            >
                              💡 {starter}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        {messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${
                              msg.role === "user" ? "items-end" : "items-start"
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1 px-1">
                              <span className="text-[10px] font-bold text-slate-400">
                                {msg.role === "user" ? "You" : "AI Video Tutor"}
                              </span>
                              <span className="text-[10px] text-slate-300">{msg.timestamp}</span>
                            </div>

                            <div
                              className={`rounded-2xl p-4 max-w-2xl text-xs leading-relaxed ${
                                msg.role === "user"
                                  ? "bg-slate-950 text-white rounded-tr-none shadow-xs"
                                  : "bg-slate-50 border border-slate-200/80 text-slate-800 rounded-tl-none space-y-3"
                              }`}
                            >
                              <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>

                              {/* Citations / Timestamps */}
                              {Array.isArray(msg.citations) && msg.citations.length > 0 && (
                                <div className="pt-2 border-t border-slate-200/60 space-y-1">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block">
                                    Referenced Video Moments:
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {msg.citations.map((cite, cIdx) => {
                                      const sec = typeof cite === "number" ? cite : Math.max(0, Number(cite.startSeconds) || 0)
                                      const timeLabel = typeof cite === "number"
                                        ? formatVideoDuration(cite)
                                        : cite.timestamp || cite.text || "Context"
                                      return (
                                        <button
                                          key={cIdx}
                                          type="button"
                                          onClick={() => {
                                            setVideoCurrentSeconds(sec)
                                            setShowVideoPlayer(true)
                                          }}
                                          className="inline-flex items-center gap-1 font-mono text-[10px] font-bold bg-white text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md hover:bg-indigo-50 hover:border-indigo-300 transition cursor-pointer"
                                          title="Jump to this video moment"
                                        >
                                          <FiPlay className="text-[9px]" />
                                          <span>{timeLabel}</span>
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}

                        {tutorAsking && (
                          <div className="flex flex-col items-start">
                            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-500 rounded-tl-none flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
                              <span>Searching video transcript & synthesizing grounded answer…</span>
                            </div>
                          </div>
                        )}
                        <div ref={chatEndRef} />
                      </>
                    )}
                  </div>

                  {tutorError && (
                    <div className="p-3 my-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                      <FiAlertCircle className="shrink-0" />
                      <span>{tutorError}</span>
                    </div>
                  )}

                  {/* Input Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleAskTutor()
                    }}
                    className="pt-3 border-t border-slate-100 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      disabled={tutorAsking}
                      value={questionInput}
                      onChange={(e) => setQuestionInput(e.target.value)}
                      placeholder="Ask a question grounded in this video..."
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50"
                    />

                    <Button
                      type="submit"
                      disabled={tutorAsking || !questionInput.trim()}
                      variant="primary"
                      size="md"
                    >
                      <FiSend />
                    </Button>
                  </form>
                </Card>
              )}

              {/* ============================================================ */}
              {/* TAB 4: VIDEO KNOWLEDGE CHECK QUIZ                            */}
              {/* ============================================================ */}
              {activeTab === "quiz" && (
                <div className="space-y-6">
                  <Card variant="default" className="p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-indigo-600">
                            Knowledge Verification
                          </span>
                          <Badge tone="indigo">{knowledge.skill}</Badge>
                        </div>
                        <h3 className="text-base font-black text-slate-900">
                          {knowledge.skill} Video Comprehension Quiz
                        </h3>
                        <p className="text-xs text-slate-500">
                          Test your understanding of the concepts covered in this tutorial.
                        </p>
                      </div>

                      {quizEvaluation && (
                        <div className="flex items-center gap-2">
                          <Badge tone={quizEvaluation.scorePercent >= 80 ? "emerald" : "amber"}>
                            {quizEvaluation.scorePercent}% Score ({quizEvaluation.correctCount}/{quizEvaluation.totalQuestions})
                          </Badge>
                        </div>
                      )}
                    </div>

                    {/* Quiz Questions */}
                    <div className="space-y-6">
                      {quizQuestions.map((q, qIdx) => {
                        const selectedOptionIdx = quizAnswers[qIdx]
                        const evalResult = quizEvaluation?.results?.[qIdx]

                        return (
                          <div
                            key={q.id || qIdx}
                            className={`p-5 rounded-2xl border space-y-3 transition ${
                              evalResult
                                ? evalResult.isCorrect
                                  ? "bg-emerald-50/40 border-emerald-200"
                                  : "bg-rose-50/40 border-rose-200"
                                : "bg-white border-slate-200/80"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="text-xs font-bold text-indigo-700">
                                Question {qIdx + 1} of {quizQuestions.length}
                              </span>
                              {evalResult && (
                                <Badge tone={evalResult.isCorrect ? "emerald" : "rose"} size="xs">
                                  {evalResult.isCorrect ? "Correct ✓" : "Incorrect ✗"}
                                </Badge>
                              )}
                            </div>

                            <p className="text-xs md:text-sm font-bold text-slate-900 leading-snug">
                              {q.question}
                            </p>

                            {/* Radio Options */}
                            <div className="space-y-2 pt-1">
                              {q.options.map((option, optIdx) => {
                                const isSelected = selectedOptionIdx === optIdx
                                return (
                                  <label
                                    key={optIdx}
                                    className={`flex items-start gap-3 p-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                                      isSelected
                                        ? "bg-indigo-50/90 border-indigo-400 text-indigo-950 font-semibold ring-1 ring-indigo-500/20"
                                        : "bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50"
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`quiz-${knowledge.contentId}-${qIdx}`}
                                      checked={isSelected}
                                      disabled={Boolean(quizEvaluation)}
                                      onChange={() => {
                                        setQuizAnswers((prev) => ({
                                          ...prev,
                                          [qIdx]: optIdx,
                                        }))
                                      }}
                                      className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <span className="leading-relaxed">{option}</span>
                                  </label>
                                )
                              })}
                            </div>

                            {/* Post-Submission Explanation */}
                            {evalResult && (
                              <div className="pt-2 border-t border-slate-200/60 text-xs space-y-1">
                                <span className="font-bold text-slate-800 block">Explanation:</span>
                                <p className="text-slate-600 leading-relaxed">{q.explanation}</p>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    {/* Quiz Actions */}
                    <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        {Object.keys(quizAnswers).length} of {quizQuestions.length} answered
                      </span>

                      <div className="flex items-center gap-2">
                        {quizEvaluation ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="md"
                            onClick={() => {
                              setQuizAnswers({})
                              setQuizEvaluation(null)
                            }}
                          >
                            <FiRefreshCw className="mr-1.5" /> Retake Quiz
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="primary"
                            size="md"
                            disabled={Object.keys(quizAnswers).length < quizQuestions.length}
                            onClick={handleSubmitQuiz}
                          >
                            <FiCheck className="mr-1.5" /> Submit & Grade Quiz
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>

                  {/* Quiz Diagnostic Results & Ecosystem Remediation */}
                  {quizEvaluation && (
                    <Card variant="default" className="p-6 space-y-4 border-indigo-100">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                            Knowledge Evaluation Complete
                          </span>
                          <h4 className="text-base font-bold text-slate-900">
                            {quizEvaluation.scorePercent >= 80
                              ? "Excellent comprehension of video concepts!"
                              : "Review recommended areas to cement understanding."}
                          </h4>
                          <p className="text-xs text-slate-500">
                            Score: {quizEvaluation.scorePercent}% • {quizEvaluation.correctCount} of {quizEvaluation.totalQuestions} questions correct.
                          </p>
                        </div>

                        <Badge tone={quizEvaluation.scorePercent >= 80 ? "emerald" : "amber"} size="md">
                          {quizEvaluation.mastery.toUpperCase()}
                        </Badge>
                      </div>

                      {/* Weak Concepts Remediation Bridges */}
                      {quizEvaluation.weakConcepts.length > 0 && (
                        <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-2 text-xs">
                          <span className="font-bold text-amber-900 block">
                            Recommended Review Topics:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {quizEvaluation.weakConcepts.map((topic, idx) => (
                              <Badge key={idx} tone="amber" size="xs">
                                {topic}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate(`/practice?skill=${encodeURIComponent(knowledge.skill)}`)}
                        >
                          <FiZap className="mr-1.5" /> Practice in Arena
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/learning?skill=${encodeURIComponent(knowledge.skill)}`)}
                        >
                          <FiBookOpen className="mr-1.5" /> Deep Dive in Learning Hub
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setActiveTab("tutor")
                            if (quizEvaluation.weakConcepts.length > 0) {
                              handleAskTutor(`Help me understand ${quizEvaluation.weakConcepts.join(" and ")} from this video.`)
                            }
                          }}
                        >
                          <FiHelpCircle className="mr-1.5 text-indigo-600" /> Ask AI Tutor
                        </Button>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* TAB 5: DEDICATED FULL TRANSCRIPT (PAGINATED & SEARCHABLE)   */}
              {/* ============================================================ */}
              {activeTab === "transcript" && (
                <Card variant="default" className="p-6 space-y-5">
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <FiFileText className="text-indigo-600 text-base" />
                          <span>Original Video Transcript</span>
                        </h3>
                        <Badge tone={knowledge.originalLanguage?.isEnglish ? "slate" : "indigo"} size="xs">
                          {knowledge.originalLanguage?.name || "Original Language"}
                        </Badge>
                        {knowledge.segments?.length > 0 && (
                          <Badge tone="slate" size="xs">
                            {knowledge.segments.length.toLocaleString()} Segments
                          </Badge>
                        )}
                        {videoCurrentSeconds > 0 && (
                          <Badge tone="emerald" size="xs">
                            <FiPlay className="mr-1 inline text-[9px]" /> Playing: {formatVideoDuration(videoCurrentSeconds)}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Preserved verbatim in original spoken language with exact timestamps. Click any timestamp to play the video.
                      </p>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={handleCopyTranscript}
                        title="Copy transcript to clipboard"
                      >
                        {transcriptCopied ? (
                          <>
                            <FiCheck className="mr-1 text-emerald-600" /> Copied!
                          </>
                        ) : (
                          <>
                            <FiCopy className="mr-1" /> Copy Text
                          </>
                        )}
                      </Button>
                      {activeSegmentIndex !== -1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={handleJumpToActiveSegment}
                          title="Navigate to currently playing segment"
                        >
                          <FiVolume2 className="mr-1 text-indigo-600" /> Active Segment
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Multilingual Notice */}
                  {knowledge.isMultilingual && (
                    <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 p-3 text-xs text-amber-800 flex items-center gap-2">
                      <FiGlobe className="text-amber-600 shrink-0" />
                      <span>
                        Original transcript is preserved in <strong>{knowledge.originalLanguage?.name}</strong>. Structured summaries, concepts, AI tutoring, and quizzes are provided in <strong>{SUPPORTED_LEARNING_LANGUAGES.find((l) => l.code === learningLanguage)?.name || "English"}</strong> by default.
                      </span>
                    </div>
                  )}

                  {/* Search & Navigation Toolbar */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-slate-50/70 p-3 rounded-xl border border-slate-200/80">
                    {/* Search Input */}
                    <div className="md:col-span-5 relative">
                      <FiSearch className="absolute left-3 top-2.5 text-xs text-slate-400" />
                      <input
                        type="text"
                        value={transcriptSearch}
                        onChange={(e) => handleTranscriptSearchChange(e.target.value)}
                        placeholder="Search transcript text (e.g. Primary Key, SELECT, టేబుల్)..."
                        className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-8 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                      {transcriptSearch && (
                        <button
                          type="button"
                          onClick={() => handleTranscriptSearchChange("")}
                          className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                          title="Clear search"
                        >
                          <FiX />
                        </button>
                      )}
                    </div>

                    {/* Jump to Time Input */}
                    <form onSubmit={handleJumpTime} className="md:col-span-4 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={jumpTimeInput}
                        onChange={(e) => setJumpTimeInput(e.target.value)}
                        placeholder="Jump to time (e.g. 20:00)..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                      <Button type="submit" variant="secondary" size="xs" disabled={!jumpTimeInput.trim()}>
                        Jump
                      </Button>
                    </form>

                    {/* Page Size Selector */}
                    <div className="md:col-span-3 flex items-center justify-end gap-1.5 text-xs text-slate-500">
                      <label htmlFor="transcript-page-size" className="text-[11px] whitespace-nowrap">Show:</label>
                      <select
                        id="transcript-page-size"
                        value={transcriptPageSize}
                        onChange={(e) => {
                          setTranscriptPageSize(Number(e.target.value))
                          setTranscriptPage(1)
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:outline-none focus:border-indigo-500"
                      >
                        <option value={25}>25 / page</option>
                        <option value={50}>50 / page</option>
                        <option value={100}>100 / page</option>
                        <option value={200}>200 / page</option>
                      </select>
                    </div>
                  </div>

                  {/* Pagination Info & Controls Top */}
                  {filteredSegments.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 px-1">
                      <div>
                        <span>Showing {(transcriptPage - 1) * transcriptPageSize + 1}–{Math.min(transcriptPage * transcriptPageSize, filteredSegments.length)} of {filteredSegments.length.toLocaleString()} segments</span>
                        {transcriptSearch && (
                          <span className="text-indigo-600 font-semibold ml-1.5">
                            (matching "{transcriptSearch}")
                          </span>
                        )}
                      </div>

                      {totalTranscriptPages > 1 && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={transcriptPage <= 1}
                            onClick={() => setTranscriptPage((p) => Math.max(1, p - 1))}
                          >
                            <FiChevronLeft className="mr-0.5" /> Previous
                          </Button>
                          <span className="text-xs font-medium px-2">
                            Page {transcriptPage} of {totalTranscriptPages}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={transcriptPage >= totalTranscriptPages}
                            onClick={() => setTranscriptPage((p) => Math.min(totalTranscriptPages, p + 1))}
                          >
                            Next <FiArrowRight className="ml-0.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Transcript Content List */}
                  {paginatedSegments.length > 0 ? (
                    <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto pr-2 space-y-1">
                      {paginatedSegments.map((segment) => {
                        const isCurrentActive = segment.index === activeSegmentIndex
                        return (
                          <div
                            key={segment.id || segment.index}
                            id={`transcript-seg-${segment.index}`}
                            className={`p-2.5 rounded-xl transition flex items-start gap-3 text-xs ${
                              isCurrentActive
                                ? "bg-indigo-50/90 border-l-4 border-indigo-600 ring-1 ring-indigo-500/20 font-medium"
                                : "hover:bg-slate-50/80"
                            }`}
                          >
                            {/* Clickable Timestamp Seek Button */}
                            <button
                              type="button"
                              onClick={() => handleSeekTo(segment.start)}
                              title={`Play video at ${segment.startTimeFormatted || formatVideoDuration(segment.start || 0)}`}
                              aria-label={`Play video at ${segment.startTimeFormatted || formatVideoDuration(segment.start || 0)}`}
                              className="group flex items-center gap-1 font-mono text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-600 hover:text-white border border-indigo-200/80 px-2 py-0.5 rounded-md transition cursor-pointer shrink-0"
                            >
                              <FiPlay className="text-[9px] group-hover:scale-110 transition-transform" />
                              <span>{segment.startTimeFormatted || formatVideoDuration(segment.start || 0)}</span>
                            </button>

                            {/* Segment Spoken Text with Search Highlight */}
                            <div className="flex-1 space-y-1">
                              <p className="text-slate-800 leading-relaxed">
                                {renderHighlightedText(segment.text, transcriptSearch)}
                              </p>
                              {isCurrentActive && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600">
                                  <FiVolume2 className="text-[9px]" /> Currently playing in video
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : filteredSegments.length === 0 && knowledge.segments?.length > 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl space-y-2">
                      <FiSearch className="mx-auto text-2xl text-slate-300" />
                      <p className="font-semibold text-slate-700">No matching transcript segments</p>
                      <p className="text-[11px] text-slate-400">
                        No segments found matching "{transcriptSearch}". Try a different keyword or check your spelling.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => handleTranscriptSearchChange("")}
                        className="mt-2"
                      >
                        Clear Search
                      </Button>
                    </div>
                  ) : knowledge.rawTranscript ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 max-h-[500px] overflow-y-auto text-xs whitespace-pre-line leading-relaxed">
                      {renderHighlightedText(knowledge.rawTranscript, transcriptSearch)}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl space-y-2">
                      <FiAlertCircle className="mx-auto text-2xl text-slate-300" />
                      <p className="font-semibold text-slate-600">Transcript Unavailable</p>
                      <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                        No captions or transcript could be found for this video. Captions or transcripts may be disabled by the creator on YouTube.
                      </p>
                    </div>
                  )}

                  {/* Pagination Controls Bottom */}
                  {totalTranscriptPages > 1 && (
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                      <span>Page {transcriptPage} of {totalTranscriptPages} ({filteredSegments.length.toLocaleString()} segments)</span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={transcriptPage <= 1}
                          onClick={() => {
                            setTranscriptPage((p) => Math.max(1, p - 1))
                            const el = document.getElementById("transcript-page-size")
                            if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "nearest" })
                          }}
                        >
                          <FiChevronLeft className="mr-0.5" /> Previous Page
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={transcriptPage >= totalTranscriptPages}
                          onClick={() => {
                            setTranscriptPage((p) => Math.min(totalTranscriptPages, p + 1))
                            const el = document.getElementById("transcript-page-size")
                            if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "nearest" })
                          }}
                        >
                          Next Page <FiArrowRight className="ml-0.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              )}
            </>
          ) : (
            <EmptyState
              icon={FiYoutube}
              title="No Video Selected"
              description="Paste a YouTube video URL above or select a previously processed video from your library to explore structured concepts, grounded tutoring, and quizzes."
              action={
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    const inputEl = document.querySelector('input[type="text"]')
                    inputEl?.focus()
                  }}
                >
                  Analyze a YouTube Video →
                </Button>
              }
            />
          )}
        </div>
      </div>
    </div>
  )
}

export default YouTubeLearningPage
