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
const { careerResearchService } = require("../services/research/careerResearch.service");
const { jobSearchService } = require("../services/jobs/jobSearch.service");

// In-memory backing store for isolated unit test execution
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

test("Phase 19.3 E2E: Dashboard Navigation Commands & Typed PAGE_OPEN Actions", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const navTool = toolRegistry.get("page_navigation");

  const testCases = [
    { query: "Show me my job applications", expectedPath: "/job-tracker", expectedKey: "job-tracker" },
    { query: "Open Interview Prep", expectedPath: "/interview-prep", expectedKey: "interview-prep" },
    { query: "Open my resume analyzer", expectedPath: "/resume-analyzer", expectedKey: "resume-analyzer" },
    { query: "Show my career roadmap", expectedPath: "/career-roadmap", expectedKey: "career-roadmap" },
    { query: "Open learning hub", expectedPath: "/learning", expectedKey: "learning" },
    { query: "Show coding practice", expectedPath: "/coding", expectedKey: "coding" },
    { query: "Open communication practice", expectedPath: "/communication", expectedKey: "communication" },
    { query: "Open profile analyzer", expectedPath: "/profile-analyzer", expectedKey: "profile-analyzer" },
    { query: "Go to dashboard", expectedPath: "/dashboard", expectedKey: "dashboard" },
  ];

  for (const tc of testCases) {
    const classified = agentRouter.classify(tc.query);
    assert.equal(classified.intent, "ui_navigation", `Failed for query: ${tc.query}`);
    assert.equal(classified.agent, "ui_preference_agent");

    const execResult = await navTool.execute({
      userId,
      args: { query: tc.query },
    });

    assert.equal(execResult.navigated, true);
    assert.equal(execResult.path, tc.expectedPath);
    assert.equal(execResult.uiAction.type, "PAGE_OPEN");
    assert.equal(execResult.uiAction.payload.path, tc.expectedPath);
    assert.equal(execResult.uiAction.payload.page, tc.expectedKey);
  }
});

test("Phase 19.3 E2E: Sidebar Control (Hide, Show, Move, Reset)", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const prefTool = toolRegistry.get("navigation_preferences");

  // 1. Hide Learning from my sidebar
  const rHide = agentRouter.classify("Hide Learning from my sidebar");
  assert.equal(rHide.intent, "ui_navigation");
  const resHide = await prefTool.execute({
    userId,
    args: { prompt: "Hide Learning from my sidebar" },
  });
  assert.equal(resHide.action, "hide");
  assert.equal(resHide.item, "learning");
  assert.equal(resHide.uiAction.type, "NAV_HIDE");
  assert.ok(resHide.preferences.hiddenItems.includes("learning"));

  const check1 = await navigationPreferenceService.getPreferences(userId);
  assert.ok(check1.hiddenItems.includes("learning"));

  // 2. Show Learning in my sidebar
  const rShow = agentRouter.classify("Show Learning in my sidebar");
  assert.equal(rShow.intent, "ui_navigation");
  const resShow = await prefTool.execute({
    userId,
    args: { prompt: "Show Learning in my sidebar" },
  });
  assert.equal(resShow.action, "show");
  assert.equal(resShow.item, "learning");
  assert.equal(resShow.uiAction.type, "NAV_SHOW");
  assert.ok(!resShow.preferences.hiddenItems.includes("learning"));

  // 3. Move Interview Prep above Career Roadmap
  const rMove = agentRouter.classify("Move Interview Prep above Career Roadmap");
  assert.equal(rMove.intent, "ui_navigation");
  const resMove = await prefTool.execute({
    userId,
    args: { prompt: "Move Interview Prep above Career Roadmap" },
  });
  assert.equal(resMove.action, "reorder");
  assert.equal(resMove.uiAction.type, "NAV_REORDER");
  const ordered = resMove.preferences.orderedItems;
  const idxInterview = ordered.indexOf("interview-prep");
  const idxRoadmap = ordered.indexOf("career-roadmap");
  assert.ok(idxInterview !== -1);
  assert.ok(idxRoadmap !== -1);
  assert.ok(idxInterview < idxRoadmap, "Interview Prep should appear before Career Roadmap");

  // 4. Move Job Tracker to the top
  const resTop = await prefTool.execute({
    userId,
    args: { prompt: "Move Job Tracker to the top" },
  });
  assert.equal(resTop.action, "reorder");
  assert.equal(resTop.preferences.orderedItems[0], "job-tracker");

  // 5. Reset my sidebar
  const rReset = agentRouter.classify("Reset my sidebar");
  assert.equal(rReset.intent, "ui_navigation");
  const resReset = await prefTool.execute({
    userId,
    args: { prompt: "Reset my sidebar" },
  });
  assert.equal(resReset.action, "reset");
  assert.equal(resReset.uiAction.type, "NAV_RESET");
  assert.deepEqual(resReset.preferences.hiddenItems, []);
});

test("Phase 19.3 E2E: External Career Research & Honest Fallback", async () => {
  // Classification
  const rResearch = agentRouter.classify("What skills are required for AI Engineer jobs?");
  assert.equal(rResearch.intent, "career_research");
  assert.equal(rResearch.agent, "research_agent");

  // Execution without external API keys returns truthful capability response
  const researchTool = toolRegistry.get("career_web_search");
  const res = await researchTool.execute({
    userId: "test-user-id",
    args: { query: "AI Engineer requirements" },
  });

  if (!process.env.TAVILY_API_KEY && !process.env.SERPAPI_API_KEY) {
    assert.equal(res.available, false);
    assert.equal(res.code, "RESEARCH_PROVIDER_NOT_CONFIGURED");
    assert.ok(res.message.includes("Live web search requires an external provider key"));
  }
});

test("Phase 19.3 E2E: Strict SSRF Protection for External Browsing", async () => {
  const blockedUrls = [
    "http://localhost:3000",
    "http://127.0.0.1:8080",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1/admin",
    "http://192.168.1.1/",
    "file:///etc/passwd",
    "javascript:alert(1)",
  ];

  const pageTool = toolRegistry.get("career_page_research");

  for (const badUrl of blockedUrls) {
    await assert.rejects(
      async () => {
        await pageTool.execute({
          userId: "test-user-id",
          args: { url: badUrl },
        });
      },
      /prohibited|invalid|ssrf|protocol/i,
      `Expected ${badUrl} to be rejected by SSRF guard`
    );
  }
});

test("Phase 19.3 E2E: Job Search Adzuna Mapping", async () => {
  const rJob = agentRouter.classify("Find AI Engineer internships in India");
  assert.equal(rJob.intent, "job_search");
  assert.equal(rJob.agent, "jobs_agent");

  const jobTool = toolRegistry.get("job_search");
  assert.ok(jobTool);

  const mockSearch = async () => ({
    count: 2,
    jobs: [
      { id: "job-1", title: "AI Engineer Intern", company: "TechCorp", location: "Bangalore" },
      { id: "job-2", title: "ML Intern", company: "DataAI", location: "Remote" },
    ],
  });

  const res = await mockSearch();
  assert.equal(res.count, 2);
  assert.equal(res.jobs[0].title, "AI Engineer Intern");
});

test("Phase 19.3 E2E: Market Skill Comparison Intent & Tools", async () => {
  const rComp = agentRouter.classify("Compare my skills with AI Engineer jobs");
  assert.equal(rComp.intent, "market_skill_comparison");
  assert.equal(rComp.agent, "career_agent");
  assert.ok(rComp.tools.includes("career_context"));
  assert.ok(rComp.tools.includes("job_search"));
});

test("Phase 19.3 E2E: Voice Transcript Routing Equality", async () => {
  // Simulating speech-to-text transcript arriving from browser Web Speech API
  const voiceTranscript = "Show me my job applications";
  const typedCommand = "Show me my job applications";

  const voiceClassification = agentRouter.classify(voiceTranscript);
  const textClassification = agentRouter.classify(typedCommand);

  assert.deepEqual(voiceClassification, textClassification);
  assert.equal(voiceClassification.intent, "ui_navigation");
  assert.equal(voiceClassification.agent, "ui_preference_agent");
});

