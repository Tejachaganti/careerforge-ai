import { useState, useMemo, useEffect, useRef, useCallback } from "react"
import { useNavigate, useSearchParams, useLocation, useParams } from "react-router-dom"
import { useLearningAgent } from "../hooks/useLearningAgent"
import learningService from "../services/learning.service"
import PageHeader from "../components/ui/PageHeader"
import {
  Card,
  Badge,
  Button,
  ProgressBar,
  SectionHeader,
  Alert,
  EmptyState,
  Skeleton,
} from "../components/ui/DesignSystem"
import {
  ALL_FLAGSHIP_COURSES,
  getAllCourses,
  getCourseById,
  getLearningPaths,
  calculateCourseProgress,
  getLessonById,
  LEARNING_CATEGORIES,
  deriveRecommendations,
  getFallbackLesson,
  BROWSE_TECHNOLOGIES,
  searchCurriculum,
  searchCurriculumGrouped,
  fetchTopicQuestionBank,
} from "../services/learningWorkspace"
import { resolveDynamicTopic } from "../services/curriculum/dynamicTopicEngine"
import { VERIFIED_RESOURCES, getResourceLinkAttributes } from "../services/curriculum/resourceRegistry"
import QuestionBankHub from "../components/learning/questionBank/QuestionBankHub"
import QuestionCard from "../components/learning/questionBank/QuestionCard"
import ConversationalTutor from "../components/learning/ConversationalTutor"
import StructuredLearningHub from "../components/learning/StructuredLearningHub"
import questionBankService from "../services/questionBank.service"
import {
  FiBookOpen,
  FiCode,
  FiClock,
  FiZap,
  FiCheckCircle,
  FiExternalLink,
  FiRefreshCw,
  FiArrowRight,
  FiArrowLeft,
  FiCheck,
  FiX,
  FiHelpCircle,
  FiAward,
  FiCompass,
  FiChevronRight,
  FiChevronDown,
  FiRotateCcw,
  FiLayers,
  FiSearch,
  FiTerminal,
  FiCpu,
  FiPlus,
  FiVideo,
  FiMenu,
  FiCopy,
  FiCheckSquare,
  FiAlertTriangle,
  FiShield,
  FiMessageCircle,
} from "react-icons/fi"
import { normalizeCanonicalSkill } from "../services/canonicalSkill"

const COMPLETED_LESSONS_STORAGE_KEY = "cf_learning_completed_lessons_v2"
const ACTIVE_COURSE_STORAGE_KEY = "cf_learning_active_course_v2"
const SAVED_RESOURCES_STORAGE_KEY = "cf_learning_saved_resources_v2"
const EMPTY_QUICK_CHECK_STATE = { answers: {}, submitted: false, evaluation: null, copiedCode: false }

function updateScopedState(setState, key, defaults, field, value) {
  setState((previous) => {
    const current = previous[key] || defaults
    const nextValue = typeof value === "function" ? value(current[field]) : value
    return { ...previous, [key]: { ...current, [field]: nextValue } }
  })
}

export function LearningHubPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { tech, topicSlug } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  // Detect dynamic topic routes: /learning/topic/:topicSlug, /learning/:tech/:topicSlug where tech === "topic", or ?topic=...
  const isDynamicRoute = Boolean(
    location.pathname.startsWith("/learning/topic/") ||
    tech === "topic" ||
    (!tech && topicSlug)
  )
  const dynamicSlug = isDynamicRoute
    ? (topicSlug || location.pathname.replace(/^\/learning\/topic\/?/, "").split("/")[0])
    : (searchParams.get("topic") || "")

  // Route / Query parameter extraction (supports clean URLs /learning/python/variables, /learning/topic/:slug, and legacy ?course=...&lesson=...)
  const queryCourse = (!isDynamicRoute && tech && tech !== "topic" && tech !== "path") ? tech : (searchParams.get("course") || "")
  const queryLesson = (!isDynamicRoute && !tech?.startsWith("topic") && !location.pathname.startsWith("/learning/topic/")) ? (topicSlug || searchParams.get("lesson") || "") : ""
  const querySkill = searchParams.get("skill") || location.state?.topic || ""
  const queryRole = searchParams.get("role") || ""
  const queryTab = searchParams.get("tab") || ""

  const { learningData, loading, error, refresh } = useLearningAgent()

  // Persistent user learning records
  const [completedLessons, setCompletedLessons] = useState(() => {
    try {
      const stored = localStorage.getItem(COMPLETED_LESSONS_STORAGE_KEY)
      return stored ? JSON.parse(stored) : {}
    } catch {
      return {}
    }
  })

  const [activeCourseRecord, setActiveCourseRecord] = useState(() => {
    try {
      const stored = localStorage.getItem(ACTIVE_COURSE_STORAGE_KEY)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const [savedResourceIds, setSavedResourceIds] = useState(() => {
    try {
      const stored = localStorage.getItem(SAVED_RESOURCES_STORAGE_KEY)
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })

  // Filter & Global Search states
  const [searchQuery, setSearchQuery] = useState("")
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(-1)
  const searchContainerRef = useRef(null)
  const searchInputRef = useRef(null)
  const courseSearchContainerRef = useRef(null)
  const courseSearchInputRef = useRef(null)

  const [localHubTab, setLocalHubTab] = useState("discover")
  const activeHubTab = queryTab || localHubTab
  const [selectedDynamicTopic, setSelectedDynamicTopic] = useState(() => {
    if (isDynamicRoute) return dynamicSlug || null
    return searchParams.get("topic") || null
  })
  const [topicGeneration, setTopicGeneration] = useState(null)
  const [dynamicTopicRetry, setDynamicTopicRetry] = useState(0)
  const [customTopicInput, setCustomTopicInput] = useState("")

  // Dynamic Topic Quick Check Interactive State
  const [dynamicQuizByLesson, setDynamicQuizByLesson] = useState({})
  const [dynamicIsGrading, setDynamicIsGrading] = useState(false)
  const [dynamicCopiedCode, setDynamicCopiedCode] = useState(false)

  const [sidebarSearch, setSidebarSearch] = useState("")
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [myLearningTab, setMyLearningTab] = useState("active") // "active" | "completed" | "saved"
  const [categoryFilter, setCategoryFilter] = useState("ALL")

  // Deep search across all technologies, modules, and topics
  const curriculumSearchResults = useMemo(() => {
    if (!searchQuery || !searchQuery.trim()) return []
    return searchCurriculum(searchQuery)
  }, [searchQuery])

  // Grouped search results for categorized popover & suggestions
  const groupedSearchResults = useMemo(() => {
    if (!searchQuery || !searchQuery.trim()) return null
    return searchCurriculumGrouped(searchQuery)
  }, [searchQuery])

  // Course Accordion State (open module IDs)
  const [expandedModules, setExpandedModules] = useState({})

  // Quick Check Interactive State in Lesson Room
  const [quickCheckByLesson, setQuickCheckByLesson] = useState({})
  const [isGrading, setIsGrading] = useState(false)

  // YouTube Ingestion Modal State
  const [showYouTubeModal, setShowYouTubeModal] = useState(false)
  const [ytUrl, setYtUrl] = useState("")
  const [ytSkill, setYtSkill] = useState("")
  const [ytLoading, setYtLoading] = useState(false)
  const [ytError, setYtError] = useState(null)
  const [ytSuccess, setYtSuccess] = useState(null)

  // Legacy Lesson Room state (for tests and dynamic backend sessions)
  const [legacyLesson, setLegacyLesson] = useState(null)
  const [legacyLessonLoading, setLegacyLessonLoading] = useState(false)
  const [legacyLessonError, setLegacyLessonError] = useState("")
  const [legacyLessonStep, setLegacyLessonStep] = useState(1) // 1: Concept, 2: Deep Dive, 3: Practical Task, 4: Quiz, 5: Completion
  const [legacyQuizAnswers, setLegacyQuizAnswers] = useState({})
  const [legacyQuizEvaluation, setLegacyQuizEvaluation] = useState(null)

  // Topic Question Bank state
  const [topicQuestionBankState, setTopicQuestionBankState] = useState(null)
  const [qbBookmarks, setQbBookmarks] = useState(() => questionBankService.getBookmarks())
  const [qbAttempts, setQbAttempts] = useState(() => questionBankService.getAttempts())

  const handleToggleQbBookmark = useCallback((qId) => {
    const updated = questionBankService.toggleBookmark(qId)
    setQbBookmarks(updated)
  }, [])

  const handleRecordQbAttempt = useCallback((qId, attemptData) => {
    const updated = questionBankService.recordAttempt(qId, attemptData)
    setQbAttempts((prev) => ({ ...prev, [qId]: updated }))
  }, [])

  const lessonTopRef = useRef(null)
  const pathsSectionRef = useRef(null)
  const browseTechSectionRef = useRef(null)

  // Save completed lessons to localStorage
  const saveLessonCompletion = useCallback((lessonId, score = 100, mastery = "mastered") => {
    setCompletedLessons((prev) => {
      const next = {
        ...prev,
        [lessonId]: {
          completedAt: new Date().toISOString(),
          score,
          mastery,
        },
      }
      try {
        localStorage.setItem(COMPLETED_LESSONS_STORAGE_KEY, JSON.stringify(next))
      } catch (e) {
        console.warn("Storage save failed:", e)
      }
      return next
    })
  }, [])

  // Toggle saved resources
  const toggleSaveResource = useCallback((resourceId) => {
    setSavedResourceIds((prev) => {
      const exists = prev.includes(resourceId)
      const next = exists ? prev.filter((id) => id !== resourceId) : [...prev, resourceId]
      try {
        localStorage.setItem(SAVED_RESOURCES_STORAGE_KEY, JSON.stringify(next))
      } catch (e) {
        console.warn("Storage save failed:", e)
      }
      return next
    })
  }, [])

  // All courses and paths
  const allCourses = useMemo(() => getAllCourses(), [])
  const allPaths = useMemo(() => getLearningPaths(), [])

  // Active course details
  const activeCourse = useMemo(() => {
    if (!queryCourse || queryCourse === "topic" || queryCourse === "path" || isDynamicRoute) return null
    return getCourseById(queryCourse) || null
  }, [queryCourse, isDynamicRoute])

  // Active lesson details
  const activeLessonData = useMemo(() => {
    if (!queryCourse || !queryLesson || queryCourse === "topic" || queryCourse === "path" || isDynamicRoute) return null
    return getLessonById(queryCourse, queryLesson)
  }, [queryCourse, queryLesson, isDynamicRoute])
  const suggestedExpandedModuleId = useMemo(() => {
    if (!activeCourse) return null
    return activeLessonData?.module?.id || calculateCourseProgress(activeCourse, completedLessons).currentModule?.id || activeCourse.modules?.[0]?.id
  }, [activeCourse, activeLessonData, completedLessons])

  // Active dynamic topic lesson (for queries/topics without a flagship course)
  const requestedDynamicTopic = dynamicSlug || searchParams.get("topic") || selectedDynamicTopic
  const curatedDynamicLesson = useMemo(() => {
    if (activeCourse) return null
    if (!requestedDynamicTopic) return null
    return resolveDynamicTopic(requestedDynamicTopic)
  }, [activeCourse, requestedDynamicTopic])
  const generatedDynamicTopic = topicGeneration?.topic === requestedDynamicTopic ? topicGeneration.lesson : null
  const dynamicTopicError = topicGeneration?.topic === requestedDynamicTopic ? topicGeneration.error : null
  const dynamicTopicLoading = Boolean(requestedDynamicTopic && !curatedDynamicLesson && (!topicGeneration || topicGeneration.topic !== requestedDynamicTopic || topicGeneration.loading))
  const activeDynamicLesson = curatedDynamicLesson || generatedDynamicTopic
  const dynamicLessonKey = activeDynamicLesson?.id || requestedDynamicTopic || "no-topic"
  const dynamicQuizDefaults = useMemo(() => {
    const saved = activeDynamicLesson?.learningState || {}
    const results = saved.results || []
    const score = Number(saved.quizScore || 0)
    return {
      answers: Object.fromEntries((saved.answers || []).map((answer) => [answer.questionIndex, answer.selectedOption])),
      submitted: Boolean(saved.quizCompleted),
      evaluation: saved.quizCompleted ? {
        score,
        correct: results.filter((item) => item.correct).length,
        total: activeDynamicLesson?.quickCheck?.length || results.length,
        mastery: score >= 80 ? "mastered" : score >= 60 ? "developing" : "needs_practice",
        results,
      } : null,
    }
  }, [activeDynamicLesson])
  const dynamicQuizState = dynamicQuizByLesson[dynamicLessonKey] || dynamicQuizDefaults
  const dynamicAnswers = dynamicQuizState.answers
  const dynamicSubmitted = dynamicQuizState.submitted
  const dynamicEvaluation = dynamicQuizState.evaluation
  const setDynamicAnswers = useCallback((value) => updateScopedState(setDynamicQuizByLesson, dynamicLessonKey, dynamicQuizDefaults, "answers", value), [dynamicLessonKey, dynamicQuizDefaults])
  const setDynamicSubmitted = useCallback((value) => updateScopedState(setDynamicQuizByLesson, dynamicLessonKey, dynamicQuizDefaults, "submitted", value), [dynamicLessonKey, dynamicQuizDefaults])
  const setDynamicEvaluation = useCallback((value) => updateScopedState(setDynamicQuizByLesson, dynamicLessonKey, dynamicQuizDefaults, "evaluation", value), [dynamicLessonKey, dynamicQuizDefaults])
  const quickCheckKey = `${queryCourse || ""}:${queryLesson || ""}`
  const quickCheckDefaults = EMPTY_QUICK_CHECK_STATE
  const quickCheckState = quickCheckByLesson[quickCheckKey] || quickCheckDefaults
  const quickCheckAnswers = quickCheckState.answers
  const quickCheckSubmitted = quickCheckState.submitted
  const quickCheckEvaluation = quickCheckState.evaluation
  const copiedCode = quickCheckState.copiedCode
  const setQuickCheckAnswers = useCallback((value) => updateScopedState(setQuickCheckByLesson, quickCheckKey, quickCheckDefaults, "answers", value), [quickCheckKey, quickCheckDefaults])
  const setQuickCheckSubmitted = useCallback((value) => updateScopedState(setQuickCheckByLesson, quickCheckKey, quickCheckDefaults, "submitted", value), [quickCheckKey, quickCheckDefaults])
  const setQuickCheckEvaluation = useCallback((value) => updateScopedState(setQuickCheckByLesson, quickCheckKey, quickCheckDefaults, "evaluation", value), [quickCheckKey, quickCheckDefaults])
  const setCopiedCode = useCallback((value) => updateScopedState(setQuickCheckByLesson, quickCheckKey, quickCheckDefaults, "copiedCode", value), [quickCheckKey, quickCheckDefaults])
  const handleSelectQuickCheckOption = (qIdx, opt) => setQuickCheckAnswers((previous) => ({ ...previous, [qIdx]: opt }))
  const topicBankTitle = activeLessonData?.lesson?.title || activeDynamicLesson?.title || ""
  const topicBankSkill = activeCourse?.skills?.[0] || activeCourse?.skill || activeDynamicLesson?.skill || topicBankTitle
  const topicQuestionBankKey = topicBankTitle && topicBankSkill
    ? `${activeCourse?.id || activeDynamicLesson?.id || "topic"}:${topicBankTitle}:${topicBankSkill}`
    : null
  const currentTopicQuestionBankState = topicQuestionBankState?.key === topicQuestionBankKey
    ? topicQuestionBankState
    : null
  const topicQuestionBank = currentTopicQuestionBankState?.bank || null
  const topicQuestionBankError = currentTopicQuestionBankState?.error || null
  const topicQuestionBankLoading = Boolean(topicQuestionBankKey && !currentTopicQuestionBankState)

  useEffect(() => {
    if (!requestedDynamicTopic || curatedDynamicLesson) return
    let current = true
    learningService.generateDynamicTopic({ topic: requestedDynamicTopic, goal: learningData?.targetRole ? `Build skills for a ${learningData.targetRole} role.` : "Learn and apply this topic." })
      .then((lesson) => { if (current) setTopicGeneration({ topic: requestedDynamicTopic, lesson, error: null, loading: false }) })
      .catch((error) => { if (current) setTopicGeneration({ topic: requestedDynamicTopic, lesson: null, error: error?.response?.data?.message || error.message || "Unable to generate this topic right now.", loading: false }) })
    return () => { current = false }
  }, [requestedDynamicTopic, curatedDynamicLesson, learningData?.targetRole, dynamicTopicRetry])

  // Scroll newly selected lessons into view. Quiz state is keyed by lesson identity.
  useEffect(() => {
    if (queryLesson && typeof lessonTopRef.current?.scrollIntoView === "function") {
      lessonTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }, [queryCourse, queryLesson])

  // Fetch canonical Question Bank for current active topic/lesson
  useEffect(() => {
    if (!topicQuestionBankKey) return

    let active = true

    fetchTopicQuestionBank({
      topic: topicBankTitle,
      skill: topicBankSkill,
      role: topicBankSkill,
      sessionId: activeDynamicLesson?.sessionId || null,
      count: 5,
      difficulty: "mixed",
    })
      .then((bank) => {
        if (active) {
          setTopicQuestionBankState({ key: topicQuestionBankKey, bank, error: null })
        }
      })
      .catch((err) => {
        if (active) {
          setTopicQuestionBankState({
            key: topicQuestionBankKey,
            bank: null,
            error: err?.message || "Question Bank unavailable for this topic.",
          })
        }
      })

    return () => {
      active = false
    }
  }, [topicQuestionBankKey, topicBankTitle, topicBankSkill, activeDynamicLesson?.sessionId])

  // Target role & overview stats from learningData
  const targetRole = learningData?.targetRole || queryRole || null
  const learningPlan = useMemo(() => {
    return Array.isArray(learningData?.learningPlan) ? learningData.learningPlan : []
  }, [learningData])

  // Recommendations derived from Career Intelligence
  const recommendations = useMemo(() => {
    return deriveRecommendations({
      learningPlan,
      skillGap: learningData?.skillGap,
      targetRole: targetRole || "",
      querySkill,
      queryRole,
    })
  }, [learningPlan, learningData, targetRole, querySkill, queryRole])

  // Primary continuation hero course calculation
  const primaryContinuation = (() => {
    // 1. If user has a recorded active course in storage
    if (activeCourseRecord?.courseId) {
      const c = getCourseById(activeCourseRecord.courseId)
      if (c) {
        const p = calculateCourseProgress(c, completedLessons)
        return { course: c, progress: p }
      }
    }

    // 2. Find any course in progress (0 < % < 100)
    for (const c of allCourses) {
      const p = calculateCourseProgress(c, completedLessons)
      if (p.completedLessons > 0 && !p.isCompleted) {
        return { course: c, progress: p }
      }
    }

    // 3. Match top learningPlan skill or querySkill
    const matchSkill = querySkill || learningPlan[0]?.skill
    if (!matchSkill) return null
    const matchedCourse = allCourses.find(
      (c) =>
        (Array.isArray(c?.skills) && c.skills.some((s) => s.toLowerCase() === matchSkill.toLowerCase())) ||
        (c?.skill && c.skill.toLowerCase() === matchSkill.toLowerCase()) ||
        c?.title?.toLowerCase().includes(matchSkill.toLowerCase())
    )

    if (!matchedCourse) return null

    const p = calculateCourseProgress(matchedCourse, completedLessons)
    return { course: matchedCourse, progress: p }
  })()

  // Combined resources from learningData and curated materials
  const allResources = useMemo(() => {
    const list = []
    if (Array.isArray(learningData?.resources)) {
      for (const group of learningData.resources) {
        for (const r of group.resources || []) {
          list.push({
            ...r,
            skill: r.skill || group.skill || "Full Stack",
            id: r.id || `${group.skill}-${r.title}`,
          })
        }
      }
    }

    return list
  }, [learningData])

  // Saved resources items
  const savedResourcesList = useMemo(() => {
    return allResources.filter((r) => savedResourceIds.includes(r.id))
  }, [allResources, savedResourceIds])

  // Navigation handlers (support both clean paths /learning/python/variables and search params)
  const handleOpenCourse = useCallback(
    (courseId) => {
      const c = getCourseById(courseId) || { id: courseId, slug: courseId }
      const slug = c.slug || c.id

      if (tech) {
        navigate(`/learning/${slug}`)
      } else if (searchParams.get("course")) {
        setSearchParams({ course: courseId })
      } else {
        navigate(`/learning/${slug}`)
      }

      try {
        const p = calculateCourseProgress(c, completedLessons)
        const targetLessonId = p.currentLesson?.id || c.modules?.[0]?.lessons?.[0]?.id
        localStorage.setItem(
          ACTIVE_COURSE_STORAGE_KEY,
          JSON.stringify({
            courseId: c.id,
            moduleId: p.currentModule?.id || c.modules?.[0]?.id,
            lessonId: targetLessonId,
          })
        )
        setActiveCourseRecord({ courseId: c.id, lessonId: targetLessonId })
      } catch (e) {
        console.warn("Storage update error:", e)
      }
    },
    [tech, searchParams, navigate, setSearchParams, completedLessons]
  )

  const handleOpenLesson = useCallback(
    (courseId, lessonIdOrSlug) => {
      const c = getCourseById(courseId) || { id: courseId, slug: courseId }
      const courseSlug = c.slug || c.id
      const lessonObj = getLessonById(courseId, lessonIdOrSlug)
      const lesSlug = lessonObj?.lesson?.slug || lessonObj?.lesson?.id || lessonIdOrSlug

      if (tech) {
        navigate(`/learning/${courseSlug}/${lesSlug}`)
      } else if (searchParams.get("course")) {
        setSearchParams({ course: courseId, lesson: lessonIdOrSlug })
      } else {
        navigate(`/learning/${courseSlug}/${lesSlug}`)
      }

      setMobileDrawerOpen(false)

      try {
        localStorage.setItem(
          ACTIVE_COURSE_STORAGE_KEY,
          JSON.stringify({ courseId: c.id, lessonId: lessonObj?.lesson?.id || lessonIdOrSlug })
        )
        setActiveCourseRecord({ courseId: c.id, lessonId: lessonObj?.lesson?.id || lessonIdOrSlug })
      } catch (e) {
        console.warn("Storage update error:", e)
      }
    },
    [tech, searchParams, navigate, setSearchParams]
  )

  const handleBackToHub = useCallback(() => {
    setLegacyLesson(null)
    setSelectedDynamicTopic(null)
    if (searchParams.get("course") || searchParams.get("lesson") || searchParams.get("topic")) {
      setSearchParams({})
    }
    navigate("/learning")
  }, [searchParams, setSearchParams, navigate])

  const handleOpenDynamicTopic = useCallback(
    (topicSlugOrQuery) => {
      const normalized = normalizeCanonicalSkill(topicSlugOrQuery)
      const displayBase = normalized.display !== "General" ? normalized.display : String(topicSlugOrQuery).trim()
      const cleanSlug = displayBase.toLowerCase().replace(/\s+/g, "-")
      setSelectedDynamicTopic(cleanSlug)
      navigate(`/learning/topic/${cleanSlug}`)
      setIsSearchOpen(false)
      setSearchQuery("")
      setDynamicAnswers({})
      setDynamicSubmitted(false)
      setDynamicEvaluation(null)
    },
    [navigate, setDynamicAnswers, setDynamicEvaluation, setDynamicSubmitted]
  )

  const handleSubmitDynamicQuickCheck = useCallback(async () => {
    if (!activeDynamicLesson?.quickCheck) return
    const questions = activeDynamicLesson.quickCheck
    const total = questions.length

    if (Object.keys(dynamicAnswers).length === 0) {
      alert("Please select at least one answer before checking.")
      return
    }

    try {
      setDynamicIsGrading(true)
      let correct = 0
      let results
      let scorePercent
      if (generatedDynamicTopic) {
        const saved = await learningService.recordDynamicProgress({
          sessionId: activeDynamicLesson.sessionId,
          answers: activeDynamicLesson.quickCheck.map((_, idx) => ({ questionIndex: idx, selectedOption: dynamicAnswers[idx] || "" })),
        })
        const evaluation = saved?.evaluation || {}
        correct = evaluation.correct || 0
        results = evaluation.results || []
        scorePercent = evaluation.score || 0
        refresh()
      } else {
        results = questions.map((q, idx) => {
          const userChoice = String(dynamicAnswers[idx] || "").trim()
          const isCorrect = userChoice && userChoice.toLowerCase() === String(q.answer).trim().toLowerCase()
          if (isCorrect) correct++
          return { questionIndex: idx, question: q.question, submittedAnswer: userChoice, correctAnswer: q.answer, correct: Boolean(isCorrect), explanation: q.explanation }
        })
        scorePercent = Math.round((correct / total) * 100)
      }
      let mastery = "needs_practice"
      if (scorePercent >= 80) mastery = "mastered"
      else if (scorePercent >= 60) mastery = "developing"

      const evalData = {
        score: scorePercent,
        correct,
        total,
        mastery,
        results,
      }

      setDynamicEvaluation(evalData)
      setDynamicSubmitted(true)
      if (!generatedDynamicTopic || scorePercent >= 80) saveLessonCompletion(activeDynamicLesson.id || activeDynamicLesson.slug, scorePercent, mastery)
    } finally {
      setDynamicIsGrading(false)
    }
  }, [activeDynamicLesson, dynamicAnswers, generatedDynamicTopic, refresh, saveLessonCompletion, setDynamicEvaluation, setDynamicSubmitted])

  const handleBackToCourse = useCallback(() => {
    if (activeCourse) {
      const slug = activeCourse.slug || activeCourse.id
      if (tech) {
        navigate(`/learning/${slug}`)
      } else {
        setSearchParams({ course: activeCourse.id })
      }
    } else {
      handleBackToHub()
    }
  }, [activeCourse, tech, navigate, setSearchParams, handleBackToHub])

  // Global Curriculum Search Selection & Keyboard Navigation
  const handleSelectSearchResult = useCallback(
    (item) => {
      if (!item) return
      if (item.type === "course") {
        handleOpenCourse(item.courseSlug || item.courseId)
      } else if (item.isDynamic) {
        handleOpenDynamicTopic(item.slug || item.topicSlug || item.topicId)
      } else {
        handleOpenLesson(item.courseId, item.topicSlug || item.topicId)
      }
      setIsSearchOpen(false)
      setSelectedSearchIndex(-1)
      setSearchQuery("")
    },
    [handleOpenCourse, handleOpenLesson, handleOpenDynamicTopic]
  )

  const handleSearchKeyDown = useCallback(
    (e) => {
      if (curriculumSearchResults.length === 0) {
        if (e.key === "Escape") {
          setIsSearchOpen(false)
          e.target.blur()
        }
        return
      }

      if (e.key === "ArrowDown") {
        e.preventDefault()
        setIsSearchOpen(true)
        setSelectedSearchIndex((prev) => (prev + 1) % curriculumSearchResults.length)
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setIsSearchOpen(true)
        setSelectedSearchIndex((prev) => (prev <= 0 ? curriculumSearchResults.length - 1 : prev - 1))
      } else if (e.key === "Enter") {
        e.preventDefault()
        const target =
          selectedSearchIndex >= 0
            ? curriculumSearchResults[selectedSearchIndex]
            : curriculumSearchResults[0]
        if (target) {
          handleSelectSearchResult(target)
          e.target.blur()
        }
      } else if (e.key === "Escape") {
        e.preventDefault()
        setIsSearchOpen(false)
        setSelectedSearchIndex(-1)
        e.target.blur()
      }
    },
    [curriculumSearchResults, selectedSearchIndex, handleSelectSearchResult]
  )

  // Click outside to close global search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      const inMainSearch = searchContainerRef.current && searchContainerRef.current.contains(e.target)
      const inCourseSearch = courseSearchContainerRef.current && courseSearchContainerRef.current.contains(e.target)
      if (!inMainSearch && !inCourseSearch) {
        setIsSearchOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Global '/' keyboard shortcut to focus search input
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault()
        const targetInput = searchInputRef.current || courseSearchInputRef.current
        if (targetInput) {
          targetInput.focus()
          targetInput.select()
          setIsSearchOpen(true)
        }
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown)
    return () => window.removeEventListener("keydown", handleGlobalKeyDown)
  }, [])

  // Sync completedLessons from server on mount (non-blocking)
  useEffect(() => {
    learningService.getSkillProgress().then((data) => {
      if (!data?.skills?.length) return
      setCompletedLessons((prev) => {
        const merged = { ...prev }
        for (const skill of data.skills) {
          const key = `skill-${skill.skill || skill.name}`.toLowerCase().replace(/\s+/g, '-')
          if (!merged[key] && (skill.status === 'completed' || Number(skill.progress || 0) >= 80)) {
            merged[key] = { completedAt: skill.updatedAt || new Date().toISOString(), score: Number(skill.progress || 100), mastery: 'mastered' }
          }
        }
        return merged
      })
    }).catch(() => {}) // non-blocking
  }, [])

  // Render search results dropdown popover
  const renderSearchDropdown = (inputRef) => {
    if (!isSearchOpen || !searchQuery.trim()) return null

    return (
      <div
        role="listbox"
        aria-label="Search results"
        className="absolute left-0 sm:right-0 sm:left-auto top-full mt-2 w-full max-w-[calc(100vw-2rem)] sm:w-96 md:w-[480px] max-h-[440px] overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-200 z-50 divide-y divide-slate-100"
      >
        {/* Results Header */}
        <div className="px-3.5 py-2 bg-slate-50 flex items-center justify-between text-[11px] font-medium text-slate-500 border-b border-slate-100">
          <span>
            {curriculumSearchResults.length} {curriculumSearchResults.length === 1 ? "result" : "results"} found
          </span>
          <span className="hidden sm:inline text-slate-400">
            <kbd className="bg-white px-1 py-0.5 rounded border border-slate-200 text-[10px]">↑↓</kbd> navigate{" "}
            <kbd className="bg-white px-1 py-0.5 rounded border border-slate-200 text-[10px]">↵</kbd> select{" "}
            <kbd className="bg-white px-1 py-0.5 rounded border border-slate-200 text-[10px]">esc</kbd> close
          </span>
        </div>

        {/* Results List */}
        {curriculumSearchResults.length > 0 ? (
          <div className="py-1">
            {curriculumSearchResults.map((item, idx) => {
              const isSelected = idx === selectedSearchIndex
              const isCourse = item.type === "course"

              return (
                <div
                  key={isCourse ? `course-${item.courseId}` : `topic-${item.courseId}-${item.topicId}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setSelectedSearchIndex(idx)}
                  onClick={() => handleSelectSearchResult(item)}
                  className={`px-3.5 py-2.5 cursor-pointer transition flex items-start gap-3 ${
                    isSelected ? "bg-indigo-50/80 text-indigo-950" : "hover:bg-slate-50 text-slate-800"
                  }`}
                >
                  {/* Icon */}
                  <div
                    className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                      isCourse
                        ? "bg-amber-100 text-amber-700"
                        : item.skill === "Python"
                        ? "bg-emerald-100 text-emerald-700"
                        : item.skill === "React"
                        ? "bg-blue-100 text-blue-700"
                        : item.skill === "SQL"
                        ? "bg-purple-100 text-purple-700"
                        : "bg-indigo-100 text-indigo-700"
                    }`}
                  >
                    {isCourse ? <FiAward className="text-sm" /> : <FiBookOpen className="text-sm" />}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          isCourse
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {isCourse ? "Full Course" : item.skill}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {isCourse ? item.courseTitle : item.topicTitle}
                      </span>
                      {item.duration && (
                        <span className="text-[10px] text-slate-400 font-medium ml-auto shrink-0 flex items-center gap-0.5">
                          <FiClock className="inline text-[9px]" /> {item.duration}
                        </span>
                      )}
                    </div>

                    {!isCourse && (
                      <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                        <span>{item.courseTitle}</span>
                        <FiChevronRight className="shrink-0 text-slate-300 text-[10px]" />
                        <span className="text-slate-600 font-medium truncate">{item.moduleTitle}</span>
                      </p>
                    )}

                    <p className="text-[11px] text-slate-500 line-clamp-1 leading-snug">
                      {item.snippet}
                    </p>

                    {!isCourse && (item.hasPractice || item.hasCoding) && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        {item.hasPractice && (
                          <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200">
                            ✓ Quiz Check
                          </span>
                        )}
                        {item.hasCoding && (
                          <span className="text-[9px] font-semibold text-indigo-700 bg-indigo-50 px-1 py-0.2 rounded border border-indigo-200">
                            ⚡ Code Challenge
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {/* AI Dynamic Topic Synthesis Bridge */}
            <div className="p-3 bg-gradient-to-r from-indigo-50/90 via-purple-50/80 to-white border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 text-xs shadow-xs">
                  <FiZap />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    Learn &ldquo;{searchQuery}&rdquo; with AI Engine
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    Complete 17-pillar structured lesson with interactive quiz
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={() => handleOpenDynamicTopic(searchQuery)}
                className="shrink-0 text-[11px]"
              >
                Learn Now →
              </Button>
            </div>

            {/* Verified External Documentation matches */}
            {groupedSearchResults?.resources?.length > 0 && (
              <div className="p-2.5 bg-slate-50/80 border-t border-slate-100 space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                  Verified Official Documentation
                </span>
                {groupedSearchResults.resources.slice(0, 2).map((res) => (
                  <a
                    key={res.id}
                    href={res.url}
                    {...getResourceLinkAttributes(res)}
                    className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 transition text-xs group"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FiShield className="text-indigo-600 shrink-0 text-xs" />
                      <span className="font-semibold text-slate-800 group-hover:text-indigo-600 truncate">
                        {res.title}
                      </span>
                    </div>
                    <FiExternalLink className="text-slate-400 text-xs shrink-0 ml-1" />
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-4">
            {/* Instant AI Topic Learning Prompt */}
            <div className="p-3.5 bg-gradient-to-br from-indigo-50 via-purple-50/40 to-white rounded-xl border border-indigo-100 text-left space-y-2.5">
              <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs">
                <FiZap className="text-sm" />
                <span>Instant Topic Learning Engine</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                CareerForge AI can teach you <strong className="text-slate-900">&ldquo;{searchQuery}&rdquo;</strong> right now from fundamental mental models to production code.
              </p>
              <Button
                variant="primary"
                size="xs"
                onClick={() => handleOpenDynamicTopic(searchQuery)}
                className="w-full text-xs font-bold"
              >
                ⚡ Teach Me &ldquo;{searchQuery}&rdquo; (17-Pillar Lesson) →
              </Button>
            </div>

            {/* Verified External Documentation matches */}
            {groupedSearchResults?.resources?.length > 0 && (
              <div className="text-left space-y-1.5 pt-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Verified Official Documentation
                </span>
                {groupedSearchResults.resources.slice(0, 2).map((res) => (
                  <a
                    key={res.id}
                    href={res.url}
                    {...getResourceLinkAttributes(res)}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 hover:border-indigo-300 transition text-xs group"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FiShield className="text-indigo-600 shrink-0 text-xs" />
                      <span className="font-semibold text-slate-800 group-hover:text-indigo-600 truncate">
                        {res.title}
                      </span>
                    </div>
                    <FiExternalLink className="text-slate-400 text-xs shrink-0 ml-1" />
                  </a>
                ))}
              </div>
            )}

            <div className="space-y-1.5 pt-1 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-400">Popular searches:</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {["decorators", "useState", "joins", "python functions", "oop", "async"].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchQuery(term)
                      setIsSearchOpen(true)
                      setSelectedSearchIndex(-1)
                      inputRef?.current?.focus()
                    }}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 border border-slate-200 transition"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Continue learning action
  const handleContinueLearning = useCallback(() => {
    if (primaryContinuation?.course) {
      const targetLesson = primaryContinuation.progress?.currentLesson || primaryContinuation.course.modules?.[0]?.lessons?.[0]
      if (targetLesson) {
        handleOpenLesson(primaryContinuation.course.id, targetLesson.slug || targetLesson.id)
      } else {
        handleOpenCourse(primaryContinuation.course.slug || primaryContinuation.course.id)
      }
    } else {
      setLocalHubTab("courses")
      setSearchParams({ tab: "courses" })
      browseTechSectionRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [primaryContinuation, handleOpenLesson, handleOpenCourse, setSearchParams])

  // Start hero lesson with resilient startSession support
  const handleStartHeroLesson = useCallback(async () => {
    const skill = primaryContinuation?.course?.skill || primaryContinuation?.course?.skills?.[0]
    if (!skill) return
    try {
      const session = await learningService.startSession({
        skill,
        level: "intermediate",
        goal: `Master job-ready ${skill} principles, patterns, and practical implementation.`,
      })
      if (session && session.title) {
        setLegacyLesson(session)
        return
      }
    } catch {
      // In normal browser flow when startSession is not spied/fails, fall through to structured course lesson
    }

    if (primaryContinuation?.course) {
      const targetLesson = primaryContinuation.progress?.currentLesson || primaryContinuation.course.modules?.[0]?.lessons?.[0]
      if (targetLesson) {
        handleOpenLesson(primaryContinuation.course.id, targetLesson.slug || targetLesson.id)
      } else {
        handleOpenCourse(primaryContinuation.course.slug || primaryContinuation.course.id)
      }
    }
  }, [primaryContinuation, handleOpenLesson, handleOpenCourse])

  // Toggle module expansion
  const toggleModule = useCallback((modId) => {
    setExpandedModules((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }))
  }, [])

  // Universal Commander / Global Command Bridge
  useEffect(() => {
    window.__CAREERFORGE_LEARNING__ = {
      continueLearning: handleContinueLearning,
      openCourse: (courseId) => handleOpenCourse(courseId),
      openLesson: (courseId, lessonId) => handleOpenLesson(courseId, lessonId),
      search: (q) => setSearchQuery(q),
      viewPaths: () => {
        handleBackToHub()
        setTimeout(() => {
          pathsSectionRef.current?.scrollIntoView({ behavior: "smooth" })
        }, 100)
      },
      browseTechnologies: () => {
        handleBackToHub()
        setTimeout(() => {
          browseTechSectionRef.current?.scrollIntoView({ behavior: "smooth" })
        }, 100)
      },
    }

    const handleGlobalLearningAction = (e) => {
      const detail = e.detail || {}
      if (detail.action === "continue") handleContinueLearning()
      else if (detail.action === "open_course" && detail.courseId) handleOpenCourse(detail.courseId)
      else if (detail.action === "open_lesson" && detail.courseId && detail.lessonId) handleOpenLesson(detail.courseId, detail.lessonId)
      else if (detail.action === "search") setSearchQuery(detail.query || "")
    }

    window.addEventListener("careerforge:learning-action", handleGlobalLearningAction)
    return () => {
      delete window.__CAREERFORGE_LEARNING__
      window.removeEventListener("careerforge:learning-action", handleGlobalLearningAction)
    }
  }, [handleContinueLearning, handleOpenCourse, handleOpenLesson, handleBackToHub])

  // Handler: Submit Quick Check
  const handleSubmitQuickCheck = useCallback(async () => {
    if (!activeLessonData?.lesson?.quickCheck) return
    const questions = activeLessonData.lesson.quickCheck
    const total = questions.length
    const answersToEvaluate = quickCheckAnswers

    if (Object.keys(answersToEvaluate).length === 0) {
      alert("Please select at least one answer before checking.")
      return
    }

    try {
      setIsGrading(true)
      let correct = 0
      const results = questions.map((q, idx) => {
        const userChoice = String(answersToEvaluate[idx] || "").trim()
        const isCorrect = userChoice && userChoice.toLowerCase() === String(q.answer).trim().toLowerCase()
        if (isCorrect) correct++
        return {
          questionIndex: idx,
          question: q.question,
          submittedAnswer: userChoice,
          correctAnswer: q.answer,
          correct: Boolean(isCorrect),
          explanation: q.explanation,
        }
      })

      const scorePercent = Math.round((correct / total) * 100)
      let mastery = "needs_practice"
      if (scorePercent >= 80) mastery = "mastered"
      else if (scorePercent >= 60) mastery = "developing"

      const evalData = {
        score: scorePercent,
        correct,
        total,
        mastery,
        results,
      }

      setQuickCheckEvaluation(evalData)
      setQuickCheckSubmitted(true)

      // Mark lesson complete
      saveLessonCompletion(activeLessonData.lesson.id, scorePercent, mastery)

      // Sync with backend if possible
      try {
        await learningService.evaluateSession({
          sessionId: `cf-${activeLessonData.lesson.id}`,
          answers: results.map((r) => ({
            questionIndex: r.questionIndex,
            selectedOption: r.submittedAnswer,
            answer: r.submittedAnswer,
          })),
        })
      } catch {
        // Safe resilient fallback
      }
    } finally {
      setIsGrading(false)
    }
  }, [activeLessonData, quickCheckAnswers, saveLessonCompletion, setQuickCheckEvaluation, setQuickCheckSubmitted])

  // Handler: Legacy Lesson Room (for tests and dynamic backend sessions)
  const handleOpenLegacyLesson = useCallback(
    async (skillName) => {
      const targetSkill = skillName || querySkill
      if (!targetSkill) {
        setLegacyLessonError("Choose a topic before starting a lesson.")
        return
      }
      setLegacyLessonError("")
      setLegacyLesson(null)
      setLegacyLessonStep(1)
      setLegacyQuizAnswers({})
      setLegacyQuizEvaluation(null)

      try {
        setLegacyLessonLoading(true)
        const session = await learningService.startSession({
          skill: targetSkill,
          level: "intermediate",
          goal: `Master job-ready ${targetSkill} principles, patterns, and practical implementation.`,
        })

        if (session && session.title && Array.isArray(session.quiz)) {
          setLegacyLesson({ ...session, skill: session.skill || targetSkill })
        } else {
          const fallbackLesson = getFallbackLesson(targetSkill, "Intermediate")
          if (fallbackLesson) setLegacyLesson(fallbackLesson)
          else setLegacyLessonError(`A lesson for ${targetSkill} could not be loaded. Please try again later.`)
        }
      } catch {
        const fallbackLesson = getFallbackLesson(targetSkill, "Intermediate")
        if (fallbackLesson) setLegacyLesson(fallbackLesson)
        else setLegacyLessonError(`A lesson for ${targetSkill} could not be loaded. Please try again later.`)
      } finally {
        setLegacyLessonLoading(false)
      }
    },
    [querySkill]
  )

  const handleSubmitLegacyQuiz = useCallback(async () => {
    if (!legacyLesson || !Array.isArray(legacyLesson.quiz)) return

    const totalQuestions = legacyLesson.quiz.length
    const answeredCount = Object.keys(legacyQuizAnswers).length

    if (answeredCount < totalQuestions) {
      alert(`Please answer all ${totalQuestions} questions before submitting.`)
      return
    }

    try {
      setIsGrading(true)
      const formattedAnswers = legacyLesson.quiz.map((_, idx) => ({
        questionIndex: idx,
        selectedOption: legacyQuizAnswers[idx] || "",
        answer: legacyQuizAnswers[idx] || "",
      }))

      let evalData = null
      if (legacyLesson.sessionId && !legacyLesson.sessionId.startsWith("fallback-")) {
        try {
          const res = await learningService.evaluateSession({
            sessionId: legacyLesson.sessionId,
            answers: formattedAnswers,
          })
          evalData = res?.evaluation || res
        } catch {
          // Fall through to local evaluation
        }
      }

      if (!evalData || typeof evalData.score !== "number") {
        let correctCount = 0
        const results = legacyLesson.quiz.map((q, idx) => {
          const userChoice = String(legacyQuizAnswers[idx] || "").trim()
          const correctAnswer = String(q.answer || "").trim()
          const isCorrect = userChoice.toLowerCase() === correctAnswer.toLowerCase()
          if (isCorrect) correctCount++

          return {
            questionIndex: idx,
            question: q.question,
            submittedAnswer: userChoice,
            correctAnswer: correctAnswer,
            correct: isCorrect,
            explanation: q.explanation || "Official curriculum explanation.",
          }
        })

        const scorePercent = Math.round((correctCount / totalQuestions) * 100)
        let mastery = "needs_practice"
        if (scorePercent >= 90) mastery = "mastered"
        else if (scorePercent >= 70) mastery = "developing"

        evalData = {
          score: scorePercent,
          correct: correctCount,
          total: totalQuestions,
          mastery,
          results,
        }
      }

      setLegacyQuizEvaluation(evalData)
      setLegacyLessonStep(5)
      refresh()
    } finally {
      setIsGrading(false)
    }
  }, [legacyLesson, legacyQuizAnswers, refresh])

  // Ingest YouTube Video Handler
  const handleAddYouTube = async (e) => {
    e.preventDefault()
    if (!ytUrl.trim() || !ytSkill.trim()) return
    try {
      setYtLoading(true)
      setYtError(null)
      const res = await learningService.addYouTubeContent({
        skill: ytSkill.trim(),
        sourceUrl: ytUrl.trim(),
      })
      setYtSuccess(res)
      refresh()
    } catch (err) {
      setYtError(err?.response?.data?.message || err.message || "Failed to process video.")
    } finally {
      setYtLoading(false)
    }
  }

  // Copy code helper
  const handleCopyCode = (code) => {
    if (typeof navigator?.clipboard?.writeText === "function") {
      navigator.clipboard.writeText(code)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
    }
  }

  // Filter sidebar modules and lessons
  const filteredSidebarModules = useMemo(() => {
    if (!activeCourse?.modules) return []
    if (!sidebarSearch.trim()) return activeCourse.modules

    const q = sidebarSearch.trim().toLowerCase()
    return activeCourse.modules
      .map((mod) => {
        const matchesMod = mod.title.toLowerCase().includes(q)
        const matchedLessons = (mod.lessons || []).filter(
          (l) =>
            l.title.toLowerCase().includes(q) ||
            (l.slug && l.slug.toLowerCase().includes(q)) ||
            (l.objective && l.objective.toLowerCase().includes(q))
        )
        if (matchesMod || matchedLessons.length > 0) {
          return {
            ...mod,
            lessons: matchesMod ? mod.lessons : matchedLessons,
          }
        }
        return null
      })
      .filter(Boolean)
  }, [activeCourse, sidebarSearch])

  // Loading State (only block if no direct course or dynamic lesson is active)
  if ((loading || legacyLessonLoading || dynamicTopicLoading) && !activeCourse && !activeDynamicLesson) {
    return (
      <div className="space-y-6 pb-12 max-w-7xl mx-auto px-4 sm:px-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    )
  }

  if (requestedDynamicTopic && dynamicTopicError && !activeDynamicLesson) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        <Alert tone="rose">
          <div className="space-y-3">
            <h3 className="font-bold text-base text-rose-950">Unable to create this learning topic</h3>
            <p className="text-sm">{dynamicTopicError}</p>
            <Button variant="secondary" size="sm" onClick={() => setDynamicTopicRetry((attempt) => attempt + 1)}>Try again</Button>
          </div>
        </Alert>
      </div>
    )
  }

  // Error State (only block if no direct course or dynamic lesson is active)
  if (error && !activeCourse && !activeDynamicLesson) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        <Alert tone="rose">
          <div className="space-y-3">
            <h3 className="font-bold text-base text-rose-950">
              Unable to Load Learning Workspace
            </h3>
            <p className="text-sm mt-1">{error}</p>
            <div className="mt-4 flex gap-3">
              <Button variant="primary" size="sm" onClick={() => refresh()}>
                <FiRefreshCw className="mr-1.5" /> Retry Connection
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate("/dashboard")}>
                Return to Dashboard
              </Button>
            </div>
          </div>
        </Alert>
      </div>
    )
  }

  // Empty State fallback when no learning plan is available and no direct course or skill or dynamic topic is queried
  if (
    learningPlan.length === 0 &&
    !queryCourse &&
    !querySkill &&
    !learningData?.targetRole &&
    !activeDynamicLesson &&
    !isDynamicRoute &&
    !searchParams.get("topic")
  ) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 space-y-6">
        <PageHeader
          title="Learning Hub"
          description="Build the skills you need for your career."
          eyebrow="CAREER SKILL ACCELERATOR"
        />
        <EmptyState
          icon={FiBookOpen}
          title="No active learning plan generated yet"
          description="Configure your career target role in Profile or Career Roadmap to generate targeted, job-ready learning paths."
          action={
            <Button variant="primary" onClick={() => navigate("/profile")}>
              Configure Target Role in Profile
            </Button>
          }
        />
      </div>
    )
  }

  // =========================================================================
  // VIEW 1: LEGACY LESSON ROOM (Maintained for full test compatibility)
  // =========================================================================
  if (legacyLesson) {
    return (
      <div className="space-y-6 pb-16 max-w-5xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <button
            onClick={() => setLegacyLesson(null)}
            className="inline-flex items-center text-sm font-semibold text-slate-600 hover:text-indigo-600 transition"
          >
            <FiArrowLeft className="mr-2" /> Back to Workspace
          </button>
          <Badge variant="primary" size="sm">
            Step {legacyLessonStep} of 5
          </Badge>
        </div>

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Interactive Lesson Room
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
              {legacyLesson.title}
            </h1>
            <p className="text-slate-600 text-sm leading-relaxed">{legacyLesson.objective}</p>
          </div>

          {legacyLessonStep === 1 && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm leading-relaxed text-slate-700">
                {legacyLesson.explanation}
              </div>

              {legacyLesson.beginnerExplanation && (
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-sm text-amber-900 space-y-1">
                  <span className="font-bold block">Plain English Intuition:</span>
                  <p>{legacyLesson.beginnerExplanation}</p>
                </div>
              )}

              {Array.isArray(legacyLesson.keyConcepts) && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">Key Concepts</h4>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    {legacyLesson.keyConcepts.map((kc, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <FiCheck className="text-emerald-600 mt-1 shrink-0" />
                        <span>{kc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button
                variant="primary"
                onClick={() => setLegacyLessonStep(2)}
                className="w-full sm:w-auto"
              >
                Continue to Deep Dive & Examples <FiArrowRight className="ml-2" />
              </Button>
            </div>
          )}

          {legacyLessonStep === 2 && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-900">
                Real-World Production Scenarios & Examples
              </h3>
              {legacyLesson.examples?.map((ex, idx) => (
                <div key={idx} className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <h4 className="text-sm font-bold text-slate-900">{ex.title}</h4>
                  <p className="text-xs text-slate-600">{ex.explanation}</p>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-xs overflow-x-auto">
                    <code>{ex.code}</code>
                  </pre>
                </div>
              ))}

              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setLegacyLessonStep(1)}>
                  <FiArrowLeft className="mr-2" /> Back
                </Button>
                <Button variant="primary" onClick={() => setLegacyLessonStep(3)}>
                  Next: Practical Task <FiArrowRight className="ml-2" />
                </Button>
              </div>
            </div>
          )}

          {legacyLessonStep === 3 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-slate-900">
                  {legacyLesson.practicalTask?.title || "Hands-On Practical Task"}
                </h3>
                <p className="text-sm text-slate-600">
                  {legacyLesson.practicalTask?.description}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-900">
                <span className="font-semibold block mb-1">Expected Outcome:</span>
                {legacyLesson.practicalTask?.expectedOutcome}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={() => setLegacyLessonStep(2)}>
                  <FiArrowLeft className="mr-2" /> Back
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    navigate(
                      `/practice?skill=${encodeURIComponent(legacyLesson.skill || querySkill || "")}`
                    )
                  }
                >
                  <FiZap className="mr-2" /> Open in Practice Arena
                </Button>
                <Button variant="primary" onClick={() => setLegacyLessonStep(4)}>
                  Take Knowledge Check Quiz <FiArrowRight className="ml-2" />
                </Button>
              </div>
            </div>
          )}

          {legacyLessonStep === 4 && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-900">
                {legacyLesson.skill} Comprehension Quiz
              </h3>

              <div className="space-y-6">
                {legacyLesson.quiz?.map((q, qIdx) => (
                  <div key={qIdx} className="space-y-3 p-4 rounded-xl border border-slate-200">
                    <p className="text-sm font-semibold text-slate-900">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-2">
                      {q.options?.map((opt, optIdx) => (
                        <label
                          key={optIdx}
                          className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm"
                        >
                          <input
                            type="radio"
                            name={`legacy-q-${qIdx}`}
                            value={opt}
                            checked={legacyQuizAnswers[qIdx] === opt}
                            onChange={() =>
                              setLegacyQuizAnswers((prev) => ({ ...prev, [qIdx]: opt }))
                            }
                            className="text-indigo-600 focus:ring-indigo-500"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setLegacyLessonStep(3)}>
                  <FiArrowLeft className="mr-2" /> Back
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSubmitLegacyQuiz}
                  disabled={isGrading}
                >
                  {isGrading ? "Grading..." : "Submit & Grade Quiz"}
                </Button>
              </div>
            </div>
          )}

          {legacyLessonStep === 5 && legacyQuizEvaluation && (
            <div className="space-y-6 text-center py-6">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-2xl">
                <FiCheckCircle />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-slate-900">
                  {legacyLesson.skill} Knowledge Verified
                </h3>
                <div className="text-3xl font-black text-slate-900 my-2">
                  {legacyQuizEvaluation.score}%
                </div>
                <p className="text-sm text-slate-600">
                  ({legacyQuizEvaluation.correct} of {legacyQuizEvaluation.total} correct)
                </p>
              </div>
              <div className="inline-block px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                {legacyQuizEvaluation.mastery.toUpperCase()}
              </div>

              <div className="flex justify-center gap-3 pt-4">
                <Button variant="primary" onClick={() => setLegacyLesson(null)}>
                  Return to Workspace
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    )
  }

  // =========================================================================
  // VIEW 2-DYNAMIC: DYNAMIC TOPIC LEARNING ROOM
  // Complete 17-Pillar Structured Educational Platform for Any Topic
  // =========================================================================
  if (activeDynamicLesson && !activeCourse) {
    const isTopicCompleted = Boolean(completedLessons[activeDynamicLesson.id || activeDynamicLesson.slug] || (generatedDynamicTopic?.learningState?.quizCompleted && Number(generatedDynamicTopic.learningState.quizScore) >= 80))

    return (
      <div className="space-y-6 pb-20 max-w-5xl mx-auto px-4 sm:px-6">
        {/* Top Header / Breadcrumbs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 overflow-x-auto py-1">
            <button
              onClick={handleBackToHub}
              className="hover:text-indigo-600 transition flex items-center gap-1 shrink-0 font-semibold"
            >
              <FiBookOpen className="shrink-0" /> Learning Hub
            </button>
            <FiChevronRight className="shrink-0 text-slate-300" />
            <button
              onClick={() => {
                setLocalHubTab("topics")
                setSearchParams({ tab: "topics" })
                handleBackToHub()
              }}
              className="hover:text-indigo-600 transition font-semibold text-slate-700"
            >
              Topics
            </button>
            <FiChevronRight className="shrink-0 text-slate-300" />
            <span className="text-indigo-600 font-bold truncate max-w-[200px] sm:max-w-[280px]">
              {activeDynamicLesson.title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="xs"
              onClick={handleBackToHub}
              className="inline-flex items-center gap-1.5"
            >
              <FiArrowLeft /> Back to Learning Hub
            </Button>
          </div>
        </div>

        {/* Dynamic Topic Educational Workspace (17 Pillars) */}
        <main className="space-y-6">
          <div ref={lessonTopRef} className="space-y-6">
            {/* Topic Header Card */}
            <Card className="p-6 sm:p-7 space-y-4 border-slate-200/80 bg-white shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="indigo" size="xs">
                    {activeDynamicLesson.skill}
                  </Badge>
                  <span className="text-xs text-slate-400">·</span>
                  <Badge variant="neutral" size="xs">
                    {activeDynamicLesson.level || "Intermediate"}
                  </Badge>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                    <FiClock className="text-slate-400" /> {activeDynamicLesson.duration || "~15 mins"}
                  </span>
                  {isTopicCompleted && (
                    <Badge variant="success" size="xs">
                      <FiCheck className="mr-1" /> Lesson Verified
                    </Badge>
                  )}
                </div>

                {/* AI Assistant Quick Prompt Chips */}
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="font-semibold text-slate-400 text-[11px] flex items-center gap-1 mr-1">
                    <FiCpu className="text-indigo-500" /> AI Assistant:
                  </span>
                  <button
                    onClick={() => {
                      window.dispatchEvent(
                        new CustomEvent("careerforge:copilot:open", {
                          detail: { prompt: `Explain ${activeDynamicLesson.title} simply in plain English with an intuitive real-world analogy.` },
                        })
                      )
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium transition text-[11px] border border-indigo-200/60"
                  >
                    💡 Explain simply
                  </button>
                  <button
                    onClick={() => {
                      window.dispatchEvent(
                        new CustomEvent("careerforge:copilot:open", {
                          detail: { prompt: `Give me a realistic production code example for ${activeDynamicLesson.title} with step-by-step comments.` },
                        })
                      )
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-700 font-medium transition text-[11px] border border-violet-200/60"
                  >
                    ⚡ Code example
                  </button>
                  <button
                    onClick={() => {
                      window.dispatchEvent(
                        new CustomEvent("careerforge:copilot:open", {
                          detail: { prompt: `Test my knowledge on ${activeDynamicLesson.title} with a senior software engineering interview question.` },
                        })
                      )
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition text-[11px] border border-slate-200"
                  >
                    🎯 Interview check
                  </button>
                </div>
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {activeDynamicLesson.title}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                  {activeDynamicLesson.objective}
                </p>
              </div>

              {/* PILLAR 1: PREREQUISITES & OBJECTIVES */}
              {Array.isArray(activeDynamicLesson.prerequisites) && activeDynamicLesson.prerequisites.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Prerequisites:
                  </span>
                  {activeDynamicLesson.prerequisites.map((req, rIdx) => (
                    <span
                      key={rIdx}
                      className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs font-medium"
                    >
                      {req}
                    </span>
                  ))}
                </div>
              )}
            </Card>

            {/* PILLAR 2 & 3: EXPLANATION & WHY IT MATTERS */}
            <Card className="p-6 sm:p-7 space-y-4 border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                  <FiBookOpen className="text-base" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Concept Explanation</h2>
              </div>
              <div className="text-sm leading-relaxed text-slate-700 space-y-3">
                <p>{activeDynamicLesson.explanation}</p>
                {activeDynamicLesson.practicalUse && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm text-slate-600 space-y-1">
                    <span className="font-bold text-slate-800 block">Why It Matters in Industry:</span>
                    <p>{activeDynamicLesson.practicalUse}</p>
                  </div>
                )}
              </div>
            </Card>

            {/* PILLAR 4: PLAIN ENGLISH INTUITION */}
            {activeDynamicLesson.beginnerExplanation && (
              <Card className="p-6 border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-orange-50/30 to-white shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                  <FiZap className="text-base text-amber-600" />
                  <span>Plain English Intuition & Mental Model</span>
                </div>
                <p className="text-sm leading-relaxed text-amber-950">
                  {activeDynamicLesson.beginnerExplanation}
                </p>
              </Card>
            )}

            {/* PILLAR 5: SYNTAX & SIGNATURE */}
            {activeDynamicLesson.syntax && (
              <Card className="p-6 space-y-3 border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
                    <FiTerminal className="text-base" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Syntax & Signatures</h3>
                </div>
                <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs sm:text-sm font-mono overflow-x-auto border border-slate-800">
                  <code>{activeDynamicLesson.syntax}</code>
                </pre>
              </Card>
            )}

            {/* PILLAR 6: RUNNABLE & PRODUCTION CODE EXAMPLE */}
            {activeDynamicLesson.codeExample && (() => {
              const codeObj =
                typeof activeDynamicLesson.codeExample === "object" && activeDynamicLesson.codeExample !== null
                  ? activeDynamicLesson.codeExample
                  : { title: "Production Code Example", code: String(activeDynamicLesson.codeExample), explanation: null }
              const rawCode = codeObj.code || String(activeDynamicLesson.codeExample || "")

              return (
                <Card className="p-6 space-y-4 border-slate-200/80 bg-white shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                        <FiCode className="text-base" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {codeObj.title || "Production Code Example"}
                        </h3>
                        {codeObj.explanation && (
                          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed max-w-2xl">
                            {codeObj.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        if (typeof navigator?.clipboard?.writeText === "function") {
                          navigator.clipboard.writeText(rawCode)
                          setDynamicCopiedCode(true)
                          setTimeout(() => setDynamicCopiedCode(false), 2000)
                        }
                      }}
                      className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 shrink-0"
                    >
                      {dynamicCopiedCode ? (
                        <>
                          <FiCheck className="text-emerald-600" /> Copied!
                        </>
                      ) : (
                        <>
                          <FiCopy /> Copy Code
                        </>
                      )}
                    </Button>
                  </div>
                  <div className="relative rounded-xl overflow-hidden border border-slate-800">
                    <pre className="p-4 sm:p-5 bg-slate-950 text-emerald-300 font-mono text-xs sm:text-sm overflow-x-auto leading-relaxed">
                      <code>{rawCode}</code>
                    </pre>
                  </div>
                </Card>
              )
            })()}

            {/* PILLAR 7: EXPECTED OUTPUT */}
            {activeDynamicLesson.expectedOutput && (
              <Card className="p-5 space-y-2 border-slate-200/80 bg-slate-900 text-slate-100 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                  <FiTerminal className="text-emerald-400" /> Expected Output
                </div>
                <pre className="text-xs sm:text-sm font-mono text-emerald-300 overflow-x-auto">
                  <code>{activeDynamicLesson.expectedOutput}</code>
                </pre>
              </Card>
            )}

            {/* PILLAR 8: HOW IT WORKS INTERNALLY */}
            {Array.isArray(activeDynamicLesson.howItWorks) && activeDynamicLesson.howItWorks.length > 0 && (
              <Card className="p-6 sm:p-7 space-y-4 border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-sky-50 text-sky-700">
                    <FiLayers className="text-base" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">How It Works Internally</h3>
                </div>
                <ol className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                  {activeDynamicLesson.howItWorks.map((step, sIdx) => (
                    <li key={sIdx} className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                        {sIdx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </Card>
            )}

            {/* PILLAR 10: COMMON PITFALLS & MISTAKES */}
            {Array.isArray(activeDynamicLesson.commonMistakes) && activeDynamicLesson.commonMistakes.length > 0 && (
              <Card className="p-6 border-rose-200/80 bg-gradient-to-br from-rose-50/50 via-white to-white shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-rose-900">
                  <FiAlertTriangle className="text-rose-600 text-lg" />
                  <h3 className="text-base font-bold">Common Pitfalls & Mistakes</h3>
                </div>
                <div className="space-y-3">
                  {activeDynamicLesson.commonMistakes.map((mis, mIdx) => (
                    <div key={mIdx} className="p-3.5 rounded-xl bg-white border border-rose-100 shadow-xs space-y-1.5">
                      <div className="flex items-center gap-2 text-rose-800 text-xs font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">Mistake:</span>
                        <span>{mis.mistake}</span>
                      </div>
                      <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px]">Fix:</span>
                        <span>{mis.fix}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* PILLAR 11: TECHNICAL INTERVIEW TIPS */}
            {Array.isArray(activeDynamicLesson.interviewTips) && activeDynamicLesson.interviewTips.length > 0 && (
              <Card className="p-6 space-y-4 border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-purple-50 text-purple-700">
                    <FiHelpCircle className="text-base" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Technical Interview Tips</h3>
                </div>
                <div className="space-y-3">
                  {activeDynamicLesson.interviewTips.map((tip, tIdx) => (
                    <div key={tIdx} className="p-3.5 rounded-xl bg-purple-50/40 border border-purple-100 space-y-1">
                      <span className="text-xs font-bold text-purple-950 block">Q: {tip.question}</span>
                      <p className="text-xs text-slate-700 leading-relaxed"><strong className="text-purple-900">Answer:</strong> {tip.answer}</p>
                      {tip.tip && <p className="text-[11px] text-purple-700 font-medium pt-1">💡 <strong className="font-semibold">Tip:</strong> {tip.tip}</p>}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* PILLAR 12: HANDS-ON PRACTICE & CODING BRIDGES */}
            <Card className="p-6 border-slate-200/80 bg-gradient-to-r from-slate-50 to-indigo-50/40 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Hands-on Practice Arena</h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Reinforce your understanding of {activeDynamicLesson.title} with interactive exercises.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/practice?skill=${encodeURIComponent(activeDynamicLesson.skill || "Python")}`)}
                  >
                    <FiZap className="mr-1.5 text-amber-500" /> Practice Challenges
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate("/coding")}
                  >
                    <FiCode className="mr-1.5" /> Coding Workspace
                  </Button>
                </div>
              </div>
            </Card>

            {/* TOPIC INTERVIEW QUESTION BANK */}
            {(topicQuestionBankLoading || topicQuestionBank?.questions?.length > 0 || topicQuestionBankError) && (
              <Card className="p-6 sm:p-7 space-y-5 border-indigo-200/80 bg-white shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                        Interview Question Bank
                      </span>
                      {topicQuestionBank?.reused && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          Persisted
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                      High-Yield Interview Questions {topicQuestionBank?.questions?.length ? `(${topicQuestionBank.questions.length} Questions)` : ""}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Interview-calibrated questions to test production readiness for {activeDynamicLesson.title}.
                    </p>
                  </div>
                </div>

                {topicQuestionBankLoading && !topicQuestionBank && (
                  <div className="py-6 text-center text-sm text-slate-500">
                    <FiRefreshCw className="animate-spin inline mr-2 text-indigo-600" />
                    Loading interview question bank...
                  </div>
                )}

                {topicQuestionBankError && !topicQuestionBank && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    Interview questions currently unavailable. You can continue with the lesson and knowledge check below.
                  </div>
                )}

                {topicQuestionBank?.questions?.length > 0 && (
                  <div className="space-y-4">
                    {topicQuestionBank.questions.map((q, idx) => (
                      <QuestionCard
                        key={q.id || idx}
                        question={q}
                        mode="practice"
                        isBookmarked={qbBookmarks.includes(q.id)}
                        onToggleBookmark={handleToggleQbBookmark}
                        onRecordAttempt={handleRecordQbAttempt}
                        initialAttempt={qbAttempts[q.id]}
                      />
                    ))}
                  </div>
                )}
              </Card>
            )}

            {/* PILLAR 13: INTERACTIVE QUICK CHECK QUIZ */}
            {Array.isArray(activeDynamicLesson.quickCheck) && activeDynamicLesson.quickCheck.length > 0 && (
              <Card className="p-6 sm:p-7 space-y-6 border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <FiCheckSquare className="text-base" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Quick Check Comprehension Quiz</h3>
                      <p className="text-xs text-slate-500">Verify your grasp of {activeDynamicLesson.title} before moving on.</p>
                    </div>
                  </div>
                  {dynamicSubmitted && dynamicEvaluation && (
                    <Badge variant={dynamicEvaluation.score >= 80 ? "success" : dynamicEvaluation.score >= 60 ? "warning" : "danger"}>
                      Score: {dynamicEvaluation.score}%
                    </Badge>
                  )}
                </div>

                <div className="space-y-6">
                  {activeDynamicLesson.quickCheck.map((q, qIdx) => {
                    const selected = dynamicAnswers[qIdx]
                    const evalItem = dynamicEvaluation?.results?.[qIdx]

                    return (
                      <div key={qIdx} className="space-y-3 p-4 rounded-xl border border-slate-200/80 bg-slate-50/50">
                        <p className="text-xs sm:text-sm font-bold text-slate-900">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="space-y-2">
                          {q.options?.map((opt, oIdx) => {
                            const isChosen = selected === opt
                            let optClass = "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                            if (dynamicSubmitted && evalItem) {
                              if (opt === evalItem.correctAnswer) {
                                optClass = "border-emerald-300 bg-emerald-50/80 text-emerald-900 font-semibold"
                              } else if (isChosen && !evalItem.correct) {
                                optClass = "border-rose-300 bg-rose-50/80 text-rose-900 font-semibold"
                              }
                            } else if (isChosen) {
                              optClass = "border-indigo-400 bg-indigo-50/60 text-indigo-950 font-semibold"
                            }

                            return (
                              <label
                                key={oIdx}
                                className={`flex items-start gap-3 p-3 rounded-lg border text-xs sm:text-sm cursor-pointer transition ${optClass}`}
                              >
                                <input
                                  type="radio"
                                  name={`dynamic-q-${qIdx}`}
                                  value={opt}
                                  checked={isChosen}
                                  disabled={dynamicSubmitted}
                                  onChange={() => setDynamicAnswers((prev) => ({ ...prev, [qIdx]: opt }))}
                                  className="mt-0.5 text-indigo-600 focus:ring-indigo-500 shrink-0"
                                />
                                <span className="leading-snug">{opt}</span>
                              </label>
                            )
                          })}
                        </div>

                        {dynamicSubmitted && evalItem && (
                          <div className={`p-3 rounded-lg text-xs leading-relaxed ${
                            evalItem.correct ? "bg-emerald-50 text-emerald-900 border border-emerald-200" : "bg-rose-50 text-rose-900 border border-rose-200"
                          }`}>
                            <span className="font-bold block mb-0.5">
                              {evalItem.correct ? "✓ Correct!" : `✗ Incorrect — Correct Answer: ${evalItem.correctAnswer}`}
                            </span>
                            <p>{evalItem.explanation}</p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  {!dynamicSubmitted ? (
                    <Button
                      variant="primary"
                      onClick={handleSubmitDynamicQuickCheck}
                      disabled={dynamicIsGrading}
                    >
                      {dynamicIsGrading ? "Grading..." : "Submit & Grade Quiz"}
                    </Button>
                  ) : (
                    <div className="flex items-center gap-3">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setDynamicAnswers({})
                          setDynamicSubmitted(false)
                          setDynamicEvaluation(null)
                        }}
                      >
                        <FiRotateCcw className="mr-1.5" /> Retake Quick Check
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* PILLAR 14: RELATED TOPICS & TECHNOLOGY BRIDGES */}
            {Array.isArray(activeDynamicLesson.relatedTopics) && activeDynamicLesson.relatedTopics.length > 0 && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Related Curriculum Topics
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {activeDynamicLesson.relatedTopics.map((rel, rIdx) => (
                    <button
                      key={rIdx}
                      type="button"
                      onClick={() => handleOpenDynamicTopic(rel)}
                      className="px-3 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-600 text-slate-700 transition"
                    >
                      {rel} →
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* BOTTOM ACTION BAR */}
            <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200">
              <Button variant="secondary" size="sm" onClick={handleBackToHub}>
                <FiArrowLeft className="mr-1.5" /> Back to Learning Hub
              </Button>
              <div className="flex items-center gap-3">
                {!isTopicCompleted && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => saveLessonCompletion(activeDynamicLesson.id || activeDynamicLesson.slug, 100, "mastered")}
                  >
                    <FiCheck className="mr-1.5 text-emerald-600" /> Mark Topic Mastered
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate(`/practice?skill=${encodeURIComponent(activeDynamicLesson.skill || "Python")}`)}
                >
                  Practice in Arena <FiZap className="ml-1.5" />
                </Button>
              </div>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 2: TWO-COLUMN EDUCATIONAL PLATFORM (Learning Hub 3.0 Flagship View)
  // Left: Sticky Course Curriculum Sidebar / Mobile Drawer
  // Right: 13-Pillar Topic Content OR Course Overview
  // =========================================================================
  if (activeCourse) {
    const courseProgress = calculateCourseProgress(activeCourse, completedLessons)
    const isTopicSelected = Boolean(activeLessonData?.lesson)
    const currentTopic = activeLessonData?.lesson || null
    const currentModule = activeLessonData?.module || null

    // Helper: Determine if a lesson is currently active in the viewer
    const isTopicActive = (les) => {
      if (!isTopicSelected) return false
      return les.id === currentTopic?.id || (les.slug && les.slug === currentTopic?.slug)
    }

    if (isTopicSelected && currentTopic) {
      return (
        <div className="space-y-6 pb-20 max-w-7xl mx-auto px-4 sm:px-6">
        {/* Top Header / Breadcrumb Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 overflow-x-auto py-1">
            <button
              onClick={handleBackToHub}
              className="hover:text-indigo-600 transition flex items-center gap-1 shrink-0 font-semibold"
            >
              <FiBookOpen className="shrink-0" /> Learning Hub
            </button>
            <FiChevronRight className="shrink-0 text-slate-300" />
            <button
              onClick={handleBackToCourse}
              className="hover:text-indigo-600 transition truncate max-w-[160px] sm:max-w-[220px] font-semibold text-slate-700"
            >
              {activeCourse.title}
            </button>
            {currentModule && (
              <>
                <FiChevronRight className="shrink-0 text-slate-300" />
                <span className="text-slate-500 truncate max-w-[140px] sm:max-w-[200px]">
                  {currentModule.title}
                </span>
              </>
            )}
            {currentTopic && (
              <>
                <FiChevronRight className="shrink-0 text-slate-300" />
                <span className="text-indigo-600 font-bold truncate max-w-[150px] sm:max-w-[240px]">
                  {currentTopic.title}
                </span>
              </>
            )}
          </div>

          {/* Action Row: Course Search, Mobile Drawer Toggle & Hub Back Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Course Search */}
            <div className="relative hidden md:block" ref={courseSearchContainerRef}>
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
              <input
                ref={courseSearchInputRef}
                type="text"
                placeholder="Search curriculum... (/)"
                value={searchQuery}
                onFocus={() => setIsSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setIsSearchOpen(true)
                  setSelectedSearchIndex(-1)
                }}
                onKeyDown={handleSearchKeyDown}
                className="pl-8 pr-7 py-1 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44 lg:w-56"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("")
                    setIsSearchOpen(false)
                    setSelectedSearchIndex(-1)
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs p-0.5 rounded"
                  aria-label="Clear search"
                >
                  <FiX />
                </button>
              ) : (
                <kbd className="hidden lg:inline-block absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-400 bg-slate-100 border border-slate-200 rounded px-1 py-0.2 pointer-events-none">
                  /
                </kbd>
              )}
              {renderSearchDropdown(courseSearchInputRef)}
            </div>

            <Button
              variant="outline"
              size="xs"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden flex items-center gap-1.5"
            >
              <FiMenu /> Course Content ({courseProgress.completedLessons}/{courseProgress.totalLessons})
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={handleBackToHub}
              className="hidden sm:inline-flex items-center gap-1.5"
            >
              <FiArrowLeft /> Back to Learning Hub
            </Button>
          </div>
        </div>

        {/* TWO-COLUMN EDUCATIONAL LAYOUT */}
        <div className="flex flex-col lg:flex-row items-start gap-8">
          {/* =========================================================================
              LEFT SIDEBAR: COURSE CURRICULUM NAVIGATION
              Sticky on Desktop, Off-Canvas Drawer on Mobile
          ========================================================================= */}
          {/* Mobile Backdrop */}
          {mobileDrawerOpen && (
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
              onClick={() => setMobileDrawerOpen(false)}
            />
          )}

          <aside
            className={`w-full lg:w-80 shrink-0 bg-white border border-slate-200/80 rounded-2xl shadow-sm transition-all duration-200 ${
              mobileDrawerOpen
                ? "fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] rounded-none shadow-2xl overflow-y-auto block p-4"
                : "hidden lg:block lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto p-4"
            }`}
          >
            {/* Sidebar Header */}
            <div className="space-y-3 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Syllabus & Topics
                </span>
                {mobileDrawerOpen && (
                  <button
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 lg:hidden"
                  >
                    <FiX />
                  </button>
                )}
              </div>

              <div>
                <div className="text-sm font-bold text-slate-900 line-clamp-1">
                  {activeCourse.title}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                  <span>{courseProgress.completedLessons} of {courseProgress.totalLessons} completed</span>
                  <span className="font-bold text-slate-700">{courseProgress.percentage}%</span>
                </div>
                <ProgressBar value={courseProgress.percentage} className="h-1.5 mt-1.5" />
              </div>

              {/* Course Overview Button */}
              <button
                onClick={() => {
                  handleBackToCourse()
                  setMobileDrawerOpen(false)
                }}
                className={`w-full flex items-center gap-2 p-2 rounded-xl text-xs font-semibold transition ${
                  !isTopicSelected
                    ? "bg-indigo-50 text-indigo-700 font-bold border border-indigo-200"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FiBookOpen className="text-sm" />
                <span>Course Overview & Syllabus</span>
              </button>

              {/* Real-Time Topic Filter Search */}
              <div className="relative">
                <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                <input
                  type="text"
                  placeholder="Filter topics..."
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Sidebar Modules & Lessons */}
            <div className="pt-3 space-y-2.5">
              {filteredSidebarModules.map((mod, modIdx) => {
                const isExpanded =
                  Boolean(sidebarSearch.trim()) ||
                  (expandedModules[mod.id] !== undefined ? expandedModules[mod.id] : true)
                const modLessons = mod.lessons || []
                const completedInMod = modLessons.filter((l) => completedLessons[l.id]).length
                const isModDone = modLessons.length > 0 && completedInMod === modLessons.length

                return (
                  <div
                    key={mod.id || modIdx}
                    className="rounded-xl border border-slate-100 overflow-hidden bg-white shadow-2xs"
                  >
                    {/* Module Accordion Header */}
                    <button
                      onClick={() => toggleModule(mod.id)}
                      className="w-full p-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Ch {mod.number || modIdx + 1}
                          </span>
                          {isModDone ? (
                            <span className="text-[10px] text-emerald-600 font-bold flex items-center">
                              <FiCheck className="mr-0.5" /> Done
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">
                              {completedInMod}/{modLessons.length}
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 truncate mt-0.5">
                          {mod.title}
                        </h4>
                      </div>
                      <div className="text-slate-400 text-xs shrink-0">
                        {isExpanded ? <FiChevronDown /> : <FiChevronRight />}
                      </div>
                    </button>

                    {/* Lesson Items */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 divide-y divide-slate-50 bg-slate-50/30">
                        {modLessons.map((les, lIdx) => {
                          const isDone = Boolean(completedLessons[les.id])
                          const active = isTopicActive(les)

                          return (
                            <button
                              key={les.id || lIdx}
                              onClick={() => handleOpenLesson(activeCourse.id, les.slug || les.id)}
                              className={`w-full p-2 text-left flex items-start gap-2 text-xs transition ${
                                active
                                  ? "bg-indigo-50/80 text-indigo-950 font-bold border-l-2 border-indigo-600"
                                  : "text-slate-600 hover:bg-white hover:text-slate-900"
                              }`}
                            >
                              <div className="shrink-0 mt-0.5">
                                {isDone ? (
                                  <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                                    <FiCheck />
                                  </div>
                                ) : (
                                  <div
                                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-semibold ${
                                      active ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-600"
                                    }`}
                                  >
                                    {lIdx + 1}
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate leading-tight">{les.title}</p>
                                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                                  <span>{les.duration || "~15m"}</span>
                                  {les.quickCheck?.length > 0 && <span className="text-indigo-500">· Quiz</span>}
                                  {les.hasPractice && <span className="text-emerald-600">· Practice</span>}
                                  {les.hasCoding && <span className="text-violet-600">· Code</span>}
                                </div>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </aside>

          {/* =========================================================================
              RIGHT WORKSPACE: TOPIC VIEW (13 Pillars) OR COURSE OVERVIEW
          ========================================================================= */}
          <main className="flex-1 min-w-0 w-full space-y-6">
            <div ref={lessonTopRef} className="space-y-6">
                {/* Topic Header Card */}
                <Card className="p-6 sm:p-7 space-y-4 border-slate-200/80 bg-white">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="indigo" size="xs">
                        {currentTopic.level || currentModule?.level || activeCourse.level || "Beginner"}
                      </Badge>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                        <FiClock className="text-slate-400" /> {currentTopic.duration || "~15 mins"}
                      </span>
                      {completedLessons[currentTopic.id] && (
                        <Badge variant="success" size="xs">
                          <FiCheck className="mr-1" /> Lesson Verified
                        </Badge>
                      )}
                    </div>

                    {/* AI Assistant Quick Prompt Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      <span className="font-semibold text-slate-400 text-[11px] flex items-center gap-1 mr-1">
                        <FiCpu className="text-indigo-500" /> AI Assistant:
                      </span>
                      <button
                        onClick={() => {
                          window.dispatchEvent(
                            new CustomEvent("careerforge:copilot:open", {
                              detail: { prompt: `Explain ${currentTopic.title} simply in plain English with an intuitive real-world analogy.` },
                            })
                          )
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium transition text-[11px] border border-indigo-200/60"
                      >
                        💡 Explain simply
                      </button>
                      <button
                        onClick={() => {
                          window.dispatchEvent(
                            new CustomEvent("careerforge:copilot:open", {
                              detail: { prompt: `Provide another practical production example for ${currentTopic.title} in ${activeCourse.title}.` },
                            })
                          )
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition text-[11px] border border-slate-200"
                      >
                        🧩 Another example
                      </button>
                      <button
                        onClick={() => {
                          window.dispatchEvent(
                            new CustomEvent("careerforge:copilot:open", {
                              detail: { prompt: `Explain ${currentTopic.title} concepts in Telugu with clear English technical terms.` },
                            })
                          )
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium transition text-[11px] border border-emerald-200/60"
                      >
                        🌐 In Telugu
                      </button>
                      <button
                        onClick={() => {
                          window.dispatchEvent(
                            new CustomEvent("careerforge:copilot:open", {
                              detail: { prompt: `What are the top 3 technical interview questions asked about ${currentTopic.title}?` },
                            })
                          )
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-800 font-medium transition text-[11px] border border-violet-200/60"
                      >
                        💼 Interview questions
                      </button>
                    </div>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    {currentTopic.title}
                  </h1>

                  {/* Objective */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm text-slate-700">
                    <span className="font-bold text-slate-900 block mb-1">Learning Objective:</span>
                    <p className="leading-relaxed">
                      {currentTopic.objective || (Array.isArray(currentTopic.objectives) ? currentTopic.objectives.join(". ") : "Master the architectural foundations, mechanics, and practical implementation.")}
                    </p>
                  </div>
                </Card>

                {/* PILLAR 1 & 2: ARCHITECTURE & INTUITION */}
                <Card className="p-6 sm:p-7 space-y-6 border-slate-200/80 bg-white">
                  {/* Pillar 1: Concept & Architecture */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                        1
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        Concept & Architecture
                      </h2>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed sm:text-base">
                      {currentTopic.explanation}
                    </p>
                  </div>

                  {/* Pillar 2: Intuition & Takeaways */}
                  {(currentTopic.intuition || currentTopic.beginnerExplanation) && (
                    <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-amber-50/80 to-amber-50/30 border border-amber-200/80 text-sm text-amber-950 space-y-1.5">
                      <span className="font-bold flex items-center gap-1.5 text-amber-900">
                        <FiHelpCircle className="text-amber-600" /> Plain English Intuition:
                      </span>
                      <p className="leading-relaxed text-xs sm:text-sm text-amber-900/90">
                        {currentTopic.intuition || currentTopic.beginnerExplanation}
                      </p>
                    </div>
                  )}

                  {/* Key Takeaways */}
                  {Array.isArray(currentTopic.keyTakeaways || currentTopic.keyConcepts) && (
                    <div className="space-y-2 pt-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Critical Engineering Takeaways
                      </h3>
                      <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                        {(currentTopic.keyTakeaways || currentTopic.keyConcepts).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <FiCheck className="text-indigo-600 mt-1 shrink-0 text-sm" />
                            <span className="leading-relaxed">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>

                {/* PILLAR 3: SYNTAX (When Available) */}
                {currentTopic.syntax && (
                  <Card className="p-6 sm:p-7 space-y-3 border-slate-200/80 bg-white">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                        2
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        Syntax & Structure
                      </h2>
                    </div>
                    <pre className="p-4 rounded-xl bg-slate-900 text-emerald-400 font-mono text-xs sm:text-sm overflow-x-auto leading-relaxed border border-slate-800">
                      <code>{currentTopic.syntax}</code>
                    </pre>
                  </Card>
                )}

                {/* PILLAR 4 & 5: PRACTICAL CODE EXAMPLE & PROGRAM OUTPUT */}
                {(currentTopic.codeExample || currentTopic.exampleCode || currentTopic.examples?.[0]) && (
                  <Card className="p-6 sm:p-7 space-y-5 border-slate-200/80 bg-white">
                    {(() => {
                      const ex = currentTopic.codeExample || currentTopic.exampleCode || currentTopic.examples?.[0]
                      const codeStr = typeof ex === "string" ? ex : ex?.code || ""
                      const titleStr = ex?.title || "Practical Implementation Example"
                      const descStr = ex?.explanation || ""

                      return (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                                3
                              </div>
                              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                                {titleStr}
                              </h2>
                            </div>
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => handleCopyCode(codeStr)}
                              className="text-xs flex items-center gap-1"
                            >
                              <FiCopy /> {copiedCode ? "Copied!" : "Copy Code"}
                            </Button>
                          </div>

                          {descStr && (
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {descStr}
                            </p>
                          )}

                          <pre className="p-4 sm:p-5 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs sm:text-sm overflow-x-auto leading-relaxed border border-slate-800">
                            <code>{codeStr}</code>
                          </pre>

                          {/* Pillar 5: Simulated Program Output */}
                          {currentTopic.output && (
                            <div className="space-y-2 pt-2">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                                <FiTerminal className="text-indigo-600" />
                                <span>Output (Console / Terminal):</span>
                              </div>
                              <div className="rounded-xl bg-slate-950 p-4 font-mono text-xs text-emerald-400 border border-slate-800 shadow-inner">
                                <div className="flex items-center gap-1.5 pb-2 mb-2 border-b border-slate-800/80 text-[10px] text-slate-500">
                                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                                  <span className="ml-2">terminal execution result</span>
                                </div>
                                <pre className="overflow-x-auto whitespace-pre-wrap">{currentTopic.output}</pre>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </Card>
                )}

                {/* PILLAR 6: HOW IT WORKS (Mechanics) */}
                {Array.isArray(currentTopic.howItWorks) && currentTopic.howItWorks.length > 0 && (
                  <Card className="p-6 sm:p-7 space-y-4 border-slate-200/80 bg-white">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                        4
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        How It Works (Under the Hood)
                      </h2>
                    </div>
                    <div className="space-y-3">
                      {currentTopic.howItWorks.map((step, sIdx) => (
                        <div key={sIdx} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs sm:text-sm text-slate-700">
                          <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                            {sIdx + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {/* PILLAR 7: REAL-WORLD PRODUCTION USE CASE */}
                {(currentTopic.practicalUse || currentTopic.realWorldUseCase || currentTopic.productionScenarios) && (
                  <Card className="p-6 sm:p-7 space-y-3 border-indigo-100 bg-indigo-50/20">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                        5
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        Real-World Production Use Case
                      </h2>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {currentTopic.practicalUse || currentTopic.realWorldUseCase || currentTopic.productionScenarios}
                    </p>
                  </Card>
                )}

                {/* PILLAR 8: COMMON MISTAKES & GOTCHAS */}
                {Array.isArray(currentTopic.commonMistakes) && currentTopic.commonMistakes.length > 0 && (
                  <Card className="p-6 sm:p-7 space-y-3 border-rose-200/80 bg-rose-50/20">
                    <div className="flex items-center gap-2">
                      <FiAlertTriangle className="text-rose-600 text-lg shrink-0" />
                      <h2 className="text-base sm:text-lg font-bold text-rose-950">
                        Common Mistakes & Gotchas
                      </h2>
                    </div>
                    <ul className="space-y-2 text-xs sm:text-sm text-rose-950/90">
                      {currentTopic.commonMistakes.map((mistake, mIdx) => (
                        <li key={mIdx} className="flex items-start gap-2.5">
                          <FiX className="text-rose-600 mt-1 shrink-0 text-sm" />
                          <span className="leading-relaxed">{mistake}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}

                {/* PILLAR 9: INTERVIEW TIPS & HIGH-YIELD QUESTIONS */}
                {currentTopic.interviewTips && (
                  <Card className="p-6 sm:p-7 space-y-3 border-violet-200/80 bg-violet-50/20">
                    <div className="flex items-center gap-2">
                      <FiAward className="text-violet-600 text-lg shrink-0" />
                      <h2 className="text-base sm:text-lg font-bold text-violet-950">
                        Interview Tips & High-Yield Questions
                      </h2>
                    </div>
                    <p className="text-xs sm:text-sm text-violet-950/90 leading-relaxed">
                      {currentTopic.interviewTips}
                    </p>
                  </Card>
                )}

                {/* PILLARS 10 & 11: PRACTICE & CODING BRIDGES */}
                {(currentTopic.hasPractice || currentTopic.hasCoding) && (
                  <div className="space-y-4 pt-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Apply Your Knowledge
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {currentTopic.hasPractice && (
                        <Card className="p-5 flex flex-col justify-between hover:shadow-md transition border-emerald-100 bg-emerald-50/20">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                <FiZap />
                              </div>
                              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                Practice Arena Bridge
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900">
                              Test Understanding in Practice Arena
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              Reinforce this topic with timed scenario questions and adaptive difficulty calibration.
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-4 border-emerald-300 text-emerald-800 hover:bg-emerald-50 w-full"
                            onClick={() =>
                              navigate(
                                `/practice?skill=${encodeURIComponent(
                                  activeCourse.skills?.[0] || activeCourse.skill || currentTopic.practiceTopic || currentTopic.title
                                )}&topic=${encodeURIComponent(currentTopic.practiceTopic || currentTopic.title)}`
                              )
                            }
                          >
                            Practice this topic in Practice Arena →
                          </Button>
                        </Card>
                      )}

                      {currentTopic.hasCoding && (
                        <Card className="p-5 flex flex-col justify-between hover:shadow-md transition border-indigo-100 bg-indigo-50/20">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                <FiCode />
                              </div>
                              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                                Coding Arena Bridge
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900">
                              Solve Hands-On Coding Challenge
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              Implement live solutions with automated test runners and syntax-aware execution.
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-4 border-indigo-300 text-indigo-800 hover:bg-indigo-50 w-full"
                            onClick={() =>
                              navigate(
                                `/coding?search=${encodeURIComponent(
                                  currentTopic.codingTopic || activeCourse.skills?.[0] || activeCourse.skill || currentTopic.title
                                )}`
                              )
                            }
                          >
                            Solve coding challenge in Coding Arena →
                          </Button>
                        </Card>
                      )}
                    </div>
                  </div>
                )}

                {/* HIGH-YIELD TOPIC INTERVIEW QUESTION BANK */}
                {(topicQuestionBankLoading || topicQuestionBank?.questions?.length > 0 || topicQuestionBankError) && (
                  <Card className="p-6 sm:p-7 space-y-5 border-indigo-200/80 bg-white shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                            Interview Question Bank
                          </span>
                          {topicQuestionBank?.reused && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              Persisted
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                          High-Yield Interview Questions {topicQuestionBank?.questions?.length ? `(${topicQuestionBank.questions.length} Questions)` : ""}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Interview-calibrated questions to test production readiness for {currentTopic.title}.
                        </p>
                      </div>
                    </div>

                    {topicQuestionBankLoading && !topicQuestionBank && (
                      <div className="py-6 text-center text-sm text-slate-500">
                        <FiRefreshCw className="animate-spin inline mr-2 text-indigo-600" />
                        Loading interview question bank...
                      </div>
                    )}

                    {topicQuestionBankError && !topicQuestionBank && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        Interview questions currently unavailable. You can continue with the lesson and knowledge check below.
                      </div>
                    )}

                    {topicQuestionBank?.questions?.length > 0 && (
                      <div className="space-y-4">
                        {topicQuestionBank.questions.map((q, idx) => (
                          <QuestionCard
                            key={q.id || idx}
                            question={q}
                            mode="practice"
                            isBookmarked={qbBookmarks.includes(q.id)}
                            onToggleBookmark={handleToggleQbBookmark}
                            onRecordAttempt={handleRecordQbAttempt}
                            initialAttempt={qbAttempts[q.id]}
                          />
                        ))}
                      </div>
                    )}
                  </Card>
                )}

                {/* PILLAR 12: QUICK CHECK QUIZ */}
                {Array.isArray(currentTopic.quickCheck) && currentTopic.quickCheck.length > 0 && (
                  <Card className="p-6 sm:p-7 space-y-6 border-indigo-100 bg-gradient-to-br from-white to-indigo-50/20">
                    <div className="flex items-center justify-between gap-4 border-b border-indigo-100 pb-3">
                      <div className="space-y-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                          Quick Check
                        </span>
                        <h3 className="text-lg font-bold text-slate-900">
                          Knowledge Verification Quiz ({currentTopic.quickCheck.length} Questions)
                        </h3>
                      </div>
                      {quickCheckEvaluation && (
                        <div className="text-right">
                          <span className="text-2xl font-black text-slate-900">
                            {quickCheckEvaluation.score}%
                          </span>
                          <span className="text-[11px] font-bold uppercase tracking-wider block text-indigo-600">
                            {quickCheckEvaluation.mastery}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-6">
                      {currentTopic.quickCheck.map((q, qIdx) => {
                        const evalItem = quickCheckEvaluation?.results?.[qIdx]
                        const chosenOpt = quickCheckAnswers[qIdx]

                        return (
                          <div key={qIdx} className="space-y-3 p-4 rounded-xl border border-slate-200/80 bg-white">
                            <p className="text-sm font-semibold text-slate-900 leading-snug">
                              {qIdx + 1}. {q.question}
                            </p>

                            <div className="space-y-2">
                              {q.options?.map((opt, optIdx) => {
                                const isChosen = chosenOpt === opt
                                let optStyle = "border-slate-200 hover:bg-slate-50 text-slate-700"

                                if (quickCheckSubmitted) {
                                  const isCorrect = String(opt).trim().toLowerCase() === String(q.answer).trim().toLowerCase()
                                  if (isCorrect) {
                                    optStyle = "bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold"
                                  } else if (isChosen) {
                                    optStyle = "bg-rose-50 border-rose-300 text-rose-950"
                                  } else {
                                    optStyle = "opacity-60 border-slate-200 text-slate-500"
                                  }
                                } else if (isChosen) {
                                  optStyle = "bg-indigo-50 border-indigo-400 text-indigo-950 font-semibold"
                                }

                                return (
                                  <label
                                    key={optIdx}
                                    onClick={() => !quickCheckSubmitted && handleSelectQuickCheckOption(qIdx, opt)}
                                    className={`flex items-start gap-3 p-3 rounded-lg border text-xs sm:text-sm cursor-pointer transition ${optStyle}`}
                                  >
                                    <input
                                      type="radio"
                                      name={`qc-q-${qIdx}`}
                                      value={opt}
                                      checked={isChosen}
                                      disabled={quickCheckSubmitted}
                                      onChange={() => handleSelectQuickCheckOption(qIdx, opt)}
                                      onClick={() => handleSelectQuickCheckOption(qIdx, opt)}
                                      className="text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0"
                                    />
                                    <span className="leading-snug">{opt}</span>
                                  </label>
                                )
                              })}
                            </div>

                            {/* Feedback explanation after submit */}
                            {quickCheckSubmitted && (
                              <div
                                className={`p-3 rounded-lg text-xs leading-relaxed ${
                                  evalItem?.correct
                                    ? "bg-emerald-100/60 text-emerald-900 border border-emerald-200"
                                    : "bg-rose-100/60 text-rose-900 border border-rose-200"
                                }`}
                              >
                                <span className="font-bold block mb-0.5">
                                  {evalItem?.correct ? "✓ Correct!" : "✕ Incorrect"}
                                </span>
                                {q.explanation}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      {!quickCheckSubmitted ? (
                        <Button
                          variant="primary"
                          onClick={handleSubmitQuickCheck}
                          disabled={isGrading}
                          className="w-full sm:w-auto"
                        >
                          {isGrading ? "Grading..." : "Submit & Check Answers"}
                        </Button>
                      ) : (
                        <div className="flex items-center gap-3">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setQuickCheckSubmitted(false)
                              setQuickCheckAnswers({})
                              setQuickCheckEvaluation(null)
                            }}
                          >
                            <FiRotateCcw className="mr-1.5" /> Retake Quick Check
                          </Button>
                          {activeLessonData?.nextLesson && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleOpenLesson(activeCourse.id, activeLessonData.nextLesson.slug || activeLessonData.nextLesson.id)}
                            >
                              Next Lesson <FiArrowRight className="ml-1.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                )}

                {/* PILLAR 13: RELATED TOPICS & BOTTOM NAVIGATION */}
                {Array.isArray(currentTopic.relatedTopics) && currentTopic.relatedTopics.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Related Curriculum Topics
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      {currentTopic.relatedTopics.map((rel, rIdx) => (
                        <span
                          key={rIdx}
                          className="px-3 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700"
                        >
                          {rel}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* BOTTOM PROGRESSION & LESSON COMPLETE */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
                  <div>
                    {activeLessonData?.prevLesson ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenLesson(activeCourse.id, activeLessonData.prevLesson.slug || activeLessonData.prevLesson.id)}
                      >
                        <FiArrowLeft className="mr-1.5" /> Previous: {activeLessonData.prevLesson.title}
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={handleBackToCourse}>
                        <FiArrowLeft className="mr-1.5" /> Back to Curriculum
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {!completedLessons[currentTopic.id] && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => saveLessonCompletion(currentTopic.id, 100, "mastered")}
                      >
                        <FiCheck className="mr-1.5 text-emerald-600" /> Mark Lesson Complete
                      </Button>
                    )}
                    {activeLessonData?.nextLesson ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          saveLessonCompletion(currentTopic.id, 100, "mastered")
                          handleOpenLesson(activeCourse.id, activeLessonData.nextLesson.slug || activeLessonData.nextLesson.id)
                        }}
                      >
                        Next Lesson <FiArrowRight className="ml-1.5" />
                      </Button>
                    ) : (
                      <Button variant="primary" size="sm" onClick={handleBackToCourse}>
                        Finish Course & View Progress <FiAward className="ml-1.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      )
    }

    // =========================================================================
    // VIEW 2B: COURSE OVERVIEW & SYLLABUS (When no topic is active)
    // =========================================================================
    return (
      <div className="space-y-8 pb-20 max-w-5xl mx-auto px-4 sm:px-6">
        {/* Top Back Action */}
        <button
          onClick={handleBackToHub}
          className="inline-flex items-center text-sm font-semibold text-slate-600 hover:text-indigo-600 transition"
        >
          <FiArrowLeft className="mr-2" /> Back to Learning Hub
        </button>

        {/* Course Header Banner */}
                <Card className="p-6 sm:p-8 space-y-6 bg-gradient-to-br from-white via-slate-50/50 to-indigo-50/30 border-slate-200/80">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-3 max-w-2xl">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="indigo" size="sm">
                          {activeCourse.role || "Target Career Track"}
                        </Badge>
                        <span className="text-xs font-semibold text-slate-500">
                          {activeCourse.modules?.length || 0} Modules · {courseProgress.totalLessons} Lessons
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-semibold text-slate-500">
                          {activeCourse.estimatedHours || 14} Hours
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-semibold text-emerald-600">
                          {activeCourse.level || "Beginner → Advanced"}
                        </span>
                      </div>

                      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                        {activeCourse.title}
                      </h1>

                      <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                        {activeCourse.description}
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {activeCourse.skills?.map((sk, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/70"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Progress Card & Start CTA */}
                    <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-4 shrink-0 lg:w-72">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                        <span>Course Progress</span>
                        <span className="font-bold text-slate-900">{courseProgress.percentage}%</span>
                      </div>
                      <ProgressBar value={courseProgress.percentage} className="h-2.5" />
                      <p className="text-[11px] text-slate-500">
                        {courseProgress.completedLessons} of {courseProgress.totalLessons} lessons completed
                      </p>

                      {courseProgress.currentLesson && (
                        <Button
                          variant="primary"
                          className="w-full"
                          onClick={() => handleOpenLesson(activeCourse.id, courseProgress.currentLesson.slug || courseProgress.currentLesson.id)}
                        >
                          {courseProgress.completedLessons > 0 ? "Resume Learning →" : "Start Course →"}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>

                {/* What You Will Learn */}
                <Card className="p-6 sm:p-7 space-y-4 border-slate-200/80 bg-white">
                  <h3 className="text-lg font-bold text-slate-900">What You Will Learn</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700">
                    {(activeCourse.learningOutcomes || [
                      "Core architecture and syntax patterns adhering to modern best practices",
                      "Memory models, execution lifecycle, and concurrency mechanisms",
                      "Idiomatic design patterns, testing workflows, and debugging strategies",
                      "Production-grade integration with relational and distributed databases",
                      "Architecting and shipping real-world capstone projects",
                      "Technical interview readiness with Big-O optimization analysis",
                    ]).map((outcome, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50/70 border border-slate-100">
                        <FiCheck className="text-emerald-600 mt-0.5 shrink-0" />
                        <span className="leading-relaxed">{outcome}</span>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Course Curriculum Preview Accordion */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-slate-900">Course Curriculum</h2>
                    <span className="text-xs font-medium text-slate-500">
                      Click any topic to start learning
                    </span>
                  </div>

                  <div className="space-y-3">
                    {activeCourse.modules?.map((mod, modIdx) => {
                      const isExpanded = expandedModules[mod.id] !== undefined
                        ? expandedModules[mod.id]
                        : modIdx === 0 || mod.id === suggestedExpandedModuleId
                      const modLessons = mod.lessons || []
                      const completedInMod = modLessons.filter((l) => completedLessons[l.id]).length
                      const isModCompleted = modLessons.length > 0 && completedInMod === modLessons.length

                      return (
                        <div
                          key={mod.id || modIdx}
                          className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm transition"
                        >
                          {/* Module Header (Clickable Accordion) */}
                          <button
                            onClick={() => toggleModule(mod.id)}
                            className="w-full p-5 text-left flex items-start sm:items-center justify-between gap-4 hover:bg-slate-50/80 transition"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                                  Module {mod.number || modIdx + 1}
                                </span>
                                {isModCompleted ? (
                                  <Badge variant="success" size="xs">
                                    <FiCheck className="mr-1" /> Module Completed
                                  </Badge>
                                ) : completedInMod > 0 ? (
                                  <Badge variant="warning" size="xs">
                                    In Progress ({completedInMod}/{modLessons.length})
                                  </Badge>
                                ) : null}
                              </div>
                              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                {mod.title}
                              </h3>
                              <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
                                {mod.description}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0 pt-1 sm:pt-0">
                              <span className="text-xs font-medium text-slate-400 hidden sm:inline">
                                {modLessons.length} lessons
                              </span>
                              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                                {isExpanded ? <FiChevronDown /> : <FiChevronRight />}
                              </div>
                            </div>
                          </button>

                          {/* Expanded Lessons List */}
                          {isExpanded && (
                            <div className="border-t border-slate-100 divide-y divide-slate-100 bg-slate-50/40">
                              {modLessons.map((les, lesIdx) => {
                                const isDone = Boolean(completedLessons[les.id])
                                const isCurrent = courseProgress.currentLesson?.id === les.id

                                return (
                                  <div
                                    key={les.id || lesIdx}
                                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white transition"
                                  >
                                    <div className="flex items-start gap-3">
                                      <div
                                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                                          isDone
                                            ? "bg-emerald-100 text-emerald-700"
                                            : isCurrent
                                            ? "bg-indigo-600 text-white ring-2 ring-indigo-200"
                                            : "bg-slate-200 text-slate-600"
                                        }`}
                                      >
                                        {isDone ? <FiCheck /> : lesIdx + 1}
                                      </div>

                                      <div className="space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <h4 className="text-sm font-bold text-slate-900">
                                            {les.title}
                                          </h4>
                                          {isCurrent && (
                                            <Badge variant="indigo" size="xs">
                                              Current
                                            </Badge>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                                          <span className="flex items-center gap-1">
                                            <FiClock className="text-slate-400" /> {les.duration || "~15 mins"}
                                          </span>
                                          {les.quickCheck?.length > 0 && (
                                            <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                                              Quick Check ({les.quickCheck.length}Q)
                                            </span>
                                          )}
                                          {les.hasPractice && (
                                            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                                              Practice Bridge
                                            </span>
                                          )}
                                          {les.hasCoding && (
                                            <span className="text-[11px] font-medium text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded border border-violet-100">
                                              Coding Bridge
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <Button
                                      variant={isDone ? "secondary" : isCurrent ? "primary" : "outline"}
                                      size="xs"
                                      className="shrink-0 self-end sm:self-center"
                                      onClick={() => handleOpenLesson(activeCourse.id, les.slug || les.id)}
                                    >
                                      {isDone ? "Review Lesson" : isCurrent ? "Continue Lesson →" : "Start Lesson"}
                                    </Button>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              </div>
      </div>
    )
  }

  // =========================================================================
  // VIEW 3: MAIN LEARNING HUB (Hub 3.0 Platform Overview)
  // Continue Learning Hero, Recommendations, My Courses,
  // BROWSE TECHNOLOGIES (Flagships), Learning Paths, Curated Resources
  // =========================================================================
  return (
    <div className="space-y-8 pb-20 max-w-7xl mx-auto px-4 sm:px-6">
      {/* 1. Page Header with Title, Contextual Target Role, and Universal Commander Action */}
      <PageHeader
        title="Learning"
        description="Learn the skills that move your career forward."
        eyebrow="CAREER SKILL ACCELERATOR"
        badge={targetRole ? `Target Role: ${targetRole}` : "Skill Accelerator"}
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto min-w-0">
            <div className="relative w-full min-w-0 sm:w-72" ref={searchContainerRef}>
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search courses & topics... (/)"
                value={searchQuery}
                onFocus={() => setIsSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setIsSearchOpen(true)
                  setSelectedSearchIndex(-1)
                }}
                onKeyDown={handleSearchKeyDown}
                className="pl-9 pr-8 py-1.5 rounded-lg border border-slate-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full min-w-0 sm:w-72"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("")
                    setIsSearchOpen(false)
                    setSelectedSearchIndex(-1)
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs p-0.5 rounded"
                  aria-label="Clear search"
                >
                  <FiX />
                </button>
              ) : (
                <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 pointer-events-none">
                  /
                </kbd>
              )}
              {renderSearchDropdown(searchInputRef)}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const event = new CustomEvent("careerforge:copilot:open", {
                  detail: { prompt: "What should I learn next for my target role?" },
                })
                window.dispatchEvent(event)
              }}
              className="w-full sm:w-auto justify-center items-center gap-1.5 whitespace-nowrap"
            >
              <FiCpu className="text-indigo-600" /> Universal Commander
            </Button>
          </div>
        }
      />
      {legacyLessonError && (
        <Alert tone="rose">
          <div className="flex items-center justify-between gap-3">
            <span>{legacyLessonError}</span>
            <Button variant="secondary" size="xs" onClick={() => handleOpenLegacyLesson(querySkill)}>
              Retry
            </Button>
          </div>
        </Alert>
      )}
      {/* 3. EXPERIENCE NAVIGATION SWITCHER (Tabs) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 text-xs sm:text-sm font-semibold">
        {[
          { id: "tutor", label: "AI Tutor", icon: FiMessageCircle },
          { id: "structured", label: "Structured Learning", icon: FiLayers },
          { id: "discover", label: "Discover", icon: FiCompass },
          { id: "courses", label: "Courses", icon: FiBookOpen, count: ALL_FLAGSHIP_COURSES.length },
          { id: "paths", label: "Learning Paths", icon: FiLayers, count: allPaths.length },
          { id: "topics", label: "Topics", icon: FiZap },
          { id: "resources", label: "Verified Resources", icon: FiShield, count: VERIFIED_RESOURCES.length },
          { id: "question-bank", label: "Question Bank", icon: FiHelpCircle },
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = activeHubTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => {
                setLocalHubTab(tab.id)
                setSearchParams(tab.id === "discover" ? {} : { tab: tab.id })
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition shrink-0 ${
                isActive
                  ? "bg-indigo-600 text-white shadow-sm font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Icon className={isActive ? "text-white" : "text-slate-400"} />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {activeHubTab === "tutor" && <ConversationalTutor initialCourseContext={location.state?.courseContext || null} />}
      {activeHubTab === "structured" && <StructuredLearningHub onAskTutor={(courseContext) => navigate("/learning?tab=tutor", { state: { courseContext } })} />}

      {/* DISCOVER TAB (MAIN OVERVIEW) */}
      {activeHubTab === "discover" && (
        <div className="space-y-8">
          {/* 2. CONTINUE LEARNING HERO CARD */}
      <Card className="p-6 sm:p-8 bg-gradient-to-br from-white via-indigo-50/20 to-sky-50/30 border-slate-200/80 shadow-sm relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600"></span>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Continue Learning
              </span>
            </div>

            {primaryContinuation?.course ? (
              <>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {primaryContinuation.course.title}
                </h2>
                <p className="text-sm font-semibold text-slate-700">
                  Module {primaryContinuation.progress?.currentModule?.number || 1} ·{" "}
                  {primaryContinuation.progress?.currentLesson?.title || "Choose a lesson to continue"}
                </p>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  {primaryContinuation.course.description}
                </p>

                <div className="space-y-1.5 pt-2 max-w-md">
                  <div className="flex justify-between text-xs font-bold text-slate-700">
                    <span>Course Progress</span>
                    <span>{primaryContinuation.progress?.percentage || 0}% complete</span>
                  </div>
                  <ProgressBar
                    value={primaryContinuation.progress?.percentage || 0}
                    className="h-2"
                  />
                </div>
              </>
            ) : (
              <>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Start Learning
                </h2>
                <p className="text-sm text-slate-600">
                  Choose a learning path based on your career goals and verified skill gaps.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            {primaryContinuation?.course ? (
              <>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleStartHeroLesson}
                  className="w-full sm:w-auto text-sm font-bold shadow-md shadow-indigo-100"
                >
                  Start Lesson <FiArrowRight className="ml-2" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/practice?skill=${encodeURIComponent(
                        primaryContinuation.course.skills?.[0] || primaryContinuation.course.skill || ""
                      )}`
                    )
                  }
                  className="w-full sm:w-auto"
                >
                  <FiZap className="mr-2 text-emerald-600" /> Practice Challenges
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleOpenCourse(primaryContinuation.course.slug || primaryContinuation.course.id)}
                  className="w-full sm:w-auto"
                >
                  View Course Curriculum
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                onClick={() =>
                  pathsSectionRef.current?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Explore Learning Paths <FiArrowRight className="ml-2" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* 3. RECOMMENDED FOR YOU (Evidence-Backed from Profile & Roadmap) */}
      <div className="space-y-4">
        <SectionHeader
          title="Recommended For You"
          description="Personalized priorities derived from your target role, skill gap matrix, and recent practice performance."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recommendations.slice(0, 3).map((rec, idx) => {
            const matchedCourse = allCourses.find(
              (c) =>
                (Array.isArray(c?.skills) && c.skills.some((s) => s.toLowerCase() === rec.skill.toLowerCase())) ||
                (c?.skill && c.skill.toLowerCase() === rec.skill.toLowerCase()) ||
                c?.title?.toLowerCase().includes(rec.skill.toLowerCase())
            )

            return (
              <Card
                key={idx}
                className="p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-md transition border-slate-200/80"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant={rec.tag === "Interview Priority" ? "warning" : "indigo"} size="xs">
                      {rec.tag || "Recommended Next"}
                    </Badge>
                    <span className="text-[11px] font-semibold text-slate-400">Priority #{idx + 1}</span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">{rec.skill}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{rec.reason}</p>
                  </div>
                </div>

                <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    {matchedCourse ? `${matchedCourse.modules?.length || 4} Modules` : "Structured Lesson"}
                  </span>
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => {
                      if (matchedCourse) {
                        handleOpenCourse(matchedCourse.slug || matchedCourse.id)
                      } else {
                        handleOpenLegacyLesson(rec.skill)
                      }
                    }}
                  >
                    Learn Now →
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* 4. MY LEARNING (Active Courses, Completed Courses, Saved Resources) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">My Learning</h2>
            <p className="text-xs text-slate-500">Manage your active enrollments and saved materials.</p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => setMyLearningTab("active")}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                myLearningTab === "active"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Active Courses
            </button>
            <button
              onClick={() => setMyLearningTab("completed")}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                myLearningTab === "completed"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Completed
            </button>
            <button
              onClick={() => setMyLearningTab("saved")}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                myLearningTab === "saved"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Saved Resources ({savedResourceIds.length})
            </button>
          </div>
        </div>

        {myLearningTab === "active" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allCourses.filter((course) => {
              const progress = calculateCourseProgress(course, completedLessons)
              return activeCourseRecord?.courseId === course.id || (progress.completedLessons > 0 && !progress.isCompleted)
            }).map((course) => {
              const prog = calculateCourseProgress(course, completedLessons)
              return (
                <Card
                  key={course.id}
                  className="p-5 flex flex-col justify-between hover:shadow-md transition border-slate-200/80"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="indigo" size="xs">
                        {course.category}
                      </Badge>
                      <span className="text-xs font-bold text-slate-900">{prog.percentage}%</span>
                    </div>

                    <div>
                      <h4 className="text-base font-bold text-slate-900">{course.title}</h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{course.description}</p>
                    </div>

                    <div className="space-y-1">
                      <ProgressBar value={prog.percentage} className="h-1.5" />
                      <span className="text-[11px] text-slate-400">
                        {prog.completedLessons} of {prog.totalLessons} lessons
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => handleOpenCourse(course.slug || course.id)}
                    >
                      View Details
                    </Button>
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        const targetLes = prog.currentLesson || course.modules?.[0]?.lessons?.[0]
                        if (targetLes) handleOpenLesson(course.id, targetLes.slug || targetLes.id)
                        else handleOpenCourse(course.slug || course.id)
                      }}
                    >
                      Continue →
                    </Button>
                  </div>
                </Card>
              )
            })}
            {!allCourses.some((course) => {
              const progress = calculateCourseProgress(course, completedLessons)
              return activeCourseRecord?.courseId === course.id || (progress.completedLessons > 0 && !progress.isCompleted)
            }) && (
              <EmptyState
                title="No active courses"
                description="Start a course from the Courses tab to see it here."
              />
            )}
          </div>
        )}

        {myLearningTab === "completed" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allCourses.filter((course) => calculateCourseProgress(course, completedLessons).isCompleted).map((course) => (
              <Card key={course.id} className="p-5 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{course.title}</h3>
                  <p className="text-xs text-slate-500">Completed course</p>
                </div>
                <Button variant="secondary" size="xs" onClick={() => handleOpenCourse(course.slug || course.id)}>
                  Review
                </Button>
              </Card>
            ))}
            {!allCourses.some((course) => calculateCourseProgress(course, completedLessons).isCompleted) && (
              <EmptyState title="No completed courses" description="Completed courses will appear here." />
            )}
          </div>
        )}

        {myLearningTab === "saved" && (
          <div>
            {savedResourcesList.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedResourcesList.map((res) => (
                  <Card key={res.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                        {res.type}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{res.title}</h4>
                      <p className="text-xs text-slate-500 line-clamp-1">{res.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-indigo-600 hover:bg-slate-50 text-xs flex items-center gap-1"
                      >
                        <FiExternalLink /> Open
                      </a>
                      <button
                        onClick={() => toggleSaveResource(res.id)}
                        className="text-xs text-rose-500 hover:text-rose-700 p-1.5"
                      >
                        Remove
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center bg-white rounded-2xl border border-slate-200/80 p-6 text-xs text-slate-500">
                You haven't bookmarked any resources yet. Click "Save" on any resource below to build your library.
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. BROWSE TECHNOLOGIES (Flagship Complete Curriculums) */}
      <div ref={browseTechSectionRef} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Complete Structured Curriculums
              </span>
              <Badge variant="indigo" size="xs">Flagship Platform</Badge>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              Browse Technologies
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Master complete technologies from beginner fundamentals to advanced production architecture.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BROWSE_TECHNOLOGIES.map((techItem) => {
            const courseObj = getCourseById(techItem.id) || getCourseById(techItem.courseId)
            const p = calculateCourseProgress(courseObj, completedLessons)
            const isStarted = p.completedLessons > 0

            return (
              <Card
                key={techItem.id}
                className="p-5 flex flex-col justify-between hover:border-indigo-200 hover:shadow-lg hover:-translate-y-0.5 transition duration-200 border-slate-200/80 bg-white group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="indigo" size="xs">
                      {techItem.badge}
                    </Badge>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {techItem.level}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition">
                      {techItem.name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {techItem.description}
                    </p>
                  </div>

                  {/* Progress or Stats */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-600 font-medium">
                      <span>{techItem.totalModules} Chapters · {techItem.totalTopics} Topics</span>
                      {isStarted && <span className="text-indigo-600 font-bold">{p.percentage}%</span>}
                    </div>
                    {isStarted ? (
                      <ProgressBar value={p.percentage} className="h-1.5" />
                    ) : (
                      <div className="text-[11px] text-slate-400">
                        ~{techItem.estimatedHours || 14} hours · Complete Curriculum
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 mt-2">
                  <Button
                    variant={isStarted ? "primary" : "outline"}
                    size="sm"
                    className="w-full text-xs font-bold"
                    onClick={() => handleOpenCourse(techItem.slug || techItem.id)}
                  >
                    {isStarted ? "Resume Learning →" : "Explore Curriculum →"}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* 6. LEARNING PATHS & TOPICS (Career Paths) */}
      <div ref={pathsSectionRef} className="space-y-4">
        <SectionHeader
          title="Learning Paths & Topics"
          description="End-to-end engineering career paths crafted to meet real technical hiring bars."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {allPaths.map((path) => (
            <Card
              key={path.id}
              className="p-6 flex flex-col justify-between hover:shadow-md transition border-slate-200/80 bg-white"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                    <FiCompass className="text-lg" />
                  </div>
                  <Badge variant="indigo" size="xs">
                    {path.courseCount} Courses
                  </Badge>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-slate-900">{path.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-2">
                    {path.description}
                  </p>
                </div>

                <div className="text-xs font-semibold text-slate-500">
                  {path.moduleCount} Comprehensive Modules
                </div>
              </div>

              <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 truncate max-w-[160px]">
                  {path.courses?.[0]?.title
                    ? "Includes " + path.courses[0].title
                    : typeof path.courses?.[0] === "string"
                    ? "Includes " + path.courses[0].replace("-", " ")
                    : "Career Track"}
                </span>
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => {
                    const firstCourseId = path.courses?.[0]?.id ||
                      (typeof path.courses?.[0] === "string" ? path.courses[0] : null)
                    if (firstCourseId) handleOpenCourse(firstCourseId)
                  }}
                >
                  Explore Path →
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Topics by Category Pill Selector (for category exploration) */}
      <div className="space-y-3 pt-2">
        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Browse by Domain Category
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          {LEARNING_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                categoryFilter === cat.id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

        </div>
      )}

      {/* 4. COURSES TAB */}
      {activeHubTab === "courses" && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-2xl font-black text-slate-900">All Complete Flagship Curriculums</h2>
            <p className="text-sm text-slate-500 mt-1">
              Complete end-to-end courses that teach you from foundational principles to advanced production architectures.
            </p>
            {/* Category Pills */}
            <div className="flex items-center gap-2 flex-wrap pt-4">
              {LEARNING_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    categoryFilter === cat.id
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {BROWSE_TECHNOLOGIES.filter((t) => categoryFilter === "ALL" || t.category === categoryFilter).map((techItem) => {
              const courseObj = getCourseById(techItem.id) || getCourseById(techItem.courseId)
              const p = calculateCourseProgress(courseObj, completedLessons)
              const isStarted = p.completedLessons > 0

              return (
                <Card
                  key={techItem.id}
                  className="p-6 flex flex-col justify-between hover:border-indigo-300 hover:shadow-lg transition border-slate-200/80 bg-white"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="indigo" size="xs">
                        {techItem.badge}
                      </Badge>
                      <span className="text-xs font-semibold text-slate-400">{techItem.level}</span>
                    </div>

                    <div>
                      <h3 className="text-xl font-bold text-slate-900">{techItem.name}</h3>
                      <p className="text-xs text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                        {techItem.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="flex justify-between text-xs text-slate-600 font-medium">
                        <span>{techItem.totalModules} Chapters · {techItem.totalTopics} Topics</span>
                        {isStarted && <span className="text-indigo-600 font-bold">{p.percentage}%</span>}
                      </div>
                      {isStarted ? (
                        <ProgressBar value={p.percentage} className="h-2" />
                      ) : (
                        <div className="text-xs text-slate-400">~{techItem.estimatedHours || 14} hours · Complete Curriculum</div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 mt-3 border-t border-slate-100">
                    <Button
                      variant={isStarted ? "primary" : "outline"}
                      size="sm"
                      className="w-full font-bold"
                      onClick={() => handleOpenCourse(techItem.slug || techItem.id)}
                    >
                      {isStarted ? "Resume Learning →" : "Start Learning →"}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* 5. LEARNING PATHS TAB */}
      {activeHubTab === "paths" && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-2xl font-black text-slate-900">Curated Engineering Career Paths</h2>
            <p className="text-sm text-slate-500 mt-1">
              Multi-course paths designed to align with job titles and technical interview bars.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {allPaths.map((path) => (
              <Card
                key={path.id}
                className="p-6 flex flex-col justify-between hover:shadow-lg transition border-slate-200/80 bg-white"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                      <FiCompass className="text-lg" />
                    </div>
                    <Badge variant="indigo" size="xs">
                      {path.courseCount} Courses Enrolled
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{path.title}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {path.description}
                    </p>
                  </div>

                  <div className="text-xs font-semibold text-slate-500">
                    {path.moduleCount} Comprehensive Modules · {path.lessonCount} Topics
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Enrolled Courses:
                    </span>
                    <ul className="text-xs text-slate-600 space-y-1">
                      {path.courses?.map((c, cIdx) => (
                        <li key={cIdx} className="flex items-center gap-1.5">
                          <FiCheck className="text-emerald-500 shrink-0 text-xs" />
                          <span className="truncate">{c.title || c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 mt-3 border-t border-slate-100">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full font-bold"
                    onClick={() => {
                      const firstCourseId = path.courses?.[0]?.id || "python"
                      handleOpenCourse(firstCourseId)
                    }}
                  >
                    Start Career Path →
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 6. TOPICS TAB (Dynamic Topic Engine) */}
      {activeHubTab === "topics" && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                AI Curriculum Synthesizer
              </span>
              <Badge variant="indigo" size="xs">Dynamic Topic Engine</Badge>
            </div>
            <h2 className="text-2xl font-black text-slate-900">
              Dynamic Topic Learning Platform
            </h2>
            <p className="text-sm text-slate-500 max-w-3xl">
              Search any programming framework, library, architecture pattern, or tool. CareerForge AI synthesizes complete 17-pillar structured educational modules on-demand with syntax, runnable code, mental models, and interactive quizzes.
            </p>

            {/* Custom Concept Input */}
            <div className="pt-2 max-w-2xl">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (customTopicInput.trim()) {
                    handleOpenDynamicTopic(customTopicInput.trim())
                  }
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <FiZap className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-500 text-sm" />
                  <input
                    type="text"
                    placeholder="Enter any topic (e.g. LangGraph, Docker Compose, Redis, Kafka, WebSockets...)"
                    value={customTopicInput}
                    onChange={(e) => setCustomTopicInput(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
                <Button variant="primary" size="sm" type="submit" className="shrink-0 font-bold">
                  ⚡ Teach Me Topic →
                </Button>
              </form>
            </div>
          </div>

          {/* Pre-Compiled Flagship Blueprints */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900">Popular High-Yield Topics Ready to Learn</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  id: "langgraph",
                  title: "LangGraph Multi-Agent Workflows",
                  skill: "LangGraph",
                  level: "Intermediate",
                  duration: "~20 mins",
                  description: "Cyclic stateful multi-agent workflows, checkpointing, and conditional routing for production LLM systems.",
                },
                {
                  id: "react-usememo",
                  title: "React useMemo & useCallback",
                  skill: "React",
                  level: "Intermediate",
                  duration: "~15 mins",
                  description: "Preventing expensive re-computations and referential equality bugs in high-performance component trees.",
                },
                {
                  id: "redis",
                  title: "Redis Caching & Data Structures",
                  skill: "Redis",
                  level: "Intermediate",
                  duration: "~18 mins",
                  description: "High-throughput in-memory caching, sub-millisecond latency, and cache eviction algorithms (LRU/LFU).",
                },
                {
                  id: "docker-compose",
                  title: "Docker Compose Multi-Container Orchestration",
                  skill: "Docker",
                  level: "Intermediate",
                  duration: "~18 mins",
                  description: "Defining multi-service local architectures with isolated networks, persistent volumes, and health checks.",
                },
                {
                  id: "vector-embeddings",
                  title: "Vector Embeddings & Semantic Spaces",
                  skill: "RAG & GenAI",
                  level: "Intermediate",
                  duration: "~20 mins",
                  description: "Converting unstructured text into high-dimensional geometric representations and cosine distance math.",
                },
                {
                  id: "chunking-strategies",
                  title: "Chunking Strategies & Text Splitters",
                  skill: "RAG & GenAI",
                  level: "Intermediate",
                  duration: "~15 mins",
                  description: "Optimal token splitting, sliding window chunk overlaps, and semantic document boundaries for RAG.",
                },
              ].map((bp) => (
                <Card
                  key={bp.id}
                  className="p-5 flex flex-col justify-between hover:border-indigo-300 hover:shadow-md transition border-slate-200/80 bg-white"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Badge variant="indigo" size="xs">{bp.skill}</Badge>
                      <span className="text-xs font-semibold text-slate-400 flex items-center gap-1">
                        <FiClock className="text-xs" /> {bp.duration}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-slate-900">{bp.title}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {bp.description}
                    </p>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-100">
                    <Button
                      variant="outline"
                      size="xs"
                      className="w-full font-bold hover:bg-indigo-50 hover:text-indigo-600"
                      onClick={() => handleOpenDynamicTopic(bp.id)}
                    >
                      Start 17-Pillar Lesson →
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. PRACTICE & PROJECTS TAB */}
      {activeHubTab === "practice-projects" && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-2xl font-black text-slate-900">Engineering Capstones & Practice Platforms</h2>
            <p className="text-sm text-slate-500 mt-1">
              Apply what you learn in end-to-end production capstones and interactive coding platforms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                id: "rag-capstone",
                title: "Enterprise Document Q&A System with LangChain",
                course: "RAG & GenAI",
                duration: "~40 mins",
                level: "Capstone",
                description: "Build an end-to-end RAG assistant ingesting PDFs, generating embeddings, persisting in pgvector/Chroma, and querying with citation grounding.",
                link: () => handleOpenLesson("rag", "rag-capstone-project"),
              },
              {
                id: "react-capstone",
                title: "Full-Stack Component Dashboard with State Architecture",
                course: "React",
                duration: "~30 mins",
                level: "Capstone",
                description: "Implement declarative UI flows, custom reusable hooks, memoized selectors, and robust API error boundaries.",
                link: () => handleOpenLesson("react", "react-state-lifecycle"),
              },
              {
                id: "python-capstone",
                title: "Enterprise REST API Microservices with SQL Persistence",
                course: "Python",
                duration: "~45 mins",
                level: "Capstone",
                description: "Develop decoupled RESTful services with typed Pydantic request models, relational database transactions, and error logging.",
                link: () => handleOpenLesson("python", "python-modules"),
              },
              {
                id: "sql-capstone",
                title: "Multi-Table Relational Schema & Query Optimization Engine",
                course: "SQL & Databases",
                duration: "~35 mins",
                level: "Capstone",
                description: "Design normalized schemas (3NF), complex multi-table joins, window functions, and EXPLAIN ANALYZE index plans.",
                link: () => handleOpenLesson("sql", "sql-joins"),
              },
            ].map((proj) => (
              <Card
                key={proj.id}
                className="p-6 flex flex-col justify-between hover:shadow-md transition border-slate-200/80 bg-white"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="indigo" size="xs">{proj.course}</Badge>
                    <span className="text-xs font-semibold text-emerald-600">{proj.level}</span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{proj.title}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {proj.description}
                    </p>
                  </div>

                  <div className="text-xs font-medium text-slate-500 flex items-center gap-1">
                    <FiClock className="text-slate-400" /> Estimated Time: {proj.duration}
                  </div>
                </div>

                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <Button variant="primary" size="sm" onClick={proj.link}>
                    Start Capstone Project →
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Quick Bridges to Practice Center and Coding Workspace */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <Card className="p-6 bg-gradient-to-r from-indigo-50 to-white border-indigo-100 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-slate-900">CareerForge Practice Arena</h4>
                <p className="text-xs text-slate-600 mt-1">Topic-based drills, MCQs, and timed interview assessments.</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => navigate("/practice")}>
                Go to Practice Arena →
              </Button>
            </Card>

            <Card className="p-6 bg-gradient-to-r from-purple-50 to-white border-purple-100 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-slate-900">Coding Platform</h4>
                <p className="text-xs text-slate-600 mt-1">In-browser code editor with automated test suite execution.</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => navigate("/coding")}>
                Go to Coding Platform →
              </Button>
            </Card>
          </div>
        </div>
      )}

      {/* 8. VERIFIED RESOURCES TAB */}
      {activeHubTab === "resources" && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Authoritative Reference
              </span>
              <Badge variant="indigo" size="xs">Verified Documentation</Badge>
            </div>
            <h2 className="text-2xl font-black text-slate-900">
              Verified Official Documentation Directory
            </h2>
            <p className="text-sm text-slate-500">
              Direct access to authoritative, checked documentation from official maintainers (Python Docs, react.dev, MDN, PostgreSQL, Docker, LangChain, Pinecone).
            </p>

            {/* Category Pills */}
            <div className="flex items-center gap-2 flex-wrap pt-2">
              {["ALL", "PROGRAMMING", "WEB", "DATABASES", "DEVOPS", "AI & ML"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    categoryFilter === cat
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat === "ALL" ? "All Domains" : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {VERIFIED_RESOURCES.filter((r) => categoryFilter === "ALL" || r.category === categoryFilter).map((res) => (
              <Card
                key={res.id}
                className="p-6 flex flex-col justify-between hover:border-indigo-300 hover:shadow-md transition border-slate-200/80 bg-white"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="indigo" size="xs">{res.skill}</Badge>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                      <FiCheck className="text-emerald-600" /> Verified Official
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">{res.title}</h3>
                    <span className="text-xs font-semibold text-indigo-600 block mt-0.5">{res.provider}</span>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                      {res.description}
                    </p>
                  </div>

                  <div className="text-[11px] text-slate-400">
                    Last Verified: {res.lastChecked}
                  </div>
                </div>

                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-mono truncate max-w-[150px]">{new URL(res.url).hostname}</span>
                  <a
                    href={res.url}
                    {...getResourceLinkAttributes(res)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    Open Docs <FiExternalLink className="text-xs" />
                  </a>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 9. YOUTUBE AI TUTOR TAB */}
      {activeHubTab === "youtube" && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-2xl font-black text-slate-900">YouTube AI Tutor & Video Learning</h2>
            <p className="text-sm text-slate-500 mt-1">
              Grounded video learning with transcript ingestion, timestamp-anchored key takeaways, and comprehension checks.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 text-slate-900 rounded-2xl space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-2xl border border-rose-200">
              <FiVideo />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Turn Any YouTube Video into an Interactive Masterclass</h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Paste any technical tutorial from YouTube. CareerForge indexes the transcript, extracts core code patterns, highlights common pitfalls, and creates an interactive comprehension quiz.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <Button
                variant="primary"
                onClick={() => navigate("/youtube-learning")}
              >
                Launch YouTube AI Tutor →
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowYouTubeModal(true)}
              >
                <FiPlus className="mr-1.5" /> Ingest New Video
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* QUESTION BANK TAB */}
      {activeHubTab === "question-bank" && (
        <QuestionBankHub key={searchParams.get("topic") || searchParams.get("skill") || "default"} initialTopic={searchParams.get("topic") || searchParams.get("skill") || ""} />
      )}

      {/* YouTube Ingestion Modal */}
      {showYouTubeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
                  <FiVideo />
                </div>
                <h3 className="text-base font-bold text-slate-900">Add YouTube Video Tutorial</h3>
              </div>
              <button
                onClick={() => {
                  setShowYouTubeModal(false)
                  setYtError(null)
                  setYtSuccess(null)
                }}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <FiX />
              </button>
            </div>

            {ytSuccess ? (
              <div className="space-y-4 text-center py-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-xl">
                  <FiCheckCircle />
                </div>
                <h4 className="text-base font-bold text-slate-900">Video Ingested Successfully!</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  CareerForge YouTube AI Tutor has processed this tutorial, generated structured key takeaways, and formulated practice quizzes.
                </p>
                <div className="flex gap-2 justify-center pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setShowYouTubeModal(false)
                      navigate(`/youtube-learning?contentId=${ytSuccess.contentId || ytSuccess._id || ytSuccess.id || ""}`)
                    }}
                  >
                    Open in YouTube AI Tutor →
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddYouTube} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">YouTube Video URL</label>
                  <input
                    type="url"
                    required
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={ytUrl}
                    onChange={(e) => setYtUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Skill or Topic Tag</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. React, Docker, System Design"
                    value={ytSkill}
                    onChange={(e) => setYtSkill(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                {ytError && (
                  <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-200">
                    {ytError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowYouTubeModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={ytLoading}
                  >
                    {ytLoading ? "Ingesting Video..." : "Process Tutorial"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default LearningHubPage
