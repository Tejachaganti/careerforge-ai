"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { validatePortfolioUrl } = require("../controllers/portfolioController");
const { CareerEvidenceService } = require("../services/career/careerEvidence.service");
const profileRoutes = require("../routes/profileRoutes");

// -----------------------------------------------------------------------------
// 1. SSRF PROTECTION SECURITY SUITE (Part 20)
// -----------------------------------------------------------------------------
test("Security / SSRF: Blocks localhost and loopback interfaces", () => {
  assert.throws(() => validatePortfolioUrl("http://localhost"), /internal or localhost/);
  assert.throws(() => validatePortfolioUrl("http://localhost:8080"), /internal or localhost/);
  assert.throws(() => validatePortfolioUrl("http://127.0.0.1"), /internal or localhost/);
  assert.throws(() => validatePortfolioUrl("http://127.0.0.1:3000"), /internal or localhost/);
  assert.throws(() => validatePortfolioUrl("http://0.0.0.0"), /internal or localhost/);
});

test("Security / SSRF: Blocks private RFC-1918 and link-local IP ranges", () => {
  // 10.0.0.0/8
  assert.throws(() => validatePortfolioUrl("http://10.0.0.1"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://10.255.255.255"), /private or internal/);

  // 192.168.0.0/16
  assert.throws(() => validatePortfolioUrl("http://192.168.1.1"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://192.168.100.50"), /private or internal/);

  // 172.16.0.0/12
  assert.throws(() => validatePortfolioUrl("http://172.16.0.1"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://172.31.255.254"), /private or internal/);

  // AWS/GCP/Azure Cloud Metadata: 169.254.169.254
  assert.throws(() => validatePortfolioUrl("http://169.254.169.254"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://169.254.169.254/latest/meta-data/"), /private or internal/);
});

test("Security / SSRF: Blocks malicious protocols and non-public hostnames", () => {
  assert.throws(() => validatePortfolioUrl("file:///etc/passwd"), /http or https/);
  assert.throws(() => validatePortfolioUrl("ftp://files.example.com"), /http or https/);
  assert.throws(() => validatePortfolioUrl("javascript:alert(1)"), /http or https/);
  assert.throws(() => validatePortfolioUrl("http://internal-database"), /valid domain/);
  assert.throws(() => validatePortfolioUrl("http://redis-service:6379"), /valid domain/);
});

test("Security / SSRF: Permits valid public portfolio domains", () => {
  assert.doesNotThrow(() => validatePortfolioUrl("https://myportfolio.dev"));
  assert.doesNotThrow(() => validatePortfolioUrl("https://john-doe.github.io/portfolio"));
  assert.doesNotThrow(() => validatePortfolioUrl("http://developer.example.com/showcase"));
});

// -----------------------------------------------------------------------------
// 2. TENANT ISOLATION & DATA BOUNDARIES (Part 21)
// -----------------------------------------------------------------------------
test("Security / Multi-Tenant: Strictly isolates candidate data between users", async () => {
  const aliceId = new mongoose.Types.ObjectId();
  const bobId = new mongoose.Types.ObjectId();

  const userDatastore = {
    [String(aliceId)]: {
      skills: "React, TypeScript",
      projects: [{ name: "Alice App", technologies: ["React"] }],
    },
    [String(bobId)]: {
      skills: "Python, Django",
      projects: [{ name: "Bob API", technologies: ["Python"] }],
    },
  };

  const service = new CareerEvidenceService({
    profileModel: {
      findOne: (q) => ({
        lean: async () => ({ userId: q.userId, skills: userDatastore[String(q.userId)]?.skills }),
      }),
    },
    resumeModel: {
      findOne: (q) => ({
        sort: () => ({
          lean: async () => null,
        }),
      }),
    },
    linkedinModel: { findOne: () => ({ lean: async () => null }) },
    githubModel: { findOne: () => ({ sort: () => ({ lean: async () => null }) }) },
    portfolioModel: { findOne: () => ({ lean: async () => null }) },
  });

  const aliceGraph = await service.getEvidenceGraph(aliceId);
  const bobGraph = await service.getEvidenceGraph(bobId);

  // Alice sees only Alice
  assert.ok(aliceGraph.skills.some((s) => s.skill === "React"));
  assert.ok(!aliceGraph.skills.some((s) => s.skill === "Python"));

  // Bob sees only Bob
  assert.ok(bobGraph.skills.some((s) => s.skill === "Python"));
  assert.ok(!bobGraph.skills.some((s) => s.skill === "React"));
});

// -----------------------------------------------------------------------------
// 3. READ-ONLY INTEGRITY & ZERO EXTERNAL MUTATION (Absolute Rules 20 - 24)
// -----------------------------------------------------------------------------
test("Security / Read-Only: Evidence engine performs zero write or mutation calls", async () => {
  let writeAttempted = false;

  const readOnlyModel = {
    findOne: () => ({
      lean: async () => null,
      sort: () => ({ lean: async () => null }),
    }),
    findOneAndUpdate: () => {
      writeAttempted = true;
      throw new Error("Mutation attempt forbidden in read-only evidence engine");
    },
    updateOne: () => {
      writeAttempted = true;
      throw new Error("Mutation attempt forbidden in read-only evidence engine");
    },
    create: () => {
      writeAttempted = true;
      throw new Error("Mutation attempt forbidden in read-only evidence engine");
    },
  };

  const service = new CareerEvidenceService({
    profileModel: readOnlyModel,
    resumeModel: readOnlyModel,
    linkedinModel: readOnlyModel,
    githubModel: readOnlyModel,
    portfolioModel: readOnlyModel,
  });

  const userId = new mongoose.Types.ObjectId();
  const graph = await service.getEvidenceGraph(userId);

  assert.ok(graph);
  assert.equal(writeAttempted, false, "Zero database mutations must occur during evidence aggregation");
});

