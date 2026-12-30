import {
  FiAward,
  FiTrendingUp,
  FiTarget,
  FiLayers,
  FiCheckCircle,
  FiAlertCircle,
  FiArrowRight,
  FiShield,
} from "react-icons/fi";
import { Badge, Button, ProgressBar } from "../ui/DesignSystem";

export default function InterviewStudioDashboard({
  performanceData,
  historyList = [],
  interviewContext = null,
  customRole = "",
  onLaunchRecommended,
}) {
  const dimensions = performanceData?.dimensions || {};
  const criteria = performanceData?.criteriaBreakdown || {};
  const totalSessions = performanceData?.sessions ?? historyList.length;
  const trend = performanceData?.trend;
  const byType = performanceData?.byType || {};
  const progression = Array.isArray(performanceData?.progression)
    ? performanceData.progression
    : [];
  const skillTracking = performanceData?.skillTracking || {
    mastered: [],
    proficient: [],
    developing: [],
    weak: [],
  };
  const recommendedNext =
    performanceData?.recommendedNextInterview ||
    interviewContext?.recommendedNextInterview ||
    null;

  const avgOverall =
    performanceData?.overall?.score ??
    (typeof performanceData?.overall === "number" ? performanceData.overall : null) ??
    (historyList.length > 0
      ? Math.round(
          historyList
            .map((h) => h.overallScore ?? h.evaluation?.overallScore)
            .filter((v) => typeof v === "number")
            .reduce((a, b, _, arr) => a + b / arr.length, 0)
        ) || null
      : null);

  const metricCards = [
    {
      label: "Technical Depth",
      value: criteria.technicalCorrectness ?? dimensions.technical ?? null,
      color: "indigo",
    },
    {
      label: "Relevance",
      value: criteria.relevance ?? dimensions.relevance ?? null,
      color: "indigo",
    },
    {
      label: "Conceptual Clarity",
      value: criteria.conceptualUnderstanding ?? criteria.technicalCorrectness ?? null,
      color: "purple",
    },
    {
      label: "Communication",
      value: criteria.communicationClarity ?? dimensions.communication ?? null,
      color: "emerald",
    },
    {
      label: "Explanation Quality",
      value: criteria.explanationQuality ?? dimensions.confidence ?? null,
      color: "emerald",
    },
    {
      label: "Problem Solving",
      value: criteria.problemSolving ?? dimensions.problemSolving ?? null,
      color: "indigo",
    },
  ];

  const hasSkillTracking =
    (skillTracking.mastered?.length || 0) +
      (skillTracking.proficient?.length || 0) +
      (skillTracking.developing?.length || 0) +
      (skillTracking.weak?.length || 0) >
    0;

  return (
    <div className="space-y-6">
      {/* READINESS + 6 STRUCTURED CRITERIA */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Readiness Assessment
            </span>
            <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
              Interview Readiness
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Calibrated across technical accuracy, conceptual depth, problem solving, and written explanation clarity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {trend && trend.available && (
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                  trend.direction === "improving"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                <FiTrendingUp />{" "}
                {trend.direction === "improving"
                  ? `Improving (+${trend.difference || 5}%)`
                  : trend.direction === "declining"
                  ? `Needs Focus (${trend.difference}%)`
                  : "Performance Stable"}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-600">
              <FiShield className="text-indigo-600" /> AI / Rubric Text Scoring
            </span>
          </div>
        </div>

        {totalSessions > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="rounded-2xl bg-slate-950 text-white p-5 flex flex-col justify-between lg:col-span-4 shadow-sm">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Overall Readiness Score
                </span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-4xl lg:text-5xl font-black text-indigo-400">
                    {avgOverall != null ? `${avgOverall}%` : "—"}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">/ 100%</span>
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  {avgOverall >= 85
                    ? "Strong Interview Readiness: ready for senior technical and system design rounds."
                    : avgOverall >= 70
                    ? "Solid Baseline: sharpen weak concepts and edge-case depth to break into 85%+."
                    : "Developing: use adaptive follow-ups and targeted weak-concept practice."}
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {totalSessions} completed {totalSessions === 1 ? "session" : "sessions"}
                </span>
                {interviewContext?.resumeAvailable && (
                  <span className="text-emerald-400 font-semibold">Resume Linked</span>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {metricCards.map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    {m.label}
                  </span>
                  <div className="text-xl font-black text-slate-900">
                    {m.value != null ? `${m.value}%` : "—"}
                  </div>
                  <ProgressBar value={m.value || 0} color={m.color} size="sm" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center space-y-2">
            <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto text-lg">
              <FiAward />
            </div>
            <h4 className="font-bold text-slate-900 text-sm">Ready for your first Studio session</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Complete your first mock interview below to establish your real score baseline across all six evaluation criteria, topic mastery, and progression history.
            </p>
          </div>
        )}
      </div>

      {/* PROGRESSION + SKILL MASTERY + CATEGORY BREAKDOWN (WHEN STORED DATA EXISTS) */}
      {(progression.length > 0 || hasSkillTracking || Object.keys(byType).length > 0 || recommendedNext) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Score Progression & Category Performance */}
          <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Progress Over Time
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Score Progression &amp; Category Breakdown
                </h3>
              </div>
              <FiTrendingUp className="text-indigo-600" />
            </div>

            {progression.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-end gap-2 h-24 pt-2">
                  {progression.slice(-8).map((pt, i) => {
                    const val = Math.max(8, pt.overallScore ?? 0);
                    return (
                      <div
                        key={pt.sessionId || i}
                        className="flex-1 flex flex-col items-center gap-1 group"
                        title={`${pt.type || "interview"} (${pt.targetRole || ""}): ${pt.overallScore ?? 0}%`}
                      >
                        <span className="text-[10px] font-bold text-slate-600">
                          {pt.overallScore != null ? `${pt.overallScore}%` : "—"}
                        </span>
                        <div className="w-full max-w-[34px] h-16 bg-slate-100 rounded-lg overflow-hidden flex items-end">
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              val >= 80
                                ? "bg-emerald-500"
                                : val >= 65
                                ? "bg-indigo-500"
                                : "bg-amber-500"
                            }`}
                            style={{ height: `${Math.min(100, val)}%` }}
                          />
                        </div>
                        <span className="text-[9px] uppercase text-slate-400 truncate max-w-full">
                          {(pt.type || "S").slice(0, 4)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Complete at least one evaluated interview to chart chronological progression.
              </p>
            )}

            {Object.keys(byType).length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Category Performance
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(byType).map(([cat, stats]) => (
                    <div
                      key={cat}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="capitalize font-semibold text-slate-700 truncate">
                        {cat.replace(/_/g, " ")}
                      </span>
                      <Badge tone={stats.score >= 75 ? "emerald" : "indigo"} size="xs">
                        {stats.score != null ? `${stats.score}%` : "—"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Topic Exposure vs Mastery + Recommended Next Interview */}
          <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Adaptive Skill Memory
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Exposure vs. Mastery Tracker
                  </h3>
                </div>
                <FiLayers className="text-indigo-600" />
              </div>

              {hasSkillTracking ? (
                <div className="space-y-3 text-xs">
                  {skillTracking.weak?.length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1 mb-1.5">
                        <FiAlertCircle /> Needs Reinforcement (Prioritized Next)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {skillTracking.weak.slice(0, 6).map((s) => (
                          <span
                            key={s.skill}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold"
                          >
                            {s.skill} · {s.masteryScore}% ({s.attemptCount}x)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {(skillTracking.mastered?.length > 0 || skillTracking.proficient?.length > 0) && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1 mb-1.5">
                        <FiCheckCircle /> Verified Strong &amp; Mastered Topics
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[...(skillTracking.mastered || []), ...(skillTracking.proficient || [])]
                          .slice(0, 6)
                          .map((s) => (
                            <span
                              key={s.skill}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold"
                            >
                              ✓ {s.skill} · {s.masteryScore}%
                            </span>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Skill mastery distinguishes one-time exposure from repeated strong answers. Answer evaluated sessions to populate weak vs. mastered skills.
                </p>
              )}
            </div>

            {recommendedNext && (
              <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1">
                    <FiTarget /> Recommended Next Interview
                  </span>
                  <p className="text-xs font-bold text-slate-900 capitalize">
                    {(recommendedNext.type || "technical").replace(/_/g, " ")} ·{" "}
                    {recommendedNext.targetRole || customRole} (
                    {(recommendedNext.difficulty || "medium").toUpperCase()})
                  </p>
                  {recommendedNext.reason && (
                    <p className="text-[11px] text-slate-600">{recommendedNext.reason}</p>
                  )}
                </div>
                {onLaunchRecommended && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => onLaunchRecommended(recommendedNext)}
                  >
                    Launch Next <FiArrowRight className="ml-1" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
