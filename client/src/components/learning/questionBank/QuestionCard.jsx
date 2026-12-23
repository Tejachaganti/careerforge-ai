import { useState } from "react";
import {
  FiBookmark,
  FiCheck,
  FiX,
  FiCopy,
  FiEye,
  FiEyeOff,
  FiZap,
  FiEdit3,
} from "react-icons/fi";

export default function QuestionCard({
  question,
  mode = "study", // "study" | "practice"
  isBookmarked = false,
  onToggleBookmark,
  onRecordAttempt,
  initialAttempt = null,
}) {
  const [selectedOption, setSelectedOption] = useState(
    initialAttempt?.selectedOption ?? null
  );
  const [isSubmitted, setIsSubmitted] = useState(
    initialAttempt ? true : false
  );
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState(
    initialAttempt?.notes || ""
  );
  const [selfRating, setSelfRating] = useState(
    initialAttempt?.rating || null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedQuestion, setCopiedQuestion] = useState(false);

  const handleOptionSelect = (idx) => {
    if (mode === "practice" && isSubmitted) return;
    setSelectedOption(idx);
  };

  const handleMcqSubmit = () => {
    if (selectedOption === null) return;
    setIsSubmitted(true);
    const isCorrect = selectedOption === question.correctAnswer;
    if (onRecordAttempt) {
      onRecordAttempt(question.id, {
        type: "mcq",
        selectedOption,
        isCorrect,
        answeredAt: new Date().toISOString(),
      });
    }
  };

  const handleResetMcq = () => {
    setSelectedOption(null);
    setIsSubmitted(false);
  };

  const handleSelfRating = (rating) => {
    setSelfRating(rating);
    if (onRecordAttempt) {
      onRecordAttempt(question.id, {
        type: "descriptive",
        rating,
        notes: draftAnswer,
        revealedAnswer: true,
        answeredAt: new Date().toISOString(),
      });
    }
  };

  const handleCopyCode = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyQuestion = () => {
    navigator.clipboard?.writeText(question.question);
    setCopiedQuestion(true);
    setTimeout(() => setCopiedQuestion(false), 2000);
  };

  const getDifficultyBadge = (diff) => {
    const d = (diff || "Medium").toLowerCase();
    if (d === "easy") {
      return (
        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          Easy
        </span>
      );
    }
    if (d === "hard") {
      return (
        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-rose-50 text-rose-700 border border-rose-200">
          Hard
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
        Medium
      </span>
    );
  };

  return (
    <article
      data-testid="question-card"
      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-5 md:p-6 transition-all duration-200 shadow-xs text-slate-900"
    >
      {/* Top Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          {/* Question Type Badge */}
          <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            {question.type === "mcq" ? "Multiple Choice" : "Descriptive"}
          </span>

          {/* Difficulty Badge */}
          {getDifficultyBadge(question.difficulty)}

          {/* Topic Badge if available */}
          {question.topic && (
            <span className="hidden sm:inline-block px-2.5 py-0.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-full border border-slate-200">
              {question.topic}
            </span>
          )}

          {/* AI-Generated Badge */}
          {question.isAiGenerated && (
            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-700 border border-purple-200 flex items-center gap-1">
              <FiZap className="w-3 h-3 text-purple-600" /> AI-Generated
            </span>
          )}
        </div>

        {/* Action icons: Copy & Bookmark */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={handleCopyQuestion}
            title="Copy question text"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors text-xs flex items-center gap-1"
          >
            <FiCopy className="w-4 h-4" />
            {copiedQuestion && <span className="text-[10px] text-emerald-600 font-bold">Copied</span>}
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark && onToggleBookmark(question.id)}
            title={
              isBookmarked
                ? "Remove local browser bookmark"
                : "Bookmark in this browser"
            }
            className={`p-2 rounded-xl transition-colors ${
              isBookmarked
                ? "text-amber-600 bg-amber-50 border border-amber-300"
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            }`}
          >
            <FiBookmark className={`w-4 h-4 ${isBookmarked ? "fill-current text-amber-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Question Text */}
      <h3 className="text-base md:text-lg font-bold text-slate-900 mb-4 leading-relaxed">
        {question.question}
      </h3>

      {/* ========================================================================= */}
      {/* MULTIPLE CHOICE QUESTIONS (MCQ)                                            */}
      {/* ========================================================================= */}
      {question.type === "mcq" && (
        <div className="space-y-4">
          {/* MCQ Options */}
          <div className="space-y-2">
            {(question.options || []).map((option, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isCorrectOpt = idx === question.correctAnswer;
              const isSelected = selectedOption === idx;

              let optionClasses =
                "w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 text-sm ";

              if (mode === "study") {
                // In Study mode: show correct option directly
                if (isCorrectOpt) {
                  optionClasses +=
                    "bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold shadow-2xs";
                } else {
                  optionClasses +=
                    "bg-slate-50/60 border-slate-200 text-slate-600 opacity-90";
                }
              } else {
                // In Practice mode:
                if (!isSubmitted) {
                  if (isSelected) {
                    optionClasses +=
                      "bg-indigo-50 border-indigo-500 text-indigo-950 font-medium shadow-2xs cursor-pointer";
                  } else {
                    optionClasses +=
                      "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 cursor-pointer shadow-2xs";
                  }
                } else {
                  // After Practice Submit:
                  if (isCorrectOpt) {
                    optionClasses +=
                      "bg-emerald-50 border-emerald-400 text-emerald-950 font-bold shadow-2xs";
                  } else if (isSelected && !isCorrectOpt) {
                    optionClasses +=
                      "bg-rose-50 border-rose-300 text-rose-900 line-through opacity-90";
                  } else {
                    optionClasses +=
                      "bg-slate-50 border-slate-200 text-slate-400 opacity-60";
                  }
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleOptionSelect(idx)}
                  disabled={mode === "study" || isSubmitted}
                  className={optionClasses}
                >
                  <span
                    className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      mode === "study" && isCorrectOpt
                        ? "bg-emerald-600 text-white"
                        : isSelected
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {mode === "study" && isCorrectOpt ? (
                      <FiCheck className="w-3.5 h-3.5 text-white" />
                    ) : isSubmitted && isCorrectOpt ? (
                      <FiCheck className="w-3.5 h-3.5 text-white" />
                    ) : isSubmitted && isSelected && !isCorrectOpt ? (
                      <FiX className="w-3.5 h-3.5 text-white" />
                    ) : (
                      letter
                    )}
                  </span>
                  <div className="flex-1 leading-snug pt-0.5">
                    {option}
                  </div>
                  {mode === "study" && isCorrectOpt && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md ml-auto self-center">
                      Correct Answer
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Practice Mode Controls */}
          {mode === "practice" && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
              {!isSubmitted ? (
                <button
                  type="button"
                  onClick={handleMcqSubmit}
                  disabled={selectedOption === null}
                  className={`px-4 py-2 text-sm font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs ${
                    selectedOption !== null
                      ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                      : "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
                  }`}
                >
                  <FiCheck className="w-4 h-4" /> Check Answer
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-xl ${
                      selectedOption === question.correctAnswer
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200"
                    }`}
                  >
                    {selectedOption === question.correctAnswer ? (
                      <>
                        <FiCheck className="w-4 h-4 text-emerald-600" /> Correct!
                      </>
                    ) : (
                      <>
                        <FiX className="w-4 h-4 text-rose-600" /> Incorrect
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleResetMcq}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline decoration-slate-400 underline-offset-4"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Explanation Banner */}
          {(mode === "study" || (mode === "practice" && isSubmitted)) &&
            question.explanation && (
              <div className="mt-3 p-4 bg-slate-50 rounded-xl border border-slate-200 text-sm">
                <div className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <FiZap className="w-4 h-4 text-amber-500" /> Explanation
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {question.explanation}
                </p>
              </div>
            )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* DESCRIPTIVE QUESTIONS                                                      */}
      {/* ========================================================================= */}
      {question.type === "descriptive" && (
        <div className="space-y-4">
          {/* Practice Mode: Draft / Scratchpad Answer */}
          {mode === "practice" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1 font-bold text-slate-800">
                  <FiEdit3 className="w-3.5 h-3.5 text-indigo-600" />
                  Your Draft Answer / Notes
                </span>
                <span>(Stored locally in your browser)</span>
              </div>
              <textarea
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Formulate your answer or outline key points before revealing the model solution..."
                rows={3}
                className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRevealedAnswer(!revealedAnswer)}
                  className="px-3.5 py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  {revealedAnswer ? (
                    <>
                      <FiEyeOff className="w-3.5 h-3.5 text-slate-500" /> Hide Model Solution
                    </>
                  ) : (
                    <>
                      <FiEye className="w-3.5 h-3.5 text-indigo-600" /> Reveal Model Solution & Key Points
                    </>
                  )}
                </button>

                {revealedAnswer && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-500 font-medium mr-1">Self-rate:</span>
                    <button
                      type="button"
                      onClick={() => handleSelfRating("needs-revision")}
                      className={`px-2.5 py-1 text-xs rounded-lg border font-semibold transition-colors ${
                        selfRating === "needs-revision"
                          ? "bg-rose-100 text-rose-800 border-rose-300"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      Needs Revision
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelfRating("fair")}
                      className={`px-2.5 py-1 text-xs rounded-lg border font-semibold transition-colors ${
                        selfRating === "fair"
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      Fair
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelfRating("mastered")}
                      className={`px-2.5 py-1 text-xs rounded-lg border font-semibold transition-colors ${
                        selfRating === "mastered"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      Mastered
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Model Answer & Insights (Always shown in Study Mode; Revealed in Practice Mode) */}
          {(mode === "study" || revealedAnswer) && (
            <div className="space-y-4 pt-2">
              {/* Model Answer Box */}
              {question.modelAnswer && (
                <div className="p-4 bg-indigo-50/40 rounded-xl border border-indigo-200 text-sm">
                  <div className="font-bold text-indigo-900 mb-2 flex items-center gap-1.5">
                    <FiCheck className="w-4 h-4 text-indigo-600" /> Model Answer
                  </div>
                  <div className="text-slate-800 leading-relaxed whitespace-pre-line">
                    {question.modelAnswer}
                  </div>
                </div>
              )}

              {/* Detailed Explanation */}
              {question.detailedExplanation && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-sm">
                  <div className="font-bold text-slate-900 mb-1.5">
                    Technical In-Depth Breakdown
                  </div>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                    {question.detailedExplanation}
                  </p>
                </div>
              )}

              {/* Code Example if present */}
              {question.codeExample && question.codeExample.code && (
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shadow-xs">
                  <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono text-indigo-400 font-semibold">
                      {question.codeExample.language || "Code"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(question.codeExample.code)}
                      className="hover:text-slate-200 flex items-center gap-1 text-[11px]"
                    >
                      <FiCopy className="w-3.5 h-3.5" />
                      {copiedCode ? "Copied!" : "Copy"}
                    </button>
                  </div>
                  <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
                    <code>{question.codeExample.code}</code>
                  </pre>
                </div>
              )}

              {/* Key Points Bullet List */}
              {Array.isArray(question.keyPoints) && question.keyPoints.length > 0 && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-sm">
                  <div className="font-bold text-slate-800 mb-2 text-xs uppercase tracking-wider">
                    Key Interview Takeaways
                  </div>
                  <ul className="space-y-1.5">
                    {question.keyPoints.map((point, pIdx) => (
                      <li
                        key={pIdx}
                        className="flex items-start gap-2 text-slate-700 leading-relaxed text-sm"
                      >
                        <span className="text-indigo-600 mt-1 font-bold">•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Interview Tip Callout */}
              {question.interviewTip && (
                <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-sm flex items-start gap-2.5 text-amber-900">
                  <FiZap className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-950 text-xs uppercase tracking-wide mr-1.5">
                      Interview Pro-Tip:
                    </span>
                    <span className="text-amber-900 leading-relaxed">
                      {question.interviewTip}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

