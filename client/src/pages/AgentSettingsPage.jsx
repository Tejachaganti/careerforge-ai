import { useState, useEffect } from "react";
import {
  Card,
  Badge,
  Button,
  PageHeader,
  Alert,
} from "../components/ui/DesignSystem";
import {
  FiSave,
  FiLock,
  FiCpu,
  FiSliders,
  FiCheckCircle,
} from "react-icons/fi";
import careerAgentService from "../services/careerAgent.service";

const DEFAULT_PERMISSIONS = [
  {
    id: "find_jobs",
    title: "Find Jobs",
    description: "Scan and discover relevant job postings matching your active career profile.",
    state: "ALLOWED",
    sensitive: false,
  },
  {
    id: "filter_jobs",
    title: "Filter Jobs",
    description: "Filter opportunities by role, location, remote preference, and required tech stack.",
    state: "ALLOWED",
    sensitive: false,
  },
  {
    id: "save_jobs",
    title: "Save Jobs",
    description: "Bookmark matching opportunities to your Job Tracker for review.",
    state: "ALLOWED",
    sensitive: false,
  },
  {
    id: "prepare_applications",
    title: "Prepare Applications",
    description: "Generate tailored cover letters and resume alignments stored as drafts.",
    state: "APPROVAL_REQUIRED",
    sensitive: false,
  },
  {
    id: "submit_applications",
    title: "Submit Applications",
    description: "Submit external job applications. Consequential action strictly requiring human confirmation.",
    state: "APPROVAL_REQUIRED",
    sensitive: true,
  },
  {
    id: "update_resume",
    title: "Update Resume Alignment",
    description: "Adjust targeted keywords and ATS formatting based on target role requirements.",
    state: "APPROVAL_REQUIRED",
    sensitive: false,
  },
  {
    id: "create_learning_plans",
    title: "Create Learning Plans",
    description: "Dynamically generate roadmaps and skill milestones from skill-gap diagnostics.",
    state: "ALLOWED",
    sensitive: false,
  },
  {
    id: "start_practice_sessions",
    title: "Start Practice Sessions",
    description: "Pre-load domain practice and coding questions based on recent performance weaknesses.",
    state: "ALLOWED",
    sensitive: false,
  },
  {
    id: "send_notifications",
    title: "Send Notifications",
    description: "Notify you of high-match job opportunities, application status changes, and learning milestones.",
    state: "ALLOWED",
    sensitive: false,
  },
];

export function AgentSettingsPage() {
  const [autonomyLevel, setAutonomyLevel] = useState("assisted");
  const [maxApplicationsPerDay, setMaxApplicationsPerDay] = useState(5);
  const [minMatchScore, setMinMatchScore] = useState(70);
  const [permissions, setPermissions] = useState(() => {
    try {
      const saved = localStorage.getItem("careerforge_agent_permissions");
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return DEFAULT_PERMISSIONS;
  });

  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    let ignore = false;
    async function loadBackendSettings() {
      try {
        const data = await careerAgentService.getAgentSettings();
        if (!ignore && data) {
          if (data.autonomyLevel) setAutonomyLevel(data.autonomyLevel);
          if (data.maxApplicationsPerDay != null) setMaxApplicationsPerDay(data.maxApplicationsPerDay);
          if (data.minMatchScore != null) setMinMatchScore(data.minMatchScore);
          if (data.permissions && typeof data.permissions === "object") {
            setPermissions((prev) =>
              prev.map((p) => {
                const remoteState = data.permissions[p.id];
                return remoteState ? { ...p, state: remoteState } : p;
              })
            );
          }
        }
      } catch (err) {
        console.warn("Could not fetch remote agent settings, using local defaults:", err);
      }
    }

    loadBackendSettings();
    return () => {
      ignore = true;
    };
  }, []);

  const handleStateChange = (permId, nextState) => {
    setPermissions((prev) =>
      prev.map((p) => {
        if (p.id === permId) {
          // Sensitive actions cannot bypass approval
          if (p.sensitive && nextState === "ALLOWED") {
            return { ...p, state: "APPROVAL_REQUIRED" };
          }
          return { ...p, state: nextState };
        }
        return p;
      })
    );
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setErrorMessage(null);
      const permMap = {};
      permissions.forEach((p) => {
        permMap[p.id] = p.state;
      });

      const payload = {
        autonomyLevel,
        maxApplicationsPerDay: Number(maxApplicationsPerDay),
        minMatchScore: Number(minMatchScore),
        permissions: permMap,
      };

      localStorage.setItem("careerforge_agent_permissions", JSON.stringify(permissions));
      localStorage.setItem("careerforge_agent_settings", JSON.stringify(payload));

      await careerAgentService.updateAgentSettings(payload);

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to persist settings:", err);
      setErrorMessage(err?.response?.data?.message || err.message || "Failed to persist settings.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Safety & Governance"
        title="Autonomous Agent Settings & Guardrails"
        description="Configure autonomous behavior, safety guardrails, daily dispatch caps, and human-in-the-loop approval thresholds."
        actions={
          <Button variant="primary" size="sm" disabled={isSaving} onClick={handleSave}>
            <FiSave className="mr-1.5" /> {isSaving ? "Saving..." : "Save Settings"}
          </Button>
        }
      />

      {/* Security Architecture Alert */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-900 flex items-start gap-3">
        <FiLock className="text-base text-indigo-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Backend-Enforced Authorization</p>
          <p className="text-indigo-800 leading-relaxed">
            Sensitive actions like submitting job applications are safeguarded at the backend API level. The AI agent cannot dispatch submissions without your explicit review and authorization in the Human Approval Center.
          </p>
        </div>
      </div>

      {savedSuccess && (
        <Alert
          tone="emerald"
          title="Settings Saved"
          message="Your autonomous agent governance parameters and permission matrix have been synchronized."
        />
      )}

      {errorMessage && (
        <Alert
          tone="rose"
          title="Save Failed"
          message={errorMessage}
        />
      )}

      {/* Autonomy Level & Daily Limits Card */}
      <Card className="p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FiCpu className="text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Autonomy Mode & Operational Limits</h3>
          </div>
          <Badge tone="indigo" size="xs">System Level</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Manual */}
          <div
            onClick={() => setAutonomyLevel("manual")}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              autonomyLevel === "manual"
                ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900">Manual Mode</h4>
              {autonomyLevel === "manual" && <FiCheckCircle className="text-indigo-600 text-sm" />}
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Recommendations only, no automated actions.
            </p>
          </div>

          {/* Assisted */}
          <div
            onClick={() => setAutonomyLevel("assisted")}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              autonomyLevel === "assisted"
                ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900">Assisted Mode (Recommended)</h4>
              {autonomyLevel === "assisted" && <FiCheckCircle className="text-indigo-600 text-sm" />}
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Pre-screens, drafts, and queues applications for human approval.
            </p>
          </div>

          {/* Autonomous */}
          <div
            onClick={() => setAutonomyLevel("autonomous")}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              autonomyLevel === "autonomous"
                ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900">Autonomous Mode</h4>
              {autonomyLevel === "autonomous" && <FiCheckCircle className="text-indigo-600 text-sm" />}
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              End-to-end execution within approved thresholds and daily dispatch caps.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Maximum Applications Per Day (Cap)
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={maxApplicationsPerDay}
              onChange={(e) => setMaxApplicationsPerDay(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <p className="text-[11px] text-slate-400 mt-1">Default: 5 applications / 24 hours.</p>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Minimum Match Score Threshold (%)
            </label>
            <input
              type="number"
              min={50}
              max={100}
              value={minMatchScore}
              onChange={(e) => setMinMatchScore(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <p className="text-[11px] text-slate-400 mt-1">Default: 70% minimum match score.</p>
          </div>
        </div>
      </Card>

      {/* Permissions List */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <FiSliders className="text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">Action Permission Matrix</h3>
        </div>
        {permissions.map((perm) => {
          const isAllowed = perm.state === "ALLOWED";
          const isApproval = perm.state === "APPROVAL_REQUIRED";
          const isDisabled = perm.state === "DISABLED";

          return (
            <Card
              key={perm.id}
              variant="default"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:border-slate-300 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">
                    {perm.title}
                  </h4>
                  {perm.sensitive && (
                    <Badge tone="rose" size="xs">
                      Consequential Action
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {perm.description}
                </p>
              </div>

              {/* State Selector Buttons */}
              <div className="flex items-center gap-1.5 shrink-0 bg-slate-100 p-1 rounded-xl">
                {/* Allowed */}
                <button
                  type="button"
                  disabled={perm.sensitive}
                  onClick={() => handleStateChange(perm.id, "ALLOWED")}
                  title={perm.sensitive ? "Consequential actions require approval" : "Allowed autonomously"}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all cursor-pointer ${
                    isAllowed
                      ? "bg-white text-emerald-700 shadow-xs font-bold"
                      : "text-slate-500 hover:text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Allowed
                </button>

                {/* Approval Required */}
                <button
                  type="button"
                  onClick={() => handleStateChange(perm.id, "APPROVAL_REQUIRED")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all cursor-pointer ${
                    isApproval
                      ? "bg-white text-amber-800 shadow-xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Approval Required
                </button>

                {/* Disabled */}
                <button
                  type="button"
                  onClick={() => handleStateChange(perm.id, "DISABLED")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all cursor-pointer ${
                    isDisabled
                      ? "bg-white text-slate-900 shadow-xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  Disabled
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default AgentSettingsPage;
