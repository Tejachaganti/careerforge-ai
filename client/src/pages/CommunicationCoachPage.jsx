import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  FiActivity,
  FiAlertCircle,
  FiCheck,
  FiClock,
  FiGlobe,
  FiHelpCircle,
  FiMic,
  FiMicOff,
  FiRefreshCw,
  FiSend,
  FiTrendingUp,
  FiVolume2,
  FiX,
} from "react-icons/fi"

import TutorFeedbackCard from "../components/communication/TutorFeedbackCard"
import EmptyState from "../components/ui/EmptyState"
import PageHeader from "../components/ui/PageHeader"
import { useToast } from "../context/ToastContext"
import api, { getApiError } from "../services/api"
import communicationService, {
  CONVERSATION_SCENARIOS,
  SUPPORTED_LANGUAGES,
} from "../services/communication.service"

const INTERNAL_LEAK_RE =
  /General Career Assistant|No domain-specific trigger matched|routing safely to general career assistant|Target Role:\s*Not specified|Verified Skills:\s*None recorded/i

function cleanLeakText(value, fallback = "") {
  const txt = typeof value === "string" ? value.trim() : ""
  if (!txt || INTERNAL_LEAK_RE.test(txt)) return fallback
  return txt
}

export default function CommunicationCoachPage() {
  const { showToast } = useToast()

  const [practiceLang, setPracticeLang] = useState(SUPPORTED_LANGUAGES[0])
  const [supportLang, setSupportLang] = useState(SUPPORTED_LANGUAGES[1])
  const [showTranslations, setShowTranslations] = useState(true)
  const [selectedScenario, setSelectedScenario] = useState(CONVERSATION_SCENARIOS[0])
  const [difficultyLevel, setDifficultyLevel] = useState("beginner")

  const [activeSession, setActiveSession] = useState(null)
  const [conversation, setConversation] = useState(() => [
    {
      id: "turn-0",
      role: "assistant",
      content: CONVERSATION_SCENARIOS[0].defaultPrompt,
      translation: CONVERSATION_SCENARIOS[0].defaultPromptTe || "",
      timestamp: new Date().toISOString(),
    },
  ])
  const [inputText, setInputText] = useState("")
  const [isProcessing, setIsProcessing] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)
  const [hasUsedVoice, setHasUsedVoice] = useState(false)
  const [performanceData, setPerformanceData] = useState(null)
  const [sessionHistory, setSessionHistory] = useState([])
  const [showHistoryModal, setShowHistoryModal] = useState(false)

  const [voiceResponseEnabled, setVoiceResponseEnabled] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState("")

  const recognitionRef = useRef(null)
  const sendMessageRef = useRef(null)
  const speakTextRef = useRef(null)
  const voiceResponseEnabledRef = useRef(voiceResponseEnabled)
  const chatBottomRef = useRef(null)

  const isSpeechSupported = useMemo(() => {
    return (
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    )
  }, [])

  const [translations, setTranslations] = useState({})
  const [isTranslatingId, setIsTranslatingId] = useState(null)

  // Pronunciation practice modal state
  const [practiceTarget, setPracticeTarget] = useState(null)
  const [pronunciationTranscriptInput, setPronunciationTranscriptInput] = useState("")
  const [pronunciationResult, setPronunciationResult] = useState(null)
  const [isPronunciationListening, setIsPronunciationListening] = useState(false)
  const [isAnalyzingPronunciation, setIsAnalyzingPronunciation] = useState(false)

  // Session summary modal state
  const [showSummaryModal, setShowSummaryModal] = useState(false)
  const [sessionSummaryData, setSessionSummaryData] = useState(null)

  const speakText = useCallback((text, langCode = "en-US") => {
    if (typeof window === "undefined" || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = langCode
    utterance.rate = 0.95
    window.speechSynthesis.speak(utterance)
  }, [])

  useEffect(() => {
    if (typeof chatBottomRef.current?.scrollIntoView === "function") {
      chatBottomRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [conversation, interimTranscript, isProcessing])

  useEffect(() => {
    voiceResponseEnabledRef.current = voiceResponseEnabled
  }, [voiceResponseEnabled])

  useEffect(() => {
    if (!isSpeechSupported) return undefined

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = practiceLang.speechCode || "en-US"

    recognition.onresult = (event) => {
      let currentInterim = ""
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) {
          const finalTranscript = event.results[i][0].transcript.trim()
          setInterimTranscript("")
          setIsListening(false)
          if (finalTranscript) {
            setHasUsedVoice(true)
            sendMessageRef.current?.(finalTranscript, { fromVoice: true })
          }
        } else {
          currentInterim += event.results[i][0].transcript
          setInterimTranscript(currentInterim)
        }
      }
    }

    recognition.onerror = (event) => {
      setIsListening(false)
      setInterimTranscript("")
      if (event.error === "not-allowed") {
        setErrorMsg("Microphone permission was denied. You can continue by typing.")
      }
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognitionRef.current = recognition

    return () => {
      try {
        recognition.abort()
      } catch {
        // safe cleanup
      }
    }
  }, [isSpeechSupported, practiceLang])

  const loadPerformanceAndHistory = useCallback(async () => {
    try {
      const [perf, hist] = await Promise.all([
        communicationService.getPerformance().catch(() => null),
        communicationService.getHistory({ limit: 15 }).catch(() => []),
      ])
      if (perf && typeof perf === "object") setPerformanceData(perf)
      if (Array.isArray(hist)) setSessionHistory(hist)
    } catch {
      // optional offline telemetry
    }
  }, [])

  const startNewSession = useCallback(
    async (scenario = selectedScenario) => {
      try {
        let targetRole = ""
        try {
          const { data: prof } = await api.get("/profile")
          if (prof?.careerGoal) targetRole = prof.careerGoal
        } catch {
          // profile optional
        }

        const session = await communicationService.createSession({
          mode: scenario.mode,
          scenarioId: scenario.id,
          supportLanguage: supportLang.code,
          difficultyLevel,
          targetRole,
        })

        setActiveSession(session)
        if (session?.difficultyLevel) {
          setDifficultyLevel(session.difficultyLevel)
        }

        const openingText = cleanLeakText(session?.openingMessage, scenario.defaultPrompt)
        const openingTranslation =
          supportLang.code !== "en"
            ? cleanLeakText(session?.openingMessageTranslation, scenario.defaultPromptTe || "")
            : ""

        setConversation([
          {
            id: "turn-0",
            role: "assistant",
            content: openingText,
            translation: openingTranslation,
            timestamp: new Date().toISOString(),
          },
        ])

        if (voiceResponseEnabledRef.current) {
          speakTextRef.current?.(openingText)
        }
      } catch {
        setErrorMsg("Could not initialize remote session. Practicing in local fallback mode.")
        setConversation([
          {
            id: "turn-0",
            role: "assistant",
            content: scenario.defaultPrompt,
            translation: supportLang.code === "te" ? scenario.defaultPromptTe || "" : "",
            timestamp: new Date().toISOString(),
          },
        ])
      } finally {
        setIsProcessing(false)
      }
    },
    [selectedScenario, supportLang.code, difficultyLevel],
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPerformanceAndHistory()
      void startNewSession(selectedScenario)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [selectedScenario, startNewSession, loadPerformanceAndHistory])

  const handleSendMessage = useCallback(
    async (textToSend, { fromVoice = false } = {}) => {
      const rawText = (textToSend || inputText).trim()
      if (!rawText || isProcessing) return

      if (fromVoice) setHasUsedVoice(true)
      setInputText("")
      setErrorMsg(null)

      const detectedLangCode = communicationService.detectLanguage(rawText)
      const isNativeInput = detectedLangCode !== "en" && practiceLang.code === "en"
      const detectedLangObj =
        SUPPORTED_LANGUAGES.find((l) => l.code === detectedLangCode) || supportLang

      const userTurnId = `user-${Date.now()}`
      let nativeTranslation = null

      if (isNativeInput) {
        try {
          nativeTranslation = cleanLeakText(
            await communicationService.translateText({
              text: rawText,
              toLanguage: "en",
              fromLanguage: detectedLangCode,
            }),
            rawText,
          )
        } catch {
          nativeTranslation = rawText
        }
      }

      const newUserTurn = {
        id: userTurnId,
        role: "user",
        content: rawText,
        inputMode: fromVoice ? "voice" : "text",
        timestamp: new Date().toISOString(),
        detectedLanguage: isNativeInput ? detectedLangObj.name : null,
        nativeTranslation,
      }

      setConversation((prev) => [...prev, newUserTurn])
      setIsProcessing(true)

      try {
        const messageToCoach = isNativeInput && nativeTranslation ? nativeTranslation : rawText

        const response = await communicationService.sendTurn(
          activeSession?.sessionId || "local-session",
          {
            message: messageToCoach,
            mode: selectedScenario.mode,
            scenarioId: selectedScenario.id,
            supportLanguage: supportLang.code,
            inputMode: fromVoice ? "voice" : "text",
            difficultyLevel,
            conversation: conversation.map((t) => ({ role: t.role, content: t.content })),
          },
        )

        if (response?.difficultyLevel) setDifficultyLevel(response.difficultyLevel)

        const correctedSentence = cleanLeakText(response.correctedSentence)
        const why = Array.isArray(response.grammarFeedback)
          ? cleanLeakText(response.grammarFeedback[0])
          : typeof response.grammarFeedback === "string"
            ? cleanLeakText(response.grammarFeedback)
            : ""
        const naturalSentence = cleanLeakText(response.improvedAnswer)
        const structuredCorrections = Array.isArray(response.corrections)
          ? response.corrections
          : []

        const cleanOriginal = rawText.toLowerCase().replace(/[.!?]$/, "").trim()
        const cleanCorrected = correctedSentence.toLowerCase().replace(/[.!?]$/, "").trim()

        const hasMeaningfulMistake =
          !isNativeInput &&
          Boolean(
            (correctedSentence && cleanCorrected !== cleanOriginal) ||
              structuredCorrections.length > 0,
          )

        let correctionData = null
        if (hasMeaningfulMistake) {
          correctionData = {
            originalSentence: rawText,
            correctedSentence: correctedSentence || rawText,
            correctedTranslation: cleanLeakText(response.correctedSentenceTranslation),
            why:
              why ||
              structuredCorrections[0]?.whyIncorrect ||
              "Ensure correct verb tense and agreement for natural delivery.",
            naturalSentence: naturalSentence || correctedSentence || rawText,
            naturalTranslation: cleanLeakText(response.improvedAnswerTranslation),
            corrections: structuredCorrections,
            learningTip: cleanLeakText(response.learningTip),
            learningTipTranslation: cleanLeakText(response.learningTipTranslation),
          }
        }

        setConversation((prev) =>
          prev.map((turn) =>
            turn.id === userTurnId
              ? {
                  ...turn,
                  grammarScore: response.grammarScore,
                  sentenceConstructionScore: response.sentenceConstructionScore,
                  ...(correctionData ? { correction: correctionData } : {}),
                }
              : turn,
          ),
        )

        const aiReply =
          cleanLeakText(response.reply) ||
          (isNativeInput
            ? `That means "${nativeTranslation}". Try saying: "${nativeTranslation}".`
            : "That sounds great! Tell me more about that.")

        const aiTranslation =
          supportLang.code !== "en"
            ? cleanLeakText(response.replyTranslation || response.nextQuestionTranslation)
            : ""

        setConversation((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: "assistant",
            content: aiReply,
            translation: aiTranslation,
            nextQuestion: cleanLeakText(response.nextQuestion),
            nextQuestionTranslation: cleanLeakText(response.nextQuestionTranslation),
            timestamp: new Date().toISOString(),
            vocabularyFeedback: response.vocabularyFeedback || [],
          },
        ])

        if (voiceResponseEnabled) {
          speakText(aiReply, practiceLang.speechCode || "en-US")
        }
      } catch (err) {
        showToast({
          message: getApiError(err, "Using local conversation fallback."),
          type: "info",
        })
        const fallbackReply = isNativeInput
          ? `In English you can say: "${nativeTranslation || "I am looking for an opportunity."}". How would you like to continue?`
          : "I understand! Could you share a bit more detail about that?"

        setConversation((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: "assistant",
            content: fallbackReply,
            translation: "",
            timestamp: new Date().toISOString(),
          },
        ])
      } finally {
        setIsProcessing(false)
      }
    },
    [
      inputText,
      isProcessing,
      practiceLang,
      supportLang,
      activeSession,
      selectedScenario,
      difficultyLevel,
      conversation,
      voiceResponseEnabled,
      speakText,
      showToast,
    ],
  )

  useEffect(() => {
    sendMessageRef.current = handleSendMessage
    speakTextRef.current = speakText
  }, [handleSendMessage, speakText])

  const toggleListening = () => {
    if (!isSpeechSupported || !recognitionRef.current) {
      setErrorMsg("Voice input is not supported in this browser. Type your response below.")
      return
    }

    if (isListening) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore stop error
      }
      setIsListening(false)
      setInterimTranscript("")
    } else {
      setErrorMsg(null)
      try {
        recognitionRef.current.lang = practiceLang.speechCode || "en-US"
        recognitionRef.current.start()
        setIsListening(true)
      } catch {
        setIsListening(false)
        setErrorMsg("Could not start microphone input. Please type your response.")
      }
    }
  }

  const handleRestartSession = () => {
    setIsProcessing(true)
    setErrorMsg(null)
    setTranslations({})
    void startNewSession()
  }

  const handleTranslateMessage = async (messageId, text, isAi = false) => {
    if (translations[messageId]) {
      setTranslations((prev) => {
        const next = { ...prev }
        delete next[messageId]
        return next
      })
      return
    }

    setIsTranslatingId(messageId)
    try {
      const targetLang = isAi || practiceLang.code === "en" ? supportLang.code : "en"
      const translated = await communicationService.translateText({
        text,
        toLanguage: targetLang,
      })
      setTranslations((prev) => ({ ...prev, [messageId]: translated }))
    } finally {
      setIsTranslatingId(null)
    }
  }

  const openPronunciationPractice = (text) => {
    setPracticeTarget(text)
    setPronunciationTranscriptInput("")
    setPronunciationResult(null)
    setIsPronunciationListening(false)
  }

  const closePronunciationPractice = () => {
    setPracticeTarget(null)
    setPronunciationTranscriptInput("")
    setPronunciationResult(null)
    setIsPronunciationListening(false)
  }

  const analyzeSpokenTextWithBackend = async (spokenText) => {
    setIsAnalyzingPronunciation(true)
    try {
      const analysis = await communicationService.analyzePronunciation({
        transcript: spokenText,
        referenceText: practiceTarget || "",
        mode: selectedScenario.mode,
      })

      const accuracy = analysis?.readingAccuracy?.accuracyRate
      setPronunciationResult({
        spoken: analysis?.transcript || spokenText,
        matches: accuracy != null ? accuracy >= 80 : true,
        accuracyRate: accuracy ?? null,
        paceScore: analysis?.paceScore ?? null,
        wpm: analysis?.audioMetrics?.wordsPerMinute ?? null,
        feedback:
          Array.isArray(analysis?.pronunciationFeedback) && analysis.pronunciationFeedback.length
            ? analysis.pronunciationFeedback.join(" ")
            : "Delivery evaluated.",
      })
    } catch {
      const targetClean = (practiceTarget || "").toLowerCase().replace(/[^a-z0-9\s]/g, "")
      const spokenClean = spokenText.toLowerCase().replace(/[^a-z0-9\s]/g, "")
      const matches = spokenClean === targetClean || targetClean.includes(spokenClean)
      setPronunciationResult({
        spoken: spokenText,
        matches,
        feedback: matches
          ? "Great delivery! Your response matched the target phrase."
          : `Recorded: "${spokenText}". Focus on pacing and clear word boundaries.`,
      })
    } finally {
      setIsAnalyzingPronunciation(false)
    }
  }

  const handlePronunciationSpeak = () => {
    if (!isSpeechSupported) {
      showToast({
        message: "Microphone speech recognition is unavailable. Use text evaluation below.",
        type: "info",
      })
      return
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.lang = practiceLang.speechCode || "en-US"

    setIsPronunciationListening(true)
    setPronunciationResult(null)

    recognition.onresult = (e) => {
      const spoken = e.results[0][0].transcript.trim()
      setIsPronunciationListening(false)
      setHasUsedVoice(true)
      setPronunciationTranscriptInput(spoken)
      void analyzeSpokenTextWithBackend(spoken)
    }

    recognition.onerror = () => {
      setIsPronunciationListening(false)
      setPronunciationResult({
        spoken: "",
        matches: false,
        feedback: "Could not detect clear speech. Try again or enter text below.",
      })
    }

    recognition.start()
  }

  const handleOpenSummary = async () => {
    const userTurns = conversation.filter((t) => t.role === "user")
    let completedSummary = null
    if (activeSession?.sessionId && userTurns.length > 0) {
      try {
        completedSummary = await communicationService.completeSession(activeSession.sessionId)
        await loadPerformanceAndHistory()
      } catch {
        // still render summary from current turns
      }
    }

    const correctionsList = userTurns.filter((t) => t.correction).map((t) => t.correction)
    const vocabList = []
    conversation.forEach((t) => {
      if (Array.isArray(t.vocabularyFeedback)) {
        t.vocabularyFeedback.forEach((v) => {
          if (!vocabList.includes(v)) vocabList.push(v)
        })
      }
    })

    const scoredGrammarTurns = userTurns.filter((t) => typeof t.grammarScore === "number")
    const sessionGrammarPct = scoredGrammarTurns.length
      ? Math.round(
          scoredGrammarTurns.reduce((s, t) => s + t.grammarScore, 0) / scoredGrammarTurns.length,
        )
      : null

    setSessionSummaryData({
      turnsCount: conversation.length,
      correctionsCount: correctionsList.length,
      corrections: correctionsList,
      vocabulary: vocabList.slice(0, 6),
      grammarAccuracy: sessionGrammarPct,
      hasUsedVoice,
      mainTip:
        completedSummary?.practiceRecommendation?.action ||
        (correctionsList.length > 0
          ? correctionsList[0].why
          : "Great conversational flow! Continue expanding vocabulary in complex sentences."),
      strengths: completedSummary?.strengths || [],
      focusAreas: completedSummary?.focusAreas || [],
    })
    setShowSummaryModal(true)
  }

  const sessionVocabCount = useMemo(() => {
    const set = new Set()
    conversation.forEach((t) => {
      if (Array.isArray(t.vocabularyFeedback)) {
        t.vocabularyFeedback.forEach((w) => w && set.add(w))
      }
    })
    return Math.max(set.size, performanceData?.vocabularyCount || 0)
  }, [conversation, performanceData])

  const liveGrammarAccuracy = useMemo(() => {
    const scored = conversation.filter((t) => t.role === "user" && typeof t.grammarScore === "number")
    if (scored.length > 0) {
      return `${Math.round(scored.reduce((s, t) => s + t.grammarScore, 0) / scored.length)}%`
    }
    if (performanceData?.averageGrammar != null) {
      return `${performanceData.averageGrammar}%`
    }
    return "—"
  }, [conversation, performanceData])

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        eyebrow="AI Communication Coach"
        title="Communication English"
        description="Practice real workplace and everyday conversations, receive instant grammar and vocabulary feedback, and improve speaking fluency."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openPronunciationPractice(selectedScenario.defaultPrompt)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <FiMic className="h-3.5 w-3.5" />
              Speaking Drill
            </button>
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <FiClock className="h-3.5 w-3.5" />
              History ({sessionHistory.length})
            </button>
            <button
              type="button"
              onClick={handleOpenSummary}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <FiActivity className="h-3.5 w-3.5" />
              Session Summary
            </button>
            <button
              type="button"
              onClick={handleRestartSession}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700"
            >
              <FiRefreshCw className="h-3.5 w-3.5" />
              New Session
            </button>
          </div>
        }
      />

      {/* Controls & Progress */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Practice Language
            </span>
            <select
              value={practiceLang.code}
              onChange={(e) => {
                const found = SUPPORTED_LANGUAGES.find((l) => l.code === e.target.value)
                if (found) setPracticeLang(found)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Support Language
            </span>
            <select
              value={supportLang.code}
              onChange={(e) => {
                const found = SUPPORTED_LANGUAGES.find((l) => l.code === e.target.value)
                if (found) setSupportLang(found)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Scenario
            </span>
            <select
              value={selectedScenario.id}
              onChange={(e) => {
                const found = CONVERSATION_SCENARIOS.find((s) => s.id === e.target.value)
                if (found) {
                  setIsProcessing(true)
                  setErrorMsg(null)
                  setTranslations({})
                  setSelectedScenario(found)
                }
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500"
            >
              {CONVERSATION_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-4">
            <button
              type="button"
              onClick={() => setVoiceResponseEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                voiceResponseEnabled
                  ? "border-sky-200 bg-sky-50 text-sky-700"
                  : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              <FiVolume2 className="h-3.5 w-3.5" />
              <span>Voice: {voiceResponseEnabled ? "ON" : "OFF"}</span>
            </button>

            {supportLang.code !== "en" && (
              <button
                type="button"
                onClick={() => setShowTranslations((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                  showTranslations
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <FiGlobe className="h-3.5 w-3.5" />
                <span>
                  {supportLang.name}: {showTranslations ? "ON" : "OFF"}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
              <FiTrendingUp className="h-3.5 w-3.5 text-sky-600" />
              Level: <strong className="capitalize text-slate-900">{difficultyLevel}</strong>
            </span>
            <span className="text-slate-600">
              Grammar: <strong className="text-slate-900">{liveGrammarAccuracy}</strong>
            </span>
            <span className="text-slate-600">
              Vocabulary: <strong className="text-slate-900">{sessionVocabCount}</strong>
            </span>
            <span className="text-slate-600">
              Completed:{" "}
              <strong className="text-slate-900">
                {performanceData?.completedSessions ?? 0}
              </strong>
            </span>
            <span className="text-slate-600">
              Trend:{" "}
              <strong className="text-slate-900">
                {performanceData?.trendStatus === "evaluated"
                  ? performanceData.trend
                  : "Needs 2+ sessions"}
              </strong>
            </span>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              hasUsedVoice
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
          >
            {hasUsedVoice ? "Voice + Text Active" : "Text Practice"}
          </span>
        </div>
      </section>

      {!isSpeechSupported && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <FiAlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Voice input is unavailable in this browser. Type your response below to practice.
          </span>
        </div>
      )}

      {errorMsg && (
        <div
          className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <FiAlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setErrorMsg(null)}
            className="rounded p-1 text-rose-500 hover:text-rose-700"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Conversation Stream */}
      <section className="flex max-h-[600px] min-h-[420px] flex-col space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex-1 space-y-4">
          {conversation.map((turn, idx) => {
            const isAi = turn.role === "assistant"
            return (
              <div
                key={turn.id || idx}
                className={`flex flex-col space-y-1.5 ${isAi ? "items-start" : "items-end"}`}
              >
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {isAi ? "Coach" : "You"}
                  </span>
                  {turn.detectedLanguage && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Detected: {turn.detectedLanguage}
                    </span>
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed shadow-sm sm:max-w-[78%] ${
                    isAi
                      ? "rounded-tl-sm border border-slate-200 bg-slate-100 text-slate-900"
                      : "rounded-tr-sm bg-sky-600 text-white"
                  }`}
                >
                  {isAi && supportLang.code !== "en" && (
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      English Tutor
                    </span>
                  )}
                  <p className="whitespace-pre-wrap">{turn.content}</p>

                  {turn.nativeTranslation && (
                    <div className="mt-2.5 border-t border-sky-400/40 pt-2 text-xs text-sky-50">
                      <div className="font-semibold text-white">
                        English: &quot;{turn.nativeTranslation}&quot;
                      </div>
                      <button
                        type="button"
                        onClick={() => openPronunciationPractice(turn.nativeTranslation)}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/30"
                      >
                        <FiMic className="h-3 w-3" />
                        Practice Speaking
                      </button>
                    </div>
                  )}

                  {(translations[turn.id] ||
                    (isAi && showTranslations && supportLang.code !== "en" && turn.translation)) && (
                    <div
                      className={`mt-2.5 border-t pt-2 text-xs ${
                        isAi
                          ? "-mx-4 -mb-4 rounded-b-2xl border-slate-200 bg-sky-50/70 p-3 font-medium text-sky-900"
                          : "border-sky-500/50 italic text-sky-100"
                      }`}
                    >
                      <span className="font-bold">
                        {supportLang.name} ({supportLang.nativeName}):
                      </span>{" "}
                      {translations[turn.id] || turn.translation}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 px-1 text-xs">
                  {isAi && (
                    <button
                      type="button"
                      onClick={() => speakText(turn.content, practiceLang.speechCode || "en-US")}
                      className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-sky-600"
                    >
                      <FiVolume2 className="h-3 w-3" />
                      Listen
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleTranslateMessage(turn.id, turn.content, isAi)}
                    disabled={isTranslatingId === turn.id}
                    className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-sky-600 disabled:opacity-50"
                  >
                    <FiGlobe className="h-3 w-3" />
                    {translations[turn.id]
                      ? "Hide Translation"
                      : isTranslatingId === turn.id
                        ? "Translating..."
                        : "Translate"}
                  </button>
                </div>

                {turn.correction && (
                  <TutorFeedbackCard
                    turn={turn}
                    supportLang={supportLang}
                    translationText={translations[`corr-${turn.id}`]}
                    onSpeak={(phrase) => speakText(phrase)}
                    onPracticeSpeaking={(phrase) => openPronunciationPractice(phrase)}
                    onTranslate={(id, phrase) => handleTranslateMessage(id, phrase)}
                  />
                )}
              </div>
            )
          })}

          {isListening && (
            <div className="flex flex-col items-end space-y-1">
              <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-rose-500">
                Listening...
              </span>
              <div className="max-w-[85%] rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm italic text-rose-950">
                {interimTranscript || "Speak now..."}
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="flex items-center gap-2 py-1 text-xs text-slate-500">
              <FiRefreshCw className="h-3.5 w-3.5 animate-spin text-sky-600" />
              <span>Coach is preparing feedback...</span>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>
      </section>

      {/* Input Composer */}
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <button
          type="button"
          onClick={toggleListening}
          disabled={!isSpeechSupported}
          aria-label={isListening ? "Stop listening" : "Start speaking"}
          title={
            !isSpeechSupported
              ? "Speech recognition unavailable"
              : isListening
                ? "Tap to stop listening"
                : "Tap to speak"
          }
          className={`flex shrink-0 items-center justify-center rounded-xl p-3 transition disabled:cursor-not-allowed disabled:opacity-40 ${
            isListening
              ? "bg-rose-600 text-white shadow-sm"
              : "border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100"
          }`}
        >
          {isListening ? <FiMicOff className="h-5 w-5" /> : <FiMic className="h-5 w-5" />}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              void handleSendMessage()
            }
          }}
          placeholder={
            isListening
              ? "Listening to your voice..."
              : "Type your response in English (or native language)..."
          }
          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-100"
        />

        <button
          type="button"
          disabled={!inputText.trim() || isProcessing}
          onClick={() => void handleSendMessage()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FiSend className="h-4 w-4" />
          Send
        </button>
      </div>

      {/* Pronunciation & Speaking Drill Modal */}
      {practiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700">
                  <FiMic className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Speaking &amp; Reading Practice
                  </h2>
                  <p className="text-xs text-slate-500">
                    Listen to the target phrase, then speak or evaluate your transcript.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={closePronunciationPractice}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Target Sentence
              </span>
              <p className="text-sm font-bold leading-relaxed text-slate-900">
                &quot;{practiceTarget}&quot;
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => speakText(practiceTarget)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <FiVolume2 className="h-4 w-4" />
                Listen
              </button>

              <button
                type="button"
                disabled={!isSpeechSupported || isPronunciationListening}
                onClick={handlePronunciationSpeak}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                <FiMic className="h-4 w-4" />
                {isPronunciationListening ? "Listening..." : "Practice Speaking"}
              </button>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label className="block text-xs font-semibold text-slate-700">
                Or test a spoken/typed transcript against the target:
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={pronunciationTranscriptInput}
                    onChange={(e) => setPronunciationTranscriptInput(e.target.value)}
                    placeholder="Type what you said to check pacing & accuracy..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    disabled={!pronunciationTranscriptInput.trim() || isAnalyzingPronunciation}
                    onClick={() => void analyzeSpokenTextWithBackend(pronunciationTranscriptInput)}
                    className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {isAnalyzingPronunciation ? "Checking..." : "Evaluate"}
                  </button>
                </div>
              </label>
            </div>

            {pronunciationResult && (
              <div
                className={`space-y-1 rounded-xl border p-3.5 text-xs leading-relaxed ${
                  pronunciationResult.matches
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-sky-200 bg-sky-50 text-sky-900"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  {pronunciationResult.matches ? (
                    <FiCheck className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <FiHelpCircle className="h-4 w-4 text-sky-600" />
                  )}
                  <span>
                    {pronunciationResult.matches ? "Clear Delivery" : "Delivery Feedback"}
                    {pronunciationResult.accuracyRate != null
                      ? ` (${pronunciationResult.accuracyRate}% match)`
                      : ""}
                  </span>
                </div>
                <p>{pronunciationResult.feedback}</p>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={closePronunciationPractice}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Summary Modal */}
      {showSummaryModal && sessionSummaryData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Communication Session Summary
                </h2>
                <p className="text-xs text-slate-500">
                  Diagnostic snapshot and improvement recommendations.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close summary"
                onClick={() => setShowSummaryModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-sky-100 bg-sky-50 p-3 text-center">
                  <div className="text-2xl font-black text-sky-950">
                    {sessionSummaryData.turnsCount}
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-sky-700">Turns</div>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-center">
                  <div className="text-2xl font-black text-amber-950">
                    {sessionSummaryData.correctionsCount}
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-amber-700">
                    Corrections
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-center">
                  <div className="text-2xl font-black text-emerald-950">
                    {sessionSummaryData.vocabulary.length}
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-emerald-700">
                    Vocabulary
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 text-center">
                  <div className="text-2xl font-black text-slate-900">
                    {sessionSummaryData.grammarAccuracy != null
                      ? `${sessionSummaryData.grammarAccuracy}%`
                      : "—"}
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-slate-600">
                    Grammar
                  </div>
                </div>
              </div>

              <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Personalized Recommendation
                </span>
                <p className="text-xs font-medium leading-relaxed text-slate-800">
                  {sessionSummaryData.mainTip}
                </p>
              </div>

              {Array.isArray(performanceData?.recommendations) &&
                performanceData.recommendations.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-sky-100 bg-sky-50/60 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800">
                      Longitudinal Focus Areas
                    </span>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                      {performanceData.recommendations.map((rec, idx) => (
                        <li key={idx}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {sessionSummaryData.vocabulary.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Useful Vocabulary
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {sessionSummaryData.vocabulary.map((word, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg border border-sky-100 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Continue Practice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Recent Communication Sessions</h2>
              <button
                type="button"
                aria-label="Close history"
                onClick={() => setShowHistoryModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto">
              {sessionHistory.length === 0 ? (
                <EmptyState
                  icon={FiClock}
                  title="No saved sessions yet"
                  description="Start chatting with the Communication Coach above and complete a session to build your history."
                />
              ) : (
                sessionHistory.map((item) => (
                  <div
                    key={item.sessionId}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {item.scenarioTitle || item.mode}
                      </p>
                      <p className="text-slate-500">
                        Turns: {item.turnsCount || 0} • Status: {item.status}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-sky-700">
                        {item.averageOverall != null ? `${item.averageOverall}%` : "In progress"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
