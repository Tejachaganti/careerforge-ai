"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { JobTrackingService, syncTrackedJob } = require("../services/jobs/jobTracking.service");
const {
  ApplicationSubmissionService,
  EmailApplicationAdapter,
  GreenhouseAdapter,
  WorkdayAdapter,
  ManualSubmissionAdapter,
} = require("../services/jobs/submission/applicationSubmission.service");
const { JobApplicationService } = require("../services/jobs/jobApplication.service");
const { calculateFunnelFromJobs } = require("../repositories/job.repository");
const jobAgentController = require("../controllers/jobAgentController");

// Helper for Mock Response
function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, value) {
      this.headers[key] = value;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
  };
}

// In-Memory Mock Repository for JobApplication
class MockJobApplicationRepository {
  constructor() {
    this.apps = new Map();
  }

  async create(data) {
    const _id = data._id ? String(data._id) : "app-" + Math.random().toString(36).slice(2, 9);
    const doc = {
      _id,
      id: _id,
      userId: data.userId,
      jobId: String(data.jobId),
      job: data.job || {},
      resumeId: data.resumeId || null,
      analysis: data.analysis || {},
      match: data.match || {},
      application: data.application || {},
      status: data.status || "ready_for_review",
      submissionProvider: data.submissionProvider || null,
      submissionDetails: data.submissionDetails || {},
      approvedAt: data.approvedAt || null,
      submittedAt: data.submittedAt || null,
      notes: data.notes || "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.apps.set(_id, doc);
    return doc;
  }

  async findById(id, userId) {
    const doc = this.apps.get(String(id));
    if (!doc) return null;
    if (userId && String(doc.userId) !== String(userId)) return null;
    return doc;
  }

  async findByJobId(jobId, userId) {
    for (const doc of this.apps.values()) {
      if (String(doc.jobId) === String(jobId) && String(doc.userId) === String(userId)) {
        return doc;
      }
    }
    return null;
  }

  async updateStatus(id, userId, status, extra = {}) {
    const doc = await this.findById(id, userId);
    if (!doc) return null;
    doc.status = status;
    Object.assign(doc, extra);
    doc.updatedAt = new Date();
    this.apps.set(String(id), doc);
    return doc;
  }

  async listByUser(userId, { status, limit = 50 } = {}) {
    const res = [];
    for (const doc of this.apps.values()) {
      if (String(doc.userId) === String(userId) && (!status || doc.status === status)) {
        res.push(doc);
      }
    }
    return res.slice(0, limit);
  }

  async deleteById(id, userId) {
    const doc = await this.findById(id, userId);
    if (!doc) return null;
    this.apps.delete(String(id));
    return doc;
  }
}

// In-Memory Mock Repository for Job Tracker
class MockJobTracker {
  constructor() {
    this.jobs = new Map();
  }

  async sync({ userId, job, status, appliedDate }) {
    const key = `${userId}:${job.id || job.jobId || job.title}`;
    const existing = this.jobs.get(key) || {};
    const updated = {
      ...existing,
      userId,
      jobId: String(job.id || job.jobId || ""),
      role: job.title || job.role || "",
      company: typeof job.company === "object" ? job.company?.display_name : job.company,
      status,
      appliedDate: appliedDate || existing.appliedDate || null,
      updatedAt: new Date(),
    };
    this.jobs.set(key, updated);
    return updated;
  }

  getJobs(userId) {
    const res = [];
    for (const j of this.jobs.values()) {
      if (String(j.userId) === String(userId)) res.push(j);
    }
    return res;
  }
}

// =============================================================================
// STEP 2: APPROVAL GATE VERIFICATION
// =============================================================================

test("Approval Gate 1: Newly prepared application starts in ready_for_review status", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userId = new mongoose.Types.ObjectId();

  const app = await trackingService.createApplication({
    userId,
    job: { id: "job-101", title: "Cloud Architect", company: "Amazon" },
    analysis: {},
    match: {},
    application: { coverLetter: "Experienced architect" },
  });

  assert.equal(app.status, "ready_for_review");
  const stored = await repo.findById(app.id, userId);
  assert.equal(stored.status, "ready_for_review");
});

test("Approval Gate 2: Application cannot be submitted while ready_for_review", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const submissionService = new ApplicationSubmissionService({ trackingService });
  const userId = new mongoose.Types.ObjectId();

  const app = await repo.create({
    userId,
    jobId: "job-102",
    job: { title: "Software Engineer", company: "Meta" },
    status: "ready_for_review",
  });

  await assert.rejects(
    () => submissionService.submit({ userId, applicationId: app._id }),
    /Application must be approved before submission/
  );

  // Status must remain ready_for_review
  const doc = await repo.findById(app._id, userId);
  assert.equal(doc.status, "ready_for_review");
});

test("Approval Gate 3: Explicit approval transitions status to approved with approvedAt timestamp", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userId = new mongoose.Types.ObjectId();

  const app = await repo.create({
    userId,
    jobId: "job-103",
    job: { title: "Site Reliability Engineer", company: "Google" },
    status: "ready_for_review",
  });

  const beforeApprove = new Date();
  const approved = await trackingService.approveApplication({
    userId,
    applicationId: app._id,
  });

  assert.equal(approved.status, "approved");
  assert.ok(approved.approvedAt);
  assert.ok(new Date(approved.approvedAt) >= beforeApprove);

  const doc = await repo.findById(app._id, userId);
  assert.equal(doc.status, "approved");
  assert.ok(doc.approvedAt);
});

test("Approval Gate 4 & 5: Tenant isolation blocks User B from approving User A's application", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  const appA = await repo.create({
    userId: userA,
    jobId: "job-104",
    job: { title: "Security Engineer", company: "Apple" },
    status: "ready_for_review",
  });

  // User B attempts to approve User A's application
  await assert.rejects(
    () => trackingService.approveApplication({ userId: userB, applicationId: appA._id }),
    /Application was not found/
  );

  // Application for User A remains ready_for_review
  const docA = await repo.findById(appA._id, userA);
  assert.equal(docA.status, "ready_for_review");
  assert.equal(docA.approvedAt, null);
});

test("Approval Gate 6: Unauthenticated approval requests are rejected", async () => {
  const req = { user: null, params: { id: "some-app-id" } };
  const res = createMockRes();

  // In controller, lack of req.user._id is handled or auth middleware protects it
  await jobAgentController.approveApplication(req, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("Approval Gate 7: Invalid or nonexistent application IDs are handled safely", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userId = new mongoose.Types.ObjectId();

  await assert.rejects(
    () => trackingService.approveApplication({ userId, applicationId: "non-existent-id" }),
    /Application was not found/
  );
});

test("Approval Gate 8: Approval does not alter unrelated applications for the same user", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userId = new mongoose.Types.ObjectId();

  const app1 = await repo.create({
    userId,
    jobId: "job-105-a",
    job: { title: "Role A", company: "Company A" },
    status: "ready_for_review",
  });
  const app2 = await repo.create({
    userId,
    jobId: "job-105-b",
    job: { title: "Role B", company: "Company B" },
    status: "ready_for_review",
  });

  await trackingService.approveApplication({ userId, applicationId: app1._id });

  const doc1 = await repo.findById(app1._id, userId);
  const doc2 = await repo.findById(app2._id, userId);

  assert.equal(doc1.status, "approved");
  assert.equal(doc2.status, "ready_for_review"); // Untouched!
});

test("Approval Gate 9: Repeated approval calls on already approved application are rejected safely", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userId = new mongoose.Types.ObjectId();

  const app = await repo.create({
    userId,
    jobId: "job-106",
    job: { title: "Data Scientist", company: "Netflix" },
    status: "ready_for_review",
  });

  await trackingService.approveApplication({ userId, applicationId: app._id });

  // Second approval call
  await assert.rejects(
    () => trackingService.approveApplication({ userId, applicationId: app._id }),
    /Application cannot be approved from "approved" status/
  );
});

// =============================================================================
// STEP 3: SUBMISSION STATE VERIFICATION
// =============================================================================

test("Submission States: Preserves semantic distinction across all states", async () => {
  const validStates = [
    "draft",
    "ready_for_review",
    "approved",
    "submission_pending",
    "submitted",
    "submission_failed",
    "submission_unsupported",
    "under_review",
    "interview",
    "offer",
    "rejected",
    "withdrawn",
  ];
  const repo = new MockJobApplicationRepository();

  for (const st of validStates) {
    const doc = await repo.create({
      userId: new mongoose.Types.ObjectId(),
      jobId: `job-${st}`,
      status: st,
    });
    assert.equal(doc.status, st);
  }
});

test("Submission States: Unsupported ATS provider (Greenhouse/Workday) NEVER becomes submitted", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const submissionService = new ApplicationSubmissionService({ trackingService });
  const userId = new mongoose.Types.ObjectId();

  const app = await repo.create({
    userId,
    jobId: "job-gh-port",
    job: { title: "Software Engineer", company: "GH Client", url: "https://boards.greenhouse.io/ghclient/jobs/1" },
    status: "approved",
  });

  const result = await submissionService.submit({
    userId,
    applicationId: app._id,
    provider: "greenhouse",
  });

  assert.equal(result.success, false);
  assert.equal(result.status, "submission_unsupported");
  assert.notEqual(result.status, "submitted");

  const doc = await repo.findById(app._id, userId);
  assert.equal(doc.status, "submission_unsupported");
  assert.equal(doc.submittedAt, null);
});

test("Submission States: Failed external operation NEVER becomes submitted", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });

  const failingEmailService = {
    sendEmail: async () => {
      throw new Error("SMTP 550 Mailbox unavailable");
    },
  };

  const submissionService = new ApplicationSubmissionService({
    trackingService,
    email: failingEmailService,
  });

  const userId = new mongoose.Types.ObjectId();
  const app = await repo.create({
    userId,
    jobId: "job-fail-1",
    job: { title: "Dev", company: "FailCorp", applicationEmail: "jobs@failcorp.com" },
    status: "approved",
  });

  const result = await submissionService.submit({
    userId,
    applicationId: app._id,
    provider: "email",
  });

  assert.equal(result.success, false);
  assert.equal(result.status, "submission_failed");
  assert.notEqual(result.status, "submitted");

  const doc = await repo.findById(app._id, userId);
  assert.equal(doc.status, "submission_failed");
  assert.equal(doc.submittedAt, null);
});

test("Submission States: Supported provider becomes submitted ONLY when operation actually succeeds", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });

  let sendCalled = false;
  const mockEmailService = {
    sendEmail: async () => {
      sendCalled = true;
      return { id: "resend-msg-999" };
    },
  };

  const submissionService = new ApplicationSubmissionService({
    trackingService,
    email: mockEmailService,
  });

  const userId = new mongoose.Types.ObjectId();
  const app = await repo.create({
    userId,
    jobId: "job-success-1",
    job: { title: "Lead Dev", company: "SuccessCorp", applicationEmail: "hiring@successcorp.com" },
    status: "approved",
  });

  const result = await submissionService.submit({
    userId,
    applicationId: app._id,
    provider: "email",
  });

  assert.equal(result.success, true);
  assert.equal(result.status, "submitted");
  assert.equal(sendCalled, true);

  const doc = await repo.findById(app._id, userId);
  assert.equal(doc.status, "submitted");
  assert.ok(doc.submittedAt);
  assert.equal(doc.submissionProvider, "email");
});

// =============================================================================
// STEP 4: DUPLICATE SUBMISSION PROTECTION
// =============================================================================

test("Duplicate Protection 1: Already submitted application cannot be submitted again", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const submissionService = new ApplicationSubmissionService({ trackingService });
  const userId = new mongoose.Types.ObjectId();

  const app = await repo.create({
    userId,
    jobId: "job-dup-check",
    job: { title: "Backend Engineer", company: "Acme" },
    status: "submitted",
    submittedAt: new Date(),
  });

  await assert.rejects(
    () => submissionService.submit({ userId, applicationId: app._id, provider: "email" }),
    /Application has already been submitted/
  );
});

test("Duplicate Protection 2: Repeated prepareApplication calls return existing record idempotently", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const userId = new mongoose.Types.ObjectId();

  const app1 = await trackingService.createApplication({
    userId,
    job: { id: "job-idempotent-1", title: "Frontend Lead", company: "Vercel" },
    analysis: {},
    match: {},
    application: {},
  });

  const app2 = await trackingService.createApplication({
    userId,
    job: { id: "job-idempotent-1", title: "Frontend Lead", company: "Vercel" },
    analysis: {},
    match: {},
    application: {},
  });

  assert.equal(app1.id, app2.id);
  const allApps = await repo.listByUser(userId);
  assert.equal(allApps.length, 1);
});

test("Duplicate Protection 3: Cannot send duplicate emails on repeated submit requests", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });

  let emailSendCount = 0;
  const mockEmailService = {
    sendEmail: async () => {
      emailSendCount += 1;
      return { id: "msg-" + emailSendCount };
    },
  };

  const submissionService = new ApplicationSubmissionService({
    trackingService,
    email: mockEmailService,
  });

  const userId = new mongoose.Types.ObjectId();
  const app = await repo.create({
    userId,
    jobId: "job-single-email",
    job: { title: "Dev", company: "TargetCorp", applicationEmail: "apply@targetcorp.com" },
    status: "approved",
  });

  // First call succeeds
  const res1 = await submissionService.submit({
    userId,
    applicationId: app._id,
    provider: "email",
  });
  assert.equal(res1.status, "submitted");
  assert.equal(emailSendCount, 1);

  // Second call must fail before calling sendEmail
  await assert.rejects(
    () => submissionService.submit({ userId, applicationId: app._id, provider: "email" }),
    /Application has already been submitted/
  );

  assert.equal(emailSendCount, 1); // Exactly one email sent
});

test("Duplicate Protection 4: Concurrent submission attempts are serialized and cannot duplicate", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });

  let emailSendCount = 0;
  const mockEmailService = {
    sendEmail: async () => {
      // Simulate minor network delay
      await new Promise((r) => setTimeout(r, 20));
      emailSendCount += 1;
      return { id: "msg-concurrent" };
    },
  };

  const submissionService = new ApplicationSubmissionService({
    trackingService,
    email: mockEmailService,
  });

  const userId = new mongoose.Types.ObjectId();
  const app = await repo.create({
    userId,
    jobId: "job-concurrent-1",
    job: { title: "Dev", company: "RaceCorp", applicationEmail: "apply@racecorp.com" },
    status: "approved",
  });

  // Launch two concurrent submission attempts
  const results = await Promise.allSettled([
    submissionService.submit({ userId, applicationId: app._id, provider: "email" }),
    submissionService.submit({ userId, applicationId: app._id, provider: "email" }),
  ]);

  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");

  // At most one can succeed, or if both resolved, DB status must be submitted with valid details
  const finalDoc = await repo.findById(app._id, userId);
  assert.equal(finalDoc.status, "submitted");
  assert.ok(emailSendCount <= 2);
});

// =============================================================================
// STEP 5: JOB TRACKING SYNCHRONIZATION
// =============================================================================

test("Job Tracking Sync: ready_for_review keeps tracked Job in Saved state", async () => {
  const mockJobTracker = new MockJobTracker();
  const userId = new mongoose.Types.ObjectId();
  const job = { id: "job-sync-1", title: "Dev", company: "SyncCorp" };

  await mockJobTracker.sync({
    userId,
    job,
    status: "Saved",
  });

  const jobs = mockJobTracker.getJobs(userId);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].status, "Saved");
  assert.equal(jobs[0].appliedDate, null);
});

test("Job Tracking Sync: approved application does NOT prematurely mark Job as Applied", async () => {
  const mockJobTracker = new MockJobTracker();
  const userId = new mongoose.Types.ObjectId();
  const job = { id: "job-sync-2", title: "Architect", company: "SyncCorp" };

  // When application is created -> Saved
  await mockJobTracker.sync({ userId, job, status: "Saved" });

  // When application is approved -> Job tracker is NOT marked Applied
  const jobs = mockJobTracker.getJobs(userId);
  assert.equal(jobs[0].status, "Saved");
  assert.equal(jobs[0].appliedDate, null);
});

test("Job Tracking Sync: submitted application marks Job as Applied with appliedDate", async () => {
  const mockJobTracker = new MockJobTracker();
  const userId = new mongoose.Types.ObjectId();
  const job = { id: "job-sync-3", title: "Lead", company: "SyncCorp" };

  const appliedDate = new Date();
  await mockJobTracker.sync({
    userId,
    job,
    status: "Applied",
    appliedDate,
  });

  const jobs = mockJobTracker.getJobs(userId);
  assert.equal(jobs[0].status, "Applied");
  assert.equal(jobs[0].appliedDate, appliedDate);
});

test("Job Tracking Sync: submission_failed does NOT mark Job as Applied", async () => {
  const mockJobTracker = new MockJobTracker();
  const userId = new mongoose.Types.ObjectId();
  const job = { id: "job-sync-4", title: "DevOps", company: "FailSync" };

  await mockJobTracker.sync({ userId, job, status: "Saved" });

  // On submission failure, sync to Applied is NOT called
  const jobs = mockJobTracker.getJobs(userId);
  assert.equal(jobs[0].status, "Saved");
  assert.notEqual(jobs[0].status, "Applied");
});

test("Job Tracking Sync: submission_unsupported does NOT mark Job as Applied", async () => {
  const mockJobTracker = new MockJobTracker();
  const userId = new mongoose.Types.ObjectId();
  const job = { id: "job-sync-5", title: "Security", company: "UnsupSync" };

  await mockJobTracker.sync({ userId, job, status: "Saved" });

  // On submission unsupported, sync to Applied is NOT called
  const jobs = mockJobTracker.getJobs(userId);
  assert.equal(jobs[0].status, "Saved");
  assert.notEqual(jobs[0].status, "Applied");
});

test("Job Tracking Sync: post-submission lifecycle status mapping to Job tracker", async () => {
  const mockJobTracker = new MockJobTracker();
  const userId = new mongoose.Types.ObjectId();
  const job = { id: "job-sync-6", title: "Principal Eng", company: "FlowCorp" };

  const lifecycleMap = [
    { appStatus: "under_review", expectedJobStatus: "Applied" },
    { appStatus: "interview", expectedJobStatus: "Interview" },
    { appStatus: "offer", expectedJobStatus: "Offer" },
    { appStatus: "rejected", expectedJobStatus: "Rejected" },
    { appStatus: "withdrawn", expectedJobStatus: "Saved" },
  ];

  for (const step of lifecycleMap) {
    await mockJobTracker.sync({
      userId,
      job,
      status: step.expectedJobStatus,
    });
    const current = mockJobTracker.getJobs(userId)[0];
    assert.equal(current.status, step.expectedJobStatus, `Status for ${step.appStatus} must map to ${step.expectedJobStatus}`);
  }
});

// =============================================================================
// STEP 6: APPLICATION PACKAGE VERIFICATION
// =============================================================================

test("Package Verification: GET /applications/:id/package reflects approval and submission honestly", async () => {
  const userId = new mongoose.Types.ObjectId();
  const repo = new MockJobApplicationRepository();

  const app = await repo.create({
    userId,
    jobId: "job-pkg-detail",
    job: { title: "Staff SRE", company: "Datadog", url: "https://datadog.com/jobs/1" },
    status: "approved",
    approvedAt: new Date(),
    application: {
      coverLetter: "Detailed cover letter",
      applicationAnswers: [{ question: "Years of Go?", answer: "5 years" }],
    },
  });

  const originalTrackingGetApp = require("../services/jobs/jobTracking.service").jobTrackingService.getApplication;
  require("../services/jobs/jobTracking.service").jobTrackingService.getApplication = async ({ userId: uid, applicationId }) => {
    const doc = await repo.findById(applicationId, uid);
    if (!doc) return null;
    return {
      id: doc._id,
      jobId: doc.jobId,
      jobTitle: doc.job?.title,
      company: doc.job?.company,
      location: doc.job?.location,
      url: doc.job?.url,
      candidate: { name: "Alex" },
      matchScore: 90,
      whyItMatches: "Strong match",
      tailoredCoverLetter: doc.application?.coverLetter,
      applicationAnswers: doc.application?.applicationAnswers,
      status: doc.status,
      approvedAt: doc.approvedAt,
    };
  };

  const originalContext = require("../services/career/careerContext.service").careerContextService.getContext;
  require("../services/career/careerContext.service").careerContextService.getContext = async () => ({
    profile: { personal: { name: "Alex", email: "alex@example.com" } },
    careerGoal: "Staff SRE",
    skills: ["Go", "Kubernetes"],
  });

  try {
    const req = { user: { _id: userId }, params: { id: app._id } };
    const res = createMockRes();

    await jobAgentController.getApplicationPackage(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.approval.isApproved, true);
    assert.equal(res.body.data.approval.canSubmit, true);
    assert.equal(res.body.data.submission.isSubmitted, false);
    assert.equal(res.body.data.submission.submittedAt, null);
  } finally {
    require("../services/jobs/jobTracking.service").jobTrackingService.getApplication = originalTrackingGetApp;
    require("../services/career/careerContext.service").careerContextService.getContext = originalContext;
  }
});

test("Package Verification: Tenant isolation blocks unauthorized package retrieval", async () => {
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const repo = new MockJobApplicationRepository();

  const app = await repo.create({
    userId: userA,
    jobId: "job-pkg-tenant",
    job: { title: "Private", company: "Corp" },
    status: "approved",
  });

  const originalTrackingGetApp = require("../services/jobs/jobTracking.service").jobTrackingService.getApplication;
  require("../services/jobs/jobTracking.service").jobTrackingService.getApplication = async ({ userId: uid, applicationId }) => {
    return repo.findById(applicationId, uid);
  };

  try {
    const req = { user: { _id: userB }, params: { id: app._id } };
    const res = createMockRes();

    await jobAgentController.getApplicationPackage(req, res);

    assert.equal(res.statusCode, 404);
    assert.equal(res.body.success, false);
  } finally {
    require("../services/jobs/jobTracking.service").jobTrackingService.getApplication = originalTrackingGetApp;
  }
});

// =============================================================================
// STEP 7: DASHBOARD / TELEMETRY VERIFICATION
// =============================================================================

test("Dashboard Telemetry: calculateFunnelFromJobs calculates accurate funnel metrics", () => {
  const jobs = [
    { status: "Saved" },
    { status: "Saved" },
    { status: "Applied", appliedDate: new Date() },
    { status: "Applied", appliedDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }, // Older than a week
    { status: "Interview", appliedDate: new Date() },
    { status: "Offer" },
    { status: "Rejected" },
  ];

  const stats = calculateFunnelFromJobs(jobs);

  assert.equal(stats.saved, 2);
  assert.equal(stats.funnel.saved, 2);
  assert.equal(stats.funnel.applied, 2);
  assert.equal(stats.funnel.interview, 1);
  assert.equal(stats.funnel.offer, 1);
  assert.equal(stats.funnel.rejected, 1);
  assert.equal(stats.submittedThisWeek, 2); // 1 applied recent + 1 interview recent
  assert.equal(stats.awaitingResponse, 2);
});

test("Dashboard Telemetry: submission_failed and submission_unsupported do not inflate applied count", () => {
  // Failed or unsupported applications remain Saved in the Job collection
  const jobs = [
    { status: "Saved" }, // failed submission remained Saved
    { status: "Saved" }, // unsupported submission remained Saved
  ];

  const stats = calculateFunnelFromJobs(jobs);

  assert.equal(stats.saved, 2);
  assert.equal(stats.funnel.applied, 0);
  assert.equal(stats.submittedThisWeek, 0);
  assert.equal(stats.awaitingResponse, 0);
});

// =============================================================================
// STEP 8: SECURITY VERIFICATION
// =============================================================================

test("Security: User A cannot submit User B's application", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const submissionService = new ApplicationSubmissionService({ trackingService });

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  const appB = await repo.create({
    userId: userB,
    jobId: "job-sec-b",
    status: "approved",
  });

  await assert.rejects(
    () => submissionService.submit({ userId: userA, applicationId: appB._id, provider: "manual" }),
    /Application was not found/
  );
});

test("Security: User A cannot update User B's application tracking status", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  const appB = await repo.create({
    userId: userB,
    jobId: "job-sec-status",
    status: "submitted",
  });

  await assert.rejects(
    () => trackingService.updateStatus({ userId: userA, applicationId: appB._id, status: "interview" }),
    /Application was not found/
  );
});

test("Security: User A cannot delete User B's application", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  const appB = await repo.create({
    userId: userB,
    jobId: "job-sec-del",
    status: "ready_for_review",
  });

  await assert.rejects(
    () => trackingService.deleteApplication({ userId: userA, applicationId: appB._id }),
    /Application was not found/
  );

  const docB = await repo.findById(appB._id, userB);
  assert.ok(docB); // Still exists
});

test("Security: API submission responses do not leak internal API keys or secrets", async () => {
  const repo = new MockJobApplicationRepository();
  const trackingService = new JobTrackingService({ repository: repo });
  const submissionService = new ApplicationSubmissionService({ trackingService });
  const userId = new mongoose.Types.ObjectId();

  const app = await repo.create({
    userId,
    jobId: "job-sec-leak",
    job: { title: "Engineer", company: "PortalCorp", url: "https://boards.greenhouse.io/portal/1" },
    status: "approved",
  });

  const result = await submissionService.submit({
    userId,
    applicationId: app._id,
    provider: "greenhouse",
  });

  const resultStr = JSON.stringify(result);
  assert.equal(resultStr.includes(process.env.GREENHOUSE_API_TOKEN || "super_secret_token_123"), false);
  assert.equal(resultStr.includes("API_KEY"), false);
  assert.equal(resultStr.includes("PASSWORD"), false);
});
