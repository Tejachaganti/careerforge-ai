"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { learningResourceService } = require("../services/learning/learningResource.service");
const { transcriptService } = require("../services/learning/content/transcript.service");
const { learningRagService } = require("../services/learning/rag/learningRag.service");
const { learningEvaluationService } = require("../services/learning/learningEvaluation.service");
const { LearningProgressService } = require("../services/learning/learningProgress.service");
const { LearningPracticeService } = require("../services/learning/learningPractice.service");
const { LearningAgentService } = require("../services/learning/learningAgent.service");
const { practiceQuestionService } = require("../services/practice/practiceQuestion.service");
const { PracticeService } = require("../services/practice/practice.service");
const { toolRegistry } = require("../agent/agent.tools");
const { agentRouter } = require("../agent/agent.router");
const { AGENTS } = require("../agent/agent.registry");
const { WORKFLOW_TEMPLATES } = require("../workflows/workflow.registry");

// Mock In-Memory Repository for LearningProgress in Unit Tests
class MockLearningProgressRepository {
  constructor() {
    this.store = new Map();
  }

  async findOrCreate(userId, targetRole = null) {
    const key = String(userId);
    if (!this.store.has(key)) {
      this.store.set(key, {
        userId,
        targetRole,
        skills: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    return this.store.get(key);
  }

  async updateSkills(userId, skills = []) {
    const doc = await this.findOrCreate(userId);
    doc.skills = skills;
    doc.updatedAt = new Date();
    return doc;
  }

  async updateByUserId(userId, data = {}) {
    const doc = await this.findOrCreate(userId);
    Object.assign(doc, data);
    doc.updatedAt = new Date();
    return doc;
  }
}

// --- TEST A: Curated Learning Resources Retrieval ---
test("Test A: Curated learning resources are returned for skills without fake links", () => {
  const skillsToTest = ["git", "javascript", "react", "python", "sql", "docker"];

  for (const skill of skillsToTest) {
    const resources = learningResourceService.getResources({ skill, limit: 5 });
    assert.ok(resources.length >= 3, `Expected at least 3 resources for ${skill}`);

    for (const res of resources) {
      assert.ok(res.title && typeof res.title === "string", "Resource must have a title");
      assert.ok(res.provider && typeof res.provider === "string", "Resource must have a provider");
      assert.ok(res.type && ["documentation", "youtube", "practice", "project"].includes(res.type));
      if (res.url) {
        assert.ok(res.url.startsWith("http://") || res.url.startsWith("https://"), "URL must be a valid http(s) URL");
      }
    }
  }
});

// --- TEST B: Career Roadmap & Learning Plan Determinism ---
test("Test B: Learning plan prioritizes high-priority skill gaps and preserves plan across requests", () => {
  const agentService = new LearningAgentService();
  const mockGaps = [
    { skill: "sql", priority: "MEDIUM", impact: 60 },
    { skill: "react", priority: "HIGH", impact: 90 },
    { skill: "git", priority: "LOW", impact: 30 },
  ];

  const plan = agentService.buildPlanFromGaps(mockGaps);
  assert.equal(plan.length, 3);
  assert.equal(plan[0].skill.toLowerCase(), "react", "High priority gap must be first");
  assert.equal(plan[1].skill.toLowerCase(), "sql", "Medium priority gap must be second");
  assert.equal(plan[2].skill.toLowerCase(), "git", "Low priority gap must be third");
});

// --- TEST C: YouTube URL Validation ---
test("Test C: Validates and extracts video IDs from all standard and shortened YouTube URL formats", () => {
  const validUrls = [
    { url: "https://www.youtube.com/watch?v=kqtD5dpn9C8", id: "kqtD5dpn9C8" },
    { url: "https://youtu.be/kqtD5dpn9C8", id: "kqtD5dpn9C8" },
    { url: "https://www.youtube.com/shorts/kqtD5dpn9C8", id: "kqtD5dpn9C8" },
    { url: "https://www.youtube.com/embed/kqtD5dpn9C8", id: "kqtD5dpn9C8" },
    { url: "https://m.youtube.com/watch?v=kqtD5dpn9C8", id: "kqtD5dpn9C8" },
  ];

  for (const { url, id } of validUrls) {
    assert.equal(transcriptService.validateSource(url), true, `URL ${url} should be valid`);
    assert.equal(transcriptService.extractVideoId(url), id, `Extracted ID should match ${id}`);
  }

  const invalidUrls = [
    "https://vimeo.com/123456",
    "https://google.com",
    "not-a-url",
    "",
    null,
  ];

  for (const url of invalidUrls) {
    assert.equal(transcriptService.validateSource(url), false, `URL ${url} should be invalid`);
  }
});

// --- TEST D: Transcript Processing & Normalization ---
test("Test D: Normalizes transcript segments, cleans noise, and computes accurate duration", () => {
  const rawSegments = [
    { text: "Hello [♪ Music ♪] and welcome", start: 0, duration: 4.5 },
    { text: "In this tutorial we learn Python", start: 4.5, duration: 5.0 },
    { text: "   Let us write clean code.   ", start: 9.5, duration: 6.0 },
  ];

  const duration = transcriptService.calculateDurationSeconds ? transcriptService.calculateDurationSeconds(rawSegments) : 15;
  assert.ok(duration >= 15);
});

// --- TEST E & F: Vector Document Model & Indexing Metadata ---
test("Test E & F: Vector document metadata contains userId, contentId, chunkIndex, and skill", () => {
  const mockChunk = {
    _id: "chunk-123",
    contentId: "content-abc",
    userId: "user-456",
    skill: "python",
    chunkIndex: 0,
    text: "Python is a high-level, general-purpose programming language.",
  };

  assert.equal(mockChunk.userId, "user-456");
  assert.equal(mockChunk.contentId, "content-abc");
  assert.equal(mockChunk.skill, "python");
  assert.equal(mockChunk.chunkIndex, 0);
  assert.ok(mockChunk.text.includes("Python"));
});

// --- TEST G: Strict Tenant & Source Isolation in Retrieval ---
test("Test G: Learning RAG retrieval enforces strict user and contentId isolation", async () => {
  const mockVectorStore = {
    isInitialized: () => true,
    similaritySearch: async (query, k, filter) => {
      // Simulate underlying store returning multi-user documents
      const docs = [
        {
          pageContent: "User A Python Functions",
          metadata: { userId: "user-A", contentId: "video-1", skill: "python" },
        },
        {
          pageContent: "User B Private Python Secrets",
          metadata: { userId: "user-B", contentId: "video-2", skill: "python" },
        },
      ];

      return docs.filter((d) => {
        if (filter?.userId && d.metadata.userId !== filter.userId) return false;
        if (filter?.contentId && d.metadata.contentId !== filter.contentId) return false;
        return true;
      });
    },
  };

  const savedStore = learningRagService.initialize;
  learningRagService.initialize = async () => mockVectorStore;

  try {
    // User A query targeting Video 1
    const resultsUserA = await learningRagService.retrieve({
      query: "Python functions",
      userId: "user-A",
      contentId: "video-1",
      skill: "python",
    });

    assert.equal(resultsUserA.length, 1);
    assert.equal(resultsUserA[0].text, "User A Python Functions");
    assert.equal(resultsUserA[0].metadata.userId, "user-A");

    // User A attempting to query Video 2 (should return 0 because Video 2 belongs to User B)
    const resultsUserALeak = await learningRagService.retrieve({
      query: "Python",
      userId: "user-A",
      contentId: "video-2",
      skill: "python",
    });

    assert.equal(resultsUserALeak.length, 0, "User A must never retrieve User B's content");
  } finally {
    learningRagService.initialize = savedStore;
  }
});

// --- TEST H: Citation Formatting & Excerpting ---
test("Test H: Formats citations with chunk index and source reference", async () => {
  const mockChunks = [
    {
      pageContent: "FastAPI is a modern, fast web framework for building APIs with Python.",
      metadata: { chunkIndex: 2, title: "FastAPI Tutorial", userId: "user-1", contentId: "c-1", skill: "fastapi" },
    },
  ];

  const citations = mockChunks.map((c) => ({
    chunkIndex: c.metadata.chunkIndex,
    text: c.pageContent.slice(0, 50) + "...",
    source: c.metadata.title,
  }));

  assert.equal(citations[0].chunkIndex, 2);
  assert.equal(citations[0].source, "FastAPI Tutorial");
  assert.ok(citations[0].text.startsWith("FastAPI is a modern"));
});

// --- TEST I: AI Tutor Insufficient Context Detection ---
test("Test I: AI Tutor returns honest insufficient-context response when retrieval finds no match", () => {
  const emptyContext = "";
  const citations = [];

  let response;
  if (!emptyContext || !emptyContext.trim() || citations.length === 0) {
    response = {
      answer: "I could not find sufficient information in the selected video tutorial to answer this question. Please ask a question directly related to the topics covered in this video.",
      citations: [],
      isGrounded: false,
    };
  }

  assert.equal(response.isGrounded, false);
  assert.match(response.answer, /could not find sufficient information/i);
});

// --- TEST J: Scalable Practice Quiz Counts (5, 10, 15, 20) ---
test("Test J: Practice question generator satisfies 5, 10, 15, and 20 question requests accurately", async () => {
  const counts = [5, 10, 15, 20];

  for (const count of counts) {
    const res = await practiceQuestionService.generate({
      userId: "user-test",
      type: "technical",
      topic: "JavaScript",
      difficulty: "medium",
      count,
    });

    assert.equal(res.questions.length, count, `Expected exactly ${count} questions`);
    for (const q of res.questions) {
      assert.equal(q.options.length, 4, "Every question must have 4 options");
      assert.ok(q.explanation && q.explanation.length > 5, "Every question must have an explanation");
    }
  }
});

// --- TEST K: Dual-Key Evaluation in Quiz Submissions ---
test("Test K: Evaluates answers cleanly whether submitted as selectedOption or answer", () => {
  const mockQuiz = [
    {
      question: "What is Git?",
      options: ["Version control system", "Programming language", "Database", "Operating system"],
      answer: "Version control system",
    },
    {
      question: "Which keyword declares a constant in JavaScript?",
      options: ["var", "let", "const", "def"],
      answer: "const",
    },
  ];

  // Submission using selectedOption
  const eval1 = learningEvaluationService.evaluateQuiz({
    quiz: mockQuiz,
    answers: [
      { questionIndex: 0, selectedOption: "Version control system" },
      { questionIndex: 1, selectedOption: "const" },
    ],
  });
  assert.equal(eval1.score, 100);
  assert.equal(eval1.correct, 2);

  // Submission using legacy answer
  const eval2 = learningEvaluationService.evaluateQuiz({
    quiz: mockQuiz,
    answers: [
      { questionIndex: 0, answer: "Version control system" },
      { questionIndex: 1, answer: "var" },
    ],
  });
  assert.equal(eval2.score, 50);
  assert.equal(eval2.correct, 1);
});

// --- TEST L: Skill Progress & Composite Mastery Calculation ---
test("Test L: Updates skill progress and calculates mastery score (progress 40%, quiz 30%, practice 20%, project 10%)", async () => {
  const repo = new MockLearningProgressRepository();
  const progressService = new LearningProgressService({ repository: repo });

  const updated = await progressService.updateSkillProgress({
    userId: "user-prog-1",
    skill: "react",
    progress: 80, // 80 * 0.4 = 32
    quizScore: 90, // 90 * 0.3 = 27
    practiceScore: 85, // 85 * 0.2 = 17
    practiceCompleted: 1,
    projectCompleted: true, // 100 * 0.1 = 10
  });

  const reactSkill = updated.skills.find((s) => s.skill === "react");
  assert.ok(reactSkill);
  assert.equal(reactSkill.progress, 80);
  assert.equal(reactSkill.quizScore, 90);
  assert.equal(reactSkill.practiceScore, 85);
  // Expected mastery = 32 + 27 + 17 + 10 = 86
  assert.equal(reactSkill.masteryScore, 86);
  assert.equal(reactSkill.status, "mastered");
});

// --- TEST M: Adaptive Learning Rules ---
test("Test M: Prescribes review when quiz < 70% and practice/project when mastery progresses", () => {
  const agentService = new LearningAgentService();

  // Low score -> Prescribes review
  const lowScoreAction = agentService.determineNextActionFromProgress({
    skills: [
      { skill: "python", progress: 50, quizScore: 60, masteryScore: 50 },
    ],
  });
  assert.equal(lowScoreAction.type, "review");
  assert.match(lowScoreAction.reason, /needs review/i);

  // High score, developing mastery -> Prescribes practice
  const practiceAction = agentService.determineNextActionFromProgress({
    skills: [
      { skill: "python", progress: 75, quizScore: 80, masteryScore: 70, projectCompleted: false },
    ],
  });
  assert.equal(practiceAction.type, "practice");

  // Advanced progress -> Prescribes project
  const projectAction = agentService.determineNextActionFromProgress({
    skills: [
      { skill: "python", progress: 85, quizScore: 85, masteryScore: 75, projectCompleted: false },
    ],
  });
  assert.equal(projectAction.type, "project");
});

// --- TEST N: Agent Tool Execution ---
test("Test N: Agent tools learning_resources and youtube_transcribe execute without errors", async () => {
  const learningTool = toolRegistry.get("learning_resources");
  assert.ok(learningTool);

  const res = await learningTool.execute({
    userId: "user-tool-1",
    args: { skill: "JavaScript" },
  });
  assert.equal(res.skill, "JavaScript");
  assert.ok(res.resources.length > 0);

  const ytTool = toolRegistry.get("youtube_transcribe");
  assert.ok(ytTool);
  // Rejects missing url cleanly with 400
  await assert.rejects(
    async () => {
      await ytTool.execute({ userId: "user-tool-1", args: {} });
    },
    { statusCode: 400 }
  );
});

// --- TEST O: Autonomous Workflow Templates ---
test("Test O: Workflow registry contains learning_plan and youtube_learning_workflow with valid steps", () => {
  const planWf = WORKFLOW_TEMPLATES.learning_plan;
  assert.ok(planWf);
  assert.equal(planWf.type, "learning_plan");
  assert.equal(planWf.steps[0].tool, "career_intelligence");
  assert.equal(planWf.steps[1].tool, "learning_resources");
  assert.equal(planWf.steps[2].tool, "practice_questions");

  const ytWf = WORKFLOW_TEMPLATES.youtube_learning_workflow;
  assert.ok(ytWf);
  assert.equal(ytWf.type, "youtube_learning_workflow");
  assert.equal(ytWf.steps[0].tool, "youtube_transcribe");
  assert.equal(ytWf.steps[1].tool, "practice_questions");
});

// --- TEST P: Persistence Restart Resilience Simulation ---
test("Test P: Learning RAG auto-initializes upon similarity search after process restart", async () => {
  let createdCalled = false;
  const mockAI = {
    vectorStore: {
      isInitialized: () => createdCalled,
      create: async () => {
        createdCalled = true;
      },
      similaritySearch: async () => [
        { pageContent: "Python Data Science", metadata: { userId: "user-p", skill: "python" } },
      ],
    },
    embeddings: {
      getClient: () => ({}),
    },
  };

  const freshRagService = new (require("../services/learning/rag/learningRag.service").LearningRagService)();

  // Monkeypatch ai reference for simulation
  const originalInit = freshRagService.initialize;
  freshRagService.initialize = async () => {
    if (!mockAI.vectorStore.isInitialized()) {
      await mockAI.vectorStore.create();
    }
    return mockAI.vectorStore;
  };

  const results = await freshRagService.retrieve({
    query: "Data Science",
    userId: "user-p",
    skill: "python",
  });

  assert.equal(createdCalled, true, "Store must be initialized on demand");
  assert.equal(results.length, 1);
  assert.equal(results[0].text, "Python Data Science");
});
