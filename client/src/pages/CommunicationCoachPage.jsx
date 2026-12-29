import { useState, useRef, useEffect, useMemo, useCallback } from "react"
import {
  FiMic,
  FiMicOff,
  FiSend,
  FiVolume2,
  FiAlertCircle,
  FiRefreshCw,
  FiGlobe,
  FiX,
  FiCheck,
  FiHelpCircle,
  FiActivity,
  FiTrendingUp,
} from "react-icons/fi"
import api from "../services/api"
import communicationService, {
  SUPPORTED_LANGUAGES,
  CONVERSATION_SCENARIOS,
} from "../services/communication.service"
import PageHeader from "../components/ui/PageHeader"
import TutorFeedbackCard from "../components/communication/TutorFeedbackCard"
import { Button, Card, Badge } from "../components/ui/DesignSystem"

const INTERNAL_LEAK_RE =
  /General Career Assistant|No domain-specific trigger matched|routing safely to general career assistant|Target Role:\s*Not specified|Verified Skills:\s*None recorded/i

function cleanLeakText(value, fallback = "") {
  const txt = typeof value === "string" ? value.trim() : ""
  if (!txt || INTERNAL_LEAK_RE.test(txt)) return fallback
  return txt
}

export default function CommunicationCoachPage() {
  // Language configuration
  const [practiceLang, setPracticeLang] = useState(SUPPORTED_LANGUAGES[0]) // English
  const [supportLang, setSupportLang] = useState(SUPPORTED_LANGUAGES[1]) // Telugu default
  const [showTranslations, setShowTranslations] = useState(true)
  const [selectedScenario, setSelectedScenario] = useState(CONVERSATION_SCENARIOS[0]) // Daily Conversation
  const [difficultyLevel, setDifficultyLevel] = useState("beginner")

  // Session & Conversation state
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

  // Voice Response (TTS) toggle
  const [voiceResponseEnabled, setVoiceResponseEnabled] = useState(false)

  // Speech Recognition state
  const [isListening, setIsListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState("")
  const recognitionRef = useRef(null)
  const sendMessageRef = useRef(null)
  const speakTextRef = useRef(null)
  const voiceResponseEnabledRef = useRef(voiceResponseEnabled)
  const chatBottomRef = useRef(null)

  // SpeechRecognition support detection
  const isSpeechSupported = useMemo(() => {
    return (
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    )
  }, [])

  // Translations cache: { [messageIdOrKey]: string }
  const [translations, setTranslations] = useState({})
  const [isTranslatingId, setIsTranslatingId] = useState(null)

  // Pronunciation Practice Modal
  const [practiceTarget, setPracticeTarget] = useState(null) // { text: string, type: 'word' | 'sentence' }
  const [pronunciationResult, setPronunciationResult] = useState(null)
  const [isPronunciationListening, setIsPronunciationListening] = useState(false)

  // Session Summary Modal
  const [showSummaryModal, setShowSummaryModal] = useState(false)
  const [sessionSummaryData, setSessionSummaryData] = useState(null)

  // Auto-scroll chat
  const scrollToBottom = () => {
    if (typeof chatBottomRef.current?.scrollIntoView === "function") {
      chatBottomRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }

  useEffect(() => {
    scrollToBottom()
  }, [conversation, interimTranscript, isProcessing])

  // Initialize SpeechRecognition on mount
  useEffect(() => {
    if (!isSpeechSupported) return

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = practiceLang.speechCode || "en-US"

    recognition.onresult = (event) => {
      let currentInterim = ""
      for (let i = event.resultIndex; i < event.results.length; ++i) {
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
      console.warn("Speech recognition error:", event.error)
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
        // Closing an unsupported or already stopped recognition session is safe.
      }
    }
  }, [isSpeechSupported, practiceLang])

  // Universal Commander state binding
  useEffect(() => {
    if (typeof window !== "undefined") {
      const lastUserTurnWithCorrection = [...conversation]
        .reverse()
        .find((t) => t.role === "user" && t.correction)

      window.__CAREERFORGE_COMMUNICATION__ = {
        scenario: selectedScenario.id,
        activeScenario: selectedScenario.id,
        scenarioTitle: selectedScenario.label,
        scenarioLabel: selectedScenario.label,
        practiceLanguage: practiceLang.code,
        supportLanguage: supportLang.code,
        sessionId: activeSession?.sessionId || null,
        turnsCount: Math.max(1, conversation.length),
        hasActiveSession: Boolean(activeSession),
        lastCorrection: lastUserTurnWithCorrection?.correction || null,
        activeMistake: lastUserTurnWithCorrection?.correction?.why || null,
      }
    }
  }, [selectedScenario, practiceLang, supportLang, activeSession, conversation])

  // Initialize or reset session when scenario changes
  const startNewSession = useCallback(
    async (scenario = selectedScenario) => {
      try {
        // Fetch candidate profile for personalized context if needed
        let targetRole = ""
        try {
          const { data: prof } = await api.get("/profile")
          if (prof?.targetRole) targetRole = prof.targetRole
        } catch {
          // Profile data is optional; practice sessions can run without personalization.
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

        // Seed with scenario opening prompt & natural translation
        const openingText = cleanLeakText(
          session?.openingMessage,
          scenario.defaultPrompt
        )
        const openingTranslation =
          supportLang.code !== "en"
            ? cleanLeakText(
                session?.openingMessageTranslation,
                scenario.defaultPromptTe || ""
              )
            : ""
        const initialTurn = {
          id: "turn-0",
          role: "assistant",
          content: openingText,
          translation: openingTranslation,
          timestamp: new Date().toISOString(),
        }
        setConversation([initialTurn])

        // Auto-play voice if enabled
        if (voiceResponseEnabledRef.current) {
          speakTextRef.current?.(openingText)
        }
      } catch (err) {
        console.error("Failed to initialize session:", err)
        setErrorMsg("Could not connect to communication service. Running in local practice mode.")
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
    [selectedScenario, supportLang.code, difficultyLevel]
  )

  const loadPerformance = useCallback(async () => {
    try {
      const perf = await communicationService.getPerformance?.()
      if (perf && typeof perf === "object") {
        setPerformanceData(perf)
      }
    } catch {
      // Optional telemetry when running offline/isolated
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadPerformance()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadPerformance])

  useEffect(() => {
    voiceResponseEnabledRef.current = voiceResponseEnabled
  }, [voiceResponseEnabled])

  useEffect(() => {
    const timer = window.setTimeout(() => startNewSession(selectedScenario), 0)
    return () => window.clearTimeout(timer)
  }, [selectedScenario, startNewSession])

  // TTS speak helper
  const speakText = useCallback((text, langCode = "en-US") => {
    if (typeof window === "undefined" || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = langCode
    utterance.rate = 0.95
    window.speechSynthesis.speak(utterance)
  }, [])

  // Handle Microphone Toggle
  const toggleListening = () => {
    if (!isSpeechSupported || !recognitionRef.current) {
      setErrorMsg("Voice input isn't supported in this browser. You can type your response instead.")
      return
    }

    if (isListening) {
      try {
        recognitionRef.current.stop()
      } catch {
        setErrorMsg("Voice input could not start. You can type your response instead.")
      }
      setIsListening(false)
      setInterimTranscript("")
    } else {
      setErrorMsg(null)
      try {
        recognitionRef.current.lang = practiceLang.speechCode || "en-US"
        recognitionRef.current.start()
        setIsListening(true)
      } catch (err) {
        console.error("Failed to start speech recognition:", err)
        setIsListening(false)
      }
    }
  }

  // Core Conversation Flow: Handle Send Message (text or voice transcript)
  const handleSendMessage = useCallback(async (textToSend, { fromVoice = false } = {}) => {
    const rawText = (textToSend || inputText).trim()
    if (!rawText || isProcessing) return

    if (fromVoice) {
      setHasUsedVoice(true)
    }

    setInputText("")
    setErrorMsg(null)

    // 1. Language Detection: check if user typed/spoke in support/native language
    const detectedLangCode = communicationService.detectLanguage(rawText)
    const isNativeInput = detectedLangCode !== "en" && practiceLang.code === "en"
    const detectedLangObj =
      SUPPORTED_LANGUAGES.find((l) => l.code === detectedLangCode) || supportLang

    const userTurnId = `user-${Date.now()}`
    let nativeTranslation = null

    // If native language detected, provide immediate natural English translation
    if (isNativeInput) {
      try {
        nativeTranslation = cleanLeakText(
          await communicationService.translateText({
            text: rawText,
            toLanguage: "en",
            fromLanguage: detectedLangCode,
          }),
          rawText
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

    // Append user turn immediately
    setConversation((prev) => [...prev, newUserTurn])
    setIsProcessing(true)

    try {
      // If user spoke in native language, pass the translated English message to AI for continuation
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
          conversation: conversation.map((t) => ({
            role: t.role,
            content: t.content,
          })),
        }
      )

      if (response?.difficultyLevel) {
        setDifficultyLevel(response.difficultyLevel)
      }

      // Check if a meaningful correction exists
      let correctedSentence = cleanLeakText(response.correctedSentence)
      let why = Array.isArray(response.grammarFeedback)
        ? cleanLeakText(response.grammarFeedback[0])
        : typeof response.grammarFeedback === "string"
        ? cleanLeakText(response.grammarFeedback)
        : ""
      let naturalSentence = cleanLeakText(response.improvedAnswer)
      const structuredCorrections = Array.isArray(response.corrections)
        ? response.corrections
        : []

      // Educational linguistic fallback for common spoken mistakes if backend returned empty correction
      if (!isNativeInput && (!correctedSentence || correctedSentence.toLowerCase().replace(/[.!?]$/, "") === rawText.toLowerCase().replace(/[.!?]$/, ""))) {
        const lower = rawText.toLowerCase().trim()
        if (/i am go.*yesterday|i go.*yesterday/i.test(lower)) {
          correctedSentence = rawText.replace(/i am go/i, "I went").replace(/i go/i, "I went")
          why = "Use the simple past tense 'went' instead of 'am go' for completed actions."
          naturalSentence = "Yesterday, I went to college."
        } else if (/me and (him|her|them)/i.test(lower)) {
          correctedSentence = rawText.replace(/me and him/i, "He and I").replace(/me and her/i, "She and I")
          why = "Use subject pronouns (e.g. 'He and I') when referring to the subjects of the sentence."
          naturalSentence = correctedSentence
        } else if (/i done it/i.test(lower)) {
          correctedSentence = rawText.replace(/i done it/i, "I did it")
          why = "Use 'did' as the simple past tense of 'do'."
          naturalSentence = correctedSentence
        }
      }

      const cleanOriginal = rawText.toLowerCase().replace(/[.!?]$/, "").trim()
      const cleanCorrected = correctedSentence.toLowerCase().replace(/[.!?]$/, "").trim()

      const hasMeaningfulMistake =
        !isNativeInput &&
        Boolean(
          (correctedSentence && cleanCorrected !== cleanOriginal) ||
            structuredCorrections.length > 0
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

      // Update the user turn with correction & grammar metrics
      setConversation((prev) =>
        prev.map((turn) =>
          turn.id === userTurnId
            ? {
                ...turn,
                grammarScore: response.grammarScore,
                sentenceConstructionScore: response.sentenceConstructionScore,
                ...(correctionData ? { correction: correctionData } : {}),
              }
            : turn
        )
      )

      // AI Response continues the conversation (sanitized against internal routing leaks)
      const aiReply =
        cleanLeakText(response.reply) ||
        (isNativeInput
          ? `That means "${nativeTranslation}". Try saying: "${nativeTranslation}".`
          : "That sounds great! Tell me more about that.")

      const aiTranslation =
        supportLang.code !== "en"
          ? cleanLeakText(response.replyTranslation || response.nextQuestionTranslation)
          : ""

      const newAiTurn = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: aiReply,
        translation: aiTranslation,
        nextQuestion: cleanLeakText(response.nextQuestion),
        nextQuestionTranslation: cleanLeakText(response.nextQuestionTranslation),
        timestamp: new Date().toISOString(),
        vocabularyFeedback: response.vocabularyFeedback || [],
      }

      setConversation((prev) => [...prev, newAiTurn])

      if (voiceResponseEnabled) {
        speakText(aiReply, practiceLang.speechCode || "en-US")
      }
    } catch (err) {
      console.warn("sendTurn fallback:", err)
      // Natural client-side conversational continuation fallback
      const fallbackReply = isNativeInput
        ? `In English you can say: "${nativeTranslation || "I am looking for an opportunity."}". How would you like to continue?`
        : "I understand! Could you share a bit more detail about that?"

      const fallbackAiTurn = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: fallbackReply,
        translation: "",
        timestamp: new Date().toISOString(),
      }
      setConversation((prev) => [...prev, fallbackAiTurn])
    } finally {
      setIsProcessing(false)
    }
  }, [inputText, isProcessing, practiceLang, supportLang, activeSession, selectedScenario, difficultyLevel, conversation, voiceResponseEnabled, speakText])

  useEffect(() => {
    sendMessageRef.current = handleSendMessage
    speakTextRef.current = speakText
  }, [handleSendMessage, speakText])

  const handleRestartSession = () => {
    setIsProcessing(true)
    setErrorMsg(null)
    setTranslations({})
    startNewSession()
  }

  // Translate a specific message on-demand
  const handleTranslateMessage = async (messageId, text, isAi = false) => {
    if (translations[messageId]) {
      // Toggle off if already translated
      setTranslations((prev) => {
        const next = { ...prev }
        delete next[messageId]
        return next
      })
      return
    }

    setIsTranslatingId(messageId)
    try {
      // If message is in English, translate to Support Language; otherwise translate to English
      const targetLang = isAi || practiceLang.code === "en" ? supportLang.code : "en"
      const translated = await communicationService.translateText({
        text,
        toLanguage: targetLang,
      })
      setTranslations((prev) => ({ ...prev, [messageId]: translated }))
    } catch (err) {
      console.error("Translation error:", err)
    } finally {
      setIsTranslatingId(null)
    }
  }

  // Open Pronunciation Practice Modal
  const openPronunciationPractice = (text) => {
    setPracticeTarget(text)
    setPronunciationResult(null)
    setIsPronunciationListening(false)
  }

  const closePronunciationPractice = () => {
    setPracticeTarget(null)
    setPronunciationResult(null)
    setIsPronunciationListening(false)
  }

  // Pronunciation Practice Speech Handler
  const handlePronunciationSpeak = () => {
    if (!isSpeechSupported) {
      alert("Speech recognition is unavailable in this browser.")
      return
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.lang = practiceLang.speechCode || "en-US"

    setIsPronunciationListening(true)
    setPronunciationResult(null)

    recognition.onresult = (e) => {
      const spoken = e.results[0][0].transcript.trim()
      setIsPronunciationListening(false)

      const targetClean = practiceTarget.toLowerCase().replace(/[^a-z0-9\s]/g, "")
      const spokenClean = spoken.toLowerCase().replace(/[^a-z0-9\s]/g, "")

      const matches = spokenClean === targetClean || targetClean.includes(spokenClean)
      setHasUsedVoice(true)

      setPronunciationResult({
        spoken,
        matches,
        feedback: matches
          ? "Great pronunciation! Your spoken words matched the target accurately."
          : `Spoken: "${spoken}". Pay close attention to syllable cadence and clarity.`,
      })
    }

    recognition.onerror = () => {
      setIsPronunciationListening(false)
      setPronunciationResult({
        spoken: "",
        matches: false,
        feedback: "Could not detect clear speech. Please try speaking again.",
      })
    }

    recognition.start()
  }

  // Open Session Summary
  const handleOpenSummary = async () => {
    const userTurns = conversation.filter((t) => t.role === "user")
    if (activeSession?.sessionId && userTurns.length > 0 && typeof communicationService.completeSession === "function") {
      try {
        await communicationService.completeSession(activeSession.sessionId)
        await loadPerformance()
      } catch {
        // Summary still renders from current conversation turns
      }
    }

    const turnsCount = conversation.length
    const correctionsList = conversation
      .filter((t) => t.role === "user" && t.correction)
      .map((t) => t.correction)

    // Aggregate vocabulary suggestions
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
      ? Math.round(scoredGrammarTurns.reduce((s, t) => s + t.grammarScore, 0) / scoredGrammarTurns.length)
      : null

    setSessionSummaryData({
      turnsCount,
      correctionsCount: correctionsList.length,
      corrections: correctionsList,
      vocabulary: vocabList.slice(0, 6),
      grammarAccuracy: sessionGrammarPct,
      hasUsedVoice,
      mainTip:
        correctionsList.length > 0
          ? correctionsList[0].why
          : "Great conversational flow! Continue expanding vocabulary in complex sentences.",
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
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Page Header */}
      <PageHeader
        eyebrow="AI COMMUNICATION COACH"
        title="Communication Coach"
        description="Practice real conversations, improve your English, and speak more naturally."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              icon={FiActivity}
              onClick={handleOpenSummary}
            >
              Session Summary
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={FiRefreshCw}
              onClick={handleRestartSession}
            >
              New Session
            </Button>
          </div>
        }
      />

      {/* Compact Header Controls: Practice Language, Support Language, Scenario, Voice Response */}
      <Card variant="glass" className="p-3.5 sm:p-4 border-slate-200/90 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
          {/* Practice Language */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Practice Language
            </label>
            <select
              value={practiceLang.code}
              onChange={(e) => {
                const found = SUPPORTED_LANGUAGES.find((l) => l.code === e.target.value)
                if (found) setPracticeLang(found)
              }}
              className="w-full text-xs font-semibold rounded-xl border border-slate-200 px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          {/* Support Language */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Support / Native Language
            </label>
            <select
              value={supportLang.code}
              onChange={(e) => {
                const found = SUPPORTED_LANGUAGES.find((l) => l.code === e.target.value)
                if (found) setSupportLang(found)
              }}
              className="w-full text-xs font-semibold rounded-xl border border-slate-200 px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          {/* Scenario Selector */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Scenario
            </label>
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
              className="w-full text-xs font-semibold rounded-xl border border-slate-200 px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {CONVERSATION_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>

          {/* Voice Response (TTS) + Bilingual Translations Toggle */}
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 pt-2 sm:pt-4">
            <button
              type="button"
              onClick={() => setVoiceResponseEnabled(!voiceResponseEnabled)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                voiceResponseEnabled
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-xs"
                  : "bg-slate-100 text-slate-600 border border-slate-200/80 hover:bg-slate-200/70"
              }`}
            >
              <FiVolume2 className="w-3.5 h-3.5" />
              <span>Voice: {voiceResponseEnabled ? "ON" : "OFF"}</span>
            </button>

            {supportLang.code !== "en" && (
              <button
                type="button"
                onClick={() => setShowTranslations((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  showTranslations
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs"
                    : "bg-slate-100 text-slate-600 border border-slate-200/80 hover:bg-slate-200/70"
                }`}
              >
                <FiGlobe className="w-3.5 h-3.5" />
                <span>{supportLang.name}: {showTranslations ? "ON" : "OFF"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Honest Learning Progress Strip */}
        <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
              <FiTrendingUp className="w-3.5 h-3.5 text-indigo-600" />
              Level: <strong className="capitalize text-slate-900">{difficultyLevel}</strong>
            </span>
            <span className="text-slate-600">
              Grammar: <strong className="text-slate-900">{liveGrammarAccuracy}</strong>
            </span>
            <span className="text-slate-600">
              Vocabulary: <strong className="text-slate-900">{sessionVocabCount}</strong>
            </span>
            <span className="text-slate-600">
              Completed Sessions: <strong className="text-slate-900">{performanceData?.completedSessions ?? 0}</strong>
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
          <Badge tone={hasUsedVoice ? "emerald" : "slate"} size="xs">
            {hasUsedVoice ? "Voice + Text Active" : "Text Practice (Speak with Mic for fluency)"}
          </Badge>
        </div>
      </Card>

      {/* Voice Support Banner (if speech recognition unavailable) */}
      {!isSpeechSupported && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs flex items-center gap-2">
          <FiAlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Voice input isn't supported in this browser. You can type your response instead.
          </span>
        </div>
      )}

      {/* Error alert if any */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Central Conversational Stream */}
      <Card
        variant="default"
        className="p-4 sm:p-6 min-h-[460px] max-h-[620px] overflow-y-auto space-y-4 shadow-xs flex flex-col"
      >
        <div className="flex-1 space-y-4">
          {conversation.map((turn, idx) => {
            const isAi = turn.role === "assistant"
            return (
              <div
                key={turn.id || idx}
                className={`flex flex-col ${isAi ? "items-start" : "items-end"} space-y-1.5`}
              >
                {/* Speaker Tag */}
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {isAi ? "Coach" : "You"}
                  </span>
                  {turn.detectedLanguage && (
                    <Badge variant="subtle" size="xs">
                      Detected: {turn.detectedLanguage}
                    </Badge>
                  )}
                </div>

                {/* Message Bubble */}
                <div
                  className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 text-sm leading-relaxed shadow-xs ${
                    isAi
                      ? "bg-slate-100 text-slate-900 rounded-tl-sm border border-slate-200/70"
                      : "bg-indigo-600 text-white rounded-tr-sm"
                  }`}
                >
                  {isAi && supportLang.code !== "en" && (
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      English Tutor
                    </span>
                  )}
                  <p className="whitespace-pre-wrap">{turn.content}</p>

                  {/* Native translation note if user spoke in native script */}
                  {turn.nativeTranslation && (
                    <div className="mt-2.5 pt-2 border-t border-indigo-400/40 text-xs text-indigo-100">
                      <div className="font-semibold text-white">
                        English: &quot;{turn.nativeTranslation}&quot;
                      </div>
                      <button
                        type="button"
                        onClick={() => openPronunciationPractice(turn.nativeTranslation)}
                        className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold cursor-pointer transition-all"
                      >
                        <FiMic className="w-3 h-3" />
                        Practice Speaking
                      </button>
                    </div>
                  )}

                  {/* Bilingual Support Translation below AI English question (or On-Demand translation) */}
                  {(translations[turn.id] ||
                    (isAi && showTranslations && supportLang.code !== "en" && turn.translation)) && (
                    <div
                      className={`mt-2.5 pt-2 border-t text-xs ${
                        isAi
                          ? "border-slate-200 text-indigo-900 bg-indigo-50/60 -mx-4 -mb-4 p-3 rounded-b-2xl font-medium"
                          : "border-indigo-500/50 text-indigo-100 italic"
                      }`}
                    >
                      <span className="font-bold">
                        {supportLang.name} ({supportLang.nativeName}):
                      </span>{" "}
                      {translations[turn.id] || turn.translation}
                    </div>
                  )}
                </div>

                {/* Turn Actions: Listen & Translate */}
                <div className="flex items-center gap-2 px-1 text-xs">
                  {isAi && (
                    <button
                      type="button"
                      onClick={() => speakText(turn.content, practiceLang.speechCode || "en-US")}
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-600 font-semibold cursor-pointer"
                    >
                      <FiVolume2 className="w-3 h-3" />
                      Listen
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleTranslateMessage(turn.id, turn.content, isAi)}
                    disabled={isTranslatingId === turn.id}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-600 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <FiGlobe className="w-3 h-3" />
                    {translations[turn.id]
                      ? "Hide Translation"
                      : isTranslatingId === turn.id
                      ? "Translating..."
                      : "Translate"}
                  </button>
                </div>

                {/* Modular Expandable Sentence Feedback Card (ONLY if a meaningful mistake was identified) */}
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

          {/* Interim transcript during active listening */}
          {isListening && (
            <div className="flex flex-col items-end space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-500 animate-pulse flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                Listening...
              </span>
              <div className="max-w-[85%] rounded-2xl p-3.5 bg-rose-50 text-rose-950 text-sm border border-rose-200/80 italic">
                {interimTranscript || "Speak now..."}
              </div>
            </div>
          )}

          {/* AI Thinking / Processing state */}
          {isProcessing && (
            <div className="flex items-center gap-2 text-xs text-slate-400 py-1">
              <FiRefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
              <span>Coach is listening & formulating response...</span>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>
      </Card>

      {/* Bottom Interactive Control Bar: Microphone + Text Input + Send */}
      <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-2.5">
        {/* Microphone Button */}
        <button
          type="button"
          onClick={toggleListening}
          disabled={!isSpeechSupported}
          className={`p-3 rounded-xl transition-all cursor-pointer flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
            isListening
              ? "bg-rose-600 text-white shadow-lg shadow-rose-600/30 animate-pulse"
              : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80 border border-indigo-100"
          }`}
          title={
            !isSpeechSupported
              ? "Speech recognition unavailable"
              : isListening
              ? "Tap to stop listening"
              : "Tap to speak"
          }
          aria-label={isListening ? "Stop listening" : "Start speaking"}
        >
          {isListening ? (
            <FiMicOff className="w-5 h-5 text-white" />
          ) : (
            <FiMic className="w-5 h-5 text-indigo-700" />
          )}
        </button>

        {/* Text Input Fallback */}
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              handleSendMessage()
            }
          }}
          placeholder={
            isListening
              ? "Listening to your voice..."
              : "Type your response in English (or native language)..."
          }
          className="flex-1 text-sm rounded-xl border border-slate-200 px-3.5 py-2.5 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-900"
        />

        {/* Send Button */}
        <Button
          variant="primary"
          size="md"
          disabled={!inputText.trim() || isProcessing}
          onClick={() => handleSendMessage()}
          icon={FiSend}
        >
          Send
        </Button>
      </div>

      {/* Pronunciation Practice Modal */}
      {practiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <Card className="w-full max-w-lg p-6 bg-white shadow-2xl rounded-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
                  <FiMic className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    Speech Pronunciation Feedback
                  </h4>
                  <p className="text-xs text-slate-500">
                    Listen to the model delivery, then speak into your microphone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closePronunciationPractice}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            {/* Target Phrase Box */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Target Sentence / Word
              </span>
              <p className="text-base font-bold text-slate-900 leading-relaxed">
                "{practiceTarget}"
              </p>
            </div>

            {/* Listen & Practice Buttons */}
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="secondary"
                size="md"
                icon={FiVolume2}
                onClick={() => speakText(practiceTarget)}
              >
                Listen
              </Button>

              <Button
                variant={isPronunciationListening ? "danger" : "primary"}
                size="md"
                icon={FiMic}
                disabled={!isSpeechSupported}
                onClick={handlePronunciationSpeak}
              >
                {isPronunciationListening ? "Listening..." : "Practice Speaking"}
              </Button>
            </div>

            {/* Result / Feedback */}
            {pronunciationResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs leading-relaxed space-y-1 ${
                  pronunciationResult.matches
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-indigo-50 border-indigo-200 text-indigo-900"
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  {pronunciationResult.matches ? (
                    <FiCheck className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <FiHelpCircle className="w-4 h-4 text-indigo-600" />
                  )}
                  {pronunciationResult.matches ? "Accurate Match" : "Pronunciation Feedback"}
                </div>
                <p>{pronunciationResult.feedback}</p>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={closePronunciationPractice}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Progressive Disclosure Session Summary Modal */}
      {showSummaryModal && sessionSummaryData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <Card className="w-full max-w-xl p-6 bg-white shadow-2xl rounded-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Communication Session Summary
                </h4>
                <p className="text-xs text-slate-500">
                  Focused diagnostic snapshot of your conversational practice.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 p-1">
              {/* Quick Stat Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-center">
                  <div className="text-2xl font-black text-indigo-950">
                    {sessionSummaryData.turnsCount}
                  </div>
                  <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wider mt-0.5">
                    Turns
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100 text-center">
                  <div className="text-2xl font-black text-amber-950">
                    {sessionSummaryData.correctionsCount}
                  </div>
                  <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider mt-0.5">
                    Corrections
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100 text-center">
                  <div className="text-2xl font-black text-emerald-950">
                    {sessionSummaryData.vocabulary.length}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider mt-0.5">
                    New Words
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-center">
                  <div className="text-2xl font-black text-slate-900">
                    {sessionSummaryData.grammarAccuracy != null ? `${sessionSummaryData.grammarAccuracy}%` : "—"}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider mt-0.5">
                    Grammar Accuracy
                  </div>
                </div>
              </div>

              {!sessionSummaryData.hasUsedVoice && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                  <strong>Note:</strong> This session used typed responses only. Speaking fluency and pronunciation are evaluated only when microphone speech is recorded.
                </div>
              )}

              {/* Main Improvement Recommendation */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Main Improvement Tip
                </span>
                <p className="text-xs text-slate-800 leading-relaxed font-medium">
                  {sessionSummaryData.mainTip}
                </p>
              </div>

              {/* Vocabulary Showcase */}
              {sessionSummaryData.vocabulary.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Useful Conversation Vocabulary
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {sessionSummaryData.vocabulary.map((w, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-800 text-xs font-semibold"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <Button variant="primary" size="sm" onClick={() => setShowSummaryModal(false)}>
                Continue Practice
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
