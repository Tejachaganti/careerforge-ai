import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowRight,
  FiClock,
  FiCompass,
  FiSliders,
  FiX,
  FiZap,
} from "react-icons/fi";
import PageHeader from "../components/ui/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import { TableSkeleton } from "../components/ui/Skeleton";
import AdaptiveOverviewHero from "../components/practice/AdaptiveOverviewHero";
import AdaptiveRecommendationPanel from "../components/practice/AdaptiveRecommendationPanel";
import SkillIntelligencePanel from "../components/practice/SkillIntelligencePanel";
import ActiveAssessmentWorkspace from "../components/practice/ActiveAssessmentWorkspace";
import { useToast } from "../context/ToastContext";
import api from "../services/api";
import practiceService from "../services/practice.service";
import {
  COMPANY_MOCK_TEST_TEMPLATES,
  PRACTICE_DOMAINS,
  QUICK_PRACTICE_PRESETS,
  buildStructuredExplanation,
  identifyWeakTopics,
} from "../services/practiceCenter";

function renderModalPortal(node) {
  if (typeof document !== "undefined" && document.body) {
    return createPortal(node, document.body);
  }
  return node;
}

function buildClientAdaptiveFallback({
  historyList = [],
  performanceData = null,
  profile = null,
  focusTopic = "JavaScript",
  focusType = "technical",
}) {
  const completed = (Array.isArray(historyList) ? historyList : []).filter(
    (item) => !item?.status || item.status === "completed"
  );
  const topicLower = String(focusTopic || "JavaScript").trim().toLowerCase();
  const topicSessions = completed.filter(
    (item) => String(item.topic || "").trim().toLowerCase() === topicLower
  );
  const totalQuestions =
    performanceData?.overall?.totalQuestions ??
    performanceData?.totalQuestions ??
    completed.reduce((s, item) => s + Number(item.totalQuestions || 0), 0);
  const attemptedQuestions =
    performanceData?.overall?.attemptedQuestions ??
    performanceData?.attemptedQuestions ??
    completed.reduce(
      (s, item) => s + Number(item.attemptedQuestions || item.totalQuestions || 0),
      0
    );
  const sessionsCount = performanceData?.sessions ?? completed.length;
  const overallScore =
    performanceData?.overall?.score ?? performanceData?.score ?? null;
  const overallAccuracy =
    performanceData?.overall?.accuracy ?? performanceData?.accuracy ?? null;

  const topicAnswered = topicSessions.reduce(
    (sum, item) => sum + Number(item.attemptedQuestions ?? item.totalQuestions ?? 0),
    0
  );
  const evidenceSufficient = topicAnswered >= 5 && topicSessions.length >= 2;
  const baseDifficulty = topicSessions[0]?.difficulty || "medium";
  const profileSkills = Array.isArray(profile?.skills) ? profile.skills : [];
  const improvingSkills = profileSkills
    .slice(0, 6)
    .map((skillName) => ({
      skill: typeof skillName === "string" ? skillName : skillName?.name || skillName?.skill,
      type: "technical",
      questions: 0,
      answered: 0,
      score: null,
      accuracy: null,
      lastPracticedAt: null,
      evidenceSource: "Profile Skill",
      needsBaseline: true,
    }))
    .filter((item) => Boolean(item.skill));

  const confidence =
    topicAnswered >= 10 && topicSessions.length >= 2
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
    sessionsCount,
    timeline,
    delta:
      performanceData?.trend?.available &&
      typeof performanceData.trend.difference === "number"
        ? performanceData.trend.difference
        : null,
    direction: performanceData?.trend?.direction || "unknown",
    headline:
      sessionsCount === 0
        ? "Complete your first session to start tracking progress across attempts."
        : sessionsCount === 1
        ? "Baseline captured. Complete one more session to measure learning progress."
        : "Tracking accuracy across completed practice sessions.",
  };

  const whyThisPractice = {
    topicReason: `Focused on ${focusTopic} based on your active practice priorities.`,
    difficultyReason: evidenceSufficient
      ? `Calibrated from ${topicAnswered} completed answers across ${topicSessions.length} sessions.`
      : `Calibrating baseline at ${baseDifficulty} until 5 answered questions across 2 sessions exist.`,
    weakConcepts: [],
  };

  return {
    available: sessionsCount > 0 || improvingSkills.length > 0,
    coachSummary: {
      headline:
        sessionsCount === 0
          ? `Let's establish your ${focusTopic} baseline.`
          : `Ready for your next ${focusTopic} adaptive session.`,
      message:
        sessionsCount === 0
          ? "Complete a short adaptive session so the engine can identify concept-level strengths and weak areas."
          : `Using your ${sessionsCount} completed session(s) to target weak concepts and calibrate difficulty.`,
      actionLabel:
        sessionsCount === 0
          ? `Start ${focusTopic} Baseline`
          : `Continue ${focusTopic} Practice`,
      confidence,
    },
    learningProgress,
    overview: {
      sessions: sessionsCount,
      totalQuestions,
      attemptedQuestions,
      overallScore,
      overallAccuracy,
      currentFocus: focusTopic,
      currentAdaptation: {
        topic: focusTopic,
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
      strongSkills: (performanceData?.strengths || []).map((s) => ({
        skill: s.area,
        type: s.type || "technical",
        score: s.score,
        accuracy: s.accuracy,
        questions: 0,
        answered: 0,
        evidenceSource: "Practice History",
        confidence: "verified",
      })),
      improvingSkills: improvingSkills.length
        ? improvingSkills
        : (performanceData?.weakAreas || []).map((w) => ({
            skill: w.area,
            type: w.type || "technical",
            score: w.score,
            accuracy: w.accuracy,
            questions: 0,
            answered: 0,
            evidenceSource: "Practice History",
            confidence: "insufficient",
          })),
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
      previousPerformance:
        topicSessions.length > 0
          ? {
              available: true,
              score: topicSessions[0]?.score ?? null,
              accuracy: topicSessions[0]?.accuracy ?? null,
              questions: topicAnswered,
              answered: topicAnswered,
              sessions: topicSessions.length,
            }
          : {
              available: false,
              score: null,
              accuracy: null,
              questions: 0,
              answered: 0,
              sessions: 0,
            },
      learningObjective: `Build a verified ${focusTopic} baseline and identify concept-level gaps.`,
    },
  };
}

export function PracticeCenterPage() {
  const [searchParams] = useSearchParams();
  const querySkill = searchParams.get("skill");
  const { showToast } = useToast();

  // Dashboard & Profile State
  const [profile, setProfile] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [performanceData, setPerformanceData] = useState(null);
  const [adaptiveData, setAdaptiveData] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [pageError, setPageError] = useState(null);

  // Adaptive Practice Configurator State
  const [adaptiveType, setAdaptiveType] = useState("technical");
  const [adaptiveTopic, setAdaptiveTopic] = useState(
    () => querySkill || "JavaScript"
  );
  const [adaptiveDifficulty, setAdaptiveDifficulty] = useState("adaptive");
  const [adaptiveCount, setAdaptiveCount] = useState(10);
  const [adaptiveTimeLimit, setAdaptiveTimeLimit] = useState(0);
  const hasUserPickedTopicRef = useRef(Boolean(querySkill));

  // Custom Test Builder Modal State
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);
  const [customType, setCustomType] = useState("technical");
  const [customTopic, setCustomTopic] = useState(
    () => querySkill || "JavaScript"
  );
  const [customDifficulty, setCustomDifficulty] = useState(
    () => searchParams.get("difficulty") || "medium"
  );
  const [customCount, setCustomCount] = useState(10);
  const [customTimeLimitMinutes, setCustomTimeLimitMinutes] = useState(15);

  // Active Assessment State
  const [activeSession, setActiveSession] = useState(null);
  const [sessionTitle, setSessionTitle] = useState("Practice Session");
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answersByQuestion, setAnswersByQuestion] = useState({});
  const [liveFeedbackByQuestion, setLiveFeedbackByQuestion] = useState({});
  const [checkingAnswer, setCheckingAnswer] = useState(false);
  const questionStartTimesRef = useRef({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionResult, setSessionResult] = useState(null);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);

  // Timer State
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(null);
  const timerIntervalRef = useRef(null);
  const handleFinalSubmitRef = useRef(null);

  // Historical Test Review Modal
  const [historicalReviewSession, setHistoricalReviewSession] = useState(null);
  const [loadingHistoricalReview, setLoadingHistoricalReview] = useState(false);

  const targetRole = profile?.careerGoal || "Software Engineer";
  const profileSkills = useMemo(() => {
    const raw = Array.isArray(profile?.skills) ? profile.skills : [];
    return raw
      .map((item) => (typeof item === "string" ? item : item?.name || item?.skill))
      .filter(Boolean);
  }, [profile]);

  const topGapSkill = useMemo(() => {
    if (querySkill) return querySkill;
    return profileSkills[0] || "JavaScript";
  }, [querySkill, profileSkills]);

  const loadDashboardData = async (topicParam = null) => {
    try {
      return await Promise.allSettled([
        practiceService.getHistory({ limit: 15 }),
        practiceService.getPerformance(),
        practiceService.getAdaptiveOverview({ topic: topicParam || undefined }),
        api.get("/profile").then((res) => res.data),
      ]);
    } catch (err) {
      console.warn("Could not load practice history/performance:", err);
      return [];
    } finally {
      setDashboardLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadDashboardData(querySkill).then((results) => {
      if (!active) return;
      const [histRes, perfRes, adaptiveRes, profileRes] = results;
      if (histRes?.status === "fulfilled" && Array.isArray(histRes.value)) {
        setHistoryList(histRes.value);
      }
      if (perfRes?.status === "fulfilled" && perfRes.value) {
        setPerformanceData(perfRes.value);
      }
      if (adaptiveRes?.status === "fulfilled" && adaptiveRes.value) {
        setAdaptiveData(adaptiveRes.value);
        if (
          !hasUserPickedTopicRef.current &&
          adaptiveRes.value?.nextRecommendation?.topic
        ) {
          setAdaptiveTopic(adaptiveRes.value.nextRecommendation.topic);
          if (adaptiveRes.value?.nextRecommendation?.type) {
            setAdaptiveType(adaptiveRes.value.nextRecommendation.type);
          }
        }
      }
      if (profileRes?.status === "fulfilled" && profileRes.value) {
        setProfile(profileRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [querySkill]);

  const refreshDashboardData = async (topicParam = adaptiveTopic) => {
    const results = await loadDashboardData(topicParam);
    const [histRes, perfRes, adaptiveRes] = results;
    if (histRes?.status === "fulfilled" && Array.isArray(histRes.value)) {
      setHistoryList(histRes.value);
    }
    if (perfRes?.status === "fulfilled" && perfRes.value) {
      setPerformanceData(perfRes.value);
    }
    if (adaptiveRes?.status === "fulfilled" && adaptiveRes.value) {
      setAdaptiveData(adaptiveRes.value);
    }
  };

  // Timer Engine
  useEffect(() => {
    if (timeRemainingSeconds === null || timeRemainingSeconds === undefined) {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      return undefined;
    }

    if (
      timeRemainingSeconds <= 0 &&
      activeSession &&
      !sessionResult &&
      !isSubmitting
    ) {
      const timeoutId = setTimeout(() => {
        handleFinalSubmitRef.current?.();
      }, 0);
      return () => clearTimeout(timeoutId);
    }

    timerIntervalRef.current = setInterval(() => {
      setTimeRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timerIntervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [timeRemainingSeconds, activeSession, sessionResult, isSubmitting]);

  useEffect(() => {
    if (activeSession && activeSession.questions?.[currentQIndex]) {
      const q = activeSession.questions[currentQIndex];
      const qId = q.questionId || `q_${currentQIndex + 1}`;
      questionStartTimesRef.current[qId] ||= Date.now();
    }
  }, [activeSession, currentQIndex]);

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
      setIsSubmitting(true);
      setPageError(null);
      setSessionResult(null);
      setAnswersByQuestion({});
      setLiveFeedbackByQuestion({});
      setCurrentQIndex(0);
      setSubmitConfirmOpen(false);

      const displayTitle = title || `${topic} Practice Test`;
      setSessionTitle(displayTitle);

      const result = await practiceService.createSession({
        type,
        topic,
        difficulty,
        count,
        careerGoal: targetRole,
        skills: profileSkills,
        adaptiveMode:
          adaptiveMode !== undefined ? adaptiveMode : difficulty === "adaptive",
      });

      if (
        result?.sessionId &&
        Array.isArray(result.questions) &&
        result.questions.length > 0
      ) {
        setActiveSession(result);
        const durationSec = timeLimitMinutes > 0 ? timeLimitMinutes * 60 : null;
        setTimeRemainingSeconds(durationSec);
      } else if (
        result?.sessionId &&
        Array.isArray(result.questions) &&
        result.questions.length === 0
      ) {
        const msg = `You have completed all available questions for ${topic}. Try another topic or custom count.`;
        setPageError(msg);
        showToast({ message: msg, type: "info" });
      } else {
        throw new Error("Invalid session created from Practice Engine.");
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Failed to start practice session.";
      setPageError(msg);
      showToast({ message: msg, type: "error" });
    } finally {
      setIsSubmitting(false);
      setShowCustomBuilder(false);
    }
  };

  const handleQuickPreset = (preset) => {
    startSession({
      type: preset.type,
      topic: preset.topic,
      difficulty: "medium",
      count: 10,
      timeLimitMinutes: 10,
      title: `${preset.label} Quick Practice`,
    });
  };

  const handleCompanyMock = (template) => {
    startSession({
      type: template.primaryType,
      topic: template.primaryTopic,
      difficulty: template.difficulty,
      count: template.count,
      timeLimitMinutes: template.durationMinutes,
      title: template.companyName,
    });
  };

  const handleCustomBuilderSubmit = (e) => {
    e?.preventDefault();
    startSession({
      type: customType,
      topic: customTopic,
      difficulty: customDifficulty,
      count: customCount,
      timeLimitMinutes: customTimeLimitMinutes,
      title: `Custom ${customTopic} Test`,
    });
  };

  const currentQ = activeSession?.questions?.[currentQIndex];
  const currentQId = currentQ?.questionId || `q_${currentQIndex + 1}`;
  const currentSelectedOption = answersByQuestion[currentQId] || null;

  const handleSelectOption = (optionText) => {
    if (!currentQId || sessionResult || liveFeedbackByQuestion[currentQId]) return;
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentQId]: optionText,
    }));
  };

  const handleCheckCurrentAnswer = async () => {
    if (
      !activeSession?.sessionId ||
      !currentQId ||
      !currentSelectedOption ||
      checkingAnswer
    ) {
      return;
    }
    try {
      setCheckingAnswer(true);
      const startTime = questionStartTimesRef.current[currentQId] || Date.now();
      const timeTakenSeconds = Math.max(
        1,
        Math.round((Date.now() - startTime) / 1000)
      );
      const feedback = await practiceService.submitAnswer({
        sessionId: activeSession.sessionId,
        questionId: currentQId,
        selectedOption: currentSelectedOption,
        timeTakenSeconds,
      });
      if (feedback) {
        setLiveFeedbackByQuestion((prev) => ({
          ...prev,
          [currentQId]: feedback,
        }));
        if (
          feedback.adaptationUpdate?.nextQuestionReplaced &&
          feedback.adaptationUpdate?.nextQuestion &&
          typeof feedback.adaptationUpdate.nextQuestionIndex === "number"
        ) {
          const swapIdx = feedback.adaptationUpdate.nextQuestionIndex;
          const replacement = feedback.adaptationUpdate.nextQuestion;
          setActiveSession((prev) => {
            if (!prev?.questions) return prev;
            const updatedQuestions = [...prev.questions];
            updatedQuestions[swapIdx] = replacement;
            return {
              ...prev,
              difficulty: feedback.adaptationUpdate.toDifficulty || prev.difficulty,
              currentDifficulty:
                feedback.adaptationUpdate.toDifficulty || prev.currentDifficulty,
              questions: updatedQuestions,
            };
          });
        } else if (feedback.adaptationUpdate?.toDifficulty) {
          setActiveSession((prev) =>
            prev
              ? {
                  ...prev,
                  currentDifficulty: feedback.adaptationUpdate.toDifficulty,
                }
              : prev
          );
        }
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Could not evaluate answer.";
      setPageError(msg);
      showToast({ message: msg, type: "error" });
    } finally {
      setCheckingAnswer(false);
    }
  };

  const handleJumpToQuestion = (index) => {
    if (index >= 0 && index < (activeSession?.questions?.length || 0)) {
      setCurrentQIndex(index);
    }
  };

  const answeredCount = useMemo(() => {
    if (!activeSession?.questions) return 0;
    return activeSession.questions.filter((q) => {
      const qId = q.questionId || "";
      return Boolean(answersByQuestion[qId]);
    }).length;
  }, [activeSession, answersByQuestion]);

  const unansweredCount = useMemo(() => {
    if (!activeSession?.questions) return 0;
    return Math.max(0, activeSession.questions.length - answeredCount);
  }, [activeSession, answeredCount]);

  const handleNextQuestion = () => {
    if (activeSession && currentQIndex + 1 < activeSession.questions.length) {
      setCurrentQIndex((prev) => prev + 1);
    }
  };

  const handlePrevQuestion = () => {
    if (currentQIndex > 0) {
      setCurrentQIndex((prev) => prev - 1);
    }
  };

  const handlePromptSubmit = () => {
    if (unansweredCount > 0) {
      setSubmitConfirmOpen(true);
    } else {
      handleFinalSubmit();
    }
  };

  const handleFinalSubmit = async () => {
    if (!activeSession?.sessionId || isSubmitting) return;

    setSubmitConfirmOpen(false);
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

    try {
      setIsSubmitting(true);
      const finalAnswers = (activeSession.questions || []).map((q, idx) => {
        const qId = q.questionId || `q_${idx + 1}`;
        const chosen = answersByQuestion[qId] || "";
        const startTime = questionStartTimesRef.current[qId] || Date.now();
        const timeTakenSeconds = Math.max(
          1,
          Math.round((Date.now() - startTime) / 1000)
        );

        return {
          questionId: qId,
          selectedOption: chosen,
          answer: chosen,
          timeTakenSeconds,
        };
      });

      const evalResult = await practiceService.submitSession({
        sessionId: activeSession.sessionId,
        answers: finalAnswers,
      });

      setSessionResult(evalResult);
      showToast({ message: "Practice assessment submitted!", type: "success" });
      refreshDashboardData();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Failed to evaluate test submission.";
      setPageError(msg);
      showToast({ message: msg, type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    handleFinalSubmitRef.current = handleFinalSubmit;
  });

  const handleCloseActiveTest = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    setActiveSession(null);
    setSessionResult(null);
    setAnswersByQuestion({});
    setLiveFeedbackByQuestion({});
    setCurrentQIndex(0);
    setTimeRemainingSeconds(null);
    setSubmitConfirmOpen(false);
    refreshDashboardData();
  };

  const weakTopics = useMemo(() => {
    if (!sessionResult?.results) return [];
    return identifyWeakTopics(sessionResult.results);
  }, [sessionResult]);

  const handleReviewPastSession = async (sessionId) => {
    try {
      setLoadingHistoricalReview(true);
      const detail = await practiceService.getSession(sessionId);
      if (detail) {
        setHistoricalReviewSession(detail);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Could not load session review.";
      setPageError(msg);
      showToast({ message: msg, type: "error" });
    } finally {
      setLoadingHistoricalReview(false);
    }
  };

  const fallbackAdaptive = useMemo(
    () =>
      buildClientAdaptiveFallback({
        historyList,
        performanceData,
        profile,
        focusTopic: adaptiveTopic || topGapSkill,
        focusType: adaptiveType,
      }),
    [historyList, performanceData, profile, adaptiveTopic, adaptiveType, topGapSkill]
  );

  const effectiveAdaptive = adaptiveData || fallbackAdaptive;
  const completedSessionsCount =
    effectiveAdaptive?.overview?.sessions ??
    performanceData?.sessions ??
    historyList.length ??
    0;
  const attemptedQuestionsCount =
    effectiveAdaptive?.overview?.attemptedQuestions ??
    performanceData?.overall?.attemptedQuestions ??
    performanceData?.attemptedQuestions ??
    0;
  const averageScoreValue =
    effectiveAdaptive?.overview?.overallScore ??
    performanceData?.overall?.score ??
    performanceData?.score ??
    null;
  const overallAccuracyValue =
    effectiveAdaptive?.overview?.overallAccuracy ??
    performanceData?.overall?.accuracy ??
    performanceData?.accuracy ??
    null;

  const availableAdaptiveTopics = useMemo(() => {
    const domain = PRACTICE_DOMAINS.find((d) => d.type === adaptiveType);
    const base = domain?.supportedTopics || [
      "JavaScript",
      "React",
      "Python",
      "SQL",
    ];
    const extras = [
      adaptiveTopic,
      topGapSkill,
      ...(effectiveAdaptive?.skillIntelligence?.improvingSkills || []).map(
        (s) => s.skill
      ),
      ...(effectiveAdaptive?.skillIntelligence?.strongSkills || []).map(
        (s) => s.skill
      ),
    ].filter(Boolean);
    return Array.from(new Set([...base, ...extras]));
  }, [adaptiveType, adaptiveTopic, topGapSkill, effectiveAdaptive]);

  const activeRecommendation = useMemo(() => {
    const fallbackRec = fallbackAdaptive.nextRecommendation;
    const serverRec = adaptiveData?.nextRecommendation;
    if (
      serverRec &&
      String(serverRec.topic || "").toLowerCase() ===
        String(adaptiveTopic || "").toLowerCase()
    ) {
      return serverRec;
    }
    return (
      fallbackRec || {
        topic: adaptiveTopic,
        type: adaptiveType,
        recommendedDifficulty: "medium",
        decision: "insufficient_evidence",
        evidenceSufficient: false,
        insufficientHistory: true,
        evidenceProgress: {
          answered: 0,
          requiredAnswers: 5,
          sessions: 0,
          requiredSessions: 2,
        },
        reason: `No completed practice history exists for ${adaptiveTopic} yet. Complete at least 5 answered questions across 2 sessions before difficulty adapts.`,
        whyThisPractice: {
          topicReason: `No completed attempts in ${adaptiveTopic} yet — establishing a clean baseline for ${targetRole}.`,
          difficultyReason:
            "Holding medium baseline until at least 5 answered questions across 2 sessions are completed.",
          weakConcepts: [],
        },
        previousPerformance: {
          available: false,
          score: null,
          accuracy: null,
          questions: 0,
          answered: 0,
          sessions: 0,
        },
        learningObjective: `Establish a verified ${adaptiveTopic} baseline across ${targetRole} concepts.`,
      }
    );
  }, [adaptiveData, fallbackAdaptive, adaptiveTopic, adaptiveType, targetRole]);

  const handleSelectAdaptiveType = (nextType) => {
    setAdaptiveType(nextType);
    const domain = PRACTICE_DOMAINS.find((d) => d.type === nextType);
    if (domain?.defaultTopic) {
      hasUserPickedTopicRef.current = true;
      setAdaptiveTopic(domain.defaultTopic);
    }
  };

  const handleSelectAdaptiveSkill = (skillName, skillType) => {
    if (!skillName) return;
    hasUserPickedTopicRef.current = true;
    setAdaptiveTopic(skillName);
    if (skillType) setAdaptiveType(skillType);
  };

  const handleStartAdaptiveSession = () => {
    startSession({
      type: adaptiveType,
      topic: adaptiveTopic,
      difficulty: adaptiveDifficulty,
      count: adaptiveCount,
      timeLimitMinutes: adaptiveTimeLimit,
      adaptiveMode: true,
      title: `Adaptive ${adaptiveTopic} Practice`,
    });
  };

  if (activeSession) {
    return (
      <ActiveAssessmentWorkspace
        activeSession={activeSession}
        sessionTitle={sessionTitle}
        sessionResult={sessionResult}
        currentQIndex={currentQIndex}
        answersByQuestion={answersByQuestion}
        liveFeedbackByQuestion={liveFeedbackByQuestion}
        checkingAnswer={checkingAnswer}
        isSubmitting={isSubmitting}
        timeRemainingSeconds={timeRemainingSeconds}
        submitConfirmOpen={submitConfirmOpen}
        setSubmitConfirmOpen={setSubmitConfirmOpen}
        answeredCount={answeredCount}
        unansweredCount={unansweredCount}
        weakTopics={weakTopics}
        buildStructuredExplanation={buildStructuredExplanation}
        onSelectOption={handleSelectOption}
        onCheckAnswer={handleCheckCurrentAnswer}
        onJumpToQuestion={handleJumpToQuestion}
        onPrevQuestion={handlePrevQuestion}
        onNextQuestion={handleNextQuestion}
        onPromptSubmit={handlePromptSubmit}
        onFinalSubmit={handleFinalSubmit}
        onCloseTest={handleCloseActiveTest}
        onRetakeSession={() => {
          const sessionTopic = activeSession.topic;
          const sessionType = activeSession.type;
          const sessionDiff = activeSession.difficulty;
          const sessionCount = activeSession.questions?.length || 10;
          handleCloseActiveTest();
          startSession({
            type: sessionType,
            topic: sessionTopic,
            difficulty: sessionDiff,
            count: sessionCount,
            title: `${sessionTopic} Retry`,
          });
        }}
        onStartRecommendedNext={() => {
          const nextTopic = weakTopics[0]?.topic || activeSession.topic;
          const nextType = activeSession.type;
          const nextDiff =
            sessionResult?.recommendedDifficulty ||
            activeSession.difficulty ||
            "adaptive";
          handleCloseActiveTest();
          startSession({
            type: nextType,
            topic: nextTopic,
            difficulty: nextDiff,
            count: activeSession.questions?.length || 10,
            adaptiveMode: true,
            title: `Recommended Next: ${nextTopic}`,
          });
        }}
      />
    );
  }

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      <PageHeader
        eyebrow="CAREERFORGE ASSESSMENT & TEST PREPARATION"
        title="Practice Centre"
        description="Build your skills through targeted practice, adaptive skill intelligence, timed mock tests, and concept-level feedback."
        actions={
          <button
            type="button"
            onClick={() => setShowCustomBuilder(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 transition cursor-pointer"
          >
            <FiSliders />
            <span>Create Custom Test</span>
          </button>
        }
      />

      {pageError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="shrink-0 text-rose-600" />
            <span>{pageError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Adaptive Overview & Progress */}
      <AdaptiveOverviewHero
        loading={dashboardLoading}
        coachSummary={effectiveAdaptive?.coachSummary}
        learningProgress={effectiveAdaptive?.learningProgress}
        overview={effectiveAdaptive?.overview}
        nextRecommendation={activeRecommendation}
        targetRole={targetRole}
        topGapSkill={topGapSkill}
        completedCount={completedSessionsCount}
        attemptedCount={attemptedQuestionsCount}
        avgScore={averageScoreValue}
        avgAccuracy={overallAccuracyValue}
        isSubmitting={isSubmitting}
        onStartAdaptiveSession={handleStartAdaptiveSession}
      />

      {/* Personalized Controls + Skill Intelligence */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <AdaptiveRecommendationPanel
            recommendation={activeRecommendation}
            selectedTopic={adaptiveTopic}
            selectedType={adaptiveType}
            selectedDifficulty={adaptiveDifficulty}
            selectedCount={adaptiveCount}
            selectedTimeLimit={adaptiveTimeLimit}
            isSubmitting={isSubmitting}
            availableTopics={availableAdaptiveTopics}
            onSelectTopic={(nextTopic) => {
              hasUserPickedTopicRef.current = true;
              setAdaptiveTopic(nextTopic);
            }}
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
            onPracticeSkill={(skillName, skillType, diff = "adaptive") => {
              handleSelectAdaptiveSkill(skillName, skillType);
              startSession({
                type: skillType || "technical",
                topic: skillName,
                difficulty: diff,
                count: adaptiveCount,
                timeLimitMinutes: adaptiveTimeLimit,
                adaptiveMode: true,
                title: `Adaptive ${skillName} Practice`,
              });
            }}
          />
        </div>
      </div>

      {/* Quick Practice Presets */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 text-sm">
              <FiZap />
            </span>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Quick Practice Topics
              </h2>
              <p className="text-xs text-slate-500">
                Jump straight into a 10-question assessment in one click
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 bg-sky-50 border border-sky-200 rounded-full px-2.5 py-0.5">
            10 Questions · Timed
          </span>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {querySkill && (
            <button
              type="button"
              onClick={() =>
                startSession({
                  type: "technical",
                  topic: querySkill,
                  difficulty: "medium",
                  count: 10,
                  timeLimitMinutes: 10,
                  title: `${querySkill} Skill Drill`,
                })
              }
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              <FiZap className="text-amber-300" />
              <span>Targeted Drill: {querySkill}</span>
            </button>
          )}
          {QUICK_PRACTICE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleQuickPreset(preset)}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs font-semibold text-slate-700 hover:text-sky-800 transition cursor-pointer disabled:opacity-50"
            >
              <span className="text-[10px] uppercase font-bold text-slate-400">
                {preset.category}
              </span>
              <span>•</span>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Practice Categories */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Practice Categories
          </h2>
          <p className="text-xs text-slate-500">
            Explore domain-specific question pools with configurable difficulty
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRACTICE_DOMAINS.map((domain) => {
            const Icon = domain.icon;
            return (
              <div
                key={domain.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-slate-300 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                      {domain.badge}
                    </span>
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

                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Popular Topics:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {domain.supportedTopics.slice(0, 6).map((topic) => (
                        <button
                          key={topic}
                          type="button"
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
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-200 text-[11px] font-semibold text-slate-700 hover:text-sky-800 transition cursor-pointer"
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

                  <button
                    type="button"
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
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-400 hover:text-sky-700 disabled:opacity-60 transition cursor-pointer"
                  >
                    <span>Start Domain Test</span>
                    <FiArrowRight />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Company-Style Mock Tests */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Company-Style Preparation Tests
            </h2>
            <p className="text-xs text-slate-500">
              Curated mock assessments structured around standard hiring exam formats and sectional time distributions
            </p>
          </div>
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 self-start sm:self-center">
            Simulated Exam Patterns
          </span>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
          <FiAlertCircle className="text-sky-600 shrink-0 text-sm mt-0.5" />
          <p className="leading-relaxed">
            <strong>Preparation Notice:</strong> These tests are simulation mock assessments designed to help candidates practice standard question structures (Aptitude, Logical, Verbal, and Technical). CareerForge is not affiliated with or endorsed by these companies.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {COMPANY_MOCK_TEST_TEMPLATES.map((template) => (
            <div
              key={template.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between space-y-3 hover:border-sky-200 transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    {template.badge}
                  </span>
                  <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                    <FiClock className="text-xs" /> {template.durationMinutes} mins
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {template.companyName}
                  </h3>
                  <p className="text-[11px] text-sky-700 font-semibold mt-0.5">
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
                      <span
                        key={idx}
                        className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-medium"
                      >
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
                <button
                  type="button"
                  onClick={() => handleCompanyMock(template)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 transition cursor-pointer"
                >
                  <span>Start Test</span>
                  <FiArrowRight />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Performance Breakdown by Category */}
      {performanceData?.byType &&
        Object.keys(performanceData.byType).length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Performance by Category
                </h2>
                <p className="text-xs text-slate-500">
                  Aggregated accuracy and completed questions across tested domains
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                Live Analytics
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
              {Object.entries(performanceData.byType).map(
                ([typeKey, stats]) => {
                  const pct = stats.accuracy || 0;
                  const barCls =
                    pct >= 75
                      ? "bg-emerald-500"
                      : pct >= 50
                      ? "bg-sky-500"
                      : "bg-amber-500";
                  return (
                    <div
                      key={typeKey}
                      className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/50"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 capitalize">
                          {typeKey.replace("_", " ")}
                        </span>
                        <span className="text-xs font-bold text-sky-700">
                          {stats.accuracy != null ? `${stats.accuracy}%` : "—"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barCls}`}
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span>{stats.sessions} tests</span>
                        <span>
                          {stats.correctAnswers}/{stats.totalQuestions} correct
                        </span>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        )}

      {/* Recent Practice History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Practice History
            </h2>
            <p className="text-xs text-slate-500">
              Review your past test attempts, evaluate explanations, and identify patterns
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {historyList.length} records
          </span>
        </div>

        {dashboardLoading ? (
          <TableSkeleton rows={3} />
        ) : historyList.length === 0 ? (
          <EmptyState
            icon={FiCompass}
            title="No practice tests completed yet"
            description="Start a quick practice session or company mock test above to begin building your verified assessment profile."
          />
        ) : (
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
            {historyList.map((item) => (
              <div
                key={item.sessionId}
                className="py-3 flex items-center justify-between text-xs gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 capitalize">
                      {item.topic || "Practice Assessment"}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-sky-700">
                      {item.type?.replace("_", " ")}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                        item.difficulty === "hard"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : item.difficulty === "medium"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {item.difficulty}
                    </span>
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
                    <span className="font-bold text-slate-900 block">
                      {item.score != null ? `${item.score}%` : "—"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {item.correctAnswers || 0}/{item.totalQuestions || 10} correct
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={loadingHistoricalReview}
                    onClick={() => handleReviewPastSession(item.sessionId)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:text-sky-700 disabled:opacity-60 transition cursor-pointer"
                  >
                    {loadingHistoricalReview ? "Loading..." : "Review Test"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Test Builder Modal */}
      {showCustomBuilder &&
        renderModalPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                    <FiSliders />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Create Custom Test
                    </h3>
                    <p className="text-xs text-slate-500">
                      Configure your personalized assessment parameters
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCustomBuilder(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <FiX className="text-base" />
                </button>
              </div>

              <form onSubmit={handleCustomBuilderSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                    Test Category
                  </label>
                  <select
                    value={customType}
                    onChange={(e) => {
                      const newType = e.target.value;
                      setCustomType(newType);
                      const found = PRACTICE_DOMAINS.find(
                        (d) => d.type === newType
                      );
                      if (found?.supportedTopics?.[0]) {
                        setCustomTopic(found.supportedTopics[0]);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-sky-500"
                  >
                    <option value="technical">Technical Concepts</option>
                    <option value="aptitude">Quantitative Aptitude</option>
                    <option value="logical_reasoning">Logical Reasoning</option>
                    <option value="verbal">English / Verbal Ability</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                    Topic / Skill Focus
                  </label>
                  <select
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-sky-500"
                  >
                    {(
                      PRACTICE_DOMAINS.find((d) => d.type === customType)
                        ?.supportedTopics || ["JavaScript", "Python", "SQL"]
                    ).map((top) => (
                      <option key={top} value={top}>
                        {top}
                      </option>
                    ))}
                  </select>
                </div>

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
                            ? "bg-sky-50 border-sky-500 text-sky-800 ring-1 ring-sky-400"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>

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
                            ? "bg-sky-600 text-white border-sky-600"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {num}Q
                      </button>
                    ))}
                  </div>
                </div>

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
                            ? "bg-sky-50 border-sky-500 text-sky-800 ring-1 ring-sky-400"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomBuilder(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? "Generating Test..." : "Generate Test →"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* Historical Test Review Modal */}
      {historicalReviewSession &&
        renderModalPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-sky-700">
                      {historicalReviewSession.type?.replace("_", " ")}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-emerald-700">
                      {historicalReviewSession.difficulty}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 capitalize">
                    {historicalReviewSession.topic || "Practice Assessment"} Review
                  </h3>
                  <p className="text-xs text-slate-500">
                    Score:{" "}
                    <strong className="text-sky-700 font-bold">
                      {historicalReviewSession.score}%
                    </strong>{" "}
                    • Accuracy:{" "}
                    <strong className="text-emerald-700 font-bold">
                      {historicalReviewSession.accuracy}%
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoricalReviewSession(null)}
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <FiX className="text-lg" />
                </button>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Question-by-Question Evaluation
                </h4>
                <div className="space-y-3">
                  {(
                    historicalReviewSession.results ||
                    historicalReviewSession.questions ||
                    []
                  ).map((res, idx) => {
                    const struct = buildStructuredExplanation(res, res);
                    const isCorrect = Boolean(res.correct || res.isCorrect);

                    return (
                      <div
                        key={idx}
                        className={`rounded-xl p-4 border text-xs space-y-3 ${
                          isCorrect
                            ? "bg-emerald-50/40 border-emerald-200"
                            : "bg-rose-50/40 border-rose-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-900 leading-snug">
                            Q{idx + 1}: {res.question}
                          </span>
                          <span
                            className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              isCorrect
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {isCorrect ? "Correct ✓" : "Incorrect ✗"}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <span className="font-bold text-slate-500 block text-[10px] uppercase">
                              Your Answer:
                            </span>
                            <span
                              className={`font-semibold ${
                                isCorrect ? "text-emerald-700" : "text-rose-700"
                              }`}
                            >
                              {res.selectedOption ||
                                res.answer ||
                                "Skipped / Unanswered"}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <span className="font-bold text-slate-500 block text-[10px] uppercase">
                              Correct Answer:
                            </span>
                            <span className="font-semibold text-emerald-700">
                              {res.correctAnswer}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-white p-3 border border-slate-200 space-y-2 text-slate-700">
                          {!isCorrect && res.whyIncorrect && (
                            <div className="rounded-lg bg-rose-50 p-2.5 border border-rose-200">
                              <strong className="text-rose-800 block text-[10px] uppercase tracking-wider mb-0.5">
                                Why this answer missed
                              </strong>
                              <p className="leading-relaxed text-rose-800">
                                {res.whyIncorrect}
                              </p>
                            </div>
                          )}
                          <div>
                            <strong className="text-slate-900 block text-[10px] uppercase tracking-wider mb-0.5">
                              Simple Explanation:
                            </strong>
                            <p className="leading-relaxed">
                              {struct.simpleExplanation}
                            </p>
                          </div>
                          {struct.example && (
                            <div className="bg-slate-50 p-2 rounded-md font-mono text-[11px] text-slate-800 border border-slate-200">
                              <span className="text-[10px] font-sans font-bold text-slate-500 block mb-0.5">
                                Example:
                              </span>
                              {struct.example}
                            </div>
                          )}
                          <div className="text-sky-900 bg-sky-50 p-2 rounded-md border border-sky-200">
                            <strong className="block text-[10px] uppercase tracking-wider text-sky-700 mb-0.5">
                              Key Point:
                            </strong>
                            <span>{struct.keyPoint}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setHistoricalReviewSession(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Close Review
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}

export default PracticeCenterPage;
