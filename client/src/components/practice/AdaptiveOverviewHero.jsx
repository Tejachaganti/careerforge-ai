import {
  FiActivity,
  FiCheckCircle,
  FiMinus,
  FiShield,
  FiTrendingDown,
  FiTrendingUp,
  FiZap,
} from "react-icons/fi";

const CONFIDENCE_META = {
  verified: {
    label: "Verified Evidence",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  developing: {
    label: "Developing Evidence",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
  },
  insufficient: {
    label: "Calibrating Baseline",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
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
  const focusTopic =
    overview?.currentFocus || nextRecommendation?.topic || topGapSkill || "JavaScript";
  const currentDifficulty =
    adaptation?.recommendedDifficulty ||
    nextRecommendation?.recommendedDifficulty ||
    "medium";
  const confidenceKey =
    coachSummary?.confidence ||
    (adaptation?.evidenceSufficient ? "developing" : "insufficient");
  const confidenceBadge = CONFIDENCE_META[confidenceKey] || CONFIDENCE_META.insufficient;
  const timeline = learningProgress?.timeline || [];
  const delta = learningProgress?.delta;

  return (
    <div className="space-y-4">
      {/* Primary AI Practice Coach Hero */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-sky-50/40 to-indigo-50/50 p-5 md:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-700">
                <FiActivity className="shrink-0" />
                AI Practice Coach
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${confidenceBadge.cls}`}
              >
                <FiShield className="text-[10px]" />
                {confidenceBadge.label}
              </span>
              {targetRole && (
                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Role: {targetRole}
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {loading && completedCount === 0
                ? "Reviewing your practice history and skill signals..."
                : coachSummary?.headline || `Let's sharpen ${focusTopic} next.`}
            </h2>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {coachSummary?.message ||
                "Start a short adaptive session so I can observe your responses, identify concept-level weak areas, and calibrate difficulty from real performance."}
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onStartAdaptiveSession}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 transition cursor-pointer"
            >
              <FiZap />
              <span>
                {isSubmitting
                  ? "Preparing Session..."
                  : coachSummary?.actionLabel || `Start ${focusTopic} Practice`}
              </span>
            </button>
            <span className="text-[11px] text-slate-500 sm:text-right">
              Focus: <strong className="text-slate-800">{focusTopic}</strong> ·{" "}
              <span className="capitalize text-sky-700 font-semibold">
                {currentDifficulty}
              </span>
            </span>
          </div>
        </div>

        {/* Measured Snapshot Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200/80">
          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Tests Completed
            </span>
            <span className="text-lg font-bold text-slate-900 mt-0.5 block">
              {completedCount}
            </span>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Questions Attempted
            </span>
            <span className="text-lg font-bold text-slate-900 mt-0.5 block">
              {attemptedCount}
            </span>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Average Score
            </span>
            <span className="text-lg font-bold text-sky-700 mt-0.5 block">
              {avgScore != null ? `${avgScore}%` : "—"}
            </span>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Overall Accuracy
            </span>
            <span className="text-lg font-bold text-emerald-700 mt-0.5 block">
              {avgAccuracy != null ? `${avgAccuracy}%` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Learning Progress Across Sessions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {learningProgress?.direction === "improving" ? (
              <FiTrendingUp className="text-emerald-600" />
            ) : learningProgress?.direction === "declining" ? (
              <FiTrendingDown className="text-amber-600" />
            ) : (
              <FiMinus className="text-slate-400" />
            )}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Learning Progress
              </h3>
              <p className="text-xs text-slate-500">
                {learningProgress?.headline ||
                  "Complete at least 2 sessions to measure cross-session improvement."}
              </p>
            </div>
          </div>

          {typeof delta === "number" && timeline.length >= 2 ? (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                delta > 0
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : delta < 0
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-slate-100 text-slate-700 border-slate-200"
              }`}
            >
              {delta > 0
                ? `+${delta}% across sessions`
                : delta < 0
                ? `${delta}% recent shift`
                : "Steady trajectory"}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {timeline.length}/2 sessions for trend
            </span>
          )}
        </div>

        {timeline.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-1">
            {timeline.map((step, idx) => {
              const pct = step.accuracy ?? step.score ?? 0;
              const barColor =
                pct >= 75
                  ? "bg-emerald-500"
                  : pct >= 50
                  ? "bg-sky-500"
                  : "bg-amber-500";
              return (
                <div
                  key={step.sessionId || idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-bold text-slate-700 truncate">
                      {step.topic}
                    </span>
                    <span className="font-mono text-slate-500">
                      {formatShortDate(step.completedAt) || `#${idx + 1}`}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-sm font-bold text-slate-900">
                      {step.accuracy != null
                        ? `${step.accuracy}%`
                        : step.score != null
                        ? `${step.score}%`
                        : "—"}
                    </span>
                    <span className="text-[10px] capitalize text-sky-700 font-semibold">
                      {step.difficulty}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-500">
            <FiCheckCircle className="text-slate-400 shrink-0" />
            <span>
              No sessions completed yet — your accuracy timeline will populate automatically after your first practice attempt.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
