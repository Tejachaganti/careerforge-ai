import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Badge, Button, ProgressBar } from "../ui/DesignSystem";
import workflowService from "../../services/workflow.service";
import {
  FiCpu,
  FiArrowRight,
  FiPlay,
  FiPause,
  FiCheckCircle,
  FiAlertTriangle,
  FiRefreshCw,
  FiLayers,
} from "react-icons/fi";

export function ActiveWorkflowsCard({ workflows = [], onRefresh }) {
  const navigate = useNavigate();
  const [actionLoading, setActionLoading] = useState(null);

  const getStatusTone = (status) => {
    switch (status) {
      case "running":
        return "indigo";
      case "awaiting_approval":
        return "amber";
      case "paused":
        return "amber";
      case "completed":
        return "emerald";
      case "failed":
        return "rose";
      case "queued":
      default:
        return "slate";
    }
  };

  const handleApprove = async (workflowId) => {
    try {
      setActionLoading(workflowId);
      await workflowService.approveWorkflow(workflowId);
      onRefresh?.();
    } catch (err) {
      console.error("Failed to approve workflow:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const handlePauseResume = async (wf) => {
    try {
      setActionLoading(wf.workflowId);
      if (wf.status === "paused") {
        await workflowService.resumeWorkflow(wf.workflowId);
      } else {
        await workflowService.pauseWorkflow(wf.workflowId);
      }
      onRefresh?.();
    } catch (err) {
      console.error("Failed to toggle workflow status:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const pendingApprovalWorkflow = workflows.find((w) => w.status === "awaiting_approval");

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 text-xs font-bold">
              <FiCpu />
            </span>
            <h3 className="text-base font-bold text-slate-900">
              Active Autonomous Workflows
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Phase 17 background execution engine & queue
          </p>
        </div>

        <button
          onClick={() => navigate("/command-center")}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
        >
          <span>Command Center</span>
          <FiArrowRight />
        </button>
      </div>

      {/* Approval Required Banner */}
      {pendingApprovalWorkflow && (
        <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <FiAlertTriangle className="text-amber-600 text-base shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold text-amber-900 block">
                Human Approval Required
              </span>
              <p className="text-[11px] text-amber-700">
                Step &ldquo;{pendingApprovalWorkflow.currentStepName}&rdquo; is awaiting your authorization before proceeding.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="xs"
              onClick={() => handleApprove(pendingApprovalWorkflow.workflowId)}
              disabled={actionLoading === pendingApprovalWorkflow.workflowId}
            >
              {actionLoading === pendingApprovalWorkflow.workflowId ? (
                <FiRefreshCw className="animate-spin" />
              ) : (
                <FiCheckCircle />
              )}
              <span>Approve Step</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              onClick={() => navigate("/approvals")}
            >
              Review Details
            </Button>
          </div>
        </div>
      )}

      {/* Workflow List */}
      {workflows.length > 0 ? (
        <div className="divide-y divide-slate-100">
          {workflows.map((wf) => {
            const currentStepIdx = (wf.currentStepIndex ?? 0) + 1;
            const totalSteps = wf.totalSteps || wf.steps?.length || 4;
            const progress = wf.progress ?? Math.round((currentStepIdx / totalSteps) * 100);

            return (
              <div key={wf.workflowId} className="py-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-slate-900 truncate text-xs sm:text-sm">
                      {wf.title}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span>Step {currentStepIdx} of {totalSteps}:</span>
                      <strong className="text-slate-700 font-semibold truncate max-w-[200px]">
                        {wf.currentStepName}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={getStatusTone(wf.status)} size="xs">
                      {wf.status.replace("_", " ")}
                    </Badge>

                    {["running", "paused"].includes(wf.status) && (
                      <button
                        onClick={() => handlePauseResume(wf)}
                        disabled={actionLoading === wf.workflowId}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                        title={wf.status === "paused" ? "Resume Workflow" : "Pause Workflow"}
                      >
                        {wf.status === "paused" ? <FiPlay className="text-xs" /> : <FiPause className="text-xs" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                    <span>Execution Progress</span>
                    <span>{progress}%</span>
                  </div>
                  <ProgressBar
                    value={progress}
                    color={wf.status === "awaiting_approval" ? "amber" : "indigo"}
                    size="sm"
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center space-y-2">
          <FiLayers className="text-2xl text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-700">No active autonomous workflows</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Queue an autonomous job search, ATS resume match, or profile audit to run in the background.
          </p>
          <Button variant="primary" size="xs" onClick={() => navigate("/command-center")}>
            <FiPlay className="mr-1" /> Launch Workflow in Command Center
          </Button>
        </div>
      )}
    </Card>
  );
}

