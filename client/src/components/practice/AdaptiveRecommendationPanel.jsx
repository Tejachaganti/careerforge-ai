import { Card, Badge, Button, ProgressBar } from "../ui/DesignSystem";
import { PRACTICE_DOMAINS } from "../../services/practiceCenter";
import { FiCpu, FiZap, FiClock, FiSliders, FiInfo, FiCheckCircle } from "react-icons/fi";

const DECISION_LABELS = {
  increase: { label: "Stepping Up Difficulty", tone: "emerald" },
  decrease: { label: "Reinforcement Step-Down", tone: "amber" },
  maintain: { label: "Maintaining Difficulty", tone: "indigo" },
  maintain_at_maximum: { label: "Mastery at Hard", tone: "emerald" },
  maintain_at_minimum: { label: "Foundational Easy", tone: "amber" },
  insufficient_evidence: { label: "Insufficient History for Adaptation", tone: "slate" },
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
  const evidence = rec.evidenceProgress || { answered: 0, requiredAnswers: 5, sessions: 0, requiredSessions: 2 };
  const decisionMeta = DECISION_LABELS[rec.decision] || DECISION_LABELS.insufficient_evidence;
  const answerPct = Math.min(100, Math.round((evidence.answered / Math.max(1, evidence.requiredAnswers)) * 100));
  const sessionPct = Math.min(100, Math.round((evidence.sessions / Math.max(1, evidence.requiredSessions)) * 100));

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-5 border-slate-800 bg-slate-900/90">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-300">
            <FiCpu />
          </span>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-100">
              AI Adaptive Practice Engine
            </h2>
            <p className="text-xs text-slate-400">
              Calibrates questions from verified performance and Career Context weak areas
            </p>
          </div>
        </div>
        <Badge tone={decisionMeta.tone} size="xs">
          {decisionMeta.label}
        </Badge>
      </div>

      {/* Actionable AI Recommendation Card (Measured vs Recommendation clearly distinguished) */}
      <div className="rounded-xl border border-violet-500/25 bg-[#151828] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300 block">
              Recommended Next Session
            </span>
            <h3 className="text-base font-black text-slate-100 mt-0.5">
              {rec.topic || selectedTopic}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="indigo" size="xs">{String(rec.type || selectedType).replace("_", " ")}</Badge>
            <Badge tone={rec.recommendedDifficulty === "hard" ? "rose" : rec.recommendedDifficulty === "easy" ? "emerald" : "amber"} size="xs">
              Difficulty: {rec.recommendedDifficulty || "medium"}
            </Badge>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {rec.reason || "Complete at least 5 answered questions across 2 sessions in a topic before difficulty adapts automatically."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Measured Prior Performance
            </span>
            {rec.previousPerformance?.available ? (
              <p className="font-semibold text-slate-200">
                Score: <span className="text-violet-300 font-bold">{rec.previousPerformance.score ?? "—"}%</span>
                {" · "}
                Accuracy: <span className="text-emerald-400 font-bold">{rec.previousPerformance.accuracy ?? "—"}%</span>
                {" · "}
                {rec.previousPerformance.sessions} session(s)
              </p>
            ) : (
              <p className="text-slate-400">
                No completed baseline for this topic yet.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Expected Learning Objective
            </span>
            <p className="text-slate-200 leading-snug">
              {rec.learningObjective || `Establish a verified ${selectedTopic} baseline and surface concept gaps.`}
            </p>
          </div>
        </div>

        {/* Strict 5-answer / 2-session evidence threshold progress */}
        <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300 inline-flex items-center gap-1.5">
              {rec.evidenceSufficient ? (
                <FiCheckCircle className="text-emerald-400" />
              ) : (
                <FiInfo className="text-amber-300" />
              )}
              Adaptive Evidence Threshold (5 answers across 2 sessions)
            </span>
            <span className="font-mono text-slate-400">
              {evidence.answered}/{evidence.requiredAnswers} answers · {evidence.sessions}/{evidence.requiredSessions} sessions
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <ProgressBar value={answerPct} color={evidence.answered >= 5 ? "emerald" : "indigo"} size="sm" />
            <ProgressBar value={sessionPct} color={evidence.sessions >= 2 ? "emerald" : "indigo"} size="sm" />
          </div>
        </div>
      </div>

      {/* Focused Adaptive Session Configuration */}
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label htmlFor="adaptive-domain-select" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Practice Domain
            </label>
            <select
              id="adaptive-domain-select"
              value={selectedType}
              onChange={(e) => onSelectType(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none focus:border-violet-400"
            >
              {PRACTICE_DOMAINS.filter((d) => !d.isExternalRoute).map((domain) => (
                <option key={domain.type} value={domain.type}>
                  {domain.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="adaptive-topic-select" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Topic / Skill Focus
            </label>
            <select
              id="adaptive-topic-select"
              value={selectedTopic}
              onChange={(e) => onSelectTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none focus:border-violet-400"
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
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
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
                      ? "border-violet-400 bg-violet-500/20 text-violet-200"
                      : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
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
                      ? "border-violet-400 bg-violet-500/20 text-violet-200"
                      : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {cnt}Q
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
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
                      ? "border-violet-400 bg-violet-500/20 text-violet-200"
                      : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500"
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
          <span className="text-[11px] text-slate-400 inline-flex items-center gap-1.5">
            <FiSliders className="text-violet-300" />
            {selectedDifficulty === "adaptive"
              ? rec.evidenceSufficient
                ? `Adaptive engine selects ${rec.recommendedDifficulty} based on verified evidence.`
                : `Calibrating baseline at ${rec.recommendedDifficulty} until 5 answers across 2 sessions exist.`
              : `Manual ${selectedDifficulty} difficulty selected.`}
          </span>
          <Button
            variant="gradient"
            size="md"
            disabled={isSubmitting}
            onClick={onStartAdaptiveSession}
          >
            <FiZap className="mr-1.5" />
            {isSubmitting
              ? "Preparing Adaptive Session…"
              : rec.insufficientHistory
              ? `Start ${selectedTopic} Baseline`
              : `Start Adaptive ${selectedTopic}`}
          </Button>
        </div>
      </div>
    </Card>
  );
}
