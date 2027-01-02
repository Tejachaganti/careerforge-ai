import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FiAlertCircle,
  FiCheck,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiChevronUp,
  FiClock,
  FiGrid,
  FiLogOut,
  FiRotateCcw,
  FiZap,
} from "react-icons/fi";
import {
  formatDurationElapsed,
  formatTimeRemaining,
} from "../../services/practiceCenter";

export default function ActiveAssessmentWorkspace({
  activeSession,
  sessionTitle,
  sessionResult,
  currentQIndex,
  answersByQuestion,
  liveFeedbackByQuestion,
  checkingAnswer,
  isSubmitting,
  timeRemainingSeconds,
  submitConfirmOpen,
  setSubmitConfirmOpen,
  answeredCount,
  unansweredCount,
  weakTopics,
  buildStructuredExplanation,
  onSelectOption,
  onCheckAnswer,
  onJumpToQuestion,
  onPrevQuestion,
  onNextQuestion,
  onPromptSubmit,
  onFinalSubmit,
  onCloseTest,
  onRetakeSession,
  onStartRecommendedNext,
}) {
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const questionScrollRef = useRef(null);
  const questionHeadingRef = useRef(null);
  const resultsScrollRef = useRef(null);

  const questions = activeSession?.questions || [];
  const totalCount = questions.length;
  const currentQ = questions[currentQIndex];
  const currentQId = currentQ?.questionId || `q_${currentQIndex + 1}`;
  const currentSelectedOption = currentQ ? answersByQuestion[currentQId] : null;
  const liveFeedback = currentQ ? liveFeedbackByQuestion[currentQId] : null;
  const activeDifficulty =
    currentQ?.difficulty ||
    activeSession?.currentDifficulty ||
    activeSession?.difficulty ||
    "medium";

  useEffect(() => {
    if (sessionResult) {
      if (resultsScrollRef.current) resultsScrollRef.current.scrollTop = 0;
      return;
    }
    if (questionScrollRef.current) questionScrollRef.current.scrollTop = 0;
    if (questionHeadingRef.current) {
      questionHeadingRef.current.focus({ preventScroll: true });
    }
  }, [currentQIndex, sessionResult]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const handleRequestExit = () => {
    if (sessionResult) {
      onCloseTest();
      return;
    }
    setExitConfirmOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (submitConfirmOpen) {
        setSubmitConfirmOpen(false);
        return;
      }
      if (exitConfirmOpen) {
        setExitConfirmOpen(false);
        return;
      }
      if (sessionResult) {
        onCloseTest();
      } else {
        setExitConfirmOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    submitConfirmOpen,
    exitConfirmOpen,
    sessionResult,
    onCloseTest,
    setSubmitConfirmOpen,
  ]);

  const handleOptionKeyDown = (e, optionIdx) => {
    const opts = currentQ?.options || [];
    if (!opts.length) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectOption(opts[optionIdx]);
    } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      const nextIdx = (optionIdx + 1) % opts.length;
      onSelectOption(opts[nextIdx]);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      const prevIdx = (optionIdx - 1 + opts.length) % opts.length;
      onSelectOption(opts[prevIdx]);
    }
  };

  const progressPct = totalCount
    ? Math.round(((currentQIndex + 1) / totalCount) * 100)
    : 0;

  const content = (
    <div
      role="region"
      aria-label="Active Practice Assessment"
      className="fixed inset-0 z-[100] flex flex-col bg-slate-50 text-slate-900 overflow-hidden"
    >
      {/* Top Assessment Header Bar */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-3 sm:px-6 py-3 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {sessionTitle || `${activeSession.topic} Assessment`}
              </h1>
              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-sky-700">
                {activeSession.type?.replace("_", " ")}
              </span>
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-amber-800">
                {activeDifficulty}
              </span>
              {activeSession.adaptiveMode && (
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Adaptive
                </span>
              )}
            </div>
            {!sessionResult && (
              <p className="text-xs text-slate-500">
                Question {currentQIndex + 1} of {totalCount} ·{" "}
                <span className="text-sky-700 font-semibold">
                  {answeredCount} of {totalCount} Answered
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {!sessionResult && timeRemainingSeconds !== null && (
              <div
                aria-live="off"
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-xs sm:text-sm font-bold border ${
                  timeRemainingSeconds < 60
                    ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                <FiClock className="shrink-0" />
                <span>{formatTimeRemaining(timeRemainingSeconds)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleRequestExit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <FiLogOut />
              <span>{sessionResult ? "Return" : "Exit"}</span>
            </button>
          </div>
        </div>

        {!sessionResult && (
          <div className="max-w-7xl mx-auto mt-2.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-600 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      {sessionResult ? (
        <main
          ref={resultsScrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6"
        >
          <div className="max-w-4xl mx-auto space-y-6 pb-8">
            {/* Score Summary Header */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600">
                  Assessment Completed
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  Score: {sessionResult.score ?? 0}% (
                  {sessionResult.correctAnswers ?? 0}/
                  {sessionResult.totalQuestions} Correct)
                </h2>
                <p className="text-xs text-slate-500">
                  Accuracy:{" "}
                  <strong className="text-emerald-700">
                    {sessionResult.accuracy ?? 0}%
                  </strong>{" "}
                  · Time Spent:{" "}
                  <strong className="text-slate-700">
                    {formatDurationElapsed(sessionResult.totalTimeSeconds || 0)}
                  </strong>
                  {sessionResult.recommendedDifficulty && (
                    <>
                      {" "}
                      · Recommended Next Difficulty:{" "}
                      <strong className="text-sky-700 capitalize">
                        {sessionResult.recommendedDifficulty}
                      </strong>
                    </>
                  )}
                </p>
              </div>
              <span
                className={`inline-flex items-center self-start sm:self-center rounded-full border px-3 py-1 text-xs font-semibold ${
                  (sessionResult.score || 0) >= 80
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : (sessionResult.score || 0) >= 50
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                {(sessionResult.score || 0) >= 80
                  ? "Strong Mastery"
                  : (sessionResult.score || 0) >= 50
                  ? "Developing Competency"
                  : "Focused Practice Needed"}
              </span>
            </div>

            {/* Adaptive Next Step Recommendation */}
            {sessionResult.adaptation?.reason && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-700">
                    <FiZap />
                    <span>Adaptive Recommendation Summary</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {sessionResult.adaptation.reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onStartRecommendedNext}
                  className="shrink-0 inline-flex items-center justify-center rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition cursor-pointer"
                >
                  Start Recommended Next
                </button>
              </div>
            )}

            {/* Weak Topics */}
            {weakTopics.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <FiAlertCircle className="text-amber-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Identified Weak Concepts & Topics
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {weakTopics.map((item) => (
                    <div
                      key={item.topic}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                    >
                      <span className="font-bold text-slate-800">
                        {item.topic}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          {item.incorrectCount} missed
                        </span>
                        <button
                          type="button"
                          onClick={onStartRecommendedNext}
                          className="px-2 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-semibold text-[11px] hover:bg-sky-100 cursor-pointer"
                        >
                          Drill Topic
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Question-by-Question Review */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Question-by-Question Detailed Review
              </h3>
              <div className="space-y-3">
                {(sessionResult.results || questions).map((res, idx) => {
                  const isCorrect = Boolean(res.correct || res.isCorrect);
                  const isSkipped = !res.selectedOption && !res.answer;
                  const struct = buildStructuredExplanation(res, res);

                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl p-4 border text-xs space-y-3 bg-white ${
                        isCorrect
                          ? "border-emerald-200"
                          : isSkipped
                          ? "border-slate-200"
                          : "border-rose-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900 leading-snug">
                          Q{idx + 1}: {res.question}
                        </span>
                        <span
                          className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            isCorrect
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : isSkipped
                              ? "bg-slate-100 text-slate-600 border-slate-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {isCorrect
                            ? "Correct ✓"
                            : isSkipped
                            ? "Skipped —"
                            : "Incorrect ✗"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">
                            Your Answer:
                          </span>
                          <span
                            className={`font-semibold ${
                              isCorrect
                                ? "text-emerald-700"
                                : isSkipped
                                ? "text-slate-500"
                                : "text-rose-700"
                            }`}
                          >
                            {res.selectedOption || res.answer || "Skipped"}
                          </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">
                            Correct Answer:
                          </span>
                          <span className="font-semibold text-emerald-700">
                            {res.correctAnswer}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-3 border border-slate-200 space-y-2 text-slate-700">
                        {!isCorrect && res.whyIncorrect && (
                          <div className="rounded-lg bg-rose-50 p-2.5 border border-rose-200">
                            <strong className="text-rose-800 block text-[10px] uppercase tracking-wider mb-0.5">
                              Why this answer missed
                            </strong>
                            <p className="leading-relaxed text-rose-700">
                              {res.whyIncorrect}
                            </p>
                          </div>
                        )}
                        <div>
                          <strong className="text-slate-900 block text-[10px] uppercase tracking-wider mb-0.5">
                            Simple Explanation:
                          </strong>
                          <p className="leading-relaxed text-slate-700">
                            {struct.simpleExplanation}
                          </p>
                        </div>
                        {struct.example && (
                          <div className="bg-white p-2 rounded-md font-mono text-[11px] text-slate-800 border border-slate-200">
                            <span className="text-[10px] font-sans font-bold text-slate-500 block mb-0.5">
                              Example:
                            </span>
                            {struct.example}
                          </div>
                        )}
                        <div className="text-sky-900 bg-sky-50 p-2 rounded-md border border-sky-200">
                          <strong className="block text-[10px] uppercase tracking-wider text-sky-700 mb-0.5">
                            Key Point / Remember:
                          </strong>
                          <span>{struct.keyPoint}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Result Actions */}
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onRetakeSession}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 transition cursor-pointer"
              >
                <FiRotateCcw /> Retake Test
              </button>
              <button
                type="button"
                onClick={onCloseTest}
                className="w-full inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                Done & Return
              </button>
            </div>
          </div>
        </main>
      ) : (
        /* TWO-COLUMN EXAMINATION WORKSPACE */
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_300px] max-w-7xl w-full mx-auto overflow-hidden">
          {/* Mobile Question Navigator Bar */}
          <div className="lg:hidden shrink-0 border-b border-slate-200 bg-white px-3 py-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-800 py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <FiGrid className="text-sky-600" />
                Question Navigator ({answeredCount}/{totalCount} Answered)
              </span>
              {mobileNavOpen ? <FiChevronUp /> : <FiChevronDown />}
            </button>
            {mobileNavOpen && (
              <div className="pt-2 pb-1 flex flex-wrap gap-1.5">
                {questions.map((q, idx) => {
                  const qId = q.questionId || `q_${idx + 1}`;
                  const isAnswered = Boolean(answersByQuestion[qId]);
                  const isCurrent = idx === currentQIndex;
                  const fb = liveFeedbackByQuestion[qId];
                  return (
                    <button
                      key={qId}
                      type="button"
                      onClick={() => {
                        onJumpToQuestion(idx);
                        setMobileNavOpen(false);
                      }}
                      className={`h-8 w-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                        isCurrent
                          ? "bg-sky-600 text-white ring-2 ring-sky-300"
                          : fb?.correct === true
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-300"
                          : fb?.correct === false
                          ? "bg-rose-50 text-rose-700 border border-rose-300"
                          : isAnswered
                          ? "bg-sky-50 text-sky-700 border border-sky-300"
                          : "bg-white text-slate-600 border border-slate-200"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Left Main Question Pane */}
          <main
            ref={questionScrollRef}
            className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-7"
          >
            {currentQ && (
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                      Question #{currentQIndex + 1}
                    </span>
                    {currentQ.concept && (
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        Concept: {currentQ.concept}
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-indigo-700">
                      Difficulty: {activeDifficulty}
                    </span>
                  </div>

                  <h2
                    ref={questionHeadingRef}
                    tabIndex={-1}
                    className="text-base sm:text-lg md:text-xl font-bold text-slate-900 leading-relaxed break-words focus:outline-none"
                  >
                    {currentQ.question}
                  </h2>
                </div>

                {/* Accessible Option Rows */}
                <div
                  role="radiogroup"
                  aria-label={`Answer choices for question ${currentQIndex + 1}`}
                  className="space-y-3"
                >
                  {(currentQ.options || []).map((opt, oIdx) => {
                    const isChosen = currentSelectedOption === opt;
                    const optionLetter = String.fromCharCode(65 + oIdx);
                    const isCheckedCorrect =
                      liveFeedback &&
                      String(liveFeedback.correctAnswer || "") === String(opt);
                    const isCheckedWrong =
                      liveFeedback && isChosen && !liveFeedback.correct;

                    return (
                      <div
                        key={oIdx}
                        role="radio"
                        aria-checked={isChosen}
                        tabIndex={0}
                        onClick={() => onSelectOption(opt)}
                        onKeyDown={(e) => handleOptionKeyDown(e, oIdx)}
                        className={`flex items-start sm:items-center gap-3.5 rounded-xl p-4 border transition text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400 ${
                          liveFeedback ? "cursor-default" : "cursor-pointer"
                        } ${
                          isCheckedCorrect
                            ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                            : isCheckedWrong
                            ? "border-rose-500 bg-rose-50 text-rose-900"
                            : isChosen
                            ? "border-sky-500 bg-sky-50 text-slate-900 ring-1 ring-sky-300"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-800"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-bold text-xs ${
                            isCheckedCorrect
                              ? "bg-emerald-600 text-white"
                              : isCheckedWrong
                              ? "bg-rose-600 text-white"
                              : isChosen
                              ? "bg-sky-600 text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {optionLetter}
                        </span>
                        <span className="leading-relaxed break-words">{opt}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Live Adaptive Coach Concept Feedback */}
                {liveFeedback && (
                  <div
                    aria-live="polite"
                    className={`rounded-xl border p-4 sm:p-5 text-xs space-y-3 ${
                      liveFeedback.correct
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wider text-[11px]">
                        {liveFeedback.correct
                          ? "Correct ✓ Concept Verified"
                          : "Not Quite ✗ — Review Concept"}
                      </span>
                      {liveFeedback.concept && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            liveFeedback.correct
                              ? "bg-white text-emerald-700 border-emerald-200"
                              : "bg-white text-rose-700 border-rose-200"
                          }`}
                        >
                          {liveFeedback.concept}
                        </span>
                      )}
                    </div>

                    {!liveFeedback.correct && liveFeedback.whyIncorrect && (
                      <p className="text-rose-800 leading-relaxed">
                        <strong>Why this missed:</strong>{" "}
                        {liveFeedback.whyIncorrect}
                      </p>
                    )}

                    <p className="text-slate-800 leading-relaxed">
                      <strong>Explanation:</strong> {liveFeedback.explanation}
                    </p>

                    {liveFeedback.adaptationUpdate?.reason && (
                      <div className="rounded-lg bg-white border border-slate-200 p-3 text-[11px] text-slate-700">
                        <strong className="text-sky-700 uppercase tracking-wider text-[10px] block mb-0.5">
                          Adaptive Coach Next Step:
                        </strong>
                        <span>{liveFeedback.adaptationUpdate.reason}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Right Question Navigator Panel (Desktop Sidebar) */}
          <aside className="hidden lg:flex flex-col border-l border-slate-200 bg-white p-5 overflow-y-auto space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Question Navigator
                </h2>
                <span className="text-xs font-mono text-slate-500">
                  {answeredCount}/{totalCount}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {answeredCount} of {totalCount} Answered
              </p>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const qId = q.questionId || `q_${idx + 1}`;
                const isAnswered = Boolean(answersByQuestion[qId]);
                const isCurrent = idx === currentQIndex;
                const fb = liveFeedbackByQuestion[qId];

                return (
                  <button
                    key={qId}
                    type="button"
                    onClick={() => onJumpToQuestion(idx)}
                    title={`Question ${idx + 1}: ${
                      isAnswered ? "Answered" : "Unanswered"
                    }`}
                    className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                      isCurrent
                        ? "bg-sky-600 text-white ring-2 ring-sky-300"
                        : fb?.correct === true
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-300"
                        : fb?.correct === false
                        ? "bg-rose-50 text-rose-700 border border-rose-300"
                        : isAnswered
                        ? "bg-sky-50 text-sky-700 border border-sky-300"
                        : "bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-sky-600 inline-block" />
                <span>Current Question</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-sky-50 border border-sky-300 inline-block" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-slate-50 border border-slate-200 inline-block" />
                <span>Unanswered</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* STICKY BOTTOM ACTION BAR */}
      {!sessionResult && (
        <footer className="shrink-0 border-t border-slate-200 bg-white px-3 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentQIndex === 0 || isSubmitting || checkingAnswer}
              onClick={onPrevQuestion}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
            >
              <FiChevronLeft /> Previous
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {activeSession.adaptiveMode &&
                currentSelectedOption &&
                !liveFeedback && (
                  <button
                    type="button"
                    onClick={onCheckAnswer}
                    disabled={checkingAnswer || isSubmitting}
                    className="inline-flex items-center rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50 transition cursor-pointer"
                  >
                    {checkingAnswer ? "Checking..." : "Check Answer & Feedback"}
                  </button>
                )}

              {currentQIndex + 1 < totalCount && (
                <button
                  type="button"
                  onClick={onNextQuestion}
                  disabled={isSubmitting || checkingAnswer}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
                >
                  Next <FiChevronRight />
                </button>
              )}

              <button
                type="button"
                onClick={onPromptSubmit}
                disabled={isSubmitting || checkingAnswer}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition cursor-pointer"
              >
                <span>{isSubmitting ? "Evaluating..." : "Submit Test"}</span>
                <FiCheck />
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* SUBMIT CONFIRMATION MODAL */}
      {submitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 text-xl">
                <FiAlertCircle />
              </span>
              <div>
                <h3
                  id="submit-confirm-title"
                  className="text-base font-bold text-slate-900"
                >
                  Submit Practice Test?
                </h3>
                <p className="text-xs text-slate-500">
                  You still have {unansweredCount} unanswered question
                  {unansweredCount > 1 ? "s" : ""}.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed bg-amber-50 p-3 rounded-xl border border-amber-200">
              Unanswered questions will be evaluated as skipped. You can return to review them or submit your answers now.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubmitConfirmOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Continue Test
              </button>
              <button
                type="button"
                onClick={onFinalSubmit}
                disabled={isSubmitting}
                className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? "Evaluating..." : "Submit Answers"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXIT CONFIRMATION MODAL */}
      {exitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 text-xl">
                <FiLogOut />
              </span>
              <div>
                <h3
                  id="exit-confirm-title"
                  className="text-base font-bold text-slate-900"
                >
                  Exit Assessment?
                </h3>
                <p className="text-xs text-slate-500">
                  {answeredCount > 0
                    ? `You have answered ${answeredCount} of ${totalCount} questions.`
                    : "Return to the Practice Centre workspace."}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
              Exiting now leaves this assessment incomplete and will not score or record final accuracy on your profile.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Continue Assessment
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onCloseTest();
                }}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Confirm Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(content, document.body);
  }
  return content;
}
