import { useSearchParams } from "react-router-dom";
import PageHeader from "../components/ui/PageHeader";
import JobTracker from "../components/jobs/JobTracker";
import SavedJobAlertsPanel from "../components/jobs/SavedJobAlertsPanel";
import { OpportunityIntelligencePanel } from "../components/jobs/OpportunityIntelligencePanel";
import { OpportunityPreferencesDrawer } from "../components/jobs/OpportunityPreferencesDrawer";
import { JobMatchAnalyzerPage } from "./JobMatchAnalyzerPage";
import { ExternalJobMatchAnalyzer } from "../components/jobs/ExternalJobMatchAnalyzer";
import { Badge, Button } from "../components/ui/DesignSystem";
import {
  FiSearch,
  FiTarget,
  FiLayers,
  FiCpu,
  FiSliders,
} from "react-icons/fi";
import { useState } from "react";

const OPPORTUNITY_TABS = [
  {
    id: "discover",
    label: "Discover",
    icon: FiSearch,
    badge: null,
  },
  {
    id: "matches",
    label: "Matches",
    icon: FiTarget,
    badge: "AI Grounded",
  },
  {
    id: "intelligence",
    label: "Intelligence",
    icon: FiCpu,
    badge: "Agent",
  },
  {
    id: "applications",
    label: "Applications",
    icon: FiLayers,
    badge: null,
  },
];

export function OpportunitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  // 1. Resolve canonical active view: "discover" | "matches" | "intelligence" | "applications" | "details"
  const rawView = searchParams.get("view");
  const currentView =
    rawView === "matches"
      ? "matches"
      : rawView === "intelligence"
      ? "intelligence"
      : rawView === "applications"
      ? "applications"
      : rawView === "details"
      ? "details"
      : "discover";

  // 2. Sub-tab state for Matches view: "discovered" vs "external"
  const rawMatchMode = searchParams.get("mode");
  const matchSubTab = rawMatchMode === "external" ? "external" : "discovered";

  // 3. Tab switching with URL state synchronization
  const handleTabChange = (viewId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("view", viewId);
    if (viewId !== "details") {
      nextParams.delete("jobId");
    }
    setSearchParams(nextParams);
  };

  const handleMatchSubTabChange = (subTab) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("view", "matches");
    nextParams.set("mode", subTab);
    setSearchParams(nextParams);
  };

  // Header dynamic titles
  const headerDetails = {
    discover: {
      eyebrow: "Opportunity Discovery",
      title: "Discover Roles & Market Opportunities",
      description:
        "Real-time live job search, personalized fit scores, automated search alerts, and one-click application staging.",
    },
    matches: {
      eyebrow: "Match Intelligence Center",
      title: "Multidimensional Job Match Analyzer",
      description:
        "Grounded 4-factor alignment, hard eligibility verification, and external job description evaluation against your verified evidence.",
    },
    applications: {
      eyebrow: "Pipeline & Submissions",
      title: "Tracked Applications & Human Sign-off",
      description:
        "Manage stage progression, review AI-tailored application packages, enforce explicit approval gates, and track interview status.",
    },
    intelligence: {
      eyebrow: "AI Job Intelligence Agent",
      title: "Opportunity Intelligence & Discovery Agent",
      description:
        "Verified employer market signals, missing skills telemetry, candidate fit preferences, and automated discovery sweeps without auto-submit.",
    },
    details: {
      eyebrow: "Opportunity Profile",
      title: "Job Profile & Match Analysis",
      description:
        "Full role responsibilities, qualification breakdown, company intelligence, and one-click actions.",
    },
  }[currentView];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Page Header */}
      <PageHeader
        eyebrow={headerDetails.eyebrow}
        title={headerDetails.title}
        description={headerDetails.description}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              data-testid="open-preferences-btn"
              onClick={() => setPreferencesOpen(true)}
              className="flex items-center gap-1.5"
            >
              <FiSliders className="text-indigo-600 text-xs" />
              Preferences
            </Button>
            {currentView !== "discover" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTabChange("discover")}
                className="flex items-center gap-1.5"
              >
                <FiSearch className="text-indigo-600 text-xs" />
                Find Roles
              </Button>
            )}
            {currentView !== "matches" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTabChange("matches")}
                className="flex items-center gap-1.5"
              >
                <FiTarget className="text-indigo-600 text-xs" />
                Analyze Fit
              </Button>
            )}
            {currentView !== "applications" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTabChange("applications")}
                className="flex items-center gap-1.5"
              >
                <FiLayers className="text-indigo-600 text-xs" />
                View Pipeline
              </Button>
            )}
          </div>
        }
      />

      {/* 2. Canonical Top Tab Navigation Bar */}
      <div className="border-b border-slate-200 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        <nav className="flex space-x-2 sm:space-x-4 -mb-px min-w-max" aria-label="Opportunities Navigation">
          {OPPORTUNITY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              currentView === tab.id || (tab.id === "discover" && currentView === "details");

            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 py-3 px-3 sm:px-4 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition-all cursor-pointer ${
                  isActive
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
                }`}
              >
                <Icon className={`text-sm ${isActive ? "text-indigo-600" : "text-slate-400"}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <Badge tone={isActive ? "indigo" : "slate"} size="xs" className="hidden sm:inline-flex">
                    {tab.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 3. View Content Switching */}

      {/* VIEW A: DISCOVER (or DETAILS with slideover open) */}
      {(currentView === "discover" || currentView === "details") && (
        <div className="space-y-6">
          <SavedJobAlertsPanel />
          <JobTracker mode="jobs" />
        </div>
      )}

      {/* VIEW B: MATCHES (Consolidated Discovered + External JD Matcher) */}
      {currentView === "matches" && (
        <div className="space-y-6">
          {/* Matches Mode Switcher */}
          <div className="flex items-center justify-between gap-3 bg-slate-50 p-2 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleMatchSubTabChange("discovered")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  matchSubTab === "discovered"
                    ? "bg-white text-indigo-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Discovered & Saved Jobs
              </button>
              <button
                onClick={() => handleMatchSubTabChange("external")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  matchSubTab === "external"
                    ? "bg-white text-indigo-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                External Job Match Analyzer
              </button>
            </div>

            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Canonical 4-Factor Weighted Engine (Skills 50% • Exp 10% • Title 15% • Loc 25%)
            </span>
          </div>

          {matchSubTab === "discovered" ? (
            <JobMatchAnalyzerPage />
          ) : (
            <ExternalJobMatchAnalyzer
              onJobSaved={() => {
                // Background notification or sync
              }}
              onApplicationPrepared={() => {
                // Background notification or sync
              }}
            />
          )}
        </div>
      )}

      {/* VIEW C: INTELLIGENCE & AUTOMATED AGENT */}
      {currentView === "intelligence" && (
        <div className="space-y-6">
          <OpportunityIntelligencePanel
            onOpenPreferences={() => setPreferencesOpen(true)}
            onSelectEmployer={(employerName) => {
              const nextParams = new URLSearchParams(searchParams);
              nextParams.set("view", "discover");
              nextParams.set("company", employerName);
              nextParams.set("officialOnly", "true");
              setSearchParams(nextParams);
            }}
            onSelectJob={(job) => {
              if (typeof window !== "undefined") {
                window.__CAREERFORGE_SELECTED_JOB__ = job;
              }
              const nextParams = new URLSearchParams(searchParams);
              nextParams.set("view", "discover");
              if (job?.id || job?._id || job?.jobKey) {
                nextParams.set("jobId", String(job.id || job._id || job.jobKey));
              }
              if (job?.title) {
                nextParams.set("q", job.title);
              }
              setSearchParams(nextParams);
            }}
          />
        </div>
      )}

      {/* VIEW D: APPLICATIONS (Pipeline, Stages, Approval Gate) */}
      {currentView === "applications" && (
        <div className="space-y-6">
          <JobTracker mode="applications" />
        </div>
      )}

      <OpportunityPreferencesDrawer
        isOpen={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
        onSaved={() => {
          setPreferencesOpen(false);
        }}
      />
    </div>
  );
}

export default OpportunitiesPage;
