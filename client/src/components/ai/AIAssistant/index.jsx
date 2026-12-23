import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { FiCheckCircle, FiChevronLeft, FiChevronRight, FiFileText, FiMenu, FiX } from "react-icons/fi"
import api, { getApiError } from "../../../services/api"
import AssistantSidebar from "./AssistantSidebar"
import AssistantComposer from "./AssistantComposer"
import ContextPanel from "./ContextPanel"
import MessageList from "./MessageList"
import VoiceControls from "./VoiceControls"
import WelcomeScreen from "./WelcomeScreen"

const titleFor = (item, names) => { const text = names[item.sessionId] || item.messages?.find((message) => message.role === "user")?.content || item.summary || "New conversation"; if (/resume|cv|ats/i.test(text)) return /rewrite/i.test(text) ? "Resume Rewrite" : "Resume Review"; if (/interview|behavioral|hr round/i.test(text)) return "Interview Practice"; if (/roadmap/i.test(text)) return "Career Roadmap"; return text.replace(/^(user|assistant):\s*/i, "").slice(0, 64) }
const normalizeMessage = (message) => message && typeof message === "object" && typeof message.role === "string" && typeof message.content === "string" ? { ...message, id: message.id || message.messageId } : null
const messageKey = (message, index) => message.id || message.messageId || `${message.role}:${message.createdAt || index}:${message.content}`
const uniqueMessages = (items = []) => { const seen = new Set(); return (Array.isArray(items) ? items : []).map(normalizeMessage).filter(Boolean).filter((item, index) => { const key = messageKey(item, index); if (seen.has(key)) return false; seen.add(key); return true }) }
const attachmentFrom = (attachment, fallback = {}) => attachment ? { name: attachment.name || fallback.name || "Resume", type: attachment.type || fallback.type || "RESUME", resumeId: attachment.resumeId, documentId: attachment.documentId, indexed: Boolean(attachment.resumeId && attachment.documentId), size: attachment.size || fallback.size } : null
const normalizeSession = (session) => session && typeof session === "object" ? { ...session, messages: uniqueMessages(session.messages), attachment: attachmentFrom(session.attachment) } : null
const promptText = (value) => {
  if (typeof value === "string") return value
  if (!value || typeof value !== "object") return null
  if (typeof value.prompt === "string") return value.prompt
  if (typeof value.text === "string") return value.text
  return null
}

export default function AIAssistant() {
  const location = useLocation()
  const navigate = useNavigate()
  const [sessions, setSessions] = useState([]), [sessionId, setSessionId] = useState(null), [messages, setMessages] = useState([]), [draft, setDraft] = useState(() => location?.state?.initialPrompt || ""), [query, setQuery] = useState(""), [loading, setLoading] = useState(false), [error, setError] = useState(""), [sidebarOpen, setSidebarOpen] = useState(false), [contextOpen, setContextOpen] = useState(() => localStorage.getItem("careerforge:details-open") !== "false"), [voiceOpen, setVoiceOpen] = useState(false), [attachment, setAttachment] = useState(null), [uploading, setUploading] = useState(false), [uploadState, setUploadState] = useState(null)
  const [pinned, setPinned] = useState(() => new Set(JSON.parse(localStorage.getItem("careerforge:pinned-sessions") || "[]"))); const [names, setNames] = useState(() => JSON.parse(localStorage.getItem("careerforge:session-names") || "{}")); const fileRef = useRef(null), sendingRef = useRef(false), generationRef = useRef(0), uploadGenerationRef = useRef(0), pendingUploadRef = useRef(null)
  useEffect(() => { localStorage.setItem("careerforge:details-open", String(contextOpen)) }, [contextOpen])
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  const displaySessions = useMemo(() => [...sessions].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)), [sessions])
  useEffect(() => { let cancelled = false; const load = async () => { try { const { data } = await api.get("/assistant/sessions"); if (!cancelled) setSessions((Array.isArray(data) ? data : []).map(normalizeSession).filter(Boolean)) } catch (requestError) { if (!cancelled) setError(getApiError(requestError, "Unable to load conversations.")) } }; load(); return () => { cancelled = true } }, [])
  const saveSession = (nextSession) => { const normalized = normalizeSession(nextSession); if (!normalized?.sessionId) return null; setSessions((current) => [normalized, ...current.filter((item) => item.sessionId !== normalized.sessionId)]); return normalized }
  const openSession = (item) => { generationRef.current += 1; uploadGenerationRef.current += 1; sendingRef.current = false; setSessionId(item.sessionId); setMessages(uniqueMessages(item.messages)); setAttachment(attachmentFrom(item.attachment)); setUploadState(null); setUploading(false); setLoading(false); setError(""); setSidebarOpen(false) }
  const setPromptDraft = (value) => { const text = promptText(value); if (text === null) { setError("Unable to use that prompt. Please select a prompt or enter a question."); return } setDraft(text) }
  const send = async (prompt = draft) => {
    const text = promptText(prompt)
    if (text === null) { setError("Unable to send that prompt. Please enter a question as text."); return }
    const question = text.trim(); if (!question || loading || uploading || sendingRef.current) return
    const generation = generationRef.current; sendingRef.current = true
    window.speechSynthesis?.cancel(); const clientMessageId = crypto.randomUUID(); const user = { id: clientMessageId, messageId: clientMessageId, role: "user", content: question, createdAt: new Date().toISOString() }
    setMessages((current) => uniqueMessages([...current, user])); setDraft(""); setLoading(true); setError("")
    try {
      const payload = {
        question,
        ...(typeof sessionId === "string" && sessionId.trim() ? { sessionId: sessionId.trim() } : {}),
        ...(attachment?.resumeId ? { resumeId: attachment.resumeId } : {}),
        clientMessageId,
      }
      if (import.meta.env.DEV) console.log("[CareerForge AI] assistant request", { sessionId: payload.sessionId, resumeId: payload.resumeId, documentId: attachment?.documentId, question })
      const { data } = await api.post("/ai/ask", payload)
      const nextSession = data.session ? saveSession(data.session) : null
      if (generation !== generationRef.current) return
      const resolvedSessionId = data.sessionId || nextSession?.sessionId || sessionId
      if (resolvedSessionId) {
        setSessionId(resolvedSessionId)
      }
      const assistantMsg = {
        id: crypto.randomUUID(),
        messageId: crypto.randomUUID(),
        role: "assistant",
        content: data.answer,
        sources: data.sources || [],
        uiActions: data.uiActions || [],
        notifications: data.notifications || [],
        research: data.research || null,
        stepResults: data.stepResults || [],
        createdAt: new Date().toISOString(),
      }
      if (nextSession?.messages?.length) {
        const sessionMsgs = [...nextSession.messages];
        for (let i = sessionMsgs.length - 1; i >= 0; i--) {
          if (sessionMsgs[i].role === "assistant") {
            sessionMsgs[i] = {
              ...sessionMsgs[i],
              uiActions: data.uiActions || sessionMsgs[i].uiActions || [],
              notifications: data.notifications || sessionMsgs[i].notifications || [],
              research: data.research || sessionMsgs[i].research || null,
              stepResults: data.stepResults || sessionMsgs[i].stepResults || [],
            };
            break;
          }
        }
        setMessages(sessionMsgs)
      } else if (data.answer) {
        setMessages((current) => uniqueMessages([...current, assistantMsg]))
      }
      if (nextSession?.attachment || attachment) {
        setAttachment(nextSession?.attachment || attachment)
      }
      if (Array.isArray(data.uiActions) && data.uiActions.length > 0) {
        for (const action of data.uiActions) {
          if (action.type === "PAGE_OPEN" && action.payload?.path) {
            const allowed = ["/dashboard", "/ai-assistant", "/resume-analyzer", "/cover-letter", "/job-tracker", "/job-match-analyzer", "/career-roadmap", "/interview-prep", "/learning", "/youtube-learning", "/ai-tutor", "/practice", "/coding", "/skill-progress", "/communication", "/profile-analyzer", "/analytics", "/command-center", "/settings", "/automations"];
            if (allowed.includes(action.payload.path)) {
              setTimeout(() => { navigate(action.payload.path); }, 600);
            }
          } else if (["NAV_SHOW", "NAV_HIDE", "NAV_REORDER", "NAV_RESET"].includes(action.type)) {
            window.dispatchEvent(new CustomEvent("careerforge:nav-updated", { detail: action.payload }));
          } else if (action.type === "DASHBOARD_CUSTOMIZE") {
            window.dispatchEvent(new CustomEvent("careerforge:dashboard-updated", { detail: action.payload }));
          }
        }
      }
      if (data.notifications) {
        window.dispatchEvent(new Event("careerforge:notifications-updated"));
      }
      if (import.meta.env.DEV) console.log("[CareerForge AI] assistant response", { sessionId: resolvedSessionId, sources: data.sources?.length || 0 })
    } catch (requestError) { if (generation === generationRef.current) { setDraft(question); setMessages((current) => current.filter((message) => message.messageId !== clientMessageId)); setError(getApiError(requestError, "AI request failed. Please try again.")) } } finally { if (generation === generationRef.current) { sendingRef.current = false; setLoading(false) } }
  }
  const reset = () => { generationRef.current += 1; uploadGenerationRef.current += 1; sendingRef.current = false; window.speechSynthesis?.cancel(); setSessionId(null); setMessages([]); setDraft(""); setError(""); setAttachment(null); setUploading(false); setUploadState(null); setVoiceOpen(false); setLoading(false); setSidebarOpen(false) }
  const upload = async (file) => { if (!file || uploading) return; if (!/\.(pdf|docx|txt)$/i.test(file.name)) { setError("Upload a PDF, DOCX, or TXT resume file."); return } if (file.size > 5 * 1024 * 1024) { setError("Resume file exceeds the 5 MB upload limit."); return } const uploadGeneration = uploadGenerationRef.current + 1; uploadGenerationRef.current = uploadGeneration; pendingUploadRef.current = file; setUploadState({ name: file.name, type: file.name.split(".").pop().toUpperCase(), size: file.size, status: "Processing and indexing resume…" }); setUploading(true); setError(""); try { const form = new FormData(); form.append("resume", file); form.append("title", file.name); const { data } = await api.post("/resumes/upload", form, { headers: { "Content-Type": "multipart/form-data" } }); if (uploadGeneration !== uploadGenerationRef.current) return; if (!data?.id || !data?.documentId || !["ingested", "unchanged", "updated"].includes(data?.indexing?.status)) throw new Error("Resume upload did not confirm indexing."); const nextAttachment = { name: data.fileName || data.title || file.name, type: file.name.split(".").pop().toUpperCase(), size: file.size, resumeId: data.id, documentId: data.documentId, indexed: true }; if (import.meta.env.DEV) console.log("[CareerForge AI] resume indexed", { resumeId: data.id, documentId: data.documentId, status: data.indexing.status, chunks: data.indexing.chunks }); setAttachment(nextAttachment); setUploadState(null); if (sessionId) { const { data: updatedSession } = await api.patch(`/assistant/sessions/${sessionId}/attachment`, { resumeId: data.id }); saveSession(updatedSession) } } catch (requestError) { if (uploadGeneration === uploadGenerationRef.current) { setUploadState((current) => current ? { ...current, status: "Resume upload failed" } : null); setError(getApiError(requestError, "Your resume could not be indexed. Please try again.")) } } finally { if (uploadGeneration === uploadGenerationRef.current) setUploading(false) } }
  const clearAttachment = async () => { uploadGenerationRef.current += 1; const previous = attachment; setAttachment(null); setUploading(false); setUploadState(null); pendingUploadRef.current = null; if (!sessionId) return; try { const { data } = await api.patch(`/assistant/sessions/${sessionId}/attachment`, { resumeId: null }); saveSession(data) } catch (requestError) { setAttachment(previous); setError(getApiError(requestError, "Unable to remove resume from this conversation.")) } }
  const remove = async (id) => { try { await api.delete(`/assistant/sessions/${id}`); setSessions((current) => current.filter((item) => item.sessionId !== id)); if (sessionId === id) reset() } catch (requestError) { setError(getApiError(requestError, "Unable to delete conversation.")) } }
  const speak = (text) => { if (!window.speechSynthesis) return setError("Speech synthesis is not supported by this browser."); window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(text)) }
  const activeTitle = sessionId ? titleFor(sessions.find((item) => item.sessionId === sessionId) || {}, names) : "CareerForge AI"
  const displayedAttachment = attachment || uploadState
  const sidebarProps = { conversations: displaySessions, activeId: sessionId, query, onQuery: setQuery, onNew: reset, onOpen: openSession, onPin: (id) => setPinned((current) => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next }), onRename: (item) => { const name = window.prompt("Conversation title", titleFor(item, names)); if (name?.trim()) setNames((current) => ({ ...current, [item.sessionId]: name.trim() })) }, onDelete: remove, titleFor: (item) => titleFor(item, names), pinned }
  return <div className="new-ai" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files[0]) }}><AssistantSidebar {...sidebarProps}/><main><header><button className="new-ai-mobile" onClick={() => setSidebarOpen(true)} aria-label="Open conversations"><FiMenu/></button><div><h1>{activeTitle}</h1><small>CareerForge AI career workspace</small></div><button className="new-ai-context-toggle" onClick={() => setContextOpen((value) => !value)} aria-expanded={contextOpen}>{contextOpen ? <FiChevronRight/> : <FiChevronLeft/>}{contextOpen ? "Hide details" : "Show details"}</button></header><section className="new-ai-chat">{!messages.length ? <WelcomeScreen onSelect={setPromptDraft}/> : <MessageList messages={messages} loading={loading} onSpeak={speak} onRegenerate={(index) => { const prompt = [...messages.slice(0, index)].reverse().find((message) => message.role === "user"); if (prompt) send(prompt.content) }}/>} {error && <div className="new-ai-error" role="alert">{error}<button onClick={() => send(draft)}>Try again</button></div>}</section>{displayedAttachment ? <div className="new-ai-attachment"><FiFileText/><span><b>{displayedAttachment.name}</b><small>{uploadState?.status || `Resume ready for AI · ${displayedAttachment.type}${displayedAttachment.size ? ` · ${(displayedAttachment.size / 1024 / 1024).toFixed(1)} MB` : ""}`}</small></span>{attachment?.indexed && <FiCheckCircle/>}{uploadState?.status === "Resume upload failed" && <button onClick={() => upload(pendingUploadRef.current)} disabled={uploading}>Retry</button>}<button onClick={clearAttachment} aria-label="Remove attachment"><FiX/></button></div> : null}<AssistantComposer value={draft} onChange={setPromptDraft} onSend={send} loading={loading} uploading={uploading} onVoice={() => setVoiceOpen(true)} onAttachment={() => fileRef.current?.click()} onClear={reset}/><input ref={fileRef} type="file" hidden accept=".pdf,.docx,.txt" onChange={(event) => upload(event.target.files[0])}/></main>{contextOpen && <ContextPanel attachment={attachment} messages={messages} onPrompt={setPromptDraft} onUpload={() => fileRef.current?.click()}/>}<VoiceControls open={voiceOpen} onClose={() => setVoiceOpen(false)} onInsert={(text) => { const transcript = promptText(text); if (transcript === null) { setError("Voice transcript was not valid text."); return } setDraft((current) => current ? `${current} ${transcript}` : transcript) }}/>{sidebarOpen && <div className="new-ai-mobile-sidebar"><button onClick={() => setSidebarOpen(false)}><FiX/> Close</button><AssistantSidebar {...sidebarProps}/></div>}</div>
}
