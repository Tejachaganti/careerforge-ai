import { useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  FiBookmark,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiCode,
  FiCopy,
  FiExternalLink,
  FiGlobe,
  FiZap,
} from "react-icons/fi";
import { Badge, Button } from "../ui/DesignSystem";
import VisualKnowledgeExplorer from "./VisualKnowledgeExplorer";
import { getSafeExternalUrl } from "../../utils/safeExternalUrl";

function CodeBlock({ className = "", children, onSaveSnippet }) {
  const [copied, setCopied] = useState(false);
  const code = String(children || "").replace(/\n$/, "");
  const langMatch = /language-([a-z0-9_-]+)/i.exec(className || "");
  const language = langMatch ? langMatch[1] : "";
  const isBlock = Boolean(language) || code.includes("\n");

  if (!isBlock) {
    return (
      <code className="px-1.5 py-0.5 rounded bg-slate-800 text-violet-200 font-mono text-[12px]">
        {code}
      </code>
    );
  }

  return (
    <div className="my-3 rounded-xl border border-slate-700/80 bg-[#0b0e14] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#151a24] border-b border-slate-800 text-[11px] text-slate-300">
        <span className="font-mono font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
          <FiCode /> {language || "code"}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(code).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {copied ? <FiCheck className="text-emerald-400" /> : <FiCopy />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          {onSaveSnippet && (
            <button
              type="button"
              onClick={() => onSaveSnippet({ code, language })}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-600/20 hover:bg-violet-600/35 text-violet-200 border border-violet-500/30 cursor-pointer"
            >
              <FiBookmark /> Save Snippet
            </button>
          )}
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono text-slate-100 leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function splitMarkdownTables(markdown = "") {
  const lines = String(markdown || "").split(/\r?\n/);
  const blocks = [];
  let mdBuf = [];
  let inFence = false;

  const flushMd = () => {
    const joined = mdBuf.join("\n");
    if (joined.trim()) blocks.push({ type: "markdown", content: joined });
    mdBuf = [];
  };

  const parseRow = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      mdBuf.push(line);
      i += 1;
      continue;
    }

    if (
      !inFence &&
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const headers = parseRow(line);
      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].includes("|") && lines[j].trim().length > 0 && !/^\s*```/.test(lines[j])) {
        rows.push(parseRow(lines[j]));
        j += 1;
      }
      if (headers.length >= 2 && rows.length >= 1) {
        flushMd();
        blocks.push({ type: "table", headers, rows });
        i = j;
        continue;
      }
    }

    mdBuf.push(line);
    i += 1;
  }

  flushMd();
  return blocks;
}

export default function DynamicLessonBlock({
  message,
  topic,
  onFollowUp,
  onSaveToLibrary,
  onSaveSnippet,
  onSaveVisual,
  onRunActivity,
}) {
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const meta = message?.metadata || {};
  const sections = meta.lessonSections;
  const diagram = meta.diagram;
  const resources = Array.isArray(meta.externalResources) ? meta.externalResources : [];
  const followUps = Array.isArray(meta.followUpSuggestions) ? meta.followUpSuggestions : [];
  const contentBlocks = splitMarkdownTables(message?.content || "");

  return (
    <div className="space-y-4">
      {/* Main AI Answer */}
      <div className="prose prose-invert prose-sm max-w-none text-slate-200 leading-relaxed break-words space-y-2.5">
        {contentBlocks.map((block, blockIdx) =>
          block.type === "table" ? (
            <div key={blockIdx} className="my-3 overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr>
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="bg-[#151a24] px-3 py-2 font-bold text-slate-100 border-b border-slate-800"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#141923]/60">
                      {block.headers.map((_, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-slate-300 border-b border-slate-800/70">
                          {row[cIdx] || ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ReactMarkdown
              key={blockIdx}
              components={{
                code: ({ className, children }) => (
                  <CodeBlock className={className} onSaveSnippet={onSaveSnippet}>
                    {children}
                  </CodeBlock>
                ),
              }}
            >
              {block.content}
            </ReactMarkdown>
          )
        )}
      </div>

      {/* Collapsible Structured Lesson Breakdown (only when lesson depth generated) */}
      {sections && (
        <div className="rounded-xl border border-slate-800 bg-[#141923] overflow-hidden">
          <button
            type="button"
            onClick={() => setSectionsOpen((prev) => !prev)}
            aria-expanded={sectionsOpen}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-violet-200 hover:bg-slate-800/50 cursor-pointer"
          >
            <span>Structured Lesson Outline (Objectives, Examples, Pitfalls & Summary)</span>
            {sectionsOpen ? <FiChevronUp /> : <FiChevronDown />}
          </button>

          {sectionsOpen && (
            <div className="p-4 pt-2 space-y-3 border-t border-slate-800 text-xs text-slate-300">
              {Array.isArray(sections.learningObjectives) && sections.learningObjectives.length > 0 && (
                <div>
                  <h5 className="font-bold text-slate-100 uppercase tracking-wider text-[10px] mb-1">
                    Learning Objectives
                  </h5>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {sections.learningObjectives.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(sections.stepByStepExplanation) && sections.stepByStepExplanation.length > 0 && (
                <div>
                  <h5 className="font-bold text-slate-100 uppercase tracking-wider text-[10px] mb-1">
                    Step-by-Step Breakdown
                  </h5>
                  <ol className="list-decimal pl-5 space-y-1">
                    {sections.stepByStepExplanation.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>
              )}

              {Array.isArray(sections.commonMistakes) && sections.commonMistakes.length > 0 && (
                <div className="rounded-lg bg-rose-950/30 border border-rose-500/30 p-2.5">
                  <h5 className="font-bold text-rose-200 uppercase tracking-wider text-[10px] mb-1">
                    Common Mistakes to Avoid
                  </h5>
                  <ul className="list-disc pl-4 space-y-0.5 text-rose-100">
                    {sections.commonMistakes.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {sections.summaryAndNextStep && (
                <div className="rounded-lg bg-indigo-950/40 border border-indigo-500/30 p-2.5 text-indigo-100">
                  <strong className="text-indigo-200 block text-[10px] uppercase tracking-wider mb-0.5">
                    Summary & Next Recommendation
                  </strong>
                  <span>{sections.summaryAndNextStep}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Visual Knowledge Explorer inside the Tutor Stream */}
      {diagram && (
        <VisualKnowledgeExplorer
          diagram={diagram}
          compact
          onSelectNodeTopic={(nodeLabel) =>
            onFollowUp?.(`Explain "${nodeLabel}" in detail within ${topic}`)
          }
          onSaveDiagram={(diag) => onSaveVisual?.(diag)}
        />
      )}

      {/* Separated Verified External Resources */}
      {resources.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0e1118] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <FiGlobe /> External Verified References (Not AI-Generated)
            </span>
            <Badge tone="indigo" size="xs">
              Verified Public Links
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {resources.map((res, idx) => {
              const safeHref = getSafeExternalUrl(res.url);
              return safeHref ? (
                <a
                  key={`${safeHref}-${idx}`}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-slate-800 bg-[#141923] hover:border-sky-500/50 p-2.5 flex items-start justify-between gap-2 transition"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-100 block truncate">
                      {res.title}
                    </span>
                    <span className="text-[10px] text-sky-300 font-semibold">
                      {res.provider} · {res.sourceKind === "external_live" ? "Live Search" : "Official Docs"}
                    </span>
                    {res.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                        {res.description}
                      </p>
                    )}
                  </div>
                  <FiExternalLink className="text-slate-400 shrink-0 mt-0.5 text-xs" />
                </a>
              ) : null;
            })}
          </div>
        </div>
      )}

      {/* Action Bar: Save to Library, Interactive Check, Follow-ups */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {onSaveToLibrary && (
          <Button
            variant="outline"
            size="xs"
            className="!border-slate-700 !text-slate-200 hover:!bg-slate-800"
            onClick={() => onSaveToLibrary(message)}
          >
            <FiBookmark className="mr-1" /> Save to Library
          </Button>
        )}
        {onRunActivity && (
          <>
            <Button
              variant="outline"
              size="xs"
              className="!border-violet-500/40 !text-violet-200 hover:!bg-violet-950/60"
              onClick={() => onRunActivity("quiz")}
            >
              <FiZap className="mr-1" /> Knowledge Check
            </Button>
            <Button
              variant="outline"
              size="xs"
              className="!border-slate-700 !text-slate-200 hover:!bg-slate-800"
              onClick={() => onRunActivity("coding")}
            >
              <FiCode className="mr-1" /> Hands-on Exercise
            </Button>
          </>
        )}
      </div>

      {followUps.length > 0 && onFollowUp && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {followUps.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onFollowUp(q)}
              className="text-[11px] px-2.5 py-1 rounded-full border border-slate-700 bg-[#141923] hover:border-violet-400 text-slate-300 hover:text-white transition cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
