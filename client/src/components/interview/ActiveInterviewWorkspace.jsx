import {
  FiClock,
  FiMic,
  FiVolume2,
  FiArrowRight,
  FiMessageSquare,
  FiCornerDownRight,
  FiSkipForward,
  FiSliders,
  FiCheckCircle,
  FiAlertCircle,
} from "react-icons/fi";
import { Badge, Button, ProgressBar } from "../ui/DesignSystem";

export default function ActiveInterviewWorkspace({
  activeSession,
  sessionState,
  currentInterviewer,
  customRole,
  difficulty,
  currentQIndex,
  timeLeft,
  formatTimer,
  currentAnswer,
  onCurrentAnswerChange,
  followUpAnswer,
  onFollowUpAnswerChange,
  activeFollowUp,
  followUpLoading,
  isSubmitting,
  isListening,
  conversationTranscript = [],
  transcriptEndRef,
  turnAdaptationNotice = null,
  latestTurnFeedback = null,
  onBeginQuestions,
  onSubmitAnswer,
  onRequestFollowUp,
  onSubmitFollowUp,
  onSkipFollowUp,
  onToggleListening,
  onSpeak,
  onCancelInterview,
  formatIntroGreeting,
}) {
  const currentQuestion = activeSession?.questions?.[currentQIndex];

  return (
    <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
      {/* Studio Top Bar */}
      <div className="bg-slate-950 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-3.5">
          <div
            className={`h-11 w-11 rounded-2xl ${currentInterviewer.avatarBg} flex items-center justify-center font-black text-base text-white shadow-sm shrink-0`}
          >
            {currentInterviewer.initial}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sm sm:text-base">{currentInterviewer.name}</span>
              <Badge tone="indigo" size="xs">
                {currentInterviewer.role}
              </Badge>
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
              {activeSession?.resumeContextUsed && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 font-semibold">
                  Resume Context
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {(activeSession?.type || "technical").replace(/_/g, " ").toUpperCase()} •{" "}
              {activeSession?.targetRole || customRole} •{" "}
              {(activeSession?.experienceLevel || "mid").toUpperCase()} •{" "}
              {activeSession?.questions?.length || 4} Questions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {sessionState !== "INTRO" && sessionState !== "CLOSING" && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold ${
                timeLeft <= 30
                  ? "bg-rose-950/60 border-rose-500/50 text-rose-300 animate-pulse"
                  : "bg-slate-900 border-slate-800 text-slate-200"
              }`}
            >
              <FiClock className={timeLeft <= 30 ? "text-rose-400" : "text-indigo-400"} />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          )}

          {sessionState !== "INTRO" && (
            <div className="text-xs font-bold text-slate-300 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
              Question {currentQIndex + 1} / {activeSession?.questions?.length || 4}
            </div>
          )}

          <button
            type="button"
            onClick={onCancelInterview}
            className="text-xs text-slate-400 hover:text-white underline font-medium cursor-pointer"
          >
            Exit
          </button>
        </div>
      </div>

      {sessionState !== "INTRO" && (
        <ProgressBar
          value={Math.round(
            ((currentQIndex + (sessionState === "CLOSING" ? 1 : 0)) /
              (activeSession?.questions?.length || 1)) *
              100
          )}
          color="indigo"
          size="xs"
        />
      )}

      {/* Main Conversational Body */}
      <div className="p-5 sm:p-8 space-y-6">
        {sessionState === "INTRO" && (
          <div className="max-w-2xl mx-auto py-8 space-y-6">
            <div className="flex items-start gap-4">
              <div
                className={`h-12 w-12 rounded-2xl ${currentInterviewer.avatarBg} flex items-center justify-center font-black text-lg text-white shrink-0 shadow-sm`}
              >
                {currentInterviewer.initial}
              </div>
              <div className="rounded-3xl bg-slate-50 border border-slate-200/80 p-5 sm:p-6 space-y-3 text-slate-800 text-sm sm:text-base leading-relaxed shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    {currentInterviewer.name} • {currentInterviewer.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSpeak(formatIntroGreeting())}
                    className="text-xs text-slate-500 hover:text-indigo-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FiVolume2 /> Listen
                  </button>
                </div>
                <p className="whitespace-pre-line">{formatIntroGreeting()}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70">
              <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                  Questions: {activeSession?.questions?.length || 4}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold capitalize">
                  Difficulty: {activeSession?.difficulty || difficulty}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                  Adaptive Flow Enabled
                </span>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={onBeginQuestions}
                className="w-full sm:w-auto"
              >
                Start Interview <FiArrowRight className="ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {sessionState === "QUESTION" && currentQuestion && (
          <div className="max-w-3xl mx-auto space-y-6">
            {conversationTranscript.length > 0 && (
              <div className="space-y-3 pb-4 border-b border-slate-100 max-h-60 overflow-y-auto pr-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Previous Conversation Turns ({conversationTranscript.length})
                </span>
                {conversationTranscript.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-2xl p-3.5 text-xs ${
                      turn.speaker === "interviewer"
                        ? "bg-slate-50 border border-slate-200/80 text-slate-800 mr-8"
                        : "bg-indigo-50/60 border border-indigo-200/70 text-slate-900 ml-8"
                    }`}
                  >
                    <span className="font-bold text-[10px] uppercase tracking-wider text-slate-500 block mb-1">
                      {turn.name} • {turn.tag}
                    </span>
                    <p className="leading-relaxed whitespace-pre-line">{turn.text}</p>
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </div>
            )}

            {/* Latest Turn Adaptive Evaluation Banner */}
            {(latestTurnFeedback || turnAdaptationNotice) && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-indigo-900 flex items-center gap-1.5">
                    <FiSliders /> Adaptive Feedback &amp; Calibration
                  </span>
                  {latestTurnFeedback?.score != null && (
                    <Badge tone={latestTurnFeedback.score >= 75 ? "emerald" : "amber"} size="xs">
                      Previous Answer: {latestTurnFeedback.score}%
                    </Badge>
                  )}
                </div>
                {turnAdaptationNotice?.reason && (
                  <p className="text-slate-700 leading-relaxed">{turnAdaptationNotice.reason}</p>
                )}
                {latestTurnFeedback?.missingConcepts?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] font-semibold text-amber-800 flex items-center gap-1">
                      <FiAlertCircle /> Missed Concepts:
                    </span>
                    {latestTurnFeedback.missingConcepts.slice(0, 3).map((mc) => (
                      <span
                        key={mc}
                        className="px-2 py-0.5 rounded bg-amber-100/80 text-amber-900 text-[11px] font-medium"
                      >
                        {mc}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Current Active Question */}
            <div className="flex items-start gap-4">
              <div
                className={`h-10 w-10 rounded-xl ${currentInterviewer.avatarBg} flex items-center justify-center font-bold text-sm text-white shrink-0 mt-1 shadow-2xs`}
              >
                {currentInterviewer.initial}
              </div>

              <div className="flex-1 rounded-3xl bg-slate-50 border border-slate-200/80 p-5 sm:p-6 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                      {(currentQuestion.category || activeSession.type).replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-600 capitalize">
                      {currentQuestion.difficulty || "medium"}
                    </span>
                    {currentQuestion.conceptTag && (
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                        {currentQuestion.conceptTag}
                      </span>
                    )}
                    {currentQuestion.isReview && (
                      <Badge tone="amber" size="xs">
                        Weak Concept Review
                      </Badge>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeak(currentQuestion.question)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <FiVolume2 className="text-indigo-600" /> Listen
                  </button>
                </div>

                <h3 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 leading-snug">
                  {currentQuestion.question}
                </h3>
                {currentQuestion.transitionAck && (
                  <p className="text-xs italic text-indigo-700 font-medium">
                    {currentQuestion.transitionAck}
                  </p>
                )}

                <div className="pt-1 text-xs text-slate-500">
                  Evaluated on technical correctness, relevance, conceptual clarity, reasoning depth, and structure (written transcript).
                </div>
              </div>
            </div>

            {/* Answer Composer */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Your Response
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleListening("main")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      isListening
                        ? "bg-rose-50 border-rose-300 text-rose-700 animate-pulse"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <FiMic className={isListening ? "text-rose-600" : "text-indigo-600"} />
                    {isListening ? "Listening (Click to Stop)" : "Dictate Answer"}
                  </button>
                  <button
                    type="button"
                    onClick={onRequestFollowUp}
                    disabled={!currentAnswer.trim() || followUpLoading}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 cursor-pointer transition"
                  >
                    <FiMessageSquare className="text-xs" />
                    {followUpLoading ? "Generating..." : "Follow-Up Probe"}
                  </button>
                </div>
              </div>

              <textarea
                value={currentAnswer}
                onChange={(e) => onCurrentAnswerChange(e.target.value)}
                rows={6}
                placeholder="Type or speak your structured answer here..."
                className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 leading-relaxed shadow-2xs"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
                  <span>
                    {currentAnswer.trim()
                      ? `${currentAnswer.trim().split(/\s+/).length} words recorded`
                      : "Enter at least a clear sentence to proceed."}
                  </span>
                  {currentQuestion.expectedTopics?.length > 0 && (
                    <span className="hidden md:inline-flex items-center gap-1 text-slate-400">
                      <FiCheckCircle className="text-emerald-600" /> {currentQuestion.expectedTopics.length} rubric checkpoints
                    </span>
                  )}
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={onSubmitAnswer}
                  disabled={!currentAnswer.trim() || isSubmitting}
                  className="w-full sm:w-auto"
                >
                  {isSubmitting
                    ? "Evaluating Answer…"
                    : currentQIndex + 1 === activeSession.questions.length
                    ? "Submit & Finish Interview"
                    : "Submit Answer"}
                  <FiArrowRight className="ml-1.5" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {sessionState === "PROCESSING" && (
          <div className="max-w-xl mx-auto py-16 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto text-2xl animate-pulse">
              <FiSliders />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              {currentInterviewer.name} is evaluating your response…
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Scoring across all six criteria, checking concept coverage, and calibrating your next adaptive question.
            </p>
          </div>
        )}

        {sessionState === "FOLLOW_UP" && activeFollowUp && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="rounded-2xl bg-emerald-50/50 border border-emerald-200/70 p-4 text-xs text-emerald-950">
              <span className="font-bold block mb-1 text-emerald-800 uppercase tracking-wider text-[10px]">
                Interviewer Note
              </span>
              <p className="text-sm font-medium">{activeFollowUp.acknowledgement}</p>
            </div>

            <div className="flex items-start gap-4">
              <div
                className={`h-10 w-10 rounded-xl ${currentInterviewer.avatarBg} flex items-center justify-center font-bold text-sm text-white shrink-0 mt-1 shadow-2xs`}
              >
                {currentInterviewer.initial}
              </div>

              <div className="flex-1 rounded-3xl bg-amber-50/60 border border-amber-200 p-5 sm:p-6 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FiCornerDownRight /> Follow-Up Probe
                  </span>
                  <button
                    type="button"
                    onClick={() => onSpeak(activeFollowUp.question)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
                  >
                    <FiVolume2 /> Listen
                  </button>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {activeFollowUp.question}
                </h3>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Your Follow-Up Response
                </span>
                <button
                  type="button"
                  onClick={() => onToggleListening("followup")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    isListening
                      ? "bg-rose-50 border-rose-300 text-rose-700 animate-pulse"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <FiMic className={isListening ? "text-rose-600" : "text-indigo-600"} />
                  {isListening ? "Listening..." : "Dictate Follow-Up"}
                </button>
              </div>

              <textarea
                value={followUpAnswer}
                onChange={(e) => onFollowUpAnswerChange(e.target.value)}
                rows={4}
                placeholder="Elaborate on the specific trade-offs, examples, or edge cases requested..."
                className="w-full rounded-2xl border border-amber-200 bg-white p-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 leading-relaxed"
              />

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <Button type="button" variant="outline" size="sm" onClick={onSkipFollowUp}>
                  <FiSkipForward className="mr-1.5" /> Skip Follow-Up &amp; Proceed
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={onSubmitFollowUp}
                  disabled={!followUpAnswer.trim() || isSubmitting}
                >
                  {isSubmitting ? "Submitting..." : "Submit Follow-Up Response"}
                  <FiArrowRight className="ml-1.5" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {sessionState === "CLOSING" && (
          <div className="max-w-xl mx-auto py-16 text-center space-y-4">
            <div
              className={`h-14 w-14 rounded-2xl ${currentInterviewer.avatarBg} flex items-center justify-center font-black text-xl text-white mx-auto shadow-md`}
            >
              {currentInterviewer.initial}
            </div>
            <h3 className="text-xl font-black text-slate-900">
              Thank you for completing the mock interview!
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Compiling your diagnostic evaluation report, category scores, improved sample answers, and updated skill mastery trajectory…
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
