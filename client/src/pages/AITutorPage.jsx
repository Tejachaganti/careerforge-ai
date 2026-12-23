import { useState, useEffect, useRef } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import learningService from "../services/learning.service"
import PageHeader from "../components/ui/PageHeader"
import {
  Card,
  Badge,
  Button,
  Skeleton,
} from "../components/ui/DesignSystem"
import {
  formatVideoDuration,
  SUGGESTED_TUTOR_STARTERS,
  SUPPORTED_LEARNING_LANGUAGES,
  formatTutorQuery,
  detectTranscriptLanguage,
} from "../services/youtubeTutor"
import {
  FiHelpCircle,
  FiSend,
  FiBookOpen,
  FiYoutube,
  FiClock,
  FiAlertCircle,
  FiArrowRight,
  FiGlobe,
} from "react-icons/fi"

export function AITutorPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialContentId = searchParams.get("contentId")

  const [contents, setContents] = useState([])
  const [selectedContentId, setSelectedContentId] = useState(initialContentId || "")
  const [loadingContents, setLoadingContents] = useState(true)

  const [messages, setMessages] = useState([])
  const [inputQuestion, setInputQuestion] = useState("")
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState(null)
  const [learningLanguage, setLearningLanguage] = useState("en")

  const chatEndRef = useRef(null)

  useEffect(() => {
    let active = true
    async function fetchContents() {
      try {
        const list = await learningService.getUserContent()
        if (!active) return
        if (Array.isArray(list)) {
          setContents(list)
          if (list.length > 0) {
            setSelectedContentId((prev) => prev || list[0]._id || list[0].contentId)
          }
        }
      } catch (err) {
        console.warn("Could not load contents for AI Tutor:", err)
      } finally {
        if (active) setLoadingContents(false)
      }
    }
    fetchContents()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (typeof chatEndRef.current?.scrollIntoView === "function") {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  const selectedContent =
    contents.find((c) => c._id === selectedContentId || c.contentId === selectedContentId) || null

  const detectedLang = selectedContent
    ? detectTranscriptLanguage(
        selectedContent.transcript || selectedContent.transcriptText || selectedContent.summary || "",
        {
          transcriptLanguage: selectedContent.transcriptLanguage,
          language: selectedContent.metadata?.language,
        }
      )
    : { code: "en", name: "English", isEnglish: true }

  const handleSendQuestion = async (textToSend) => {
    const question = (textToSend || inputQuestion).trim()
    if (!question || asking || !selectedContentId) return

    setInputQuestion("")
    setError(null)

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    }

    setMessages((prev) => [...prev, userMessage])
    setAsking(true)

    try {
      const formattedQuestion = formatTutorQuery(question, learningLanguage, detectedLang)
      const response = await learningService.askContentQuestion({
        contentId: selectedContentId,
        question: formattedQuestion,
      })

      const tutorMessage = {
        id: crypto.randomUUID(),
        role: "tutor",
        content:
          response?.answer ||
          response?.response ||
          "I could not find an answer in the selected video context.",
        citations: response?.citations || response?.relevantTimestamps || [],
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }

      setMessages((prev) => [...prev, tutorMessage])
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err.message ||
          "Failed to get AI Tutor response. Verify your question and try again."
      )
    } finally {
      setAsking(false)
    }
  }

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      {/* Page Header */}
      <PageHeader
        eyebrow="CAREERFORGE RAG GROUNDED TUTORING"
        title="AI Tutor"
        description="Interactive learning assistant grounded strictly in your ingested video transcripts and study materials."
        badge="Grounded Tutoring"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                navigate(
                  "/youtube-learning" +
                    (selectedContentId ? `?contentId=${selectedContentId}` : "")
                )
              }
            >
              <FiYoutube className="mr-1.5 text-rose-600" /> YouTube Workspace
            </Button>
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

      {/* Content Selector Bar */}
      <Card variant="default" className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 whitespace-nowrap">
              Study Context:
            </span>
            {loadingContents ? (
              <Skeleton className="h-9 w-64 rounded-xl" />
            ) : contents.length > 0 ? (
              <select
                value={selectedContentId}
                onChange={(e) => {
                  setSelectedContentId(e.target.value)
                  setMessages([])
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 max-w-md truncate"
              >
                {contents.map((c) => {
                  const cId = c._id || c.contentId
                  return (
                    <option key={cId} value={cId}>
                      [{c.skill || "General"}] {c.title || c.metadata?.title || "Video Lecture"}
                    </option>
                  )
                })}
              </select>
            ) : (
              <div className="text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200 flex items-center gap-2">
                <FiAlertCircle />
                <span>No video contents ingested yet. Ingest a video first in YouTube Learning.</span>
              </div>
            )}
          </div>

          {selectedContent && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 border border-indigo-200 text-indigo-800">
                <FiGlobe className="text-indigo-600 shrink-0" />
                <span>Original: <strong>{detectedLang.name}</strong></span>
                <span className="text-indigo-300">•</span>
                <span>Learning: <strong>{SUPPORTED_LEARNING_LANGUAGES.find((l) => l.code === learningLanguage)?.name || "English"}</strong></span>
              </span>

              <div className="flex items-center gap-1.5">
                <label htmlFor="tutor-lang-select" className="text-[11px] font-bold text-slate-500 whitespace-nowrap flex items-center gap-1">
                  <FiGlobe className="text-slate-400" /> Language:
                </label>
                <select
                  id="tutor-lang-select"
                  aria-label="Tutor Language"
                  value={learningLanguage}
                  onChange={(e) => setLearningLanguage(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                >
                  {SUPPORTED_LEARNING_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>

              <Badge tone="indigo" size="xs">
                {selectedContent.skill || "General"}
              </Badge>
              <button
                type="button"
                onClick={() => navigate(`/youtube-learning?contentId=${selectedContent._id || selectedContent.contentId}`)}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
              >
                <span>View Full Video Workspace</span>
                <FiArrowRight className="text-[10px]" />
              </button>
            </div>
          )}
        </div>
      </Card>

      {/* Chat Conversation Area */}
      <Card variant="default" className="p-5 md:p-6 flex flex-col h-[580px]">
        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 text-2xl shadow-xs">
                <FiHelpCircle />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="text-sm font-bold text-slate-900">
                  Ask AI Tutor About This Material
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  The AI Tutor references the transcript and concepts from this video to provide concise, accurate explanations with timestamp citations.
                </p>
              </div>

              {/* Quick Starters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg pt-2">
                {SUGGESTED_TUTOR_STARTERS.map((starter, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={!selectedContentId || asking}
                    onClick={() => handleSendQuestion(starter)}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/80 hover:border-indigo-200 text-left text-xs text-slate-700 transition cursor-pointer disabled:opacity-50"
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
                      {msg.role === "user" ? "You" : "AI Tutor"}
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
                          {msg.citations.map((cite, cIdx) => (
                            <span
                              key={cIdx}
                              className="inline-flex items-center gap-1 font-mono text-[10px] font-bold bg-white text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md"
                            >
                              <FiClock className="text-xs" />
                              {typeof cite === "number" ? formatVideoDuration(cite) : cite.timestamp || cite.text || cite}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {asking && (
                <div className="flex flex-col items-start">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-500 rounded-tl-none flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
                    <span>Searching video transcript & synthesizing grounded explanation…</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </>
          )}
        </div>

        {error && (
          <div className="p-3 my-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <FiAlertCircle className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Question Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSendQuestion()
          }}
          className="pt-3 border-t border-slate-100 flex items-center gap-2"
        >
          <input
            type="text"
            disabled={!selectedContentId || asking}
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            placeholder={
              selectedContentId
                ? "Ask a question grounded in this video..."
                : "Select a video above to start tutoring..."
            }
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50"
          />

          <Button
            type="submit"
            disabled={!selectedContentId || asking || !inputQuestion.trim()}
            variant="primary"
            size="md"
          >
            <FiSend />
          </Button>
        </form>
      </Card>
    </div>
  )
}

export default AITutorPage
