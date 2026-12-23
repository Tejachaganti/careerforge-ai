import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";

import ApprovalsPage from "../pages/ApprovalsPage";
import AutomationsPage from "../pages/AutomationsPage";
import AgentActivityPage from "../pages/AgentActivityPage";
import CareerForgeCopilot from "../components/ai/CareerForgeCopilot";
import { buildUnifiedWorkflowApprovals } from "../utils/agentOperations";

import jobAgentService from "../services/jobAgent.service";
import careerAgentService from "../services/careerAgent.service";
import workflowService from "../services/workflow.service";
import notificationService from "../services/notification.service";
import copilotService from "../services/copilot.service";
import { routeCommand } from "../services/commandRouter.service";
import api from "../services/api";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Agent Orchestration 2.0 — Phase 4: Unified Agent Operations UI", () => {
  it("ApprovalsPage merges pending JobApplications, AutonomousActions, and Workflows and routes approve/reject to exact endpoints", async () => {
    vi.spyOn(jobAgentService, "listApplications").mockResolvedValue([
      {
        _id: "app-1",
        status: "ready_for_review",
        jobTitle: "Backend Python Engineer",
        company: "Calpion Inc",
        matchScore: 86,
        whyItMatches: "Strong Python & SQL overlap",
      },
    ]);
    vi.spyOn(careerAgentService, "listActions").mockResolvedValue([
      {
        _id: "act-1",
        actionId: "act-1",
        actionType: "PREPARE_APPLICATION",
        status: "awaiting_approval",
        plan: { category: "Application Automation" },
      },
    ]);
    vi.spyOn(workflowService, "listWorkflows").mockResolvedValue({
      workflows: [
        {
          workflowId: "wf-app-1",
          title: "Job Application Package Drafting",
          type: "application_preparation",
          status: "awaiting_approval",
          currentStepIndex: 2,
          metadata: { requestId: "req-wf-101" },
          approvalDetails: { action: "application_prepare", stepId: "step_3_prepare" },
          steps: [
            { stepId: "step_1", tool: "career_context", status: "completed" },
            { stepId: "step_2", tool: "job_matching", status: "completed" },
            {
              stepId: "step_3_prepare",
              name: "Draft Application Package",
              tool: "application_prepare",
              agent: "application_agent",
              status: "awaiting_approval",
            },
          ],
          output: { job_matching: { results: [{ score: 88 }] } },
        },
      ],
    });

    const approveWfSpy = vi
      .spyOn(workflowService, "approveWorkflow")
      .mockResolvedValue({ workflowId: "wf-app-1", status: "queued" });
    const rejectWfSpy = vi
      .spyOn(workflowService, "rejectWorkflow")
      .mockResolvedValue({ workflowId: "wf-app-1", status: "cancelled" });
    const rejectActSpy = vi
      .spyOn(careerAgentService, "rejectAction")
      .mockResolvedValue({ actionId: "act-1", status: "rejected" });

    render(
      <MemoryRouter>
        <ApprovalsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Backend Python Engineer")).toBeInTheDocument();
    expect(screen.getByText("Job Application Package Drafting")).toBeInTheDocument();
    expect(screen.getByText(/Action: PREPARE_APPLICATION/i)).toBeInTheDocument();
    expect(screen.getByText(/req-wf-101/)).toBeInTheDocument();
    expect(screen.getByText(/88% Match/)).toBeInTheDocument();

    // Approve Workflow Step hits workflowService.approveWorkflow
    fireEvent.click(screen.getByRole("button", { name: /Approve Step/i }));
    await waitFor(() => {
      expect(approveWfSpy).toHaveBeenCalledWith(
        "wf-app-1",
        expect.objectContaining({ comment: expect.any(String) })
      );
    });

    // Reject Autonomous Action hits careerAgentService.rejectAction
    const rejectButtons = screen.getAllByRole("button", { name: /^Reject$/i });
    expect(rejectButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(rejectButtons[rejectButtons.length - 1]);
    await waitFor(() => {
      expect(rejectActSpy).toHaveBeenCalledWith("act-1", expect.any(String));
    });

    // Reject Workflow Step hits workflowService.rejectWorkflow
    const rejectAfterRefresh = screen.getAllByRole("button", { name: /^Reject$/i });
    fireEvent.click(rejectAfterRefresh[1]);
    await waitFor(() => {
      expect(rejectWfSpy).toHaveBeenCalledWith(
        "wf-app-1",
        expect.objectContaining({ reason: expect.any(String) })
      );
    });
  });

  it("ApprovalsPage handles 403 unauthorized error without mutating approval records", async () => {
    vi.spyOn(jobAgentService, "listApplications").mockResolvedValue([]);
    vi.spyOn(careerAgentService, "listActions").mockResolvedValue([]);
    vi.spyOn(workflowService, "listWorkflows").mockResolvedValue({
      workflows: [
        {
          workflowId: "wf-foreign-1",
          title: "Protected Workflow",
          type: "custom",
          status: "awaiting_approval",
          currentStepIndex: 0,
          steps: [{ stepId: "s1", tool: "application_prepare", agent: "application_agent", status: "awaiting_approval" }],
        },
      ],
    });
    vi.spyOn(workflowService, "approveWorkflow").mockRejectedValue({
      response: { data: { message: "Forbidden: cannot approve another user's workflow." } },
    });

    render(
      <MemoryRouter>
        <ApprovalsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Protected Workflow")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Approve Step/i }));

    expect(
      await screen.findByText(/Forbidden: cannot approve another user's workflow\./i)
    ).toBeInTheDocument();
  });

  it("AutomationsPage displays real Workflows, chronological WorkflowEvent timeline, provenance and fallback badges while preserving notifications", async () => {
    vi.spyOn(notificationService, "listNotifications").mockResolvedValue({
      notifications: [
        {
          _id: "notif-1",
          title: "Weekly Job Digest",
          message: "Weekly summary alert",
          status: "scheduled",
          recurring: { isRecurring: true, frequency: "WEEKLY" },
          scheduledFor: "2026-12-28T09:00:00.000Z",
        },
      ],
      total: 1,
    });
    vi.spyOn(workflowService, "getTemplates").mockResolvedValue([]);
    vi.spyOn(workflowService, "listWorkflows").mockResolvedValue({
      workflows: [
        {
          workflowId: "wf-auto-1",
          title: "Autonomous Job Search & Matching",
          type: "job_search_and_match",
          status: "completed",
          progress: 100,
          currentStepIndex: 1,
          metadata: { requestId: "req-timeline-77" },
          steps: [
            {
              stepId: "step_1",
              name: "Search Market Listings",
              tool: "job_search",
              agent: "jobs_agent",
              status: "completed",
              startedAt: "2026-12-21T10:00:00.000Z",
              completedAt: "2026-12-21T10:00:02.000Z",
              provenance: {
                tool: "job_search",
                agentId: "jobs_agent",
                isFallback: true,
                outputStatus: "valid",
              },
              result: { count: 2, jobs: [{ title: "Python Engineer" }, { title: "Backend Dev" }] },
            },
          ],
          updatedAt: "2026-12-21T10:00:02.000Z",
        },
      ],
    });
    const eventsSpy = vi
      .spyOn(workflowService, "getWorkflowEvents")
      .mockResolvedValue([
        {
          eventId: "evt-1",
          type: "workflow.started",
          createdAt: "2026-12-21T10:00:00.000Z",
          metadata: { requestId: "req-timeline-77" },
          payload: { title: "Autonomous Job Search & Matching" },
        },
        {
          eventId: "evt-2",
          type: "workflow.step.completed",
          stepId: "step_1",
          createdAt: "2026-12-21T10:00:02.000Z",
          metadata: { requestId: "req-timeline-77" },
          payload: { tool: "job_search", progress: 100 },
        },
      ]);

    render(
      <MemoryRouter>
        <AutomationsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Autonomous Job Search & Matching")).toBeInTheDocument();
    expect(screen.getByText("Weekly Job Digest")).toBeInTheDocument();
    expect(screen.getByText("Fallback Used")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /View Timeline/i }));

    await waitFor(() => {
      expect(eventsSpy).toHaveBeenCalledWith("wf-auto-1");
    });
    expect(await screen.findByRole("dialog", { name: /Workflow execution details/i })).toBeInTheDocument();
    expect(screen.getByText("workflow.started")).toBeInTheDocument();
    expect(screen.getByText("workflow.step.completed")).toBeInTheDocument();
    expect(screen.getByText(/Trace: req-timeline-77/i)).toBeInTheDocument();
    expect(screen.getByText(/2 job listings retrieved/i)).toBeInTheDocument();
  });

  it("AgentActivityPage displays real execution states, handoffs, requestIds, and redacts sensitive tokens", async () => {
    vi.spyOn(careerAgentService, "getCommandCenterSnapshot").mockResolvedValue({
      recentActivity: [],
    });
    vi.spyOn(careerAgentService, "listActions").mockResolvedValue([]);
    vi.spyOn(workflowService, "listWorkflows").mockResolvedValue({
      workflows: [
        {
          workflowId: "wf-act-1",
          title: "Search & Match Run",
          type: "job_search_and_match",
          status: "failed",
          currentStepIndex: 2,
          metadata: { requestId: "req-act-55" },
          steps: [
            {
              stepId: "s1",
              name: "Search Jobs",
              tool: "job_search",
              agent: "jobs_agent",
              status: "completed",
              startedAt: "2026-12-21T10:00:00.000Z",
              completedAt: "2026-12-21T10:00:01.000Z",
              provenance: { tool: "job_search", agentId: "jobs_agent", isFallback: true, outputStatus: "partial" },
              result: { jobs: [{ title: "Engineer" }] },
            },
            {
              stepId: "s2",
              name: "Match Profile",
              tool: "job_matching",
              agent: "job_matching_agent",
              status: "failed",
              error: { code: "TOOL_TIMEOUT", message: "Timed out with Bearer supersecret123" },
            },
            {
              stepId: "s3",
              name: "Draft Application",
              tool: "application_prepare",
              agent: "application_agent",
              status: "awaiting_approval",
            },
          ],
          updatedAt: "2026-12-21T10:00:05.000Z",
        },
      ],
    });

    render(
      <MemoryRouter>
        <AgentActivityPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Search & Match Run: Search Jobs/i)).toBeInTheDocument();
    expect(screen.getAllByText("Partial").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Timed Out").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Awaiting Approval").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/trace: req-act-55/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/supersecret123/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Bearer \[REDACTED\]/i)).toBeInTheDocument();
  });

  it("CareerForgeCopilot & commandRouter surface workflow IDs, trace IDs, and approval-paused responses without claiming completion", async () => {
    vi.spyOn(api, "post").mockResolvedValue({
      data: {
        intent: "autonomous_workflow",
        agent: "general_assistant_agent",
        agentName: "General Assistant Agent",
        confidence: 0.98,
        requestId: "req-bot-901",
        requiresApproval: true,
        answer: "Initialized job application workflow. Will pause for review.",
        workflow: {
          workflowId: "wf-bot-77",
          type: "application_preparation",
          status: "awaiting_approval",
          steps: 4,
          requiresApproval: true,
        },
        stepResults: [{ step: 1, tool: "application_prepare", status: "awaiting_approval" }],
      },
    });

    const routed = await routeCommand("start an application workflow");
    expect(routed.requiresApproval).toBe(true);
    expect(routed.requestId).toBe("req-bot-901");
    expect(routed.workflow.workflowId).toBe("wf-bot-77");

    vi.spyOn(copilotService, "processCopilotMessage").mockResolvedValue({
      text: "Drafted application step is paused awaiting your review.",
      intent: "application_prepare",
      level: 3,
      requiresApproval: true,
      requestId: "req-bot-901",
      backendWorkflow: {
        workflowId: "wf-bot-77",
        status: "awaiting_approval",
        steps: 4,
        requiresApproval: true,
      },
      stepResults: [
        { step: 1, tool: "career_context", status: "success" },
        { step: 2, tool: "application_prepare", status: "awaiting_approval" },
      ],
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <CareerForgeCopilot />
        </AuthProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));
    const input = await screen.findByLabelText(/Ask CareerForge AI Copilot/i);
    fireEvent.change(input, { target: { value: "Prepare my application workflow" } });
    fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

    expect(await screen.findByText(/Paused: Human Approval Required/i)).toBeInTheDocument();
    expect(screen.getByText(/Workflow: wf-bot-77/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Trace: req-bot-901/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/application_prepare: awaiting_approval/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open Approval Center/i })).toBeInTheDocument();
  });

  it("buildUnifiedWorkflowApprovals preserves top-level output score precedence, falls back to step results safely, and never yields NaN", () => {
    const items = buildUnifiedWorkflowApprovals([
      {
        workflowId: "wf-top-score",
        status: "awaiting_approval",
        currentStepIndex: 1,
        output: { job_matching: { results: [{ score: 91 }] } },
        steps: [
          { stepId: "s1", tool: "job_matching", status: "completed", result: { results: [{ score: 65 }] } },
          { stepId: "s2", tool: "application_prepare", status: "awaiting_approval" },
        ],
      },
      {
        workflowId: "wf-top-zero",
        status: "awaiting_approval",
        currentStepIndex: 1,
        output: { job_matching: { results: [{ matchScore: 0 }] } },
        steps: [
          { stepId: "s1", tool: "job_matching", status: "completed", result: { results: [{ score: 75 }] } },
          { stepId: "s2", tool: "application_prepare", status: "awaiting_approval" },
        ],
      },
      {
        workflowId: "wf-step-fallback",
        status: "awaiting_approval",
        currentStepIndex: 1,
        output: {},
        steps: [
          { stepId: "s1", tool: "job_matching", status: "completed", result: { results: [{ matchScore: 84 }] } },
          { stepId: "s2", tool: "application_prepare", status: "awaiting_approval" },
        ],
      },
      {
        workflowId: "wf-malformed",
        status: "awaiting_approval",
        currentStepIndex: 0,
        output: { job_matching: { results: [{ score: "not-a-number" }] } },
        steps: [
          { stepId: "s1", tool: "job_matching", status: "completed", result: { results: "malformed" } },
          { stepId: "s2", tool: "application_prepare", status: "awaiting_approval" },
        ],
      },
      {
        workflowId: "wf-no-steps",
        status: "awaiting_approval",
      },
    ]);

    expect(items.find((i) => i.workflowId === "wf-top-score")?.matchScore).toBe(91);
    expect(items.find((i) => i.workflowId === "wf-top-zero")?.matchScore).toBe(0);
    expect(items.find((i) => i.workflowId === "wf-step-fallback")?.matchScore).toBe(84);
    expect(items.find((i) => i.workflowId === "wf-malformed")?.matchScore).toBeNull();
    expect(items.find((i) => i.workflowId === "wf-no-steps")?.matchScore).toBeNull();
  });

  it("ApprovalsPage shows dedicated empty states for WORKFLOWS and ACTIONS filters while preserving APPLICATIONS empty state", async () => {
    vi.spyOn(jobAgentService, "listApplications").mockResolvedValue([]);
    vi.spyOn(careerAgentService, "listActions").mockResolvedValue([]);
    vi.spyOn(workflowService, "listWorkflows").mockResolvedValue({ workflows: [] });

    render(
      <MemoryRouter>
        <ApprovalsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/No applications awaiting review/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Workflows \(0\)/i }));
    expect(await screen.findByText(/No workflow steps awaiting approval/i)).toBeInTheDocument();
    expect(screen.queryByText(/No applications awaiting review/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Autonomous Actions \(0\)/i }));
    expect(await screen.findByText(/No autonomous actions awaiting approval/i)).toBeInTheDocument();
    expect(screen.queryByText(/No workflow steps awaiting approval/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Applications \(0\)/i }));
    expect(await screen.findByText(/No applications awaiting review/i)).toBeInTheDocument();
  });
});
