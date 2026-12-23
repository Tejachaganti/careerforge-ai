"use strict";

const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const profileRoutes = require("../routes/profileRoutes");
const profileController = require("../controllers/profileController");
const { agentRouter } = require("../agent/agent.router");
const { AGENTS } = require("../agent/agent.registry");

function createMockRes() {
  return {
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
}

test.before(async () => {
  if (process.env.MONGO_URI && mongoose.connection.readyState === 0) {
    try {
      await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    } catch {
      // Connect failed or skipped
    }
  }
});

test.after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

// -----------------------------------------------------------------------------
// 1. ROUTE CONTRACT & REGISTRATION TESTS
// -----------------------------------------------------------------------------
test("Profile Routes Contract: Registers /evidence and /evidence/compare", () => {
  assert.ok(profileRoutes, "profileRoutes must be exported");
  assert.ok(Array.isArray(profileRoutes.stack), "router stack must be an array");

  const registered = [];
  for (const layer of profileRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        registered.push({ method, path: layer.route.path });
      }
    }
  }

  assert.ok(
    registered.some((r) => r.method === "GET" && r.path === "/evidence"),
    "Must register GET /evidence"
  );
  assert.ok(
    registered.some((r) => r.method === "POST" && r.path === "/evidence/compare"),
    "Must register POST /evidence/compare"
  );
});

// -----------------------------------------------------------------------------
// 2. AGENT ROUTER NATURAL LANGUAGE INTENT CLASSIFICATION (Parts 22 & 23)
// -----------------------------------------------------------------------------
test("Agent Router: Routes natural career evidence queries correctly", () => {
  // Query 1: "What skills do I have evidence for?"
  const res1 = agentRouter.classify("What skills do I have evidence for?");
  assert.equal(res1.intent, "career_evidence");
  assert.equal(res1.agent, AGENTS.PROFILE_INTELLIGENCE);

  // Query 2: "Which of my projects are demonstrated?"
  const res2 = agentRouter.classify("Which of my projects are demonstrated?");
  assert.equal(res2.intent, "career_evidence");
  assert.equal(res2.agent, AGENTS.PROFILE_INTELLIGENCE);

  // Query 3: "What skills are missing evidence?"
  const res3 = agentRouter.classify("What skills are missing evidence?");
  assert.equal(res3.intent, "career_evidence");
  assert.equal(res3.agent, AGENTS.PROFILE_INTELLIGENCE);

  // Query 4: "How strong is my professional profile?"
  const res4 = agentRouter.classify("How strong is my professional profile?");
  assert.equal(res4.intent, "career_evidence");
  assert.equal(res4.agent, AGENTS.PROFILE_INTELLIGENCE);

  // Query 5: "Compare my profile with this job."
  const res5 = agentRouter.classify("Compare my profile with this job.");
  assert.equal(res5.intent, "profile_job_compare");
  assert.equal(res5.agent, AGENTS.JOB_MATCHING);

  // Query 6: Compound Workflow: "Analyze my profile and tell me what skills I need to improve for AI Engineer jobs."
  const res6 = agentRouter.classify("Analyze my profile and tell me what skills I need to improve for AI Engineer jobs.");
  assert.equal(res6.intent, "profile_compound_workflow");
  assert.equal(res6.agent, AGENTS.CAREER);
  assert.ok(res6.executionPlan.some((p) => p.tool === "career_context"));
  assert.ok(res6.executionPlan.some((p) => p.tool === "career_intelligence"));
  assert.ok(res6.executionPlan.some((p) => p.tool === "learning_resources"));
});

// -----------------------------------------------------------------------------
// 3. CONTROLLER EXECUTION TESTS
// -----------------------------------------------------------------------------
test("Profile Controller: getCareerEvidence executes and returns structured graph", async () => {
  if (mongoose.connection.readyState === 0) return; // Skip if offline

  const req = {
    user: { _id: new mongoose.Types.ObjectId() },
  };
  const res = createMockRes();

  await profileController.getCareerEvidence(req, res);

  assert.equal(res.statusCode, 200);
  assert.ok(res.body);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data);
  assert.ok(Array.isArray(res.body.data.skills));
  assert.ok(Array.isArray(res.body.data.projects));
  assert.ok(res.body.data.profileHealth);
});

test("Profile Controller: compareCareerEvidence evaluates target role", async () => {
  if (mongoose.connection.readyState === 0) return; // Skip if offline

  const req = {
    user: { _id: new mongoose.Types.ObjectId() },
    body: {
      jobRequirements: {
        title: "Full Stack Engineer",
        requiredSkills: ["React", "Node.js"],
        preferredSkills: ["GraphQL"],
      },
    },
  };
  const res = createMockRes();

  await profileController.compareCareerEvidence(req, res);

  assert.equal(res.statusCode, 200);
  assert.ok(res.body);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data);
  assert.equal(res.body.data.jobRole, "Full Stack Engineer");
  assert.ok(Array.isArray(res.body.data.comparison));
  assert.equal(res.body.data.comparison.length, 3);
});

