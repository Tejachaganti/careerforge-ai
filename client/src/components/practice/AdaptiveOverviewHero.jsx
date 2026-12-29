import { Card, Badge, Button, ProgressBar } from "../ui/DesignSystem";
import { FiTrendingUp, FiTrendingDown, FiMinus, FiZap, FiActivity, FiCheckCircle, FiShield } from "react-icons/fi";

const CONFIDENCE_META = {
  verified: { label: "Verified Evidence", tone: "emerald" },
  developing: { label: "Developing Evidence", tone: "indigo" },
  insufficient: { label: "Calibrating Baseline", tone: "amber" },
};

function formatShortDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function AdaptiveOverviewHero({
  loading,
  coachSummary,
  learningProgress,
  overview,
  nextRecommendation,
  targetRole,
  topGapSkill,
  completedCount,
  attemptedCount,
  avgScore,
  avgAccuracy,
  isSubmitting,
  onStartAdaptiveSession,
}) {
  const adaptation = overview?.currentAdaptation;
  const focusTopic = overview?.currentFocus || nextRecommendation?.topic || topGapSkill || "JavaScript";
  const currentDifficulty = adaptation?.recommendedDifficulty || nextRecommendation?.recommendedDifficulty || "medium";
  const confidenceKey = coachSummary?.confidence || (adaptation?.evidenceSufficient ? "developing" : "insufficient");
  const confidenceBadge = CONFIDENCE_META[confidenceKey] || CONFIDENCE_META.insufficient;
  const timeline = learningProgress?.timeline || [];
  const delta = learningProgress?.delta;

  return (
    <div className="space-y-4">
      {/* Primary AI Practice Coach Hero */}
      <div className="rounded-2xl border border-violet-500/25 bg-gradient-to-br from-slate-900 via-[#131726] to-[#1a1530] p-5 md:p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                <FiActivity className="shrink-0" />
                AI Practice Coach
              </span>
              <Badge tone={confidenceBadge.tone} size="xs">
                <FiShield className="mr-1 text-[10px]" />
                {confidenceBadge.label}
              </Badge>
              {targetRole && (
                <Badge tone="indigo" size="xs">
                  Role: {targetRole}
                </Badge>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-black text-slate-100 leading-snug">
              {loading && completedCount === 0
                ? "Reviewing your practice history and skill signals…"
                : coachSummary?.headline || `Let's sharpen ${focusTopic} next.`}
            </h2>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {coachSummary?.message ||
                "Start a short adaptive session so I can observe your responses, identify concept-level weak areas, and calibrate difficulty from real performance."}
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <Button
              variant="gradient"
              size="md"
              disabled={isSubmitting}
              onClick={onStartAdaptiveSession}
            >
              <FiZap className="mr-1.5" />
              {isSubmitting ? "Preparing Session…" : coachSummary?.actionLabel || `Start ${focusTopic} Practice`}
            </Button>
            <span className="text-[11px] text-slate-400 sm:text-right">
              Focus: <strong className="text-slate-200">{focusTopic}</strong> ·{" "}
              <span className="capitalize text-violet-300 font-semibold">{currentDifficulty}</span>
            </span>
          </div>
        </div>

        {/* Measured Snapshot Strip (concise verified metrics without fake percentages) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800/90">
          <div className="rounded-xl bg-slate-950/60 border border-slate-800/90 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Tests Completed
            </span>
            <span className="text-lg font-black text-slate-100 mt-0.5 block">
              {completedCount}
            </span>
          </div>

          <div className="rounded-xl bg-slate-950/60 border border-slate-800/90 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Questions Attempted
            </span>
            <span className="text-lg font-black text-slate-100 mt-0.5 block">
              {attemptedCount}
            </span>
          </div>

          <div className="rounded-xl bg-slate-950/60 border border-slate-800/90 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Average Score
            </span>
            <span className="text-lg font-black text-violet-300 mt-0.5 block">
              {avgScore != null ? `${avgScore}%` : "—"}
            </span>
          </div>

          <div className="rounded-xl bg-slate-950/60 border border-slate-800/90 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Overall Accuracy
            </span>
            <span className="text-lg font-black text-emerald-400 mt-0.5 block">
              {avgAccuracy != null ? `${avgAccuracy}%` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Learning Progress Across Sessions */}
      <Card variant="default" className="p-4 md:p-5 border-slate-800 bg-slate-900/90 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {learningProgress?.direction === "improving" ? (
              <FiTrendingUp className="text-emerald-400" />
            ) : learningProgress?.direction === "declining" ? (
              <FiTrendingDown className="text-amber-300" />
            ) : (
              <FiMinus className="text-slate-400" />
            )}
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
                Learning Progress
              </h3>
              <p className="text-xs text-slate-400">
                {learningProgress?.headline || "Complete at least 2 sessions to measure cross-session improvement."}
              </p>
            </div>
          </div>

          {typeof delta === "number" && timeline.length >= 2 ? (
            <Badge tone={delta > 0 ? "emerald" : delta < 0 ? "amber" : "slate"} size="xs">
              {delta > 0 ? `+${delta}% across sessions` : delta < 0 ? `${delta}% recent shift` : "Steady trajectory"}
            </Badge>
          ) : (
            <Badge tone="slate" size="xs">
              {timeline.length}/2 sessions for trend
            </Badge>
          )}
        </div>

        {timeline.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-1">
            {timeline.map((step, idx) => (
              <div
                key={step.sessionId || idx}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-300 truncate">{step.topic}</span>
                  <span className="font-mono text-slate-400">{formatShortDate(step.completedAt) || `#${idx + 1}`}</span>
                </div>
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-sm font-black text-slate-100">
                    {step.accuracy != null ? `${step.accuracy}%` : step.score != null ? `${step.score}%` : "—"}
                  </span>
                  <span className="text-[10px] capitalize text-violet-300 font-semibold">
                    {step.difficulty}
                  </span>
                </div>
                <ProgressBar
                  value={step.accuracy ?? step.score ?? 0}
                  color={(step.accuracy ?? step.score ?? 0) >= 75 ? "emerald" : (step.accuracy ?? step.score ?? 0) >= 50 ? "indigo" : "amber"}
                  size="sm"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-400">
            <FiCheckCircle className="text-slate-500 shrink-0" />
            <span>No sessions completed yet — your accuracy timeline will populate automatically after your first practice attempt.</span>
          </div>
        )}
      </Card>
    </div>
  );
}
