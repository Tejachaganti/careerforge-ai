import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useVoiceCommand } from "../../hooks/useVoiceCommand";
import { routeCommand } from "../../services/commandRouter.service";
import { CommandFeedbackDrawer } from "./CommandFeedbackDrawer";
import {
  FiMic,
  FiMicOff,
  FiSend,
  FiZap,
  FiLoader,
} from "react-icons/fi";

const ALLOWLISTED_ROUTES = new Set([
  "/dashboard",
  "/ai-assistant",
  "/opportunities",
  "/resume-analyzer",
  "/resume-history",
  "/cover-letter",
  "/job-tracker",
  "/jobs",
  "/job-match-analyzer",
  "/career-roadmap",
  "/interview-prep",
  "/learning",
  "/youtube-learning",
  "/ai-tutor",
  "/practice",
  "/coding",
  "/skill-progress",
  "/skill-gap",
  "/communication",
  "/profile-analyzer",
  "/profile",
  "/analytics",
  "/command-center",
  "/automations",
  "/settings",
  "/approvals",
  "/agent-activity",
  "/agent-settings",
]);

const DEFAULT_SUGGESTIONS = [
  "What should I work on today?",
  "Find frontend jobs above 70% match",
  "Start a JavaScript practice session",
  "Prepare me for a React interview",
  "Improve my communication",
  "Show my weakest skills",
  "Prepare my application for this job",
  "What is blocking my readiness?",
  "Build me a learning plan for React",
];

export function UniversalCommandBar({ onCommandExecuted, className = "", hero = false }) {
  const navigate = useNavigate();
  const [inputText, setInputText] = useState("");
  const [executionState, setExecutionState] = useState({
    step: "idle", // 'idle' | 'understanding' | 'executing' | 'completed' | 'error'
    query: "",
    result: null,
  });
  const inputRef = useRef(null);
  const executeRef = useRef(null);

  const {
    isSupported: isVoiceSupported,
    status: voiceStatus,
    errorMessage: voiceError,
    startListening,
    stopListening,
    resetVoice,
    setExecutionState: setVoiceState,
  } = useVoiceCommand({
    onTranscriptChange: (text) => setInputText(text),
    onSpeechEnd: (finalText) => {
      if (executeRef.current) {
        executeRef.current(finalText);
      }
    },
  });

  const handleExecuteCommand = useCallback(
    async (commandToRun) => {
      const query = (commandToRun || inputText).trim();
      if (!query) return;

      if (commandToRun) {
        setInputText(commandToRun);
      }

      try {
        setVoiceState("executing");
        setExecutionState({
          step: "understanding",
          query,
          result: {
            statusMessage: "Understanding command and routing intent...",
          },
        });

        // Execute via canonical command router with progressive feedback
        const result = await routeCommand(query, {
          onProgress: ({ step, message }) => {
            setExecutionState((prev) => ({
              ...prev,
              step: step || prev.step,
              result: {
                ...prev.result,
                statusMessage: message || prev.result?.statusMessage,
              },
            }));
          },
        });

        setExecutionState({
          step: "completed",
          query,
          result,
        });
        setVoiceState("completed");

        // Automatically navigate if allowlisted PAGE_OPEN action returned
        if (result?.uiAction?.type === "PAGE_OPEN") {
          const targetPath = result.uiAction.payload?.path;
          if (targetPath && ALLOWLISTED_ROUTES.has(targetPath)) {
            setTimeout(() => {
              navigate(targetPath);
            }, 600);
          }
        }

        // Safely open external URL if validated EXTERNAL_PAGE_OPEN action returned
        if (result?.uiAction?.type === "EXTERNAL_PAGE_OPEN") {
          const targetUrl = result.uiAction.payload?.url;
          if (targetUrl) {
            try {
              const parsed = new URL(targetUrl);
              if (
                (parsed.protocol === "http:" || parsed.protocol === "https:") &&
                !parsed.hostname.includes("localhost") &&
                !parsed.hostname.startsWith("127.") &&
                !parsed.hostname.startsWith("169.254.")
              ) {
                setTimeout(() => {
                  window.open(targetUrl, "_blank", "noopener,noreferrer");
                }, 500);
              }
            } catch (err) {
              console.warn("Invalid external URL target:", err);
            }
          }
        }

        if (onCommandExecuted) {
          onCommandExecuted(result);
        }
      } catch (err) {
        console.error("Command execution error:", err);
        setExecutionState({
          step: "error",
          query,
          result: {
            title: "Execution Notice",
            statusMessage: "Could not execute command at this moment.",
            summary:
              err?.message || "Please check network connection and try again.",
          },
        });
        setVoiceState("idle");
      }
    },
    [inputText, onCommandExecuted, setVoiceState, navigate]
  );

  useEffect(() => {
    executeRef.current = handleExecuteCommand;
  }, [handleExecuteCommand]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (voiceStatus === "listening") {
      stopListening();
    }
    handleExecuteCommand(inputText);
  };

  const handleSuggestionClick = (suggestion) => {
    setInputText(suggestion);
    handleExecuteCommand(suggestion);
  };

  const isListening = voiceStatus === "listening";
  const isBusy = executionState.step === "understanding" || executionState.step === "executing";

  return (
    <div className={`w-full space-y-3 ${className}`}>
      {/* Central Circular AI Hero Orb */}
      {hero && (
        <div className="flex flex-col items-center justify-center pt-2 pb-4 text-center space-y-3">
          <button
            type="button"
            onClick={isListening ? stopListening : startListening}
            disabled={isBusy}
            className={`relative flex flex-col items-center justify-center rounded-full transition-all duration-300 cursor-pointer select-none group h-24 w-24 md:h-28 md:w-28 border-2 border-indigo-300/30 ${
              isListening
                ? "bg-gradient-to-tr from-rose-600 via-indigo-600 to-purple-600 shadow-2xl shadow-rose-500/30 ring-8 ring-rose-500/20 animate-pulse"
                : isBusy
                ? "bg-gradient-to-tr from-indigo-700 via-violet-700 to-blue-700 shadow-2xl shadow-indigo-500/30 ring-6 ring-indigo-400/30"
                : "bg-gradient-to-tr from-[#1e1b4b] via-[#312e81] to-[#4f46e5] shadow-2xl shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:scale-105"
            }`}
            title={isListening ? "Stop listening" : "Click to speak to CareerForge"}
          >
            <div className="absolute inset-1.5 rounded-full border border-white/10 pointer-events-none" />

            <span className="text-[10px] text-indigo-200 font-bold tracking-widest uppercase mb-0.5 leading-none">
              ✦
            </span>

            {isBusy ? (
              <FiLoader className="text-white text-2xl md:text-3xl animate-spin" />
            ) : isListening ? (
              <FiMicOff className="text-white text-2xl md:text-3xl" />
            ) : (
              <FiMic className="text-white text-2xl md:text-3xl transition-transform group-hover:scale-110" />
            )}
          </button>

          <div className="text-xs font-semibold">
            {isListening ? (
              <span className="text-rose-600 flex items-center justify-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                Listening... Speak naturally
              </span>
            ) : isBusy ? (
              <span className="text-indigo-600 flex items-center justify-center gap-1.5">
                <FiLoader className="text-xs animate-spin" />
                Thinking...
              </span>
            ) : (
              <span className="text-slate-500 font-medium">
                Speak or ask CareerForge
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Command Input Box */}
      <div className={`relative rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-sm backdrop-blur-md transition-all focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-100/60 ${hero ? "max-w-2xl mx-auto" : ""}`}>
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          {/* AI Icon */}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white text-sm">
            <FiZap />
          </div>

          {/* Natural Language Text Input */}
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isBusy}
            placeholder={
              isListening
                ? "Listening to your voice..."
                : "What do you want CareerForge to do? (Type or speak)"
            }
            className="w-full bg-transparent px-2 py-1.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none disabled:opacity-60"
          />

          {/* Voice Command Button */}
          {isVoiceSupported && (
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              disabled={isBusy}
              title={isListening ? "Stop listening" : "Speak a command"}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all cursor-pointer ${
                isListening
                  ? "bg-rose-500 text-white ring-4 ring-rose-100 animate-pulse"
                  : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
              }`}
            >
              {isListening ? <FiMicOff className="text-base" /> : <FiMic className="text-base" />}
            </button>
          )}

          {/* Submit Action Button */}
          <button
            type="submit"
            disabled={!inputText.trim() || isBusy}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-xs"
            title="Execute command"
          >
            {isBusy ? (
              <FiLoader className="text-sm animate-spin" />
            ) : (
              <FiSend className="text-sm ml-0.5" />
            )}
          </button>
        </form>

        {/* Live Voice Status Indicator Strip */}
        {isListening && (
          <div className="flex items-center justify-between px-3 pt-2 pb-1 text-xs border-t border-slate-100 mt-2">
            <div className="flex items-center gap-2 text-rose-600 font-semibold">
              <span className="flex h-2 w-2 rounded-full bg-rose-500 animate-ping" />
              <span>Listening... Speak naturally</span>
            </div>
            <button
              type="button"
              onClick={stopListening}
              className="text-slate-400 hover:text-slate-600 font-semibold cursor-pointer"
            >
              Done speaking →
            </button>
          </div>
        )}

        {voiceError && (
          <div className="px-3 pt-2 text-xs text-rose-600 font-medium">
            {voiceError}
          </div>
        )}
      </div>

      {/* Suggested Quick Action Chips */}
      <div className={`flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar ${hero ? "max-w-2xl mx-auto justify-center" : ""}`}>
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
          Suggestions:
        </span>
        {DEFAULT_SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => handleSuggestionClick(suggestion)}
            className="shrink-0 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 transition-colors cursor-pointer"
          >
            {suggestion}
          </button>
        ))}
      </div>

      {/* Progressive Command Feedback Drawer */}
      <div className={hero ? "max-w-2xl mx-auto w-full" : ""}>
        <CommandFeedbackDrawer
          executionState={executionState}
          onDismiss={() => {
            setExecutionState({ step: "idle", query: "", result: null });
            resetVoice();
          }}
        />
      </div>
    </div>
  );
}

export default UniversalCommandBar;
