import { useEffect, useState } from "react";
import {
  FiX,
  FiClock,
  FiActivity,
  FiAlertTriangle,
  FiGitCommit,
  FiShield,
  FiRefreshCw,
} from "react-icons/fi";
import workflowService from "../../services/workflow.service";
import { Badge, Button } from "../ui/DesignSystem";
import {
  formatDateTime,
  formatDurationMs,
  getExecutionStatusMeta,
  getStepProvenance,
  redactSensitiveText,
  resolveStepDisplayStatus,
  summarizeExecutionResult,
} from "../../utils/agentOperations";

function summarizeEventPayload(evt) {
  const p = evt?.payload;
  if (!p || typeof p !== "object") return "";
  const parts = [];
  if (p.name) parts.push(p.name);
  if (p.tool) parts.push(`tool: ${p.tool}`);
  if (p.code) parts.push(`code: ${p.code}`);
  if (p.progress !== undefined) parts.push(`${p.progress}%`);
  if (p.retryCount !== undefined && p.retryCount > 0) parts.push(`retry #${p.retryCount}`);
  if (p.reason) parts.push(redactSensitiveText(p.reason));
  if (p.error) parts.push(redactSensitiveText(p.error));
  return parts.join(" • ");
}

export function WorkflowDetailDrawer({ workflow, onClose }) {
  const [reloadTick, setReloadTick] = useState(0);
  const [eventsState, setEventsState] = useState({
    workflowId: null,
    tick: -1,
    events: [],
    error: null,
  });

  const workflowId = workflow?.workflowId || workflow?._id;
  const loadingEvents =
    Boolean(workflowId) &&
    (eventsState.workflowId !== workflowId || eventsState.tick !== reloadTick);
  const events = eventsState.workflowId === workflowId ? eventsState.events : [];
  const eventsError = eventsState.workflowId === workflowId ? eventsState.error : null;

  useEffect(() => {
    if (!workflowId) return undefined;
    let ignore = false;

    workflowService
      .getWorkflowEvents(workflowId)
      .then((list) => {
        if (!ignore) {
          const sorted = [...(Array.isArray(list) ? list : [])].sort(
            (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
          );
          setEventsState({
            workflowId,
            tick: reloadTick,
            events: sorted,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (!ignore) {
          setEventsState({
            workflowId,
            tick: reloadTick,
            events: [],
            error: err?.response?.data?.message || err.message || "Unable to load event timeline.",
          });
        }
      });

    return () => {
      ignore = true;
    };
  }, [workflowId, reloadTick]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!workflow) return null;

  const wfMeta = getExecutionStatusMeta(workflow.status);
  const steps = Array.isArray(workflow.steps) ? workflow.steps : [];
  const requestId = workflow.metadata?.requestId || null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Workflow execution details"
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                Workflow Execution Drawer
              </span>
              <Badge tone={wfMeta.tone} size="xs">
                {wfMeta.label}
              </Badge>
              {requestId && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                  Trace: {requestId}
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {workflow.title || workflow.type || "Autonomous Workflow"}
            </h2>
            <p className="text-xs text-slate-500 font-mono truncate">
              {workflow.workflowId} • {workflow.type}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workflow details"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Progress</span>
            <span className="text-sm font-bold text-slate-900">{workflow.progress ?? 0}%</span>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Step Index</span>
            <span className="text-sm font-bold text-slate-900">
              {Math.min((workflow.currentStepIndex ?? 0) + 1, Math.max(steps.length, 1))} / {steps.length}
            </span>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Started</span>
            <span className="text-[11px] font-semibold text-slate-700">
              {formatDateTime(workflow.startedAt || workflow.createdAt)}
            </span>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Completed</span>
            <span className="text-[11px] font-semibold text-slate-700">
              {workflow.completedAt ? formatDateTime(workflow.completedAt) : "In progress"}
            </span>
          </div>
        </div>

        {workflow.error?.message && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2.5">
            <FiAlertTriangle className="text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">
                Execution Failure {workflow.error.code ? `(${workflow.error.code})` : ""}
              </p>
              <p>{redactSensitiveText(workflow.error.message)}</p>
            </div>
          </div>
        )}

        {/* Steps & Provenance */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <FiShield className="text-indigo-600" />
            <span>Step Pipeline & Provenance</span>
          </h3>
          <div className="space-y-2.5">
            {steps.map((step, idx) => {
              const displayStatus = resolveStepDisplayStatus(step);
              const meta = getExecutionStatusMeta(displayStatus);
              const prov = getStepProvenance(step);
              const duration = formatDurationMs(step.startedAt, step.completedAt);

              return (
                <div
                  key={step.stepId || idx}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-slate-900 truncate">
                        {step.name || step.tool}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {prov?.isFallback && (
                        <Badge tone="amber" size="xs">
                          Fallback Used
                        </Badge>
                      )}
                      {duration && (
                        <span className="text-[10px] font-mono text-slate-500">
                          {duration}
                        </span>
                      )}
                      <Badge tone={meta.tone} size="xs">
                        {meta.label}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>
                      Agent: <strong className="text-slate-700 font-mono">{prov?.agentId || step.agent}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Tool: <strong className="text-slate-700 font-mono">{step.tool}</strong>
                    </span>
                    {Array.isArray(prov?.upstreamArtifacts) && prov.upstreamArtifacts.length > 0 && (
                      <>
                        <span>•</span>
                        <span>
                          Handoff from:{" "}
                          <strong className="text-indigo-700 font-mono">
                            {prov.upstreamArtifacts.join(", ")}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                    {summarizeExecutionResult(step)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chronological WorkflowEvent Timeline */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <FiActivity className="text-indigo-600" />
              <span>Chronological Event Timeline</span>
            </h3>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setReloadTick((n) => n + 1)}
              disabled={loadingEvents}
            >
              <FiRefreshCw className={`mr-1 ${loadingEvents ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>

          {loadingEvents ? (
            <div className="rounded-xl border border-slate-200 p-4 text-xs text-slate-500">
              Loading workflow events…
            </div>
          ) : eventsError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {eventsError}
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500 text-center">
              No audit events recorded for this workflow yet.
            </div>
          ) : (
            <ol className="space-y-2 border-l-2 border-indigo-100 pl-4 ml-1.5">
              {events.map((evt, index) => {
                const evtReqId = evt.metadata?.requestId;
                const payloadText = summarizeEventPayload(evt);

                return (
                  <li key={evt.eventId || evt._id || index} className="relative text-xs">
                    <span className="absolute -left-[23px] top-1.5 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-white" />
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900 flex items-center gap-1">
                          <FiGitCommit className="text-indigo-500" />
                          {evt.type}
                        </span>
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <FiClock className="text-[10px]" />
                          {formatDateTime(evt.createdAt)}
                        </span>
                      </div>
                      {payloadText && (
                        <p className="text-[11px] text-slate-600">{payloadText}</p>
                      )}
                      {(evt.stepId || evtReqId) && (
                        <div className="flex flex-wrap gap-2 text-[10px] text-slate-400 font-mono">
                          {evt.stepId && <span>step: {evt.stepId}</span>}
                          {evtReqId && <span>requestId: {evtReqId}</span>}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

export default WorkflowDetailDrawer;
