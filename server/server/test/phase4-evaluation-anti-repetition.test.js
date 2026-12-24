"use strict";

const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");

// 1. Target Role & Context
const { CareerContextService } = require("../services/career/careerContext.service");

// 2. Practice Engine
const { PracticeService } = require("../services/practice/practice.service");
const { PracticeQuestionService } = require("../services/practice/practiceQuestion.service");
const { getCuratedQuestions, QUESTION_BANK } = require("../services/practice/practiceQuestionBank");
const { PracticePerformanceService } = require("../services/practice/practicePerformance.service");

// 3. Interview Engine
const { getCuratedInterviewQuestions, INTERVIEW_QUESTION_BANK } = require("../services/interview/interviewQuestionBank");
const { InterviewService } = require("../services/interview/interview.service");
const { InterviewEvaluationService } = require("../services/interview/interviewEvaluation.service");

// 4. Communication Engine
const { CommunicationService } = require("../services/communication/communication.service");
const { CommunicationPerformanceService } = require("../services/communication/communicationPerformance.service");

describe("Phase 4: Target Role, Evaluation, Anti-Repetition & Real Communication Engine", () => {
  describe("1. Target Role Personalization", () => {
    it("resolves targetRole from profile.targetRole or profile.careerGoal without hardcoded fallback", async () => {
      const mockProfiles = {
        findByUserId: async (id) => ({
          userId: id,
          fullName: "Teja Chaganti",
          targetRole: "Frontend Developer",
          skills: "JavaScript, React, CSS",
        }),
      };
      const mockResumes = { listByUser: async () => [] };
      const mockJobs = { listByUser: async () => [] };
      const mockApplications = { listByUser: async () => [] };
      const mockPractice = { analyze: async () => ({ available: false }) };
      const mockInterview = { analyze: async () => ({ available: false }) };
      const mockComm = { analyze: async () => ({ available: false }) };
      const mockLearning = { getProgress: async () => ({ progress: 0 }) };
      const mockCoding = { find: () => ({ populate: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }) }) };
      const mockGithub = { findOne: () => ({ sort: () => ({ lean: async () => null }) }) };
      const mockLinkedin = { findOne: () => ({ lean: async () => null }) };
      const mockPortfolio = { findOne: () => ({ lean: async () => null }) };

      const contextService = new CareerContextService({
        profiles: mockProfiles,
        resumes: mockResumes,
        jobs: mockJobs,
        applications: mockApplications,
        practice: mockPractice,
        interview: mockInterview,
        communication: mockComm,
        learning: mockLearning,
        codingModel: mockCoding,
        githubModel: mockGithub,
        linkedinModel: mockLinkedin,
        portfolioModel: mockPortfolio,
      });

      const context = await contextService.getContext("user_123");
      assert.equal(context.targetRole, "Frontend Developer");
      assert.equal(context.careerGoal, "Frontend Developer");
    });

    it("returns null when no target role has been defined by the user", async () => {
      const mockProfiles = {
        findByUserId: async (id) => ({
          userId: id,
          fullName: "New User",
          skills: "",
        }),
      };
      const mockResumes = { listByUser: async () => [] };
      const mockJobs = { listByUser: async () => [] };
      const mockApplications = { listByUser: async () => [] };
      const mockPractice = { analyze: async () => ({ available: false }) };
      const mockInterview = { analyze: async () => ({ available: false }) };
      const mockComm = { analyze: async () => ({ available: false }) };
      const mockLearning = { getProgress: async () => ({ progress: 0 }) };
      const mockCoding = { find: () => ({ populate: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }) }) };
      const mockGithub = { findOne: () => ({ sort: () => ({ lean: async () => null }) }) };
      const mockLinkedin = { findOne: () => ({ lean: async () => null }) };
      const mockPortfolio = { findOne: () => ({ lean: async () => null }) };

      const contextService = new CareerContextService({
        profiles: mockProfiles,
        resumes: mockResumes,
        jobs: mockJobs,
        applications: mockApplications,
        practice: mockPractice,
        interview: mockInterview,
        communication: mockComm,
        learning: mockLearning,
        codingModel: mockCoding,
        githubModel: mockGithub,
        linkedinModel: mockLinkedin,
        portfolioModel: mockPortfolio,
      });

      const context = await contextService.getContext("user_empty");
      assert.equal(context.targetRole, null);
      assert.equal(context.careerGoal, null);
    });
  });

  describe("2. Practice Engine: Real Evaluation & Persistence", () => {
    it("evaluates submitted answers against correct answers and calculates accurate score and results", async () => {
      const mockStore = new Map();
      const mockModel = {
        create: async (doc) => {
          mockStore.set(doc.sessionId, doc);
          return { ...doc };
        },
        findOne: async ({ sessionId }) => {
          const item = mockStore.get(sessionId);
          if (!item) return null;
          return {
            ...item,
            save: async function () {
              mockStore.set(sessionId, this);
            },
          };
        },
      };

      const practiceService = new PracticeService({ model: mockModel });

      const created = await practiceService.createSession({
        userId: "user_p1",
        type: "technical",
        topic: "JavaScript",
        difficulty: "medium",
        questions: [
          {
            questionId: "q_1",
            question: "What is typeof 1?",
            options: ["number", "string", "boolean", "object"],
            correctAnswer: "number",
            explanation: "1 is a primitive number.",
          },
          {
            questionId: "q_2",
            question: "What is typeof 'hello'?",
            options: ["number", "string", "boolean", "object"],
            correctAnswer: "string",
            explanation: "'hello' is a string primitive.",
          },
        ],
      });

      assert.ok(created.sessionId);

      // Submit 1 correct, 1 incorrect
      const submitted = await practiceService.submit({
        userId: "user_p1",
        sessionId: created.sessionId,
        answers: [
          { questionId: "q_1", answer: "number" },
          { questionId: "q_2", answer: "boolean" },
        ],
      });

      assert.equal(submitted.totalQuestions, 2);
      assert.equal(submitted.correctAnswers, 1);
      assert.equal(submitted.attemptedQuestions, 2);
      assert.equal(submitted.accuracy, 50);
      assert.equal(submitted.score, 50);

      // Verify question-by-question review in results
      assert.equal(submitted.results.length, 2);
      assert.equal(submitted.results[0].isCorrect, true);
      assert.equal(submitted.results[0].correctAnswer, "number");
      assert.equal(submitted.results[1].isCorrect, false);
      assert.equal(submitted.results[1].correctAnswer, "string");
      assert.equal(submitted.results[1].selectedOption, "boolean");
    });

    it("recommends adaptive difficulty based on score performance", async () => {
      const mockStore = new Map();
      const mockModel = {
        create: async (doc) => {
          mockStore.set(doc.sessionId, doc);
          return { ...doc };
        },
        findOne: async ({ sessionId }) => {
          const item = mockStore.get(sessionId);
          return {
            ...item,
            save: async function () {
              mockStore.set(sessionId, this);
            },
          };
        },
      };

      const practiceService = new PracticeService({ model: mockModel });

      // One answer in one session is insufficient evidence to advance.
      const highSession = await practiceService.createSession({
        userId: "user_p2",
        type: "technical",
        topic: "Git",
        difficulty: "easy",
        questions: [
          { questionId: "q_1", question: "Git question?", options: ["A", "B"], correctAnswer: "A" },
        ],
      });

      const highResult = await practiceService.submit({
        userId: "user_p2",
        sessionId: highSession.sessionId,
        answers: [{ questionId: "q_1", answer: "A" }],
      });

      assert.equal(highResult.accuracy, 100);
      assert.equal(highResult.recommendedDifficulty, "easy");
      assert.equal(highResult.adaptation.evidenceSufficient, false);
    });
  });

  describe("3. Practice Question Anti-Repetition", () => {
    it("excludes previously attempted question IDs when generating practice questions", async () => {
      const pastQuestionId = "prac_js_1";
      const pastAttemptModel = {
        find: () => ({
          select: () => ({
            lean: async () => [
              {
                questions: [{ questionId: pastQuestionId }],
                answers: [{ questionId: pastQuestionId }],
              },
            ],
          }),
        }),
      };

      const questionService = new PracticeQuestionService({
        ai: null,
        attemptModel: pastAttemptModel,
      });

      const session = await questionService.generate({
        userId: "user_anti_rep",
        type: "technical",
        topic: "JavaScript",
        count: 3,
      });

      assert.ok(session.questions.length > 0);
      const generatedIds = session.questions.map((q) => q.questionId);
      assert.ok(
        !generatedIds.includes(pastQuestionId),
        `Generated questions must not include previously attempted ID ${pastQuestionId}`
      );
    });

    it("handles bank exhaustion gracefully without crashing", () => {
      const allJsIds = QUESTION_BANK.javascript.map((q) => q.questionId);
      const result = getCuratedQuestions({
        topic: "JavaScript",
        type: "technical",
        count: 3,
        excludedIds: allJsIds,
      });

      // Recycles gracefully when bank is exhausted
      assert.ok(Array.isArray(result));
      assert.ok(result.length > 0);
    });
  });

  describe("4. Interview Question Engine & Anti-Repetition", () => {
    it("generates role-calibrated technical questions for Frontend Developer", () => {
      const feQuestions = getCuratedInterviewQuestions({
        type: "technical",
        targetRole: "Frontend Developer",
        count: 3,
      });

      assert.equal(feQuestions.length, 3);
      assert.equal(feQuestions[0].category, "technical");
      assert.ok(feQuestions[0].question.toLowerCase().includes("browser") || feQuestions[0].question.toLowerCase().includes("react") || feQuestions[0].question.toLowerCase().includes("state") || feQuestions[0].question.toLowerCase().includes("rendering"));
    });

    it("generates role-calibrated technical questions for Backend Developer", () => {
      const beQuestions = getCuratedInterviewQuestions({
        type: "technical",
        targetRole: "Backend Developer",
        count: 3,
      });

      assert.equal(beQuestions.length, 3);
      assert.equal(beQuestions[0].category, "technical");
      assert.ok(beQuestions[0].question.toLowerCase().includes("api") || beQuestions[0].question.toLowerCase().includes("database") || beQuestions[0].question.toLowerCase().includes("event") || beQuestions[0].question.toLowerCase().includes("redis"));
    });

    it("excludes previously asked interview questions for the user", () => {
      const pastId = "int_fe_1";
      const questions = getCuratedInterviewQuestions({
        type: "technical",
        targetRole: "Frontend Developer",
        count: 3,
        excludedIds: [pastId],
      });

      const questionIds = questions.map((q) => q.questionId);
      assert.ok(!questionIds.includes(pastId), "Previously asked interview question ID must be excluded");
    });
  });

  describe("5. Real Communication Coach & Progress Persistence", () => {
    it("evaluates a conversational turn with fluency, grammar, and vocabulary scores", async () => {
      const mockAttemptModel = {
        findOne: async () => null,
      };

      const commService = new CommunicationService({
        ai: {
          generate: async () =>
            JSON.stringify({
              reply: "That sounds like a great project! What was the hardest technical challenge?",
              correctedSentence: "I completed the API integration yesterday.",
              grammarFeedback: ["Use past tense (completed) instead of present (complete)."],
              vocabularyFeedback: ["Consider using 'architected' instead of 'did'."],
              fluencyFeedback: "Good natural cadence.",
              fluencyScore: 82,
              grammarScore: 78,
              vocabularyScore: 84,
              confidenceScore: 80,
              relevanceScore: 90,
              overallScore: 83,
              improvedAnswer: "Yesterday, I successfully integrated and tested the REST API.",
            }),
        },
        attemptModel: mockAttemptModel,
      });

      const response = await commService.respond({
        userId: "user_comm_1",
        sessionId: "comm_session_1",
        message: "Yesterday I complete API integration.",
        conversation: [],
        mode: "workplace_update",
      });

      assert.equal(response.fluencyScore, 82);
      assert.equal(response.grammarScore, 78);
      assert.equal(response.vocabularyScore, 84);
      assert.equal(response.overallScore, 83);
      assert.ok(response.reply.includes("project"));
      assert.equal(response.correctedSentence, "I completed the API integration yesterday.");
      assert.ok(response.grammarFeedback.length > 0);
    });

    it("aggregates communication attempts and computes longitudinal fluency trends", async () => {
      const mockModel = {
        find: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [
                {
                  sessionId: "s_3",
                  averageOverall: 88,
                  averageFluency: 86,
                  averageGrammar: 90,
                  averageVocabulary: 85,
                  averageConfidence: 85,
                  commonMistakes: ["Subject-verb agreement"],
                  createdAt: new Date("2026-08-30"),
                },
                {
                  sessionId: "s_2",
                  averageOverall: 78,
                  averageFluency: 76,
                  averageGrammar: 80,
                  averageVocabulary: 78,
                  averageConfidence: 78,
                  commonMistakes: ["Punctuation"],
                  createdAt: new Date("2026-08-28"),
                },
                {
                  sessionId: "s_1",
                  averageOverall: 68,
                  averageFluency: 65,
                  averageGrammar: 70,
                  averageVocabulary: 70,
                  averageConfidence: 70,
                  commonMistakes: ["Past tense verbs"],
                  createdAt: new Date("2026-08-25"),
                },
              ],
            }),
          }),
        }),
      };

      const performanceService = new CommunicationPerformanceService({
        model: mockModel,
      });

      const stats = await performanceService.analyze("user_perf_1");
      assert.equal(stats.available, true);
      assert.equal(stats.sessions, 3);
      assert.equal(stats.trend, "improving");
      assert.ok(stats.averageFluency > 70);
      assert.ok(stats.averageGrammar > 75);
      assert.ok(stats.strengths.length > 0);
    });
  });
});
