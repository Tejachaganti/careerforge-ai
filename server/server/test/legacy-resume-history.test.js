"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const resumeRoutes = require("../routes/resumeRoutes");
const resumeController = require("../controllers/resumeController");
const Resume = require("../models/Resume");
const ResumeAnalysis = require("../models/ResumeAnalysis");
const { protect } = require("../middleware/authMiddleware");

// Helper to create mock response object
function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

// -----------------------------------------------------------------------------
// 1. ROUTE CONTRACT & REGISTRATION TESTS
// -----------------------------------------------------------------------------
test("Legacy Resume Routes: registers protect middleware, GET /history and DELETE /history/:id", () => {
  assert.ok(resumeRoutes, "resumeRoutes router should be defined");
  assert.ok(Array.isArray(resumeRoutes.stack), "router stack must be an array");

  const routes = [];
  let hasProtectMiddleware = false;

  for (const layer of resumeRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    } else if (layer.name === "protect") {
      hasProtectMiddleware = true;
    }
  }

  assert.ok(hasProtectMiddleware, "resumeRoutes must enforce protect middleware globally");
  assert.ok(
    routes.some((r) => r.method === "GET" && r.path === "/history"),
    "Must register GET /history"
  );
  assert.ok(
    routes.some((r) => r.method === "DELETE" && r.path === "/history/:id"),
    "Must register DELETE /history/:id"
  );
});

// -----------------------------------------------------------------------------
// 2. ADAPTER TESTS
// -----------------------------------------------------------------------------
test("Legacy Adapter: adaptResumeForLegacy normalizes V2 Resume into legacy V1 compatible contract without leaking raw text", () => {
  const v2Doc = {
    _id: new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c0d1"),
    userId: new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c0d2"),
    documentId: "doc-12345",
    title: "Senior Full Stack Resume",
    fileName: "resume_final.pdf",
    version: 2,
    text: "RAW SECRET RESUME TEXT THAT MUST NOT BE EXPOSED",
    ats: {
      overallScore: 88,
      categoryScores: { skills: 90, format: 85 },
      strengths: ["Strong React & Node", "Cloud architecture"],
      improvementSuggestions: ["Quantify impact on legacy systems"],
      missingKeywords: ["GraphQL", "Kafka"],
      missingSkills: ["Kubernetes"],
      executiveSummary: "Accomplished full-stack developer with 5+ years building scalable microservices.",
    },
    review: {
      seniorityLevel: "Senior",
      targetRoles: [{ title: "Full Stack Engineer", fitScore: 92 }],
    },
    parsedData: {
      skills: { allSkills: ["JavaScript", "TypeScript", "Node.js", "React", "MongoDB"] },
    },
    createdAt: new Date("2026-03-01T12:00:00Z"),
    updatedAt: new Date("2026-03-01T12:00:00Z"),
  };

  const adapted = resumeController.adaptResumeForLegacy(v2Doc);

  // V1 Legacy Fields
  assert.equal(adapted.atsScore, 88);
  assert.equal(adapted.summary, "Accomplished full-stack developer with 5+ years building scalable microservices.");
  assert.deepEqual(adapted.strengths, ["Strong React & Node", "Cloud architecture"]);
  assert.deepEqual(adapted.gaps, ["Kubernetes"]);
  assert.deepEqual(adapted.recommendations, ["Quantify impact on legacy systems"]);
  assert.deepEqual(adapted.keywords, ["GraphQL", "Kafka"]);
  assert.equal(adapted._id.toString(), "65f1a2b3c4d5e6f7a8b9c0d1");
  assert.equal(adapted.id, "65f1a2b3c4d5e6f7a8b9c0d1");

  // V2 Rich Fields
  assert.equal(adapted.title, "Senior Full Stack Resume");
  assert.equal(adapted.version, 2);
  assert.ok(adapted.analysis && adapted.analysis.categoryScores);
  assert.ok(adapted.extractedData && adapted.extractedData.skills);
  assert.equal(adapted.review.seniorityLevel, "Senior");

  // Security: Raw text and __v must NEVER be exposed
  assert.equal(adapted.text, undefined, "Sensitive raw text must not be exposed");
  assert.equal(adapted.__v, undefined);
});

// -----------------------------------------------------------------------------
// 3. REQUIRED TEST 1: Authenticated user with multiple Resume records
// -----------------------------------------------------------------------------
test("TEST 1: Authenticated user with multiple Resume records receives their resume history", async () => {
  const userId = new mongoose.Types.ObjectId();
  const mockResumes = [
    {
      _id: new mongoose.Types.ObjectId(),
      userId,
      title: "Resume Version 2",
      ats: { overallScore: 85, executiveSummary: "V2 Summary", strengths: ["Node.js"] },
      createdAt: new Date("2026-03-02T10:00:00Z"),
    },
    {
      _id: new mongoose.Types.ObjectId(),
      userId,
      title: "Resume Version 1",
      ats: { overallScore: 70, executiveSummary: "V1 Summary", strengths: ["JavaScript"] },
      createdAt: new Date("2026-03-01T10:00:00Z"),
    },
  ];

  const originalFind = Resume.find;
  Resume.find = (query) => {
    assert.equal(String(query.userId), String(userId));
    return {
      sort: (sortCriteria) => {
        assert.deepEqual(sortCriteria, { createdAt: -1 });
        return Promise.resolve(mockResumes);
      },
    };
  };

  try {
    const req = { user: { _id: userId } };
    const res = createMockRes();

    await resumeController.getHistory(req, res);

    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body), "Response body must be an array");
    assert.equal(res.body.length, 2);

    // Verify first item
    assert.equal(res.body[0].title, "Resume Version 2");
    assert.equal(res.body[0].atsScore, 85);
    assert.equal(res.body[0].summary, "V2 Summary");
    assert.deepEqual(res.body[0].strengths, ["Node.js"]);

    // Verify second item
    assert.equal(res.body[1].title, "Resume Version 1");
    assert.equal(res.body[1].atsScore, 70);
  } finally {
    Resume.find = originalFind;
  }
});

// -----------------------------------------------------------------------------
// 4. REQUIRED TEST 2: User A cannot receive User B's resume history
// -----------------------------------------------------------------------------
test("TEST 2: User A cannot receive User B's resume history (Tenant Isolation)", async () => {
  const userAId = new mongoose.Types.ObjectId();
  const userBId = new mongoose.Types.ObjectId();

  const allResumesInDb = [
    {
      _id: new mongoose.Types.ObjectId(),
      userId: userAId,
      title: "User A Resume",
      ats: { overallScore: 90 },
      createdAt: new Date(),
    },
    {
      _id: new mongoose.Types.ObjectId(),
      userId: userBId,
      title: "User B Resume",
      ats: { overallScore: 75 },
      createdAt: new Date(),
    },
  ];

  const originalFind = Resume.find;
  Resume.find = (query) => {
    // Filter by query.userId
    const filtered = allResumesInDb.filter(
      (doc) => String(doc.userId) === String(query.userId)
    );
    return {
      sort: () => Promise.resolve(filtered),
    };
  };

  try {
    // User A request
    const reqA = { user: { _id: userAId } };
    const resA = createMockRes();
    await resumeController.getHistory(reqA, resA);

    assert.equal(resA.statusCode, 200);
    assert.equal(resA.body.length, 1);
    assert.equal(resA.body[0].title, "User A Resume");
    assert.equal(String(resA.body[0].userId), String(userAId));

    // User B request
    const reqB = { user: { _id: userBId } };
    const resB = createMockRes();
    await resumeController.getHistory(reqB, resB);

    assert.equal(resB.statusCode, 200);
    assert.equal(resB.body.length, 1);
    assert.equal(resB.body[0].title, "User B Resume");
    assert.equal(String(resB.body[0].userId), String(userBId));
  } finally {
    Resume.find = originalFind;
  }
});

// -----------------------------------------------------------------------------
// 5. REQUIRED TEST 3: User with no resumes receives empty response
// -----------------------------------------------------------------------------
test("TEST 3: User with no resumes receives the correct empty response", async () => {
  const userId = new mongoose.Types.ObjectId();

  const originalFind = Resume.find;
  Resume.find = (query) => ({
    sort: () => Promise.resolve([]),
  });

  try {
    const req = { user: { _id: userId } };
    const res = createMockRes();

    await resumeController.getHistory(req, res);

    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body), "Must return an array");
    assert.equal(res.body.length, 0);
  } finally {
    Resume.find = originalFind;
  }
});

// -----------------------------------------------------------------------------
// 6. REQUIRED TEST 4: Unauthenticated request is rejected
// -----------------------------------------------------------------------------
test("TEST 4: Unauthenticated request is rejected by protect middleware and controller guard", async () => {
  process.env.JWT_SECRET = "test_jwt_secret_123";

  // Part A: protect middleware rejects request missing Authorization header
  let middlewareStatus = null;
  let middlewareBody = null;
  const reqNoAuth = { headers: {} };
  const resNoAuth = {
    status: (code) => {
      middlewareStatus = code;
      return { json: (b) => { middlewareBody = b; } };
    },
  };
  await protect(reqNoAuth, resNoAuth, () => assert.fail("protect should not call next()"));
  assert.equal(middlewareStatus, 401);
  assert.match(middlewareBody.message, /Authentication required/);

  // Part B: controller itself rejects request if user is absent
  const reqNoUser = { user: null };
  const resController = createMockRes();
  await resumeController.getHistory(reqNoUser, resController);
  assert.equal(resController.statusCode, 401);
  assert.match(resController.body.message, /Authentication required/);
});

// -----------------------------------------------------------------------------
// 7. REQUIRED TEST 5: Database failure is handled correctly
// -----------------------------------------------------------------------------
test("TEST 5: Database failure is handled correctly with 500 status", async () => {
  const userId = new mongoose.Types.ObjectId();

  const originalFind = Resume.find;
  Resume.find = () => {
    return {
      sort: () => Promise.reject(new Error("Mongo network connection timeout")),
    };
  };

  try {
    const req = { user: { _id: userId } };
    const res = createMockRes();

    await resumeController.getHistory(req, res);

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.message, "Mongo network connection timeout");
  } finally {
    Resume.find = originalFind;
  }
});

// -----------------------------------------------------------------------------
// 8. ADDITIONAL TEST: Pagination support on GET /history
// -----------------------------------------------------------------------------
test("Legacy Resume: supports page and limit pagination when requested", async () => {
  const userId = new mongoose.Types.ObjectId();
  const mockResumes = [
    {
      _id: new mongoose.Types.ObjectId(),
      userId,
      title: "Page 1 Item",
      ats: { overallScore: 80 },
      createdAt: new Date(),
    },
  ];

  const originalFind = Resume.find;
  const originalCount = Resume.countDocuments;

  Resume.countDocuments = async () => 5;
  Resume.find = () => ({
    sort: () => ({
      skip: () => ({
        limit: () => Promise.resolve(mockResumes),
      }),
    }),
  });

  try {
    const req = { user: { _id: userId }, query: { page: "1", limit: "1" } };
    const res = createMockRes();

    await resumeController.getHistory(req, res);

    assert.equal(res.statusCode, 200);
    assert.ok(res.body.items, "Must return items array in paginated mode");
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.pagination.page, 1);
    assert.equal(res.body.pagination.limit, 1);
    assert.equal(res.body.pagination.total, 5);
    assert.equal(res.body.pagination.totalPages, 5);
    assert.equal(res.body.pagination.hasNextPage, true);
  } finally {
    Resume.find = originalFind;
    Resume.countDocuments = originalCount;
  }
});

// -----------------------------------------------------------------------------
// 9. ADDITIONAL TEST: deleteHistory deletes from active Resume collection
// -----------------------------------------------------------------------------
test("Legacy Resume: deleteHistory deletes document from Resume collection and falls back to ResumeAnalysis", async () => {
  const userId = new mongoose.Types.ObjectId();
  const resumeId = new mongoose.Types.ObjectId();

  let resumeDeleted = false;
  let analysisDeleted = false;

  const origResumeDelete = Resume.findOneAndDelete;
  const origAnalysisDelete = ResumeAnalysis.findOneAndDelete;

  Resume.findOneAndDelete = async (query) => {
    if (String(query._id) === String(resumeId) && String(query.userId) === String(userId)) {
      resumeDeleted = true;
      return { _id: resumeId, userId };
    }
    return null;
  };

  ResumeAnalysis.findOneAndDelete = async () => {
    analysisDeleted = true;
    return null;
  };

  try {
    const req = { user: { _id: userId }, params: { id: resumeId.toString() } };
    const res = createMockRes();

    await resumeController.deleteHistory(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.message, "Analysis deleted");
    assert.equal(resumeDeleted, true);
    assert.equal(analysisDeleted, false, "Should not hit fallback if found in Resume");
  } finally {
    Resume.findOneAndDelete = origResumeDelete;
    ResumeAnalysis.findOneAndDelete = origAnalysisDelete;
  }
});

