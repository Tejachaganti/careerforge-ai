"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { CareerContextService } = require("../services/career/careerContext.service");
const { LearningProgressService } = require("../services/learning/learningProgress.service");
const { JobApplicationRepository } = require("../repositories/jobApplication.repository");

function makeContextService({ profile, graph, applications = [], learning } = {}) {
  const captured = {};
  const noDocs = { findOne: () => ({ sort: () => ({ lean: async () => null }) }) };
  const noDoc = { findOne: () => ({ lean: async () => null }) };
  const codingModel = {
    find: () => ({ populate: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }) }),
  };
  const service = new CareerContextService({
    profiles: { findByUserId: async (id) => { captured.profileUserId = id; return profile || null; } },
    resumes: { listByUser: async (id) => { captured.resumeUserId = id; return []; } },
    jobs: { listByUser: async (id) => { captured.jobUserId = id; return []; } },
    applications: { listByUser: async (id, options) => { captured.applicationUserId = id; captured.applicationOptions = options; return applications; } },
    practice: { analyze: async () => ({ available: false }) },
    interview: { analyze: async () => ({ available: false }) },
    communication: { analyze: async () => ({ available: false }) },
    learning: learning || { getProgress: async (options) => { captured.learningOptions = options; return { skills: [] }; } },
    codingModel,
    githubModel: noDocs,
    linkedinModel: noDoc,
    portfolioModel: noDoc,
    careerEvidence: { getEvidenceGraph: async (id) => { captured.evidenceUserId = id; return graph; } },
  });
  return { service, captured };
}

test("career context is read-only, canonicalizes skill projection, and retains provenance", async () => {
  let writes = 0;
  const graph = {
    skills: [
      { skill: "JavaScript", normalizedSkill: "javascript", sources: ["profile", "resume"], evidence: [{ source: "profile", detail: "declared" }, { source: "resume", detail: "ATS" }], strength: "SUPPORTED" },
      { skill: "javascript", normalizedSkill: "javascript", sources: ["profile"], evidence: [{ source: "profile", detail: "declared" }], strength: "MENTIONED" },
    ],
  };
  const { service, captured } = makeContextService({
    profile: { skills: ["JavaScript", " javascript ", "React Native"] },
    graph,
    learning: { getProgress: async (options) => { captured.learningOptions = options; writes += 1; return { skills: [] }; } },
  });

  const context = await service.getContext("qa-user");

  assert.deepEqual(context.skills, ["javascript", "react native"]);
  assert.equal(context.profile.skills, context.skills);
  assert.equal(context.declaredEvidence.skills, context.skills);
  assert.equal(context.skillEvidence[0].sources.includes("resume"), true);
  assert.equal(context.skillEvidence[0].evidence.length, 2);
  assert.deepEqual(context.skillEvidence[0].evidenceStrengths, ["SUPPORTED", "MENTIONED"]);
  assert.equal(captured.learningOptions.persist, false);
  assert.equal(writes, 1, "the service may call the progress reader, but explicitly disables persistence");
});

test("missing evidence falls back only to explicitly declared profile skills", async () => {
  const { service } = makeContextService({ profile: { skills: ["Python", "python", "  ", null, { name: "invented" }] }, graph: null });
  const context = await service.getContext("qa-user");

  assert.deepEqual(context.skills, ["python"]);
  assert.equal(context.skillEvidence.length, 1);
  assert.deepEqual(context.skillEvidence[0].sources, ["profile"]);
  assert.match(context.skillEvidence[0].evidence[0].detail, /Declared/);
});

test("application history is requested and serialized for the current owner only", async () => {
  const { service, captured } = makeContextService({
    applications: [{ _id: "app-1", jobId: "job-1", job: { title: "Engineer", company: "Example", location: "Remote" }, status: "submitted", createdAt: new Date("2025-01-01") }],
  });
  const context = await service.getContext("owner-42");

  assert.equal(captured.applicationUserId, "owner-42");
  assert.equal(captured.applicationOptions.limit, 50);
  assert.equal(context.applications.count, 1);
  assert.deepEqual(context.applications.items[0], {
    id: "app-1", jobId: "job-1", company: "Example", role: "Engineer", location: "Remote",
    status: "submitted", createdAt: new Date("2025-01-01"), approvedAt: null, submittedAt: null,
  });
});

test("application repository scopes listing query to its owner", async () => {
  let filter;
  const model = {
    find: (query) => { filter = query; return { sort() { return this; }, limit: async () => [] }; },
  };
  const repository = new JobApplicationRepository({ model });
  await repository.listByUser("owner-42", { limit: 12 });
  assert.deepEqual(filter, { userId: "owner-42" });
});

test("progress snapshot does not write, while explicit recalculation preserves write behavior", async () => {
  const calls = [];
  const repository = {
    findByUserId: async (userId) => { calls.push(["read", userId]); return { userId, targetRole: "Engineer", skills: [] }; },
    findOrCreate: async (userId) => { calls.push(["findOrCreate", userId]); return { userId, skills: [] }; },
    updateByUserId: async (userId, data) => { calls.push(["update", userId, data]); },
  };
  const service = new LearningProgressService({ repository, profileModel: null, practiceModel: null, sessionModel: null });

  await service.getProgress({ userId: "qa-user", persist: false });
  assert.equal(calls.some(([kind]) => kind === "update" || kind === "findOrCreate"), false);

  await service.recalculateProgress({ userId: "qa-user" });
  assert.equal(calls.some(([kind]) => kind === "findOrCreate"), true);
  assert.equal(calls.some(([kind]) => kind === "update"), true);
});
