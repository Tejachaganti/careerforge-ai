import { useState, useMemo, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { useNavigate, useSearchParams } from "react-router-dom"

function renderModalPortal(node) {
  if (typeof document !== "undefined" && document.body) {
    return createPortal(node, document.body)
  }
  return node
}
import { useCareerAgent } from "../hooks/useCareerAgent"
import practiceService from "../services/practice.service"
import PageHeader from "../components/ui/PageHeader"
import AdaptiveOverviewHero from "../components/practice/AdaptiveOverviewHero"
import AdaptiveRecommendationPanel from "../components/practice/AdaptiveRecommendationPanel"
import SkillIntelligencePanel from "../components/practice/SkillIntelligencePanel"
import {
  Card,
  Badge,
  Button,
  ProgressBar,
  Alert,
  Skeleton,
} from "../components/ui/DesignSystem"
import {
  PRACTICE_DOMAINS,
  QUICK_PRACTICE_PRESETS,
  COMPANY_MOCK_TEST_TEMPLATES,
  formatTimeRemaining,
  buildStructuredExplanation,
  identifyWeakTopics,
} from "../services/practiceCenter"
import {
  FiZap,
  FiArrowRight,
  FiBookOpen,
  FiAward,
  FiRotateCcw,
  FiLayers,
  FiClock,
  FiCheck,
  FiX,
  FiAlertCircle,
  FiSliders,
  FiChevronRight,
  FiChevronLeft,
} from "react-icons/fi"

function buildClientAdaptiveFallback({ historyList = [], performanceData = null, career = null, focusTopic = "JavaScript", focusType = "technical" }) {
  const completed = (Array.isArray(historyList) ? historyList : []).filter((item) => !item?.status || item.status === "completed");
  const topicLower = String(focusTopic || "JavaScript").trim().toLowerCase();
  const topicSessions = completed.filter((item) => String(item.topic || "").trim().toLowerCase() === topicLower);
  const totalQuestions = performanceData?.overall?.totalQuestions ?? performanceData?.totalQuestions ?? completed.reduce((s, item) => s + Number(item.totalQuestions || 0), 0);
  const attemptedQuestions = performanceData?.overall?.attemptedQuestions ?? performanceData?.attemptedQuestions ?? completed.reduce((s, item) => s + Number(item.attemptedQuestions || item.totalQuestions || 0), 0);
  const sessionsCount = performanceData?.sessions ?? completed.length;
  const overallScore = performanceData?.overall?.score ?? performanceData?.score ?? null;
  const overallAccuracy = performanceData?.overall?.accuracy ?? performanceData?.accuracy ?? null;

  const topicAnswered = topicSessions.reduce((sum, item) => sum + Number(item.attemptedQuestions ?? item.totalQuestions ?? 0), 0);
  const evidenceSufficient = topicAnswered >= 5 && topicSessions.length >= 2;
  const baseDifficulty = topicSessions[0]?.difficulty || "medium";
  const improvingSkills = (career?.analysis?.skillGaps || career?.career?.skillGaps || [])
    .slice(0, 6)
    .map((gap) => ({
      skill: gap?.skill || gap,
      type: "technical",
      questions: 0,
      answered: 0,
      score: null,
      accuracy: null,
      lastPracticedAt: null,
      evidenceSource: "Career Context Gap",
      needsBaseline: true,
    }))
    .filter((item) => Boolean(item.skill));

  const confidence = topicAnswered >= 10 && topicSessions.length >= 2
    ? "verified"
    : evidenceSufficient
    ? "developing"
    : "insufficient";

  const timeline = [...completed]
    .slice(0, 8)
    .reverse()
    .map((item, idx) => ({
      index: idx + 1,
      sessionId: item.sessionId,
      topic: item.topic || focusTopic,
      type: item.type || focusType,
      difficulty: item.difficulty || "medium",
      score: item.score ?? null,
      accuracy: item.accuracy ?? item.score ?? null,
      completedAt: item.completedAt || item.createdAt || null,
    }));

  const learningProgress = {
    available: timeline.length >= 2,
    sessionsCount: sessionsCount,
    timeline,
    delta: performanceData?.trend?.available && typeof performanceData.trend.difference === "number"
      ? performanceData.trend.difference
      : null,
    direction: performanceData?.trend?.direction || "unknown",
    headline: sessionsCount === 0
      ? "Complete your first session to start tracking progress across attempts."
      : timeline.length < 2
      ? "One completed session recorded. Complete a second session to measure cross-session progress."
      : performanceData?.trend?.direction === "improving"
      ? `Accuracy improved by +${performanceData.trend.difference || 0}% across recent sessions.`
      : "Tracking performance trajectory across completed sessions.",
  };

  const whyThisPractice = {
    topicReason: sessionsCount === 0
      ? `Selected ${focusTopic} as your starting baseline focus.`
      : `Focused on ${focusTopic} based on your active practice priorities.`,
    difficultyReason: evidenceSufficient
      ? `Continue ${focusTopic} practice at ${baseDifficulty} difficulty.`
      : "Complete at least 5 answered questions across 2 sessions in this topic before difficulty adapts automatically.",
    weakConcepts: [],
    evidenceSummary: `${topicAnswered}/5 answers · ${topicSessions.length}/2 sessions`,
  };

  const coachSummary = {
    headline: sessionsCount === 0
      ? `Let's establish your ${focusTopic} baseline.`
      : evidenceSufficient
      ? `Ready for adaptive ${focusTopic} practice at ${baseDifficulty} difficulty.`
      : `Building verified evidence in ${focusTopic} (${topicAnswered}/5 answers).`,
    message: sessionsCount === 0
      ? "I don't fabricate scores or mastery without completed attempts. Take a short baseline session so I can identify concept gaps and tailor difficulty."
      : `Based on ${sessionsCount} completed session(s)${overallAccuracy != null ? ` (${overallAccuracy}% accuracy)` : ""}, continue practicing ${focusTopic} while calibrating reliable adaptation evidence.`,
    actionLabel: topicSessions.length === 0 ? `Start ${focusTopic} Baseline` : `Continue Adaptive ${focusTopic}`,
    confidence,
    whyThisPractice,
  };

  return {
    available: sessionsCount > 0,
    coachSummary,
    learningProgress,
    overview: {
      hasHistory: sessionsCount > 0,
      sessions: sessionsCount,
      totalQuestions,
      attemptedQuestions,
      overallScore,
      overallAccuracy,
      trend: performanceData?.trend || { available: false, direction: "unknown" },
      targetRole: career?.targetRole || career?.career?.profile?.targetRole || null,
      currentFocus: focusTopic,
      currentAdaptation: {
        topic: focusTopic,
        answered: topicAnswered,
        sessions: topicSessions.length,
        requiredAnswers: 5,
        requiredSessions: 2,
        baseDifficulty,
        recommendedDifficulty: baseDifficulty,
        decision: evidenceSufficient ? "maintain" : "insufficient_evidence",
        evidenceSufficient,
        reason: whyThisPractice.difficultyReason,
      },
    },
    skillIntelligence: {
      strongSkills: (performanceData?.strengths || []).map((s) => ({ skill: s.area, type: s.type || "technical", score: s.score, accuracy: s.accuracy, questions: 0, answered: 0, evidenceSource: "Practice History", confidence: "verified" })),
      improvingSkills: improvingSkills.length ? improvingSkills : (performanceData?.weakAreas || []).map((w) => ({ skill: w.area, type: w.type || "technical", score: w.score, accuracy: w.accuracy, questions: 0, answered: 0, evidenceSource: "Practice History", confidence: "insufficient" })),
      weakConcepts: [],
      practicedTopics: [],
    },
    nextRecommendation: {
      topic: focusTopic,
      type: focusType,
      recommendedDifficulty: baseDifficulty,
      decision: evidenceSufficient ? "maintain" : "insufficient_evidence",
      confidence,
      evidenceSufficient,
      insufficientHistory: !evidenceSufficient,
      evidenceProgress: {
        answered: topicAnswered,
        requiredAnswers: 5,
        sessions: topicSessions.length,
        requiredSessions: 2,
      },
      reason: whyThisPractice.difficultyReason,
      whyThisPractice,
      previousPerformance: topicSessions.length > 0
        ? {
            available: true,
            score: topicSessions[0]?.score ?? null,
            accuracy: topicSessions[0]?.accuracy ?? null,
            questions: topicAnswered,
            answered: topicAnswered,
            sessions: topicSessions.length,
          }
        : { available: false, score: null, accuracy: null, questions: 0, answered: 0, sessions: 0 },
      learningObjective: `Build a verified ${focusTopic} baseline and identify concept-level gaps.`,
    },
  };
}

export function PracticeCenterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const querySkill = searchParams.get("skill")

  const { career } = useCareerAgent()
  const targetRole =
    career?.targetRole ||
    career?.career?.profile?.targetRole ||
    "Software Engineer"

  const topGapSkill = useMemo(() => {
    if (querySkill) return querySkill
    const gaps = career?.analysis?.skillGaps || career?.career?.skillGaps || career?.career?.gaps || []
    return gaps[0]?.skill || "JavaScript"
  }, [querySkill, career])

  // ============================================================
  // DASHBOARD STATE (KPIs, History, Performance, Adaptive Workspace)
  // ============================================================
  const [historyList, setHistoryList] = useState([])
  const [performanceData, setPerformanceData] = useState(null)
  const [adaptiveData, setAdaptiveData] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [pageError, setPageError] = useState(null)

  // Adaptive Practice Session Configurator State
  const [adaptiveType, setAdaptiveType] = useState("technical")
  const [adaptiveTopic, setAdaptiveTopic] = useState(() => querySkill || "JavaScript")
  const [adaptiveDifficulty, setAdaptiveDifficulty] = useState("adaptive")
  const [adaptiveCount, setAdaptiveCount] = useState(10)
  const [adaptiveTimeLimit, setAdaptiveTimeLimit] = useState(0)
  const hasUserPickedTopicRef = useRef(Boolean(querySkill))

  // ============================================================
  // CUSTOM TEST BUILDER MODAL STATE
  // ============================================================
  const [showCustomBuilder, setShowCustomBuilder] = useState(false)
  const [customType, setCustomType] = useState("technical")
  const [customTopic, setCustomTopic] = useState(() => querySkill || "JavaScript")
  const [customDifficulty, setCustomDifficulty] = useState(() => searchParams.get("difficulty") || "medium")
  const [customCount, setCustomCount] = useState(10)
  const [customTimeLimitMinutes, setCustomTimeLimitMinutes] = useState(15) // 0 for untimed

  // ============================================================
  // ACTIVE TEST / QUIZ SESSION STATE
  // ============================================================
  const [activeSession, setActiveSession] = useState(null)
  const [sessionTitle, setSessionTitle] = useState("Practice Session")
  const [currentQIndex, setCurrentQIndex] = useState(0)
  const [answersByQuestion, setAnswersByQuestion] = useState({}) // { [qId]: selectedOption }
  const [liveFeedbackByQuestion, setLiveFeedbackByQuestion] = useState({}) // { [qId]: answer feedback & adaptationUpdate }
  const [checkingAnswer, setCheckingAnswer] = useState(false)
  const questionStartTimesRef = useRef({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sessionResult, setSessionResult] = useState(null)
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false)

  // Timer State
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(null)
  const timerIntervalRef = useRef(null)
  const handleFinalSubmitRef = useRef(null)

  // Reviewing a historical test modal state
  const [historicalReviewSession, setHistoricalReviewSession] = useState(null)
  const [loadingHistoricalReview, setLoadingHistoricalReview] = useState(false)

  // ============================================================
  // LOAD DASHBOARD DATA
  // ============================================================
  const loadDashboardData = async (topicParam = null) => {
    try {
      return await Promise.allSettled([
        practiceService.getHistory({ limit: 15 }),
        practiceService.getPerformance(),
        typeof practiceService.getAdaptiveOverview === "function"
          ? practiceService.getAdaptiveOverview({ topic: topicParam || undefined })
          : Promise.resolve(null),
      ])
    } catch (err) {
      console.warn("Could not load practice history/performance:", err)
      return []
    } finally {
      setDashboardLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    loadDashboardData(querySkill).then((results) => {
      if (!active) return
      const [histRes, perfRes, adaptiveRes] = results
      if (histRes?.status === "fulfilled" && Array.isArray(histRes.value)) setHistoryList(histRes.value)
      if (perfRes?.status === "fulfilled" && perfRes.value) setPerformanceData(perfRes.value)
      if (adaptiveRes?.status === "fulfilled" && adaptiveRes.value) {
        setAdaptiveData(adaptiveRes.value)
        if (!hasUserPickedTopicRef.current && adaptiveRes.value?.nextRecommendation?.topic) {
          setAdaptiveTopic(adaptiveRes.value.nextRecommendation.topic)
          if (adaptiveRes.value?.nextRecommendation?.type) {
            setAdaptiveType(adaptiveRes.value.nextRecommendation.type)
          }
        }
      }
    })
    return () => { active = false }
  }, [querySkill])

  const refreshDashboardData = async (topicParam = adaptiveTopic) => {
    const results = await loadDashboardData(topicParam)
    const [histRes, perfRes, adaptiveRes] = results
    if (histRes?.status === "fulfilled" && Array.isArray(histRes.value)) setHistoryList(histRes.value)
    if (perfRes?.status === "fulfilled" && perfRes.value) setPerformanceData(perfRes.value)
    if (adaptiveRes?.status === "fulfilled" && adaptiveRes.value) {
      setAdaptiveData(adaptiveRes.value)
    }
  }

  // ============================================================
  // TIMER ENGINE FOR ACTIVE TEST
  // ============================================================
  useEffect(() => {
    if (timeRemainingSeconds === null || timeRemainingSeconds === undefined) {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
      return
    }

    if (timeRemainingSeconds <= 0 && activeSession && !sessionResult && !isSubmitting) {
      // Auto-submit when time expires
      handleFinalSubmitRef.current?.()
      return
    }

    timerIntervalRef.current = setInterval(() => {
      setTimeRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timerIntervalRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    }
  }, [timeRemainingSeconds, activeSession, sessionResult, isSubmitting])

  // Track start time for current question
  useEffect(() => {
    if (activeSession && activeSession.questions?.[currentQIndex]) {
      const q = activeSession.questions[currentQIndex]
      const qId = q.questionId || `q_${currentQIndex + 1}`
      questionStartTimesRef.current[qId] ||= Date.now()
    }
  }, [activeSession, currentQIndex])

  // ============================================================
  // START PRACTICE SESSION HANDLERS
  // ============================================================
  const startSession = async ({
    type = "technical",
    topic = "JavaScript",
    difficulty = "medium",
    count = 10,
    timeLimitMinutes = 0,
    title = null,
    adaptiveMode,
  }) => {
    try {
      setIsSubmitting(true)
      setPageError(null)
      setSessionResult(null)
      setAnswersByQuestion({})
      setLiveFeedbackByQuestion({})
      setCurrentQIndex(0)
      setSubmitConfirmOpen(false)

      const displayTitle = title || `${topic} Practice Test`
      setSessionTitle(displayTitle)

      const result = await practiceService.createSession({
        type,
        topic,
        difficulty,
        count,
        careerGoal: targetRole,
        adaptiveMode: adaptiveMode !== undefined ? adaptiveMode : difficulty === "adaptive",
      })

      if (result?.sessionId && Array.isArray(result.questions) && result.questions.length > 0) {
        setActiveSession(result)
        const durationSec = timeLimitMinutes > 0 ? timeLimitMinutes * 60 : null
        setTimeRemainingSeconds(durationSec)
      } else if (result?.sessionId && Array.isArray(result.questions) && result.questions.length === 0) {
        setPageError(`You have completed all available questions for ${topic}. Please try another topic or review your Learning Path.`)
      } else {
        throw new Error("Invalid session created from Practice Engine.")
      }
    } catch (err) {
      setPageError(err?.response?.data?.message || err.message || "Failed to start practice session.")
    } finally {
      setIsSubmitting(false)
      setShowCustomBuilder(false)
    }
  }

  // Quick Preset Click
  const handleQuickPreset = (preset) => {
    startSession({
      type: preset.type,
      topic: preset.topic,
      difficulty: "medium",
      count: 10,
      timeLimitMinutes: 10,
      title: `${preset.label} Quick Practice`,
    })
  }

  // Company Mock Test Click
  const handleCompanyMock = (template) => {
    startSession({
      type: template.primaryType,
      topic: template.primaryTopic,
      difficulty: template.difficulty,
      count: template.count,
      timeLimitMinutes: template.durationMinutes,
      title: template.companyName,
    })
  }

  // Custom Test Builder Submit
  const handleCustomBuilderSubmit = (e) => {
    e?.preventDefault()
    startSession({
      type: customType,
      topic: customTopic,
      difficulty: customDifficulty,
      count: customCount,
      timeLimitMinutes: customTimeLimitMinutes,
      title: `Custom ${customTopic} Test`,
    })
  }

  // ============================================================
  // TEST NAVIGATION & ANSWER RECORDING
  // ============================================================
  const currentQ = activeSession?.questions?.[currentQIndex]
  const currentQId = currentQ?.questionId || `q_${currentQIndex + 1}`
  const currentSelectedOption = answersByQuestion[currentQId] || null

  const handleSelectOption = (optionText) => {
    if (!currentQId || sessionResult || liveFeedbackByQuestion[currentQId]) return
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentQId]: optionText,
    }))
  }

  const handleCheckCurrentAnswer = async () => {
    if (!activeSession?.sessionId || !currentQId || !currentSelectedOption || checkingAnswer) return
    if (typeof practiceService.submitAnswer !== "function") return
    try {
      setCheckingAnswer(true)
      const startTime = questionStartTimesRef.current[currentQId] || Date.now()
      const timeTakenSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000))
      const feedback = await practiceService.submitAnswer({
        sessionId: activeSession.sessionId,
        questionId: currentQId,
        selectedOption: currentSelectedOption,
        timeTakenSeconds,
      })
      if (feedback) {
        setLiveFeedbackByQuestion((prev) => ({
          ...prev,
          [currentQId]: feedback,
        }))
        if (
          feedback.adaptationUpdate?.nextQuestionReplaced &&
          feedback.adaptationUpdate?.nextQuestion &&
          typeof feedback.adaptationUpdate.nextQuestionIndex === "number"
        ) {
          const swapIdx = feedback.adaptationUpdate.nextQuestionIndex
          const replacement = feedback.adaptationUpdate.nextQuestion
          setActiveSession((prev) => {
            if (!prev?.questions) return prev
            const updatedQuestions = [...prev.questions]
            updatedQuestions[swapIdx] = replacement
            return {
              ...prev,
              difficulty: feedback.adaptationUpdate.toDifficulty || prev.difficulty,
              currentDifficulty: feedback.adaptationUpdate.toDifficulty || prev.currentDifficulty,
              questions: updatedQuestions,
            }
          })
        } else if (feedback.adaptationUpdate?.toDifficulty) {
          setActiveSession((prev) => (prev ? { ...prev, currentDifficulty: feedback.adaptationUpdate.toDifficulty } : prev))
        }
      }
    } catch (err) {
      setPageError(err?.response?.data?.message || err.message || "Could not evaluate answer.")
    } finally {
      setCheckingAnswer(false)
    }
  }

  const handleJumpToQuestion = (index) => {
    if (index >= 0 && index < (activeSession?.questions?.length || 0)) {
      setCurrentQIndex(index)
    }
  }

  // Number of answered questions
  const answeredCount = useMemo(() => {
    if (!activeSession?.questions) return 0
    return activeSession.questions.filter((q) => {
      const qId = q.questionId || ""
      return Boolean(answersByQuestion[qId])
    }).length
  }, [activeSession, answersByQuestion])

  const unansweredCount = useMemo(() => {
    if (!activeSession?.questions) return 0
    return Math.max(0, activeSession.questions.length - answeredCount)
  }, [activeSession, answeredCount])

  // Next Question Button
  const handleNextQuestion = () => {
    if (activeSession && currentQIndex + 1 < activeSession.questions.length) {
      setCurrentQIndex((prev) => prev + 1)
    }
  }

  // Previous Question Button
  const handlePrevQuestion = () => {
    if (currentQIndex > 0) {
      setCurrentQIndex((prev) => prev - 1)
    }
  }

  // Trigger Submit Request (with Confirmation modal if unanswered remain)
  const handlePromptSubmit = () => {
    if (unansweredCount > 0) {
      setSubmitConfirmOpen(true)
    } else {
      handleFinalSubmit()
    }
  }

  // Execute Actual Submission to Practice Engine
  const handleFinalSubmit = async () => {
    if (!activeSession?.sessionId || isSubmitting) return

    setSubmitConfirmOpen(false)
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)

    try {
      setIsSubmitting(true)
      const finalAnswers = (activeSession.questions || []).map((q, idx) => {
        const qId = q.questionId || `q_${idx + 1}`
        const chosen = answersByQuestion[qId] || ""
        const startTime = questionStartTimesRef.current[qId] || Date.now()
        const timeTakenSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000))

        return {
          questionId: qId,
          selectedOption: chosen,
          answer: chosen,
          timeTakenSeconds,
        }
      })

      const evalResult = await practiceService.submitSession({
        sessionId: activeSession.sessionId,
        answers: finalAnswers,
      })

      setSessionResult(evalResult)
      refreshDashboardData()
    } catch (err) {
      setPageError(err?.response?.data?.message || err.message || "Failed to evaluate test submission.")
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    handleFinalSubmitRef.current = handleFinalSubmit
  })

  // Exit / Close Test
  const handleCloseActiveTest = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    setActiveSession(null)
    setSessionResult(null)
    setAnswersByQuestion({})
    setLiveFeedbackByQuestion({})
    setCurrentQIndex(0)
    setTimeRemainingSeconds(null)
    setSubmitConfirmOpen(false)
    refreshDashboardData()
  }

  // Weak topics extracted from active test evaluation
  const weakTopics = useMemo(() => {
    if (!sessionResult?.results) return []
    return identifyWeakTopics(sessionResult.results)
  }, [sessionResult])

  // Review a historical session from history table
  const handleReviewPastSession = async (sessionId) => {
    try {
      setLoadingHistoricalReview(true)
      const detail = await practiceService.getSession(sessionId)
      if (detail) {
        setHistoricalReviewSession(detail)
      }
    } catch (err) {
      setPageError(err?.response?.data?.message || err.message || "Could not load session review.")
    } finally {
      setLoadingHistoricalReview(false)
    }
  }

  // Derive effective Adaptive Workspace state (backend intelligence with honest local fallback)
  const fallbackAdaptive = useMemo(
    () =>
      buildClientAdaptiveFallback({
        historyList,
        performanceData,
        career,
        focusTopic: adaptiveTopic || topGapSkill,
        focusType: adaptiveType,
      }),
    [historyList, performanceData, career, adaptiveTopic, adaptiveType, topGapSkill]
  )

  const effectiveAdaptive = adaptiveData || fallbackAdaptive
  const completedSessionsCount = effectiveAdaptive?.overview?.sessions ?? performanceData?.sessions ?? historyList.length ?? 0
  const attemptedQuestionsCount = effectiveAdaptive?.overview?.attemptedQuestions ?? performanceData?.overall?.attemptedQuestions ?? performanceData?.attemptedQuestions ?? 0
  const averageScoreValue = effectiveAdaptive?.overview?.overallScore ?? performanceData?.overall?.score ?? performanceData?.score ?? null
  const overallAccuracyValue = effectiveAdaptive?.overview?.overallAccuracy ?? performanceData?.overall?.accuracy ?? performanceData?.accuracy ?? null

  const availableAdaptiveTopics = useMemo(() => {
    const domain = PRACTICE_DOMAINS.find((d) => d.type === adaptiveType)
    const base = domain?.supportedTopics || ["JavaScript", "React", "Python", "SQL"]
    const extras = [
      adaptiveTopic,
      topGapSkill,
      ...(effectiveAdaptive?.skillIntelligence?.improvingSkills || []).map((s) => s.skill),
      ...(effectiveAdaptive?.skillIntelligence?.strongSkills || []).map((s) => s.skill),
    ].filter(Boolean)
    return Array.from(new Set([...base, ...extras]))
  }, [adaptiveType, adaptiveTopic, topGapSkill, effectiveAdaptive])

  const selectedTopicRecommendation = useMemo(() => {
    const rec = effectiveAdaptive?.nextRecommendation
    if (!rec) return fallbackAdaptive.nextRecommendation
    const selectedLower = String(adaptiveTopic || "").trim().toLowerCase()
    if (!selectedLower || String(rec.topic || "").trim().toLowerCase() === selectedLower) {
      return rec
    }
    const practicedMatch = (effectiveAdaptive?.skillIntelligence?.practicedTopics || []).find(
      (item) => String(item.skill || "").trim().toLowerCase() === selectedLower
    )
    if (practicedMatch?.adaptation) {
      const ad = practicedMatch.adaptation
      return {
        ...rec,
        topic: practicedMatch.skill,
        type: practicedMatch.type || adaptiveType,
        recommendedDifficulty: ad.recommendedDifficulty,
        decision: ad.decision,
        evidenceSufficient: ad.evidenceSufficient,
        insufficientHistory: !ad.evidenceSufficient,
        evidenceProgress: {
          answered: ad.answered,
          requiredAnswers: ad.requiredAnswers || 5,
          sessions: ad.sessions,
          requiredSessions: ad.requiredSessions || 2,
        },
        reason: ad.reason,
        whyThisPractice: {
          topicReason: `Selected ${practicedMatch.skill} based on your ${practicedMatch.accuracy ?? "measured"}% accuracy across ${practicedMatch.answered} answered questions.`,
          difficultyReason: ad.reason,
          weakConcepts: (effectiveAdaptive?.skillIntelligence?.weakConcepts || [])
            .filter((wc) => String(wc.topic || "").toLowerCase() === selectedLower)
            .map((wc) => wc.concept),
        },
        previousPerformance: {
          available: true,
          score: practicedMatch.score,
          accuracy: practicedMatch.accuracy,
          questions: practicedMatch.questions,
          answered: practicedMatch.answered,
          sessions: ad.sessions,
          lastPracticedAt: practicedMatch.lastPracticedAt,
        },
        learningObjective: `Practice ${practicedMatch.skill} at ${ad.recommendedDifficulty} difficulty based on your ${practicedMatch.accuracy ?? "measured"}% topic performance.`,
      }
    }
    return {
      ...rec,
      topic: adaptiveTopic,
      type: adaptiveType,
      recommendedDifficulty: "medium",
      decision: "insufficient_evidence",
      evidenceSufficient: false,
      insufficientHistory: true,
      evidenceProgress: { answered: 0, requiredAnswers: 5, sessions: 0, requiredSessions: 2 },
      reason: `No completed practice history exists for ${adaptiveTopic} yet. Complete at least 5 answered questions across 2 sessions before difficulty adapts.`,
      whyThisPractice: {
        topicReason: `No completed attempts in ${adaptiveTopic} yet — establishing a clean baseline for ${targetRole}.`,
        difficultyReason: "Holding medium baseline until at least 5 answered questions across 2 sessions are completed.",
        weakConcepts: [],
      },
      previousPerformance: { available: false, score: null, accuracy: null, questions: 0, answered: 0, sessions: 0 },
      learningObjective: `Establish a verified ${adaptiveTopic} baseline across ${targetRole} concepts.`,
    }
  }, [effectiveAdaptive, fallbackAdaptive, adaptiveTopic, adaptiveType, targetRole])

  const handleSelectAdaptiveType = (nextType) => {
    setAdaptiveType(nextType)
    const domain = PRACTICE_DOMAINS.find((d) => d.type === nextType)
    if (domain?.defaultTopic) {
      hasUserPickedTopicRef.current = true
      setAdaptiveTopic(domain.defaultTopic)
    }
  }

  const handleSelectAdaptiveSkill = (skillName, skillType) => {
    if (!skillName) return
    hasUserPickedTopicRef.current = true
    setAdaptiveTopic(skillName)
    if (skillType) setAdaptiveType(skillType)
  }

  const handleStartAdaptiveSession = () => {
    startSession({
      type: adaptiveType,
      topic: adaptiveTopic,
      difficulty: adaptiveDifficulty,
      count: adaptiveCount,
      timeLimitMinutes: adaptiveTimeLimit,
      adaptiveMode: true,
      title: `Adaptive ${adaptiveTopic} Practice`,
    })
  }

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      {/* ============================================================ */}
      {/* 1. CAREERFORGE PAGE HEADER                                   */}
      {/* ============================================================ */}
      <PageHeader
        eyebrow="CAREERFORGE ASSESSMENT & TEST PREPARATION"
        title="Practice"
        description="Build your skills through targeted practice, adaptive skill intelligence, mock tests, and assessments."
        badge="Adaptive AI Practice"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/coding")}
              title="Launch Hands-On Multi-Language Coding Platform"
            >
              <FiLayers className="mr-1.5 text-cyan-400" /> Coding Arena
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowCustomBuilder(true)}
              title="Build Custom Practice Mock Test"
            >
              <FiSliders className="mr-1.5" /> Create Custom Test
            </Button>
          </div>
        }
      />

      {/* Global Error Banner */}
      {pageError && (
        <Alert
          tone="rose"
          title="Practice Notice"
          message={pageError}
          action={
            <button
              onClick={() => setPageError(null)}
              className="text-xs font-bold text-rose-300 hover:text-rose-100 cursor-pointer"
            >
              Dismiss
            </button>
          }
        />
      )}

      {/* ============================================================ */}
      {/* 2. ADAPTIVE PRACTICE OVERVIEW & MEASURED KPIS                */}
      {/* ============================================================ */}
      <AdaptiveOverviewHero
        loading={dashboardLoading}
        coachSummary={effectiveAdaptive?.coachSummary}
        learningProgress={effectiveAdaptive?.learningProgress}
        overview={effectiveAdaptive?.overview}
        nextRecommendation={selectedTopicRecommendation}
        targetRole={targetRole}
        topGapSkill={topGapSkill}
        completedCount={completedSessionsCount}
        attemptedCount={attemptedQuestionsCount}
        avgScore={averageScoreValue}
        avgAccuracy={overallAccuracyValue}
        skillIntelligence={effectiveAdaptive?.skillIntelligence}
        isSubmitting={isSubmitting}
        onStartAdaptiveSession={handleStartAdaptiveSession}
      />

      {/* ============================================================ */}
      {/* 3. PRIMARY WORKSPACE: AI ADAPTIVE ENGINE & SKILL INTELLIGENCE*/}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7">
          <AdaptiveRecommendationPanel
            recommendation={selectedTopicRecommendation}
            selectedTopic={adaptiveTopic}
            selectedType={adaptiveType}
            selectedDifficulty={adaptiveDifficulty}
            selectedCount={adaptiveCount}
            selectedTimeLimit={adaptiveTimeLimit}
            isSubmitting={isSubmitting}
            availableTopics={availableAdaptiveTopics}
            onSelectTopic={(t) => handleSelectAdaptiveSkill(t, adaptiveType)}
            onSelectType={handleSelectAdaptiveType}
            onSelectDifficulty={setAdaptiveDifficulty}
            onSelectCount={setAdaptiveCount}
            onSelectTimeLimit={setAdaptiveTimeLimit}
            onStartAdaptiveSession={handleStartAdaptiveSession}
          />
        </div>
        <div className="xl:col-span-5">
          <SkillIntelligencePanel
            skillIntelligence={effectiveAdaptive?.skillIntelligence}
            activeTopic={adaptiveTopic}
            isSubmitting={isSubmitting}
            onSelectSkill={handleSelectAdaptiveSkill}
            onPracticeSkill={(skillName, skillType, recDiff) => {
              handleSelectAdaptiveSkill(skillName, skillType)
              startSession({
                type: skillType || "technical",
                topic: skillName,
                difficulty: recDiff || "adaptive",
                count: 10,
                timeLimitMinutes: 0,
                adaptiveMode: true,
                title: `${skillName} Focused Practice`,
              })
            }}
          />
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. QUICK PRACTICE BAR                                        */}
      {/* ============================================================ */}
      <Card variant="default" className="p-5 md:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 text-sm">
              <FiZap />
            </span>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Quick Practice
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Launch immediate 10-question timed practice drill in 1 click
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {querySkill && (
            <button
              onClick={() =>
                startSession({
                  title: `${querySkill} Targeted Practice`,
                  type: "technical",
                  topic: querySkill,
                  difficulty: "medium",
                  count: 10,
                  timeLimitMinutes: 15,
                })
              }
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              <FiZap className="text-amber-300" />
              <span>Targeted Drill: {querySkill}</span>
            </button>
          )}
          {QUICK_PRACTICE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              onClick={() => handleQuickPreset(preset)}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-300 text-xs font-semibold text-slate-700 hover:text-indigo-900 transition cursor-pointer disabled:opacity-50"
            >
              <span className="text-[10px] uppercase font-bold text-slate-400">
                {preset.category}
              </span>
              <span>•</span>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* ============================================================ */}
      {/* 4. PRACTICE CATEGORIES (4 MAIN DOMAINS)                      */}
      {/* ============================================================ */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Practice Categories
            </h2>
            <p className="text-xs text-slate-500">
              Explore domain-specific question pools with configurable difficulty
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRACTICE_DOMAINS.map((domain) => {
            const Icon = domain.icon
            if (domain.isExternalRoute) return null

            return (
              <Card
                key={domain.id}
                variant="default"
                className="p-5 md:p-6 flex flex-col justify-between space-y-4 hover:border-slate-300 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge tone={domain.tone}>{domain.badge}</Badge>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 text-base">
                      <Icon />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {domain.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {domain.subtitle}
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {domain.description}
                  </p>

                  {/* Topic Pills */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Popular Topics:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {domain.supportedTopics.slice(0, 6).map((topic) => (
                        <button
                          key={topic}
                          onClick={() =>
                            startSession({
                              type: domain.type,
                              topic,
                              difficulty: "medium",
                              count: 10,
                              title: `${topic} Assessment`,
                            })
                          }
                          disabled={isSubmitting}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 border border-slate-200/60 hover:border-indigo-200 text-[11px] font-semibold text-slate-700 hover:text-indigo-900 transition cursor-pointer"
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <FiClock className="text-xs" />
                    <span>~10 mins per test</span>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      startSession({
                        type: domain.type,
                        topic: domain.defaultTopic,
                        difficulty: "medium",
                        count: 10,
                        title: `${domain.title} Comprehensive`,
                      })
                    }
                    disabled={isSubmitting}
                  >
                    Start Domain Test <FiArrowRight className="ml-1" />
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 5. COMPANY-STYLE MOCK TESTS (SIMULATED PREPARATION)          */}
      {/* ============================================================ */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Company-Style Preparation Tests
            </h2>
            <p className="text-xs text-slate-500">
              Curated mock assessments structured around standard hiring exam formats and sectional time distributions
            </p>
          </div>
          <Badge tone="indigo" size="xs">
            Simulated Exam Patterns
          </Badge>
        </div>

        {/* Safety & Authenticity Disclaimer */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
          <FiAlertCircle className="text-indigo-600 shrink-0 text-sm mt-0.5" />
          <p className="leading-relaxed">
            <strong>Preparation Notice:</strong> These tests are simulation mock assessments designed to help candidates practice standard question structures (Aptitude, Logical, Verbal, and Technical). CareerForge is not affiliated with or endorsed by these companies.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {COMPANY_MOCK_TEST_TEMPLATES.map((template) => {
            return (
              <Card
                key={template.id}
                variant="default"
                className="p-5 flex flex-col justify-between space-y-3 hover:border-indigo-200 transition"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Badge tone="indigo" size="xs">{template.badge}</Badge>
                    <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                      <FiClock className="text-xs" /> {template.durationMinutes} mins
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {template.companyName}
                    </h3>
                    <p className="text-[11px] text-indigo-600 font-semibold mt-0.5">
                      {template.subtitle}
                    </p>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    {template.description}
                  </p>

                  <div className="space-y-1 pt-1 text-[11px] text-slate-600">
                    <span className="font-bold uppercase tracking-wider text-slate-400 block text-[10px]">
                      Sections:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {template.sections.map((sec, idx) => (
                        <span key={idx} className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-medium">
                          {sec}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    {template.count} Questions
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleCompanyMock(template)}
                    disabled={isSubmitting}
                  >
                    Start Test <FiArrowRight className="ml-1" />
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 6. PERFORMANCE BREAKDOWN BY TYPE                             */}
      {/* ============================================================ */}
      {performanceData?.byType && Object.keys(performanceData.byType).length > 0 && (
        <Card variant="default" className="p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Performance by Category
              </h3>
              <p className="text-xs text-slate-500">
                Aggregated accuracy and completed questions across tested domains
              </p>
            </div>
            <Badge tone="emerald" size="xs">Live Analytics</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
            {Object.entries(performanceData.byType).map(([typeKey, stats]) => (
              <div key={typeKey} className="rounded-xl border border-slate-200/80 p-3.5 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 capitalize">
                    {typeKey.replace("_", " ")}
                  </span>
                  <span className="text-xs font-black text-indigo-700">
                    {stats.accuracy != null ? `${stats.accuracy}%` : "—"}
                  </span>
                </div>
                <ProgressBar
                  value={stats.accuracy || 0}
                  color={stats.accuracy >= 75 ? "emerald" : stats.accuracy >= 50 ? "indigo" : "amber"}
                  size="sm"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span>{stats.sessions} tests</span>
                  <span>{stats.correctAnswers}/{stats.totalQuestions} correct</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ============================================================ */}
      {/* 7. RECENT PRACTICE HISTORY TABLE                             */}
      {/* ============================================================ */}
      <Card variant="default" className="p-5 md:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Practice History
            </h3>
            <p className="text-xs text-slate-500">
              Review your past test attempts, evaluate explanations, and identify patterns
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {historyList.length} records
          </span>
        </div>

        {dashboardLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : historyList.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-2">
            <p className="font-semibold text-slate-700">No practice tests completed yet</p>
            <p className="text-[11px] max-w-sm mx-auto text-slate-400">
              Start a quick practice session or company mock test above to begin building your verified assessment profile.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
            {historyList.map((item) => (
              <div key={item.sessionId} className="py-3 flex items-center justify-between text-xs gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 capitalize">
                      {item.topic || "Practice Assessment"}
                    </span>
                    <Badge tone="indigo" size="xs">
                      {item.type?.replace("_", " ")}
                    </Badge>
                    <Badge
                      tone={item.difficulty === "hard" ? "rose" : item.difficulty === "medium" ? "amber" : "emerald"}
                      size="xs"
                    >
                      {item.difficulty}
                    </Badge>
                  </div>
                  <span className="text-[11px] text-slate-400 block">
                    {item.completedAt
                      ? new Date(item.completedAt).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Completed"}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-black text-slate-900 block">
                      {item.score != null ? `${item.score}%` : "—"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {item.correctAnswers || 0}/{item.totalQuestions || 10} correct
                    </span>
                  </div>

                  <Button
                    variant="outline"
                    size="xs"
                    disabled={loadingHistoricalReview}
                    onClick={() => handleReviewPastSession(item.sessionId)}
                  >
                    {loadingHistoricalReview ? "Loading…" : "Review Test"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ============================================================ */}
      {/* 8. CUSTOM TEST BUILDER MODAL                                 */}
      {/* ============================================================ */}
      {showCustomBuilder && renderModalPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs cf-modal-portal">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <FiSliders />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Create Custom Test
                  </h3>
                  <p className="text-xs text-slate-500">
                    Configure your personalized assessment parameters
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCustomBuilder(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <FiX className="text-base" />
              </button>
            </div>

            <form onSubmit={handleCustomBuilderSubmit} className="space-y-4 text-xs">
              {/* Category */}
              <div>
                <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                  Test Category
                </label>
                <select
                  value={customType}
                  onChange={(e) => {
                    const newType = e.target.value
                    setCustomType(newType)
                    const found = PRACTICE_DOMAINS.find((d) => d.type === newType)
                    if (found?.supportedTopics?.[0]) {
                      setCustomTopic(found.supportedTopics[0])
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="technical">Technical Concepts</option>
                  <option value="aptitude">Quantitative Aptitude</option>
                  <option value="logical_reasoning">Logical Reasoning</option>
                  <option value="verbal">English / Verbal Ability</option>
                </select>
              </div>

              {/* Subject / Topic */}
              <div>
                <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                  Topic / Skill Focus
                </label>
                <select
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  {(
                    PRACTICE_DOMAINS.find((d) => d.type === customType)?.supportedTopics || [
                      "JavaScript",
                      "Python",
                      "SQL",
                    ]
                  ).map((top) => (
                    <option key={top} value={top}>
                      {top}
                    </option>
                  ))}
                </select>
              </div>

              {/* Difficulty */}
              <div>
                <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                  Difficulty Level
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {["adaptive", "easy", "medium", "hard"].map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setCustomDifficulty(diff)}
                      className={`py-2 text-xs font-bold rounded-xl border capitalize transition cursor-pointer ${
                        customDifficulty === diff
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 ring-1 ring-indigo-500"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  Adaptive uses completed answers in this topic and changes difficulty only after enough evidence across multiple sessions.
                </p>
              </div>

              {/* Questions Count */}
              <div>
                <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                  Number of Questions
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[5, 10, 15, 20, 30].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCustomCount(num)}
                      className={`py-1.5 text-xs font-bold rounded-xl border transition cursor-pointer ${
                        customCount === num
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {num}Q
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Limit */}
              <div>
                <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                  Time Limit
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: "Untimed", mins: 0 },
                    { label: "10 Mins", mins: 10 },
                    { label: "15 Mins", mins: 15 },
                    { label: "30 Mins", mins: 30 },
                  ].map((t) => (
                    <button
                      key={t.mins}
                      type="button"
                      onClick={() => setCustomTimeLimitMinutes(t.mins)}
                      className={`py-1.5 text-xs font-bold rounded-xl border transition cursor-pointer ${
                        customTimeLimitMinutes === t.mins
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 ring-1 ring-indigo-500"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCustomBuilder(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Generating Test…" : "Generate Test →"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 9. SUBMIT CONFIRMATION MODAL                                 */}
      {/* ============================================================ */}
      {submitConfirmOpen && renderModalPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs cf-modal-portal">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 text-xl">
                <FiAlertCircle />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Submit Practice Test?
                </h3>
                <p className="text-xs text-slate-500">
                  You still have {unansweredCount} unanswered question{unansweredCount > 1 ? "s" : ""}.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-amber-50/60 p-3 rounded-xl border border-amber-200/80">
              Unanswered questions will be evaluated as skipped/incorrect. You can return to review them or submit your answers now.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSubmitConfirmOpen(false)}
              >
                Continue Test
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleFinalSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Evaluating…" : "Submit Answers"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 10. HISTORICAL TEST REVIEW MODAL                             */}
      {/* ============================================================ */}
      {historicalReviewSession && renderModalPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs cf-modal-portal">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Badge tone="indigo">{historicalReviewSession.type?.toUpperCase()}</Badge>
                  <Badge tone="emerald">{historicalReviewSession.difficulty}</Badge>
                </div>
                <h3 className="text-lg font-black text-slate-900 capitalize">
                  {historicalReviewSession.topic || "Practice Assessment"} Review
                </h3>
                <p className="text-xs text-slate-500">
                  Score: <strong className="text-indigo-600 font-black">{historicalReviewSession.score}%</strong> • Accuracy: <strong className="text-emerald-600 font-bold">{historicalReviewSession.accuracy}%</strong>
                </p>
              </div>
              <button
                onClick={() => setHistoricalReviewSession(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            {/* Questions List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Question-by-Question Evaluation
              </h4>
              <div className="space-y-3">
                {(historicalReviewSession.results || historicalReviewSession.questions || []).map((res, idx) => {
                  const struct = buildStructuredExplanation(res, res)
                  const isCorrect = Boolean(res.correct || res.isCorrect)

                  return (
                    <div
                      key={idx}
                      className={`rounded-xl p-4 border text-xs space-y-3 ${
                        isCorrect ? "bg-emerald-50/50 border-emerald-200" : "bg-rose-50/50 border-rose-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900 leading-snug">
                          Q{idx + 1}: {res.question}
                        </span>
                        <Badge tone={isCorrect ? "emerald" : "rose"} size="xs">
                          {isCorrect ? "Correct ✓" : "Incorrect ✗"}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-white p-2.5 border border-slate-200/80">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">Your Answer:</span>
                          <span className={`font-semibold ${isCorrect ? "text-emerald-800" : "text-rose-800"}`}>
                            {res.selectedOption || res.answer || "Skipped / Unanswered"}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white p-2.5 border border-slate-200/80">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">Correct Answer:</span>
                          <span className="font-semibold text-emerald-800">
                            {res.correctAnswer}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-lg bg-white/90 p-3 border border-slate-200/80 space-y-2 text-slate-700">
                        {!isCorrect && res.whyIncorrect && (
                          <div className="rounded-lg bg-rose-50 p-2.5 border border-rose-200/70">
                            <strong className="text-rose-800 block text-[10px] uppercase tracking-wider mb-0.5">Why this answer missed</strong>
                            <p className="leading-relaxed text-rose-900">{res.whyIncorrect}</p>
                          </div>
                        )}
                        <div>
                          <strong className="text-slate-900 block text-[10px] uppercase tracking-wider mb-0.5">
                            Simple Explanation:
                          </strong>
                          <p className="leading-relaxed">{struct.simpleExplanation}</p>
                        </div>
                        {struct.example && (
                          <div className="bg-slate-50 p-2 rounded-md font-mono text-[11px] text-slate-800 border border-slate-200/60">
                            <span className="text-[10px] font-sans font-bold text-slate-500 block mb-0.5">Example:</span>
                            {struct.example}
                          </div>
                        )}
                        <div className="text-indigo-900 bg-indigo-50/70 p-2 rounded-md border border-indigo-100">
                          <strong className="block text-[10px] uppercase tracking-wider text-indigo-700 mb-0.5">
                            Key Point:
                          </strong>
                          <span>{struct.keyPoint}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHistoricalReviewSession(null)}
              >
                Close Review
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 11. ACTIVE TEST / RESULT WORKSPACE MODAL                     */}
      {/* ============================================================ */}
      {activeSession && renderModalPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-3 md:p-4 backdrop-blur-xs cf-modal-portal">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-5 md:p-7 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            {sessionResult ? (
              // ============================================================
              // EVALUATION & RESULT SCREEN
              // ============================================================
              <div className="space-y-6">
                {/* Header Title */}
                <div className="text-center space-y-1">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 text-2xl font-black mb-1">
                    <FiAward />
                  </div>
                  <h2 className="text-xl font-black text-slate-900">
                    Test Evaluation Complete
                  </h2>
                  {activeSession.questionSource && (
                    <p className="text-[11px] text-slate-400">
                      Questions: {activeSession.questionSource === "AI" ? "AI generated" : activeSession.questionSource === "hybrid" ? "AI generated with validated bank fill" : "validated practice bank"}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">
                    {sessionTitle} • Difficulty: <span className="font-bold capitalize">{activeSession.difficulty}</span>
                  </p>
                </div>

                {/* Measured Score Summary Box */}
                <div className="rounded-2xl border border-slate-800 bg-slate-950 text-white p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 shadow-sm text-center">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Score
                    </span>
                    <p className="text-2xl md:text-3xl font-black text-white mt-0.5">
                      {sessionResult.score != null ? `${sessionResult.score}%` : "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Accuracy
                    </span>
                    <p className="text-2xl md:text-3xl font-black text-emerald-400 mt-0.5">
                      {sessionResult.accuracy != null ? `${sessionResult.accuracy}%` : "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Results Breakdown
                    </span>
                    <p className="text-sm font-bold text-slate-200 mt-2">
                      <span className="text-emerald-400 font-black">{sessionResult.correctAnswers || 0}</span> Correct •{" "}
                      <span className="text-rose-400 font-black">
                        {(sessionResult.totalQuestions || activeSession.questions.length) - (sessionResult.correctAnswers || 0)}
                      </span>{" "}
                      Wrong
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Adaptive Recommendation
                    </span>
                    <p className="text-xs font-black text-violet-300 mt-2 uppercase">
                      {sessionResult.recommendedDifficulty || activeSession.difficulty}
                    </p>
                  </div>
                </div>

                {/* Measured vs AI Adaptation & Next Practice Decision Card */}
                {(sessionResult.adaptation || (Array.isArray(sessionResult.recommendations) && sessionResult.recommendations.length > 0)) && (
                  <div className="rounded-xl border border-violet-500/30 bg-[#151828] p-4 space-y-2.5 text-xs" aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                        AI Adaptation & Next Practice Recommendation
                      </span>
                      <Badge
                        tone={sessionResult.adaptation?.evidenceSufficient ? "emerald" : "amber"}
                        size="xs"
                      >
                        {sessionResult.adaptation?.evidenceSufficient
                          ? `Decision: ${String(sessionResult.adaptation.decision || "adapted").replace(/_/g, " ")}`
                          : "Insufficient Evidence (5 answers / 2 sessions required)"}
                      </Badge>
                    </div>
                    {sessionResult.adaptation?.reason && (
                      <p className="text-slate-200 leading-relaxed">
                        {sessionResult.adaptation.reason}
                      </p>
                    )}
                    {Array.isArray(sessionResult.recommendations) && sessionResult.recommendations[0] && (
                      <p className="text-sky-300 leading-relaxed">
                        Next step: {sessionResult.recommendations[0]}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-400 font-mono">
                        {sessionResult.adaptation
                          ? `Evidence: ${sessionResult.adaptation.answered ?? 0}/${sessionResult.adaptation.requiredAnswers ?? 5} answers · ${sessionResult.adaptation.sessions ?? 0}/${sessionResult.adaptation.requiredSessions ?? 2} sessions`
                          : "Measured results shown above; recommendations update as history grows."}
                      </span>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          const nextTopic = weakTopics[0]?.topic || activeSession.topic
                          const nextType = activeSession.type
                          const nextDiff = sessionResult.recommendedDifficulty || activeSession.difficulty || "adaptive"
                          handleCloseActiveTest()
                          startSession({
                            type: nextType,
                            topic: nextTopic,
                            difficulty: nextDiff,
                            count: activeSession.questions?.length || 10,
                            title: `Recommended Next: ${nextTopic}`,
                          })
                        }}
                      >
                        Start Recommended Next Session →
                      </Button>
                    </div>
                  </div>
                )}

                {/* Weak Topics Analysis */}
                {weakTopics.length > 0 && (
                  <Card variant="default" className="p-4 md:p-5 space-y-3 bg-amber-50/40 border-amber-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FiAlertCircle className="text-amber-600" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                          Recommended Review & Weak Topics ({weakTopics.length})
                        </h4>
                      </div>
                      <Badge tone="amber" size="xs">Needs Reinforcement</Badge>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {weakTopics.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 rounded-xl bg-white border border-amber-200/80 shadow-2xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900 capitalize block">
                              {item.topic}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {item.incorrectCount} incorrect in this test
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                handleCloseActiveTest()
                                navigate(`/learning?skill=${encodeURIComponent(item.topic)}`)
                              }}
                              className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] cursor-pointer"
                            >
                              Learn This →
                            </button>
                            <button
                              onClick={() => {
                                handleCloseActiveTest()
                                startSession({
                                  type: activeSession.type,
                                  topic: item.topic,
                                  difficulty: activeSession.difficulty,
                                  count: 10,
                                  title: `Reinforcement: ${item.topic}`,
                                })
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                            >
                              Practice
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {/* Question-by-Question Evaluation List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Question-by-Question Detailed Review
                  </h4>

                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {(sessionResult.results || activeSession.questions || []).map((res, idx) => {
                      const isCorrect = Boolean(res.correct || res.isCorrect)
                      const isSkipped = !res.selectedOption && !res.answer
                      const struct = buildStructuredExplanation(res, res)

                      return (
                        <div
                          key={idx}
                          className={`rounded-xl p-4 border text-xs space-y-3 ${
                            isCorrect
                              ? "bg-emerald-50/40 border-emerald-200"
                              : isSkipped
                              ? "bg-slate-50 border-slate-200"
                              : "bg-rose-50/40 border-rose-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-slate-900 leading-snug">
                              Q{idx + 1}: {res.question}
                            </span>
                            <Badge
                              tone={isCorrect ? "emerald" : isSkipped ? "slate" : "rose"}
                              size="xs"
                            >
                              {isCorrect ? "Correct ✓" : isSkipped ? "Skipped —" : "Incorrect ✗"}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                            <div className="rounded-lg bg-white p-2.5 border border-slate-200/80">
                              <span className="font-bold text-slate-500 block text-[10px] uppercase">
                                Your Answer:
                              </span>
                              <span
                                className={`font-semibold ${
                                  isCorrect
                                    ? "text-emerald-800"
                                    : isSkipped
                                    ? "text-slate-400"
                                    : "text-rose-800"
                                }`}
                              >
                                {res.selectedOption || res.answer || "Skipped"}
                              </span>
                            </div>

                            <div className="rounded-lg bg-white p-2.5 border border-slate-200/80">
                              <span className="font-bold text-slate-500 block text-[10px] uppercase">
                                Correct Answer:
                              </span>
                              <span className="font-semibold text-emerald-800">
                                {res.correctAnswer}
                              </span>
                            </div>
                          </div>

                          {/* Simple Explanation Block */}
                          <div className="rounded-lg bg-white/95 p-3 border border-slate-200/80 space-y-2 text-slate-700">
                            {!isCorrect && res.whyIncorrect && (
                              <div className="rounded-lg bg-rose-50 p-2.5 border border-rose-200/70">
                                <strong className="text-rose-800 block text-[10px] uppercase tracking-wider mb-0.5">Why this answer missed</strong>
                                <p className="leading-relaxed text-rose-900">{res.whyIncorrect}</p>
                              </div>
                            )}
                            <div>
                              <strong className="text-slate-900 block text-[10px] uppercase tracking-wider mb-0.5">
                                Simple Explanation:
                              </strong>
                              <p className="leading-relaxed text-slate-600">{struct.simpleExplanation}</p>
                            </div>

                            {struct.example && (
                              <div className="bg-slate-50 p-2 rounded-md font-mono text-[11px] text-slate-800 border border-slate-200/60">
                                <span className="text-[10px] font-sans font-bold text-slate-500 block mb-0.5">
                                  Example:
                                </span>
                                {struct.example}
                              </div>
                            )}

                            <div className="text-indigo-900 bg-indigo-50/70 p-2 rounded-md border border-indigo-100">
                              <strong className="block text-[10px] uppercase tracking-wider text-indigo-700 mb-0.5">
                                Key Point / Remember:
                              </strong>
                              <span>{struct.keyPoint}</span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Ecosystem Bridges */}
                <div className="flex flex-col sm:flex-row items-center gap-2 pt-3 border-t border-slate-100">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      handleCloseActiveTest()
                      navigate(`/learning?skill=${encodeURIComponent(activeSession.topic)}`)
                    }}
                  >
                    <FiBookOpen className="mr-1.5 text-indigo-600" /> Deep Dive in Learning
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      const sessionTopic = activeSession.topic
                      const sessionType = activeSession.type
                      handleCloseActiveTest()
                      startSession({
                        type: sessionType,
                        topic: sessionTopic,
                        difficulty: activeSession.difficulty,
                        count: activeSession.questions?.length || 10,
                        title: `${sessionTopic} Retry`,
                      })
                    }}
                  >
                    <FiRotateCcw className="mr-1.5" /> Retake Test
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={handleCloseActiveTest}
                  >
                    Done & Return
                  </Button>
                </div>
              </div>
            ) : (
              // ============================================================
              // ACTIVE TEST TAKING INTERFACE
              // ============================================================
              <div className="space-y-4">
                {/* Top Test Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                      {activeSession.type?.toUpperCase()} ASSESSMENT
                    </span>
                    <h3 className="text-base font-black text-slate-900">
                      {sessionTitle}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {activeSession.questionSource === "AI" ? "AI-generated questions" : activeSession.questionSource === "hybrid" ? "AI questions with validated bank fill" : "Validated practice bank"}
                      {activeSession.adaptation?.evidenceSufficient ? ` · Adaptive evidence: ${activeSession.adaptation.accuracy}% across ${activeSession.adaptation.sessions} sessions` : " · Building topic history"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {timeRemainingSeconds !== null && (
                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-mono text-xs font-bold border transition ${
                          timeRemainingSeconds < 120
                            ? "bg-rose-50 border-rose-300 text-rose-700 animate-pulse"
                            : "bg-slate-100 border-slate-200 text-slate-800"
                        }`}
                      >
                        <FiClock className="text-xs" />
                        <span>Time Remaining: {formatTimeRemaining(timeRemainingSeconds)}</span>
                      </div>
                    )}
                    <Badge tone="indigo">
                      Question {currentQIndex + 1} of {activeSession.questions?.length || 10}
                    </Badge>
                  </div>
                </div>

                {/* Progress Bar */}
                <ProgressBar
                  value={((currentQIndex + 1) / (activeSession.questions?.length || 10)) * 100}
                  color="indigo"
                  size="sm"
                />

                {/* Question Navigator Grid */}
                <div className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                    <span>Question Navigator:</span>
                    <span>{answeredCount} of {activeSession.questions?.length || 10} Answered</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeSession.questions?.map((q, idx) => {
                      const qId = q.questionId || `q_${idx + 1}`
                      const isAnswered = Boolean(answersByQuestion[qId])
                      const isCurrent = idx === currentQIndex

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleJumpToQuestion(idx)}
                          className={`h-7 w-7 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer ${
                            isCurrent
                              ? "bg-indigo-600 text-white ring-2 ring-indigo-500/40 shadow-xs"
                              : isAnswered
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                          }`}
                          title={`Question ${idx + 1}: ${isAnswered ? "Answered" : "Unanswered"}`}
                        >
                          {idx + 1}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Question Prompt & Option Cards */}
                {currentQ && (() => {
                  const liveFeedback = liveFeedbackByQuestion[currentQId] || null
                  return (
                    <div className="space-y-4 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="indigo" size="xs">
                          Difficulty: {currentQ.difficulty || activeSession.currentDifficulty || activeSession.difficulty || "medium"}
                        </Badge>
                        {currentQ.concept && (
                          <Badge tone="slate" size="xs">
                            Concept: {currentQ.concept}
                          </Badge>
                        )}
                      </div>

                      <h4 className="text-sm md:text-base font-bold text-slate-900 leading-snug">
                        {currentQ.question}
                      </h4>

                      {/* Radio Option Choices (Strictly hidden answers until checked or submitted) */}
                      <div className="space-y-2.5">
                        {currentQ.options?.map((opt, oIdx) => {
                          const isChosen = currentSelectedOption === opt
                          const optionLetter = String.fromCharCode(65 + oIdx)
                          const isCheckedCorrect = liveFeedback && String(liveFeedback.correctAnswer || "") === String(opt)
                          const isCheckedWrong = liveFeedback && isChosen && !liveFeedback.correct

                          return (
                            <div
                              key={oIdx}
                              onClick={() => handleSelectOption(opt)}
                              className={`flex items-center gap-3 rounded-xl p-3.5 border transition text-xs md:text-sm font-medium ${
                                liveFeedback ? "cursor-default" : "cursor-pointer"
                              } ${
                                isCheckedCorrect
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/30"
                                  : isCheckedWrong
                                  ? "border-rose-500 bg-rose-50 text-rose-950 ring-1 ring-rose-500/30"
                                  : isChosen
                                  ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-2 ring-indigo-500/20 shadow-xs"
                                  : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-bold text-xs ${
                                  isCheckedCorrect
                                    ? "bg-emerald-600 text-white"
                                    : isCheckedWrong
                                    ? "bg-rose-600 text-white"
                                    : isChosen
                                    ? "bg-indigo-600 text-white"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {optionLetter}
                              </span>
                              <span className="leading-relaxed">{opt}</span>
                            </div>
                          )
                        })}
                      </div>

                      {/* Coach Immediate Concept Feedback & Next-Step Behavior */}
                      {liveFeedback && (
                        <div
                          aria-live="polite"
                          className={`rounded-xl border p-4 text-xs space-y-2.5 ${
                            liveFeedback.correct
                              ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-100"
                              : "border-rose-500/40 bg-rose-950/60 text-rose-100"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-black uppercase tracking-wider text-[11px]">
                              {liveFeedback.correct ? "Correct ✓ Concept Verified" : "Not Quite ✗ — Review Concept"}
                            </span>
                            {liveFeedback.concept && (
                              <Badge tone={liveFeedback.correct ? "emerald" : "rose"} size="xs">
                                {liveFeedback.concept}
                              </Badge>
                            )}
                          </div>

                          {!liveFeedback.correct && liveFeedback.whyIncorrect && (
                            <p className="text-rose-200 leading-relaxed">
                              <strong>Why this missed:</strong> {liveFeedback.whyIncorrect}
                            </p>
                          )}

                          <p className="text-slate-100 leading-relaxed">
                            <strong>Explanation:</strong> {liveFeedback.explanation}
                          </p>

                          {liveFeedback.adaptationUpdate?.reason && (
                            <div className="rounded-lg bg-slate-950/85 border border-slate-700/80 p-3 text-[11px] text-slate-200">
                              <strong className="text-violet-300 uppercase tracking-wider text-[10px] block mb-0.5">
                                Adaptive Coach Next Step:
                              </strong>
                              <span>{liveFeedback.adaptationUpdate.reason}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })()}

                {/* Footer Navigation & Submit */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleCloseActiveTest}
                      disabled={isSubmitting || checkingAnswer}
                    >
                      Exit Test
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={currentQIndex === 0 || isSubmitting || checkingAnswer}
                      onClick={handlePrevQuestion}
                    >
                      <FiChevronLeft className="mr-1" /> Previous
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeSession.adaptiveMode &&
                      currentSelectedOption &&
                      !liveFeedbackByQuestion[currentQId] &&
                      typeof practiceService.submitAnswer === "function" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCheckCurrentAnswer}
                          disabled={checkingAnswer || isSubmitting}
                        >
                          {checkingAnswer ? "Checking…" : "Check Answer & Feedback"}
                        </Button>
                      )}

                    {currentQIndex + 1 < (activeSession.questions?.length || 0) && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleNextQuestion}
                        disabled={isSubmitting || checkingAnswer}
                      >
                        Next <FiChevronRight className="ml-1" />
                      </Button>
                    )}

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handlePromptSubmit}
                      disabled={isSubmitting || checkingAnswer}
                    >
                      {isSubmitting ? "Evaluating…" : "Submit Test"} <FiCheck className="ml-1" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default PracticeCenterPage
