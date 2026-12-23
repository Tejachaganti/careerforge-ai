import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import jobAgentService from "../services/jobAgent.service";
import careerAgentService from "../services/careerAgent.service";
import workflowService from "../services/workflow.service";
import { getSafeExternalUrl } from "../utils/safeExternalUrl";
import { buildUnifiedWorkflowApprovals, formatRelativeTime } from "../utils/agentOperations";
import WorkflowDetailDrawer from "../components/workflows/WorkflowDetailDrawer";
import {
  Card,
  Badge,
  Button,
  PageHeader,
  EmptyState,
  Alert,
  Skeleton,
} from "../components/ui/DesignSystem";
import {
  FiCheckCircle,
  FiXCircle,
  FiSend,
  FiBriefcase,
  FiShield,
  FiRefreshCw,
  FiExternalLink,
  FiAlertTriangle,
  FiCheck,
  FiEdit2,
} from "react-icons/fi";

export function ApprovalsPage() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState([]);
  const [actions, setActions] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [sourceFilter, setSourceFilter] = useState("ALL"); // ALL | APPLICATIONS | WORKFLOWS | ACTIONS
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeModalApp, setActiveModalApp] = useState(null);
  const [activeWorkflowDrawer, setActiveWorkflowDrawer] = useState(null);
  const [isEditingLetter, setIsEditingLetter] = useState(false);
  const [editedCoverLetter, setEditedCoverLetter] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const openModal = (app) => {
    setActiveModalApp(app);
    setIsEditingLetter(false);
    setEditedCoverLetter(app?.tailoredCoverLetter || app?.application?.coverLetter || "");
  };

  const handleApproveAndSubmitApp = async (appId, { coverLetter } = {}) => {
    try {
      setProcessingId(appId);
      await jobAgentService.approveApplication(appId, coverLetter ? { coverLetter } : undefined);
      await jobAgentService.submitApplication(appId);
      setActionSuccessMessage("Application approved and submitted to active pipeline!");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to approve and submit application.");
    } finally {
      setProcessingId(null);
    }
  };

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      try {
        setError(null);
        const [appsData, actionsData, workflowsData] = await Promise.allSettled([
          jobAgentService.listApplications({ limit: 50 }),
          careerAgentService.listActions(50),
          workflowService.listWorkflows({ status: "awaiting_approval", limit: 50 }),
        ]);

        if (!ignore) {
          if (appsData.status === "fulfilled") {
            setApplications(appsData.value || []);
          }
          if (actionsData.status === "fulfilled") {
            setActions(actionsData.value || []);
          }
          if (workflowsData.status === "fulfilled") {
            setWorkflows(workflowsData.value?.workflows || []);
          }
          if (
            appsData.status === "rejected" &&
            actionsData.status === "rejected" &&
            workflowsData.status === "rejected"
          ) {
            setError("Failed to fetch pending approvals from backend.");
          }
        }
      } catch (err) {
        console.error("Failed to load approvals:", err);
        if (!ignore) {
          setError("Failed to fetch pending approvals from backend.");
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

  // Handle Application Approval (supports optional edited cover letter)
  const handleApproveApp = async (appId, { coverLetter } = {}) => {
    try {
      setProcessingId(appId);
      await jobAgentService.approveApplication(appId, coverLetter ? { coverLetter } : undefined);
      setActionSuccessMessage("Application approved! You may now submit it when ready.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to approve application.");
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Application Submit (consequential action after approval)
  const handleSubmitApp = async (appId) => {
    try {
      setProcessingId(appId);
      await jobAgentService.submitApplication(appId);
      setActionSuccessMessage("Application submitted and tracked in your active pipeline!");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to submit application.");
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Application Rejection
  const handleRejectApp = async (appId) => {
    try {
      setProcessingId(appId);
      await jobAgentService.deleteApplication(appId);
      setActionSuccessMessage("Application rejected and removed from pending reviews.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to reject application.");
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Autonomous Action Approval
  const handleApproveAction = async (actionId) => {
    try {
      setProcessingId(actionId);
      await careerAgentService.approveAction(actionId);
      await careerAgentService.executeAction(actionId);
      await careerAgentService.verifyAction(actionId);
      setActionSuccessMessage("Autonomous action approved, executed, and verified.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to execute action.");
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Autonomous Action Rejection
  const handleRejectAction = async (actionId) => {
    try {
      setProcessingId(actionId);
      await careerAgentService.rejectAction(actionId, "Rejected by candidate in Approval Center");
      setActionSuccessMessage("Autonomous action rejected.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to reject autonomous action.");
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Workflow Step Approval
  const handleApproveWorkflow = async (workflowId) => {
    try {
      setProcessingId(workflowId);
      await workflowService.approveWorkflow(workflowId, {
        comment: "Approved by candidate in Approval Center.",
      });
      setActionSuccessMessage("Workflow step approved and re-queued for execution.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to approve workflow step.");
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Workflow Step Rejection
  const handleRejectWorkflow = async (workflowId) => {
    try {
      setProcessingId(workflowId);
      await workflowService.rejectWorkflow(workflowId, {
        reason: "Rejected by candidate in Approval Center.",
      });
      setActionSuccessMessage("Workflow step rejected and workflow cancelled.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to reject workflow step.");
    } finally {
      setProcessingId(null);
    }
  };

  // Filter items needing human review across all 3 canonical approval sources
  const pendingReviewApps = applications.filter(
    (a) => a.status === "ready_for_review" || a.status === "awaiting_review"
  );
  const approvedApps = applications.filter((a) => a.status === "approved");
  const awaitingApprovalActions = actions.filter(
    (act) => act.status === "awaiting_approval"
  );
  const awaitingApprovalWorkflows = buildUnifiedWorkflowApprovals(workflows);

  const totalPending =
    pendingReviewApps.length +
    approvedApps.length +
    awaitingApprovalActions.length +
    awaitingApprovalWorkflows.length;

  const showApplications = sourceFilter === "ALL" || sourceFilter === "APPLICATIONS";
  const showWorkflows = sourceFilter === "ALL" || sourceFilter === "WORKFLOWS";
  const showActions = sourceFilter === "ALL" || sourceFilter === "ACTIONS";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Autonomous Governance"
        title="Human Approval Center"
        description="Review, verify, and approve autonomous actions and job applications prepared by CareerForge AI before execution."
        badge={totalPending > 0 ? `${totalPending} Pending` : "All Clear"}
        badgeTone={totalPending > 0 ? "amber" : "emerald"}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              setRefreshKey((k) => k + 1);
            }}
          >
            <FiRefreshCw className="mr-1.5" /> Refresh
          </Button>
        }
      />

      {/* Safety Notice Banner */}
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-indigo-50/70 p-4 text-xs text-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold text-xs">
            <FiShield />
          </span>
          <div>
            <p className="font-bold text-slate-900">Zero Unauthorized Actions</p>
            <p className="text-slate-600">
              Consequential actions such as submitting external applications require explicit human confirmation.
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={() => navigate("/agent-settings")}
          className="shrink-0"
        >
          Manage Agent Permissions →
        </Button>
      </div>

      {actionSuccessMessage && (
        <Alert
          tone="emerald"
          title="Action Completed"
          message={actionSuccessMessage}
          action={
            <button
              onClick={() => setActionSuccessMessage(null)}
              className="text-xs font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          }
        />
      )}

      {error && (
        <Alert
          tone="rose"
          title="Action Failed"
          message={error}
          action={
            <button
              onClick={() => setError(null)}
              className="text-xs font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          }
        />
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Source Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: "ALL", label: `All Pending (${totalPending})` },
              { id: "APPLICATIONS", label: `Applications (${pendingReviewApps.length + approvedApps.length})` },
              { id: "WORKFLOWS", label: `Workflows (${awaitingApprovalWorkflows.length})` },
              { id: "ACTIONS", label: `Autonomous Actions (${awaitingApprovalActions.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors cursor-pointer ${
                  sourceFilter === tab.id
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Section 1: Applications Awaiting Review */}
          {showApplications && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FiBriefcase className="text-indigo-600" />
                  <span>Applications Ready for Review</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Originating Agent: <span className="font-mono font-semibold">application_agent</span> • Tailored materials prepared for your confirmation.
                </p>
              </div>
              <Badge tone="indigo" size="sm">
                {pendingReviewApps.length} Prepared
              </Badge>
            </div>

            {pendingReviewApps.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingReviewApps.map((app) => (
                  <Card
                    key={app._id}
                    variant="default"
                    className="flex flex-col justify-between space-y-4 hover:border-indigo-300 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-base font-bold text-slate-900 leading-snug">
                            {app.jobTitle || app.job?.title || app.role || "Job Opportunity"}
                          </h4>
                          <p className="text-xs font-semibold text-indigo-700">
                            {app.company || app.job?.company || "Target Company"}
                          </p>
                          {(app.location || app.job?.location) && (
                            <p className="text-[11px] text-slate-400">
                              {app.location || app.job?.location}
                            </p>
                          )}
                        </div>
                        {(app.matchScore != null || app.match?.score != null) && (
                          <Badge tone="emerald" size="sm">
                            {app.matchScore ?? app.match?.score}% Match
                          </Badge>
                        )}
                      </div>

                      {/* Match Reasoning */}
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1 text-xs">
                        <span className="font-bold text-slate-700 block">
                          Match Reasoning:
                        </span>
                        <p className="text-slate-600 leading-relaxed">
                          {app.whyItMatches ||
                            app.tailoringReason ||
                            "Tailored for your target role and verified skills profile."}
                        </p>
                      </div>

                      {/* Meta Grid: Resume, Readiness, Missing Info, Proposed Action */}
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded-lg bg-slate-50/70 p-2 border border-slate-200/60">
                            <span className="text-slate-400 font-bold block uppercase text-[9px]">Resume In Use</span>
                            <span className="font-semibold text-slate-800 truncate block">
                              {app.resumeVersion || "Primary ATS Resume"}
                            </span>
                          </div>
                          <div className="rounded-lg bg-slate-50/70 p-2 border border-slate-200/60">
                            <span className="text-slate-400 font-bold block uppercase text-[9px]">Application Readiness</span>
                            <span className="font-semibold text-emerald-700 block">
                              {app.matchScore ? `${app.matchScore}% Match Aligned` : "Ready for Submission"}
                            </span>
                          </div>
                        </div>

                        {/* Important Missing Information */}
                        <div className="rounded-lg bg-amber-50/60 p-2 border border-amber-200/70 text-[11px]">
                          <span className="text-amber-800 font-bold block uppercase text-[9px]">Important Missing Information</span>
                          <span className="text-amber-900">
                            {app.missingSkills?.length > 0
                              ? `Missing skills: ${app.missingSkills.join(", ")}`
                              : app.missingFields?.length > 0
                              ? `Missing fields: ${app.missingFields.join(", ")}`
                              : "None — candidate materials are fully aligned"}
                          </span>
                        </div>

                        {/* Proposed Action */}
                        <div className="rounded-lg bg-indigo-50/60 p-2 border border-indigo-200/70 text-[11px]">
                          <span className="text-indigo-800 font-bold block uppercase text-[9px]">Proposed Action</span>
                          <span className="text-indigo-950 font-medium">
                            {app.proposedAction || "Submit tailored resume & cover letter to employer recruitment portal"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons: Approve & Submit (Primary) | Approve Only, Edit, Reject (Secondary) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openModal(app)}
                        >
                          <FiEdit2 className="mr-1" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          disabled={processingId === app._id}
                          onClick={() => handleRejectApp(app._id)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          <FiXCircle className="mr-1" /> Reject
                        </Button>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={processingId === app._id}
                          onClick={() => handleApproveApp(app._id)}
                        >
                          <FiCheck className="mr-1" /> Approve Only
                        </Button>
                        <Button
                          variant="gradient"
                          size="xs"
                          disabled={processingId === app._id}
                          onClick={() => handleApproveAndSubmitApp(app._id)}
                        >
                          <FiSend className="mr-1" /> Approve & Submit
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FiBriefcase}
                title="No applications awaiting review"
                description="When the Autonomous Agent prepares tailored applications matching your target role, they will appear here for your explicit approval."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/job-tracker")}
                  >
                    Find Opportunities in Job Tracker →
                  </Button>
                }
              />
            )}
          </div>
          )}

          {/* Section 1B: Workflows Awaiting Approval */}
          {showWorkflows && (awaitingApprovalWorkflows.length > 0 || sourceFilter === "WORKFLOWS") && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FiShield className="text-amber-500" />
                    <span>Workflow Steps Awaiting Approval</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Durable multi-step workflows paused before executing a consequential step.
                  </p>
                </div>
                <Badge tone="amber" size="sm">
                  {awaitingApprovalWorkflows.length} Paused
                </Badge>
              </div>

              {awaitingApprovalWorkflows.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {awaitingApprovalWorkflows.map((wfItem) => (
                  <Card
                    key={wfItem.id}
                    variant="default"
                    className="flex flex-col justify-between space-y-4 border-amber-200 hover:border-amber-300 transition-colors"
                  >
                    <div className="space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <Badge tone="amber" size="xs">
                              Workflow Gate
                            </Badge>
                            <span className="text-[10px] font-mono text-slate-500">
                              {wfItem.originatingAgent}
                            </span>
                            {wfItem.requestId && (
                              <span className="text-[10px] font-mono text-slate-400">
                                • {wfItem.requestId}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 truncate">
                            {wfItem.title}
                          </h4>
                          <p className="text-[11px] text-indigo-700 font-semibold">
                            Action: {wfItem.stepName} ({wfItem.requestedAction})
                          </p>
                        </div>
                        {wfItem.matchScore !== null && (
                          <Badge tone="emerald" size="xs">
                            {wfItem.matchScore}% Match
                          </Badge>
                        )}
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1">
                        <span className="font-bold text-slate-700 block">Verified Evidence:</span>
                        <p className="text-slate-600">{wfItem.evidenceSummary}</p>
                      </div>

                      <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-1 text-[11px]">
                        <span className="font-bold text-amber-900 block">Risks & Consequences:</span>
                        <p className="text-amber-900">{wfItem.risks}</p>
                        <p className="text-amber-800">{wfItem.consequences}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setActiveWorkflowDrawer(wfItem.raw)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        Inspect Timeline →
                      </button>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="xs"
                          disabled={processingId === wfItem.workflowId}
                          onClick={() => handleRejectWorkflow(wfItem.workflowId)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          <FiXCircle className="mr-1" /> Reject
                        </Button>
                        <Button
                          variant="primary"
                          size="xs"
                          disabled={processingId === wfItem.workflowId}
                          onClick={() => handleApproveWorkflow(wfItem.workflowId)}
                        >
                          <FiCheck className="mr-1" /> Approve Step
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
              ) : (
                <EmptyState
                  icon={FiShield}
                  title="No workflow steps awaiting approval"
                  description="Durable multi-step workflows paused for your authorization will appear here."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate("/workflows")}
                    >
                      View Workflows →
                    </Button>
                  }
                />
              )}
            </div>
          )}

          {/* Section 2: Approved Applications Ready to Submit */}
          {showApplications && approvedApps.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FiCheckCircle className="text-emerald-600" />
                    <span>Approved Applications (Ready to Submit)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    You have authorized these applications. Execute final submission below.
                  </p>
                </div>
                <Badge tone="emerald" size="sm">
                  {approvedApps.length} Approved
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {approvedApps.map((app) => (
                  <Card
                    key={app._id}
                    variant="default"
                    className="flex flex-col justify-between space-y-3 border-emerald-200"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-base font-bold text-slate-900">
                            {app.jobTitle || app.role}
                          </h4>
                          <p className="text-xs font-semibold text-emerald-700">
                            {app.company}
                          </p>
                        </div>
                        <Badge tone="emerald" size="xs">
                          Approved by You
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600">
                        Application approved and ready for external submission tracking.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button
                        variant="gradient"
                        size="xs"
                        disabled={processingId === app._id}
                        onClick={() => handleSubmitApp(app._id)}
                      >
                        <FiSend className="mr-1" /> Submit Application
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Section 3: Autonomous Actions Requiring Approval */}
          {showActions && (awaitingApprovalActions.length > 0 || sourceFilter === "ACTIONS") && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FiAlertTriangle className="text-amber-500" />
                    <span>Autonomous Actions Requiring Approval</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Originating Agent: <span className="font-mono font-semibold">career_agent</span> • Queued autonomous operations awaiting explicit approval.
                  </p>
                </div>
                <Badge tone="amber">{awaitingApprovalActions.length} Actions</Badge>
              </div>

              {awaitingApprovalActions.length > 0 ? (
              <div className="space-y-2">
                {awaitingApprovalActions.map((act) => (
                  <div
                    key={act._id || act.actionId}
                    className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900">
                          Action: {act.actionType}
                        </p>
                        <Badge tone="amber" size="xs">
                          career_agent
                        </Badge>
                        {act.requestedAt && (
                          <span className="text-[10px] text-slate-400">
                            {formatRelativeTime(act.requestedAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600">
                        Category: {act.plan?.category || "Consequential Action"} • Consequence: Executes automated agent operation on your verified profile.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={processingId === (act._id || act.actionId)}
                        onClick={() => handleRejectAction(act._id || act.actionId)}
                        className="text-rose-600 hover:bg-rose-50"
                      >
                        <FiXCircle className="mr-1" /> Reject
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        disabled={processingId === (act._id || act.actionId)}
                        onClick={() => handleApproveAction(act._id || act.actionId)}
                      >
                        Approve & Execute
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              ) : (
                <EmptyState
                  icon={FiAlertTriangle}
                  title="No autonomous actions awaiting approval"
                  description="Queued autonomous operations requiring your confirmation will appear here."
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* Review Modal */}
      {activeModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {activeModalApp.jobTitle || activeModalApp.job?.title || activeModalApp.role || "Job Opportunity"}
                </h3>
                <p className="text-xs text-indigo-600 font-semibold">
                  {activeModalApp.company || activeModalApp.job?.company || "Target Company"} • {activeModalApp.location || activeModalApp.job?.location || "Location unlisted"}
                </p>
              </div>
              <button
                onClick={() => setActiveModalApp(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="font-bold text-slate-900">Match Analysis & Fit Summary:</span>
                <p>{activeModalApp.whyItMatches || activeModalApp.application?.fitSummary || "Matched against verified candidate skills."}</p>
              </div>

              {/* Tailored Resume Points */}
              {(activeModalApp.resumeSuggestions?.length > 0 || activeModalApp.application?.resumeSuggestions?.length > 0) && (
                <div className="space-y-1">
                  <span className="font-bold text-slate-900">Tailored Resume Suggestions:</span>
                  <ul className="list-disc list-inside space-y-1 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-700">
                    {(activeModalApp.resumeSuggestions || activeModalApp.application?.resumeSuggestions || []).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Screening Questions & Tailored Answers */}
              {(activeModalApp.applicationAnswers?.length > 0 || activeModalApp.application?.applicationAnswers?.length > 0) && (
                <div className="space-y-1">
                  <span className="font-bold text-slate-900">Screening Questions & Tailored Answers:</span>
                  <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
                    {(activeModalApp.applicationAnswers || activeModalApp.application?.applicationAnswers || []).map((qa, idx) => (
                      <div key={idx} className="space-y-0.5 border-b border-slate-200/60 pb-1.5 last:border-b-0 last:pb-0">
                        <p className="font-semibold text-slate-800">Q: {qa.question}</p>
                        <p className="text-slate-600">A: {qa.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Missing Information / Candidate Review */}
              {(activeModalApp.missingInformation?.length > 0 || activeModalApp.application?.missingInformation?.length > 0) && (
                <div className="space-y-1">
                  <span className="font-bold text-amber-900">Items Requiring Candidate Review:</span>
                  <ul className="list-disc list-inside space-y-0.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900">
                    {(activeModalApp.missingInformation || activeModalApp.application?.missingInformation || []).map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Tailored Cover Letter:</span>
                  <button
                    type="button"
                    onClick={() => setIsEditingLetter(!isEditingLetter)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    {isEditingLetter ? "Done Editing" : "Edit Cover Letter"}
                  </button>
                </div>
                {isEditingLetter ? (
                  <textarea
                    rows={6}
                    value={editedCoverLetter}
                    onChange={(e) => setEditedCoverLetter(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3 font-mono text-[11px] leading-relaxed outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 font-mono text-[11px] whitespace-pre-wrap leading-relaxed">
                    {editedCoverLetter || activeModalApp.tailoredCoverLetter || activeModalApp.application?.coverLetter || "No cover letter generated."}
                  </div>
                )}
              </div>

              {(() => {
                const safeJobUrl = getSafeExternalUrl(activeModalApp.url || activeModalApp.job?.url);
                return safeJobUrl ? (
                  <div className="pt-1">
                    <a
                      href={safeJobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 font-bold hover:underline flex items-center gap-1"
                    >
                      View Original Job Posting <FiExternalLink />
                    </a>
                  </div>
                ) : null;
              })()}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setActiveModalApp(null)}>
                Close
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={processingId === activeModalApp._id}
                  onClick={() => {
                    handleRejectApp(activeModalApp._id);
                    setActiveModalApp(null);
                  }}
                  className="text-rose-600 hover:bg-rose-50"
                >
                  <FiXCircle className="mr-1" /> Reject
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingLetter(!isEditingLetter)}
                >
                  <FiEdit2 className="mr-1" /> {isEditingLetter ? "Done Editing" : "Edit"}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={processingId === activeModalApp._id}
                  onClick={() => {
                    handleApproveApp(activeModalApp._id, { coverLetter: editedCoverLetter });
                    setActiveModalApp(null);
                  }}
                >
                  <FiCheck className="mr-1" /> Approve
                </Button>
                <Button
                  variant="gradient"
                  size="sm"
                  disabled={processingId === activeModalApp._id}
                  onClick={() => {
                    handleApproveAndSubmitApp(activeModalApp._id, { coverLetter: editedCoverLetter });
                    setActiveModalApp(null);
                  }}
                >
                  <FiSend className="mr-1" /> Approve & Submit
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
      {/* Workflow Detail Drawer */}
      {activeWorkflowDrawer && (
        <WorkflowDetailDrawer
          workflow={activeWorkflowDrawer}
          onClose={() => setActiveWorkflowDrawer(null)}
        />
      )}
    </div>
  );
}

export default ApprovalsPage;
