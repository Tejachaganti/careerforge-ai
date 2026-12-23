"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { InterviewService } = require("../services/interview/interview.service");
const {
  InterviewEvaluationService,
  computeCommunicationMetrics,
  evaluateSingleAnswerDeterministically,
  deterministicEvaluationFallback,
} = require("../services/interview/interviewEvaluation.service");
const { interviewCareerBridgeService } = require("../services/career/interviewCareerBridge.service");
const { getCuratedInterviewQuestions } = require("../services/interview/interviewQuestionBank");

function createMockInterviewModel() {
  const store = new Map();
  return {
    store,
    create: async (doc) => {
      const copy = JSON.parse(JSON.stringify(doc));
      store.set(doc.sessionId, copy);
      return copy;
    },
    findOne: async (filter = {}) => {
      let matching = Array.from(store.values());
      if (filter.userId) {
        matching = matching.filter((i) => String(i.userId) === String(filter.userId));
      }
      if (filter.sessionId) {
        matching = matching.filter((i) => i.sessionId === filter.sessionId);
      }
      if (filter.status && typeof filter.status === "object" && filter.status.$in) {
        matching = matching.filter((i) => filter.status.$in.includes(i.status));
      } else if (filter.status) {
        matching = matching.filter((i) => i.status === filter.status);
      }
      const item = matching[0];
      if (!item) return null;
      return {
        ...item,
        save: async function () {
          store.set(this.sessionId, JSON.parse(JSON.stringify(this)));
        },
      };
    },
    find: (filter = {}) => {
      let items = Array.from(store.values());
      if (filter.userId) {
        items = items.filter((i) => String(i.userId) === String(filter.userId));
      }
      if (filter.status) {
        items = items.filter((i) => i.status === filter.status);
      }
      return {
        sort: () => ({
          limit: (n) => ({
            lean: async () => items.slice(0, n),
          }),
          lean: async () => items,
        }),
        select: () => ({
          lean: async () => items,
        }),
        lean: async () => items,
      };
    },
  };
}

function createMockQuestionAttemptModel() {
  const attempts = [];
  return {
    attempts,
    insertMany: async (docs) => {
      attempts.push(...JSON.parse(JSON.stringify(docs)));
      return docs;
    },
    find: (filter = {}) => {
      const matching = attempts.filter((a) => String(a.userId) === String(filter.userId));
      return {
        distinct: async (field) => [...new Set(matching.map((m) => String(m[field])))],
      };
    },
    updateOne: async (query, update) => {
      const idx = attempts.findIndex(
        (a) =>
          String(a.userId) === String(query.userId) &&
          a.interviewSessionId === query.interviewSessionId &&
          a.questionId === query.questionId
      );
      if (idx >= 0 && update.$set) {
        Object.assign(attempts[idx], update.$set);
      }
    },
  };
}

test("Interview E2E Reliability — 1. Job-Specific Session Creation & Anti-Repetition", async () => {
  const model = createMockInterviewModel();
  const qAttemptModel = createMockQuestionAttemptModel();
  const service = new InterviewService({ model, questionAttemptModel: qAttemptModel });

  const userId = "user_candidate_123";
  const jobId = "job_fe_senior_456";

  const questions = getCuratedInterviewQuestions({
    type: "technical",
    targetRole: "Frontend Developer",
    difficulty: "hard",
    count: 4,
    weakSkills: ["web security", "react"],
  });

  const session = await service.createSession({
    userId,
    type: "technical",
    targetRole: "Senior Frontend Engineer",
    company: "Acme Corp",
    difficulty: "hard",
    questions,
    jobId,
  });

  assert.ok(session.sessionId, "Must return a valid sessionId");
  assert.equal(session.jobId, jobId, "Session must store and return the linked jobId");
  assert.equal(session.company, "Acme Corp");
  assert.equal(session.targetRole, "Senior Frontend Engineer");
  assert.equal(session.questions.length, 4);
  assert.equal(session.status, "created");
});

test("Interview E2E Reliability — 2. Active Session Resumption after Page Refresh", async () => {
  const model = createMockInterviewModel();
  const service = new InterviewService({ model });

  const userId = "user_resume_test";
  const session = await service.createSession({
    userId,
    type: "mixed",
    targetRole: "Full Stack Developer",
    company: "TechNova",
    difficulty: "medium",
    questions: [
      { questionId: "q_1", question: "Tell me about yourself.", category: "hr", difficulty: "medium" },
      { questionId: "q_2", question: "How does Node event loop work?", category: "technical", difficulty: "medium" },
    ],
  });

  // Start the session (moves to in_progress)
  await service.startSession(userId, session.sessionId);

  // Submit turn 1
  await service.submit({
    userId,
    sessionId: session.sessionId,
    answers: [{ questionId: "q_1", answer: "I have 5 years of full-stack engineering experience.", timeTakenSeconds: 45 }],
  });

  // Simulate page reload: call getActiveSession
  const activeSession = await service.getActiveSession(userId);
  assert.ok(activeSession, "getActiveSession must retrieve the user's active session on page refresh");
  assert.equal(activeSession.sessionId, session.sessionId);
  assert.equal(activeSession.status, "in_progress");
  assert.equal(activeSession.answeredQuestions, 1);
  assert.equal(activeSession.answers[0].answer, "I have 5 years of full-stack engineering experience.");
});

test("Interview E2E Reliability — 3. Dynamic Follow-Up Question Persistence", async () => {
  const model = createMockInterviewModel();
  const service = new InterviewService({ model });

  const userId = "user_followup_test";
  const session = await service.createSession({
    userId,
    type: "behavioral",
    targetRole: "Engineering Manager",
    company: "CloudScale",
    difficulty: "medium",
    questions: [
      { questionId: "q_beh_1", question: "Describe a project deadline conflict.", category: "behavioral", difficulty: "medium" },
    ],
  });
  await service.startSession(userId, session.sessionId);

  // Add follow-up question
  const followUp = await service.addFollowUpQuestion(userId, session.sessionId, "q_beh_1", {
    question: "What specific trade-offs did you negotiate with the product manager to hit the revised deadline?",
    difficulty: "medium",
  });

  assert.ok(followUp.questionId, "Must generate a follow-up questionId");
  assert.equal(followUp.originalQuestionId, "q_beh_1");
  assert.equal(followUp.category, "follow_up");

  const fetched = await service.getResult(userId, session.sessionId);
  assert.equal(fetched.followUpQuestions.length, 1);
  assert.equal(fetched.followUpQuestions[0].questionId, followUp.questionId);
});

test("Interview E2E Reliability — 4. Communication Evaluation (Filler Words, Fluency & Clarity)", () => {
  // Test candidate answer with excessive filler words
  const messyAnswers = [
    { questionId: "q1", answer: "Um basically I like worked on the architecture you know, and like literally we actually had um some issues right?" },
  ];
  const messyMetrics = computeCommunicationMetrics(messyAnswers);
  assert.ok(messyMetrics.fillerWordCount >= 4, `Expected at least 4 filler words, got ${messyMetrics.fillerWordCount}`);
  assert.ok(messyMetrics.fillerWords.some((w) => w.includes("um")));
  assert.ok(messyMetrics.fillerWords.some((w) => w.includes("like")));
  assert.ok(messyMetrics.fluencyScore < 85, "High filler count should penalize fluency score");

  // Test articulate candidate answer
  const articulateAnswers = [
    { questionId: "q2", answer: "In our payment processing service, I designed an idempotent transaction worker using Redis locks and Kafka events. When network timeouts occurred, the retry mechanism prevented duplicate debit charges, reducing reconciliation errors by ninety-five percent." },
  ];
  const articulateMetrics = computeCommunicationMetrics(articulateAnswers);
  assert.equal(articulateMetrics.fillerWordCount, 0, "Articulate response should have zero filler words");
  assert.ok(articulateMetrics.fluencyScore >= 85, "Articulate response should score high fluency");
  assert.ok(articulateMetrics.clarityScore >= 80, "Articulate response should score high clarity");
});

test("Interview E2E Reliability — 5. Server-Owned Evaluation with STAR & Technical Correctness", async () => {
  const evalService = new InterviewEvaluationService();

  const questions = [
    {
      questionId: "tech_q1",
      question: "Explain the CSS box model and the difference between content-box and border-box.",
      category: "technical",
      expectedTopics: ["content-box", "border-box", "padding", "border"],
    },
    {
      questionId: "beh_q1",
      question: "Describe a high-stakes production incident you resolved under pressure.",
      category: "behavioral",
      expectedTopics: ["incident response", "root cause analysis", "postmortem"],
    },
  ];

  const answers = [
    {
      questionId: "tech_q1",
      answer: "The box model includes content, padding, border, and margin. In content-box, width applies only to content, while in border-box width includes padding and border.",
      timeTakenSeconds: 60,
    },
    {
      questionId: "beh_q1",
      answer: "During Black Friday release, a database deadlock caused our checkout service to spike in latency. I investigated the connection pool, identified unindexed query joins, deployed a hotfix with index optimizations, and successfully recovered latency within twenty minutes, saving significant revenue.",
      timeTakenSeconds: 90,
    },
  ];

  const evaluation = await evalService.evaluate({
    type: "mixed",
    targetRole: "Frontend Developer",
    company: "Vercel",
    difficulty: "medium",
    questions,
    answers,
  });

  assert.ok(Number.isFinite(evaluation.overallScore), "Must produce numeric overallScore");
  assert.ok(evaluation.overallScore >= 70, `Expected strong score, got ${evaluation.overallScore}`);
  assert.ok(evaluation.communicationMetrics, "Must include communicationMetrics in evaluation");
  assert.equal(evaluation.questionReviews.length, 2);

  // Behavioral question review should identify STAR
  const behReview = evaluation.questionReviews.find((r) => r.questionId === "beh_q1");
  assert.ok(behReview, "Must include review for behavioral question");
  assert.ok(behReview.starDetails, "Behavioral review must include STAR details");
  assert.equal(behReview.starDetails.hasSituation, true);
  assert.equal(behReview.starDetails.hasAction, true);
  assert.equal(behReview.starDetails.hasOutcome, true);
});

test("Interview E2E Reliability — 6. Career Bridge Integration & Evidence Building", async () => {
  // Test buildInterviewEvidence
  const performance = {
    available: true,
    sessions: 3,
    overall: { score: 84, level: "strong" },
    dimensions: { technicalScore: 85, communicationScore: 82 },
    byType: { technical: { sessions: 2, score: 86 } },
    strengths: ["Clear system design", "Strong STAR structure"],
    weakAreas: ["Edge case handling"],
    recommendations: ["Practice distributed systems"],
    trend: { available: true, direction: "improving" },
  };

  const evidence = interviewCareerBridgeService.buildInterviewEvidence(performance);
  assert.ok(evidence, "Must construct valid career evidence from interview performance");
  assert.equal(evidence.score, 84);
  assert.equal(evidence.level, "strong");
  assert.equal(evidence.verified, true);
  assert.equal(evidence.source, "interview_performance");
  assert.equal(evidence.sessions, 3);
});

test("Interview E2E Reliability — 7. Strict Tenant Isolation across Users", async () => {
  const model = createMockInterviewModel();
  const service = new InterviewService({ model });

  const userA = "user_alpha_111";
  const userB = "user_beta_222";

  const sessionA = await service.createSession({
    userId: userA,
    type: "technical",
    targetRole: "Backend Engineer",
    company: "Google",
    difficulty: "hard",
    questions: [{ questionId: "q_sec_1", question: "Explain Paxos.", category: "technical" }],
  });

  // User B attempting to view User A's session must throw "not found"
  await assert.rejects(
    async () => {
      await service.getResult(userB, sessionA.sessionId);
    },
    { message: /Interview session was not found/ }
  );

  // User B attempting to submit answers to User A's session must throw "not found"
  await assert.rejects(
    async () => {
      await service.submit({
        userId: userB,
        sessionId: sessionA.sessionId,
        answers: [{ questionId: "q_sec_1", answer: "Unauthorized answer." }],
      });
    },
    { message: /Interview session was not found/ }
  );

  // User B attempting to add follow-up to User A's session must throw "not found"
  await assert.rejects(
    async () => {
      await service.addFollowUpQuestion(userB, sessionA.sessionId, "q_sec_1", {
        question: "Unauthorized follow-up?",
      });
    },
    { message: /Interview session was not found/ }
  );

  // User B attempting to complete User A's session must throw "not found"
  await assert.rejects(
    async () => {
      await service.completeSession({
        userId: userB,
        sessionId: sessionA.sessionId,
        answers: [],
        evaluation: {},
      });
    },
    { message: /Interview session was not found/ }
  );
});

