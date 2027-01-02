import {
  FiCheckCircle,
  FiClock,
  FiHelpCircle,
  FiInfo,
  FiSliders,
  FiZap,
} from "react-icons/fi";
import { PRACTICE_DOMAINS } from "../../services/practiceCenter";

const DECISION_LABELS = {
  increase: {
    label: "Stepping Up Difficulty",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  decrease: {
    label: "Reinforcement Step-Down",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  maintain: {
    label: "Maintaining Difficulty",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
  },
  maintain_at_maximum: {
    label: "Mastery at Hard",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  maintain_at_minimum: {
    label: "Foundational Easy",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  insufficient_evidence: {
    label: "Calibrating (Baseline Needed)",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export default function AdaptiveRecommendationPanel({
  recommendation,
  selectedTopic,
  selectedType,
  selectedDifficulty,
  selectedCount,
  selectedTimeLimit,
  isSubmitting,
  availableTopics = [],
  onSelectTopic,
  onSelectType,
  onSelectDifficulty,
  onSelectCount,
  onSelectTimeLimit,
  onStartAdaptiveSession,
}) {
  const rec = recommendation || {};
  const why = rec.whyThisPractice || {};
  const evidence = rec.evidenceProgress || {
    answered: 0,
    requiredAnswers: 5,
    sessions: 0,
    requiredSessions: 2,
  };
  const decisionMeta =
    DECISION_LABELS[rec.decision] || DECISION_LABELS.insufficient_evidence;
  const answerPct = Math.min(
    100,
    Math.round((evidence.answered / Math.max(1, evidence.requiredAnswers)) * 100)
  );
  const sessionPct = Math.min(
    100,
    Math.round((evidence.sessions / Math.max(1, evidence.requiredSessions)) * 100)
  );
  const weakConcepts = why.weakConcepts || [];

  const diffBadgeCls =
    rec.recommendedDifficulty === "hard"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : rec.recommendedDifficulty === "easy"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 border border-sky-200 text-sky-600">
            <FiSliders />
          </span>
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Personalized Practice
            </h2>
            <p className="text-xs text-slate-500">
              AI-guided session controls calibrated from your verified history
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${decisionMeta.cls}`}
        >
          {decisionMeta.label}
        </span>
      </div>

      {/* Why This Practice? Reasoning Box */}
      <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700">
            <FiHelpCircle />
            <span>Why This Practice?</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-indigo-700">
              {String(rec.type || selectedType).replace("_", " ")}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${diffBadgeCls}`}
            >
              Difficulty: {rec.recommendedDifficulty || "medium"}
            </span>
          </div>
        </div>

        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            <strong className="text-slate-900">
              Topic Focus ({rec.topic || selectedTopic}):
            </strong>{" "}
            {why.topicReason ||
              rec.reason ||
              `Focused on ${selectedTopic} based on your active practice priorities.`}
          </p>
          <p>
            <strong className="text-slate-900">Difficulty Choice:</strong>{" "}
            {why.difficultyReason ||
              rec.reason ||
              "Complete at least 5 answered questions across 2 sessions in a topic before difficulty adapts automatically."}
          </p>
        </div>

        {weakConcepts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 mr-1">
              Targeting Weak Concepts:
            </span>
            {weakConcepts.slice(0, 4).map((concept) => (
              <span
                key={concept}
                className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
              >
                {concept}
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Measured Prior Performance
            </span>
            {rec.previousPerformance?.available ? (
              <p className="font-semibold text-slate-800">
                Score:{" "}
                <span className="text-sky-700 font-bold">
                  {rec.previousPerformance.score ?? "—"}%
                </span>
                {" · "}
                Accuracy:{" "}
                <span className="text-emerald-700 font-bold">
                  {rec.previousPerformance.accuracy ?? "—"}%
                </span>
                {" · "}
                {rec.previousPerformance.sessions} session(s)
              </p>
            ) : (
              <p className="text-slate-500">
                No completed baseline for this topic yet.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Expected Learning Objective
            </span>
            <p className="text-slate-700 leading-snug">
              {rec.learningObjective ||
                `Establish a verified ${selectedTopic} baseline and surface concept gaps.`}
            </p>
          </div>
        </div>

        {/* Evidence threshold progress */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
              {rec.evidenceSufficient ? (
                <FiCheckCircle className="text-emerald-600" />
              ) : (
                <FiInfo className="text-amber-600" />
              )}
              Adaptive Evidence Threshold (5 answers across 2 sessions)
            </span>
            <span className="font-mono text-slate-500">
              {evidence.answered}/{evidence.requiredAnswers} answers ·{" "}
              {evidence.sessions}/{evidence.requiredSessions} sessions
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  evidence.answered >= 5 ? "bg-emerald-500" : "bg-sky-500"
                }`}
                style={{ width: `${answerPct}%` }}
              />
            </div>
            <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  evidence.sessions >= 2 ? "bg-emerald-500" : "bg-sky-500"
                }`}
                style={{ width: `${sessionPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Personalized Session Controls */}
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label
              htmlFor="adaptive-domain-select"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5"
            >
              Practice Domain
            </label>
            <select
              id="adaptive-domain-select"
              value={selectedType}
              onChange={(e) => onSelectType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-sky-500"
            >
              {PRACTICE_DOMAINS.map((domain) => (
                <option key={domain.type} value={domain.type}>
                  {domain.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="adaptive-topic-select"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5"
            >
              Topic / Skill Focus
            </label>
            <select
              id="adaptive-topic-select"
              value={selectedTopic}
              onChange={(e) => onSelectTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-sky-500"
            >
              {availableTopics.map((topicName) => (
                <option key={topicName} value={topicName}>
                  {topicName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
              Difficulty Mode
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {["adaptive", "easy", "medium", "hard"].map((diff) => (
                <button
                  key={diff}
                  type="button"
                  aria-label={`Adaptive difficulty ${diff}`}
                  onClick={() => onSelectDifficulty(diff)}
                  className={`py-1.5 rounded-lg border text-[11px] font-bold capitalize transition cursor-pointer ${
                    selectedDifficulty === diff
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
              Questions
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[5, 10, 15].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  aria-label={`Adaptive count ${cnt}Q`}
                  onClick={() => onSelectCount(cnt)}
                  className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                    selectedCount === cnt
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {cnt}Q
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
              Session Timing
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: "Untimed", mins: 0 },
                { label: "15 Mins", mins: 15 },
              ].map((t) => (
                <button
                  key={t.mins}
                  type="button"
                  aria-label={`Adaptive timing ${t.label}`}
                  onClick={() => onSelectTimeLimit(t.mins)}
                  className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer inline-flex items-center justify-center gap-1 ${
                    selectedTimeLimit === t.mins
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <FiClock className="text-[10px]" />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">
            {selectedDifficulty === "adaptive"
              ? rec.evidenceSufficient
                ? `Adaptive engine selects ${rec.recommendedDifficulty} difficulty and avoids repeat questions.`
                : `Calibrating baseline at ${rec.recommendedDifficulty} until 5 answers across 2 sessions exist.`
              : `Manual ${selectedDifficulty} difficulty with repeat prevention active.`}
          </span>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onStartAdaptiveSession}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 transition cursor-pointer"
          >
            <FiZap />
            <span>
              {isSubmitting
                ? "Preparing Session..."
                : rec.insufficientHistory
                ? `Start ${selectedTopic} Baseline`
                : `Start Adaptive ${selectedTopic}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
