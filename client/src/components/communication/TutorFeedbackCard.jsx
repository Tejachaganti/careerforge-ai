import { useState } from "react"
import {
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiGlobe,
  FiMic,
  FiVolume2,
} from "react-icons/fi"

export default function TutorFeedbackCard({
  turn,
  supportLang,
  translationText,
  onSpeak,
  onPracticeSpeaking,
  onTranslate,
}) {
  const [expanded, setExpanded] = useState(false)
  const correction = turn?.correction
  if (!correction) return null

  const detailsList = Array.isArray(correction.corrections) ? correction.corrections : []
  const hasBreakdown =
    detailsList.length > 0 || Boolean(correction.learningTip || correction.correctedTranslation)

  return (
    <div className="mt-2 w-full max-w-[90%] space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-slate-800 shadow-sm sm:max-w-[80%]">
      <div className="flex items-center justify-between gap-2 border-b border-amber-200/70 pb-1.5">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
          <FiCheckCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          Sentence Feedback
        </span>
        <div className="flex items-center gap-2">
          {detailsList.length > 0 && (
            <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
              {detailsList.length} fix{detailsList.length > 1 ? "es" : ""}
            </span>
          )}
          <span className="text-[11px] font-medium text-amber-700">Communication Tip</span>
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
          <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 py-1.5 text-[11px] text-sky-900">
            <span className="font-bold">
              {supportLang.name} ({supportLang.nativeName}):{" "}
            </span>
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
              <span className="font-semibold text-sky-700">Natural version: </span>
              <span className="font-medium text-slate-800">
                &quot;{correction.naturalSentence}&quot;
              </span>
            </div>
          )}
      </div>

      {hasBreakdown && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 hover:text-amber-700"
          >
            {expanded ? (
              <FiChevronUp className="h-3.5 w-3.5" />
            ) : (
              <FiChevronDown className="h-3.5 w-3.5" />
            )}
            {expanded ? "Hide Mistake Details" : "Mistake Explanation & Examples"}
          </button>

          {expanded && (
            <div className="mt-2 space-y-2 border-t border-amber-200/60 pt-2">
              {detailsList.map((item, idx) => (
                <div
                  key={`${item.originalPhrase}-${idx}`}
                  className="space-y-1 rounded-xl border border-amber-200/70 bg-white/90 p-2.5 text-[11px]"
                >
                  {(item.originalPhrase || item.correctedPhrase) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.originalPhrase && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 font-medium text-rose-800 line-through">
                          {item.originalPhrase}
                        </span>
                      )}
                      <span>→</span>
                      {item.correctedPhrase && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-900">
                          {item.correctedPhrase}
                        </span>
                      )}
                      {item.category && (
                        <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-slate-500">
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
                      <strong className="text-sky-800">Rule:</strong> {item.grammarExplanation}
                    </p>
                  )}
                  {item.example && (
                    <p className="font-medium text-emerald-900">
                      <strong>Example:</strong> &quot;{item.example}&quot;
                    </p>
                  )}
                  {item.explanationTranslation && supportLang?.code !== "en" && (
                    <p className="text-sky-900">
                      <strong>{supportLang.name}:</strong> {item.explanationTranslation}
                    </p>
                  )}
                </div>
              ))}

              {correction.learningTip && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-700">
                  <strong className="text-slate-900">Tip:</strong> {correction.learningTip}
                  {correction.learningTipTranslation && supportLang?.code !== "en" && (
                    <span className="mt-0.5 block text-sky-800">
                      <strong>{supportLang.name}:</strong> {correction.learningTipTranslation}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-amber-200/60 pt-1.5">
        <button
          type="button"
          onClick={() => onSpeak(correction.naturalSentence || correction.correctedSentence)}
          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900"
        >
          <FiVolume2 className="h-3 w-3" />
          Listen
        </button>

        <button
          type="button"
          onClick={() =>
            onPracticeSpeaking(correction.naturalSentence || correction.correctedSentence)
          }
          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900"
        >
          <FiMic className="h-3 w-3" />
          Practice Speaking
        </button>

        <button
          type="button"
          onClick={() =>
            onTranslate(
              `corr-${turn.id}`,
              correction.naturalSentence || correction.correctedSentence,
            )
          }
          className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900"
        >
          <FiGlobe className="h-3 w-3" />
          {translationText ? "Hide Translation" : "Translate"}
        </button>
      </div>

      {translationText && (
        <div className="pt-1 text-[11px] font-medium text-amber-950">
          <span className="font-bold">{supportLang?.name}:</span> {translationText}
        </div>
      )}
    </div>
  )
}
