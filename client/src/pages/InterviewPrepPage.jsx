import { useState, useEffect, useRef } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import jsPDF from "jspdf"
import { useCareerAgent } from "../hooks/useCareerAgent"
import interviewService from "../services/interview.service"
import {
  buildStrategicQuestions,
  extractCandidateTopics,
  getNaturalAcknowledgement,
  contextualizeNextQuestion,
  createInterviewContext,
} from "../services/interviewStrategy"
import PageHeader from "../components/ui/PageHeader"
import {
  Badge,
  Button,
  ProgressBar,
  Alert,
} from "../components/ui/DesignSystem"
import {
  FiMic,
  FiVolume2,
  FiAward,
  FiCheckCircle,
  FiZap,
  FiArrowRight,
  FiRotateCcw,
  FiBookOpen,
  FiClock,
  FiTarget,
  FiTrendingUp,
  FiCode,
  FiCheck,
  FiDownload,
  FiUserCheck,
  FiBriefcase,
  FiLayers,
  FiCornerDownRight,
  FiInfo,
  FiMessageSquare,
  FiSkipForward,
} from "react-icons/fi"

const AI_INTERVIEWERS = {
  technical: {
    name: "Alex",
    role: "AI Technical Interviewer",
    avatarBg: "bg-gradient-to-br from-indigo-600 to-blue-700",
    initial: "A",
  },
  behavioral: {
    name: "Sarah",
    role: "AI Behavioral & Leadership Interviewer",
    avatarBg: "bg-gradient-to-br from-purple-600 to-pink-700",
    initial: "S",
  },
  hr: {
    name: "David",
    role: "AI Talent & Culture Interviewer",
    avatarBg: "bg-gradient-to-br from-emerald-600 to-teal-700",
    initial: "D",
  },
  mixed: {
    name: "Elena",
    role: "AI Principal Hiring Manager",
    avatarBg: "bg-gradient-to-br from-slate-800 to-indigo-900",
    initial: "E",
  },
}

const INTERVIEW_TRACKS = [
  {
    type: "technical",
    title: "Technical Mock Interview",
    description: "System architecture, core language fundamentals, error debugging, and engineering trade-offs.",
    badge: "Core Technical",
    icon: FiCode,
    focus: "Concepts, debugging & scalable architecture",
    topics: ["System Design", "Concurrency", "Database Optimization", "API Design", "Error Handling"],
  },
  {
    type: "behavioral",
    title: "Behavioral & STAR Method",
    description: "Leadership dynamics, teamwork collaboration, conflict resolution, and high-impact ownership.",
    badge: "STAR Method",
    icon: FiUserCheck,
    focus: "STAR framework & communication depth",
    topics: ["Conflict Resolution", "Cross-Functional Collaboration", "Failure & Recovery", "Leadership"],
  },
  {
    type: "hr",
    title: "HR & Culture Alignment",
    description: "Career trajectory, compensation positioning, motivation, and organizational culture fit.",
    badge: "Culture & HR",
    icon: FiBriefcase,
    focus: "Motivation, culture fit & career vision",
    topics: ["Self Introduction", "Strengths & Weaknesses", "Career Goals", "Workplace Values"],
  },
  {
    type: "mixed",
    title: "Full Simulation",
    description: "Holistic end-to-end interview simulation blending technical depth with behavioral rigor.",
    badge: "Comprehensive",
    icon: FiLayers,
    focus: "Complete realistic hiring manager simulation",
    topics: ["Technical Deep-Dive", "Situational Judgment", "STAR Delivery", "Executive Presence"],
  },
]

const DIFFICULTY_LEVELS = [
  { id: "easy", label: "Beginner", description: "Foundational concepts" },
  { id: "medium", label: "Intermediate", description: "Production scenarios" },
  { id: "hard", label: "Advanced", description: "Architectural mastery" },
  { id: "adaptive", label: "Adaptive", description: "Calibrated to your history" },
]

const QUESTION_CATEGORIES = [
  {
    id: "technical",
    name: "Technical & System Architecture",
    icon: FiCode,
    description: "Evaluates conceptual clarity, technical accuracy, trade-off analysis, and system scalability.",
    criteria: ["Conceptual Depth", "Architectural Trade-Offs", "Production Edge Cases", "Concrete Examples"],
    sampleTopics: ["Distributed Systems", "Database Indexing", "Caching Strategies", "REST & GraphQL", "Microservices"],
  },
  {
    id: "behavioral",
    name: "Behavioral & STAR Method",
    icon: FiUserCheck,
    description: "Assesses how effectively you structure behavioral responses using the STAR method.",
    criteria: ["Situation Context", "Task Ownership", "Action Details", "Measurable Outcome & Metrics"],
    sampleTopics: ["Resolving Engineering Conflicts", "Managing Deadlines", "Leading Project Migrations", "Handling Outages"],
  },
  {
    id: "hr",
    name: "HR, Values & Culture Fit",
    icon: FiBriefcase,
    description: "Tests your professional storytelling, career direction, communication clarity, and values.",
    criteria: ["Clear Self-Intro", "Career Vision", "Team Motivation", "Culture Contribution"],
    sampleTopics: ["Self-Introduction Pitch", "Greatest Professional Achievement", "Navigating Disagreements", "Salary Alignment"],
  },
  {
    id: "mixed",
    name: "Coding & Problem Solving",
    icon: FiLayers,
    description: "Tests algorithmic reasoning, time/space complexity analysis, and defensive problem formulation.",
    criteria: ["Algorithmic Logic", "Time & Space Complexity", "Edge Case Verification", "Code Modularity"],
    sampleTopics: ["Data Structures", "Dynamic Programming", "Graph Traversal", "System Concurrency"],
  },
]

function InterviewPrepPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryRole = searchParams.get("role")
  const queryCompany = searchParams.get("company")
  const queryJobId = searchParams.get("jobId")

  const { career } = useCareerAgent()

  // Strict priority: query param -> active profile target -> career goal -> default
  const resolvedTargetRole =
    queryRole ||
    career?.targetRole ||
    career?.career?.profile?.targetRole ||
    career?.career?.profile?.careerGoal ||
    career?.career?.evidence?.targetRole ||
    "Full Stack Software Engineer"

  const roleSource = queryRole
    ? "Custom Selection"
    : career?.targetRole || career?.career?.profile?.targetRole
    ? "Profile Target"
    : resolvedTargetRole
    ? "Career Goal"
    : "Default Target"

  // Setup state
  const [selectedTrack, setSelectedTrack] = useState(INTERVIEW_TRACKS[0])
  const [customRoleOverride, setCustomRoleOverride] = useState(queryRole || null)
  const customRole = customRoleOverride || resolvedTargetRole
  const [targetCompany, setTargetCompany] = useState(queryCompany || "All")
  const [difficulty, setDifficulty] = useState("adaptive")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Remote stats data
  const [performanceData, setPerformanceData] = useState(null)
  const [historyList, setHistoryList] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)

  // Active session conversational state machine:
  // null | "INTRO" | "QUESTION" | "PROCESSING" | "FOLLOW_UP" | "CLOSING" | "EVALUATION"
  const [activeSession, setActiveSession] = useState(null)
  const [sessionState, setSessionState] = useState(null)
  const [resumableSession, setResumableSession] = useState(null)
  const [currentQIndex, setCurrentQIndex] = useState(0)
  const [currentAnswer, setCurrentAnswer] = useState("")
  const [followUpAnswer, setFollowUpAnswer] = useState("")
  const [sessionAnswers, setSessionAnswers] = useState([])
  const [evaluationResult, setEvaluationResult] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Follow-up dynamic probing state
  const [activeFollowUp, setActiveFollowUp] = useState(null)
  const [followUpLoading, setFollowUpLoading] = useState(false)

  // Past session inspection modal state
  const [selectedHistorySession, setSelectedHistorySession] = useState(null)

  // Timer state (seconds)
  const [timeLeft, setTimeLeft] = useState(180)

  // Voice recording state
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef(null)

  // Strategic interview context & conversation transcript (Sections 1, 12, 14)
  const [conversationTranscript, setConversationTranscript] = useState([])
  const [interviewStrategyState, setInterviewStrategyState] = useState(null)
  const [latestAcknowledgement, setLatestAcknowledgement] = useState("")
  const transcriptEndRef = useRef(null)

  useEffect(() => {
    if (transcriptEndRef.current && typeof transcriptEndRef.current.scrollIntoView === "function") {
      transcriptEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [conversationTranscript, sessionState])

  // Active interviewer identity
  const currentInterviewer =
    AI_INTERVIEWERS[activeSession?.type || selectedTrack?.type || "technical"] ||
    AI_INTERVIEWERS.technical

  // Check for active in-progress session on mount for refresh resilience
  useEffect(() => {
    let activeMounted = true

    async function checkActive() {
      try {
        const active = await interviewService.getActiveSession()
        if (activeMounted && active && active.status === "in_progress" && !active.evaluation?.overallScore) {
          setResumableSession(active)
        }
      } catch {
        // Safe fallback
      }
    }

    checkActive()

    return () => {
      activeMounted = false
    }
  }, [])

  // Load performance metrics and history
  useEffect(() => {
    let mounted = true

    async function loadStats() {
      try {
        const [perf, hist] = await Promise.allSettled([
          interviewService.getPerformance({ targetRole: customRole || resolvedTargetRole }),
          interviewService.getHistory({ targetRole: customRole || resolvedTargetRole, limit: 10 }),
        ])
        if (mounted) {
          if (perf.status === "fulfilled") setPerformanceData(perf.value)
          if (hist.status === "fulfilled") setHistoryList(Array.isArray(hist.value) ? hist.value : [])
        }
      } catch (err) {
        console.warn("Failed to load interview stats:", err)
      }
    }

    loadStats()

    return () => {
      mounted = false
    }
  }, [refreshKey, customRole, resolvedTargetRole])

  // Question countdown timer (only counts down while candidate is actively on QUESTION or FOLLOW_UP)
  useEffect(() => {
    if (!activeSession || (sessionState !== "QUESTION" && sessionState !== "FOLLOW_UP")) return

    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)

    return () => clearInterval(timer)
  }, [activeSession, sessionState, currentQIndex])

  const getInterviewerIntro = (session) => {
    const role = session?.targetRole || customRole || "Full Stack Software Engineer"
    const company = session?.company || targetCompany
    const diff = session?.difficulty || difficulty

    const companyPhrase = company && company !== "All"
      ? ` tailored toward the ${role} role at ${company}`
      : ` for the ${role} position`

    const diffPhrase = diff === "adaptive"
      ? "with adaptive difficulty that calibrates dynamically to your answers"
      : `at the ${diff} difficulty level`

    return `Hi, I'm ${currentInterviewer.name}, your ${currentInterviewer.role} from CareerForge AI. Welcome to today's interview simulation${companyPhrase}.

I will be conducting a structured ${selectedTrack.title.toLowerCase()} covering core technical knowledge, problem-solving reasoning, communication depth, and practical trade-offs (${diffPhrase}).

I'll present one question at a time and may follow up based on your answers to explore your depth. Take your time, structure your responses clearly, and speak or write naturally.

When you're ready, click "Start Interview" to begin.`
  }

  const handleResumeSession = (session) => {
    setActiveSession(session)
    setResumableSession(null)
    const answers = Array.isArray(session.answers) ? session.answers : []
    setSessionAnswers(answers)
    const nextIdx = Math.min(answers.length, (session.questions?.length || 1) - 1)
    setCurrentQIndex(nextIdx)
    const qLimit = session.questions?.[nextIdx]?.timeLimitSeconds || 180
    setTimeLeft(qLimit)

    // Reconstruct transcript from saved turns
    const resumedTranscript = []
    answers.forEach((ans, idx) => {
      const q = session.questions?.[idx]
      if (q) {
        resumedTranscript.push({
          id: `resumed-q-${idx}`,
          speaker: "interviewer",
          name: currentInterviewer.name,
          role: currentInterviewer.role,
          avatarBg: currentInterviewer.avatarBg,
          initial: currentInterviewer.initial,
          text: q.question,
          tag: idx === 0 ? "Opening Question" : `Question ${idx + 1}`,
          category: q.category,
        })
      }
      resumedTranscript.push({
        id: `resumed-a-${idx}`,
        speaker: "candidate",
        name: "You",
        text: ans.answer,
        tag: `Answer ${idx + 1}`,
      })
    })

    const currentQ = session.questions?.[nextIdx]
    if (currentQ && answers.length === nextIdx) {
      resumedTranscript.push({
        id: `resumed-q-${nextIdx}`,
        speaker: "interviewer",
        name: currentInterviewer.name,
        role: currentInterviewer.role,
        avatarBg: currentInterviewer.avatarBg,
        initial: currentInterviewer.initial,
        text: currentQ.question,
        tag: nextIdx === 0 ? "Opening Question" : `Question ${nextIdx + 1}`,
        category: currentQ.category,
      })
    }
    setConversationTranscript(resumedTranscript)
    setSessionState("QUESTION")
  }

  const handleDismissResume = () => {
    setResumableSession(null)
  }

  const handleStartInterview = async () => {
    try {
      setLoading(true)
      setError(null)
      setEvaluationResult(null)
      setSessionAnswers([])
      setCurrentQIndex(0)
      setCurrentAnswer("")
      setFollowUpAnswer("")
      setActiveFollowUp(null)
      setConversationTranscript([])
      setLatestAcknowledgement("")

      const strategicPlan = buildStrategicQuestions({
        track: selectedTrack.type,
        targetRole: customRole.trim() || resolvedTargetRole,
        company: targetCompany === "All" ? "" : targetCompany,
        count: 4,
      })

      const session = await interviewService.createSession({
        type: selectedTrack.type,
        targetRole: customRole.trim() || resolvedTargetRole,
        company: targetCompany === "All" ? "" : targetCompany,
        difficulty: difficulty === "adaptive" ? undefined : difficulty,
        count: 4,
        questions: strategicPlan,
        jobId: queryJobId || "",
      })

      if (session?.sessionId && Array.isArray(session.questions) && session.questions.length > 0) {
        await interviewService.startSession(session.sessionId)
        setActiveSession(session)

        const stratContext = createInterviewContext({
          candidate: "Candidate",
          targetRole: customRole.trim() || resolvedTargetRole,
          targetCompany: targetCompany === "All" ? "" : targetCompany,
          track: selectedTrack.type,
          difficulty: difficulty,
          questions: session.questions,
        })
        setInterviewStrategyState(stratContext)

        const firstLimit = session.questions[0]?.timeLimitSeconds || 180
        setTimeLeft(firstLimit)
        setSessionState("INTRO")
      } else {
        throw new Error("Could not initialize questions for this interview track.")
      }
    } catch (err) {
      console.error(err)
      setError(err?.response?.data?.message || err.message || "Failed to start interview. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleBeginQuestions = () => {
    setSessionState("QUESTION")
    const firstQ = activeSession?.questions?.[0]
    const firstLimit = firstQ?.timeLimitSeconds || 180
    setTimeLeft(firstLimit)
  }

  const handleRequestFollowUp = async () => {
    if (!currentAnswer.trim() || !activeSession || followUpLoading) return
    try {
      setFollowUpLoading(true)
      const currentQ = activeSession.questions[currentQIndex]
      const fu = await interviewService.generateFollowUp(activeSession.sessionId, {
        questionId: currentQ.questionId,
        answer: currentAnswer.trim(),
      })
      if (fu && fu.question) {
        const acknowledgement = getNaturalAcknowledgement({
          isFollowUp: true,
          turnIndex: currentQIndex,
          lastAck: latestAcknowledgement,
        })
        setLatestAcknowledgement(acknowledgement)

        setActiveFollowUp({
          ...fu,
          acknowledgement,
        })
        setSessionState("FOLLOW_UP")
      }
    } catch (err) {
      console.warn("Could not generate follow-up:", err)
    } finally {
      setFollowUpLoading(false)
    }
  }

  const advanceToNextOrClosing = async (answersToEvaluate, topics = [], baseTranscript = conversationTranscript) => {
    if (currentQIndex + 1 < activeSession.questions.length) {
      const nextIdx = currentQIndex + 1
      const nextRawQ = activeSession.questions[nextIdx]

      // Natural acknowledgment when transitioning to next topic
      const transitionAck = getNaturalAcknowledgement({
        isFollowUp: false,
        turnIndex: nextIdx,
        lastAck: latestAcknowledgement,
      })
      setLatestAcknowledgement(transitionAck)

      // Answer-driven contextualization: connect previous answers if candidate mentioned tech
      const contextualizedText = contextualizeNextQuestion({
        baseQuestion: nextRawQ.question,
        topicsCovered: topics,
        questionIndex: nextIdx,
      })

      const updatedQuestions = [...activeSession.questions]
      updatedQuestions[nextIdx] = {
        ...nextRawQ,
        question: contextualizedText,
        transitionAck,
      }
      setActiveSession((prev) => ({
        ...prev,
        questions: updatedQuestions,
      }))

      setTimeLeft(nextRawQ?.timeLimitSeconds || 180)
      setCurrentQIndex(nextIdx)
      setCurrentAnswer("")
      setFollowUpAnswer("")
      setActiveFollowUp(null)
      setSessionState("QUESTION")
      setConversationTranscript(baseTranscript)
    } else {
      // All questions completed!
      setSessionState("CLOSING")

      const closingMessage =
        "Thanks for completing the interview. Your responses have been recorded. Let's review your performance."

      setConversationTranscript([
        ...baseTranscript,
        {
          id: "turn-closing",
          speaker: "interviewer",
          name: currentInterviewer.name,
          role: currentInterviewer.role,
          avatarBg: currentInterviewer.avatarBg,
          initial: currentInterviewer.initial,
          text: closingMessage,
          tag: "Closing Remarks",
        },
      ])

      try {
        const completed = await interviewService.completeSession(
          activeSession.sessionId,
          answersToEvaluate
        )
        setEvaluationResult(completed)
        setSessionState("EVALUATION")
        setRefreshKey((k) => k + 1)
      } catch (err) {
        setError(err?.response?.data?.message || err.message || "Interview evaluation synthesis failed.")
        setSessionState("QUESTION")
      }
    }
  }

  const handleSubmitAnswer = async () => {
    if (!currentAnswer.trim() || isSubmitting || !activeSession) return

    const answerText = currentAnswer.trim()

    try {
      setIsSubmitting(true)
      setSessionState("PROCESSING")

      const currentQ = activeSession.questions[currentQIndex]
      const turnAnswer = {
        questionId: currentQ.questionId || `q_${currentQIndex + 1}`,
        answer: answerText,
        answered: true,
        timeTakenSeconds: Math.max(1, (currentQ.timeLimitSeconds || 180) - timeLeft),
      }

      const updatedAnswers = [
        ...sessionAnswers.filter((a) => a.questionId !== turnAnswer.questionId),
        turnAnswer,
      ]
      setSessionAnswers(updatedAnswers)

      // 1. Extract topics from candidate's answer for answer-driven questioning
      const detectedTopics = extractCandidateTopics(answerText)
      const mergedTopics = Array.from(
        new Set([...(interviewStrategyState?.topicsCovered || []), ...detectedTopics])
      )

      // 2. Append completed question and candidate answer turn to transcript
      const qTurn = {
        id: `turn-q-${currentQIndex}`,
        speaker: "interviewer",
        name: currentInterviewer.name,
        role: currentInterviewer.role,
        avatarBg: currentInterviewer.avatarBg,
        initial: currentInterviewer.initial,
        text: currentQ.question,
        tag: currentQIndex === 0 ? "Opening Question" : `Question ${currentQIndex + 1}`,
        category: currentQ.category,
      }
      const candidateTurn = {
        id: `turn-a-${currentQIndex}`,
        speaker: "candidate",
        name: "You",
        text: answerText,
        tag: `Answer ${currentQIndex + 1}`,
        wordCount: answerText.split(/\s+/).filter(Boolean).length,
      }
      const updatedTranscript = [...conversationTranscript, qTurn, candidateTurn]
      setConversationTranscript(updatedTranscript)

      // 3. Auto-save intermediate turn
      try {
        await interviewService.submitTurn(activeSession.sessionId, updatedAnswers)
      } catch (persistErr) {
        console.warn("Turn auto-save warning:", persistErr)
      }

      // 4. Check if follow-up probe should be triggered (max 1 follow-up per question)
      const wordCount = answerText.split(/\s+/).filter(Boolean).length
      let followUpGenerated = false

      if (!activeFollowUp && wordCount >= 10 && currentQIndex < 2) {
        try {
          const fu = await interviewService.generateFollowUp(activeSession.sessionId, {
            questionId: currentQ.questionId,
            answer: answerText,
          })
          if (fu && fu.question) {
            const acknowledgement = getNaturalAcknowledgement({
              isFollowUp: true,
              turnIndex: currentQIndex,
              lastAck: latestAcknowledgement,
            })
            setLatestAcknowledgement(acknowledgement)

            const fullFollowUpObj = {
              ...fu,
              acknowledgement,
            }
            setActiveFollowUp(fullFollowUpObj)
            setSessionState("FOLLOW_UP")
            followUpGenerated = true
          }
        } catch (fuErr) {
          console.warn("Dynamic follow-up non-blocking fallback:", fuErr)
        }
      }

      // Update strategy state
      setInterviewStrategyState((prev) => ({
        ...(prev || {}),
        topicsCovered: mergedTopics,
        answers: updatedAnswers,
        questionIndex: currentQIndex,
      }))

      if (!followUpGenerated) {
        await advanceToNextOrClosing(updatedAnswers, mergedTopics, updatedTranscript)
      }
    } catch (err) {
      console.error(err)
      setError(err?.response?.data?.message || err.message || "Failed to submit answer.")
      setSessionState("QUESTION")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmitFollowUp = async () => {
    if (!followUpAnswer.trim() || isSubmitting || !activeSession) return

    const fuText = followUpAnswer.trim()

    try {
      setIsSubmitting(true)
      setSessionState("PROCESSING")

      const currentQ = activeSession.questions[currentQIndex]
      const existing = sessionAnswers.find((a) => a.questionId === currentQ.questionId)
      const combinedAnswerText = `${existing?.answer || currentAnswer}\n\n[Follow-up Response]: ${fuText}`

      const updatedTurn = {
        ...existing,
        questionId: currentQ.questionId,
        answer: combinedAnswerText,
        answered: true,
      }

      const updatedAnswers = [
        ...sessionAnswers.filter((a) => a.questionId !== currentQ.questionId),
        updatedTurn,
      ]
      setSessionAnswers(updatedAnswers)

      // Extract any additional topics from follow-up
      const fuTopics = extractCandidateTopics(fuText)
      const mergedTopics = Array.from(
        new Set([...(interviewStrategyState?.topicsCovered || []), ...fuTopics])
      )

      // Add follow-up probe and answer turns to transcript
      const fuQTurn = {
        id: `turn-fu-q-${currentQIndex}`,
        speaker: "interviewer",
        name: currentInterviewer.name,
        role: currentInterviewer.role,
        avatarBg: currentInterviewer.avatarBg,
        initial: currentInterviewer.initial,
        text: `${activeFollowUp?.acknowledgement ? activeFollowUp.acknowledgement + " " : ""}${activeFollowUp?.question || ""}`,
        tag: "Follow-Up Probe",
      }
      const candidateFuTurn = {
        id: `turn-fu-a-${currentQIndex}`,
        speaker: "candidate",
        name: "You",
        text: fuText,
        tag: "Follow-Up Response",
        wordCount: fuText.split(/\s+/).filter(Boolean).length,
      }
      const updatedTranscript = [...conversationTranscript, fuQTurn, candidateFuTurn]
      setConversationTranscript(updatedTranscript)

      setFollowUpAnswer("")
      setActiveFollowUp(null)

      try {
        await interviewService.submitTurn(activeSession.sessionId, updatedAnswers)
      } catch (persistErr) {
        console.warn("Follow-up turn auto-save warning:", persistErr)
      }

      await advanceToNextOrClosing(updatedAnswers, mergedTopics, updatedTranscript)
    } catch (err) {
      console.error(err)
      setError(err?.response?.data?.message || err.message || "Failed to submit follow-up response.")
      setSessionState("FOLLOW_UP")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSkipFollowUp = async () => {
    if (isSubmitting || !activeSession) return
    setIsSubmitting(true)
    setSessionState("PROCESSING")

    const fuQTurn = {
      id: `turn-fu-q-${currentQIndex}`,
      speaker: "interviewer",
      name: currentInterviewer.name,
      role: currentInterviewer.role,
      avatarBg: currentInterviewer.avatarBg,
      initial: currentInterviewer.initial,
      text: `${activeFollowUp?.acknowledgement ? activeFollowUp.acknowledgement + " " : ""}${activeFollowUp?.question || ""}`,
      tag: "Follow-Up Probe",
    }
    const candidateSkipTurn = {
      id: `turn-fu-skip-${currentQIndex}`,
      speaker: "candidate",
      name: "You",
      text: "[Skipped follow-up probe]",
      tag: "Skipped Probe",
    }
    const updatedTranscript = [...conversationTranscript, fuQTurn, candidateSkipTurn]
    setConversationTranscript(updatedTranscript)

    setActiveFollowUp(null)
    setFollowUpAnswer("")
    await advanceToNextOrClosing(
      sessionAnswers,
      interviewStrategyState?.topicsCovered || [],
      updatedTranscript
    )
    setIsSubmitting(false)
  }

  const handleToggleListening = (targetField = "main") => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert("Voice input is supported in modern Chrome and Edge browsers.")
      return
    }

    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop()
      setIsListening(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = "en-US"
      recognition.continuous = false
      recognition.interimResults = false

      recognition.onstart = () => setIsListening(true)
      recognition.onend = () => setIsListening(false)
      recognition.onerror = () => setIsListening(false)
      recognition.onresult = (e) => {
        const transcript = e.results[0][0]?.transcript || ""
        if (targetField === "followup") {
          setFollowUpAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript))
        } else {
          setCurrentAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript))
        }
      }

      recognitionRef.current = recognition
      recognition.start()
    } catch (err) {
      console.warn("Speech recognition error:", err)
      setIsListening(false)
    }
  }

  const handleSpeak = (text) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1.0
    utterance.pitch = 1.0
    window.speechSynthesis.speak(utterance)
  }

  const handleCancelInterview = () => {
    if (window.confirm("Are you sure you want to exit? Your answered questions will be saved so you can resume later.")) {
      setActiveSession(null)
      setSessionState(null)
      setEvaluationResult(null)
      setSessionAnswers([])
      setCurrentQIndex(0)
      setCurrentAnswer("")
      setFollowUpAnswer("")
      setActiveFollowUp(null)
    }
  }

  const handleViewHistorySession = async (sessionId) => {
    try {
      const detail = await interviewService.getSession(sessionId)
      setSelectedHistorySession(detail)
    } catch (err) {
      console.warn("Failed to load past session details:", err)
    }
  }

  const exportEvaluationPDF = (sessionData) => {
    try {
      const doc = new jsPDF()
      const ev = sessionData.evaluation || sessionData
      let y = 20

      doc.setFontSize(18)
      doc.setFont("helvetica", "bold")
      doc.text("CareerForge AI - Interview Evaluation Report", 20, y)
      y += 10

      doc.setFontSize(11)
      doc.setFont("helvetica", "normal")
      doc.text(`Target Role: ${sessionData.targetRole || customRole}`, 20, y)
      y += 6
      doc.text(`Interview Track: ${(sessionData.type || "Technical").toUpperCase()}`, 20, y)
      y += 6
      doc.text(`Overall Score: ${ev.overallScore != null ? `${ev.overallScore}%` : "N/A"}`, 20, y)
      y += 12

      doc.setFont("helvetica", "bold")
      doc.text("Dimension Scores:", 20, y)
      y += 6
      doc.setFont("helvetica", "normal")
      doc.text(`• Technical Score: ${ev.technicalScore ?? "N/A"}%`, 25, y)
      y += 5
      doc.text(`• Communication Score: ${ev.communicationScore ?? "N/A"}%`, 25, y)
      y += 5
      doc.text(`• Problem Solving: ${ev.problemSolvingScore ?? "N/A"}%`, 25, y)
      y += 5
      doc.text(`• Relevance Score: ${ev.relevanceScore ?? "N/A"}%`, 25, y)
      y += 10

      if (ev.summary) {
        doc.setFont("helvetica", "bold")
        doc.text("Executive Summary:", 20, y)
        y += 6
        doc.setFont("helvetica", "normal")
        const splitSummary = doc.splitTextToSize(ev.summary, 170)
        doc.text(splitSummary, 20, y)
        y += splitSummary.length * 5 + 6
      }

      if (Array.isArray(ev.strengths) && ev.strengths.length > 0) {
        doc.setFont("helvetica", "bold")
        doc.text("Verified Strengths:", 20, y)
        y += 6
        doc.setFont("helvetica", "normal")
        ev.strengths.forEach((st) => {
          doc.text(`✓ ${st}`, 25, y)
          y += 5
        })
        y += 6
      }

      if (Array.isArray(ev.weakAreas) && ev.weakAreas.length > 0) {
        doc.setFont("helvetica", "bold")
        doc.text("Development Opportunities:", 20, y)
        y += 6
        doc.setFont("helvetica", "normal")
        ev.weakAreas.forEach((wa) => {
          doc.text(`△ ${wa}`, 25, y)
          y += 5
        })
        y += 6
      }

      doc.save(`Interview_Evaluation_${(sessionData.targetRole || "Interview").replace(/\s+/g, "_")}.pdf`)
    } catch (err) {
      console.warn("Could not generate PDF:", err)
    }
  }

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s < 10 ? "0" : ""}${s}`
  }

  // Calculated overall metrics
  const avgOverall =
    performanceData?.overall ??
    (historyList.length > 0
      ? Math.round(
          historyList
            .map((h) => h.overallScore || h.evaluation?.overallScore)
            .filter((v) => typeof v === "number")
            .reduce((a, b, _, arr) => a + b / arr.length, 0)
        ) || null
      : null)

  const dimensions = performanceData?.dimensions || {}
  const totalSessions = performanceData?.sessions ?? historyList.length
  const trend = performanceData?.trend

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      {/* 1. HEADER */}
      <PageHeader
        eyebrow="AI INTERVIEW PRACTICE"
        title="Interview Preparation"
        badge="Calibrated Simulation"
        description="Prepare, practice, and evaluate your interview performance with realistic AI simulations, voice-enabled questions, and verified multi-dimensional analytics."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
              <FiTarget className="text-indigo-600" /> Target: {customRole}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
              <FiAward className="text-indigo-600" /> {totalSessions} Sessions Completed
            </span>
          </div>
        }
      />

      {/* RESUMABLE IN-PROGRESS SESSION ALERT */}
      {resumableSession && !activeSession && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/40 p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white text-lg shrink-0">
              <FiClock />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300 block">
                In-Progress Session Detected
              </span>
              <p className="text-sm font-semibold text-white">
                You have an unfinished {resumableSession.type} interview for {resumableSession.targetRole || "your target role"} ({resumableSession.answers?.length || 0}/{resumableSession.questions?.length || 4} questions answered).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-white border-white/30 hover:bg-white/10"
              onClick={handleDismissResume}
            >
              Discard
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleResumeSession(resumableSession)}
            >
              Resume Interview <FiArrowRight className="ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* ERROR BANNER */}
      {error && (
        <Alert
          tone="rose"
          title="Interview Service Notice"
          message={error}
        />
      )}

      {/* 2. ACTIVE INTERVIEW EXPERIENCE (VISUAL CENTERPIECE WHEN ACTIVE) */}
      {activeSession ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-6 lg:p-8 shadow-sm space-y-6">
          {sessionState === "EVALUATION" && evaluationResult ? (
            /* ============================================================ */
            /* 2A. POST-INTERVIEW EVALUATION REPORT                         */
            /* ============================================================ */
            <div className="space-y-8">
              {/* Header with Title and PDF Export */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Comprehensive Evaluation
                  </span>
                  <h2 className="text-2xl lg:text-3xl font-black text-slate-900 mt-1">
                    Interview Evaluation Report
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Role: <strong className="text-slate-800">{activeSession.targetRole}</strong> • Track: <strong className="text-slate-800 capitalize">{activeSession.type}</strong> • Difficulty: <strong className="text-slate-800 capitalize">{activeSession.difficulty}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => exportEvaluationPDF(evaluationResult)}
                  >
                    <FiDownload className="mr-1.5" /> Export PDF
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleStartInterview}
                  >
                    <FiRotateCcw className="mr-1.5" /> Retake Mock
                  </Button>
                </div>
              </div>

              {/* Score Grid: Overall + 4 Dimensions */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="rounded-2xl bg-slate-950 text-white p-4 text-center col-span-2 md:col-span-1 shadow-sm flex flex-col justify-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Overall Score
                  </span>
                  <p className="text-3xl lg:text-4xl font-black text-indigo-400 mt-1">
                    {evaluationResult.evaluation?.overallScore ?? evaluationResult.overallScore ?? "—"}%
                  </p>
                  <span className="text-[10px] font-semibold text-emerald-400 mt-0.5">
                    {Number(evaluationResult.evaluation?.overallScore ?? evaluationResult.overallScore) >= 80 ? "Strong Candidate" : "Competent Baseline"}
                  </span>
                </div>

                <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3.5 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Technical
                  </span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {evaluationResult.evaluation?.technicalScore != null ? `${evaluationResult.evaluation.technicalScore}%` : "—"}
                  </p>
                  <ProgressBar
                    value={evaluationResult.evaluation?.technicalScore || 0}
                    color="indigo"
                    size="sm"
                    className="mt-2"
                  />
                </div>

                <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3.5 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Communication
                  </span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {evaluationResult.evaluation?.communicationScore != null ? `${evaluationResult.evaluation.communicationScore}%` : "—"}
                  </p>
                  <ProgressBar
                    value={evaluationResult.evaluation?.communicationScore || 0}
                    color="emerald"
                    size="sm"
                    className="mt-2"
                  />
                </div>

                <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3.5 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Problem Solving
                  </span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {evaluationResult.evaluation?.problemSolvingScore != null ? `${evaluationResult.evaluation.problemSolvingScore}%` : "—"}
                  </p>
                  <ProgressBar
                    value={evaluationResult.evaluation?.problemSolvingScore || 0}
                    color="indigo"
                    size="sm"
                    className="mt-2"
                  />
                </div>

                <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3.5 text-center col-span-2 md:col-span-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Relevance
                  </span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {evaluationResult.evaluation?.relevanceScore != null ? `${evaluationResult.evaluation.relevanceScore}%` : "—"}
                  </p>
                  <ProgressBar
                    value={evaluationResult.evaluation?.relevanceScore || 0}
                    color="emerald"
                    size="sm"
                    className="mt-2"
                  />
                </div>
              </div>

              {/* Evaluation Summary */}
              {evaluationResult.evaluation?.summary && (
                <div className="rounded-2xl bg-indigo-50/50 p-5 border border-indigo-100 text-xs md:text-sm text-slate-700 leading-relaxed space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950 uppercase tracking-wider">
                    <FiAward className="text-indigo-600" /> Executive Evaluation Summary
                  </div>
                  <p>{evaluationResult.evaluation.summary}</p>
                </div>
              )}

              {/* Communication & Delivery Insights */}
              {evaluationResult.evaluation?.communicationMetrics && (
                <div className="rounded-2xl bg-slate-50/70 border border-slate-200 p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <FiMic className="text-indigo-600" /> Verbal Delivery & Communication Metrics
                    </span>
                    <div className="flex items-center gap-2">
                      {evaluationResult.evaluation.communicationMetrics.fluencyScore != null && (
                        <Badge tone={evaluationResult.evaluation.communicationMetrics.fluencyScore >= 75 ? "emerald" : "indigo"}>
                          Fluency: {evaluationResult.evaluation.communicationMetrics.fluencyScore}%
                        </Badge>
                      )}
                      {evaluationResult.evaluation.communicationMetrics.clarityScore != null && (
                        <Badge tone={evaluationResult.evaluation.communicationMetrics.clarityScore >= 75 ? "emerald" : "indigo"}>
                          Clarity: {evaluationResult.evaluation.communicationMetrics.clarityScore}%
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">Filler Words Detected: </span>
                    {Array.isArray(evaluationResult.evaluation.communicationMetrics.fillerWords) && evaluationResult.evaluation.communicationMetrics.fillerWords.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {evaluationResult.evaluation.communicationMetrics.fillerWords.map((fw, fwi) => (
                          <span key={fwi} className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                            {fw}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-emerald-700 font-medium">None detected! Clear and concise verbal cadence.</span>
                    )}
                  </div>
                </div>
              )}

              {/* Strengths & Weak Areas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-5 space-y-2.5">
                  <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FiCheckCircle className="text-emerald-600 text-sm" /> Verified Strengths
                  </span>
                  <div className="space-y-2">
                    {Array.isArray(evaluationResult.evaluation?.strengths) && evaluationResult.evaluation.strengths.length > 0 ? (
                      evaluationResult.evaluation.strengths.map((st, i) => (
                        <div key={i} className="rounded-xl bg-white p-3 text-xs text-emerald-950 border border-emerald-200/70 shadow-2xs flex items-start gap-2">
                          <FiCheck className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{st}</span>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl bg-white p-3 text-xs text-slate-500 italic">
                        Consistent baseline maintained across technical domains.
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/30 p-5 space-y-2.5">
                  <span className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FiZap className="text-amber-600 text-sm" /> Development Opportunities
                  </span>
                  <div className="space-y-2">
                    {Array.isArray(evaluationResult.evaluation?.weakAreas) && evaluationResult.evaluation.weakAreas.length > 0 ? (
                      evaluationResult.evaluation.weakAreas.map((w, i) => (
                        <div key={i} className="rounded-xl bg-white p-3 text-xs text-amber-950 border border-amber-200/70 shadow-2xs flex items-start gap-2">
                          <FiCornerDownRight className="text-amber-600 shrink-0 mt-0.5" />
                          <span>{w}</span>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl bg-white p-3 text-xs text-slate-500 italic">
                        No critical deficiencies identified in this attempt.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Question-by-Question Review Breakdown */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Question-by-Question Diagnostic Review
                  </span>
                  <span className="text-xs text-slate-400 font-medium">
                    {activeSession.questions?.length || 4} Questions Evaluated
                  </span>
                </div>

                <div className="space-y-4">
                  {(activeSession.questions || []).map((q, idx) => {
                    const reviews = evaluationResult.evaluation?.questionReviews || evaluationResult.questionReviews || []
                    const review = reviews.find((r) => String(r.questionId) === String(q.questionId)) || reviews[idx]
                    const ans = (sessionAnswers || []).find((a) => String(a.questionId) === String(q.questionId)) || sessionAnswers[idx]

                    return (
                      <div key={q.questionId || idx} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-3.5 text-xs">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Question {idx + 1} • {q.category || "General"} • {q.difficulty || "medium"}
                            </span>
                            <h4 className="font-bold text-slate-900 mt-1 text-sm md:text-base leading-snug">
                              {q.question}
                            </h4>
                          </div>
                          {review?.score != null && (
                            <Badge tone={review.score >= 75 ? "emerald" : review.score >= 50 ? "indigo" : "amber"}>
                              {review.score}% Score
                            </Badge>
                          )}
                        </div>

                        {ans?.answer && (
                          <div className="rounded-xl bg-white p-3.5 border border-slate-200 text-slate-800">
                            <span className="font-bold text-slate-900 block mb-1 text-[11px] uppercase tracking-wider text-slate-500">
                              Candidate Response:
                            </span>
                            <p className="italic text-xs leading-relaxed text-slate-700 whitespace-pre-line">{ans.answer}</p>
                          </div>
                        )}

                        {review && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                            {review.whatWasGood && (
                              <div className="rounded-xl bg-emerald-50/80 p-3 border border-emerald-200 text-emerald-950 space-y-0.5">
                                <span className="font-bold block text-[11px]">✓ Strong Aspects:</span>
                                <p className="leading-relaxed">{review.whatWasGood}</p>
                              </div>
                            )}
                            {review.whatWasMissing && (
                              <div className="rounded-xl bg-amber-50/80 p-3 border border-amber-200 text-amber-950 space-y-0.5">
                                <span className="font-bold block text-[11px]">△ Areas to Deepen:</span>
                                <p className="leading-relaxed">{review.whatWasMissing}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {review?.starDetails && (
                          <div className="flex flex-wrap gap-2 text-[11px] font-semibold pt-1">
                            <span className={`px-2.5 py-1 rounded-lg border ${review.starDetails.hasSituation ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                              Situation: {review.starDetails.hasSituation ? "✓ Addressed" : "△ Missing"}
                            </span>
                            <span className={`px-2.5 py-1 rounded-lg border ${review.starDetails.hasAction ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                              Action: {review.starDetails.hasAction ? "✓ Addressed" : "△ Missing"}
                            </span>
                            <span className={`px-2.5 py-1 rounded-lg border ${review.starDetails.hasOutcome ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                              Result & Metric: {review.starDetails.hasOutcome ? "✓ Addressed" : "△ Missing"}
                            </span>
                          </div>
                        )}

                        {review?.idealAnswerOutline && (
                          <div className="rounded-xl bg-indigo-50/70 p-3.5 border border-indigo-100 text-xs text-indigo-950 space-y-1">
                            <span className="font-bold block uppercase tracking-wider text-[10px] text-indigo-700">
                              Ideal Response Framework:
                            </span>
                            <p className="leading-relaxed">{review.idealAnswerOutline}</p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Next Best Action Bridge */}
              <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-sm">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    Recommended Next Action
                  </span>
                  <h4 className="text-base font-bold text-white mt-1">
                    {evaluationResult.nextBestAction?.title || "Remediate Detected Skill Gaps"}
                  </h4>
                  <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
                    {evaluationResult.nextBestAction?.action || "Strengthen target competencies in Learning Hub and Practice Arena based on diagnostic evaluation."}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-white border-white/20 hover:bg-white/10"
                    onClick={() => {
                      const targetSkill = evaluationResult.evaluation?.weakAreas?.[0] || "";
                      setActiveSession(null)
                      setSessionState(null)
                      setEvaluationResult(null)
                      navigate(`/learning?role=${encodeURIComponent(activeSession.targetRole || customRole)}&skill=${encodeURIComponent(targetSkill)}`)
                    }}
                  >
                    <FiBookOpen className="mr-1.5" /> Learning Hub
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const targetSkill = evaluationResult.evaluation?.weakAreas?.[0] || "";
                      setActiveSession(null)
                      setSessionState(null)
                      setEvaluationResult(null)
                      navigate(`/practice?topic=${encodeURIComponent(targetSkill)}`)
                    }}
                  >
                    <FiAward className="mr-1.5" /> Practice Arena <FiArrowRight className="ml-1" />
                  </Button>
                </div>
              </div>

              {/* Bottom Return Button */}
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setActiveSession(null)
                    setSessionState(null)
                    setEvaluationResult(null)
                  }}
                >
                  Return to Interview Overview
                </Button>
              </div>
            </div>
          ) : (
            /* ============================================================ */
            /* 2B. CONVERSATIONAL SIMULATION ROOM (CENTERPIECE)             */
            /* ============================================================ */
            <div className="space-y-6">
              {/* Virtual Interviewer Cockpit Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`h-12 w-12 rounded-2xl ${currentInterviewer.avatarBg} text-white font-black text-xl flex items-center justify-center shadow-xs shrink-0`}>
                    {currentInterviewer.initial}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-base">{currentInterviewer.name}</h3>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        AI Interviewer
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> LIVE
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {activeSession.targetRole} {activeSession.company ? `• Tailored for ${activeSession.company}` : ""} • {currentInterviewer.role}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  {/* Timer */}
                  {sessionState !== "INTRO" && sessionState !== "CLOSING" && (
                    <div className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                      timeLeft < 30
                        ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
                        : "bg-slate-100 text-slate-700 border-slate-200"
                    }`}>
                      <FiClock className={timeLeft < 30 ? "text-rose-600" : "text-slate-500"} />
                      <span>Interview Time: {formatTimer(timeLeft)}</span>
                    </div>
                  )}

                  {/* Question Step Indicator */}
                  {sessionState !== "INTRO" && (
                    <Badge tone="indigo">
                      Question {currentQIndex + 1} of {activeSession.questions?.length || 4}
                    </Badge>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleCancelInterview}
                    className="text-slate-500 hover:text-rose-600"
                  >
                    Exit
                  </Button>
                </div>
              </div>

              {/* Connected Visual Progress Track */}
              {sessionState !== "INTRO" && (
                <div className="flex items-center justify-between gap-2 px-1 py-1">
                  {(activeSession.questions || []).map((q, idx) => {
                    const isCompleted = idx < currentQIndex
                    const isCurrent = idx === currentQIndex
                    return (
                      <div key={idx} className="flex-1 flex items-center gap-2">
                        <div className={`flex items-center justify-center h-6 w-6 rounded-full text-[11px] font-bold shrink-0 transition ${
                          isCompleted
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : isCurrent
                            ? "bg-indigo-600 text-white ring-4 ring-indigo-100 shadow-2xs"
                            : "bg-slate-100 text-slate-400 border border-slate-200"
                        }`}>
                          {isCompleted ? "✓" : idx + 1}
                        </div>
                        {idx < (activeSession.questions.length - 1) && (
                          <div className={`h-1 flex-1 rounded-full transition ${
                            isCompleted ? "bg-emerald-500" : "bg-slate-200"
                          }`} />
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* STATE 1: INTRODUCTION PHASE */}
              {sessionState === "INTRO" && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 lg:p-8 space-y-6">
                  <div className="flex items-start gap-4">
                    <div className={`h-14 w-14 rounded-2xl ${currentInterviewer.avatarBg} text-white font-black text-2xl flex items-center justify-center shadow-md shrink-0`}>
                      {currentInterviewer.initial}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xl font-bold text-slate-900">{currentInterviewer.name}</h3>
                        <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-semibold">
                          AI Interviewer
                        </span>
                        <span className="text-xs text-slate-500">• {currentInterviewer.role}</span>
                      </div>
                      <p className="text-xs text-slate-500 font-medium">
                        Track: {selectedTrack.title} • {difficulty.toUpperCase()} Difficulty
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs relative">
                    <div className="absolute -top-2 left-6 w-4 h-4 bg-white border-t border-l border-slate-200/80 rotate-45" />
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                      {getInterviewerIntro(activeSession)}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSpeak(getInterviewerIntro(activeSession))}
                    >
                      <FiVolume2 className="mr-1.5" /> Listen to Introduction
                    </Button>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleCancelInterview}
                      >
                        Exit Setup
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        onClick={handleBeginQuestions}
                      >
                        Start Interview <FiArrowRight className="ml-1.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* STATE 2: ACTIVE QUESTION STATE */}
              {sessionState === "QUESTION" && activeSession.questions?.[currentQIndex] && (
                <div className="space-y-6">
                  {/* Continuous Interview Transcript (Turns between Interviewer & Candidate) */}
                  {conversationTranscript.length > 0 && (
                    <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-4 sm:p-5 space-y-4 max-h-72 overflow-y-auto shadow-2xs">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <FiMessageSquare className="text-indigo-600" /> Continuous Interview Transcript
                        </span>
                        <span>{conversationTranscript.length} Dialogue Turns</span>
                      </div>
                      <div className="space-y-3">
                        {conversationTranscript.map((turn, tIdx) => {
                          const isCandidate = turn.speaker === "candidate"
                          return (
                            <div
                              key={turn.id || tIdx}
                              className={`flex gap-3 text-xs leading-relaxed ${
                                isCandidate ? "justify-end" : "justify-start"
                              }`}
                            >
                              {!isCandidate && (
                                <div
                                  className={`h-7 w-7 rounded-xl ${turn.avatarBg || currentInterviewer.avatarBg} text-white font-black text-xs flex items-center justify-center shrink-0 shadow-2xs mt-0.5`}
                                >
                                  {turn.initial || currentInterviewer.initial}
                                </div>
                              )}
                              <div
                                className={`rounded-2xl p-3.5 max-w-xl space-y-1 ${
                                  isCandidate
                                    ? "bg-slate-900 text-slate-100 shadow-xs ml-6"
                                    : "bg-white border border-slate-200/90 text-slate-800 shadow-2xs mr-6"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 pb-0.5">
                                  <span
                                    className={`font-bold text-[11px] ${
                                      isCandidate ? "text-indigo-300" : "text-slate-900"
                                    }`}
                                  >
                                    {isCandidate ? "You (Candidate)" : `${turn.name || currentInterviewer.name} (AI Interviewer)`}
                                  </span>
                                  {turn.tag && (
                                    <span
                                      className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${
                                        isCandidate
                                          ? "bg-slate-800 text-slate-300 border border-slate-700"
                                          : "bg-slate-100 text-slate-600 border border-slate-200"
                                      }`}
                                    >
                                      {turn.tag}
                                    </span>
                                  )}
                                </div>
                                <p className="whitespace-pre-line text-xs leading-relaxed">
                                  {turn.text}
                                </p>
                              </div>
                              {isCandidate && (
                                <div className="h-7 w-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                                  Y
                                </div>
                              )}
                            </div>
                          )
                        })}
                        <div ref={transcriptEndRef} />
                      </div>
                    </div>
                  )}

                  {/* Interviewer Question Box */}
                  <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xs relative">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`h-7 w-7 rounded-lg ${currentInterviewer.avatarBg} text-white text-xs font-bold flex items-center justify-center`}>
                          {currentInterviewer.initial}
                        </div>
                        <span className="text-xs font-bold text-slate-900">
                          {currentInterviewer.name} (AI Interviewer)
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200 uppercase tracking-wider">
                          {activeSession.questions[currentQIndex].category || activeSession.type}
                        </span>
                        {activeSession.questions[currentQIndex].isReview && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200">
                            Remediation Review
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const toSpeak = activeSession.questions[currentQIndex].transitionAck
                            ? `${activeSession.questions[currentQIndex].transitionAck} ${activeSession.questions[currentQIndex].question}`
                            : activeSession.questions[currentQIndex].question
                          handleSpeak(toSpeak)
                        }}
                        className="text-slate-500 hover:text-slate-800 transition text-xs flex items-center gap-1.5 font-semibold bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        <FiVolume2 /> Read Question
                      </button>
                    </div>

                    {activeSession.questions[currentQIndex].transitionAck && (
                      <p className="text-xs font-semibold text-indigo-700 italic">
                        "{activeSession.questions[currentQIndex].transitionAck}"
                      </p>
                    )}

                    <p className="text-lg md:text-xl font-bold leading-relaxed text-slate-900">
                      "{activeSession.questions[currentQIndex].question}"
                    </p>
                  </div>

                  {/* Candidate Response Workspace */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label htmlFor="candidate-answer-input" className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Your Verbal or Written Response:
                      </label>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-400 font-medium">
                          {currentAnswer.trim() ? currentAnswer.trim().split(/\s+/).filter(Boolean).length : 0} words
                        </span>
                        <Button
                          type="button"
                          variant={isListening ? "primary" : "outline"}
                          size="sm"
                          onClick={() => handleToggleListening("main")}
                          className={isListening ? "animate-pulse" : ""}
                          aria-label="Toggle microphone"
                          aria-pressed={isListening}
                        >
                          <FiMic /> {isListening ? "Listening…" : "Voice Answer"}
                        </Button>
                      </div>
                    </div>

                    <textarea
                      id="candidate-answer-input"
                      rows={6}
                      value={currentAnswer}
                      onChange={(e) => setCurrentAnswer(e.target.value)}
                      placeholder="Type or speak your structured answer here. State principles clearly, walk through trade-offs, and mention real production scenarios or STAR metrics..."
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition leading-relaxed"
                      disabled={isSubmitting}
                    />

                    <div className="flex items-center justify-between pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={handleRequestFollowUp}
                        disabled={!currentAnswer.trim() || followUpLoading || isSubmitting}
                        className="text-indigo-600 hover:text-indigo-800"
                      >
                        {followUpLoading ? "Formulating Follow-up…" : <><FiZap className="mr-1" /> Request Depth Probe</>}
                      </Button>

                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        onClick={handleSubmitAnswer}
                        disabled={!currentAnswer.trim() || isSubmitting}
                      >
                        {isSubmitting ? (
                          "Submitting…"
                        ) : currentQIndex + 1 === activeSession.questions?.length ? (
                          <>Submit & Finish <FiCheck className="ml-1.5" /></>
                        ) : (
                          <>Submit Answer <FiArrowRight className="ml-1.5" /></>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* STATE 3: INTERVIEWER PROCESSING STATE */}
              {sessionState === "PROCESSING" && (
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-10 text-center space-y-4">
                  <div className={`h-12 w-12 rounded-2xl ${currentInterviewer.avatarBg} text-white font-black text-xl flex items-center justify-center mx-auto shadow-sm`}>
                    {currentInterviewer.initial}
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-bold text-slate-900 text-base">{currentInterviewer.name} (AI Interviewer)</h4>
                    <p className="text-xs font-semibold text-slate-600">
                      Reviewing your response...
                    </p>
                  </div>
                  <div className="flex justify-center pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-indigo-700 font-semibold">
                      <span className="h-2 w-2 rounded-full bg-indigo-600 animate-bounce" />
                      <span className="h-2 w-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.2s]" />
                      <span className="h-2 w-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                </div>
              )}

              {/* STATE 4: DYNAMIC FOLLOW-UP STATE */}
              {sessionState === "FOLLOW_UP" && activeFollowUp && (
                <div className="space-y-6">
                  {/* Continuous Interview Transcript */}
                  {conversationTranscript.length > 0 && (
                    <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-4 sm:p-5 space-y-4 max-h-72 overflow-y-auto shadow-2xs">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <FiMessageSquare className="text-indigo-600" /> Continuous Interview Transcript
                        </span>
                        <span>{conversationTranscript.length} Dialogue Turns</span>
                      </div>
                      <div className="space-y-3">
                        {conversationTranscript.map((turn, tIdx) => {
                          const isCandidate = turn.speaker === "candidate"
                          return (
                            <div
                              key={turn.id || tIdx}
                              className={`flex gap-3 text-xs leading-relaxed ${
                                isCandidate ? "justify-end" : "justify-start"
                              }`}
                            >
                              {!isCandidate && (
                                <div
                                  className={`h-7 w-7 rounded-xl ${turn.avatarBg || currentInterviewer.avatarBg} text-white font-black text-xs flex items-center justify-center shrink-0 shadow-2xs mt-0.5`}
                                >
                                  {turn.initial || currentInterviewer.initial}
                                </div>
                              )}
                              <div
                                className={`rounded-2xl p-3.5 max-w-xl space-y-1 ${
                                  isCandidate
                                    ? "bg-slate-900 text-slate-100 shadow-xs ml-6"
                                    : "bg-white border border-slate-200/90 text-slate-800 shadow-2xs mr-6"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 pb-0.5">
                                  <span
                                    className={`font-bold text-[11px] ${
                                      isCandidate ? "text-indigo-300" : "text-slate-900"
                                    }`}
                                  >
                                    {isCandidate ? "You (Candidate)" : `${turn.name || currentInterviewer.name} (AI Interviewer)`}
                                  </span>
                                  {turn.tag && (
                                    <span
                                      className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${
                                        isCandidate
                                          ? "bg-slate-800 text-slate-300 border border-slate-700"
                                          : "bg-slate-100 text-slate-600 border border-slate-200"
                                      }`}
                                    >
                                      {turn.tag}
                                    </span>
                                  )}
                                </div>
                                <p className="whitespace-pre-line text-xs leading-relaxed">
                                  {turn.text}
                                </p>
                              </div>
                              {isCandidate && (
                                <div className="h-7 w-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                                  Y
                                </div>
                              )}
                            </div>
                          )
                        })}
                        <div ref={transcriptEndRef} />
                      </div>
                    </div>
                  )}

                  {/* Context of Initial Answer */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Question {currentQIndex + 1}: {activeSession.questions[currentQIndex]?.question}
                    </span>
                    <p className="text-slate-600 italic line-clamp-2">
                      Your answer: "{currentAnswer}"
                    </p>
                  </div>

                  {/* Interviewer Follow-up Speech Bubble */}
                  <div className="rounded-2xl bg-white border border-indigo-200 p-6 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`h-7 w-7 rounded-lg ${currentInterviewer.avatarBg} text-white text-xs font-bold flex items-center justify-center`}>
                          {currentInterviewer.initial}
                        </div>
                        <span className="text-xs font-bold text-slate-900">
                          {currentInterviewer.name} (AI Interviewer)
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                          Follow-Up Probe
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const toSpeak = activeFollowUp.acknowledgement
                            ? `${activeFollowUp.acknowledgement} ${activeFollowUp.question}`
                            : activeFollowUp.question
                          handleSpeak(toSpeak)
                        }}
                        className="text-slate-500 hover:text-slate-800 text-xs flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <FiVolume2 /> Read Aloud
                      </button>
                    </div>

                    {activeFollowUp.acknowledgement && (
                      <p className="text-xs font-semibold text-indigo-700 italic">
                        "{activeFollowUp.acknowledgement}"
                      </p>
                    )}

                    <p className="text-base md:text-lg font-bold text-slate-900 leading-relaxed">
                      "{activeFollowUp.question}"
                    </p>
                  </div>

                  {/* Candidate Follow-up Response Box */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label htmlFor="followup-answer-input" className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Your Follow-Up Explanation:
                      </label>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-400 font-medium">
                          {followUpAnswer.trim() ? followUpAnswer.trim().split(/\s+/).filter(Boolean).length : 0} words
                        </span>
                        <Button
                          type="button"
                          variant={isListening ? "primary" : "outline"}
                          size="sm"
                          onClick={() => handleToggleListening("followup")}
                          className={isListening ? "animate-pulse" : ""}
                        >
                          <FiMic /> {isListening ? "Listening…" : "Voice Answer"}
                        </Button>
                      </div>
                    </div>

                    <textarea
                      id="followup-answer-input"
                      rows={4}
                      value={followUpAnswer}
                      onChange={(e) => setFollowUpAnswer(e.target.value)}
                      placeholder="Elaborate on the specific trade-offs, metrics, or technical nuances requested in the follow-up..."
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition leading-relaxed"
                      disabled={isSubmitting}
                    />

                    <div className="flex items-center justify-between pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleSkipFollowUp}
                        disabled={isSubmitting}
                      >
                        <FiSkipForward className="mr-1" /> Skip Follow-Up & Proceed &rarr;
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        onClick={handleSubmitFollowUp}
                        disabled={!followUpAnswer.trim() || isSubmitting}
                      >
                        {isSubmitting ? "Processing Response…" : "Submit Follow-Up Response"} <FiArrowRight className="ml-1.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* STATE 5: CLOSING STATE */}
              {sessionState === "CLOSING" && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-10 text-center space-y-5">
                  <div className={`h-16 w-16 rounded-2xl ${currentInterviewer.avatarBg} text-white font-black text-3xl flex items-center justify-center mx-auto shadow-md`}>
                    {currentInterviewer.initial}
                  </div>
                  <div className="space-y-2 max-w-lg mx-auto">
                    <h3 className="text-xl font-bold text-slate-900">{currentInterviewer.name} (AI Interviewer)</h3>
                    <p className="text-sm text-slate-700 leading-relaxed font-medium">
                      "Thanks for completing the interview. Your responses have been recorded. Let's review your performance."
                    </p>
                  </div>
                  <div className="flex justify-center pt-2">
                    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-800">
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-600 animate-ping" />
                      Synthesizing Server-Owned Evaluation...
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ============================================================ */
        /* 3. NORMAL VIEW: READINESS + SETUP + QUESTION BANK + HISTORY  */
        /* ============================================================ */
        <>
          {/* TOP SUMMARY / READINESS SECTION */}
          <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Readiness Assessment
                </span>
                <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
                  Interview Readiness
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Overall competence benchmark calibrated across technical depth, verbal clarity, and behavioral structure.
                </p>
              </div>

              {trend && trend.available && (
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                    trend.direction === "improving"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-700 border border-slate-200"
                  }`}>
                    <FiTrendingUp /> {trend.direction === "improving" ? `Improving (+${trend.difference || 5}%)` : "Performance Stable"}
                  </span>
                </div>
              )}
            </div>

            {totalSessions > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                {/* Overall Score Card */}
                <div className="rounded-2xl bg-slate-950 text-white p-5 flex flex-col justify-between md:col-span-2 shadow-sm">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Overall Readiness Score
                    </span>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-4xl lg:text-5xl font-black text-indigo-400">
                        {avgOverall != null ? `${avgOverall}%` : "—"}
                      </span>
                      <span className="text-xs font-semibold text-slate-400">/ 100%</span>
                    </div>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      {avgOverall >= 85
                        ? "Exceptional: Calibrated ready for competitive senior-level technical loops."
                        : avgOverall >= 70
                        ? "Proficient: Strong domain foundation with targeted opportunities for depth."
                        : "Developing: Continue practicing with depth probes and STAR structure."}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400">
                    Calculated over {totalSessions} completed {totalSessions === 1 ? "session" : "sessions"}
                  </div>
                </div>

                {/* 5 Dimensions Grid */}
                <div className="md:col-span-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Technical Depth
                    </span>
                    <div className="text-xl font-black text-slate-900">
                      {dimensions.technical != null ? `${dimensions.technical}%` : "—"}
                    </div>
                    <ProgressBar value={dimensions.technical || 0} color="indigo" size="sm" />
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Problem Solving
                    </span>
                    <div className="text-xl font-black text-slate-900">
                      {dimensions.problemSolving != null ? `${dimensions.problemSolving}%` : "—"}
                    </div>
                    <ProgressBar value={dimensions.problemSolving || 0} color="indigo" size="sm" />
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Communication
                    </span>
                    <div className="text-xl font-black text-slate-900">
                      {dimensions.communication != null ? `${dimensions.communication}%` : "—"}
                    </div>
                    <ProgressBar value={dimensions.communication || 0} color="emerald" size="sm" />
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Confidence
                    </span>
                    <div className="text-xl font-black text-slate-900">
                      {dimensions.confidence != null ? `${dimensions.confidence}%` : "—"}
                    </div>
                    <ProgressBar value={dimensions.confidence || 0} color="emerald" size="sm" />
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2 col-span-2 sm:col-span-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Relevance
                    </span>
                    <div className="text-xl font-black text-slate-900">
                      {dimensions.relevance != null ? `${dimensions.relevance}%` : "—"}
                    </div>
                    <ProgressBar value={dimensions.relevance || 0} color="indigo" size="sm" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center space-y-2">
                <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto text-lg">
                  <FiAward />
                </div>
                <h4 className="font-bold text-slate-900 text-sm">Ready to practice?</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Complete your first mock interview below to establish your performance baseline across Technical Depth, Problem Solving, Communication, Confidence, and Relevance.
                </p>
              </div>
            )}
          </div>

          {/* INTERVIEW SETUP SECTION */}
          <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Setup Simulation
              </span>
              <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
                Configure Mock Interview
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Choose an interview track, configure difficulty, and start an AI-administered simulation.
              </p>
            </div>

            {/* Choose Track */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                1. Choose Interview Track
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {INTERVIEW_TRACKS.map((track) => {
                  const isSelected = selectedTrack.type === track.type
                  const IconComponent = track.icon

                  return (
                    <div
                      key={track.type}
                      onClick={() => setSelectedTrack(track)}
                      className={`cursor-pointer rounded-2xl border p-5 flex flex-col justify-between transition-all select-none ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50/20 shadow-xs ring-2 ring-indigo-500/20"
                          : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-700">
                            <IconComponent className="text-xs" /> {track.badge}
                          </span>
                          {isSelected && <FiCheckCircle className="text-indigo-600 text-lg" />}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base">{track.title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{track.description}</p>
                      </div>

                      <div className="pt-4 mt-3 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
                        Focus: {track.focus}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Role, Company, and Difficulty Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1.5">
                <label htmlFor="target-role-input" className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  2. Target Role / Job Title
                </label>
                <input
                  id="target-role-input"
                  type="text"
                  value={customRole}
                  onChange={(e) => setCustomRoleOverride(e.target.value)}
                  placeholder="e.g. Senior Full Stack Engineer"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
                />
                <span className="text-[11px] text-slate-400 block">
                  Source: {roleSource}
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="target-company-input" className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  3. Target Company (Optional)
                </label>
                <input
                  id="target-company-input"
                  type="text"
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  placeholder="e.g. Google, Microsoft, Startup, or All"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
                />
                <span className="text-[11px] text-slate-400 block">
                  Calibrates interview style & company focus
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  4. Difficulty Level
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {DIFFICULTY_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setDifficulty(lvl.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition text-center cursor-pointer border ${
                        difficulty === lvl.id
                          ? "bg-slate-950 text-white border-slate-950 shadow-xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 block">
                  {DIFFICULTY_LEVELS.find((l) => l.id === difficulty)?.description}
                </span>
              </div>
            </div>

            {/* Start Button Bar */}
            <div className="rounded-2xl bg-slate-50/80 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <FiInfo className="text-indigo-600 shrink-0" />
                <span>
                  Ready to launch a <strong>4-question {selectedTrack.title}</strong> for <strong>{customRole}</strong> ({difficulty.toUpperCase()}).
                </span>
              </div>

              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleStartInterview}
                disabled={loading}
                className="w-full sm:w-auto"
              >
                {loading ? "Calibrating Questions…" : `Start AI Interview`} <FiArrowRight className="ml-1.5" />
              </Button>
            </div>
          </div>

          {/* QUESTION PRACTICE CATEGORIES (SUPPORTED INTERVIEW DOMAINS) */}
          <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Curriculum & Rubric
              </span>
              <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
                Question Practice & Evaluation Rubric
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Understand the specific diagnostic criteria and core topic areas tested across supported interview categories.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {QUESTION_CATEGORIES.map((cat) => {
                const IconComponent = cat.icon

                return (
                  <div key={cat.id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 text-base shrink-0 shadow-2xs">
                        <IconComponent />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{cat.name}</h4>
                        <p className="text-xs text-slate-500">{cat.description}</p>
                      </div>
                    </div>

                    <div className="pt-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Scoring Criteria:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cat.criteria.map((cr, cri) => (
                          <span key={cri} className="text-[11px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium">
                            ✓ {cr}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Common Topics:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cat.sampleTopics.map((tp, tpi) => (
                          <span key={tpi} className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50/70 text-indigo-800 font-medium">
                            {tp}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* INTERVIEW HISTORY / PERFORMANCE LOG */}
          <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Audit Log
                </span>
                <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
                  Past Interview Evaluations
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Track your historical performance, diagnostic reviews, and improvement velocity.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {historyList.length} Recorded Attempts
              </span>
            </div>

            {historyList.length > 0 ? (
              <div className="space-y-3">
                {historyList.map((item, idx) => {
                  const score = item.overallScore || item.evaluation?.overallScore

                  return (
                    <div
                      key={item.sessionId || idx}
                      className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition shadow-2xs"
                    >
                      <div className="flex items-start sm:items-center gap-3.5">
                        <div className="h-10 w-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center text-lg font-bold shrink-0">
                          <FiAward />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 capitalize">
                            {item.type} Interview • {item.targetRole || customRole}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Difficulty: <strong className="capitalize">{item.difficulty || "medium"}</strong> • {item.totalQuestions || 4} Questions
                            {item.createdAt && ` • ${new Date(item.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}`}
                          </p>
                          {Array.isArray(item.weakAreas) && item.weakAreas.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {item.weakAreas.slice(0, 2).map((w, wi) => (
                                <span key={wi} className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                  △ {w}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        {score != null && (
                          <Badge tone={score >= 75 ? "emerald" : "indigo"}>
                            {score}% Score
                          </Badge>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewHistorySession(item.sessionId)}
                        >
                          <FiBookOpen className="mr-1" /> View Report
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const track = INTERVIEW_TRACKS.find((m) => m.type === item.type) || INTERVIEW_TRACKS[0]
                            setSelectedTrack(track)
                            handleStartInterview()
                          }}
                        >
                          <FiRotateCcw className="mr-1" /> Retry Track
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center space-y-2">
                <FiClock className="text-2xl text-slate-400 mx-auto" />
                <h4 className="font-bold text-slate-800 text-sm">No recorded interviews yet</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Launch a simulation above to begin tracking your interview history and diagnostic evaluations.
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* 4. PAST SESSION DETAIL MODAL */}
      {selectedHistorySession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-3xl bg-white p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">
                  {selectedHistorySession.type?.toUpperCase()} INTERVIEW REPORT
                </span>
                <h3 className="text-lg font-black text-slate-900 capitalize">
                  {selectedHistorySession.targetRole || customRole}
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedHistorySession(null)}
              >
                ✕ Close
              </Button>
            </div>

            {/* Score Grid */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="rounded-2xl bg-slate-950 text-white p-3.5 text-center col-span-2 md:col-span-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Overall Score
                </span>
                <p className="text-2xl md:text-3xl font-black text-indigo-400 mt-1">
                  {selectedHistorySession.evaluation?.overallScore != null ? `${selectedHistorySession.evaluation.overallScore}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border p-3 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Technical
                </span>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {selectedHistorySession.evaluation?.technicalScore != null ? `${selectedHistorySession.evaluation.technicalScore}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border p-3 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Communication
                </span>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {selectedHistorySession.evaluation?.communicationScore != null ? `${selectedHistorySession.evaluation.communicationScore}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border p-3 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Problem Solving
                </span>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {selectedHistorySession.evaluation?.problemSolvingScore != null ? `${selectedHistorySession.evaluation.problemSolvingScore}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border p-3 text-center col-span-2 md:col-span-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Relevance
                </span>
                <p className="text-xl font-black text-slate-900 mt-1">
                  {selectedHistorySession.evaluation?.relevanceScore != null ? `${selectedHistorySession.evaluation.relevanceScore}%` : "—"}
                </p>
              </div>
            </div>

            {/* Summary */}
            {selectedHistorySession.evaluation?.summary && (
              <div className="rounded-2xl bg-indigo-50/50 p-4 border border-indigo-100 text-xs text-slate-700 leading-relaxed">
                <span className="font-bold text-indigo-950 block mb-1">
                  Executive Evaluation:
                </span>
                {selectedHistorySession.evaluation.summary}
              </div>
            )}

            {/* Session Transcripts & Reviews */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Session Transcript & Analysis
              </span>
              {(selectedHistorySession.questions || []).map((q, idx) => {
                const reviews = selectedHistorySession.evaluation?.questionReviews || selectedHistorySession.questionReviews || []
                const review = reviews.find((r) => String(r.questionId) === String(q.questionId)) || reviews[idx]
                const ans = (selectedHistorySession.answers || []).find((a) => String(a.questionId) === String(q.questionId)) || selectedHistorySession.answers?.[idx]

                return (
                  <div key={q.questionId || idx} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          Question {idx + 1} • {q.category || "General"}
                        </span>
                        <h4 className="font-bold text-slate-900 mt-0.5 text-sm">{q.question}</h4>
                      </div>
                      {review?.score != null && (
                        <Badge tone={review.score >= 75 ? "emerald" : review.score >= 50 ? "indigo" : "amber"}>
                          {review.score}% Score
                        </Badge>
                      )}
                    </div>

                    {ans?.answer && (
                      <div className="rounded-xl bg-white p-3 border border-slate-200 text-slate-700">
                        <span className="font-bold text-slate-900 block mb-0.5">Candidate Response:</span>
                        <p className="italic text-[11px] leading-relaxed whitespace-pre-line">{ans.answer}</p>
                      </div>
                    )}

                    {review && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                        {review.whatWasGood && (
                          <div className="rounded-xl bg-emerald-50/80 p-2.5 border border-emerald-200 text-emerald-950">
                            <span className="font-bold block mb-0.5">✓ Strong Aspects:</span>
                            {review.whatWasGood}
                          </div>
                        )}
                        {review.whatWasMissing && (
                          <div className="rounded-xl bg-amber-50/80 p-2.5 border border-amber-200 text-amber-950">
                            <span className="font-bold block mb-0.5">△ Areas to Deepen:</span>
                            {review.whatWasMissing}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="flex justify-between items-center pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportEvaluationPDF(selectedHistorySession)}
              >
                <FiDownload className="mr-1.5" /> Export PDF
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setSelectedHistorySession(null)}
              >
                Done Reviewing
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default InterviewPrepPage
