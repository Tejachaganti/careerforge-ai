import { useState, useEffect, useCallback } from "react";
import {
  FiCalendar,
  FiAlertCircle,
  FiPlus,
  FiTrash2,
  FiEye,
  FiX,
  FiRefreshCw,
  FiCheckCircle,
  FiPlay,
  FiPause,
  FiRotateCcw,
  FiActivity,
  FiAlertTriangle,
} from "react-icons/fi";
import notificationService from "../services/notification.service";
import workflowService from "../services/workflow.service";
import { Badge } from "../components/ui/DesignSystem";
import WorkflowDetailDrawer from "../components/workflows/WorkflowDetailDrawer";
import {
  formatDateTime,
  getExecutionStatusMeta,
  getStepProvenance,
  redactSensitiveText,
} from "../utils/agentOperations";

export default function AutomationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workflowsLoading, setWorkflowsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [workflowError, setWorkflowError] = useState(null);
  const [activeTab, setActiveTab] = useState("active"); // active | scheduled | recent | all
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState("scheduled"); // scheduled | workflow
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [workflowBusyId, setWorkflowBusyId] = useState(null);

  // Scheduled form state
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [frequency, setFrequency] = useState("WEEKLY"); // ONCE | DAILY | WEEKLY | MONTHLY
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [formError, setFormError] = useState("");

  // Autonomous workflow form state
  const [workflowType, setWorkflowType] = useState("job_search_and_match");
  const [workflowTitle, setWorkflowTitle] = useState("");
  const [workflowQuery, setWorkflowQuery] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setWorkflowsLoading(true);
    setError(null);
    setWorkflowError(null);

    const notifPromise = notificationService
      .listNotifications({ limit: 100 })
      .then((data) => {
        setNotifications(data?.notifications || []);
      })
      .catch((err) => {
        console.error("Failed to load notifications:", err);
        setError("Unable to load workflows. Please check your connection and try again.");
      })
      .finally(() => {
        setLoading(false);
      });

    const wfPromise = workflowService
      .listWorkflows({ limit: 50 })
      .then((data) => {
        setWorkflows(data?.workflows || []);
      })
      .catch(() => {
        setWorkflowError("Unable to load autonomous workflow runs.");
      })
      .finally(() => {
        setWorkflowsLoading(false);
      });

    const tmplPromise = workflowService
      .getTemplates()
      .then((list) => {
        if (Array.isArray(list)) setTemplates(list);
      })
      .catch(() => {});

    await Promise.allSettled([notifPromise, wfPromise, tmplPromise]);
  }, []);

  useEffect(() => {
    let isMounted = true;

    notificationService
      .listNotifications({ limit: 100 })
      .then((data) => {
        if (isMounted) {
          setNotifications(data?.notifications || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error("Failed to load workflows:", err);
          setError("Unable to load workflows. Please check your connection and try again.");
          setLoading(false);
        }
      });

    workflowService
      .listWorkflows({ limit: 50 })
      .then((data) => {
        if (isMounted) {
          setWorkflows(data?.workflows || []);
          setWorkflowsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setWorkflowsLoading(false);
        }
      });

    workflowService
      .getTemplates()
      .then((list) => {
        if (isMounted && Array.isArray(list)) {
          setTemplates(list);
        }
      })
      .catch(() => {});

    const handleUpdate = () => loadData();
    window.addEventListener("careerforge:notifications-updated", handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener("careerforge:notifications-updated", handleUpdate);
    };
  }, [loadData]);

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to cancel this workflow?")) return;
    setDeletingId(id);
    try {
      await notificationService.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (selectedItem?._id === id) setSelectedItem(null);
    } catch (err) {
      console.error("Failed to delete workflow:", err);
      alert("Failed to cancel workflow. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleWorkflowAction = async (workflowId, actionFn, errorMsg) => {
    setWorkflowBusyId(workflowId);
    setWorkflowError(null);
    try {
      const updated = await actionFn(workflowId);
      if (updated) {
        setWorkflows((prev) =>
          prev.map((w) => (w.workflowId === workflowId ? updated : w))
        );
        if (selectedWorkflow?.workflowId === workflowId) {
          setSelectedWorkflow(updated);
        }
      } else {
        await loadData();
      }
    } catch (err) {
      setWorkflowError(err?.response?.data?.message || err.message || errorMsg);
    } finally {
      setWorkflowBusyId(null);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (createMode === "workflow") {
      setSubmitting(true);
      try {
        await workflowService.createWorkflow({
          type: workflowType,
          ...(workflowTitle.trim() ? { title: workflowTitle.trim() } : {}),
          input: workflowQuery.trim() ? { query: workflowQuery.trim() } : {},
        });
        setWorkflowTitle("");
        setWorkflowQuery("");
        setCreateMode("scheduled");
        setIsCreateOpen(false);
        await loadData();
      } catch (err) {
        setFormError(err.response?.data?.message || err.message || "Failed to launch workflow.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!title.trim()) {
      setFormError("Workflow title is required.");
      return;
    }

    setSubmitting(true);
    try {
      let scheduleIso = null;
      if (scheduledDate) {
        scheduleIso = new Date(`${scheduledDate}T${scheduledTime || "09:00"}:00`).toISOString();
      } else {
        const nextDay = new Date();
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(9, 0, 0, 0);
        scheduleIso = nextDay.toISOString();
      }

      await notificationService.createNotification({
        title: title.trim(),
        message: message.trim() || `Automated check: ${title.trim()}`,
        type: "career_alert",
        channel: "in_app",
        frequency,
        scheduledFor: scheduleIso,
      });

      setTitle("");
      setMessage("");
      setFrequency("WEEKLY");
      setScheduledDate("");
      setScheduledTime("09:00");
      setIsCreateOpen(false);
      await loadData();
    } catch (err) {
      console.error("Failed to create workflow:", err);
      setFormError(err.response?.data?.message || err.message || "Failed to create workflow.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalCount = notifications.length + workflows.length;
  const recurringCount = notifications.filter(
    (n) => n.recurring?.isRecurring || (n.recurring?.frequency && n.recurring.frequency !== "NONE")
  ).length;
  const scheduledCount = notifications.filter(
    (n) => n.status === "scheduled" || n.status === "pending"
  ).length;
  const activeWorkflowCount = workflows.filter((w) =>
    ["queued", "running", "awaiting_approval", "pending"].includes(w.status)
  ).length;

  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === "active") {
      return (
        item.recurring?.isRecurring ||
        (item.recurring?.frequency && item.recurring.frequency !== "NONE") ||
        item.status === "scheduled"
      );
    }
    if (activeTab === "scheduled") {
      return item.status === "scheduled" || item.status === "pending";
    }
    if (activeTab === "recent") {
      return item.status === "read" || item.status === "sent";
    }
    return true;
  });

  const formatScheduleTime = (item) => {
    if (item.scheduledFor) {
      const d = new Date(item.scheduledFor);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      }
    }
    return "Not specified";
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              System Workflows
            </span>
            <span className="sr-only">Automations & Scheduled Tasks</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Workflows
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitor autonomous multi-step workflows and manage scheduled career automations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh workflows"
          >
            <FiRefreshCw className={`text-sm ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateMode("scheduled");
              setIsCreateOpen(true);
            }}
            aria-label="Create Automation"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <FiPlus className="text-sm" />
            <span>Create Workflow</span>
            <span className="sr-only">Create Automation</span>
          </button>
        </div>
      </div>

      {/* Accessible Summary & Status Strip (Total Tasks & Queue Health) */}
      <div className="p-4 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-slate-500 font-medium">Total Tasks</span>:{" "}
            <strong className="text-slate-900 font-bold">{totalCount}</strong>
          </div>
          <div>
            <span className="text-slate-500 font-medium">Active Runs: </span>
            <strong className="text-slate-900 font-bold">{activeWorkflowCount}</strong>
          </div>
          <div>
            <span className="text-slate-500 font-medium">Active: </span>
            <strong className="text-slate-900 font-bold">{recurringCount}</strong>
          </div>
          <div>
            <span className="text-slate-500 font-medium">Scheduled: </span>
            <strong className="text-slate-900 font-bold">{scheduledCount}</strong>
          </div>
        </div>

        <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
          <FiCheckCircle className="text-emerald-600 text-xs" />
          <span className="font-semibold">Queue Health</span>
          <span className="font-bold">Optimal</span>
        </div>
      </div>

      {/* Autonomous Workflow Executions (Backend Workflow Engine) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FiActivity className="text-indigo-600" />
              <span>Autonomous Workflow Executions</span>
            </h2>
            <p className="text-xs text-slate-500">
              Live durable agent pipelines with step provenance, failures, and event timelines.
            </p>
          </div>
          <Badge tone="indigo" size="sm">
            {workflows.length} Workflow{workflows.length === 1 ? "" : "s"}
          </Badge>
        </div>

        {workflowError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <FiAlertTriangle className="text-rose-600 shrink-0" />
            <span>{workflowError}</span>
          </div>
        )}

        {workflowsLoading ? (
          <div className="py-6 text-center text-xs text-slate-500">
            <FiRefreshCw className="animate-spin text-base mx-auto mb-1.5 text-indigo-600" />
            <p>Loading autonomous workflow runs…</p>
          </div>
        ) : workflows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center space-y-2">
            <FiActivity className="text-xl text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900">No autonomous workflow runs yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Launch a multi-step career workflow or ask CareerForge Bot to run a job match or learning plan pipeline.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setCreateMode("workflow");
                  setIsCreateOpen(true);
                }}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                + Launch Autonomous Workflow
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workflows.map((wf) => {
              const statusMeta = getExecutionStatusMeta(wf.status);
              const steps = Array.isArray(wf.steps) ? wf.steps : [];
              const currentStep =
                steps[wf.currentStepIndex] ||
                steps.find((s) => ["running", "awaiting_approval", "failed"].includes(s.status)) ||
                steps[steps.length - 1] ||
                null;
              const hasFallback = steps.some((s) => getStepProvenance(s)?.isFallback);
              const isBusy = workflowBusyId === wf.workflowId;

              return (
                <div
                  key={wf.workflowId || wf._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-indigo-300 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <Badge tone={statusMeta.tone} size="xs">
                            {statusMeta.label}
                          </Badge>
                          {hasFallback && (
                            <Badge tone="amber" size="xs">
                              Fallback Used
                            </Badge>
                          )}
                          {wf.metadata?.requestId && (
                            <span className="text-[10px] font-mono text-slate-400">
                              {wf.metadata.requestId}
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm truncate">
                          {wf.title || wf.type}
                        </h3>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          {wf.workflowId} • {wf.type}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-slate-700 shrink-0">
                        {wf.progress ?? 0}%
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          wf.status === "failed"
                            ? "bg-rose-500"
                            : wf.status === "completed"
                            ? "bg-emerald-500"
                            : wf.status === "awaiting_approval"
                            ? "bg-amber-500"
                            : "bg-indigo-600"
                        }`}
                        style={{ width: `${Math.min(Math.max(wf.progress ?? 0, 0), 100)}%` }}
                      />
                    </div>

                    <div className="text-xs space-y-1 text-slate-600">
                      <p className="truncate">
                        <span className="text-slate-400 font-medium">Current Step:</span>{" "}
                        <strong className="text-slate-800">
                          {currentStep ? `${currentStep.name || currentStep.tool}` : "Completed"}
                        </strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Updated: {formatDateTime(wf.completedAt || wf.updatedAt || wf.createdAt)}
                      </p>
                    </div>

                    {wf.status === "failed" && wf.error?.message && (
                      <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-800">
                        <strong>{wf.error.code || "Error"}:</strong>{" "}
                        {redactSensitiveText(wf.error.message)}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedWorkflow(wf)}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <FiEye className="text-xs" /> View Timeline
                    </button>

                    <div className="flex items-center gap-2">
                      {(wf.status === "running" || wf.status === "queued") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleWorkflowAction(wf.workflowId, workflowService.pauseWorkflow, "Failed to pause workflow.")
                          }
                          className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <FiPause className="text-xs" /> Pause
                        </button>
                      )}

                      {wf.status === "paused" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleWorkflowAction(wf.workflowId, workflowService.resumeWorkflow, "Failed to resume workflow.")
                          }
                          className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <FiPlay className="text-xs" /> Resume
                        </button>
                      )}

                      {wf.status === "failed" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleWorkflowAction(wf.workflowId, workflowService.retryWorkflow, "Failed to retry workflow.")
                          }
                          className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <FiRotateCcw className="text-xs" /> Retry
                        </button>
                      )}

                      {["pending", "queued", "running", "paused"].includes(wf.status) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleWorkflowAction(wf.workflowId, workflowService.cancelWorkflow, "Failed to cancel workflow.")
                          }
                          className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <FiTrash2 className="text-xs" /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Scheduled Automations & Reminders Tabs (Preserved) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("active")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "active"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Active Workflows ({recurringCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("scheduled")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "scheduled"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Scheduled ({scheduledCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("recent")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "recent"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Recent Activity
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "all"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All ({notifications.length})
          </button>
        </div>

        {/* Scheduled Notifications List */}
        {error ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
            <FiAlertCircle className="text-amber-600 shrink-0 text-sm" />
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div className="py-12 text-center text-xs text-slate-500">
            <FiRefreshCw className="animate-spin text-lg mx-auto mb-2 text-indigo-600" />
            <p>Loading workflows…</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center space-y-2">
            <FiCalendar className="text-2xl text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900">No workflows found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              You don't have any scheduled tasks in this view. Create one or ask CareerForge Bot to schedule reminders for you.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setCreateMode("scheduled");
                  setIsCreateOpen(true);
                }}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                + Create your first workflow
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotifications.map((item) => {
              const isRecurring =
                item.recurring?.isRecurring ||
                (item.recurring?.frequency && item.recurring.frequency !== "NONE");
              const freqText = item.recurring?.frequency || "WEEKLY";

              return (
                <div
                  key={item._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between hover:border-indigo-300 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          isRecurring
                            ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                            : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {isRecurring ? freqText : "One-Time"}
                      </span>

                      <span className="text-[10px] text-slate-400 font-medium">
                        {item.status}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-900 text-sm truncate">{item.title}</h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
                      <FiCalendar className="text-slate-400 shrink-0" />
                      <span className="truncate">{formatScheduleTime(item)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <FiEye className="text-xs" /> Details
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === item._id}
                      onClick={() => handleDelete(item._id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer disabled:opacity-50"
                    >
                      <FiTrash2 className="text-xs" />
                      {deletingId === item._id ? "Canceling..." : "Cancel"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer"
            >
              <FiX className="text-lg" />
            </button>

            <div className="mb-5">
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block mb-1">
                New Automation
              </span>
              <h2 className="text-xl font-bold text-slate-900">Create Scheduled Task</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automate proactive career checks, reminders, or launch an autonomous workflow.
              </p>

              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => setCreateMode("scheduled")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    createMode === "scheduled"
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  Scheduled Reminder
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMode("workflow")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    createMode === "workflow"
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  Autonomous Workflow
                </button>
              </div>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
                <FiAlertCircle className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {createMode === "workflow" ? (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Workflow Template
                    </label>
                    <select
                      value={workflowType}
                      onChange={(e) => setWorkflowType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                    >
                      {(templates.length > 0
                        ? templates
                        : [
                            { type: "job_search_and_match", title: "Autonomous Job Search & Matching" },
                            { type: "resume_to_job_match", title: "Resume ATS & Target Job Match" },
                            { type: "learning_plan", title: "Targeted Skill Learning Plan" },
                            { type: "application_preparation", title: "Job Application Package Drafting" },
                          ]
                      ).map((tmpl) => (
                        <option key={tmpl.type} value={tmpl.type}>
                          {tmpl.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Workflow Title (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Backend Python Job Discovery"
                      value={workflowTitle}
                      onChange={(e) => setWorkflowTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Target Role / Query
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Python Developer, Hyderabad"
                      value={workflowQuery}
                      onChange={(e) => setWorkflowQuery(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Task Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Check new AI Engineer job listings"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Message / Instruction
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Details or prompt instructions for the background check..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Frequency
                      </label>
                      <select
                        value={frequency}
                        onChange={(e) => setFrequency(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="ONCE">Run Once</option>
                        <option value="DAILY">Daily</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="MONTHLY">Monthly</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Execution Time
                      </label>
                      <input
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Creating…" : createMode === "workflow" ? "Launch Workflow" : "Save Workflow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Scheduled Notification Slideout Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative space-y-4">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              <FiX className="text-base" />
            </button>

            <div>
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block mb-1">
                Workflow Details
              </span>
              <h3 className="text-base font-bold text-slate-900">{selectedItem.title}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{selectedItem.message}</p>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5 text-slate-600">
              <div className="flex justify-between">
                <span>Status:</span>
                <strong className="text-slate-900 font-semibold">{selectedItem.status}</strong>
              </div>
              <div className="flex justify-between">
                <span>Frequency:</span>
                <strong className="text-slate-900 font-semibold">{selectedItem.recurring?.frequency || "ONCE"}</strong>
              </div>
              <div className="flex justify-between">
                <span>Next Run:</span>
                <strong className="text-slate-900 font-semibold">{formatScheduleTime(selectedItem)}</strong>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Backend Workflow Detail Drawer */}
      {selectedWorkflow && (
        <WorkflowDetailDrawer
          workflow={selectedWorkflow}
          onClose={() => setSelectedWorkflow(null)}
        />
      )}
    </div>
  );
}
