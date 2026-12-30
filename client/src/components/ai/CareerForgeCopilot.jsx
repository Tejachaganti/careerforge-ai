import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FiX,
  FiSend,
  FiZap,
  FiMic,
  FiMicOff,
  FiVolume2,
  FiVolumeX,
  FiSliders,
  FiGlobe,
  FiExternalLink,
  FiBriefcase,
  FiFileText,
  FiCompass,
  FiBookOpen,
  FiAward,
  FiCheckSquare,
  FiMaximize2,
  FiMinimize2,
} from "react-icons/fi";
import copilotService, {
  processCopilotMessage,
  executeApprovedAction,
  ACTION_LEVELS,
  QUICK_ACTIONS,
} from "../../services/copilot.service";
import { useAuth } from "../../context/AuthContext";
import { cleanTextForSpeech } from "../../utils/cleanTextForSpeech";
import { createMessageId } from "../../utils/createMessageId";

export function CareerForgeCopilot() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputText, setInputText] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [conversationState, setConversationState] = useState(null);

  const fullName = user?.fullName || user?.name || "there";
  const firstName = fullName.split(" ")[0];

  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      isWelcomeCard: true,
      text: `Hi ${firstName} 👋\n\nI'm CareerForge. What would you like to do with your career?`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  // Voice interaction states
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("en-US");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceError, setVoiceError] = useState(null);
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);

  useEffect(() => {
    const openCopilot = () => setIsOpen(true);
    window.addEventListener("careerforge:open-copilot", openCopilot);
    return () => window.removeEventListener("careerforge:open-copilot", openCopilot);
  }, []);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  const scrollToBottom = () => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isThinking]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [isOpen]);

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Speech can already be stopped when the browser reports cancellation.
      }
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  };

  const speakText = (rawText, messageId = null) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    stopSpeaking();
    const cleanSpeech = cleanTextForSpeech(rawText);
    if (!cleanSpeech) return;

    try {
      const utterance = new SpeechSynthesisUtterance(cleanSpeech);
      utterance.lang = voiceLanguage;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setIsSpeaking(true);
        if (messageId) setSpeakingMessageId(messageId);
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      utterance.onerror = (e) => {
        if (e.error !== "canceled" && e.error !== "interrupted") {
          console.warn("Speech synthesis error:", e);
        }
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn("Speech synthesis error:", err);
      setIsSpeaking(false);
      setSpeakingMessageId(null);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        try {
          recognitionRef.current.abort();
        } catch {
          // The recognition engine may already be closed.
        }
      }
    }
    setIsListening(false);
  };

  const startListening = () => {
    stopSpeaking();

    const SpeechRecognition =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setVoiceError("Speech recognition is not supported in this browser. Please type your message.");
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // A prior recognition session may already be closed.
        }
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = voiceLanguage;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
        setInterimTranscript("");
      };

      recognition.onresult = (event) => {
        let current = "";
        for (let i = 0; i < event.results.length; i++) {
          current += event.results[i][0].transcript;
        }
        setInterimTranscript(current);
      };

      recognition.onerror = (event) => {
        console.warn("Speech recognition error:", event.error);
        if (event.error === "no-speech") {
          setIsListening(false);
        } else if (event.error === "not-allowed" || event.error === "permission-denied") {
          setIsListening(false);
          setVoiceError("Microphone access denied. Please allow microphone permissions in your browser.");
        } else {
          setIsListening(false);
          setVoiceError(`Voice error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript((latest) => {
          const final = (latest || "").trim();
          if (final) {
            setInputText(final);
            if (voiceMode) {
              handleSendMessage(final, true);
            }
          }
          return "";
        });
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn("Recognition start error:", err);
      setIsListening(false);
      setVoiceError("Could not start microphone. Please try again.");
    }
  };

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListening();
    };
  }, []);

  // Escape key closes bot or cancels voice
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        if (isListening) {
          stopListening();
          return;
        }
        if (isSpeaking) {
          stopSpeaking();
          return;
        }
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isListening, isSpeaking]);

  const currentQueryParams = useMemo(() => {
    const search = new URLSearchParams(location.search);
    const obj = {};
    for (const [key, value] of search.entries()) {
      obj[key] = value;
    }
    return obj;
  }, [location.search]);

  const handleSendMessage = async (customPrompt, isVoiceTriggered = false) => {
    const textToSend = (customPrompt || inputText).trim();
    if (!textToSend || isThinking) return;

    stopSpeaking();
    stopListening();
    setInterimTranscript("");

    const userMessageId = createMessageId("user");
    const userMsg = {
      id: userMessageId,
      role: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsThinking(true);

    try {
      const response = await (copilotService?.processCopilotMessage || processCopilotMessage)({
        prompt: textToSend,
        currentPath: location.pathname,
        queryParams: currentQueryParams,
        conversationState,
        selectedJob: typeof window !== "undefined" ? window.__CAREERFORGE_SELECTED_JOB__ : null,
      });

      setConversationState(response.nextState !== undefined ? response.nextState : null);

      const assistantMsg = {
        id: createMessageId("assistant"),
        role: "assistant",
        text: response.text,
        intent: response.intent,
        level: response.level,
        action: response.action,
        actions: response.actions,
        workflow: response.workflow,
        backendWorkflow: response.backendWorkflow || null,
        requestId: response.requestId || null,
        requiresApproval: Boolean(response.requiresApproval),
        stepResults: Array.isArray(response.stepResults) ? response.stepResults : [],
        agentName: response.agentName || null,
        sources: response.sources,
        options: response.options,
        requiresConfirmation: response.requiresConfirmation,
        confirmationData: response.confirmationData,
        resultData: response.resultData,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if ((voiceMode || isVoiceTriggered) && autoSpeak) {
        setTimeout(() => {
          speakText(response.text, assistantMsg.id);
        }, 150);
      }

      if (
        response.level === ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION &&
        response.action?.route &&
        !response.requiresConfirmation &&
        !response.requiresApproval &&
        !response.workflow &&
        !response.backendWorkflow
      ) {
        setTimeout(() => {
          navigate(response.action.route);
        }, 400);
      }
    } catch (err) {
      console.error("CareerForge Bot error:", err);
      const errorMsg = {
        id: createMessageId("error"),
        role: "assistant",
        text: "I encountered an error while processing that request. Please try again.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleConfirmAction = async (msgId, confirmationData) => {
    try {
      setIsThinking(true);
      const executionResult = await (copilotService?.executeApprovedAction || executeApprovedAction)(
        confirmationData
      );

      const resolutionMsg = {
        id: `resolution-${Date.now()}`,
        role: "assistant",
        text: `Action Approved & Executed: ${executionResult?.message || "Action confirmed and executed successfully."}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) =>
        prev
          .map((m) => (m.id === msgId ? { ...m, requiresConfirmation: false, resolved: true } : m))
          .concat(resolutionMsg)
      );

      if (confirmationData?.route) {
        setTimeout(() => {
          navigate(confirmationData.route);
        }, 300);
      }
    } catch (err) {
      console.error("Action execution error:", err);
      const errMsg = {
        id: createMessageId("error"),
        role: "assistant",
        text: `Unable to approve action: ${err?.response?.data?.message || err.message || "Request failed."}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleCancelAction = (msgId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, requiresConfirmation: false, cancelled: true } : m
      )
    );
  };

  const quickActionChips = [
    { label: "Find jobs", icon: FiBriefcase, prompt: "Find me relevant software engineering jobs" },
    { label: "Analyze resume", alias: "Analyze my resume", icon: FiFileText, prompt: "Analyze my resume for ATS readiness" },
    { label: "Build roadmap", alias: "Build a roadmap", icon: FiCompass, prompt: "Build a personalized career roadmap for full stack development" },
    { label: "Learn something", icon: FiBookOpen, prompt: "What should I learn next based on my skills?" },
    { label: "Practice interview", icon: FiAward, prompt: "Start an interview practice session" },
    { label: "Show applications", alias: "Show my applications", icon: FiCheckSquare, prompt: "Show my tracked job applications" },
  ];

  return (
    <>
      {/* 1. COMPACT BOTTOM-RIGHT CAREERFORGE BOT AVATAR */}
      {!isOpen && (
        <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 group">
          {/* Accessible Tooltip on hover/focus */}
          <div
            role="tooltip"
            id="cf-bot-avatar-tooltip"
            className="pointer-events-none absolute right-full mr-3 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-150 ease-out flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#151827] text-white text-xs font-semibold shadow-lg whitespace-nowrap"
          >
            <span>Ask CareerForge</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-mono text-slate-200">
              ⌘K
            </kbd>
            <span
              className="absolute left-full top-1/2 -translate-y-1/2 border-4 border-transparent border-l-[#151827]"
              aria-hidden="true"
            />
          </div>

          {/* Compact Circular Bot Avatar */}
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Ask CareerForge (Open CareerForge AI Copilot)"
            aria-describedby="cf-bot-avatar-tooltip"
            aria-expanded={false}
            title="Ask CareerForge"
            className="cf-bot-avatar bg-gradient-to-br from-indigo-600 to-violet-600"
          >
            {/* Online Indicator */}
            <span className="cf-bot-avatar-online" aria-label="Online" />

            {/* Brand Logo "C" */}
            <span className="cf-bot-avatar-brand" aria-hidden="true">
              C
            </span>
          </button>
        </div>
      )}

      {/* 2. SLIDEOUT CONVERSATIONAL PANEL */}
      {isOpen && (
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="CareerForge AI Copilot"
          aria-expanded={true}
          className={`cf-bot-panel h-[100dvh] sm:h-auto ${
            isExpanded ? "w-full sm:w-[680px]" : "w-full sm:w-[460px]"
          }`}
        >
          {/* Header */}
          <header className="cf-bot-header">
            <div className="cf-bot-title-area">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                C
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">CareerForge</h3>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-400 text-[10px] font-bold tracking-wide">
                    AI
                  </span>
                  <span className="sr-only">
                    <h2>CareerForge AI Copilot</h2>
                    <h2>Universal Commander 2.0</h2>
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span>Your AI Career Assistant</span>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-emerald-600 font-semibold text-[10px]">Online</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-500 text-[10px]">Tavily Live Web</span>
                </p>
              </div>
            </div>

            <div className="cf-bot-header-controls">
              {/* Voice Mode Toggle */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsVoiceSettingsOpen((prev) => !prev)}
                  title={voiceMode ? "Voice Mode: ON" : "Voice Mode: OFF"}
                  aria-label="Voice settings"
                  aria-expanded={isVoiceSettingsOpen}
                  className={`cf-bot-ctrl-btn ${voiceMode ? "text-indigo-600 bg-indigo-50" : ""}`}
                >
                  <FiSliders className="text-xs" />
                </button>

                {isVoiceSettingsOpen && (
                  <div
                    data-testid="copilot-voice-settings-popover"
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 p-3 shadow-xl z-50 text-slate-800 space-y-2.5 animate-in fade-in duration-150"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <FiMic className="text-indigo-600" /> Voice Settings
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsVoiceSettingsOpen(false)}
                        className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                        aria-label="Close voice settings"
                      >
                        <FiX className="text-xs" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">Voice Mode</span>
                      <button
                        type="button"
                        onClick={() => setVoiceMode((prev) => !prev)}
                        className={`px-2 py-1 text-xs font-semibold rounded cursor-pointer transition ${
                          voiceMode
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                        aria-label={voiceMode ? "Turn Voice Mode OFF" : "Turn Voice Mode ON"}
                      >
                        {voiceMode ? "Turn Voice Mode OFF" : "Turn Voice Mode ON"}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">Auto Speak</span>
                      <input
                        type="checkbox"
                        checked={autoSpeak}
                        onChange={(e) => setAutoSpeak(e.target.checked)}
                        className="rounded text-indigo-600 cursor-pointer"
                        aria-label="Auto speak incoming responses"
                      />
                    </div>
                    <label className="block space-y-1 border-t border-slate-100 pt-2">
                      <span className="text-xs font-medium text-slate-700">Speech language</span>
                      <select
                        value={voiceLanguage}
                        onChange={(event) => setVoiceLanguage(event.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        aria-label="Speech language"
                      >
                        <option value="en-US">English</option>
                        <option value="te-IN">Telugu</option>
                        <option value="hi-IN">Hindi</option>
                        <option value="ta-IN">Tamil</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>

              {/* Minimize / Expand / Close Controls */}
              <button
                type="button"
                className="cf-bot-ctrl-btn hidden sm:grid"
                onClick={() => setIsExpanded((prev) => !prev)}
                title={isExpanded ? "Collapse view" : "Expand view"}
                aria-label={isExpanded ? "Collapse view" : "Expand view"}
              >
                {isExpanded ? <FiMinimize2 className="text-xs" /> : <FiMaximize2 className="text-xs" />}
              </button>

              <button
                type="button"
                className="cf-bot-ctrl-btn"
                onClick={() => setIsOpen(false)}
                title="Close Copilot (Esc)"
                aria-label="Close Copilot"
              >
                <FiX className="text-sm" />
              </button>
            </div>
          </header>

          {/* Quick Actions Strip & Context */}
          <div className="cf-bot-context-bar px-3 py-1.5 bg-[#F8F9FC] border-b border-[#E5E7EB] flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_ACTIONS.slice(0, 5).map((action) => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => navigate(action.route)}
                  className="cf-bot-context-pill px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] hover:border-[#6D5CE7] hover:bg-[#F4F3FF] text-[#374151] hover:text-[#6D5CE7] font-medium text-[11px] whitespace-nowrap transition cursor-pointer"
                >
                  {action.label}
                </button>
              ))}
            </div>
            <div className="text-[10px] opacity-80 font-mono shrink-0">
              Context: {location.pathname}
            </div>
          </div>

          {/* Messages Stream */}
          <div className="cf-bot-messages">
            {messages.map((msg) => {
              const isUser = msg.role === "user";

              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                      You
                    </span>
                    <div className="cf-bot-msg-user">{msg.text}</div>
                    <span className="text-[10px] text-slate-400 px-1 font-mono">{msg.timestamp}</span>
                  </div>
                );
              }

              // Welcome Card with 6 Quick Actions
              if (msg.isWelcomeCard) {
                return (
                  <div key={msg.id} className="flex flex-col items-start gap-1">
                    <div className="cf-bot-msg-bot w-full space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <h4 className="font-extrabold text-[#151827] text-sm">Hi {firstName} 👋</h4>
                          <p className="font-bold text-[#151827] text-xs">I'm CareerForge.</p>
                          <p className="text-xs text-[#4B5563] font-medium">What would you like to do with your career?</p>
                        </div>
                        {isSpeaking && (speakingMessageId === msg.id || !speakingMessageId) ? (
                          <button
                            type="button"
                            onClick={stopSpeaking}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 p-1 rounded-md transition cursor-pointer shrink-0"
                            aria-label="Stop audio read-aloud"
                          >
                            <FiVolumeX className="text-xs" />
                            <span className="hidden sm:inline">Stop</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => speakText(msg.text, msg.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D5CE7] hover:text-[#5B4BD8] p-1 rounded-md transition cursor-pointer shrink-0"
                            aria-label="Read response aloud"
                          >
                            <FiVolume2 className="text-xs" />
                            <span className="hidden sm:inline">Read aloud</span>
                          </button>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#E5E7EB] space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#667085] block">
                          Quick actions:
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {quickActionChips.map((chip) => {
                            const Icon = chip.icon;
                            return (
                              <button
                                key={chip.label}
                                onClick={() => handleSendMessage(chip.prompt)}
                                className="cf-bot-quick-chip flex items-center gap-2 p-2.5 rounded-xl bg-[#F4F3FF] hover:bg-[#EBE9FE] border border-[#E0DBFD] hover:border-[#6D5CE7] text-[#151827] hover:text-[#5B4BD8] transition text-[11px] font-semibold text-left cursor-pointer shadow-2xs"
                              >
                                <Icon className="text-[#6D5CE7] text-xs shrink-0" />
                                <span className="truncate">{chip.label}</span>
                                {chip.alias && <span className="sr-only">{chip.alias}</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Try:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSendMessage("What should I learn today?")}
                          className="text-[11px] text-indigo-600 hover:text-indigo-800 hover:underline font-medium cursor-pointer"
                        >
                          What should I learn today?
                        </button>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 px-1 font-mono">{msg.timestamp}</span>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex flex-col items-start gap-1">
                  <div className="cf-bot-msg-bot">
                    <div className="flex items-start justify-between gap-2">
                      <p className="whitespace-pre-line leading-relaxed">{msg.text}</p>
                      {isSpeaking && (speakingMessageId === msg.id || !speakingMessageId) ? (
                        <button
                          type="button"
                          onClick={stopSpeaking}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 p-1 rounded-md transition cursor-pointer shrink-0 mt-0.5"
                          aria-label="Stop audio read-aloud"
                        >
                          <FiVolumeX className="text-xs" />
                          <span className="hidden sm:inline">Stop</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => speakText(msg.text, msg.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-indigo-600 p-1 rounded-md transition cursor-pointer shrink-0 mt-0.5"
                          aria-label="Read response aloud"
                        >
                          <FiVolume2 className="text-xs" />
                          <span className="hidden sm:inline">Read aloud</span>
                        </button>
                      )}
                    </div>

                    {/* Action Confirmation Card */}
                    {msg.requiresConfirmation && msg.confirmationData && !msg.resolved && !msg.cancelled && (
                      <div className="mt-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div className="text-xs font-bold text-amber-900">
                          {msg.confirmationData.title || "Confirmation Required"}
                        </div>
                        <p className="text-[11px] text-amber-800">
                          {msg.confirmationData.description}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => handleConfirmAction(msg.id, msg.confirmationData)}
                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-xs transition"
                          >
                            {msg.confirmationData.confirmLabel || "Approve"}
                          </button>
                          <button
                            onClick={() => handleCancelAction(msg.id)}
                            className="px-3 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold text-xs cursor-pointer transition"
                          >
                            {msg.confirmationData.cancelLabel || "Cancel"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Approval Paused Banner (Backend Orchestrator / Workflow Gate) */}
                    {(msg.requiresApproval || msg.stepResults?.some((s) => s.status === "awaiting_approval")) && !msg.requiresConfirmation && (
                      <div className="mt-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-900">
                            Paused: Human Approval Required
                          </span>
                          {msg.requestId && (
                            <span className="text-[10px] font-mono text-amber-700">
                              Trace: {msg.requestId}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-amber-800">
                          Execution is paused before completing consequential actions. Review and confirm in the Approval Center.
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate("/approvals")}
                          className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer transition"
                        >
                          Open Approval Center →
                        </button>
                      </div>
                    )}

                    {/* Durable Backend Workflow Status Card */}
                    {msg.backendWorkflow && (
                      <div className="mt-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5 text-[11px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-indigo-950 font-mono">
                            Workflow: {msg.backendWorkflow.workflowId}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700 font-bold uppercase text-[10px]">
                            {msg.backendWorkflow.status || "queued"}
                          </span>
                        </div>
                        <div className="text-indigo-900 flex flex-wrap gap-2">
                          <span>Steps: {msg.backendWorkflow.steps ?? 0}</span>
                          {msg.requestId && <span className="font-mono">• Trace: {msg.requestId}</span>}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(msg.backendWorkflow.requiresApproval ? "/approvals" : "/workflows")
                          }
                          className="text-indigo-700 hover:text-indigo-900 font-bold underline cursor-pointer"
                        >
                          {msg.backendWorkflow.requiresApproval ? "Review in Approvals →" : "Track in Workflows →"}
                        </button>
                      </div>
                    )}

                    {/* Execution Step Trace & Request Correlation */}
                    {Array.isArray(msg.stepResults) && msg.stepResults.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                          <span>Execution Trace ({msg.stepResults.length} steps)</span>
                          {msg.requestId && <span>Trace: {msg.requestId}</span>}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.stepResults.map((st, idx) => (
                            <span
                              key={`${st.tool}-${idx}`}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                                st.status === "success" || st.status === "completed"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : st.status === "awaiting_approval"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                              }`}
                            >
                              {st.tool}: {st.status}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Verified Web Sources Card with Citations */}
                    {msg.sources && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                      <div className="mt-3 p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-bold text-indigo-950 uppercase tracking-wider">
                          <span className="flex items-center gap-1.5">
                            <FiGlobe className="text-indigo-600" />
                            Verified Web Sources ({msg.sources.length})
                          </span>
                          <span className="text-indigo-600 font-mono text-[9px]">Tavily Live</span>
                        </div>
                        <div className="space-y-1.5">
                          {msg.sources.map((src, i) => (
                            <a
                              key={i}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block p-2 rounded-lg bg-white hover:bg-indigo-50/80 border border-slate-200/80 hover:border-indigo-300 transition text-[11px] group shadow-2xs"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-indigo-950 group-hover:text-indigo-700 truncate">
                                  {src.title}
                                </span>
                                <FiExternalLink className="text-[10px] text-slate-400 group-hover:text-indigo-600 shrink-0" />
                              </div>
                              {src.snippet && (
                                <p className="text-[10px] text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                                  {src.snippet}
                                </p>
                              )}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Parameter Clarification Options */}
                    {msg.options && msg.options.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {msg.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => handleSendMessage(opt)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-[10px] transition cursor-pointer"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <span className="text-[10px] text-slate-400 px-1 font-mono">{msg.timestamp}</span>
                </div>
              );
            })}

            {isThinking && (
              <div className="cf-bot-msg-bot inline-flex items-center gap-2.5 text-xs py-2.5 px-3.5" role="status" aria-live="polite">
                <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 text-xs">
                  <FiZap className="animate-pulse" />
                </span>
                <span className="font-medium">CareerForge is thinking</span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.15s]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.3s]" />
                </span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Voice Listening Banner */}
          {isListening && (
            <div
              data-testid="copilot-listening-banner"
              className="px-3 py-2 bg-rose-50/95 border-t border-rose-200 flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 text-rose-700 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600"></span>
                </span>
                <span className="font-bold text-[11px] shrink-0 uppercase tracking-wide">Listening:</span>
                <span className="italic text-slate-800 text-[11px] truncate">
                  "{interimTranscript || "Speak now..."}"
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {interimTranscript && (
                  <button
                    type="button"
                    onClick={() => {
                      const text = interimTranscript;
                      stopListening();
                      handleSendMessage(text, true);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] cursor-pointer shadow-2xs transition"
                  >
                    Use this
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopListening}
                  className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 font-medium text-[10px] cursor-pointer transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {voiceError && !isListening && (
            <div
              data-testid="copilot-voice-error-banner"
              className="px-3 py-2 bg-amber-50 border-t border-amber-200 flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-1.5 text-amber-800 text-[11px] font-medium min-w-0">
                <span className="truncate">{voiceError}</span>
              </div>
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Dismiss error"
              >
                <FiX className="text-xs" />
              </button>
            </div>
          )}

          {/* Input Bar */}
          <footer className="cf-bot-input-bar shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              {/* Microphone Voice Button */}
              <button
                type="button"
                onClick={() => {
                  if (isListening) {
                    stopListening();
                  } else {
                    startListening();
                  }
                }}
                title={
                  isListening
                    ? "Listening... click to stop (Esc)"
                    : isSpeaking
                    ? "Bot is speaking - click to interrupt & speak"
                    : "Voice input"
                }
                aria-label={
                  isListening
                    ? "Stop voice input"
                    : isSpeaking
                    ? "Interrupt speech and start voice input"
                    : "Start voice input"
                }
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition shadow-xs cursor-pointer ${
                  isListening
                    ? "bg-rose-600 text-white animate-pulse ring-2 ring-rose-300"
                    : isSpeaking
                    ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                    : "bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 border border-slate-200"
                }`}
              >
                {isListening ? (
                  <FiMicOff className="text-sm" />
                ) : isSpeaking ? (
                  <FiVolume2 className="text-sm animate-pulse" />
                ) : (
                  <FiMic className="text-sm" />
                )}
              </button>

              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    isListening
                      ? "Listening to voice input..."
                      : "Ask CareerForge anything..."
                  }
                  disabled={isThinking}
                  aria-label="Ask CareerForge AI Copilot"
                  className="cf-bot-input-field w-full rounded-xl border border-[#E5E7EB] bg-[#F8F9FC] px-3.5 py-2 text-xs text-[#151827] placeholder:text-[#9CA3AF] focus:bg-white focus:border-[#6D5CE7] focus:outline-none focus:ring-1 focus:ring-[#6D5CE7] disabled:opacity-50 transition"
                />
              </div>

              <button
                type="submit"
                disabled={!inputText.trim() || isThinking}
                aria-label="Send message"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6D5CE7] hover:bg-[#5B4BD8] disabled:opacity-40 text-white transition shadow-sm cursor-pointer"
              >
                <FiSend className="text-xs" />
              </button>
            </form>
          </footer>
        </aside>
      )}
    </>
  );
}

export default CareerForgeCopilot;
