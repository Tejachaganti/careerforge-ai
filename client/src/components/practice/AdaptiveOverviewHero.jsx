import { Card, Badge } from "../ui/DesignSystem";
import { FiTrendingUp, FiTarget, FiCheckCircle, FiSliders, FiActivity } from "react-icons/fi";

function formatTrendLabel(trend) {
  if (!trend?.available) return "Needs 2+ sessions";
  if (trend.direction === "improving") return `Improving (+${trend.difference || 0}%)`;
  if (trend.direction === "declining") return `Declining (${trend.difference || 0}%)`;
  return "Stable";
}

export default function AdaptiveOverviewHero({
  loading,
  overview,
  nextRecommendation,
  targetRole,
  topGapSkill,
  completedCount,
  attemptedCount,
  avgScore,
  avgAccuracy,
  skillIntelligence,
}) {
  const adaptation = overview?.currentAdaptation;
  const threshold = nextRecommendation?.evidenceProgress || {
    answered: adaptation?.answered ?? 0,
    requiredAnswers: adaptation?.requiredAnswers ?? 5,
    sessions: adaptation?.sessions ?? 0,
    requiredSessions: adaptation?.requiredSessions ?? 2,
  };
  const evidenceSufficient = Boolean(adaptation?.evidenceSufficient);
  const currentDifficulty = adaptation?.recommendedDifficulty || nextRecommendation?.recommendedDifficulty || "medium";
  const focusTopic = overview?.currentFocus || nextRecommendation?.topic || topGapSkill || "JavaScript";
  const trend = overview?.trend;
  const weakestSkill = skillIntelligence?.improvingSkills?.[0];
  const strongestSkill = skillIntelligence?.strongSkills?.[0];

  return (
    <div className="space-y-4">
      {/* Three-column immediate signal strip: Where you stand / What needs improvement / What to practice next */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/95 via-slate-900 to-[#18142b] p-4 sm:p-5 shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5 border-b md:border-b-0 md:border-r border-slate-800/90 pb-3 md:pb-0 md:pr-4">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-violet-300">
              <FiActivity className="shrink-0" />
              <span>Where You Stand</span>
            </div>
            <p className="text-sm font-bold text-slate-100">
              {loading && completedCount === 0
                ? "Checking practice history…"
                : completedCount > 0
                ? `${avgAccuracy !== null ? `${avgAccuracy}% accuracy` : "Baseline active"} across ${completedCount} session${completedCount === 1 ? "" : "s"}`
                : "No completed practice baseline yet"}
            </p>
            <p className="text-xs text-slate-400">
              {strongestSkill
                ? `Strongest verified area: ${strongestSkill.skill}${strongestSkill.accuracy != null ? ` (${strongestSkill.accuracy}%)` : ""}`
                : `Target Role: ${targetRole}`}
            </p>
          </div>

          <div className="space-y-1.5 border-b md:border-b-0 md:border-r border-slate-800/90 pb-3 md:pb-0 md:pr-4">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <FiTarget className="shrink-0" />
              <span>Needs Improvement</span>
            </div>
            <p className="text-sm font-bold text-slate-100">
              {weakestSkill
                ? `${weakestSkill.skill}${weakestSkill.accuracy != null ? ` (${weakestSkill.accuracy}% accuracy)` : " (Needs baseline)"}`
                : "No measured weak areas yet"}
            </p>
            <p className="text-xs text-slate-400">
              {skillIntelligence?.weakConcepts?.[0]
                ? `Top concept gap: ${skillIntelligence.weakConcepts[0].concept} (${skillIntelligence.weakConcepts[0].incorrectCount} missed)`
                : "Complete a session to surface concept-level weak areas"}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-300">
              <FiCheckCircle className="shrink-0" />
              <span>Practice Next</span>
            </div>
            <p className="text-sm font-bold text-slate-100">
              {focusTopic} · <span className="capitalize text-violet-300">{currentDifficulty}</span>
            </p>
            <p className="text-xs text-slate-400">
              {evidenceSufficient
                ? `Adaptive engine active (${threshold.answered} answers across ${threshold.sessions} sessions)`
                : `Calibration: ${threshold.answered}/${threshold.requiredAnswers} answers · ${threshold.sessions}/${threshold.requiredSessions} sessions`}
            </p>
          </div>
        </div>
      </div>

      {/* Measured Practice KPI Strip (never fabricated) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card variant="default" className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tests Completed
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-100">
              {completedCount}
            </span>
            <span className="text-xs text-slate-400">sessions</span>
          </div>
        </Card>

        <Card variant="default" className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Questions Attempted
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-slate-100">
              {attemptedCount}
            </span>
            <span className="text-xs text-slate-400">questions</span>
          </div>
        </Card>

        <Card variant="default" className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Average Score
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-violet-300">
              {avgScore != null ? `${avgScore}%` : "—"}
            </span>
            <span className="text-xs text-slate-400">mastery</span>
          </div>
        </Card>

        <Card variant="default" className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Overall Accuracy
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl lg:text-3xl font-black text-emerald-400">
              {avgAccuracy != null ? `${avgAccuracy}%` : "—"}
            </span>
            <span className="text-xs text-slate-400">
              <FiTrendingUp className="inline mr-1 text-[11px]" />
              {formatTrendLabel(trend)}
            </span>
          </div>
        </Card>

        <Card variant="default" className="p-4 col-span-2 lg:col-span-1 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Adaptive Focus
            </span>
            <Badge tone={evidenceSufficient ? "emerald" : "amber"} size="xs">
              {evidenceSufficient ? "Adapted" : "Calibrating"}
            </Badge>
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge tone="indigo" size="xs">{targetRole}</Badge>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold capitalize text-sky-300">
                <FiSliders className="text-[10px]" /> {currentDifficulty}
              </span>
            </div>
            <span className="text-xs font-bold text-slate-200 block truncate">
              Focus: {focusTopic}
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
