import { useState, useEffect, useRef } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import jsPDF from "jspdf"
import { useCareerAgent } from "../hooks/useCareerAgent"
import interviewService from "../services/interview.service"
import {
  extractCandidateTopics,
  getNaturalAcknowledgement,
  contextualizeNextQuestion,
  createInterviewContext,
} from "../services/interviewStrategy"
import PageHeader from "../components/ui/PageHeader"
import { Badge, Button, Alert } from "../components/ui/DesignSystem"
import InterviewStudioDashboard from "../components/interview/InterviewStudioDashboard"
import InterviewConfigurator from "../components/interview/InterviewConfigurator"
import ActiveInterviewWorkspace from "../components/interview/ActiveInterviewWorkspace"
import InterviewReportView from "../components/interview/InterviewReportView"
import {
  FiAward,
  FiRotateCcw,
  FiBookOpen,
  FiClock,
  FiTarget,
  FiCode,
  FiUserCheck,
  FiBriefcase,
  FiLayers,
  FiCpu,
  FiArrowRight,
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
  coding: {
    name: "Alex",
    role: "AI Algorithms & Problem Solving Lead",
    avatarBg: "bg-gradient-to-br from-violet-600 to-indigo-700",
    initial: "A",
  },
  role_specific: {
    name: "Elena",
    role: "AI Role-Specific Hiring Manager",
    avatarBg: "bg-gradient-to-br from-blue-600 to-indigo-800",
    initial: "E",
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
  },
  {
    type: "coding",
    title: "Coding & Problem Solving",
    description: "Data structures, algorithmic reasoning, complexity analysis, concurrency, and edge-case design.",
    badge: "DSA & Coding",
    icon: FiCpu,
    focus: "Complexity, data structures & edge cases",
  },
  {
    type: "behavioral",
    title: "Behavioral & STAR Method",
    description: "Leadership dynamics, teamwork collaboration, conflict resolution, and high-impact ownership.",
    badge: "STAR Method",
    icon: FiUserCheck,
    focus: "STAR framework & communication depth",
  },
  {
    type: "hr",
    title: "HR & Culture Alignment",
    description: "Career trajectory, communication clarity, motivation, and organizational culture fit.",
    badge: "Culture & HR",
    icon: FiBriefcase,
    focus: "Motivation, culture fit & career vision",
  },
  {
    type: "role_specific",
    title: "Role-Specific Deep Dive",
    description: "Domain-calibrated evaluation targeting your chosen role, experience level, and stack specialization.",
    badge: "Role Tailored",
    icon: FiTarget,
    focus: "Targeted domain mastery & production readiness",
  },
  {
    type: "mixed",
    title: "Full Simulation",
    description: "Holistic end-to-end interview simulation blending technical depth, coding, HR, and behavioral rigor.",
    badge: "Comprehensive",
    icon: FiLayers,
    focus: "Complete realistic hiring manager simulation",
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
    description: "Evaluates technical accuracy, architectural trade-offs, scalability, and conceptual understanding.",
    criteria: ["Technical Correctness", "Architectural Trade-Offs", "Production Edge Cases", "Explanation Quality"],
    sampleTopics: ["Distributed Systems", "Database Indexing", "Caching Strategies", "REST & GraphQL", "Security"],
  },
  {
    id: "coding",
    name: "Coding & Problem Solving",
    icon: FiCpu,
    description: "Assesses algorithmic design, time/space complexity reasoning, data structures, and concurrency.",
    criteria: ["Problem Solving Reasoning", "Time & Space Complexity", "Data Structure Choice", "Boundary Cases"],
    sampleTopics: ["LRU Caching", "Sliding Windows", "Priority Heaps", "Tries & Graphs", "Task Scheduling"],
  },
  {
    id: "behavioral",
    name: "Behavioral & STAR Method",
    icon: FiUserCheck,
    description: "Assesses how effectively you structure behavioral stories using Situation, Task, Action, and Result.",
    criteria: ["Situation Context", "Individual Ownership", "Concrete Actions", "Measurable Outcome"],
    sampleTopics: ["Conflict Resolution", "Managing Deadlines", "Production Incidents", "Leading Migrations"],
  },
  {
    id: "hr",
    name: "HR, Values & Role Alignment",
    icon: FiBriefcase,
    description: "Evaluates career trajectory framing, motivation alignment, communication clarity, and growth mindset.",
    criteria: ["Clear Self-Intro", "Role Motivation", "Communication Clarity", "Learning Velocity"],
    sampleTopics: ["Career Vision", "Strengths & Growth Areas", "Cross-Team Collaboration", "Culture Alignment"],
  },
]

function InterviewPrepPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryRole = searchParams.get("role")
  const queryCompany = searchParams.get("company")
  const queryJobId = searchParams.get("jobId")

  const { career } = useCareerAgent()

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

  // Setup configuration
  const [selectedTrack, setSelectedTrack] = useState(INTERVIEW_TRACKS[0])
  const [customRoleOverride, setCustomRoleOverride] = useState(queryRole || null)
  const customRole = customRoleOverride || resolvedTargetRole
  const [experienceLevel, setExperienceLevel] = useState("mid")
  const [specialization, setSpecialization] = useState("")
  const [targetCompany, setTargetCompany] = useState(queryCompany || "All")
  const [difficulty, setDifficulty] = useState("adaptive")
  const [questionCount, setQuestionCount] = useState(4)
  const [useResume, setUseResume] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Remote intelligence & history
  const [interviewContext, setInterviewContext] = useState(null)
  const [performanceData, setPerformanceData] = useState(null)
  const [historyList, setHistoryList] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)

  // Active session state
  const [activeSession, setActiveSession] = useState(null)
  const [sessionState, setSessionState] = useState(null)
  const [resumableSession, setResumableSession] = useState(null)
  const [currentQIndex, setCurrentQIndex] = useState(0)
  const [currentAnswer, setCurrentAnswer] = useState("")
  const [followUpAnswer, setFollowUpAnswer] = useState("")
  const [sessionAnswers, setSessionAnswers] = useState([])
  const [evaluationResult, setEvaluationResult] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Live adaptive turn feedback
  const [turnAdaptationNotice, setTurnAdaptationNotice] = useState(null)
  const [latestTurnFeedback, setLatestTurnFeedback] = useState(null)

  // Follow-up state
  const [activeFollowUp, setActiveFollowUp] = useState(null)
  const [followUpLoading, setFollowUpLoading] = useState(false)

  // Past report modal
  const [selectedHistorySession, setSelectedHistorySession] = useState(null)

  // Timer & Voice dictation
  const [timeLeft, setTimeLeft] = useState(180)
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef(null)

  // Transcript & strategy
  const [conversationTranscript, setConversationTranscript] = useState([])
  const [interviewStrategyState, setInterviewStrategyState] = useState(null)
  const [latestAcknowledgement, setLatestAcknowledgement] = useState("")
  const transcriptEndRef = useRef(null)

  useEffect(() => {
    if (transcriptEndRef.current && typeof transcriptEndRef.current.scrollIntoView === "function") {
      transcriptEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [conversationTranscript, sessionState])

  const currentInterviewer =
    AI_INTERVIEWERS[activeSession?.type || selectedTrack?.type || "technical"] ||
    AI_INTERVIEWERS.technical

  // Active session recovery across reloads
  useEffect(() => {
    let activeMounted = true
    async function checkActive() {
      try {
        const active = await interviewService.getActiveSession()
        if (activeMounted && active && active.status === "in_progress" && !active.evaluation?.overallScore) {
          setResumableSession(active)
        }
      } catch (err) {
        console.warn("Could not check active interview session:", err?.message)
      }
    }
    checkActive()
    return () => {
      activeMounted = false
    }
  }, [])

  // Fetch context, performance analytics, and interview history
  useEffect(() => {
    let mounted = true
    async function loadStudioData() {
      try {
        const [ctx, perf, hist] = await Promise.all([
          typeof interviewService.getContext === "function"
            ? interviewService.getContext({ targetRole: resolvedTargetRole }).catch(() => null)
            : Promise.resolve(null),
          interviewService.getPerformance().catch(() => null),
          interviewService.getHistory({ limit: 15 }).catch(() => []),
        ])
        if (mounted) {
          if (ctx) {
            setInterviewContext(ctx)
            if (ctx.experienceLevel) {
              setExperienceLevel((prev) => (prev === "mid" ? ctx.experienceLevel : prev))
            }
          }
          setPerformanceData(perf)
          setHistoryList(Array.isArray(hist) ? hist : [])
        }
      } catch (err) {
        console.warn("Failed to load studio analytics:", err?.message)
      }
    }
    loadStudioData()
    return () => {
      mounted = false
    }
  }, [refreshKey, resolvedTargetRole])

  // Active question countdown timer
  useEffect(() => {
    if (sessionState !== "QUESTION" && sessionState !== "FOLLOW_UP") return
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [sessionState, currentQIndex, activeFollowUp])

  const formatIntroGreeting = () => {
    const companyText = targetCompany && targetCompany !== "All" ? ` targeting ${targetCompany}` : ""
    const specText = specialization ? ` focusing on ${specialization}` : ""
    return `Hi, I'm ${currentInterviewer.name}, your ${currentInterviewer.role} from CareerForge AI.

Welcome to your ${(selectedTrack?.title || "Mock Interview").toLowerCase()} for the ${customRole} role${companyText}${specText}.

I will present one dynamic question at a time, adapt follow-up questions based on your actual answers, and evaluate you across six structured criteria. Take your time and click "Start Interview" when ready.`
  }

  const handleResumeSession = (session) => {
    setActiveSession(session)
    setResumableSession(null)
    const answers = Array.isArray(session.answers) ? session.answers : []
    setSessionAnswers(answers)
    const nextIdx = Math.min(answers.length, Math.max(0, (session.questions?.length || 1) - 1))
    setCurrentQIndex(nextIdx)
    setTimeLeft(session.questions?.[nextIdx]?.timeLimitSeconds || 180)
    setLatestTurnFeedback(null)
    setTurnAdaptationNotice(null)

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
    setConversationTranscript(resumedTranscript)
    setSessionState("QUESTION")
  }

  const handleStartInterview = async (override = null) => {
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
      setTurnAdaptationNotice(null)
      setLatestTurnFeedback(null)

      const chosenType = override?.type || selectedTrack.type
      const chosenRole = override?.targetRole || customRole.trim() || resolvedTargetRole
      const chosenDifficulty = override?.difficulty || difficulty
      const chosenSpec = override?.specialization !== undefined ? override.specialization : specialization.trim()

      const session = await interviewService.createSession({
        type: chosenType,
        targetRole: chosenRole,
        company: targetCompany === "All" ? "" : targetCompany,
        experienceLevel,
        specialization: chosenSpec,
        difficulty: chosenDifficulty === "adaptive" ? undefined : chosenDifficulty,
        count: questionCount,
        useResume: Boolean(useResume && interviewContext?.resumeAvailable),
        adaptiveEnabled: true,
        jobId: queryJobId || "",
      })

      if (session?.sessionId && Array.isArray(session.questions) && session.questions.length > 0) {
        await interviewService.startSession(session.sessionId)
        setActiveSession(session)

        const stratContext = createInterviewContext({
          candidate: "Candidate",
          targetRole: chosenRole,
          targetCompany: targetCompany === "All" ? "" : targetCompany,
          track: chosenType,
          difficulty: chosenDifficulty,
          questions: session.questions,
        })
        setInterviewStrategyState(stratContext)

        setTimeLeft(session.questions[0]?.timeLimitSeconds || 180)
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
        setActiveFollowUp({ ...fu, acknowledgement })
        setSessionState("FOLLOW_UP")
      }
    } catch (err) {
      console.warn("Could not generate follow-up:", err)
    } finally {
      setFollowUpLoading(false)
    }
  }

  const advanceToNextOrClosing = async (
    answersToEvaluate,
    topics = [],
    baseTranscript = conversationTranscript,
    latestSessionQuestions = null
  ) => {
    const questionsList = latestSessionQuestions || activeSession.questions
    if (currentQIndex + 1 < questionsList.length) {
      const nextIdx = currentQIndex + 1
      const nextRawQ = questionsList[nextIdx]

      const transitionAck = getNaturalAcknowledgement({
        isFollowUp: false,
        turnIndex: nextIdx,
        lastAck: latestAcknowledgement,
      })
      setLatestAcknowledgement(transitionAck)

      const contextualizedText = nextRawQ.adaptiveReason
        ? nextRawQ.question
        : contextualizeNextQuestion({
            baseQuestion: nextRawQ.question,
            topicsCovered: topics,
            questionIndex: nextIdx,
          })

      const updatedQuestions = [...questionsList]
      updatedQuestions[nextIdx] = {
        ...nextRawQ,
        question: contextualizedText,
        transitionAck,
      }
      setActiveSession((prev) => ({ ...prev, questions: updatedQuestions }))

      setTimeLeft(nextRawQ?.timeLimitSeconds || 180)
      setCurrentQIndex(nextIdx)
      setCurrentAnswer("")
      setFollowUpAnswer("")
      setActiveFollowUp(null)
      setSessionState("QUESTION")
      setConversationTranscript(baseTranscript)
    } else {
      setSessionState("CLOSING")
      setConversationTranscript([
        ...baseTranscript,
        {
          id: "turn-closing",
          speaker: "interviewer",
          name: currentInterviewer.name,
          role: currentInterviewer.role,
          avatarBg: currentInterviewer.avatarBg,
          initial: currentInterviewer.initial,
          text: "Thanks for completing the interview. Compiling your evaluation report and analytics.",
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
      const timeSpent = Math.max(1, (currentQ.timeLimitSeconds || 180) - timeLeft)
      const turnAnswer = {
        questionId: currentQ.questionId || `q_${currentQIndex + 1}`,
        answer: answerText,
        answered: true,
        timeTakenSeconds: timeSpent,
      }

      const updatedAnswers = [
        ...sessionAnswers.filter((a) => a.questionId !== turnAnswer.questionId),
        turnAnswer,
      ]
      setSessionAnswers(updatedAnswers)

      const detectedTopics = extractCandidateTopics(answerText)
      const mergedTopics = Array.from(
        new Set([...(interviewStrategyState?.topicsCovered || []), ...detectedTopics])
      )

      const updatedTranscript = [
        ...conversationTranscript,
        {
          id: `turn-q-${currentQIndex}`,
          speaker: "interviewer",
          name: currentInterviewer.name,
          role: currentInterviewer.role,
          avatarBg: currentInterviewer.avatarBg,
          initial: currentInterviewer.initial,
          text: currentQ.question,
          tag: currentQIndex === 0 ? "Opening Question" : `Question ${currentQIndex + 1}`,
          category: currentQ.category,
        },
        {
          id: `turn-a-${currentQIndex}`,
          speaker: "candidate",
          name: "You",
          text: answerText,
          tag: `Answer ${currentQIndex + 1}`,
          wordCount: answerText.split(/\s+/).filter(Boolean).length,
        },
      ]
      setConversationTranscript(updatedTranscript)

      let updatedQuestionsList = activeSession.questions

      if (typeof interviewService.submitAnswer === "function") {
        try {
          const adaptiveResp = await interviewService.submitAnswer(activeSession.sessionId, {
            questionId: turnAnswer.questionId,
            answer: answerText,
            timeTakenSeconds: timeSpent,
            requestAdaptiveNext: true,
          })
          if (adaptiveResp?.turnEvaluation) {
            setLatestTurnFeedback(adaptiveResp.turnEvaluation)
          }
          if (adaptiveResp?.adaptation) {
            setTurnAdaptationNotice(adaptiveResp.adaptation)
          }
          if (Array.isArray(adaptiveResp?.session?.questions) && adaptiveResp.session.questions.length > 0) {
            updatedQuestionsList = adaptiveResp.session.questions
            setActiveSession((prev) => ({
              ...prev,
              questions: updatedQuestionsList,
            }))
          }
        } catch (turnErr) {
          try {
            await interviewService.submitTurn(activeSession.sessionId, updatedAnswers)
          } catch (fallbackErr) {
            console.warn("Fallback turn persistence skipped:", fallbackErr?.message || turnErr?.message)
          }
        }
      } else {
        try {
          await interviewService.submitTurn(activeSession.sessionId, updatedAnswers)
        } catch (turnErr) {
          console.warn("Turn persistence warning:", turnErr?.message)
        }
      }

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
            setActiveFollowUp({ ...fu, acknowledgement })
            setSessionState("FOLLOW_UP")
            followUpGenerated = true
          }
        } catch (fuErr) {
          console.warn("Optional follow-up skipped:", fuErr?.message)
        }
      }

      setInterviewStrategyState((prev) => ({
        ...(prev || {}),
        topicsCovered: mergedTopics,
        answers: updatedAnswers,
        questionIndex: currentQIndex,
      }))

      if (!followUpGenerated) {
        await advanceToNextOrClosing(
          updatedAnswers,
          mergedTopics,
          updatedTranscript,
          updatedQuestionsList
        )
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
    if (!followUpAnswer.trim() || !activeFollowUp || !activeSession) return
    setIsSubmitting(true)
    const currentQ = activeSession.questions[currentQIndex]
    const mergedText = `${currentAnswer.trim()}\n[Follow-up Clarification]: ${followUpAnswer.trim()}`
    const updatedAnswers = sessionAnswers.map((a) =>
      String(a.questionId) === String(currentQ.questionId) ? { ...a, answer: mergedText } : a
    )
    setSessionAnswers(updatedAnswers)

    try {
      await interviewService.submitTurn(activeSession.sessionId, updatedAnswers)
    } catch (fuPersistErr) {
      console.warn("Follow-up turn persistence warning:", fuPersistErr?.message)
    }

    const updatedTranscript = [
      ...conversationTranscript,
      {
        id: `turn-fu-q-${currentQIndex}`,
        speaker: "interviewer",
        name: currentInterviewer.name,
        role: currentInterviewer.role,
        avatarBg: currentInterviewer.avatarBg,
        initial: currentInterviewer.initial,
        text: activeFollowUp.question,
        tag: "Follow-Up Probe",
      },
      {
        id: `turn-fu-a-${currentQIndex}`,
        speaker: "candidate",
        name: "You",
        text: followUpAnswer.trim(),
        tag: "Follow-Up Response",
      },
    ]

    setActiveFollowUp(null)
    setFollowUpAnswer("")
    await advanceToNextOrClosing(
      updatedAnswers,
      interviewStrategyState?.topicsCovered || [],
      updatedTranscript
    )
    setIsSubmitting(false)
  }

  const handleToggleListening = (targetField = "main") => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert("Voice dictation is supported in modern Chrome and Edge browsers.")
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
    } catch (speechErr) {
      console.warn("Speech recognition start error:", speechErr?.message)
      setIsListening(false)
    }
  }

  const handleSpeak = (text) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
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
      doc.text("CareerForge AI - Mock Interview Studio Report", 20, y)
      y += 10
      doc.setFontSize(11)
      doc.setFont("helvetica", "normal")
      doc.text(`Target Role: ${sessionData.targetRole || customRole}`, 20, y)
      y += 6
      doc.text(`Category: ${(sessionData.type || "Technical").toUpperCase()}`, 20, y)
      y += 6
      doc.text(`Overall Score: ${ev.overallScore != null ? `${ev.overallScore}%` : "N/A"}`, 20, y)
      y += 12
      doc.setFont("helvetica", "bold")
      doc.text("Criteria Breakdown:", 20, y)
      y += 6
      doc.setFont("helvetica", "normal")
      doc.text(`• Technical Correctness: ${ev.technicalCorrectnessScore ?? ev.technicalScore ?? "N/A"}%`, 25, y)
      y += 5
      doc.text(`• Relevance: ${ev.relevanceScore ?? "N/A"}%`, 25, y)
      y += 5
      doc.text(`• Communication Clarity: ${ev.communicationClarityScore ?? ev.communicationScore ?? "N/A"}%`, 25, y)
      y += 5
      doc.text(`• Problem Solving: ${ev.problemSolvingScore ?? "N/A"}%`, 25, y)
      y += 10

      if (ev.summary) {
        const splitSummary = doc.splitTextToSize(ev.summary, 170)
        doc.text(splitSummary, 20, y)
      }

      doc.save(`Mock_Interview_Report_${(sessionData.targetRole || "Interview").replace(/\s+/g, "_")}.pdf`)
    } catch (err) {
      console.warn("Could not generate PDF:", err)
    }
  }

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s < 10 ? "0" : ""}${s}`
  }

  const totalSessions = performanceData?.sessions ?? historyList.length

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      {/* 1. HEADER */}
      <PageHeader
        eyebrow="AI INTERVIEW PRACTICE"
        title="Mock Interview Studio"
        badge="Adaptive Simulation"
        description="Dynamic AI-powered interviews calibrated to your target role, experience level, resume evidence, and topic mastery with multi-criteria feedback and progression analytics."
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

      {/* RESUMABLE SESSION BANNER */}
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
                You have an unfinished {resumableSession.type} interview for{" "}
                {resumableSession.targetRole || "your target role"} (
                {resumableSession.answers?.length || 0}/{resumableSession.questions?.length || 4} questions answered).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-white border-white/30 hover:bg-white/10"
              onClick={() => setResumableSession(null)}
            >
              Discard
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={() => handleResumeSession(resumableSession)}>
              Resume Interview <FiArrowRight className="ml-1" />
            </Button>
          </div>
        </div>
      )}

      {error && (
        <Alert tone="rose" title="Studio Warning" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* 2. ACTIVE WORKSPACE OR EVALUATION REPORT */}
      {activeSession ? (
        <div className="space-y-6">
          {sessionState === "EVALUATION" && evaluationResult ? (
            <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs">
              <InterviewReportView
                reportData={evaluationResult}
                customRole={customRole}
                onExportPdf={exportEvaluationPDF}
                onRetake={() => handleStartInterview()}
                onLaunchRecommended={(rec) => handleStartInterview(rec)}
                onNavigateLearning={(topic) => {
                  setActiveSession(null)
                  setSessionState(null)
                  setEvaluationResult(null)
                  navigate(`/learning?role=${encodeURIComponent(activeSession.targetRole || customRole)}&skill=${encodeURIComponent(topic || "")}`)
                }}
                onNavigatePractice={(topic) => {
                  setActiveSession(null)
                  setSessionState(null)
                  setEvaluationResult(null)
                  navigate(`/practice?topic=${encodeURIComponent(topic || "")}`)
                }}
              />
            </div>
          ) : (
            <ActiveInterviewWorkspace
              activeSession={activeSession}
              sessionState={sessionState}
              currentInterviewer={currentInterviewer}
              customRole={customRole}
              difficulty={difficulty}
              currentQIndex={currentQIndex}
              timeLeft={timeLeft}
              formatTimer={formatTimer}
              currentAnswer={currentAnswer}
              onCurrentAnswerChange={setCurrentAnswer}
              followUpAnswer={followUpAnswer}
              onFollowUpAnswerChange={setFollowUpAnswer}
              activeFollowUp={activeFollowUp}
              followUpLoading={followUpLoading}
              isSubmitting={isSubmitting}
              isListening={isListening}
              conversationTranscript={conversationTranscript}
              transcriptEndRef={transcriptEndRef}
              turnAdaptationNotice={turnAdaptationNotice}
              latestTurnFeedback={latestTurnFeedback}
              onBeginQuestions={() => {
                setSessionState("QUESTION")
                setTimeLeft(activeSession?.questions?.[0]?.timeLimitSeconds || 180)
              }}
              onSubmitAnswer={handleSubmitAnswer}
              onRequestFollowUp={handleRequestFollowUp}
              onSubmitFollowUp={handleSubmitFollowUp}
              onSkipFollowUp={() => {
                setActiveFollowUp(null)
                setFollowUpAnswer("")
                advanceToNextOrClosing(sessionAnswers, interviewStrategyState?.topicsCovered || [], conversationTranscript)
              }}
              onToggleListening={handleToggleListening}
              onSpeak={handleSpeak}
              onCancelInterview={handleCancelInterview}
              formatIntroGreeting={formatIntroGreeting}
            />
          )}
        </div>
      ) : (
        <>
          <InterviewStudioDashboard
            performanceData={performanceData}
            historyList={historyList}
            interviewContext={interviewContext}
            customRole={customRole}
            onLaunchRecommended={(rec) => handleStartInterview(rec)}
          />

          <InterviewConfigurator
            tracks={INTERVIEW_TRACKS}
            difficultyLevels={DIFFICULTY_LEVELS}
            selectedTrack={selectedTrack}
            onSelectTrack={setSelectedTrack}
            customRole={customRole}
            roleSource={roleSource}
            onRoleChange={setCustomRoleOverride}
            experienceLevel={experienceLevel}
            onExperienceLevelChange={setExperienceLevel}
            specialization={specialization}
            onSpecializationChange={setSpecialization}
            targetCompany={targetCompany}
            onTargetCompanyChange={setTargetCompany}
            difficulty={difficulty}
            onDifficultyChange={setDifficulty}
            questionCount={questionCount}
            onQuestionCountChange={setQuestionCount}
            useResume={useResume}
            onUseResumeChange={setUseResume}
            interviewContext={interviewContext}
            loading={loading}
            onStart={() => handleStartInterview()}
          />

          {/* QUESTION PRACTICE CATEGORIES & RUBRIC */}
          <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Curriculum &amp; Rubric
              </span>
              <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
                Question Practice &amp; Evaluation Rubric
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Diagnostic criteria applied across every technical, coding, behavioral, and HR interview turn.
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
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {cat.criteria.map((cr, cri) => (
                        <span key={cri} className="text-[11px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium">
                          ✓ {cr}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* INTERVIEW HISTORY */}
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
                  Review historical sessions, per-question critiques, improved answers, and progression over time.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {historyList.length} Recorded Attempts
              </span>
            </div>

            {historyList.length > 0 ? (
              <div className="space-y-3">
                {historyList.map((item, idx) => {
                  const score = item.overallScore ?? item.evaluation?.overallScore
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
                            {(item.type || "technical").replace(/_/g, " ")} Interview • {item.targetRole || customRole}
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
                        <Button type="button" variant="outline" size="sm" onClick={() => handleViewHistorySession(item.sessionId)}>
                          <FiBookOpen className="mr-1" /> View Report
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleStartInterview({ type: item.type, targetRole: item.targetRole, difficulty: item.difficulty })}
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

      {/* PAST SESSION REPORT MODAL */}
      {selectedHistorySession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm cf-modal-portal"
          role="dialog"
          aria-modal="true"
          aria-label="Past Interview Report"
        >
          <div className="w-full max-w-4xl rounded-3xl bg-white p-6 md:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <InterviewReportView
              reportData={selectedHistorySession}
              customRole={customRole}
              isModal={true}
              onClose={() => setSelectedHistorySession(null)}
              onExportPdf={exportEvaluationPDF}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default InterviewPrepPage
