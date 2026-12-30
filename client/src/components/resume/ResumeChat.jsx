import { useState } from "react"
import ReactMarkdown from "react-markdown"
import { FiMessageSquare, FiSend, FiUser, FiCpu } from "react-icons/fi"
import api, { getApiError } from "../../services/api"

function ResumeChat({ resumeId }) {
  const [question, setQuestion] = useState("")
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const ask = async (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault()
    const text = question.trim()
    if (!text || loading) return

    const conversation = messages.map(({ role, content }) => ({ role, content }))
    setMessages((items) => [...items, { role: "user", content: text }])
    setQuestion("")
    setLoading(true)
    setError("")

    try {
      const { data } = await api.post(`/resumes/${resumeId}/chat`, {
        question: text,
        conversation,
      })
      setMessages((items) => [
        ...items,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources || [],
          analysisSource: data.analysisSource || null,
          aiStatus: data.aiStatus || null,
        },
      ])
    } catch (requestError) {
      setError(getApiError(requestError, "Failed to get an answer from resume assistant."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">
          <FiMessageSquare />
        </div>
        <div>
          <h4 className="text-xs font-bold text-slate-900">Chat with Resume Intelligence</h4>
          <p className="text-[11px] text-slate-500">Answers are grounded in passages retrieved from this resume.</p>
        </div>
      </div>

      {messages.length > 0 && (
        <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
          {messages.map((message, index) => {
            const isUser = message.role === "user"
            return (
              <div
                key={index}
                className={`flex items-start gap-2 text-xs ${
                  isUser ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-md flex items-center justify-center shrink-0 text-[11px] ${
                    isUser
                      ? "bg-slate-900 text-white"
                      : "bg-indigo-600 text-white"
                  }`}
                >
                  {isUser ? <FiUser /> : <FiCpu />}
                </div>
                <div
                  className={`rounded-xl px-3 py-2 max-w-[85%] leading-relaxed ${
                    isUser
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200/80 text-slate-800 shadow-xs"
                  }`}
                >
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                  {!isUser && message.analysisSource === "deterministic_fallback" && (
                    <div className="mt-1.5 text-[10px] font-semibold text-amber-700">
                      Deterministic Evidence Fallback ({message.aiStatus?.errorCode || "AI_UNAVAILABLE"})
                    </div>
                  )}
                  {!isUser && message.sources?.length > 0 && (
                    <div className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
                      Resume evidence: {message.sources.map((source) => `[${source.rank}] ${source.title || "Resume"}`).join(" · ")}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {error && <p className="text-xs text-rose-600 font-semibold">{error}</p>}

      <form onSubmit={ask} className="flex gap-2">
        <input
          type="text"
          value={question}
          maxLength={1000}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="e.g. How can I highlight my React or cloud experience?"
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white transition flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {loading ? "..." : <><FiSend className="text-xs" /> Ask</>}
        </button>
      </form>
    </div>
  )
}

export default ResumeChat
