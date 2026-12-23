import { useEffect, useRef } from "react";
import {
  FiMic,
  FiPaperclip,
  FiSend,
  FiTrash2,
  FiCompass,
  FiSearch,
  FiClock,
} from "react-icons/fi";

const quickActions = [
  { label: "🧭 Navigate", query: "Navigate to job tracker", icon: FiCompass },
  { label: "🔍 Research Careers", query: "Find current AI internships in India", icon: FiSearch },
  { label: "⏰ Create Reminder", query: "Remind me every Monday to check new AI jobs", icon: FiClock },
];

const standardPrompts = [
  "Review Resume",
  "Interview Prep",
  "Career Roadmap",
  "Skill Gap",
  "LinkedIn Review",
];

export default function AssistantComposer({
  value,
  onChange,
  onSend,
  loading,
  uploading,
  onVoice,
  onAttachment,
  onClear,
}) {
  const textareaRef = useRef(null);
  const draft = typeof value === "string" ? value : "";

  useEffect(() => {
    const element = textareaRef.current;
    if (element) {
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
    }
  }, [draft]);

  return (
    <footer className="new-ai-composer">
      {/* Quick Actions & Prompt Chips */}
      <div className="new-ai-prompt-row flex items-center gap-1.5 overflow-x-auto pb-1">
        {quickActions.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={() => onChange(action.query)}
            className="inline-flex items-center gap-1 font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200/80 rounded-full px-2.5 py-1 text-xs transition-colors shrink-0 cursor-pointer"
          >
            <span>{action.label}</span>
          </button>
        ))}

        {standardPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onChange(prompt)}
            className="text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-full px-2.5 py-1 transition-colors shrink-0 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Row */}
      <div>
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              onSend();
            }
          }}
          placeholder="Ask CareerForge AI anything, e.g. 'Find AI jobs in India' or 'Remind me every Monday'…"
          aria-label="Message CareerForge AI"
        />

        <button onClick={onAttachment} title="Attach resume" aria-label="Attach resume" type="button">
          <FiPaperclip />
        </button>
        <button onClick={onVoice} title="Voice mode" aria-label="Voice mode" type="button">
          <FiMic />
        </button>
        <button onClick={onClear} title="Clear current chat" aria-label="Clear current chat" type="button">
          <FiTrash2 />
        </button>
        <button
          onClick={onSend}
          disabled={loading || uploading || !draft.trim()}
          aria-label="Send message"
          type="button"
        >
          <FiSend />
        </button>
      </div>

      <small>Enter to send · Shift + Enter for a new line</small>
    </footer>
  );
}
