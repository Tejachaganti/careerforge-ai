"use strict";

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");
const { agentOrchestrator } = require("../agent/agent.orchestrator");

// In-memory backing store for notifications
const inMemoryNotifs = new Map();

if (mongoose.connection.readyState !== 1) {
  Notification.prototype.save = async function () {
    this._id = this._id || new mongoose.Types.ObjectId();
    const obj = this.toObject ? this.toObject() : { ...this._doc };
    inMemoryNotifs.set(this._id.toString(), obj);
    return this;
  };
  Notification.findById = async function (id) {
    const found = inMemoryNotifs.get(id?.toString());
    if (!found) return null;
    return { ...found };
  };
  Notification.find = function (query) {
    const userNotifs = Array.from(inMemoryNotifs.values()).filter(
      (n) => n.userId?.toString() === query.userId?.toString()
    );
    return {
      sort: () => ({
        skip: () => ({
          limit: () => ({
            lean: async () => userNotifs,
          }),
        }),
      }),
    };
  };
}

test("Phase 19 Unified Command: Multi-Intent Routing & 3-Step Execution Plan Formulation", () => {
  const prompt = "Find current AI internships in India, compare them with my profile, and remind me every Monday about new matching opportunities.";
  const routing = agentRouter.classify(prompt);

  assert.equal(routing.intent, "search_match_and_remind");
  assert.equal(routing.agent, "job_matching_agent");
  assert.ok(routing.confidence >= 0.95);

  assert.ok(routing.tools.includes("job_search"));
  assert.ok(routing.tools.includes("career_context"));
  assert.ok(routing.tools.includes("notification_create"));

  assert.equal(routing.executionPlan.length, 3);
  assert.equal(routing.executionPlan[0].tool, "job_search");
  assert.equal(routing.executionPlan[1].tool, "career_context");
  assert.equal(routing.executionPlan[2].tool, "notification_create");
});

test("Phase 19 Unified Command: Tool Execution Pipeline Integrity", async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  // Step 1: job_search tool executes with prompt extraction
  const jobSearchTool = toolRegistry.get("job_search");
  const jobRes = await jobSearchTool.execute({
    userId,
    args: { prompt: "Find current AI internships in India" },
  });
  assert.ok(jobRes.query.includes("AI internships"));
  assert.equal(jobRes.location, "in");
  assert.ok(Array.isArray(jobRes.jobs));

  // Step 2: career_context loads verified candidate state
  const careerContextTool = toolRegistry.get("career_context");
  const contextRes = await careerContextTool.execute({ userId });
  assert.equal(contextRes.userId, userId);
  assert.ok(Array.isArray(contextRes.skills));

  // Step 3: notification_create creates Monday recurring reminder
  const notifTool = toolRegistry.get("notification_create");
  const notifRes = await notifTool.execute({
    userId,
    args: {
      prompt: "remind me every Monday about new matching opportunities",
      title: "Weekly AI Internship Alerts",
      message: "Curated AI internships in India matching your profile.",
    },
  });
  assert.equal(notifRes.created, true);
  assert.equal(notifRes.recurring?.frequency, "WEEKLY");
  assert.ok(notifRes.scheduledFor instanceof Date);
});
