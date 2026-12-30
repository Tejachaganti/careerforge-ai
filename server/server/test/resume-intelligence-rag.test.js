"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  extractStructuredData,
  detectSectionsDetailed,
  extractResumeTextWithDiagnostics,
} = require("../services/resume/resumeParser.service");
const {
  createSectionAwareResumeChunks,
  retrieveResumeEvidence,
  classifySkillEvidence,
  MAX_RESUME_CHUNK_TOKENS,
} = require("../services/resume/resumeRag.service");
const { analyzeATS, parseJobDescription } = require("../services/resume/atsAnalyzer.service");
const {
  buildEvidenceRecommendations,
  computeResumeVersionDiff,
} = require("../services/resume/resumeRecommendation.service");
const { ResumeIntelligenceService } = require("../services/resume/resumeIntelligence.service");

const RICH_RESUME = `
Alex Rivera
alex.rivera@example.com | (555) 111-2222 | github.com/alexrivera

PROFESSIONAL SUMMARY
Software Engineer focused on backend APIs and distributed systems with Node.js and PostgreSQL.

TECHNICAL SKILLS
Languages: JavaScript, TypeScript, Python, SQL
Frameworks & Cloud: Node.js, Express, React, Docker, Kubernetes, GraphQL, Rust

INTERNSHIPS
Backend Engineering Intern | CloudScale Labs | May 2024 - Aug 2024
- Built REST API endpoints in Node.js and Express serving 40,000 requests daily.
- Reduced PostgreSQL query latency by 28% using indexing and read replicas.

PROJECTS
Realtime Job Pipeline | github.com/alexrivera/job-pipeline
Node.js, Redis, Docker, TypeScript
- Implemented asynchronous worker retries and dead-letter queues handling 1,200 jobs/min.

EDUCATION
B.Tech in Computer Science | National Institute of Technology | 2025
GPA: 8.9/10

CERTIFICATIONS
- AWS Certified Cloud Practitioner
`;

test("Phase 2: detectSectionsDetailed flags empty and duplicate sections accurately", () => {
  const flawedResume = `
Alex Rivera
alex@example.com

SKILLS
Python, SQL

CERTIFICATIONS

SKILLS
JavaScript, React

EDUCATION
Bachelor of Science in Computer Science, 2024
`;
  const detailed = detectSectionsDetailed(flawedResume);
  assert.ok(detailed.emptySections.includes("certifications"));
  assert.ok(detailed.duplicateSections.includes("skills"));

  const structured = extractStructuredData(flawedResume);
  assert.ok(structured.extractionDiagnostics.emptySections.includes("certifications"));
  assert.ok(structured.extractionDiagnostics.duplicateSections.includes("skills"));
  assert.ok(structured.extractionDiagnostics.warnings.length >= 2);
});

test("Phase 2: extractStructuredData extracts internships, structured projects, education GPA, and tools", async () => {
  const parsed = extractStructuredData(RICH_RESUME);
  assert.equal(parsed.internships.hasInternships, true);
  assert.ok(parsed.internships.entries.length >= 1);
  assert.equal(parsed.projects.hasProjects, true);
  assert.ok(parsed.projects.entries.some((e) => /Realtime Job Pipeline/i.test(e.name)));
  assert.ok(parsed.education.gpa.startsWith("8.9"));
  assert.ok(parsed.tools.includes("docker"));

  const txtBuffer = Buffer.from(RICH_RESUME, "utf8");
  const { text, fileExtraction } = await extractResumeTextWithDiagnostics(
    { mimetype: "text/plain", originalname: "resume.txt", buffer: txtBuffer },
    null
  );
  assert.ok(text.includes("CloudScale Labs"));
  assert.equal(fileExtraction.isLowQuality, false);
});

test("Phase 3: section-aware chunks respect token cap and preserve section metadata", () => {
  const longSectionBody = Array.from({ length: 45 }, (_, i) => `- Built service module ${i} with Node.js and PostgreSQL improving reliability.`).join("\n");
  const largeResume = `${RICH_RESUME}\n\nEXPERIENCE\nSenior Engineer | ScaleCo | 2021 - 2025\n${longSectionBody}`;
  const chunks = createSectionAwareResumeChunks({
    documentId: "doc-1",
    userId: "user-1",
    version: 1,
    content: largeResume,
  });
  assert.ok(chunks.length >= 4);
  for (const chunk of chunks) {
    assert.ok(chunk.metadata.tokenEstimate <= MAX_RESUME_CHUNK_TOKENS + 5, `Chunk exceeded token cap: ${chunk.metadata.tokenEstimate}`);
    assert.ok(chunk.metadata.section);
    assert.equal(chunk.metadata.userId, "user-1");
  }
});

test("Phase 3: hybrid retrieval enforces strict user isolation and records embedding fallback cleanly", async () => {
  const leakingKnowledge = {
    async retrieve() {
      return [
        { content: "Secret user-2 salary and confidential project", metadata: { userId: "user-2", documentId: "doc-1", section: "projects" }, score: 0.99 },
        { content: "[Section: Internships]\nBuilt REST API endpoints in Node.js", metadata: { userId: "user-1", documentId: "doc-1", section: "internships" }, score: 0.85 },
      ];
    },
  };
  const { evidence, ragStatus } = await retrieveResumeEvidence({
    userId: "user-1",
    documentId: "doc-1",
    query: "internship node api experience",
    resumeText: RICH_RESUME,
    knowledge: leakingKnowledge,
    topK: 8,
  });
  assert.ok(evidence.length > 0);
  assert.ok(!evidence.some((e) => e.content.includes("user-2")));
  assert.equal(ragStatus.mode, "hybrid_vector_rag");

  const failingKnowledge = {
    async retrieve() {
      const err = new Error("Embedding service offline");
      err.code = "EMBEDDING_DOWN";
      throw err;
    },
  };
  const fallback = await retrieveResumeEvidence({
    userId: "user-1",
    documentId: "doc-1",
    query: "internship node api",
    resumeText: RICH_RESUME,
    knowledge: failingKnowledge,
  });
  assert.equal(fallback.ragStatus.mode, "hybrid_lexical_section_fallback");
  assert.equal(fallback.ragStatus.embeddingStatus, "embedding_unavailable");
});

test("Phase 3: classifySkillEvidence distinguishes demonstrated, declared-only, project-inferred, and missing JD skills", () => {
  const parsed = extractStructuredData(RICH_RESUME);
  const parsedJd = parseJobDescription(`
    Backend Software Engineer
    Required: JavaScript, Node.js, PostgreSQL, AWS, Go
    Preferred: Kubernetes, Terraform
  `);
  const evidence = classifySkillEvidence(parsed, parsedJd);

  // Node.js & PostgreSQL are in Internships
  assert.ok(evidence.explicitlyDemonstrated.some((s) => s.canonical === "node.js"));
  assert.ok(evidence.explicitlyDemonstrated.some((s) => s.canonical === "postgresql"));
  // GraphQL and Rust are only in TECHNICAL SKILLS list
  assert.ok(evidence.declaredWithoutEvidence.some((s) => s.canonical === "graphql"));
  assert.ok(evidence.declaredWithoutEvidence.some((s) => s.canonical === "rust"));
  // Go and Terraform are missing from resume
  assert.ok(evidence.missingFromResume.required.some((s) => s.toLowerCase() === "go"));
  assert.ok(evidence.missingFromResume.preferred.some((s) => s.toLowerCase() === "terraform"));
});

test("Phases 4 & 5: Explainable ATS evaluates 9 criteria, alias matching, and confidence penalties cleanly", () => {
  const jdText = `
    Senior Full Stack Engineer
    Required Skills: JS, NodeJS, Postgres, Docker, Kubernetes, Rust
    Preferred: AWS
    Experience: 2+ years experience
  `;
  const withJd = analyzeATS(RICH_RESUME, jdText);
  const withoutJd = analyzeATS(RICH_RESUME, "");

  assert.equal(withJd.scoreLabel, "Estimated ATS Compatibility Score");
  assert.equal(withJd.criteriaBreakdown.length, 9);
  assert.ok(withJd.confidence.score > withoutJd.confidence.score, "JD should raise confidence vs missing JD");
  assert.ok(withJd.jdComparison.matchedRequired.some((s) => /js|nodejs|postgres/i.test(s)), "Canonical aliases should match");
  assert.ok(withoutJd.criteriaBreakdown.some((c) => c.key === "preferredSkillAlignment" && c.applicable === false));
});

test("Phases 6, 7 & 8: Recommendations cite evidence cleanly, suppress resolved items, and diff versions accurately", () => {
  const v1Text = `
Sam Lee
sam@example.com | (555) 222-3333

SKILLS
JavaScript, React, GraphQL, HTML, CSS

EDUCATION
Bachelor of Science in Computer Science | State University | Graduated May 2024
Relevant coursework: Data Structures, Algorithms, Operating Systems, Database Management Systems, Computer Networks, Distributed Computing, and Software Engineering Principles.
`;
  const v1Parsed = extractStructuredData(v1Text);
  const v1Ats = analyzeATS(v1Text, "");
  const v1Recs = buildEvidenceRecommendations({ parsedData: v1Parsed, ats: v1Ats });
  v1Ats.structuredRecommendations = v1Recs.structuredRecommendations;
  assert.ok(v1Recs.structuredRecommendations.some((r) => r.id === "rec-projects-missing"));
  assert.ok(v1Recs.structuredRecommendations.every((r) => !/32% boost/i.test(r.suggestedImprovement)));

  const v2Text = `
Sam Lee
sam@example.com | (555) 222-3333

PROFESSIONAL SUMMARY
Full stack software developer building reliable React, Node.js, and PostgreSQL web applications with automated testing in Playwright.

SKILLS
JavaScript, React, Node.js, Docker, PostgreSQL, HTML, CSS

PROJECTS
Task Manager | github.com/samlee/tasks
- Built full stack task tracker in React, Node.js, PostgreSQL, and Docker serving 500 weekly users with role-based authentication cleanly.
- Implemented automated integration tests covering core API workflows.

EDUCATION
Bachelor of Science in Computer Science | State University | Graduated May 2024
`;
  const v2Parsed = extractStructuredData(v2Text);
  const v2Ats = analyzeATS(v2Text, "");
  const v2Recs = buildEvidenceRecommendations({
    parsedData: v2Parsed,
    ats: v2Ats,
    previousRecommendations: v1Recs.structuredRecommendations,
  });
  v2Ats.structuredRecommendations = v2Recs.structuredRecommendations;

  assert.ok(v2Recs.resolvedPreviousIds.includes("rec-projects-missing"));
  assert.ok(!v2Recs.structuredRecommendations.some((r) => r.id === "rec-projects-missing"));

  const diff = computeResumeVersionDiff(
    { parsedData: v1Parsed, ats: v1Ats },
    { parsedData: v2Parsed, ats: v2Ats }
  );
  assert.ok(diff.addedSkills.includes("docker"));
  assert.ok(diff.resolvedRecommendations.some((r) => r.id === "rec-projects-missing"));
});

test("Phase 10: AI reliability distinguishes live AI success from deterministic fallback and reports limitations", async () => {
  const store = new Map();
  const mockRepo = {
    async findByDocumentId() { return null; },
    async getLatestResume() { return null; },
    async create(doc) {
      const saved = { _id: `res-${store.size + 1}`, createdAt: new Date(), ...doc };
      store.set(saved._id, saved);
      return saved;
    },
  };
  const mockKnowledge = {
    async ingestDocument({ documentId, text }) {
      return { status: "ingested", metadata: { documentId: documentId || "doc-ai-1", hash: "abc", version: 1 }, chunks: 3 };
    },
    async retrieve() {
      return [{ content: "[Section: Internships]\nBuilt Node.js APIs", metadata: { userId: "u1", documentId: "doc-ai-1", section: "internships" }, score: 0.9 }];
    },
  };

  // Case A: AI succeeds
  const aiSuccessService = new ResumeIntelligenceService({
    repository: mockRepo,
    knowledge: mockKnowledge,
    rag: {
      async answer() {
        return {
          model: "openrouter/test-model",
          answer: JSON.stringify({
            executiveSummary: "Strong early-career backend profile evidenced by internship REST API delivery.",
            seniorityLevel: "Entry-Level",
            targetRoles: [{ title: "Backend Engineer", fitScore: 84, matchLevel: "Strong", reason: "Verified Node.js & PostgreSQL usage." }],
            technicalStrengths: ["REST API engineering"],
            missingSkills: [],
            missingKeywords: [],
            actionableRecommendations: ["Add load-testing metrics if available."],
            jobMatchingReadiness: { score: 80, status: "Ready", summary: "Evidence-backed backend foundation." },
            overallVerdict: "Strong Candidate Profile",
          }),
        };
      },
    },
  });

  const okRes = await aiSuccessService.uploadAndAnalyze({
    userId: "u1",
    resumeText: RICH_RESUME,
    jobDescription: "Backend Engineer Node.js PostgreSQL",
  });
  assert.equal(okRes.rag.analysisSource, "ai");
  assert.equal(okRes.rag.aiStatus.succeeded, true);
  assert.equal(okRes.rag.aiStatus.promptVersion, "resume-intelligence-v3.0");

  // Case B: AI rate limited -> deterministic fallback explicitly reported
  const aiFailService = new ResumeIntelligenceService({
    repository: mockRepo,
    knowledge: mockKnowledge,
    rag: {
      async answer() {
        const err = new Error("Rate limit exceeded");
        err.status = 429;
        throw err;
      },
    },
  });

  const fallbackRes = await aiFailService.uploadAndAnalyze({
    userId: "u1",
    resumeText: RICH_RESUME,
    jobDescription: "",
  });
  assert.equal(fallbackRes.rag.analysisSource, "deterministic_fallback");
  assert.equal(fallbackRes.rag.aiStatus.succeeded, false);
  assert.equal(fallbackRes.rag.aiStatus.errorCode, "RATE_LIMITED");
  assert.ok(fallbackRes.analysis.limitations.some((l) => l.code === "AI_REVIEW_DETERMINISTIC_FALLBACK"));
  assert.ok(fallbackRes.analysis.limitations.some((l) => l.code === "NO_JOB_DESCRIPTION"));
});

test("Fix 2: /api/resumes applies uploadLimiter only to POST /upload and aiLimiter to POST /:id/chat", async () => {
  const express = require("express");
  const { protect } = require("../middleware/authMiddleware");
  const resumeIntelligenceRoutes = require("../routes/resumeIntelligenceRoutes");
  const { generalLimiter } = require("../middleware/rateLimiters");

  // Confirm router stack middleware placement directly
  const uploadLayer = resumeIntelligenceRoutes.stack.find((l) => l.route?.path === "/upload");
  const historyLayer = resumeIntelligenceRoutes.stack.find((l) => l.route?.path === "/history");
  const chatLayer = resumeIntelligenceRoutes.stack.find((l) => l.route?.path === "/:id/chat");

  assert.ok(uploadLayer, "Expected /upload route layer");
  assert.ok(historyLayer, "Expected /history route layer");
  assert.ok(chatLayer, "Expected /:id/chat route layer");

  // /upload has uploadLimiter + resumeUpload + handleResumeUploadError + controller
  assert.ok(uploadLayer.route.stack.length >= 4);
  // /history has ONLY controller.history (rate-limited by app-level generalLimiter, not uploadLimiter)
  assert.equal(historyLayer.route.stack.length, 1);
  // /:id/chat has aiLimiter + controller.chat
  assert.equal(chatLayer.route.stack.length, 2);

  // Also confirm router.use(protect) rejects unauthenticated requests with 401
  const app = express();
  app.use(express.json());
  app.use("/api", generalLimiter);
  app.use("/api/resumes", resumeIntelligenceRoutes);

  const srv = app.listen(0);
  try {
    const port = srv.address().port;
    const unauthHistory = await fetch(`http://127.0.0.1:${port}/api/resumes/history`);
    assert.equal(unauthHistory.status, 401);
    const unauthUpload = await fetch(`http://127.0.0.1:${port}/api/resumes/upload`, { method: "POST" });
    assert.equal(unauthUpload.status, 401);
    void protect;
  } finally {
    srv.close();
  }
});

test("Fix 3A: RAGChain.invoke enforces configured safety ceilings and forwards bounded overrides & timeoutMs", async () => {
  const envBackup = {
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    AI_MAX_PROMPT_TOKENS: process.env.AI_MAX_PROMPT_TOKENS,
    AI_MAX_TOKENS: process.env.AI_MAX_TOKENS,
    AI_MAX_CONTEXT_CHARACTERS: process.env.AI_MAX_CONTEXT_CHARACTERS,
  };
  if (!process.env.OPENROUTER_API_KEY) process.env.OPENROUTER_API_KEY = "test-placeholder-key-not-real";
  process.env.AI_MAX_PROMPT_TOKENS = "1200";
  process.env.AI_MAX_TOKENS = "600";
  process.env.AI_MAX_CONTEXT_CHARACTERS = "1500";

  const { RAGChain } = require("../rag/rag.chain");
  let capturedOptions = null;
  let capturedMessages = null;

  const chain = new RAGChain({
    ai: {
      async generate(messages, options) {
        capturedMessages = messages;
        capturedOptions = options;
        return "Grounded response [1]";
      },
    },
    retriever: {
      async retrieve() {
        return [];
      },
    },
  });

  const longDoc = "Backend Node.js PostgreSQL microservice engineering experience. ".repeat(80);
  try {
    // 1 & 2. Valid lower overrides & timeoutMs propagate cleanly
    await chain.invoke({
      question: "Summarize my backend engineering skills",
      documentType: "resume",
      promptType: "resume_analysis",
      skipRetrieval: true,
      maxPromptTokens: 900,
      maxTokens: 400,
      timeoutMs: 12000,
      modelKwargs: { reasoning: { effort: "low" } },
      supplementalDocuments: [{ content: longDoc, metadata: { title: "Resume" }, rank: 1, score: 1 }],
    });
    assert.equal(capturedOptions.maxPromptTokens, 900);
    assert.equal(capturedOptions.maxTokens, 400);
    assert.equal(capturedOptions.timeoutMs, 12000);
    assert.deepEqual(capturedOptions.modelKwargs, { reasoning: { effort: "low" } });

    // 3. Oversized finite overrides (999999) are clamped to configured safety ceilings
    await chain.invoke({
      question: "Summarize skills",
      documentType: "resume",
      promptType: "resume_analysis",
      skipRetrieval: true,
      maxPromptTokens: 999999,
      maxTokens: 999999,
      maxContextCharacters: 999999,
      timeoutMs: 999999,
      supplementalDocuments: [{ content: longDoc, metadata: { title: "Resume" }, rank: 1, score: 1 }],
    });
    assert.equal(capturedOptions.maxPromptTokens, 1200);
    assert.equal(capturedOptions.maxTokens, 600);
    assert.equal(capturedOptions.timeoutMs, 45000);
    // System prompt (containing context + instructions) stays bounded within config.maxContextCharacters
    assert.ok(capturedMessages[0].content.length < 1500 + 600);

    // 4. Infinity, NaN, zero, and negative values safely fall back to defaults without bypassing caps
    for (const badVal of [Infinity, -Infinity, NaN, 0, -50, "999999"]) {
      await chain.invoke({
        question: "List skills",
        documentType: "resume",
        promptType: "resume_analysis",
        skipRetrieval: true,
        maxPromptTokens: badVal,
        maxTokens: badVal,
        maxContextCharacters: badVal,
        timeoutMs: badVal,
        supplementalDocuments: [{ content: "Node.js PostgreSQL", metadata: { title: "Resume" }, rank: 1, score: 1 }],
      });
      assert.equal(capturedOptions.maxPromptTokens, 1200);
      assert.equal(capturedOptions.maxTokens, undefined);
      assert.equal(capturedOptions.timeoutMs, undefined);
    }

    // 5. Omitting overrides preserves global defaults unchanged
    await chain.invoke({
      question: "List skills",
      documentType: "resume",
      promptType: "resume_analysis",
      skipRetrieval: true,
      supplementalDocuments: [{ content: "Node.js PostgreSQL", metadata: { title: "Resume" }, rank: 1, score: 1 }],
    });
    assert.equal(capturedOptions.maxPromptTokens, 1200);
    assert.equal(capturedOptions.maxTokens, undefined);
    assert.equal(capturedOptions.timeoutMs, undefined);
  } finally {
    for (const [k, v] of Object.entries(envBackup)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("Fix 3B: ResumeIntelligenceService.chat returns transparent deterministic evidence fallback on 429 or timeout without leaking PII", async () => {
  const repo = {
    async findById(id, userId) {
      if (id !== "res-chat-1" || userId !== "user-chat-1") return null;
      return {
        _id: id,
        userId,
        documentId: "doc-chat-1",
        title: "Alex_Resume.pdf",
        text: RICH_RESUME,
      };
    },
  };
  const knowledge = {
    async retrieve() {
      return [
        {
          content: "[Section: Internships]\nBackend Engineering Intern | CloudScale Labs\n- Built REST API endpoints in Node.js and Express serving 40,000 requests daily.\nalex.rivera@example.com | (555) 111-2222",
          metadata: { userId: "user-chat-1", documentId: "doc-chat-1", section: "internships", title: "Alex_Resume.pdf" },
          score: 0.92,
        },
      ];
    },
  };

  // Case 1: OpenRouter 429 quota exhaustion & timeout propagation verification
  let capturedRagRequest = null;
  const chatQuotaService = new ResumeIntelligenceService({
    repository: repo,
    knowledge,
    rag: {
      async answer(req) {
        capturedRagRequest = req;
        const err = new Error("Rate limit exceeded");
        err.status = 429;
        err.code = "AI_DAILY_QUOTA_EXHAUSTED";
        throw err;
      },
    },
  });

  const quotaRes = await chatQuotaService.chat({
    userId: "user-chat-1",
    resumeId: "res-chat-1",
    question: "What backend internship experience do I have?",
  });
  assert.equal(typeof capturedRagRequest.timeoutMs, "number");
  assert.ok(capturedRagRequest.timeoutMs > 0 && capturedRagRequest.timeoutMs <= 45000);
  assert.equal(quotaRes.analysisSource, "deterministic_fallback");
  assert.equal(quotaRes.aiStatus.errorCode, "AI_DAILY_QUOTA_EXHAUSTED");
  assert.ok(quotaRes.answer.includes("Node.js and Express"));
  assert.ok(!quotaRes.answer.includes("alex.rivera@example.com"), "Email PII must remain redacted");
  assert.ok(Array.isArray(quotaRes.sources) && quotaRes.sources.length > 0);

  // Case 2: Cross-user isolation still rejects non-owners
  await assert.rejects(
    () => chatQuotaService.chat({ userId: "other-user", resumeId: "res-chat-1", question: "Summarize skills" }),
    /Resume was not found/i
  );
});
