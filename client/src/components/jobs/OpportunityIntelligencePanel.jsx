import { useState, useEffect, useCallback } from "react";
import opportunitiesService from "../../services/opportunities.service";
import {
  Card,
  Badge,
  Button,
  StatCard,
  Alert,
  SkillChip,
} from "../ui/DesignSystem";
import {
  FiCpu,
  FiShield,
  FiCheckCircle,
  FiAlertTriangle,
  FiBriefcase,
  FiTrendingUp,
  FiSliders,
  FiRefreshCw,
  FiExternalLink,
  FiArrowRight,
  FiTarget,
} from "react-icons/fi";

export function OpportunityIntelligencePanel({
  onSelectEmployer,
  onSelectJob,
  onOpenPreferences,
}) {
  const [intelligence, setIntelligence] = useState(null);
  const [employers, setEmployers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentResult, setAgentResult] = useState(null);
  const [agentQuery, setAgentQuery] = useState("");
  const [agentLocation, setAgentLocation] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [intelData, empList] = await Promise.all([
        opportunitiesService.getIntelligence(),
        opportunitiesService.listEmployers().catch(() => []),
      ]);
      setIntelligence(intelData || null);
      setEmployers(Array.isArray(empList) ? empList : []);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Could not load opportunity intelligence.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadData();
      }
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleRunAgent = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      setAgentRunning(true);
      setError(null);
      const res = await opportunitiesService.runAgentSweep({
        query: agentQuery.trim() || undefined,
        location: agentLocation.trim() || undefined,
        notify: false,
      });
      setAgentResult(res || null);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Automated Job Agent run failed.");
    } finally {
      setAgentRunning(false);
    }
  };

  const summary = intelligence?.summary || {};
  const coverage = intelligence?.coverage || null;
  const providerStatusList = Array.isArray(intelligence?.providerStatus)
    ? intelligence.providerStatus
    : [];
  const topMissingSkills = Array.isArray(intelligence?.topMissingSkills)
    ? intelligence.topMissingSkills
    : [];
  const activeEmployers = Array.isArray(intelligence?.activeEmployers)
    ? intelligence.activeEmployers
    : [];
  const topRecommendations = Array.isArray(intelligence?.topRecommendations)
    ? intelligence.topRecommendations
    : [];
  const recentRuns = Array.isArray(intelligence?.recentAgentRuns)
    ? intelligence.recentAgentRuns
    : [];
  const candidateSnapshot = intelligence?.candidateSnapshot || {};

  return (
    <div className="space-y-6" data-testid="opportunity-intelligence-panel">
      {/* Header & Preferences Snapshot */}
      <Card variant="default" className="p-5 md:p-6 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone="indigo" size="xs">
                VERIFIED INTELLIGENCE ENGINE
              </Badge>
              <span className="text-[11px] text-slate-300 font-medium">
                Zero fabricated jobs, zero auto-submit
              </span>
            </div>
            <h2 className="text-xl font-black tracking-tight text-white">
              Opportunity Intelligence & Automated Discovery Agent
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Live fit telemetry derived exclusively from persisted Official ATS &amp; market vacancies matched against your verified resume and structured preferences.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-300">
              <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/10">
                Skills Indexed: {candidateSnapshot.skillsCount ?? 0}
              </span>
              {candidateSnapshot.experienceLevel && (
                <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/10 capitalize">
                  Level: {candidateSnapshot.experienceLevel}
                </span>
              )}
              {candidateSnapshot.graduationYear && (
                <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/10">
                  Class of {candidateSnapshot.graduationYear}
                </span>
              )}
              {candidateSnapshot.workModePreference && candidateSnapshot.workModePreference !== "any" && (
                <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/10 capitalize">
                  Mode: {candidateSnapshot.workModePreference}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {onOpenPreferences && (
              <Button
                variant="secondary"
                size="sm"
                data-testid="intelligence-edit-preferences-btn"
                onClick={onOpenPreferences}
              >
                <FiSliders className="mr-1" /> Candidate Preferences
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="border-white/20 text-white hover:bg-white/10"
              onClick={loadData}
              disabled={loading}
            >
              <FiRefreshCw className={loading ? "animate-spin mr-1" : "mr-1"} /> Refresh
            </Button>
          </div>
        </div>
      </Card>

      {error && (
        <Alert tone="rose" title="Intelligence Notice" message={error} />
      )}

      {/* Telemetry Stat Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          icon={FiBriefcase}
          color="blue"
          title="Active Verified Pool"
          value={summary.totalDiscovered ?? summary.activeDiscoveredJobs ?? 0}
          subtitle="Non-expired persisted roles"
          badgeText={`${summary.officialSourceCount ?? summary.officialAtsJobs ?? 0} Official ATS`}
          badgeTone="indigo"
        />
        <StatCard
          icon={FiTrendingUp}
          color="emerald"
          title="Average Skill Fit"
          value={(() => {
            if (summary.averageMatchScore != null) return `${summary.averageMatchScore}%`;
            const scored = topRecommendations.filter((j) => Number.isFinite(j.matchScore ?? j.match?.score));
            if (scored.length === 0) return "N/A";
            return `${Math.round(scored.reduce((s, j) => s + (j.matchScore ?? j.match?.score ?? 0), 0) / scored.length)}%`;
          })()}
          subtitle="Across evaluated pool"
          badgeText="Grounded"
          badgeTone="emerald"
        />
        <StatCard
          icon={FiShield}
          color="purple"
          title="Eligible Opportunities"
          value={summary.eligibleCount ?? 0}
          subtitle="Meets or likely eligible"
          badgeText="Hard Gate"
          badgeTone="purple"
        />
        <StatCard
          icon={FiTarget}
          color="amber"
          title="Aggregators Excluded"
          value={summary.excludedAggregatorCount ?? summary.trackedApplications ?? 0}
          subtitle="Unverified leads blocked"
          badgeText="Official Only"
          badgeTone="amber"
        />
      </div>

      {/* Transparent Official Source Coverage Matrix */}
      {coverage && (
        <Card variant="default" className="p-4 space-y-2.5 text-xs" data-testid="coverage-telemetry-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <FiShield className="text-emerald-600" /> Official Coverage &amp; Verification Telemetry
            </h3>
            {coverage.lastSuccessfulRefresh && (
              <span className="text-[11px] text-slate-500">
                Last refresh: {new Date(coverage.lastSuccessfulRefresh).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center">
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-slate-900 text-sm">{coverage.registeredEmployers ?? 0}</div>
              <div className="text-[10px] text-slate-500">Registered Employers</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-emerald-700 text-sm">
                {coverage.ownershipVerifiedBoards ?? 0}/{coverage.boardsQueried ?? 0}
              </div>
              <div className="text-[10px] text-slate-500">Boards Verified</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-indigo-700 text-sm">{coverage.liveRolesRetrieved ?? 0}</div>
              <div className="text-[10px] text-slate-500">Live Official Roles</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-slate-900 text-sm">{coverage.indiaRelevantRoles ?? 0}</div>
              <div className="text-[10px] text-slate-500">India-Relevant</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-slate-900 text-sm">{coverage.fresherGraduateRoles ?? 0}</div>
              <div className="text-[10px] text-slate-500">Fresher / Grad</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-amber-700 text-sm">{coverage.unconfirmedAvailabilityRoles ?? 0}</div>
              <div className="text-[10px] text-slate-500">Unconfirmed Live</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="font-black text-rose-700 text-sm">
                {(coverage.expiredOrClosedExcluded ?? 0)} / {(coverage.providerFailures?.length ?? 0)}
              </div>
              <div className="text-[10px] text-slate-500">Expired / Failures</div>
            </div>
          </div>
          {providerStatusList.some((p) => p.available === false) && (
            <p className="text-[11px] text-amber-700 font-medium">
              Failed/timed-out providers: {providerStatusList.filter((p) => !p.available).map((p) => `${p.employer || p.provider} (${p.error || "unavailable"})`).join("; ")}
            </p>
          )}
        </Card>
      )}

      {/* Automated Job Agent Control */}
      <Card variant="default" className="p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FiCpu className="text-indigo-600" /> Automated Job Discovery Agent
            </h3>
            <p className="text-xs text-slate-500">
              Scans verified official employer ATS boards &amp; market feeds for your target profile. Ranks eligible roles without ever submitting automatically.
            </p>
          </div>
          <Badge tone="emerald" size="xs">
            Human-in-the-Loop Safe
          </Badge>
        </div>

        <form onSubmit={handleRunAgent} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <input
            type="text"
            value={agentQuery}
            onChange={(e) => setAgentQuery(e.target.value)}
            placeholder="Override role query (defaults to your Target Roles)"
            className="sm:col-span-5 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <input
            type="text"
            value={agentLocation}
            onChange={(e) => setAgentLocation(e.target.value)}
            placeholder="Override location (defaults to Preferred Locations)"
            className="sm:col-span-4 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            data-testid="run-discovery-agent-btn"
            disabled={agentRunning}
            className="sm:col-span-3"
          >
            {agentRunning ? (
              <>
                <FiRefreshCw className="animate-spin mr-1.5" /> Scanning Boards...
              </>
            ) : (
              <>
                <FiCpu className="mr-1.5" /> Run Discovery Agent
              </>
            )}
          </Button>
        </form>

        {agentResult && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                <FiCheckCircle className="text-emerald-600" />
                Agent Sweep Complete — {(agentResult.recommendations || []).length} Ranked Matches Found
              </span>
              <span className="text-[11px] text-indigo-700 font-semibold">
                Evaluated: {agentResult.run?.discoveredCount ?? agentResult.run?.evaluatedCount ?? 0} • Auto-Applied: 0 (Blocked by Governance)
              </span>
            </div>
            {(agentResult.recommendations || []).slice(0, 3).map((rec, i) => {
              const recJob = rec.job || rec;
              return (
                <div
                  key={recJob?.id || recJob?.jobKey || i}
                  className="flex items-center justify-between gap-2 bg-white rounded-lg border border-indigo-100 p-2.5"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{recJob?.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {recJob?.company} • {recJob?.location || "Not disclosed"} • {rec.eligibility?.eligibilityLabel || recJob?.eligibilityLabel || "Reviewed"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="indigo" size="xs">
                      {rec.match?.overallSuitabilityScore ?? recJob?.match?.overallSuitabilityScore ?? rec.match?.score ?? recJob?.matchScore ?? 0}% Suit.
                    </Badge>
                    {onSelectJob && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => onSelectJob(recJob)}
                      >
                        Inspect <FiArrowRight className="ml-1" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Two-Column Intelligence Breakdown: Missing Skills + Official Employer Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card variant="default" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <FiAlertTriangle className="text-amber-600" /> Top Missing Market Skills
            </h3>
            <Badge tone="amber" size="xs">
              Evidence Gaps
            </Badge>
          </div>
          {topMissingSkills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {topMissingSkills.map((item) => (
                <div
                  key={item.skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-xs font-semibold text-amber-900"
                >
                  <SkillChip name={item.skill} status="unverified" size="xs" />
                  <span className="text-[10px] text-amber-700 font-bold">×{item.demandCount}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Run Discovery or Automated Agent searches across official boards to surface recurring missing requirements.
            </p>
          )}
        </Card>

        <Card variant="default" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <FiCheckCircle className="text-emerald-600" /> Verified Official ATS Employers
            </h3>
            <Badge tone="emerald" size="xs">
              {employers.length} Integrated Boards
            </Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(employers.length > 0 ? employers : activeEmployers).map((emp) => {
              const name = emp.company || emp.companyName;
              const ats = emp.atsProvider || emp.atsType;
              const roleCount = emp.openRolesCount ?? emp.count;
              const boardLabel = ats ? `${name} (${ats})` : name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectEmployer && onSelectEmployer(name)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-semibold text-slate-700 hover:text-indigo-700 transition cursor-pointer"
                  title={emp.careerPortalUrl || emp.careersUrl || `Filter official openings at ${name}`}
                >
                  <span>{boardLabel}</span>
                  {roleCount != null && (
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-200/80 text-[10px] font-bold text-slate-700">
                      {roleCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Top Ranked Verified Opportunities */}
      <Card variant="default" className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Top Verified Opportunities Ranked for You
          </h3>
          <span className="text-[11px] text-slate-400">
            Sorted by Eligibility + Skill Match + Suitability
          </span>
        </div>
        {topRecommendations.length > 0 ? (
          <div className="space-y-2.5">
            {topRecommendations.map((job) => (
              <div
                key={job.id || job.jobKey}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900 truncate">{job.title}</span>
                    <Badge tone={job.sourceType === "official_ats" ? "emerald" : "slate"} size="xs">
                      {job.sourceType === "official_ats" ? `Official ATS (${job.atsType || "Verified"})` : job.source || "Market"}
                    </Badge>
                    <Badge
                      tone={job.eligibility?.eligible ? "indigo" : "amber"}
                      size="xs"
                    >
                      {job.eligibility?.eligibilityLabel || "Eligibility Checked"}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600">
                    {job.company} • {job.location || "Location not disclosed"} • Skill Fit: <strong>{job.matchScore ?? 0}%</strong> • Suitability: <strong>{job.overallSuitabilityScore ?? job.matchScore ?? 0}%</strong>
                  </p>
                  {job.explanation?.whyGoodMatch && (
                    <p className="text-[11px] text-slate-500">{job.explanation.whyGoodMatch}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onSelectJob && (
                    <Button variant="outline" size="xs" onClick={() => onSelectJob(job)}>
                      Inspect Details
                    </Button>
                  )}
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                    >
                      Source <FiExternalLink />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            No persisted verified opportunities yet. Search official roles in Discover or click &ldquo;Run Discovery Agent&rdquo; above.
          </p>
        )}
      </Card>

      {/* Recent Automated Agent Runs */}
      {recentRuns.length > 0 && (
        <Card variant="default" className="p-5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Recent Discovery Agent Audit Log
          </h3>
          <div className="space-y-1.5 text-xs">
            {recentRuns.map((run) => (
              <div
                key={run.runId}
                className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0 text-slate-600"
              >
                <span className="truncate font-medium text-slate-800">
                  Sweep {run.runId} {run.notificationCreated ? "• Alert Created" : ""}
                </span>
                <span className="shrink-0 text-[11px] text-slate-500">
                  {run.eligibleMatchesCount ?? run.matchedCount ?? 0} eligible / {run.discoveredCount ?? run.evaluatedCount ?? 0} scanned
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export default OpportunityIntelligencePanel;
