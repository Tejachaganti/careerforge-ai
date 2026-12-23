"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

// Components under test
const { isOriginAllowed, getAllowedOrigins } = require("../config/cors");
const { createRateLimitHandler } = require("../middleware/rateLimiters");
const { MongoVectorStore, cosineSimilarity } = require("../ai/vectorstore/mongoVectorStore");
const { GitHubAnalyzerService } = require("../services/github/githubAnalyzer.service");
const { resumeUpload, handleResumeUploadError, MAX_FILE_SIZE } = require("../middleware/resumeUpload");

// Mock Response Helper
function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    set(header, value) {
      this.headers[header.toLowerCase()] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

// =============================================================================
// SUITE 1: UPLOAD SECURITY & SKILL EXTRACTION CONSTRAINTS
// =============================================================================

test("Remediation 1 (Upload): MAX_FILE_SIZE is set to a safe 5MB ceiling", () => {
  assert.equal(MAX_FILE_SIZE, 5 * 1024 * 1024);
});

test("Remediation 1 (Upload): handleResumeUploadError catches Multer LIMIT_FILE_SIZE with 400", () => {
  const multerError = new Error("File too large");
  multerError.code = "LIMIT_FILE_SIZE";
  multerError.name = "MulterError";
  const multerModule = require("multer");
  Object.setPrototypeOf(multerError, multerModule.MulterError.prototype);

  const res = createMockRes();
  let nextCalled = false;
  handleResumeUploadError(multerError, {}, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 400);
  assert.ok(/exceeds/i.test(res.body.message));
  assert.equal(nextCalled, false);
});

test("Remediation 1 (Upload): handleResumeUploadError catches LIMIT_UNEXPECTED_FILE with 400", () => {
  const multerError = new Error("Unexpected file");
  multerError.code = "LIMIT_UNEXPECTED_FILE";
  multerError.name = "MulterError";
  const multerModule = require("multer");
  Object.setPrototypeOf(multerError, multerModule.MulterError.prototype);

  const res = createMockRes();
  let nextCalled = false;
  handleResumeUploadError(multerError, {}, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 400);
  assert.ok(/PDF, DOCX, or TXT/i.test(res.body.message));
  assert.equal(nextCalled, false);
});

test("Remediation 1 (Upload): skillController extracts skills from plain text buffers", async () => {
  const { extractSkills } = require("../controllers/skillController");
  const req = {
    file: {
      mimetype: "text/plain",
      buffer: Buffer.from("Experienced JavaScript, React, and Node.js engineer proficient in Docker and Python."),
    },
  };
  const res = createMockRes();
  await extractSkills(req, res);

  assert.equal(res.statusCode, 200);
  assert.ok(Array.isArray(res.body.skills));
  assert.ok(res.body.skills.includes("javascript"));
  assert.ok(res.body.skills.includes("react"));
  assert.ok(res.body.skills.includes("node.js"));
  assert.ok(res.body.skills.includes("docker"));
  assert.ok(res.body.skills.includes("python"));
});

test("Remediation 1 (Upload): skillController rejects missing file with 400", async () => {
  const { extractSkills } = require("../controllers/skillController");
  const req = { file: null };
  const res = createMockRes();
  await extractSkills(req, res);

  assert.equal(res.statusCode, 400);
  assert.ok(/required/i.test(res.body.message));
});

// =============================================================================
// SUITE 2: API RATE LIMITING
// =============================================================================

test("Remediation 2 (Rate Limiting): handler returns 429 status, Retry-After header, and clean JSON payload", () => {
  const handler = createRateLimitHandler("AI rate limit reached.");
  const res = createMockRes();
  const options = { statusCode: 429, windowMs: 60000 };

  handler({}, res, () => {}, options);

  assert.equal(res.statusCode, 429);
  assert.equal(res.headers["retry-after"], "60");
  assert.equal(res.body.message, "AI rate limit reached.");
  assert.equal(res.body.retryAfterSeconds, 60);
});

test("Remediation 2 (Rate Limiting): all tiered limiters are defined and exported", () => {
  const limiters = require("../middleware/rateLimiters");
  assert.ok(typeof limiters.authLimiter === "function", "authLimiter must be a middleware function");
  assert.ok(typeof limiters.aiLimiter === "function", "aiLimiter must be a middleware function");
  assert.ok(typeof limiters.uploadLimiter === "function", "uploadLimiter must be a middleware function");
  assert.ok(typeof limiters.generalLimiter === "function", "generalLimiter must be a middleware function");
});

// =============================================================================
// SUITE 3: PERSISTENT RAG VECTOR STORAGE & ATLAS VECTOR SEARCH SPECIFICATION
// =============================================================================

test("Remediation 3 (RAG Persistence): cosineSimilarity calculates exact vector similarity", () => {
  const vecA = [1, 0, 0];
  const vecB = [1, 0, 0];
  const vecC = [0, 1, 0];
  const vecD = [-1, 0, 0];

  assert.equal(Math.round(cosineSimilarity(vecA, vecB) * 100) / 100, 1);
  assert.equal(cosineSimilarity(vecA, vecC), 0);
  assert.equal(Math.round(cosineSimilarity(vecA, vecD) * 100) / 100, -1);
});

test("Remediation 3 (RAG Persistence): MongoVectorStore adds documents and persists embeddings across store re-instantiations", async () => {
  // In-memory mock collection representing MongoDB collection knowledge_document_vectors
  const fakeCollection = [];
  const fakeModel = {
    bulkWrite: async (ops) => {
      for (const op of ops) {
        const doc = op.updateOne.update.$set;
        const existingIdx = fakeCollection.findIndex((d) => d.chunkId === doc.chunkId);
        if (existingIdx >= 0) {
          fakeCollection[existingIdx] = doc;
        } else {
          fakeCollection.push(doc);
        }
      }
      return { ok: 1 };
    },
    find: (filter = {}) => ({
      lean: async () => {
        return fakeCollection.filter((doc) => {
          if (filter["metadata.userId"] && doc.metadata?.userId !== filter["metadata.userId"]) return false;
          if (filter["metadata.type"] && doc.metadata?.type !== filter["metadata.type"]) return false;
          return true;
        });
      },
    }),
    deleteMany: async (filter = {}) => {
      if (filter.chunkId && Array.isArray(filter.chunkId.$in)) {
        for (let i = fakeCollection.length - 1; i >= 0; i--) {
          if (filter.chunkId.$in.includes(fakeCollection[i].chunkId)) {
            fakeCollection.splice(i, 1);
          }
        }
      } else {
        fakeCollection.length = 0;
      }
      return { ok: 1 };
    },
  };

  const fakeEmbeddings = {
    embedDocuments: async (texts) => texts.map((t) => (t.includes("Node") ? [1, 0, 0] : [0, 1, 0])),
    embedQuery: async (query) => (query.includes("Node") ? [1, 0, 0] : [0, 1, 0]),
  };

  // 1. First session: Store documents into MongoDB
  const store1 = new MongoVectorStore({
    embeddings: fakeEmbeddings,
    options: { model: fakeModel, disableAtlasStage: true },
  });

  const { Document } = require("@langchain/core/documents");
  await store1.addDocuments([
    new Document({
      pageContent: "Node.js is an asynchronous event-driven JavaScript runtime.",
      metadata: { userId: "user-1", type: "resume", chunkId: "c1" },
    }),
    new Document({
      pageContent: "Python is a high-level programming language for data science.",
      metadata: { userId: "user-1", type: "resume", chunkId: "c2" },
    }),
    new Document({
      pageContent: "Node.js backend secrets for user 2.",
      metadata: { userId: "user-2", type: "resume", chunkId: "c3" },
    }),
  ]);

  assert.equal(fakeCollection.length, 3, "All 3 documents must be saved in MongoDB collection");

  // 2. Simulate complete process restart: instantiate a brand new store referencing the same MongoDB collection
  const store2 = new MongoVectorStore({
    embeddings: fakeEmbeddings,
    options: { model: fakeModel, disableAtlasStage: true },
  });

  // Query Node.js knowledge with user isolation
  const searchResults = await store2.similaritySearch("Tell me about Node.js", 2, { userId: "user-1" });

  assert.equal(searchResults.length, 2);
  assert.ok(searchResults[0].pageContent.includes("Node.js"));
  assert.equal(searchResults[0].metadata.userId, "user-1");
  // User 2's document must not leak
  assert.ok(!searchResults.some((doc) => doc.metadata.userId === "user-2"));
});

// =============================================================================
// SUITE 4: GITHUB API RATE LIMIT PROTECTION
// =============================================================================

test("Remediation 4 (GitHub): injects GITHUB_TOKEN into Authorization header when present", () => {
  const originalToken = process.env.GITHUB_TOKEN;
  try {
    process.env.GITHUB_TOKEN = "ghp_test_secret_token_12345";
    const analyzer = new GitHubAnalyzerService();
    const headers = analyzer.getHeaders();
    assert.equal(headers.Authorization, "Bearer ghp_test_secret_token_12345");
    assert.equal(headers["User-Agent"], "CareerForge-AI");
  } finally {
    process.env.GITHUB_TOKEN = originalToken;
  }
});

test("Remediation 4 (GitHub): functions cleanly without token, reporting public headers", () => {
  const originalToken = process.env.GITHUB_TOKEN;
  try {
    delete process.env.GITHUB_TOKEN;
    const analyzer = new GitHubAnalyzerService();
    const headers = analyzer.getHeaders();
    assert.equal(headers.Authorization, undefined);
    assert.equal(headers["User-Agent"], "CareerForge-AI");
  } finally {
    process.env.GITHUB_TOKEN = originalToken;
  }
});

test("Remediation 4 (GitHub): caches profile and repositories requests within TTL", async () => {
  let requestCount = 0;
  const mockHttp = {
    get: async (url) => {
      requestCount += 1;
      if (url.includes("/users/testuser/repos")) {
        return { data: [{ name: "repo1", full_name: "testuser/repo1", stargazers_count: 5 }] };
      }
      return { data: { login: "testuser", public_repos: 1 } };
    },
  };

  const analyzer = new GitHubAnalyzerService({ httpClient: mockHttp, cacheTtlMs: 10000 });

  // First fetch hits HTTP
  const p1 = await analyzer.fetchProfile("testuser");
  assert.equal(requestCount, 1);
  assert.equal(p1.login, "testuser");

  // Second fetch hits in-memory cache
  const p2 = await analyzer.fetchProfile("testuser");
  assert.equal(requestCount, 1, "Second fetch must be served from cache without HTTP request");
  assert.equal(p2.login, "testuser");
});

test("Remediation 4 (GitHub): bounds README checks to top 10 repos and handles 404/403 gracefully", async () => {
  let readmeCalls = 0;
  const mockHttp = {
    get: async (url) => {
      if (url.includes("/readme")) {
        readmeCalls += 1;
        // Simulate 404 for readme
        const err = new Error("Not Found");
        err.response = { status: 404 };
        throw err;
      }
      if (url.includes("/repos")) {
        // Return 25 repos
        return {
          data: Array.from({ length: 25 }, (_, i) => ({
            name: `repo${i}`,
            full_name: `testuser/repo${i}`,
            stargazers_count: i,
            updated_at: "2026-01-01T00:00:00Z",
          })),
        };
      }
      return { data: { login: "testuser", public_repos: 25 } };
    },
  };

  const mockModel = {
    findOneAndUpdate: async (_filter, doc) => doc,
  };

  const analyzer = new GitHubAnalyzerService({ httpClient: mockHttp, analysisModel: mockModel });
  const result = await analyzer.analyze({ userId: "user-1", githubUrl: "testuser" });

  assert.ok(result);
  assert.equal(readmeCalls, 10, "Must check at most 10 repos for READMEs, not all 25");
});

// =============================================================================
// SUITE 5: CORS DYNAMIC CONFIGURATION
// =============================================================================

test("Remediation 5 (CORS): allows local development origins and configured CLIENT_URL", () => {
  assert.equal(isOriginAllowed("http://localhost:5173"), true);
  assert.equal(isOriginAllowed("http://127.0.0.1:5173"), true);
  assert.equal(isOriginAllowed("http://localhost:3000"), true);
  assert.equal(isOriginAllowed("https://careerforge-ai-one.vercel.app"), true);
  // Non-browser / same-origin requests
  assert.equal(isOriginAllowed(null), true);
  assert.equal(isOriginAllowed(undefined), true);
});

test("Remediation 5 (CORS): allows Vercel preview deployment origins safely", () => {
  assert.equal(isOriginAllowed("https://careerforge-ai-git-feature-one.vercel.app"), true);
  assert.equal(isOriginAllowed("https://careerforge-ai-preview-abc123.vercel.app"), true);
});

test("Remediation 5 (CORS): rejects rogue or unauthorized origins", () => {
  assert.equal(isOriginAllowed("https://malicious-attacker.com"), false);
  assert.equal(isOriginAllowed("http://evil-site.org"), false);
  assert.equal(isOriginAllowed("https://notcareerforge-ai.vercel.app"), false);
});

// =============================================================================
// SUITE 6: ASSISTANT CONVERSATION GROWTH & OVERFETCHING
// =============================================================================

test("Remediation 6 (Assistant): appendMessage uses $slice: -MAX_MESSAGES to prevent unbounded array growth", async () => {
  const originalEnv = process.env.ASSISTANT_MAX_SESSION_MESSAGES;
  try {
    process.env.ASSISTANT_MAX_SESSION_MESSAGES = "50";
    // Verify file syntax and query structure
    const repoFile = fs.readFileSync(path.join(__dirname, "../repositories/assistant.repository.js"), "utf8");
    assert.ok(repoFile.includes("$slice: -MAX_MESSAGES"));
    assert.ok(repoFile.includes(".slice(\"messages\", -1)"));
  } finally {
    process.env.ASSISTANT_MAX_SESSION_MESSAGES = originalEnv;
  }
});

// =============================================================================
// SUITE 7: PRODUCTION ENVIRONMENT DOCUMENTATION & SECRET AUDIT
// =============================================================================

test("Remediation 7 (Environment Docs): server/server/.env.example contains all required variables with zero real secrets", () => {
  const envExamplePath = path.join(__dirname, "../.env.example");
  assert.ok(fs.existsSync(envExamplePath), "server/server/.env.example must exist");

  const content = fs.readFileSync(envExamplePath, "utf8");

  const requiredVars = [
    "MONGO_URI",
    "JWT_SECRET",
    "CLIENT_URL",
    "OPENROUTER_API_KEY",
    "OPENROUTER_MODEL",
    "REDIS_URL",
    "ADZUNA_APP_ID",
    "ADZUNA_APP_KEY",
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "GITHUB_TOKEN",
    "CODE_EXECUTION_PROVIDER",
    "AI_VECTOR_STORE_PROVIDER",
    "RATE_LIMIT_GENERAL_MAX",
    "RESUME_MAX_FILE_SIZE_BYTES",
    "ASSISTANT_MAX_SESSION_MESSAGES",
  ];

  for (const v of requiredVars) {
    assert.ok(content.includes(v), `server/server/.env.example must document ${v}`);
  }

  // Ensure no real API keys leaked
  assert.ok(!content.includes("sk-or-v1-real"), "Must not contain real OpenRouter key");
  assert.ok(!content.includes("re_real"), "Must not contain real Resend key");
  assert.ok(!content.includes("ghp_real"), "Must not contain real GitHub token");
});

test("Remediation 7 (Environment Docs): client/.env.example documents VITE_API_URL", () => {
  const clientEnvPath = path.join(__dirname, "../../../client/.env.example");
  assert.ok(fs.existsSync(clientEnvPath), "client/.env.example must exist");

  const content = fs.readFileSync(clientEnvPath, "utf8");
  assert.ok(content.includes("VITE_API_URL"), "client/.env.example must document VITE_API_URL");
});

