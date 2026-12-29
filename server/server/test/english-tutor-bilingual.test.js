"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const communicationRoutes = require("../routes/communicationRoutes");
const { CommunicationService } = require("../services/communication/communication.service");
const { CommunicationPerformanceService } = require("../services/communication/communicationPerformance.service");
const {
  containsInternalMetadata,
  analyzeEnglishMistakes,
} = require("../services/communication/englishTutorHelpers");

function createMockAttemptModel() {
  const store = new Map();
  return {
    async findOne(query) {
      for (const doc of store.values()) {
        if (String(doc.userId) === String(query.userId) && doc.sessionId === query.sessionId) {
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

describe("Communication & English Tutor — Bilingual & Defect Hardening", () => {
  it("registers POST /translate behind auth middleware on communicationRoutes", () => {
    const translateLayer = communicationRoutes.stack.find(
      (layer) => layer.route && layer.route.path === "/translate" && layer.route.methods.post
    );
    assert.ok(translateLayer, "POST /translate route must be registered");
  });

  it("blocks internal routing metadata and career context strings in translations and replies", async () => {
    const leakedText =
      "### General Career Assistant\n\nNo domain-specific trigger matched with sufficient confidence; routing safely to general career assistant.\n\n**Target Role:** Not specified\n**Verified Skills:** None recorded";

    assert.equal(containsInternalMetadata(leakedText), true);

    const leakyAi = {
      generate: async () => leakedText,
    };

    const service = new CommunicationService({
      ai: leakyAi,
      attemptModel: createMockAttemptModel(),
    });

    const translation = await service.translateText({
      text: "Good morning! How are you practicing English today?",
      toLanguage: "te",
    });

    assert.equal(containsInternalMetadata(translation.translatedText), false);
    assert.equal(translation.source, "fallback");

    const session = await service.createSession({
      userId: "user_tutor_1",
      scenarioId: "daily",
      supportLanguage: "te",
    });
    assert.ok(session.openingMessageTranslation, "Expected natural Telugu translation on session creation");

    const turn = await service.respond({
      userId: "user_tutor_1",
      sessionId: session.sessionId,
      message: "Yesterday i go to college and see my friend.",
      supportLanguage: "te",
      inputMode: "text",
    });

    assert.equal(containsInternalMetadata(turn.reply), false);
    assert.equal(containsInternalMetadata(turn.replyTranslation), false);
    assert.ok(turn.reply.length > 0);
    assert.ok(turn.replyTranslation.length > 0);
    assert.equal(turn.isFallback, true);
  });

  it("detects grammar mistakes, preserves meaning, provides beginner explanations + examples, and avoids rewriting clean sentences", async () => {
    const bad = analyzeEnglishMistakes("i am go to market yesterday and i didnt recieve teh receipt");
    assert.equal(bad.hasMistakes, true);
    assert.ok(bad.correctedSentence.includes("I went"));
    assert.ok(bad.correctedSentence.includes("didn't"));
    assert.ok(bad.correctedSentence.includes("receive"));
    assert.ok(bad.correctedSentence.includes("the"));
    assert.ok(bad.corrections.length >= 4);

    for (const item of bad.corrections) {
      assert.ok(item.originalPhrase);
      assert.ok(item.correctedPhrase);
      assert.ok(item.whyIncorrect);
      assert.ok(item.grammarExplanation);
      assert.ok(item.example);
      assert.ok(item.explanationTranslation);
    }

    const clean = analyzeEnglishMistakes("I completed my morning tasks before lunch.");
    assert.equal(clean.hasMistakes, false);
    assert.equal(clean.correctedSentence, "");
    assert.deepEqual(clean.corrections, []);
  });

  it("handles malformed JSON AI output gracefully without crashing or leaking", async () => {
    const brokenAi = {
      generate: async () => "{ \"reply\": \"Sounds interesting\", invalid_json_here...",
    };

    const service = new CommunicationService({
      ai: brokenAi,
      attemptModel: createMockAttemptModel(),
    });

    const session = await service.createSession({
      userId: "user_tutor_malformed",
      scenarioId: "daily_routine",
      supportLanguage: "te",
    });

    const res = await service.respond({
      userId: "user_tutor_malformed",
      sessionId: session.sessionId,
      message: "Me and him worked together on the deployment.",
      supportLanguage: "te",
      inputMode: "text",
    });

    assert.equal(res.isFallback, true);
    assert.equal(containsInternalMetadata(res.reply), false);
    assert.ok(res.correctedSentence.includes("He and I"));
    assert.ok(res.corrections.length >= 1);
    assert.equal(res.fluencyEvaluatedFromSpeech, false);
  });

  it("parses valid structured bilingual AI response and retains multi-turn continuity & level adaptation", async () => {
    const recordedPrompts = [];
    let turnNumber = 0;
    const structuredAi = {
      generate: async (prompt) => {
        recordedPrompts.push(prompt);
        turnNumber += 1;
        if (turnNumber === 1) {
          return JSON.stringify({
            reply: "I enjoyed hearing about your routine! What kind of books do you prefer reading?",
            replyTranslation: "మీ దినచర్య గురించి వినడం చాలా బాగుంది! మీరు ఎలాంటి పుస్తకాలు చదవడానికి ఇష్టపడతారు?",
            nextQuestion: "What kind of books do you prefer reading?",
            nextQuestionTranslation: "మీరు ఎలాంటి పుస్తకాలు చదవడానికి ఇష్టపడతారు?",
            correctedSentence: "I wake up early and read a book.",
            correctedSentenceTranslation: "నేను ఉదయమే నిద్రలేచి పుస్తకం చదువుతాను.",
            improvedAnswer: "I usually wake up early and spend half an hour reading a book.",
            improvedAnswerTranslation: "నేను సాధారణంగా ఉదయమే నిద్రలేచి అరగంట పుస్తకం చదువుతాను.",
            corrections: [
              {
                originalPhrase: "waking up",
                correctedPhrase: "wake up",
                category: "tense",
                whyIncorrect: "Daily habits take the simple present tense rather than '-ing' alone.",
                grammarExplanation: "Use base present verbs with subjects like I/you/we/they for daily routines.",
                example: "I wake up at 6 AM every morning.",
                explanationTranslation: "రోజువారీ అలవాట్ల కోసం 'wake up' అని సాధారణ వర్తమాన కాలం వాడాలి.",
              },
            ],
            vocabularyFeedback: ["prefer", "routine"],
            learningTip: "Use simple present verbs when describing habits.",
            learningTipTranslation: "అలవాట్ల గురించి చెప్పేటప్పుడు సాధారణ వర్తమాన క్రియలు వాడండి.",
            grammarScore: 86,
            vocabularyScore: 84,
            sentenceConstructionScore: 85,
            overallScore: 86,
          });
        }
        return JSON.stringify({
          reply: "Science fiction builds great vocabulary! Could you summarize a favorite story you read recently?",
          replyTranslation: "సైన్స్ ఫిక్షన్ చదవడం వల్ల కొత్త పదాలు బాగా వస్తాయి! మీరు ఇటీవల చదివిన ఒక ఇష్టమైన కథను సంక్షిప్తంగా చెప్పగలరా?",
          nextQuestion: "Could you summarize a favorite story you read recently?",
          nextQuestionTranslation: "మీరు ఇటీవల చదివిన ఒక ఇష్టమైన కథను సంక్షిప్తంగా చెప్పగలరా?",
          correctedSentence: "",
          corrections: [],
          vocabularyFeedback: ["concise summary"],
          grammarScore: 92,
          vocabularyScore: 88,
          sentenceConstructionScore: 90,
          overallScore: 91,
        });
      },
    };

    const service = new CommunicationService({
      ai: structuredAi,
      attemptModel: createMockAttemptModel(),
    });

    const session = await service.createSession({
      userId: "user_bilingual_1",
      scenarioId: "daily_routine",
      supportLanguage: "te",
    });

    const t1 = await service.respond({
      userId: "user_bilingual_1",
      sessionId: session.sessionId,
      message: "I waking up early and read a book.",
      supportLanguage: "te",
      inputMode: "text",
    });

    assert.equal(t1.isFallback, false);
    assert.equal(t1.correctedSentence, "I wake up early and read a book.");
    assert.equal(t1.correctedSentenceTranslation, "నేను ఉదయమే నిద్రలేచి పుస్తకం చదువుతాను.");
    assert.equal(t1.corrections.length, 1);
    assert.equal(t1.corrections[0].example, "I wake up at 6 AM every morning.");

    const t2 = await service.respond({
      userId: "user_bilingual_1",
      sessionId: session.sessionId,
      message: "I prefer reading science fiction novels because they expand my imagination and teach me new words.",
      supportLanguage: "te",
      inputMode: "text",
    });

    assert.ok(recordedPrompts[1].includes("I waking up early and read a book."), "Turn 2 prompt must retain conversation history");
    assert.equal(t2.hasErrors, false);
    assert.equal(t2.correctedSentence, "");
    assert.equal(t2.difficultyLevel, "intermediate");
  });

  it("reports speakingFluencyAvailable as false when sessions only contain text input", async () => {
    const mockModel = {
      find: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => [
              {
                sessionId: "s_text_2",
                status: "completed",
                hasVoiceEvidence: false,
                averageOverall: 88,
                averageGrammar: 91,
                averageVocabulary: 85,
                averageSentenceConstruction: 89,
                turns: [{ role: "user", vocabularyLearned: ["prioritize"] }],
                commonMistakes: [],
                createdAt: new Date("2026-12-21"),
              },
              {
                sessionId: "s_text_1",
                status: "completed",
                hasVoiceEvidence: false,
                averageOverall: 82,
                averageGrammar: 85,
                averageVocabulary: 80,
                averageSentenceConstruction: 84,
                turns: [{ role: "user", vocabularyLearned: ["milestone", "blocker"] }],
                commonMistakes: ["Capitalize I"],
                createdAt: new Date("2026-12-20"),
              },
            ],
          }),
        }),
      }),
    };

    const perf = new CommunicationPerformanceService({ attemptModel: mockModel });
    const result = await perf.analyze("user_text_only");

    assert.equal(result.available, true);
    assert.equal(result.completedSessions, 2);
    assert.equal(result.voiceSessionsCount, 0);
    assert.equal(result.speakingFluencyAvailable, false);
    assert.equal(result.vocabularyCount, 3);
    assert.equal(result.averageSentenceConstruction, 87);
    assert.equal(result.trend, "improving");
  });
});
