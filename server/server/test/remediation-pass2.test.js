"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

// Models
const Job = require("../models/Job");

// Services
const { resumeIntelligenceService } = require("../services/resume/resumeIntelligence.service");
const { interviewService } = require("../services/interview/interview.service");
const { codingSubmissionService } = require("../services/coding/codingSubmission.service");

// Controllers
const { getJobs } = require("../controllers/jobController");
const resumeIntelligenceController = require("../controllers/resumeIntelligenceController");
const interviewController = require("../controllers/interviewController");
const codingController = require("../controllers/codingController");

// Services & Factories
const {
  getExecutionCapability,
  createExecutionProvider,
} = require("../services/coding/execution/executionProvider.factory");

// Middlewares
const { requestIdMiddleware } = require("../middleware/requestId");

// Canonical Agent Registry
const agent = require("../agent");

// =============================================================================
// 1. DATABASE COMPOUND INDEXES (Job Model)
// =============================================================================

test("DB Performance: Job model defines compound indexes for user-scoped timeline & status queries", () => {
  const indexes = Job.schema.indexes();
  assert.ok(Array.isArray(indexes), "Job schema must define indexes");

  const hasTimelineIndex = indexes.some(
    ([fields]) => fields.userId === 1 && fields.createdAt === -1
  );
  assert.ok(
    hasTimelineIndex,
    "Job schema must have compound index { userId: 1, createdAt: -1 }"
  );

  const hasStatusTimelineIndex = indexes.some(
    ([fields]) =>
      fields.userId === 1 && fields.status === 1 && fields.createdAt === -1
  );
  assert.ok(
    hasStatusTimelineIndex,
    "Job schema must have compound index { userId: 1, status: 1, createdAt: -1 }"
  );
});

// =============================================================================
// 2. API PAGINATION & BACKWARD COMPATIBILITY
// =============================================================================

test("Pagination: Job controller returns backward-compatible array when pagination params are omitted", async () => {
  const originalFind = Job.find;

  const mockJobs = [
    { _id: "job-1", title: "Frontend Engineer", company: "Acme" },
    { _id: "job-2", title: "Backend Engineer", company: "Beta" },
  ];

  Job.find = () => ({
    sort: () => ({
      limit: () => ({
        lean: async () => mockJobs,
      }),
    }),
  });

  const req = { user: { _id: "user-123" }, query: {} };
  let jsonResult = null;
  const res = {
    status: () => res,
    json: (data) => {
      jsonResult = data;
    },
  };

  try {
    await getJobs(req, res);
    assert.ok(
      Array.isArray(jsonResult),
      "Without pagination params, getJobs must return an Array directly for compatibility"
    );
    assert.equal(jsonResult.length, 2);
  } finally {
    Job.find = originalFind;
  }
});

test("Pagination: Job controller returns standardized { items, pagination } contract when page/limit requested", async () => {
  const originalFind = Job.find;
  const originalCount = Job.countDocuments;

  const mockJobs = [
    { _id: "job-1", title: "Frontend Engineer", company: "Acme" },
  ];

  Job.find = () => ({
    sort: () => ({
      skip: () => ({
        limit: () => ({
          lean: async () => mockJobs,
        }),
      }),
    }),
  });
  Job.countDocuments = async () => 25;

  const req = { user: { _id: "user-123" }, query: { page: "2", limit: "10" } };
  let jsonResult = null;
  const res = {
    status: () => res,
    json: (data) => {
      jsonResult = data;
    },
  };

  try {
    await getJobs(req, res);
    assert.ok(
      jsonResult && jsonResult.items && jsonResult.pagination,
      "When paginated, must return { items, pagination }"
    );
    assert.equal(jsonResult.pagination.page, 2);
    assert.equal(jsonResult.pagination.limit, 10);
    assert.equal(jsonResult.pagination.total, 25);
    assert.equal(jsonResult.pagination.totalPages, 3);
    assert.equal(jsonResult.pagination.hasNextPage, true);
    assert.equal(jsonResult.pagination.hasPreviousPage, true);
    assert.equal(jsonResult.items.length, 1);
  } finally {
    Job.find = originalFind;
    Job.countDocuments = originalCount;
  }
});

test("Pagination: Resume Intelligence history supports pagination contract", async () => {
  const originalHistory = resumeIntelligenceService.history;

  const mockResumes = [
    { id: "res-1", title: "Senior Resume" },
    { id: "res-2", title: "Frontend Resume" },
    { id: "res-3", title: "Backend Resume" },
  ];

  resumeIntelligenceService.history = async () => mockResumes;

  const req = { user: { _id: "user-123" }, query: { page: "1", limit: "2" } };
  let jsonResult = null;
  const res = {
    status: () => res,
    json: (data) => {
      jsonResult = data;
    },
  };

  try {
    await resumeIntelligenceController.history(req, res);
    assert.ok(jsonResult.items, "Must return items array");
    assert.equal(jsonResult.items.length, 2);
    assert.ok(jsonResult.pagination, "Must return pagination object");
    assert.equal(jsonResult.pagination.page, 1);
    assert.equal(jsonResult.pagination.limit, 2);
    assert.equal(jsonResult.pagination.total, 3);
    assert.equal(jsonResult.pagination.totalPages, 2);
    assert.equal(jsonResult.pagination.hasNextPage, true);
    assert.equal(jsonResult.pagination.hasPreviousPage, false);
  } finally {
    resumeIntelligenceService.history = originalHistory;
  }
});

test("Pagination: Interview session history supports pagination contract", async () => {
  const originalHistory = interviewService.history;

  const mockSessions = [
    { id: "sess-1", type: "technical" },
    { id: "sess-2", type: "behavioral" },
    { id: "sess-3", type: "system_design" },
  ];

  interviewService.history = async () => mockSessions;

  const req = { user: { _id: "user-123" }, query: { page: "1", limit: "2" } };
  let jsonResult = null;
  const res = {
    status: () => res,
    json: (data) => {
      jsonResult = data;
    },
  };

  try {
    await interviewController.history(req, res);
    assert.ok(jsonResult.success, "Response must indicate success");
    assert.equal(jsonResult.data.length, 2);
    assert.ok(jsonResult.pagination, "Response must include pagination");
    assert.equal(jsonResult.pagination.page, 1);
    assert.equal(jsonResult.pagination.limit, 2);
    assert.equal(jsonResult.pagination.total, 3);
    assert.equal(jsonResult.pagination.totalPages, 2);
    assert.equal(jsonResult.pagination.hasNextPage, true);
    assert.equal(jsonResult.pagination.hasPreviousPage, false);
  } finally {
    interviewService.history = originalHistory;
  }
});

test("Pagination: Coding submission history supports pagination contract", async () => {
  const originalSubmissions = codingSubmissionService.getUserSubmissions;

  const mockSubmissions = [
    { _id: "sub-1", code: "print(1)" },
    { _id: "sub-2", code: "print(2)" },
    { _id: "sub-3", code: "print(3)" },
  ];

  codingSubmissionService.getUserSubmissions = async () => mockSubmissions;

  const req = { user: { _id: "user-123" }, query: { page: "1", limit: "2" } };
  let jsonResult = null;
  const res = {
    status: () => res,
    json: (data) => {
      jsonResult = data;
    },
  };

  try {
    await codingController.history(req, res);
    assert.ok(jsonResult.success, "Response must indicate success");
    assert.equal(jsonResult.data.length, 2);
    assert.ok(jsonResult.pagination, "Response must include pagination");
    assert.equal(jsonResult.pagination.total, 3);
    assert.equal(jsonResult.pagination.totalPages, 2);
    assert.equal(jsonResult.pagination.hasNextPage, true);
  } finally {
    codingSubmissionService.getUserSubmissions = originalSubmissions;
  }
});

// =============================================================================
// 3. CODING EXECUTION PRODUCTION HONESTY
// =============================================================================

test("Coding Honesty: getExecutionCapability reports capability status accurately", () => {
  const capability = getExecutionCapability();
  assert.ok(capability, "Capability object must be returned");
  assert.ok("provider" in capability, "Must report provider");
  assert.ok("isReal" in capability, "Must report isReal flag");
  assert.ok("available" in capability, "Must report available flag");
  assert.ok("mode" in capability, "Must report mode");
});

test("Coding Honesty: Production environment explicitly rejects unconfigured/mock execution with error", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevProvider = process.env.CODE_EXECUTION_PROVIDER;
  try {
    process.env.NODE_ENV = "production";
    process.env.CODE_EXECUTION_PROVIDER = "mock";

    assert.throws(
      () => {
        createExecutionProvider();
      },
      (err) => {
        assert.match(
          err.message,
          /Code execution is not configured for this environment/
        );
        return true;
      }
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
    process.env.CODE_EXECUTION_PROVIDER = prevProvider;
  }
});

test("Coding Honesty: GET /capability returns execution capability payload via controller", async () => {
  const req = {};
  let statusCode = 200;
  let jsonResult = null;
  const res = {
    status: (code) => {
      statusCode = code;
      return res;
    },
    json: (data) => {
      jsonResult = data;
    },
  };

  await codingController.getCapability(req, res);
  assert.equal(statusCode, 200);
  assert.ok(jsonResult.success);
  assert.ok(jsonResult.data.provider);
});

// =============================================================================
// 4. REQUEST ID MIDDLEWARE & TRACING
// =============================================================================

test("Request Tracing: requestIdMiddleware generates unique UUID when header is absent", (t, done) => {
  const req = { headers: {} };
  const headers = {};
  const res = {
    setHeader: (key, val) => {
      headers[key.toLowerCase()] = val;
    },
  };

  requestIdMiddleware(req, res, () => {
    assert.ok(req.id, "req.id must be generated");
    assert.equal(headers["x-request-id"], req.id, "Response header must match req.id");
    done();
  });
});

test("Request Tracing: requestIdMiddleware preserves existing X-Request-ID header", (t, done) => {
  const existingId = "trace-upstream-abc-123";
  const req = { headers: { "x-request-id": existingId } };
  const headers = {};
  const res = {
    setHeader: (key, val) => {
      headers[key.toLowerCase()] = val;
    },
  };

  requestIdMiddleware(req, res, () => {
    assert.equal(req.id, existingId, "req.id must preserve incoming header");
    assert.equal(headers["x-request-id"], existingId, "Response header must match existing id");
    done();
  });
});

// =============================================================================
// 5. CANONICAL AGENT REGISTRY EXPORTS (No Dead Prototypes)
// =============================================================================

test("Agent Integrity: Canonical Phase 16 exports remain complete and functional after cleanup", () => {
  assert.ok(agent.agentRouter, "agentRouter must be exported");
  assert.ok(agent.agentRegistry, "agentRegistry must be exported");
  assert.ok(agent.toolRegistry, "toolRegistry must be exported");
  assert.ok(agent.agentOrchestrator, "agentOrchestrator must be exported");
  assert.ok(agent.buildDeterministicSummary, "buildDeterministicSummary must be exported");
  assert.ok(typeof agent.classifyIntent === "function", "classifyIntent must be a function");

  // Verify no dead exports exist
  assert.equal(agent.careerAgent, undefined, "Dead careerAgent prototype must not be exported");
  assert.equal(agent.agentService, undefined, "Dead agentService prototype must not be exported");
});
