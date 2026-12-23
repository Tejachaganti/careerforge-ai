import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  FiCheck,
  FiClipboard,
  FiCornerUpLeft,
  FiCpu,
  FiThumbsDown,
  FiThumbsUp,
  FiVolume2,
} from "react-icons/fi";
import SourcesPanel from "./SourcesPanel";
import ResearchResultsCard from "./ResearchResultsCard";
import SkillComparisonCard from "./SkillComparisonCard";
import AutomationConfirmationCard from "./AutomationConfirmationCard";

function MessageItem({ message, onRegenerate, onSpeak }) {
  const [copied, setCopied] = useState(false);
  const user = message.role === "user";
  const time = message.createdAt
    ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(
        new Date(message.createdAt)
      )
    : "Now";

  const copy = async () => {
    await navigator.clipboard?.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  // Extract structured intelligence payloads
  const jobSearchStep = message.stepResults?.find((s) => s.tool === "job_search");
  const jobsData = jobSearchStep?.data;

  const matchStep = message.stepResults?.find((s) => s.tool === "job_matching");
  const matchData = message.comparison || matchStep?.data;

  const notificationStep = message.stepResults?.find((s) => s.tool === "notification_create");
  const createdNotif = notificationStep?.data?.notification;
  const notifications = message.notifications || (createdNotif ? [createdNotif] : null);

  const researchData = message.research;

  return (
    <article className={`new-ai-message ${user ? "is-user" : ""}`}>
      <div className="new-ai-avatar">{user ? "You" : <FiCpu />}</div>
      <div className="new-ai-message-body">
        <header>
          <b>{user ? "You" : "CareerForge AI"}</b>
          <time>{time}</time>
        </header>

        {/* Markdown Content */}
        <div className="new-ai-markdown">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>

        {/* Structured Visual Cards for Assistant */}
        {!user && (
          <>
            {/* 1. Navigation Action Confirmation Banners */}
            {Array.isArray(message.uiActions) && message.uiActions.length > 0 && (
              <div className="new-ai-ui-actions mt-3 space-y-1.5">
                {message.uiActions.map((action, idx) => {
                  if (action.type === "PAGE_OPEN") {
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 font-semibold"
                      >
                        <span className="text-base">🧭</span>
                        <span>
                          Navigated to{" "}
                          <b>{action.payload?.title || action.payload?.page || action.payload?.path}</b>
                        </span>
                      </div>
                    );
                  }
                  if (action.type === "NAV_HIDE") {
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 font-semibold"
                      >
                        <span className="text-base">👁️‍🗨️</span>
                        <span>
                          Sidebar updated: Hidden <b>{action.payload?.item}</b> from navigation
                        </span>
                      </div>
                    );
                  }
                  if (action.type === "NAV_SHOW") {
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold"
                      >
                        <span className="text-base">👁️</span>
                        <span>
                          Sidebar updated: Restored <b>{action.payload?.item}</b> to navigation
                        </span>
                      </div>
                    );
                  }
                  if (action.type === "NAV_REORDER") {
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-xs text-violet-900 font-semibold"
                      >
                        <span className="text-base">↕️</span>
                        <span>Sidebar navigation order updated</span>
                      </div>
                    );
                  }
                  if (action.type === "NAV_RESET") {
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 font-semibold"
                      >
                        <span className="text-base">🔄</span>
                        <span>Sidebar navigation reset to default layout</span>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            )}

            {/* 2. Research / Live Job Search Card */}
            <ResearchResultsCard research={researchData} jobsData={jobsData} />

            {/* 3. Skill Comparison Card */}
            <SkillComparisonCard matchData={matchData} />

            {/* 4. Automation Confirmation Card */}
            <AutomationConfirmationCard notifications={notifications} />
          </>
        )}

        {/* Message Actions */}
        <div className="new-ai-message-actions">
          <button onClick={copy} aria-label="Copy message" title="Copy message">
            {copied ? <FiCheck /> : <FiClipboard />}
          </button>
          {!user && (
            <>
              <button aria-label="Helpful" title="Helpful">
                <FiThumbsUp />
              </button>
              <button aria-label="Not helpful" title="Not helpful">
                <FiThumbsDown />
              </button>
              <button onClick={() => onSpeak(message.content)} aria-label="Read response aloud" title="Read aloud">
                <FiVolume2 />
              </button>
              <button onClick={onRegenerate} title="Regenerate response">
                <FiCornerUpLeft /> Regenerate
              </button>
            </>
          )}
        </div>

        {/* Sources Panel */}
        {!user && <SourcesPanel sources={message.sources} />}
      </div>
    </article>
  );
}

export default memo(MessageItem);
