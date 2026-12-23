"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { CareerAgentService } = require("../services/career/careerAgent.service");
const { CareerIntelligenceService } = require("../services/career/careerIntelligence.service");

test("CareerIntelligenceService: computes evidence-based analysis and next best action", () => {
  const service = new CareerIntelligenceService();
  const sampleContext = {
    profile: {
      exists: true,
      personal: { name: "Alex Smith", email: "alex@example.com", location: "Remote" },
      skills: ["javascript", "react", "node.js"],
      careerGoal: "Full Stack Engineer",
      links: { github: "https://github.com/alex", linkedin: null, portfolio: null },
    },
    resume: {
      exists: true,
      id: "res-1",
      documentId: "doc-1",
      ats: { score: 75, categoryScores: { skills: 85, formatting: 80 } },
    },
    jobs: { count: 2, items: [{ id: "j1", status: "applied", role: "Frontend Dev" }] },
    github: { connected: true, score: 70, strengths: ["Active repository commits"] },
    linkedin: null,
    portfolio: null,
    interview: null,
    practice: null,
  };

  const result = service.analyze(sampleContext);
  assert.ok(result);
  assert.equal(result.careerGoal, "Full Stack Engineer");
  assert.ok(Array.isArray(result.strengths));
  assert.ok(Array.isArray(result.weakAreas));
  assert.ok(Array.isArray(result.opportunities));
  assert.ok(result.readiness);
  assert.ok(result.nextBestAction);

  // Verifies opportunity to connect missing LinkedIn
  const linkedInOpportunity = result.opportunities.find((op) => op.type === "profile" && /LinkedIn/i.test(op.title));
  assert.ok(linkedInOpportunity);
});

test("CareerAgentService: constructs canonical agent state without hallucinating missing data", async () => {
  const fakeContextService = {
    getContext: async (userId) => ({
      userId: String(userId),
      careerGoal: "Backend Developer",
      skills: ["python", "sql"],
      completeness: { completed: 3, total: 6, percentage: 50 },
      profile: { exists: true, personal: { name: "Sam" }, skills: ["python", "sql"], careerGoal: "Backend Developer", links: {} },
      resume: { exists: false },
      jobs: { count: 0, items: [] },
      performance: {},
    }),
  };

  const fakeIntelligenceService = {
    analyze: () => ({
      readiness: { score: 45, confidence: "moderate" },
      roleFit: [],
      skillGaps: [{ skill: "docker", priority: "HIGH", reason: "Required for backend roles" }],
      strengths: [{ area: "Languages", reason: "Proficient in Python" }],
      weakAreas: [{ area: "docker", priority: "HIGH", reason: "Missing containerization skills" }],
      opportunities: [{ title: "Upload Resume", reason: "No resume attached" }],
      nextBestAction: { action: { title: "Learn Docker", reason: "High priority backend skill" } },
      evidence: {},
      generatedAt: new Date().toISOString(),
    }),
  };

  const agentService = new CareerAgentService({
    contextService: fakeContextService,
    intelligenceService: fakeIntelligenceService,
  });

  const state = await agentService.analyze("user-test-42");
  assert.equal(state.agent, "career");
  assert.equal(state.targetRole, "Backend Developer");
  assert.equal(state.state.readiness.score, 45);
  assert.equal(state.analysis.topSkillGaps.length, 1);
  assert.equal(state.analysis.topSkillGaps[0].skill, "docker");
  assert.equal(state.nextBestAction.action.title, "Learn Docker");
});

test("CareerAgent: provides complete data contract for Dashboard and CareerSuggestions components", async () => {
  const fakeContextService = {
    getContext: async (userId) => ({
      userId: String(userId),
      careerGoal: "Frontend Developer",
      skills: ["javascript", "react"],
      completeness: { completed: 5, total: 6, percentage: 83 },
      profile: { exists: true, personal: { name: "Teja" }, skills: ["javascript", "react"], careerGoal: "Frontend Developer", links: {} },
      resume: { exists: true, ats: { score: 85 } },
      jobs: { count: 3, items: [{ status: "interview" }] },
      performance: { resumeScore: 85, interviewScore: 80, applicationsCount: 3 },
    }),
  };

  const fakeIntelligenceService = {
    analyze: () => ({
      readiness: { score: 82, level: "READY", summary: "Strong frontend readiness" },
      roleFit: [{ role: "Frontend Developer", score: 85 }],
      skillGaps: [{ skill: "typescript", priority: "HIGH", recommendedAction: "Learn TypeScript fundamentals" }],
      strengths: [{ area: "React Ecosystem", reason: "Demonstrated strong React experience" }],
      weakAreas: [{ area: "TypeScript", reason: "Missing TypeScript typing experience" }],
      opportunities: [],
      nextBestAction: { action: { title: "Learn TypeScript", action: "Build a TypeScript React project to boost ATS fit.", reason: "High demand skill" } },
      performance: { resumeScore: 85, interviewScore: 80, applicationsCount: 3 },
      evidence: {},
      generatedAt: new Date().toISOString(),
    }),
  };

  const agentService = new CareerAgentService({
    contextService: fakeContextService,
    intelligenceService: fakeIntelligenceService,
  });

  const state = await agentService.analyze("user-teja-contract");

  // Verify all fields required by Dashboard.jsx & CareerSuggestions.jsx
  assert.equal(state.targetRole, "Frontend Developer");
  assert.equal(state.state.readiness.score, 82);
  assert.equal(state.state.readiness.level, "READY");
  assert.equal(state.analysis.topSkillGaps[0].skill, "typescript");
  assert.equal(state.analysis.strengths[0].area, "React Ecosystem");
  assert.equal(state.nextBestAction.action.title, "Learn TypeScript");
  assert.equal(state.career.performance.resumeScore, 85);
  assert.equal(state.career.performance.interviewScore, 80);
});

