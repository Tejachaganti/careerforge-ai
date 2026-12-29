"use strict";

const assert = require("assert");
const { buildCodingPerformance } = require("./services/career/adapters/codingPerformance.adapter");
const { buildLearningEvidence } = require("./services/career/adapters/learningEvidence.adapter");
const { careerIntelligenceService } = require("./services/career/careerIntelligence.service");

function baseContext(overrides = {}) {
  return {
    profile: { exists: true, personal: {}, links: {}, skills: ["javascript"], careerGoal: "software engineer" },
    resume: { exists: false }, jobs: { count: 0, items: [] }, github: null, linkedin: null, portfolio: null,
    practice: { available: false, score: null }, interview: { available: false, score: null },
    coding: { available: false, score: null, attempts: 0, strengths: [], weaknesses: [] },
    learning: { available: false, progress: null, mastery: null, strengths: [], weaknesses: [], skills: [] },
    ...overrides,
  };
}

const coding = buildCodingPerformance([
  { _id: "1", problemId: "p1", language: "javascript", status: "accepted", score: 100, submittedAt: new Date(), completedAt: new Date(), problem: { title: "Two Sum", topic: "arrays", difficulty: "easy", interviewLevel: "junior" } },
  { _id: "2", problemId: "p2", language: "javascript", status: "accepted", score: 100, submittedAt: new Date(), completedAt: new Date(), problem: { title: "Contains Duplicate", topic: "arrays", difficulty: "easy", interviewLevel: "junior" } },
  { _id: "3", problemId: "p3", language: "javascript", status: "wrong_answer", score: 0, submittedAt: new Date(), completedAt: new Date(), problem: { title: "Binary Search", topic: "search", difficulty: "easy", interviewLevel: "junior" } },
]);
assert.equal(coding.score, 67);
assert.equal(coding.solved, 2);
assert.equal(coding.strengths[0].area, "arrays");
assert.equal(coding.weaknesses[0].area, "search");

const learning = buildLearningEvidence({ targetRole: "software engineer", overallProgress: 70, totalLearningHours: 12, completedSkills: 1, masteredSkills: 1, skills: [
  { skill: "javascript", status: "mastered", progress: 90, masteryScore: 85, quizScore: 90, practiceScore: 80, projectCompleted: true },
  { skill: "testing", status: "in_progress", progress: 30, masteryScore: 35, quizScore: 40, practiceScore: null, projectCompleted: false },
] });
assert.equal(learning.mastery, 60);
assert.equal(learning.projects[0], "javascript");
assert.equal(learning.weaknesses[0].area, "testing");

const empty = careerIntelligenceService.analyze(baseContext());
assert.equal(empty.performance.coding.available, false);
assert.equal(empty.readiness.performance.coding.status, "insufficient_evidence");
assert.ok(empty.nextBestAction);

const partial = careerIntelligenceService.analyze(baseContext({ practice: { available: true, score: 75, strengths: [], weaknesses: [] }, coding, learning }));
assert.equal(partial.performance.coding.score, 67);
assert.equal(partial.performance.learning.mastery, 60);
assert.equal(partial.performance.interview.available, false);

const mixed = careerIntelligenceService.analyze(baseContext({ practice: { available: true, score: 35, strengths: [], weaknesses: [{ area: "algorithms", score: 35 }] }, interview: { available: true, score: 40, strengths: [], weaknesses: [{ area: "communication" }] }, coding, learning }));
assert.equal(mixed.readiness.performance.interview.score, 40);
assert.ok(mixed.nextBestAction);
assert.ok(mixed.nextBestAction.evidence || mixed.nextBestAction.type === "resume");

console.log("Career performance evidence verification passed: coding, learning, empty, partial, and mixed evidence.");
