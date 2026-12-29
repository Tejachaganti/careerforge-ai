import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Badge, Button, Card, ProgressBar } from "../ui/DesignSystem";
import {
  FiAlertCircle,
  FiAward,
  FiBookOpen,
  FiCheck,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiChevronUp,
  FiClock,
  FiGrid,
  FiLogOut,
  FiRotateCcw,
} from "react-icons/fi";

function formatClock(seconds) {
  if (seconds === null || seconds === undefined) return "";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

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
  onNavigateLearning,
  onRetakeSession,
  onStartRecommendedNext,
}) {
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const questionScrollRef = useRef(null);
  const questionHeadingRef = useRef(null);

  const questions = activeSession?.questions || [];
  const totalCount = questions.length || 0;
  const currentQ = questions[currentQIndex] || null;
  const currentQId = currentQ?.questionId || `q_${currentQIndex + 1}`;
  const currentSelectedOption = answersByQuestion[currentQId] || null;
  const liveFeedback = liveFeedbackByQuestion[currentQId] || null;
  const activeDifficulty =
    currentQ?.difficulty || activeSession?.currentDifficulty || activeSession?.difficulty || "medium";

  // Lock background page scroll while dedicated workspace is active
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  // Scroll question panel to top & move focus cleanly on question changes
  useEffect(() => {
    if (questionScrollRef.current) {
      questionScrollRef.current.scrollTop = 0;
    }
    if (!sessionResult && questionHeadingRef.current) {
      questionHeadingRef.current.focus({ preventScroll: true });
    }
  }, [currentQIndex, sessionResult]);

  // Escape closes confirmation dialogs
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (exitConfirmOpen) setExitConfirmOpen(false);
        else if (submitConfirmOpen) setSubmitConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitConfirmOpen, submitConfirmOpen, setSubmitConfirmOpen]);

  const handleOptionKeyDown = (e, idx) => {
    if (!currentQ?.options?.length) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectOption(currentQ.options[idx]);
    } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % currentQ.options.length;
      const radios = e.currentTarget.parentElement?.querySelectorAll('[role="radio"]');
      radios?.[next]?.focus();
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + currentQ.options.length) % currentQ.options.length;
      const radios = e.currentTarget.parentElement?.querySelectorAll('[role="radio"]');
      radios?.[prev]?.focus();
    }
  };

  const progressPct = totalCount > 0 ? Math.round(((currentQIndex + 1) / totalCount) * 100) : 0;

  const content = (
    <div
      data-testid="active-assessment-workspace"
      className="fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#0b0d12] text-slate-100 cf-modal-portal pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      role="region"
      aria-label="Dedicated Practice Assessment Workspace"
    >
      {/* ================================================================= */}
      {/* TOP ASSESSMENT HEADER (ALWAYS VISIBLE AT VIEWPORT TOP)            */}
      {/* ================================================================= */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0e1118] px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7659cf] text-white font-black text-sm">
              C
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-black tracking-tight text-slate-200 hidden sm:inline">
                  CareerForge<span className="text-violet-400">.ai</span>
                </span>
                <span className="text-slate-600 hidden sm:inline">·</span>
                <h1 className="text-sm sm:text-base font-black text-slate-100 truncate">
                  {sessionTitle}
                </h1>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400 mt-0.5">
                <span className="uppercase font-bold text-sky-400">
                  {activeSession.topic || activeSession.type?.replace("_", " ")}
                </span>
                <span>·</span>
                <Badge
                  tone={activeDifficulty === "hard" ? "rose" : activeDifficulty === "easy" ? "emerald" : "amber"}
                  size="xs"
                >
                  Difficulty: {activeDifficulty}
                </Badge>
                {activeSession.adaptiveMode && (
                  <Badge tone="indigo" size="xs">
                    Adaptive Mode
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {!sessionResult && (
              <Badge tone="indigo" size="sm">
                Question {currentQIndex + 1} of {totalCount || 10}
              </Badge>
            )}

            {timeRemainingSeconds !== null && !sessionResult && (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs font-bold border ${
                  timeRemainingSeconds < 120
                    ? "bg-rose-950/70 border-rose-500/50 text-rose-200 animate-pulse"
                    : "bg-slate-900 border-slate-700 text-slate-200"
                }`}
              >
                <FiClock className="text-xs" />
                <span>Time Remaining: {formatClock(timeRemainingSeconds)}</span>
              </div>
            )}

            {!sessionResult ? (
              <Button
                variant="outline"
                size="xs"
                className="!border-slate-700 !text-slate-200 hover:!border-slate-500 hover:!bg-slate-800 hover:!text-white"
                disabled={isSubmitting || checkingAnswer}
                onClick={() => setExitConfirmOpen(true)}
                aria-label="Exit Test"
              >
                <FiLogOut className="mr-1" />
                <span>Exit Test</span>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="xs"
                className="!border-slate-700 !text-slate-200 hover:!border-slate-500 hover:!bg-slate-800 hover:!text-white"
                onClick={onCloseTest}
              >
                Done & Return
              </Button>
            )}
          </div>
        </div>

        {!sessionResult && (
          <div className="max-w-7xl mx-auto mt-2">
            <ProgressBar value={progressPct} color="indigo" size="sm" />
          </div>
        )}
      </header>

      {/* ================================================================= */}
      {/* DEDICATED BODY: ACTIVE ASSESSMENT OR COMPLETION SUMMARY           */}
      {/* ================================================================= */}
      {sessionResult ? (
        <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5 sm:py-7">
          <div className="max-w-4xl mx-auto space-y-6 pb-8">
            <div className="text-center space-y-1.5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/20 border border-violet-500/30 text-violet-300 text-2xl font-black mb-1">
                <FiAward />
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-100">
                Test Evaluation Complete
              </h2>
              {activeSession.questionSource && (
                <p className="text-[11px] text-slate-400">
                  Questions:{" "}
                  {activeSession.questionSource === "AI"
                    ? "AI generated"
                    : activeSession.questionSource === "hybrid"
                    ? "AI generated with validated bank fill"
                    : "validated practice bank"}
                </p>
              )}
              <p className="text-xs text-slate-400">
                {sessionTitle} • Difficulty: <span className="font-bold capitalize text-slate-200">{activeSession.difficulty}</span>
              </p>
            </div>

            {/* Measured Score Summary Box */}
            <div className="rounded-2xl border border-slate-800 bg-[#11151e] text-white p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Score
                </span>
                <p className="text-2xl md:text-3xl font-black text-white mt-0.5">
                  {sessionResult.score != null ? `${sessionResult.score}%` : "—"}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Accuracy
                </span>
                <p className="text-2xl md:text-3xl font-black text-emerald-400 mt-0.5">
                  {sessionResult.accuracy != null ? `${sessionResult.accuracy}%` : "—"}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Results Breakdown
                </span>
                <p className="text-sm font-bold text-slate-200 mt-2">
                  <span className="text-emerald-400 font-black">{sessionResult.correctAnswers || 0}</span> Correct •{" "}
                  <span className="text-rose-400 font-black">
                    {(sessionResult.totalQuestions || totalCount) - (sessionResult.correctAnswers || 0)}
                  </span>{" "}
                  Wrong
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Adaptive Recommendation
                </span>
                <p className="text-xs font-black text-violet-300 mt-2 uppercase">
                  {sessionResult.recommendedDifficulty || activeSession.difficulty}
                </p>
              </div>
            </div>

            {/* AI Adaptation & Next Practice Decision Card */}
            {(sessionResult.adaptation || (Array.isArray(sessionResult.recommendations) && sessionResult.recommendations.length > 0)) && (
              <div className="rounded-xl border border-violet-500/30 bg-[#151828] p-4 sm:p-5 space-y-2.5 text-xs" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    AI Adaptation & Next Practice Recommendation
                  </span>
                  <Badge
                    tone={sessionResult.adaptation?.evidenceSufficient ? "emerald" : "amber"}
                    size="xs"
                  >
                    {sessionResult.adaptation?.evidenceSufficient
                      ? `Decision: ${String(sessionResult.adaptation.decision || "adapted").replace(/_/g, " ")}`
                      : "Insufficient Evidence (5 answers / 2 sessions required)"}
                  </Badge>
                </div>
                {sessionResult.adaptation?.reason && (
                  <p className="text-slate-200 leading-relaxed">{sessionResult.adaptation.reason}</p>
                )}
                {Array.isArray(sessionResult.recommendations) && sessionResult.recommendations[0] && (
                  <p className="text-sky-300 leading-relaxed">
                    Next step: {sessionResult.recommendations[0]}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-400 font-mono">
                    {sessionResult.adaptation
                      ? `Evidence: ${sessionResult.adaptation.answered ?? 0}/${sessionResult.adaptation.requiredAnswers ?? 5} answers · ${sessionResult.adaptation.sessions ?? 0}/${sessionResult.adaptation.requiredSessions ?? 2} sessions`
                      : "Measured results shown above; recommendations update as history grows."}
                  </span>
                  <Button variant="outline" size="xs" onClick={onStartRecommendedNext}>
                    Start Recommended Next Session →
                  </Button>
                </div>
              </div>
            )}

            {/* Weak Topics Analysis */}
            {weakTopics.length > 0 && (
              <Card variant="default" className="p-4 md:p-5 space-y-3 bg-amber-50/40 border-amber-500/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FiAlertCircle className="text-amber-300" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                      Recommended Review & Weak Topics ({weakTopics.length})
                    </h4>
                  </div>
                  <Badge tone="amber" size="xs">Needs Reinforcement</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {weakTopics.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800"
                    >
                      <div>
                        <span className="font-bold text-slate-100 capitalize block">{item.topic}</span>
                        <span className="text-[10px] text-slate-400">
                          {item.incorrectCount} incorrect in this test
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onNavigateLearning(item.topic)}
                          className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[11px] cursor-pointer"
                        >
                          Learn This →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Question-by-Question Review */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Question-by-Question Detailed Review
              </h4>
              <div className="space-y-3">
                {(sessionResult.results || questions).map((res, idx) => {
                  const isCorrect = Boolean(res.correct || res.isCorrect);
                  const isSkipped = !res.selectedOption && !res.answer;
                  const struct = buildStructuredExplanation(res, res);

                  return (
                    <div
                      key={idx}
                      className={`rounded-xl p-4 border text-xs space-y-3 ${
                        isCorrect
                          ? "bg-emerald-50/40 border-emerald-500/30"
                          : isSkipped
                          ? "bg-slate-900/70 border-slate-700"
                          : "bg-rose-50/40 border-rose-500/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-100 leading-snug">
                          Q{idx + 1}: {res.question}
                        </span>
                        <Badge tone={isCorrect ? "emerald" : isSkipped ? "slate" : "rose"} size="xs">
                          {isCorrect ? "Correct ✓" : isSkipped ? "Skipped —" : "Incorrect ✗"}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-slate-950/70 p-2.5 border border-slate-800">
                          <span className="font-bold text-slate-400 block text-[10px] uppercase">
                            Your Answer:
                          </span>
                          <span className={`font-semibold ${isCorrect ? "text-emerald-300" : isSkipped ? "text-slate-400" : "text-rose-300"}`}>
                            {res.selectedOption || res.answer || "Skipped"}
                          </span>
                        </div>
                        <div className="rounded-lg bg-slate-950/70 p-2.5 border border-slate-800">
                          <span className="font-bold text-slate-400 block text-[10px] uppercase">
                            Correct Answer:
                          </span>
                          <span className="font-semibold text-emerald-300">
                            {res.correctAnswer}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-950/80 p-3 border border-slate-800 space-y-2 text-slate-200">
                        {!isCorrect && res.whyIncorrect && (
                          <div className="rounded-lg bg-rose-950/50 p-2.5 border border-rose-500/30">
                            <strong className="text-rose-200 block text-[10px] uppercase tracking-wider mb-0.5">
                              Why this answer missed
                            </strong>
                            <p className="leading-relaxed text-rose-100">{res.whyIncorrect}</p>
                          </div>
                        )}
                        <div>
                          <strong className="text-slate-100 block text-[10px] uppercase tracking-wider mb-0.5">
                            Simple Explanation:
                          </strong>
                          <p className="leading-relaxed text-slate-300">{struct.simpleExplanation}</p>
                        </div>
                        {struct.example && (
                          <div className="bg-slate-900 p-2 rounded-md font-mono text-[11px] text-slate-200 border border-slate-800">
                            <span className="text-[10px] font-sans font-bold text-slate-400 block mb-0.5">
                              Example:
                            </span>
                            {struct.example}
                          </div>
                        )}
                        <div className="text-indigo-200 bg-indigo-950/50 p-2 rounded-md border border-indigo-500/30">
                          <strong className="block text-[10px] uppercase tracking-wider text-indigo-300 mb-0.5">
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
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                className="w-full !border-slate-700 !text-slate-200 hover:!border-slate-500 hover:!bg-slate-800 hover:!text-white"
                onClick={() => onNavigateLearning(activeSession.topic)}
              >
                <FiBookOpen className="mr-1.5 text-violet-300" /> Deep Dive in Learning
              </Button>
              <Button variant="primary" size="sm" className="w-full" onClick={onRetakeSession}>
                <FiRotateCcw className="mr-1.5" /> Retake Test
              </Button>
              <Button variant="secondary" size="sm" className="w-full" onClick={onCloseTest}>
                Done & Return
              </Button>
            </div>
          </div>
        </main>
      ) : (
        /* ================================================================= */
        /* TWO-COLUMN EXAMINATION WORKSPACE (MAIN QUESTION + NAVIGATOR)      */
        /* ================================================================= */
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_300px] max-w-7xl w-full mx-auto overflow-hidden">
          {/* Mobile Collapsible Question Navigator Bar */}
          <div className="lg:hidden shrink-0 border-b border-slate-800 bg-[#11151e] px-3 py-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-200 py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <FiGrid className="text-violet-400" />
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
                          ? "bg-violet-600 text-white ring-2 ring-violet-400/50"
                          : fb?.correct === true
                          ? "bg-emerald-950/70 text-emerald-200 border border-emerald-500/50"
                          : fb?.correct === false
                          ? "bg-rose-950/70 text-rose-200 border border-rose-500/50"
                          : isAnswered
                          ? "bg-sky-900/60 text-sky-100 border border-sky-400/60"
                          : "bg-[#141923] text-slate-300 border border-slate-700"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Left Main Question Pane (Scrollable Independently) */}
          <main
            ref={questionScrollRef}
            className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-7"
          >
            {currentQ && (
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-violet-300">
                      Question #{currentQIndex + 1}
                    </span>
                    {currentQ.concept && (
                      <Badge tone="slate" size="xs">
                        Concept: {currentQ.concept}
                      </Badge>
                    )}
                    <Badge tone="indigo" size="xs">
                      Difficulty: {activeDifficulty}
                    </Badge>
                  </div>

                  <h2
                    ref={questionHeadingRef}
                    tabIndex={-1}
                    className="text-base sm:text-lg md:text-xl font-bold text-slate-100 leading-relaxed break-words focus:outline-none"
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
                      liveFeedback && String(liveFeedback.correctAnswer || "") === String(opt);
                    const isCheckedWrong = liveFeedback && isChosen && !liveFeedback.correct;

                    return (
                      <div
                        key={oIdx}
                        role="radio"
                        aria-checked={isChosen}
                        tabIndex={0}
                        onClick={() => onSelectOption(opt)}
                        onKeyDown={(e) => handleOptionKeyDown(e, oIdx)}
                        className={`flex items-start sm:items-center gap-3.5 rounded-xl p-4 border transition text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-400/70 ${
                          liveFeedback ? "cursor-default" : "cursor-pointer"
                        } ${
                          isCheckedCorrect
                            ? "border-emerald-500 bg-emerald-950/60 text-emerald-100"
                            : isCheckedWrong
                            ? "border-rose-500 bg-rose-950/60 text-rose-100"
                            : isChosen
                            ? "border-violet-400 bg-violet-500/15 text-slate-100 ring-1 ring-violet-400/40"
                            : "border-slate-800 bg-[#11151e] hover:border-slate-600 hover:bg-[#171c27] text-slate-200"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-bold text-xs ${
                            isCheckedCorrect
                              ? "bg-emerald-600 text-white"
                              : isCheckedWrong
                              ? "bg-rose-600 text-white"
                              : isChosen
                              ? "bg-violet-600 text-white"
                              : "bg-slate-800 text-slate-300"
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
                        ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-100"
                        : "border-rose-500/40 bg-rose-950/60 text-rose-100"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black uppercase tracking-wider text-[11px]">
                        {liveFeedback.correct
                          ? "Correct ✓ Concept Verified"
                          : "Not Quite ✗ — Review Concept"}
                      </span>
                      {liveFeedback.concept && (
                        <Badge tone={liveFeedback.correct ? "emerald" : "rose"} size="xs">
                          {liveFeedback.concept}
                        </Badge>
                      )}
                    </div>

                    {!liveFeedback.correct && liveFeedback.whyIncorrect && (
                      <p className="text-rose-200 leading-relaxed">
                        <strong>Why this missed:</strong> {liveFeedback.whyIncorrect}
                      </p>
                    )}

                    <p className="text-slate-100 leading-relaxed">
                      <strong>Explanation:</strong> {liveFeedback.explanation}
                    </p>

                    {liveFeedback.adaptationUpdate?.reason && (
                      <div className="rounded-lg bg-slate-950/85 border border-slate-700/80 p-3 text-[11px] text-slate-200">
                        <strong className="text-violet-300 uppercase tracking-wider text-[10px] block mb-0.5">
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
          <aside className="hidden lg:flex flex-col border-l border-slate-800 bg-[#0e1118] p-5 overflow-y-auto space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-200">
                  Question Navigator
                </h2>
                <span className="text-xs font-mono text-slate-400">
                  {answeredCount}/{totalCount}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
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
                    title={`Question ${idx + 1}: ${isAnswered ? "Answered" : "Unanswered"}`}
                    className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                      isCurrent
                        ? "bg-violet-600 text-white ring-2 ring-violet-400/50"
                        : fb?.correct === true
                        ? "bg-emerald-950/70 text-emerald-200 border border-emerald-500/50"
                        : fb?.correct === false
                        ? "bg-rose-950/70 text-rose-200 border border-rose-500/50"
                        : isAnswered
                        ? "bg-sky-900/60 text-sky-100 border border-sky-400/60"
                        : "bg-[#141923] text-slate-300 border border-slate-700 hover:border-slate-500 hover:bg-[#1a2130]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-violet-600 inline-block" />
                <span>Current Question</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-sky-900/60 border border-sky-400/60 inline-block" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-[#141923] border border-slate-700 inline-block" />
                <span>Unanswered</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================= */}
      {/* STICKY BOTTOM ACTION BAR (ALWAYS ACCESSIBLE)                      */}
      {/* ================================================================= */}
      {!sessionResult && (
        <footer className="shrink-0 border-t border-slate-800 bg-[#0e1118] px-3 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentQIndex === 0 || isSubmitting || checkingAnswer}
              onClick={onPrevQuestion}
            >
              <FiChevronLeft className="mr-1" /> Previous
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              {activeSession.adaptiveMode &&
                currentSelectedOption &&
                !liveFeedback && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="!border-violet-500/50 !bg-violet-950/40 !text-violet-200 hover:!bg-violet-900/60 hover:!border-violet-400"
                    onClick={onCheckAnswer}
                    disabled={checkingAnswer || isSubmitting}
                  >
                    {checkingAnswer ? "Checking…" : "Check Answer & Feedback"}
                  </Button>
                )}

              {currentQIndex + 1 < totalCount && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onNextQuestion}
                  disabled={isSubmitting || checkingAnswer}
                >
                  Next <FiChevronRight className="ml-1" />
                </Button>
              )}

              <Button
                variant="primary"
                size="sm"
                onClick={onPromptSubmit}
                disabled={isSubmitting || checkingAnswer}
              >
                {isSubmitting ? "Evaluating…" : "Submit Test"} <FiCheck className="ml-1" />
              </Button>
            </div>
          </div>
        </footer>
      )}

      {/* ================================================================= */}
      {/* SUBMIT & EXIT CONFIRMATION MODALS                                 */}
      {/* ================================================================= */}
      {submitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#11151e] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-950/60 text-amber-300 text-xl">
                <FiAlertCircle />
              </span>
              <div>
                <h3 id="submit-confirm-title" className="text-base font-bold text-slate-100">
                  Submit Practice Test?
                </h3>
                <p className="text-xs text-slate-400">
                  You still have {unansweredCount} unanswered question{unansweredCount > 1 ? "s" : ""}.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-amber-950/40 p-3 rounded-xl border border-amber-500/30">
              Unanswered questions will be evaluated as skipped/incorrect. You can return to review them or submit your answers now.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                className="!border-slate-700 !text-slate-200 hover:!border-slate-500 hover:!bg-slate-800 hover:!text-white"
                onClick={() => setSubmitConfirmOpen(false)}
              >
                Continue Test
              </Button>
              <Button variant="primary" size="sm" onClick={onFinalSubmit} disabled={isSubmitting}>
                {isSubmitting ? "Evaluating…" : "Submit Answers"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {exitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#11151e] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-950/60 text-rose-300 text-xl">
                <FiLogOut />
              </span>
              <div>
                <h3 id="exit-confirm-title" className="text-base font-bold text-slate-100">
                  Exit Assessment?
                </h3>
                <p className="text-xs text-slate-400">
                  {answeredCount > 0
                    ? `You have answered ${answeredCount} of ${totalCount} questions.`
                    : "Return to the Practice Center workspace."}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/70 p-3 rounded-xl border border-slate-800">
              Exiting now leaves this assessment incomplete and will not score or record final accuracy on your profile.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                className="!border-slate-700 !text-slate-200 hover:!border-slate-500 hover:!bg-slate-800 hover:!text-white"
                onClick={() => setExitConfirmOpen(false)}
              >
                Continue Assessment
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onCloseTest();
                }}
              >
                Confirm Exit
              </Button>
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
