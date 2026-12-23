"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { CommunicationService } = require("../services/communication/communication.service");
const { CommunicationPerformanceService } = require("../services/communication/communicationPerformance.service");
const {
  COMMUNICATION_MODES,
  analyzeFillerWords,
  getPersonalizedScenario,
} = require("../services/communication/communicationScenarios");

describe("Phase 5: Real Communication Coach & Fluency Intelligence", () => {
  describe("1. Communication Modes & Role Personalization", () => {
    it("supports all 6 genuine communication modes", () => {
      const expectedModes = ["casual", "workplace", "meetings", "team", "networking", "interview"];
      for (const mode of expectedModes) {
        assert.ok(COMMUNICATION_MODES[mode], `Mode ${mode} must be defined in COMMUNICATION_MODES`);
        assert.ok(COMMUNICATION_MODES[mode].title, `Mode ${mode} must have a title`);
        assert.ok(COMMUNICATION_MODES[mode].description, `Mode ${mode} must have a description`);
        assert.ok(COMMUNICATION_MODES[mode].defaultPrompt, `Mode ${mode} must have a defaultPrompt`);
      }
    });

    it("personalizes scenario prompts for Frontend Developer", () => {
      const scenario = getPersonalizedScenario({
        mode: "workplace",
        targetRole: "Frontend Developer",
        careerGoal: "Senior Frontend Engineer",
        skills: ["React", "TypeScript", "Tailwind CSS"],
      });

      assert.equal(scenario.mode, "workplace");
      assert.equal(scenario.targetRole, "Frontend Developer");
      assert.ok(
        scenario.scenarioPrompt.includes("Frontend Developer") ||
        scenario.scenarioPrompt.includes("React") ||
        scenario.scenarioPrompt.includes("UI"),
        "Prompt should be calibrated to Frontend Developer role"
      );
    });

    it("personalizes scenario prompts for Backend Developer across meetings mode", () => {
      const scenario = getPersonalizedScenario({
        mode: "meetings",
        targetRole: "Backend Developer",
        careerGoal: "Cloud Architect",
        skills: ["Node.js", "PostgreSQL", "Docker"],
      });

      assert.equal(scenario.mode, "meetings");
      assert.equal(scenario.targetRole, "Backend Developer");
      assert.ok(
        scenario.scenarioPrompt.includes("Backend Developer") ||
        scenario.scenarioPrompt.includes("architecture") ||
        scenario.scenarioPrompt.includes("API") ||
        scenario.scenarioPrompt.includes("service"),
        "Prompt should be calibrated to Backend Developer role"
      );
    });

    it("falls back gracefully when target role is empty or unspecified", () => {
      const scenario = getPersonalizedScenario({
        mode: "casual",
        targetRole: "",
        careerGoal: "",
      });

      assert.equal(scenario.mode, "casual");
      assert.ok(scenario.scenarioPrompt.length > 20);
      assert.equal(scenario.targetRole, "");
    });
  });

  describe("2. Filler Word Detection & Linguistic Intelligence", () => {
    it("detects common verbal filler words correctly", () => {
      const text = "Um, like, basically I think, you know, we should actually deploy this tomorrow.";
      const fillers = analyzeFillerWords(text);

      assert.ok(fillers.some((f) => f.startsWith("um")));
      assert.ok(fillers.some((f) => f.startsWith("like")));
      assert.ok(fillers.some((f) => f.startsWith("basically")));
      assert.ok(fillers.some((f) => f.startsWith("you know")));
      assert.ok(fillers.some((f) => f.startsWith("actually")));
    });

    it("returns empty array when no filler words are present", () => {
      const text = "We completed the database migration ahead of schedule.";
      const fillers = analyzeFillerWords(text);
      assert.deepEqual(fillers, []);
    });
  });

  describe("3. Multi-Turn Session & Context Memory", () => {
    function createMockAttemptModel() {
      const store = new Map();
      return {
        _store: store,
        async findOne(query) {
          for (const doc of store.values()) {
            if (doc.userId === query.userId && doc.sessionId === query.sessionId) {
              return doc;
            }
          }
          return null;
        },
        async create(data) {
          const doc = {
            ...data,
            save: async function () {
              store.set(doc.sessionId, doc);
              return doc;
            },
          };
          store.set(doc.sessionId, doc);
          return doc;
        },
      };
    }

    it("initializes a multi-turn session with role calibration and opening prompt", async () => {
      const mockModel = createMockAttemptModel();
      const commService = new CommunicationService({ attemptModel: mockModel });

      const session = await commService.createSession({
        userId: "user_p5_1",
        mode: "workplace",
        targetRole: "Frontend Developer",
      });

      assert.ok(session.sessionId.startsWith("comm_"));
      assert.equal(session.mode, "workplace");
      assert.equal(session.targetRole, "Frontend Developer");
      assert.ok(session.openingMessage);
      assert.equal(session.turns.length, 1);
      assert.equal(session.turns[0].role, "assistant");
    });

    it("processes conversational turns with server-computed language metrics", async () => {
      const mockModel = createMockAttemptModel();
      const fakeAi = {
        generate: async () => JSON.stringify({
          reply: "Great update. How are the automated tests looking for the new components?",
          correctedSentence: "I have refactored the navigation bar and optimized rendering.",
          grammarFeedback: ["Use present perfect 'have refactored' when relating recent work to current state."],
          vocabularyFeedback: ["Consider 'optimized' rather than 'made faster'."],
          fluencyFeedback: "Direct and professional tone.",
          communicationScore: 88,
          fluencyScore: 85,
          grammarScore: 86,
          vocabularyScore: 84,
          clarityScore: 90,
          relevanceScore: 92,
          confidenceScore: 85,
          overallScore: 87,
          fillerWords: ["like"],
          improvedAnswer: "I refactored the navigation component and optimized its render lifecycle.",
          nextQuestion: "What is your plan for unit testing these components?",
        }),
      };

      const commService = new CommunicationService({ ai: fakeAi, attemptModel: mockModel });
      const session = await commService.createSession({
        userId: "user_p5_2",
        mode: "workplace",
        targetRole: "Frontend Developer",
      });

      const turnResult = await commService.respond({
        userId: "user_p5_2",
        sessionId: session.sessionId,
        message: "Like I refactored the navbar and made it faster.",
        conversation: session.turns,
        mode: "workplace",
      });

      assert.equal(turnResult.sessionId, session.sessionId);
      assert.equal(turnResult.overallScore, 87);
      assert.equal(turnResult.fluencyScore, 85);
      assert.equal(turnResult.grammarScore, 86);
      assert.equal(turnResult.vocabularyScore, 84);
      assert.equal(turnResult.clarityScore, 90);
      assert.equal(turnResult.relevanceScore, 92);
      assert.equal(turnResult.confidenceScore, 85);
      assert.ok(turnResult.fillerWords.includes("like"));
      assert.ok(turnResult.reply.includes("automated tests"));

      // Verify the session now has persisted turns in store
      const stored = await mockModel.findOne({ userId: "user_p5_2", sessionId: session.sessionId });
      assert.ok(stored);
      assert.equal(stored.turns.length, 3); // initial assistant prompt + user turn + assistant reply
    });

    it("falls back to deterministic feedback when AI service is unavailable", async () => {
      const mockModel = createMockAttemptModel();
      const failingAi = {
        generate: async () => {
          throw new Error("AI provider rate limited or unreachable");
        },
      };

      const commService = new CommunicationService({ ai: failingAi, attemptModel: mockModel });
      const session = await commService.createSession({
        userId: "user_p5_3",
        mode: "team",
      });

      const fallbackResult = await commService.respond({
        userId: "user_p5_3",
        sessionId: session.sessionId,
        message: "Um I think we should like split the backlog items.",
        conversation: session.turns,
        mode: "team",
      });

      assert.ok(fallbackResult.reply.length > 0);
      assert.ok(fallbackResult.overallScore >= 50 && fallbackResult.overallScore <= 100);
      assert.ok(fallbackResult.fillerWords.some((f) => f.startsWith("um")));
      assert.ok(fallbackResult.fillerWords.some((f) => f.startsWith("like")));
    });
  });

  describe("4. Session Completion & Learning Hub Bridge", () => {
    function createMockAttemptModelWithTurns() {
      const doc = {
        userId: "user_p5_complete",
        sessionId: "comm_complete_test",
        mode: "interview",
        status: "in_progress",
        turns: [
          { role: "assistant", content: "Tell me about yourself.", timestamp: new Date() },
          {
            role: "user",
            content: "Um, I am a frontend developer with 2 years of React experience.",
            fluencyScore: 78,
            grammarScore: 82,
            vocabularyScore: 76,
            clarityScore: 84,
            relevanceScore: 90,
            confidenceScore: 75,
            overallScore: 81,
            grammarFeedback: ["Consider starting with your key value proposition."],
            fillerWords: ["um"],
            timestamp: new Date(),
          },
          { role: "assistant", content: "What is your proudest project?", timestamp: new Date() },
          {
            role: "user",
            content: "I rebuilt the checkout pipeline, reducing latency by 40%.",
            fluencyScore: 88,
            grammarScore: 92,
            vocabularyScore: 86,
            clarityScore: 92,
            relevanceScore: 94,
            confidenceScore: 86,
            overallScore: 90,
            grammarFeedback: [],
            fillerWords: [],
            timestamp: new Date(),
          },
        ],
        save: async function () { return this; },
      };

      return {
        async findOne({ userId, sessionId }) {
          if (userId === doc.userId && sessionId === doc.sessionId) return doc;
          return null;
        },
      };
    }

    it("aggregates session scores and produces snapshot, strengths, focus area, and Learning Hub bridge", async () => {
      const mockModel = createMockAttemptModelWithTurns();
      const commService = new CommunicationService({ attemptModel: mockModel });

      const summary = await commService.completeSession({
        userId: "user_p5_complete",
        sessionId: "comm_complete_test",
      });

      assert.ok(summary);
      assert.equal(summary.sessionId, "comm_complete_test");
      assert.equal(summary.mode, "interview");

      // Verify Snapshot
      assert.ok(summary.snapshot);
      assert.equal(summary.snapshot.overall, 85);
      assert.equal(summary.snapshot.relevance, 92); // (90 + 94) / 2 = 92
      assert.equal(summary.snapshot.fluency, 83); // (78 + 88) / 2 = 83

      // Verify Strengths and Focus Area
      assert.ok(Array.isArray(summary.strengths));
      assert.ok(summary.strengths.length > 0);
      assert.ok(Array.isArray(summary.focusAreas));
      assert.ok(summary.focusAreas.length > 0);

      // Verify Recurring issues contain filler words
      assert.ok(Array.isArray(summary.recurringIssues));
      assert.ok(summary.recurringIssues.some((issue) => issue.includes("um")));

      // Verify Learning Hub practice recommendation
      assert.ok(summary.practiceRecommendation);
      assert.ok(summary.practiceRecommendation.targetTopic);
      assert.ok(summary.practiceRecommendation.suggestedActions.length > 0);
      assert.ok(summary.practiceRecommendation.suggestedActions.some((a) => a.toLowerCase().includes("learning hub")));
    });
  });

  describe("5. Tenant Isolation & Security", () => {
    it("strictly forbids User B from retrieving User A's communication session", async () => {
      const mockDoc = {
        userId: "user_alice",
        sessionId: "comm_alice_1",
        mode: "casual",
        turns: [{ role: "assistant", content: "Hello" }],
      };

      const mockModel = {
        findOne: async (query) => {
          if (query.userId === mockDoc.userId && query.sessionId === mockDoc.sessionId) {
            return mockDoc;
          }
          return null;
        },
      };

      const commService = new CommunicationService({ attemptModel: mockModel });

      // Alice accesses her own session
      const aliceSession = await commService.getSession("user_alice", "comm_alice_1");
      assert.ok(aliceSession);
      assert.equal(aliceSession.sessionId, "comm_alice_1");

      // Bob attempts to access Alice's session -> throws not found
      await assert.rejects(
        async () => {
          await commService.getSession("user_bob", "comm_alice_1");
        },
        { message: "Communication session was not found." }
      );
    });

    it("strictly forbids User B from completing User A's communication session", async () => {
      const mockModel = {
        findOne: async (query) => {
          if (query.userId === "user_alice" && query.sessionId === "comm_alice_1") {
            return { userId: "user_alice", sessionId: "comm_alice_1", turns: [] };
          }
          return null;
        },
      };

      const commService = new CommunicationService({ attemptModel: mockModel });

      await assert.rejects(
        async () => {
          await commService.completeSession({ userId: "user_bob", sessionId: "comm_alice_1" });
        },
        { message: "Communication session was not found." }
      );
    });
  });

  describe("6. Honest Progress Tracking (Insufficient Data vs Longitudinal Trends)", () => {
    it("returns insufficient_data status and null trend when user has 0 sessions", async () => {
      const mockModel = {
        find: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [],
            }),
          }),
        }),
      };

      const perfService = new CommunicationPerformanceService({ attemptModel: mockModel });
      const result = await perfService.analyze("user_empty");

      assert.equal(result.available, false);
      assert.equal(result.totalSessions, 0);
      assert.equal(result.trendStatus, "insufficient_data");
      assert.equal(result.trend, null);
    });

    it("returns insufficient_data status and null trend when user has only 1 session", async () => {
      const mockModel = {
        find: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [
                {
                  sessionId: "s_single",
                  averageOverall: 82,
                  averageFluency: 80,
                  averageGrammar: 84,
                  averageVocabulary: 82,
                  averageConfidence: 80,
                  averageClarity: 85,
                  averageRelevance: 88,
                  commonMistakes: ["like"],
                  createdAt: new Date(),
                },
              ],
            }),
          }),
        }),
      };

      const perfService = new CommunicationPerformanceService({ attemptModel: mockModel });
      const result = await perfService.analyze("user_single");

      assert.equal(result.available, true);
      assert.equal(result.totalSessions, 1);
      assert.equal(result.trendStatus, "insufficient_data");
      assert.equal(result.trend, null);
      assert.equal(result.averageOverall, 82);
    });

    it("computes honest longitudinal trend when user has 2 or more sessions", async () => {
      const mockModel = {
        find: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [
                // Sorted newest first
                {
                  sessionId: "s_recent",
                  averageOverall: 88,
                  averageFluency: 86,
                  averageGrammar: 90,
                  averageVocabulary: 86,
                  averageConfidence: 85,
                  averageClarity: 90,
                  averageRelevance: 92,
                  commonMistakes: [],
                  createdAt: new Date("2026-09-02"),
                },
                {
                  sessionId: "s_older",
                  averageOverall: 76,
                  averageFluency: 74,
                  averageGrammar: 80,
                  averageVocabulary: 75,
                  averageConfidence: 75,
                  averageClarity: 78,
                  averageRelevance: 82,
                  commonMistakes: ["like", "um"],
                  createdAt: new Date("2026-08-25"),
                },
              ],
            }),
          }),
        }),
      };

      const perfService = new CommunicationPerformanceService({ attemptModel: mockModel });
      const result = await perfService.analyze("user_multi");

      assert.equal(result.available, true);
      assert.equal(result.totalSessions, 2);
      assert.equal(result.trendStatus, "evaluated");
      assert.equal(result.trend, "improving"); // 88 vs 76 -> improving
      assert.equal(result.averageOverall, 82); // (88 + 76) / 2 = 82
    });
  });
});
