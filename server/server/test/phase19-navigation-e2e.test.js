"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const UserNavigationPreference = require("../models/UserNavigationPreference");
const {
  navigationPreferenceService,
  CANONICAL_NAV_ITEMS,
} = require("../services/navigation/navigationPreference.service");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");
const { agentOrchestrator } = require("../agent/agent.orchestrator");

// In-memory backing store for offline unit test execution
const inMemoryPrefs = new Map();

if (mongoose.connection.readyState !== 1) {
  UserNavigationPreference.findOne = async function (filter) {
    const key = filter.userId?.toString();
    const found = inMemoryPrefs.get(key);
    return found ? { ...found } : null;
  };
  UserNavigationPreference.findOneAndUpdate = async function (filter, update) {
    const key = filter.userId?.toString();
    const current = inMemoryPrefs.get(key) || {
      userId: filter.userId,
      hiddenItems: [],
      orderedItems: [...CANONICAL_NAV_ITEMS],
      version: 1,
    };
    if (update.$set?.hiddenItems) current.hiddenItems = update.$set.hiddenItems;
    if (update.$set?.orderedItems) current.orderedItems = update.$set.orderedItems;
    if (update.$inc?.version) current.version = (current.version || 1) + update.$inc.version;
    inMemoryPrefs.set(key, current);
    return { ...current };
  };
  UserNavigationPreference.deleteOne = async function (filter) {
    const key = filter.userId?.toString();
    return { deletedCount: inMemoryPrefs.delete(key) ? 1 : 0 };
  };
}

test("Phase 19 E2E: Page Navigation Aliases & Typed Actions", async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  // 1. "Show me my job applications" -> PAGE_OPEN /job-tracker
  const r1 = agentRouter.classify("Show me my job applications");
  assert.equal(r1.intent, "ui_navigation");
  assert.equal(r1.agent, "ui_preference_agent");
  const tool1 = toolRegistry.get("page_navigation");
  const res1 = await tool1.execute({ userId, args: { page: "job applications" } });
  assert.equal(res1.navigated, true);
  assert.equal(res1.path, "/job-tracker");
  assert.equal(res1.uiAction.type, "PAGE_OPEN");
  assert.equal(res1.uiAction.payload.path, "/job-tracker");

  // 2. "Open my interview preparation" -> PAGE_OPEN /interview-prep
  const r2 = agentRouter.classify("Open my interview preparation");
  assert.equal(r2.intent, "ui_navigation");
  const res2 = await tool1.execute({ userId, args: { page: "interview preparation" } });
  assert.equal(res2.path, "/interview-prep");
  assert.equal(res2.uiAction.type, "PAGE_OPEN");

  // 3. "Open my career roadmap" -> PAGE_OPEN /career-roadmap
  const r3 = agentRouter.classify("Open my career roadmap");
  assert.equal(r3.intent, "ui_navigation");
  const res3 = await tool1.execute({ userId, args: { page: "career roadmap" } });
  assert.equal(res3.path, "/career-roadmap");
  assert.equal(res3.uiAction.type, "PAGE_OPEN");

  // 4. "Focus on Job Tracker" -> PAGE_OPEN /job-tracker
  const r4 = agentRouter.classify("Focus on Job Tracker");
  assert.equal(r4.intent, "ui_navigation");
  const res4 = await tool1.execute({ userId, args: { page: "Job Tracker" } });
  assert.equal(res4.path, "/job-tracker");
  assert.equal(res4.uiAction.type, "PAGE_OPEN");
});

test("Phase 19 E2E: Sidebar Preferences Customization (Hide, Show, Reorder, Reset)", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const navTool = toolRegistry.get("navigation_preferences");

  // 1. "Hide learning from the sidebar" -> NAV_HIDE
  const rHide = agentRouter.classify("Hide learning from the sidebar");
  assert.equal(rHide.intent, "ui_navigation");
  const resHide = await navTool.execute({
    userId,
    args: { prompt: "Hide learning from the sidebar" },
  });
  assert.equal(resHide.action, "hide");
  assert.equal(resHide.item, "learning");
  assert.equal(resHide.uiAction.type, "NAV_HIDE");
  assert.ok(resHide.preferences.hiddenItems.includes("learning"));

  // Check persistence
  const saved1 = await navigationPreferenceService.getPreferences(userId);
  assert.ok(saved1.hiddenItems.includes("learning"));

  // 2. "Show learning in the sidebar" -> NAV_SHOW
  const rShow = agentRouter.classify("Show learning in the sidebar");
  assert.equal(rShow.intent, "ui_navigation");
  const resShow = await navTool.execute({
    userId,
    args: { prompt: "Show learning in the sidebar" },
  });
  assert.equal(resShow.action, "show");
  assert.equal(resShow.item, "learning");
  assert.equal(resShow.uiAction.type, "NAV_SHOW");
  assert.ok(!resShow.preferences.hiddenItems.includes("learning"));

  // Check persistence
  const saved2 = await navigationPreferenceService.getPreferences(userId);
  assert.ok(!saved2.hiddenItems.includes("learning"));

  // 3. "Move Interview Prep above Career Roadmap" -> NAV_REORDER
  const rMove = agentRouter.classify("Move Interview Prep above Career Roadmap");
  assert.equal(rMove.intent, "ui_navigation");
  const resMove = await navTool.execute({
    userId,
    args: { prompt: "Move Interview Prep above Career Roadmap" },
  });
  assert.equal(resMove.action, "reorder");
  assert.equal(resMove.uiAction.type, "NAV_REORDER");

  const ordered = resMove.preferences.orderedItems;
  const idxInterview = ordered.indexOf("interview-prep");
  const idxRoadmap = ordered.indexOf("career-roadmap");
  assert.ok(idxInterview !== -1, "interview-prep must be in orderedItems");
  assert.ok(idxRoadmap !== -1, "career-roadmap must be in orderedItems");
  assert.ok(idxInterview < idxRoadmap, "interview-prep must precede career-roadmap in orderedItems");

  // 4. "Reset my navigation" -> NAV_RESET
  const rReset = agentRouter.classify("Reset my navigation");
  assert.equal(rReset.intent, "ui_navigation");
  const resReset = await navTool.execute({
    userId,
    args: { prompt: "Reset my navigation" },
  });
  assert.equal(resReset.action, "reset");
  assert.equal(resReset.uiAction.type, "NAV_RESET");
  assert.equal(resReset.preferences.hiddenItems.length, 0);
  assert.equal(resReset.preferences.orderedItems.length, CANONICAL_NAV_ITEMS.length);
});

test("Phase 19 E2E: Orchestrator End-to-End Navigation Execution", async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  const result = await agentOrchestrator.orchestrate({
    userId,
    question: "Open Career Command Center",
  });

  assert.equal(result.agent, "ui_preference_agent");
  assert.ok(result.uiActions && result.uiActions.length > 0);
  const action = result.uiActions[0];
  assert.equal(action.type, "PAGE_OPEN");
  assert.equal(action.payload.path, "/command-center");
});
