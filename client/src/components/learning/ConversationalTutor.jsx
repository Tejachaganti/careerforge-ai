import { useEffect, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import { useNavigate } from "react-router-dom"
import learningService from "../../services/learning.service"
import { Button } from "../ui/DesignSystem"
import { FiArrowRight, FiBookOpen, FiCheck, FiChevronRight, FiClock, FiCode, FiMessageCircle, FiPlus, FiRefreshCw, FiSend, FiZap } from "react-icons/fi"

const LEVELS = ["beginner", "intermediate", "advanced"]

function formatDate(value) {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export default function ConversationalTutor({ initialCourseContext = null } = {}) {
  const navigate = useNavigate()
  const [history, setHistory] = useState([])
  const [session, setSession] = useState(null)
  const [topic, setTopic] = useState("")
  const [level, setLevel] = useState("beginner")
  const [draft, setDraft] = useState("")
  const [answers, setAnswers] = useState({})
  const [evaluation, setEvaluation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [activityLoading, setActivityLoading] = useState("")
  const [error, setError] = useState("")
  const messageEndRef = useRef(null)
  const inputRef = useRef(null)
  const consumedCourseContext = useRef("")

  const loadHistory = async () => {
    setError("")
    try {
      const conversations = await learningService.getTutorConversations()
      setHistory(conversations)
      if (session?.sessionId) {
        const current = conversations.find((item) => item.sessionId === session.sessionId)
        if (current) {
          const restored = await learningService.getTutorConversation(current.sessionId)
          setSession(restored)
          setEvaluation(restored?.quizCompleted ? { score: restored.quizScore, results: restored.quizResults || [] } : null)
        } else {
          setSession(null)
        }
      }
    } catch (loadError) {
      setError(loadError?.response?.data?.message || "Conversation history could not be loaded.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    learningService.getTutorConversations()
      .then((conversations) => { if (mounted) setHistory(conversations) })
      .catch((loadError) => { if (mounted) setError(loadError?.response?.data?.message || "Conversation history could not be loaded.") })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])
  useEffect(() => { messageEndRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" }) }, [session, sending])

  useEffect(() => {
    if (!initialCourseContext?.courseSessionId || !initialCourseContext?.lessonId) return
    const contextKey = `${initialCourseContext.courseSessionId}:${initialCourseContext.lessonId}`
    if (consumedCourseContext.current === contextKey) return
    consumedCourseContext.current = contextKey
    const startFromLesson = async () => {
      setSending(true)
      setError("")
      try {
        const created = await learningService.startTutorConversation({ topic: initialCourseContext.lessonTitle || initialCourseContext.courseTitle || "Current lesson", level: initialCourseContext.level || "beginner", courseContext: initialCourseContext })
        const prompt = `I am studying the lesson “${initialCourseContext.lessonTitle || initialCourseContext.courseTitle}”. Please explain the key idea in this course context, then give me one additional example.`
        const response = await learningService.sendTutorMessage({ sessionId: created.sessionId, message: prompt })
        setSession(response?.conversation || await learningService.getTutorConversation(created.sessionId))
        setHistory(await learningService.getTutorConversations())
      } catch (startError) {
        setError(startError?.response?.data?.message || "Could not open a lesson-aware tutor conversation. Please retry from the lesson.")
      } finally {
        setSending(false)
        navigate("/learning?tab=tutor", { replace: true, state: null })
      }
    }
    Promise.resolve().then(startFromLesson)
  }, [initialCourseContext, navigate])

  const openConversation = async (sessionId) => {
    setError("")
    setLoading(true)
    try {
      const result = await learningService.getTutorConversation(sessionId)
      setSession(result)
      setEvaluation(result?.quizCompleted ? { score: result.quizScore, results: result.quizResults || [] } : null)
      setAnswers({})
    } catch (openError) {
      setError(openError?.response?.data?.message || "This conversation is unavailable.")
      setSession(null)
    } finally {
      setLoading(false)
    }
  }

  const sendMessage = async (message = draft, sessionId = session?.sessionId) => {
    const content = String(message || "").trim()
    if (!content || !sessionId || sending) return
    setSending(true)
    setError("")
    setDraft("")
    try {
      const result = await learningService.sendTutorMessage({ sessionId, message: content })
      setSession(result?.conversation || await learningService.getTutorConversation(sessionId))
      setHistory(await learningService.getTutorConversations())
    } catch (sendError) {
      setDraft(content)
      setError(sendError?.response?.data?.message || "The tutor could not answer. Your message was not saved; retry when ready.")
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const startConversation = async (event) => {
    event.preventDefault()
    const cleanTopic = topic.trim()
    if (!cleanTopic || sending) return
    setSending(true)
    setError("")
    try {
      const created = await learningService.startTutorConversation({ topic: cleanTopic, level })
      setSession(created)
      setTopic("")
      setAnswers({})
      setEvaluation(null)
      setHistory(await learningService.getTutorConversations())
      const prompt = `Teach me about ${cleanTopic} at a ${level} level. Start with an intuitive explanation and one concrete example.`
      const result = await learningService.sendTutorMessage({ sessionId: created.sessionId, message: prompt })
      setSession(result?.conversation || await learningService.getTutorConversation(created.sessionId))
      setHistory(await learningService.getTutorConversations())
    } catch (startError) {
      setError(startError?.response?.data?.message || "Could not start this conversation. Please retry.")
    } finally {
      setSending(false)
    }
  }

  const createActivity = async (kind) => {
    if (!session?.sessionId || activityLoading) return
    setActivityLoading(kind)
    setError("")
    setEvaluation(null)
    setAnswers({})
    try {
      await learningService.createTutorActivity({ sessionId: session.sessionId, kind })
      setSession(await learningService.getTutorConversation(session.sessionId))
      setHistory(await learningService.getTutorConversations())
    } catch (activityError) {
      setError(activityError?.response?.data?.message || `Could not create a ${kind}. Please retry.`)
    } finally {
      setActivityLoading("")
    }
  }

  const submitQuiz = async () => {
    if (!session?.quiz?.length || evaluation) return
    setActivityLoading("submit")
    setError("")
    try {
      const submitted = await learningService.evaluateSession({
        sessionId: session.sessionId,
        answers: session.quiz.map((_, questionIndex) => ({ questionIndex, selectedOption: answers[questionIndex] || "" })),
      })
      setEvaluation(submitted?.evaluation || null)
      const restored = await learningService.getTutorConversation(session.sessionId)
      setSession(restored)
      setHistory(await learningService.getTutorConversations())
    } catch (submitError) {
      setError(submitError?.response?.data?.message || "Quiz results could not be saved. Please retry.")
    } finally {
      setActivityLoading("")
    }
  }

  const beginNew = () => {
    setSession(null)
    setEvaluation(null)
    setAnswers({})
    setError("")
  }

  return (
    <section className="grid min-h-[680px] overflow-hidden rounded-3xl border border-slate-800 bg-[#0b1020] text-slate-100 shadow-2xl shadow-black/20 lg:grid-cols-[270px_minmax(0,1fr)]" aria-label="Conversational AI tutor">
      <aside className="flex max-h-[260px] flex-col border-b border-slate-800 bg-[#0d1426] lg:max-h-none lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 p-4">
          <div className="flex items-center gap-2 text-sm font-bold"><FiMessageCircle className="text-violet-300" /> Tutor history</div>
          <button type="button" onClick={beginNew} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white" aria-label="New conversation"><FiPlus /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {loading && <p className="px-3 py-4 text-xs text-slate-500">Loading conversations…</p>}
          {!loading && history.length === 0 && <p className="px-3 py-4 text-xs leading-5 text-slate-500">Your saved tutor conversations will appear here.</p>}
          {history.map((item) => (
            <button type="button" key={item.sessionId} onClick={() => openConversation(item.sessionId)} className={`w-full rounded-xl px-3 py-3 text-left transition ${session?.sessionId === item.sessionId ? "bg-violet-500/15 text-white ring-1 ring-violet-400/30" : "text-slate-300 hover:bg-slate-800/80"}`}>
              <span className="block truncate text-sm font-semibold">{item.topic}</span>
              <span className="mt-1 flex items-center gap-1.5 truncate text-[11px] text-slate-500"><FiClock />{formatDate(item.updatedAt || item.createdAt)} · {item.messageCount || 0} messages</span>
              {item.preview && <span className="mt-1 block truncate text-[11px] text-slate-500">{item.preview}</span>}
            </button>
          ))}
        </div>
        <div className="hidden border-t border-slate-800 p-4 text-xs leading-5 text-slate-500 lg:block">Learning progress updates when you submit a scored quiz. Opening a lesson alone does not imply mastery.</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-4 sm:px-6">
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">Conversational learning</p><h2 className="mt-1 truncate text-lg font-bold">{session?.topic || "Your AI tutor"}</h2></div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="hidden border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white sm:inline-flex" onClick={() => navigate(`/practice?skill=${encodeURIComponent(session?.topic || "")}&difficulty=adaptive`)} disabled={!session}><FiArrowRight /> Practice</Button>
            <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => createActivity("quiz")} disabled={!session || Boolean(activityLoading)}><FiZap /> {activityLoading === "quiz" ? "Creating…" : "Quiz"}</Button>
            <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => createActivity("exercise")} disabled={!session || Boolean(activityLoading)}><FiCode /> {activityLoading === "exercise" ? "Creating…" : "Exercise"}</Button>
          </div>
        </header>

        {error && <div role="alert" className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200 sm:mx-6"><span>{error}</span><button type="button" onClick={() => session ? loadHistory() : setError("")} className="shrink-0 rounded-lg p-2 hover:bg-rose-300/10" aria-label="Retry loading"><FiRefreshCw /></button></div>}

        {!session ? (
          <div className="flex flex-1 items-center justify-center p-5 sm:p-8">
            <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-8">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-xl text-violet-200"><FiBookOpen /></div>
              <h3 className="text-xl font-bold">What would you like to learn?</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Explore any topic, ask follow-up questions, or request an exercise. Your saved career context may help tailor examples when available.</p>
              <form onSubmit={startConversation} className="mt-6 space-y-4">
                <label className="block text-xs font-semibold text-slate-300" htmlFor="tutor-topic">Topic or question</label>
                <input id="tutor-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={100} placeholder="e.g. explain compound interest, recursion, or negotiation" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-400 focus:ring-2 focus:ring-violet-400/20" />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="flex-1 text-xs font-semibold text-slate-300">Starting level<select value={level} onChange={(event) => setLevel(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-violet-400">{LEVELS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select></label>
                  <Button type="submit" disabled={!topic.trim() || sending} className="w-full bg-violet-600 text-white hover:bg-violet-500 sm:w-auto">{sending ? "Starting…" : "Start learning"}<FiChevronRight /></Button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-[320px] flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
              {session.messages?.length === 0 && <p className="mx-auto mt-12 max-w-md text-center text-sm text-slate-500">Ask anything about {session.topic}. The tutor will use this conversation for follow-up context.</p>}
              {(session.messages || []).map((message, index) => (
                <article key={`${message.createdAt || "msg"}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[82%] ${message.role === "user" ? "bg-violet-600 text-white" : "border border-slate-800 bg-slate-900 text-slate-200"}`}>
                    {message.kind === "quiz" && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-violet-300">Knowledge check</p>}
                    {message.kind === "exercise" && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-sky-300">Practice exercise</p>}
                    <div className="prose prose-invert prose-sm max-w-none break-words prose-p:leading-6 prose-pre:overflow-x-auto prose-pre:border prose-pre:border-slate-700 prose-pre:bg-slate-950 prose-code:text-violet-200 prose-a:text-sky-300"><ReactMarkdown>{message.content}</ReactMarkdown></div>
                  </div>
                </article>
              ))}
              {sending && <div className="flex items-center gap-2 text-sm text-slate-400"><span className="h-2 w-2 animate-pulse rounded-full bg-violet-400" />Tutor is thinking…</div>}
              <div ref={messageEndRef} />

              {session.quiz?.length > 0 && (
                <section className="rounded-2xl border border-violet-400/20 bg-violet-400/5 p-4 sm:p-5" aria-label="Tutor quiz">
                  <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold text-white">Quick knowledge check</h3>{session.quizCompleted && <span className="text-sm font-semibold text-emerald-300">Saved score: {session.quizScore}%</span>}</div>
                  <div className="space-y-5">
                    {session.quiz.map((question, questionIndex) => {
                      const result = evaluation?.results?.find((item) => Number(item.questionIndex) === questionIndex)
                      return <fieldset key={`${question.question}-${questionIndex}`} className="space-y-2"><legend className="mb-2 text-sm font-semibold text-slate-200">{questionIndex + 1}. {question.question}</legend>{question.options.map((option) => <label key={option} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm ${answers[questionIndex] === option ? "border-violet-400/50 bg-violet-400/10 text-white" : "border-slate-800 text-slate-300 hover:bg-slate-800/70"}`}><input type="radio" name={`tutor-q-${questionIndex}`} checked={answers[questionIndex] === option} onChange={() => setAnswers((previous) => ({ ...previous, [questionIndex]: option }))} disabled={Boolean(evaluation)} className="mt-1 accent-violet-400" /><span>{option}</span></label>)}{result && <p className={`text-xs leading-5 ${result.correct ? "text-emerald-300" : "text-amber-200"}`}>{result.correct ? "Correct. " : `Review: ${result.correctAnswer}. `}{result.explanation}</p>}</fieldset>
                    })}
                  </div>
                  {!evaluation && <Button size="sm" className="mt-5 bg-violet-600 text-white hover:bg-violet-500" disabled={activityLoading === "submit"} onClick={submitQuiz}>{activityLoading === "submit" ? "Saving…" : "Submit answers"}<FiCheck /></Button>}
                  {evaluation && <p className="mt-4 text-sm font-semibold text-violet-200">Score: {evaluation.score}% · Results and progress saved to your learning record.</p>}
                </section>
              )}
            </div>

            <div className="border-t border-slate-800 bg-[#0d1426] p-3 sm:p-4">
              <div className="mb-2 flex flex-wrap gap-2">
                {["Give me another example", "Explain that more simply", "Go deeper"].map((suggestion) => <button type="button" key={suggestion} onClick={() => sendMessage(suggestion)} disabled={sending} className="rounded-full border border-slate-700 px-3 py-1.5 text-[11px] text-slate-400 transition hover:border-violet-400/50 hover:text-violet-200 disabled:opacity-50">{suggestion}</button>)}
              </div>
              <form onSubmit={(event) => { event.preventDefault(); sendMessage() }} className="flex items-end gap-2 rounded-2xl border border-slate-700 bg-slate-950 p-2 focus-within:border-violet-400/60">
                <textarea ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage() } }} maxLength={4000} rows={2} placeholder="Ask a follow-up question…" aria-label="Message your tutor" className="max-h-40 min-h-11 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-600" />
                <button type="submit" disabled={!draft.trim() || sending} className="mb-0.5 rounded-xl bg-violet-600 p-3 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Send message"><FiSend /></button>
              </form>
              <div className="mt-2 flex justify-between text-[10px] text-slate-600"><span>Shift + Enter for a new line</span><span>{draft.length}/4000</span></div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
