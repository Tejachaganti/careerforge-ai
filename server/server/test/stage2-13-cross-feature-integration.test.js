"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { AgentOrchestrator } = require("../agent/agent.orchestrator");
const { ToolRegistry } = require("../agent/agent.tools");
const { agentRouter } = require("../agent/agent.router");
const { agentRegistry, AGENTS } = require("../agent/agent.registry");
const { WorkflowWorker } = require("../workflows/worker/workflow.worker");
const Workflow = require("../models/Workflow");
const WorkflowEvent = require("../models/WorkflowEvent");
const { CareerEvidenceService } = require("../services/career/careerEvidence.service");
const { JobTrackingService } = require("../services/jobs/jobTracking.service");
const { ApplicationSubmissionService } = require("../services/jobs/submission/applicationSubmission.service");

describe("Stage 2.13 — Cross-Feature Workflow Integration & Tenant Isolation", () => {
  it("Journey 1 & 8: Profile + GitHub + Portfolio flow into CareerEvidenceService scoped to owner", async () => {
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();

    const makeChain = (doc) => ({
      sort: () => ({ lean: async () => doc }),
      lean: async () => doc,
    });

    const svc = new CareerEvidenceService({
      profileModel: { findOne: ({ userId }) => makeChain(String(userId) === String(userA) ? { userId, targetRole: "Backend Engineer", skills: [{ name: "Node.js" }] } : null) },
      resumeModel: { findOne: () => makeChain(null) },
      linkedinModel: { findOne: () => makeChain(null) },
      githubModel: {
        findOne: ({ userId }) =>
          makeChain(
            String(userId) === String(userA)
              ? {
                  userId,
                  username: "usera-dev",
                  score: 82,
                  analyzedAt: new Date(),
                  languages: [{ name: "JavaScript", repositories: 3 }],
                  technologies: ["express"],
                  repositories: [
                    {
                      name: "api-gateway",
                      url: "https://github.com/usera-dev/api-gateway",
                      language: "JavaScript",
                      stars: 10,
                      hasReadme: true,
                      topics: ["express"],
                    },
                  ],
                }
              : null
          ),
      },
      portfolioModel: {
        findOne: ({ userId }) =>
          makeChain(
            String(userId) === String(userA)
              ? { userId, projects: [{ name: "api-gateway", liveUrl: "https://api.example.invalid", technologies: ["Docker"] }] }
              : null
          ),
      },
    });

    const graphA = await svc.getEvidenceGraph(userA);
    const graphB = await svc.getEvidenceGraph(userB);

    assert.equal(graphA.sources.github.connected, true);
    assert.equal(graphA.projects.length, 1);
    assert.equal(graphA.projects[0].evidenceStrength, "STRONGLY_SUPPORTED");
    assert.equal(graphB.sources.github.connected, false);
    assert.equal(graphB.projects.length, 0);
  });

  it("Journey 2 & 3: Resume -> Job Search -> Job Matching handoff preserves upstream jobs and isolates userId", async () => {
    const userA = new mongoose.Types.ObjectId().toString();
    const calls = [];
    const tools = new ToolRegistry();
    tools.register({
      id: "resume_analysis",
      name: "Resume Analysis",
      description: "Mock resume analysis",
      owningAgent: AGENTS.JOB_MATCHING,
      sideEffect: "read_only",
      execute: async ({ userId }) => {
        calls.push({ tool: "resume_analysis", userId });
        return { hasResume: true, resumeId: "res-213", skills: ["Python", "FastAPI", "PostgreSQL"] };
      },
    });
    tools.register({
      id: "job_search",
      name: "Job Search",
      description: "Mock job search",
      owningAgent: AGENTS.JOB_MATCHING,
      sideEffect: "read_only",
      execute: async ({ userId }) => {
        calls.push({ tool: "job_search", userId });
        return {
          query: "Python Backend",
          jobs: [{ jobId: "j-1", title: "Python Backend Engineer", company: "Acme", requiredSkills: ["Python", "FastAPI"] }],
        };
      },
    });
    tools.register({
      id: "job_matching",
      name: "Job Matching",
      description: "Mock job matching",
      owningAgent: AGENTS.JOB_MATCHING,
      sideEffect: "read_only",
      execute: async ({ userId, args }) => {
        calls.push({ tool: "job_matching", userId, jobsCount: args.jobs?.length || 0 });
        return { results: (args.jobs || []).map((j) => ({ ...j, score: 88 })) };
      },
    });

    const orchestrator = new AgentOrchestrator({
      router: agentRouter,
      registry: agentRegistry,
      tools,
      ai: { generate: async () => "Matched 1 Python Backend Engineer role at Acme (88%)." },
      careerContext: { getContext: async (uid) => ({ userId: String(uid), targetRole: "Python Backend Engineer" }) },
      agentSettings: { getSettings: async () => ({ isEnabled: true, permissions: {} }) },
    });

    const res = await orchestrator.orchestrate({
      userId: userA,
      question: "Analyze my resume and find suitable jobs",
      requestId: "req-213-j2",
    });

    assert.equal(res.intent, "resume_and_job_match");
    assert.deepEqual(res.toolsUsed, ["resume_analysis", "job_search", "job_matching"]);
    assert.equal(res.stepResults[2].status, "success");
    assert.equal(calls.find((c) => c.tool === "job_matching").jobsCount, 1);
    assert.ok(calls.every((c) => c.userId === userA));
  });

  it("Journey 4: Application approval gate -> JobTracker sync blocks premature submission and isolates users", async () => {
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();
    const store = new Map();

    const mockRepo = {
      create: async (doc) => {
        const rec = { _id: new mongoose.Types.ObjectId(), ...doc };
        store.set(String(rec._id), rec);
        return rec;
      },
      findById: async (id, uid) => {
        const rec = store.get(String(id));
        if (!rec || String(rec.userId) !== String(uid)) return null;
        return rec;
      },
      findOneAndUpdate: async (query, update) => {
        const rec = store.get(String(query._id));
        if (!rec || String(rec.userId) !== String(query.userId)) return null;
        Object.assign(rec, update.$set || update);
        return rec;
      },
      updateStatus: async (id, uid, status, extra = {}) => {
        const rec = store.get(String(id));
        if (!rec || String(rec.userId) !== String(uid)) return null;
        Object.assign(rec, { status, ...extra });
        return rec;
      },
    };

    const trackingService = new JobTrackingService({ repository: mockRepo });
    const submissionService = new ApplicationSubmissionService({
      trackingService,
      email: { sendEmail: async () => ({ id: "re_mock_213" }) },
    });

    const app = await mockRepo.create({
      userId: userA,
      jobId: "job-213",
      job: { title: "Backend Dev", company: "BetaCorp", applicationEmail: "jobs@betacorp.invalid" },
      status: "ready_for_review",
    });

    await assert.rejects(
      () => submissionService.submit({ userId: userA, applicationId: app._id, provider: "email" }),
      /must be.*approved|ready_for_review/i
    );

    // User B cannot access User A's application
    assert.equal(await mockRepo.findById(app._id, userB), null);

    // Approve for User A and submit
    app.status = "approved";
    const submitRes = await submissionService.submit({
      userId: userA,
      applicationId: app._id,
      provider: "email",
    });
    assert.equal(submitRes.success, true);
    assert.equal(submitRes.status, "submitted");
  });

  it("Journey 10: Workflow configuration -> WorkflowWorker execution -> History & Events with user isolation", async () => {
    const userA = new mongoose.Types.ObjectId();
    const events = [];
    const customTools = new ToolRegistry();
    customTools.register({
      id: "career_context",
      name: "Career Context",
      description: "Mock context",
      owningAgent: AGENTS.CAREER,
      sideEffect: "read_only",
      execute: async ({ userId }) => ({ profile: { exists: true, userId: String(userId) }, resume: { exists: true } }),
    });

    const workflowDoc = {
      _id: new mongoose.Types.ObjectId(),
      workflowId: "wf_stage213_hist",
      userId: userA,
      type: "custom",
      title: "Stage 2.13 Workflow Smoke",
      status: "queued",
      progress: 0,
      currentStepIndex: 0,
      output: {},
      steps: [
        { stepId: "s1", name: "Context", agent: AGENTS.CAREER, tool: "career_context", status: "pending", input: {} },
      ],
      markModified() {},
      async save() {
        return this;
      },
    };

    const origFindOne = Workflow.findOne;
    const origFindOneAndUpdate = Workflow.findOneAndUpdate;
    const origEventRecord = WorkflowEvent.record;

    Workflow.findOne = async ({ workflowId, userId }) =>
      workflowId === workflowDoc.workflowId && (!userId || String(userId) === String(userA)) ? workflowDoc : null;
    Workflow.findOneAndUpdate = async () => workflowDoc;
    WorkflowEvent.record = async (evt) => {
      events.push(evt);
      return evt;
    };

    try {
      const worker = new WorkflowWorker({
        registry: customTools,
        agents: agentRegistry,
        agentSettings: { getSettings: async () => ({ isEnabled: true, permissions: {} }) },
      });

      await worker.processWorkflow(workflowDoc.workflowId, { requestId: "req-213-wf" });
      assert.equal(workflowDoc.status, "completed");
      assert.equal(workflowDoc.progress, 100);
      assert.ok(events.length >= 2);
      assert.ok(events.every((e) => String(e.userId) === String(userA)));
    } finally {
      Workflow.findOne = origFindOne;
      Workflow.findOneAndUpdate = origFindOneAndUpdate;
      WorkflowEvent.record = origEventRecord;
    }
  });
});
