import { useState, useEffect } from "react";
import careerAgentService from "../services/careerAgent.service";
import workflowService from "../services/workflow.service";
import {
  Badge,
  Button,
  PageHeader,
  EmptyState,
  Alert,
  Skeleton,
} from "../components/ui/DesignSystem";
import WorkflowDetailDrawer from "../components/workflows/WorkflowDetailDrawer";
import {
  buildAgentActivityRecords,
  formatRelativeTime,
  getExecutionStatusMeta,
} from "../utils/agentOperations";
import {
  FiActivity,
  FiClock,
  FiCode,
  FiAward,
  FiMessageSquare,
  FiBriefcase,
  FiFileText,
  FiRefreshCw,
  FiZap,
  FiArrowRight,
  FiEye,
} from "react-icons/fi";

function getActivityIcon(type) {
  switch (type) {
    case "interview":
      return FiAward;
    case "communication":
      return FiMessageSquare;
    case "coding":
    case "practice":
      return FiCode;
    case "job":
    case "jobs":
      return FiBriefcase;
    case "resume":
      return FiFileText;
    case "workflow":
      return FiActivity;
    default:
      return FiZap;
  }
}

function getActivityColor(type) {
  switch (type) {
    case "interview":
      return "text-emerald-600 bg-emerald-50 border-emerald-200";
    case "communication":
      return "text-violet-600 bg-violet-50 border-violet-200";
    case "coding":
    case "practice":
      return "text-indigo-600 bg-indigo-50 border-indigo-200";
    case "job":
    case "jobs":
      return "text-amber-600 bg-amber-50 border-amber-200";
    case "resume":
      return "text-purple-600 bg-purple-50 border-purple-200";
    case "workflow":
      return "text-indigo-700 bg-indigo-50 border-indigo-200";
    default:
      return "text-slate-600 bg-slate-50 border-slate-200";
  }
}

const EXECUTION_STATE_FILTERS = [
  { id: "ALL", label: "All" },
  { id: "COMPLETED", label: "Completed" },
  { id: "PARTIAL", label: "Partial" },
  { id: "FAILED", label: "Failed" },
  { id: "TIMED_OUT", label: "Timed Out" },
  { id: "AWAITING_APPROVAL", label: "Awaiting Approval" },
  { id: "WORKFLOW", label: "Workflows" },
  { id: "PRACTICE", label: "Practice" },
  { id: "INTERVIEW", label: "Interview" },
  { id: "JOB", label: "Job" },
  { id: "RESUME", label: "Resume" },
];

export function AgentActivityPage() {
  const [snapshot, setSnapshot] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterKey, setFilterKey] = useState("ALL");
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      try {
        setError(null);
        const [snapRes, wfRes, actRes] = await Promise.allSettled([
          careerAgentService.getCommandCenterSnapshot(),
          workflowService.listWorkflows({ limit: 30 }),
          careerAgentService.listActions(50),
        ]);

        if (!ignore) {
          if (snapRes.status === "fulfilled") {
            setSnapshot(snapRes.value);
          }
          if (wfRes.status === "fulfilled") {
            setWorkflows(wfRes.value?.workflows || []);
          }
          if (actRes.status === "fulfilled") {
            setActions(actRes.value || []);
          }
          if (
            snapRes.status === "rejected" &&
            wfRes.status === "rejected" &&
            actRes.status === "rejected"
          ) {
            setError("Unable to load agent execution records from backend.");
          }
        }
      } catch (err) {
        console.error("Failed to load agent activity:", err);
        if (!ignore) {
          setError("Unable to load agent execution records.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  const records = buildAgentActivityRecords({
    workflows,
    actions,
    recentActivity: snapshot?.recentActivity || [],
  });

  const filteredEvents = records.filter((evt) => {
    if (filterKey === "ALL") return true;
    const key = filterKey.toLowerCase();
    if (["completed", "partial", "failed", "timed_out", "awaiting_approval"].includes(key)) {
      return evt.status === key;
    }
    return evt.type === key;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agent Audit"
        title="AI Agent Activity Log"
        description="Live audit trail of agent executions, workflow handoffs, provenance, timeouts, and approval gates."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              setRefreshKey((k) => k + 1);
            }}
          >
            <FiRefreshCw className="mr-1.5" /> Refresh Log
          </Button>
        }
      />

      {error && (
        <Alert tone="rose" title="Activity Load Error" message={error} />
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {EXECUTION_STATE_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterKey(f.id)}
            className={`px-3 py-1.5 rounded-xl font-bold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
              filterKey === f.id
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : filteredEvents.length > 0 ? (
        <div className="space-y-2.5">
          {filteredEvents.map((evt) => {
            const Icon = getActivityIcon(evt.type);
            const color = getActivityColor(evt.type);
            const statusMeta = getExecutionStatusMeta(evt.status);

            return (
              <div
                key={evt.id}
                className="p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-indigo-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${color}`}>
                    <Icon className="text-base" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {evt.title}
                      </p>
                      <Badge tone={statusMeta.tone} size="xs">
                        {statusMeta.label}
                      </Badge>
                      {evt.isFallback && (
                        <Badge tone="amber" size="xs">
                          Fallback
                        </Badge>
                      )}
                    </div>

                    {evt.description && (
                      <p className="text-xs text-slate-600 truncate">
                        {evt.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                      <span>agent: {evt.agent}</span>
                      <span>•</span>
                      <span>tool: {evt.tool}</span>
                      {evt.duration && (
                        <>
                          <span>•</span>
                          <span>duration: {evt.duration}</span>
                        </>
                      )}
                      {evt.requestId && (
                        <>
                          <span>•</span>
                          <span>trace: {evt.requestId}</span>
                        </>
                      )}
                      {Array.isArray(evt.handoffs) && evt.handoffs.length > 0 && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-indigo-700">
                            handoff: {evt.handoffs.join(" → ")} <FiArrowRight className="text-[10px]" /> {evt.tool}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  {evt.score !== null && evt.score !== undefined && (
                    <span className="text-xs font-black text-slate-900">
                      {evt.score}%
                    </span>
                  )}
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <FiClock className="text-[10px]" />
                    {formatRelativeTime(evt.timestamp)}
                  </p>
                  {evt.workflowRef && (
                    <button
                      type="button"
                      onClick={() => setSelectedWorkflow(evt.workflowRef)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <FiEye className="text-xs" /> Inspect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={FiActivity}
          title="No logged activity found"
          description="Run an autonomous workflow, practice session, or mock interview to inspect verified execution traces."
        />
      )}

      {selectedWorkflow && (
        <WorkflowDetailDrawer
          workflow={selectedWorkflow}
          onClose={() => setSelectedWorkflow(null)}
        />
      )}
    </div>
  );
}

export default AgentActivityPage;
