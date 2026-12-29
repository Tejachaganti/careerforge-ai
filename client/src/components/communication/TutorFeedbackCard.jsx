import { useState } from "react";
import {
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiGlobe,
  FiMic,
  FiVolume2,
} from "react-icons/fi";
import { Badge } from "../ui/DesignSystem";

export default function TutorFeedbackCard({
  turn,
  supportLang,
  translationText,
  onSpeak,
  onPracticeSpeaking,
  onTranslate,
}) {
  const [expanded, setExpanded] = useState(false);
  const correction = turn?.correction;
  if (!correction) return null;

  const detailsList = Array.isArray(correction.corrections) ? correction.corrections : [];
  const hasBreakdown =
    detailsList.length > 0 || Boolean(correction.learningTip || correction.correctedTranslation);

  return (
    <div className="w-full max-w-[90%] sm:max-w-[80%] mt-2 rounded-2xl bg-amber-50/80 border border-amber-200/90 p-4 space-y-2.5 text-xs text-slate-800 shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-amber-200/70">
        <span className="font-bold text-amber-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <FiCheckCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          Sentence Feedback
        </span>
        <div className="flex items-center gap-2">
          {detailsList.length > 0 && (
            <Badge tone="amber" size="xs">
              {detailsList.length} fix{detailsList.length > 1 ? "es" : ""}
            </Badge>
          )}
          <span className="text-[11px] text-amber-700 font-medium">
            Communication Tip
          </span>
        </div>
      </div>

      <div className="grid gap-1.5">
        <div>
          <span className="font-semibold text-slate-500">Your sentence: </span>
          <span className="text-slate-700 line-through">
            &quot;{correction.originalSentence}&quot;
          </span>
        </div>

        <div>
          <span className="font-bold text-emerald-800">Better: </span>
          <span className="font-bold text-emerald-950">
            &quot;{correction.correctedSentence}&quot;
          </span>
        </div>

        {correction.correctedTranslation && supportLang?.code !== "en" && (
          <div className="text-[11px] text-indigo-900 bg-indigo-50/60 px-2.5 py-1.5 rounded-lg border border-indigo-200/60">
            <span className="font-bold">{supportLang.name} ({supportLang.nativeName}): </span>
            <span>{correction.correctedTranslation}</span>
          </div>
        )}

        {correction.why && (
          <div>
            <span className="font-semibold text-amber-800">Why? </span>
            <span className="text-slate-700">{correction.why}</span>
          </div>
        )}

        {correction.naturalSentence &&
          correction.naturalSentence !== correction.correctedSentence && (
            <div>
              <span className="font-semibold text-indigo-700">Natural version: </span>
              <span className="text-slate-800 font-medium">
                &quot;{correction.naturalSentence}&quot;
              </span>
            </div>
          )}
      </div>

      {/* Expandable Mistake Breakdown (keeps conversation uncluttered) */}
      {hasBreakdown && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 hover:text-amber-700 cursor-pointer"
          >
            {expanded ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
            {expanded ? "Hide Mistake Details" : "Mistake Explanation & Examples"}
          </button>

          {expanded && (
            <div className="mt-2 space-y-2 pt-2 border-t border-amber-200/60">
              {detailsList.map((item, idx) => (
                <div
                  key={`${item.originalPhrase}-${idx}`}
                  className="rounded-xl bg-white/80 border border-amber-200/70 p-2.5 space-y-1 text-[11px]"
                >
                  {(item.originalPhrase || item.correctedPhrase) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.originalPhrase && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 line-through font-medium">
                          {item.originalPhrase}
                        </span>
                      )}
                      <span>→</span>
                      {item.correctedPhrase && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 font-bold">
                          {item.correctedPhrase}
                        </span>
                      )}
                      {item.category && (
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold ml-auto">
                          {item.category.replace("_", " ")}
                        </span>
                      )}
                    </div>
                  )}
                  {item.whyIncorrect && (
                    <p className="text-slate-700">
                      <strong className="text-slate-900">Why:</strong> {item.whyIncorrect}
                    </p>
                  )}
                  {item.grammarExplanation && (
                    <p className="text-slate-700">
                      <strong className="text-indigo-800">Rule:</strong> {item.grammarExplanation}
                    </p>
                  )}
                  {item.example && (
                    <p className="text-emerald-900 font-medium">
                      <strong>Example:</strong> &quot;{item.example}&quot;
                    </p>
                  )}
                  {item.explanationTranslation && supportLang?.code !== "en" && (
                    <p className="text-indigo-900">
                      <strong>{supportLang.name}:</strong> {item.explanationTranslation}
                    </p>
                  )}
                </div>
              ))}

              {correction.learningTip && (
                <div className="text-[11px] text-slate-700 bg-slate-50 rounded-lg p-2 border border-slate-200/70">
                  <strong className="text-slate-900">Tip:</strong> {correction.learningTip}
                  {correction.learningTipTranslation && supportLang?.code !== "en" && (
                    <span className="block text-indigo-800 mt-0.5">
                      <strong>{supportLang.name}:</strong> {correction.learningTipTranslation}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Correction Actions */}
      <div className="pt-1.5 border-t border-amber-200/60 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onSpeak(correction.naturalSentence || correction.correctedSentence)}
          className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
        >
          <FiVolume2 className="w-3 h-3" />
          Listen
        </button>

        <button
          type="button"
          onClick={() => onPracticeSpeaking(correction.naturalSentence || correction.correctedSentence)}
          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
        >
          <FiMic className="w-3 h-3" />
          Practice Speaking
        </button>

        <button
          type="button"
          onClick={() =>
            onTranslate(
              `corr-${turn.id}`,
              correction.naturalSentence || correction.correctedSentence
            )
          }
          className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <FiGlobe className="w-3 h-3" />
          {translationText ? "Hide Translation" : "Translate"}
        </button>
      </div>

      {translationText && (
        <div className="pt-1 text-[11px] text-amber-950 font-medium">
          <span className="font-bold">{supportLang?.name}:</span> {translationText}
        </div>
      )}
    </div>
  );
}
