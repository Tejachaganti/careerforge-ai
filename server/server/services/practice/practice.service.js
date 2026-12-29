"use strict";

const {
  randomUUID,
} = require("crypto");

const PracticeAttempt =
  require("../../models/PracticeAttempt");
const { adaptivePracticeService, evaluateMidSessionAdjustment } = require("./adaptivePractice.service");
const { isSemanticDuplicate } = require("./practiceQuestionUniqueness");

const PRACTICE_TYPES = Object.freeze({
  TECHNICAL: "technical",
  APTITUDE: "aptitude",
  VERBAL: "verbal",
  LOGICAL_REASONING:
    "logical_reasoning",
  CODING: "coding",
});

const DIFFICULTIES = Object.freeze({
  EASY: "easy",
  MEDIUM: "medium",
  HARD: "hard",
});


function assertUserId(userId) {
  if (!userId) {
    throw new Error(
      "userId is required."
    );
  }
}


function normalizeType(type) {
  const value =
    String(type || "")
      .trim()
      .toLowerCase();

  if (
    !Object.values(
      PRACTICE_TYPES
    ).includes(value)
  ) {
    throw new Error(
      "Invalid practice type."
    );
  }

  return value;
}


function normalizeDifficulty(
  difficulty
) {
  const value =
    String(
      difficulty || "medium"
    )
      .trim()
      .toLowerCase();

  if (
    !Object.values(
      DIFFICULTIES
    ).includes(value)
  ) {
    throw new Error(
      "Invalid difficulty."
    );
  }

  return value;
}


function normalizeQuestions(
  questions
) {
  if (
    !Array.isArray(questions)
  ) {
    throw new TypeError(
      "questions must be an array."
    );
  }

  return questions.map(
    (question, index) => ({
      questionId:
        question.questionId ||
        `q_${index + 1}`,

      type:
        question.type,

      topic:
        question.topic || "",

      difficulty:
        question.difficulty ||
        "medium",

      question:
        question.question || "",

      options:
        Array.isArray(
          question.options
        )
          ? question.options
          : [],

      /*
       * The correct answer is stored
       * internally but should never
       * be returned to the client
       * before submission.
       */

      correctAnswer:
        question.correctAnswer ??
        null,

      explanation:
        question.explanation || "",

      optionExplanations:
        question.optionExplanations || {},

      concept:
        question.concept || question.skill || question.topic || "",

      explanation:
        question.explanation || "",

      codingLanguage:
        question.codingLanguage ||
        null,

      timeLimitSeconds:
        question.timeLimitSeconds ??
        null,
    })
  );
}


function calculateResult(
  questions,
  answers
) {
  const answerMap =
    new Map(
      answers.map(
        (answer) => [
          String(
            answer.questionId
          ),
          answer,
        ]
      )
    );

  let attempted = 0;
  let correct = 0;
  let totalTime = 0;

  const evaluatedAnswers =
    questions.map(
      (question) => {
        const submitted =
          answerMap.get(
            String(
              question.questionId
            )
          );

        if (!submitted) {
          return {
            questionId:
              question.questionId,

            answer: "",

            selectedOption: "",

            correct: false,

            score: 0,

            timeTakenSeconds:
              null,
          };
        }

        attempted += 1;

        const rawUserAnswer =
          submitted.selectedOption !== undefined && submitted.selectedOption !== null
            ? submitted.selectedOption
            : (submitted.answer !== undefined && submitted.answer !== null ? submitted.answer : "");

        const userAnswer =
          String(
            rawUserAnswer ?? ""
          )
            .trim()
            .toLowerCase();

        const expectedAnswer =
          String(
            question.correctAnswer ??
              ""
          )
            .trim()
            .toLowerCase();

        const isCorrect =
          Boolean(
            expectedAnswer &&
              userAnswer ===
                expectedAnswer
          );

        if (isCorrect) {
          correct += 1;
        }

        const time =
          Number(
            submitted.timeTakenSeconds
          );

        if (
          Number.isFinite(time) &&
          time >= 0
        ) {
          totalTime += time;
        }

        return {
          questionId:
            question.questionId,

          answer:
            String(
              rawUserAnswer ?? ""
            ),

          selectedOption:
            String(
              rawUserAnswer ?? ""
            ),

          correct:
            isCorrect,

          score:
            isCorrect ? 1 : 0,

          timeTakenSeconds:
            Number.isFinite(time)
              ? time
              : null,
        };
      }
    );

  const totalQuestions =
    questions.length;

  const accuracy =
    attempted > 0
      ? Math.round(
          (correct / attempted) *
            100
        )
      : 0;

  const score =
    totalQuestions > 0
      ? Math.round(
          (correct /
            totalQuestions) *
            100
        )
      : 0;

  return {
    evaluatedAnswers,
    totalQuestions,
    attemptedQuestions:
      attempted,
    correctAnswers:
      correct,
    score,
    accuracy,
    totalTimeSeconds:
      totalTime,
  };
}


class PracticeService {

  constructor({
    model =
      PracticeAttempt,
    adaptive = adaptivePracticeService,
    learningProgress = null,
    questionService = null,
  } = {}) {
    this.model = model;
    this.adaptive = adaptive;
    this.learningProgress = learningProgress;
    this.questionService = questionService;
  }


  async createSession({
    userId,
    type,
    topic = "",
    difficulty = "medium",
    questions = [],
    adaptiveMode = false,
    weakConceptsTargeted = [],
  }) {
    assertUserId(userId);

    const normalizedType =
      normalizeType(type);

    const normalizedDifficulty =
      normalizeDifficulty(
        difficulty
      );

    const normalizedQuestions =
      normalizeQuestions(
        questions
      ).map(
        (question) => ({
          ...question,

          type:
            normalizedType,

          difficulty:
            normalizedDifficulty,
        })
      );

    const sessionId =
      randomUUID();

    const session =
      await this.model.create({
        userId,

        sessionId,

        type:
          normalizedType,

        topic:
          String(topic || "")
            .trim(),

        difficulty:
          normalizedDifficulty,

        currentDifficulty:
          normalizedDifficulty,

        adaptiveMode:
          Boolean(adaptiveMode),

        weakConceptsTargeted:
          Array.isArray(weakConceptsTargeted) ? weakConceptsTargeted.slice(0, 8) : [],

        questions:
          normalizedQuestions,

        totalQuestions:
          normalizedQuestions.length,

        status:
          "created",
      });

    return this.sanitizeSession(
      session
    );
  }


  async submitAnswer({
    userId,
    sessionId,
    questionId,
    selectedOption,
    answer,
    timeTakenSeconds = null,
  }) {
    assertUserId(userId);

    if (!sessionId) {
      throw new Error("sessionId is required.");
    }
    if (!questionId) {
      throw new Error("questionId is required.");
    }

    const session = await this.model.findOne({
      userId,
      sessionId,
    });

    if (!session) {
      throw new Error("Practice session was not found.");
    }

    const questions = Array.isArray(session.questions) ? session.questions : [];
    const questionIndex = questions.findIndex((q) => String(q.questionId) === String(questionId));
    if (questionIndex === -1) {
      throw new Error("Question was not found in this practice session.");
    }

    const question = questions[questionIndex];
    const rawOpt = selectedOption !== undefined && selectedOption !== null ? selectedOption : answer;
    const cleanSelected = String(rawOpt ?? "").trim();
    if (!cleanSelected) {
      throw new Error("selectedOption is required.");
    }

    if (Array.isArray(question.options) && question.options.length > 0) {
      const isAllowed = question.options.some(
        (opt) => String(opt).trim().toLowerCase() === cleanSelected.toLowerCase()
      );
      if (!isAllowed) {
        throw new Error(`Invalid option selected: "${cleanSelected}" is not an option for question "${question.questionId}".`);
      }
    }

    const isCorrect =
      String(cleanSelected).toLowerCase() === String(question.correctAnswer || "").trim().toLowerCase();

    if (!Array.isArray(session.answers)) {
      session.answers = [];
    }

    const existingIdx = session.answers.findIndex((a) => String(a.questionId) === String(question.questionId));
    const answerRecord = {
      questionId: question.questionId,
      answer: cleanSelected,
      selectedOption: cleanSelected,
      correct: isCorrect,
      score: isCorrect ? 1 : 0,
      timeTakenSeconds: typeof timeTakenSeconds === "number" && timeTakenSeconds >= 0 ? timeTakenSeconds : null,
    };

    if (existingIdx >= 0) {
      session.answers[existingIdx] = answerRecord;
    } else {
      session.answers.push(answerRecord);
    }

    if (session.status === "created") {
      session.status = "in_progress";
    }

    const answeredEntries = session.answers.filter((a) => a && (a.selectedOption || a.answer));
    const answeredCount = answeredEntries.length;
    const correctCount = answeredEntries.filter((a) => Boolean(a.correct)).length;

    const currentDifficulty = session.currentDifficulty || session.difficulty || "medium";
    let historicalAdaptation = null;
    if (session.adaptiveMode && typeof this.adaptive?.analyze === "function") {
      try {
        historicalAdaptation = await this.adaptive.analyze({
          userId,
          topic: session.topic,
          requestedDifficulty: currentDifficulty,
        });
      } catch (_) {
        historicalAdaptation = null;
      }
    }

    const adjustment = session.adaptiveMode
      ? evaluateMidSessionAdjustment({
          historicalAdaptation,
          session,
          currentDifficulty,
        })
      : {
          shouldAdjust: false,
          fromDifficulty: currentDifficulty,
          toDifficulty: currentDifficulty,
          targetWeakConcepts: [],
          reason: "Standard practice mode preserves your configured session difficulty.",
        };

    // If difficulty adapts and an unanswered question follows, fetch 1 deduplicated targeted question
    let nextQuestionReplacement = null;
    const answeredSet = new Set(answeredEntries.map((a) => String(a.questionId)));
    const nextUnansweredIndex = questions.findIndex(
      (q, idx) => idx > questionIndex && !answeredSet.has(String(q.questionId))
    );

    if (session.adaptiveMode && adjustment.shouldAdjust && nextUnansweredIndex !== -1) {
      const qSvc = this.questionService || (() => {
        try {
          return require("./practiceQuestion.service").practiceQuestionService;
        } catch (_) {
          return null;
        }
      })();

      if (qSvc && typeof qSvc.generate === "function") {
        try {
          const generated = await qSvc.generate({
            userId,
            type: session.type,
            topic: session.topic,
            difficulty: adjustment.toDifficulty,
            count: 1,
            weakAreas: adjustment.targetWeakConcepts,
            extraExcludedIds: questions.map((q) => q.questionId),
            extraSeenQuestions: questions,
          });
          const candidate = generated?.questions?.[0];
          if (
            candidate &&
            !questions.some((q) => String(q.questionId) === String(candidate.questionId)) &&
            !isSemanticDuplicate(candidate, questions, { threshold: 0.70 }).isDuplicate
          ) {
            session.questions[nextUnansweredIndex] = {
              questionId: candidate.questionId,
              type: session.type,
              topic: candidate.topic || session.topic,
              difficulty: adjustment.toDifficulty,
              question: candidate.question,
              options: candidate.options || [],
              correctAnswer: candidate.correctAnswer ?? null,
              explanation: candidate.explanation || "",
              optionExplanations: candidate.optionExplanations || {},
              concept: candidate.concept || candidate.skill || candidate.topic || session.topic || "",
              codingLanguage: candidate.codingLanguage || null,
              timeLimitSeconds: candidate.timeLimitSeconds ?? null,
            };
            nextQuestionReplacement = session.questions[nextUnansweredIndex];
          }
        } catch (_) {
          // Safe fallback: retain existing pre-validated question in slot
        }
      }
    }

    session.currentDifficulty = adjustment.toDifficulty;
    if (session.adaptiveMode) {
      if (!Array.isArray(session.adaptiveHistory)) {
        session.adaptiveHistory = [];
      }
      session.adaptiveHistory.push({
        questionId: question.questionId,
        correct: isCorrect,
        concept: question.concept || question.skill || question.topic || session.topic || "",
        difficultyBefore: adjustment.fromDifficulty,
        difficultyAfter: adjustment.toDifficulty,
        difficultyChanged: Boolean(adjustment.shouldAdjust),
        reason: adjustment.reason,
      });
    }

    if (typeof session.save === "function") {
      await session.save();
    }

    return {
      sessionId: session.sessionId,
      questionId: question.questionId,
      selectedOption: cleanSelected,
      correct: isCorrect,
      correctAnswer: question.correctAnswer,
      concept: question.concept || question.skill || question.topic || session.topic || null,
      explanation: question.explanation || "No explanation available.",
      whyIncorrect: isCorrect
        ? null
        : (question.optionExplanations?.[cleanSelected] ||
            `“${cleanSelected}” does not match the answer key. Review the concept explanation below.`),
      optionExplanations: question.optionExplanations || {},
      sessionProgress: {
        answeredCount,
        correctCount,
        totalQuestions: session.totalQuestions || questions.length,
        currentDifficulty: adjustment.toDifficulty,
      },
      adaptationUpdate: {
        difficultyChanged: Boolean(adjustment.shouldAdjust),
        fromDifficulty: adjustment.fromDifficulty,
        toDifficulty: adjustment.toDifficulty,
        reason: adjustment.reason,
        targetWeakConcepts: adjustment.targetWeakConcepts,
        nextQuestionReplaced: Boolean(nextQuestionReplacement),
        nextQuestionIndex: nextUnansweredIndex >= 0 ? nextUnansweredIndex : null,
        nextQuestion: nextQuestionReplacement
          ? {
              questionId: nextQuestionReplacement.questionId,
              type: nextQuestionReplacement.type,
              topic: nextQuestionReplacement.topic,
              difficulty: nextQuestionReplacement.difficulty,
              question: nextQuestionReplacement.question,
              options: nextQuestionReplacement.options,
              concept: nextQuestionReplacement.concept || null,
              timeLimitSeconds: nextQuestionReplacement.timeLimitSeconds ?? null,
            }
          : null,
      },
    };
  }


  async submit({
    userId,
    sessionId,
    answers = [],
  }) {
    assertUserId(userId);

    if (!sessionId) {
      throw new Error(
        "sessionId is required."
      );
    }

    if (
      !Array.isArray(answers)
    ) {
      throw new TypeError(
        "answers must be an array."
      );
    }

    const session =
      await this.model.findOne({
        userId,
        sessionId,
      });

    if (!session) {
      throw new Error(
        "Practice session was not found."
      );
    }

    if (
      session.status ===
      "completed"
    ) {
      return this.getResult(
        userId,
        sessionId
      );
    }

    // Validate that submitted non-empty answers are valid options for the question
    const questionMap = new Map((session.questions || []).map((q) => [String(q.questionId), q]));
    for (const ans of answers) {
      if (!ans || !ans.questionId) continue;
      const q = questionMap.get(String(ans.questionId));
      if (q && Array.isArray(q.options) && q.options.length > 0) {
        const rawOpt = ans.selectedOption !== undefined && ans.selectedOption !== null ? ans.selectedOption : ans.answer;
        const cleanOpt = String(rawOpt ?? "").trim();
        if (cleanOpt) {
          const isAllowed = q.options.some((opt) => String(opt).trim().toLowerCase() === cleanOpt.toLowerCase());
          if (!isAllowed) {
            throw new Error(`Invalid option selected: "${cleanOpt}" is not an option for question "${q.questionId}".`);
          }
        }
      }
    }

    const result =
      calculateResult(
        session.questions,
        answers
      );

    session.answers =
      result.evaluatedAnswers;

    session.totalQuestions =
      result.totalQuestions;

    session.attemptedQuestions =
      result.attemptedQuestions;

    session.correctAnswers =
      result.correctAnswers;

    session.score =
      result.score;

    session.accuracy =
      result.accuracy;

    session.totalTimeSeconds =
      result.totalTimeSeconds;

    session.status =
      "completed";

    session.completedAt =
      new Date();

    await session.save();

    try {
      const isConnected = this.model?.db?.readyState === 1;
      if (isConnected && session.topic) {
        const learningProgress = this.learningProgress || require("../learning/learningProgress.service").learningProgressService;
        if (typeof learningProgress?.updateSkillProgress === "function") {
          await learningProgress.updateSkillProgress({
            userId,
            skill: session.topic,
            practiceScore: result.score,
            practiceCompleted: 1,
            practiceCompletedIncrement: 1,
          });
        }
      }
    } catch (_) {}

    return this.getResult(
      userId,
      sessionId
    );
  }


  async getResult(
    userId,
    sessionId
  ) {
    assertUserId(userId);

    const session =
      await this.model.findOne({
        userId,
        sessionId,
      });

    if (!session) {
      throw new Error(
        "Practice session was not found."
      );
    }

    const answersMap = new Map(
      (session.answers || []).map((ans) => [String(ans.questionId), ans])
    );

    const results = (session.questions || []).map((q) => {
      const ans = answersMap.get(String(q.questionId));
      const userSelected = ans?.selectedOption || ans?.answer || "";
      const isCorrect = Boolean(ans?.correct);

      return {
        questionId: q.questionId,
        question: q.question,
        topic: q.topic || session.topic || null,
        category: q.category || session.type || null,
        options: q.options || [],
        selectedOption: userSelected,
        answer: userSelected,
        correctAnswer: q.correctAnswer,
        correct: isCorrect,
        isCorrect,
        explanation: q.explanation || "No explanation available.",
        concept: q.concept || q.skill || q.topic || session.topic || null,
        whyIncorrect: isCorrect
          ? null
          : (q.optionExplanations?.[userSelected] || (userSelected
              ? `“${userSelected}” does not match the answer key. The explanation below shows the concept the correct answer must satisfy.`
              : "No answer was submitted. Review the explanation to learn the correct concept.")),
        optionExplanations: q.optionExplanations || {},
        timeTakenSeconds: ans?.timeTakenSeconds || null,
      };
    });

    const accuracy = session.accuracy ?? (session.totalQuestions > 0 ? Math.round((session.correctAnswers / session.totalQuestions) * 100) : 0);

    const adaptation = await this.adaptive.analyze({
      userId,
      topic: session.topic,
      requestedDifficulty: session.difficulty || "medium",
    });
    const recommendedDifficulty = adaptation.recommendedDifficulty;

    const strongAreas = [];
    const weakMap = new Map();
    for (const result of results) {
      if (result.isCorrect) continue;
      const concept = result.concept || session.topic || "Core concepts";
      const current = weakMap.get(concept) || { topic: concept, incorrectCount: 0 };
      current.incorrectCount += 1;
      weakMap.set(concept, current);
    }
    const weakAreas = [...weakMap.values()].sort((a, b) => b.incorrectCount - a.incorrectCount);
    if (adaptation.evidenceSufficient && adaptation.accuracy >= 85) {
      strongAreas.push(`${session.topic || "Core"} at ${session.difficulty} difficulty`);
    }

    const recommendations = [];
    if (weakAreas.length > 0) {
      recommendations.push(`Review ${weakAreas[0].topic} in the Learning Hub, then retry this topic at ${recommendedDifficulty} difficulty.`);
    } else if (adaptation.evidenceSufficient && adaptation.accuracy >= 85) {
      recommendations.push(`Try ${recommendedDifficulty} difficulty or apply ${session.topic || "this skill"} in Coding Platform practice.`);
    } else {
      recommendations.push(adaptation.reason);
    }

    return {
      sessionId: session.sessionId,
      type: session.type,
      topic: session.topic,
      difficulty: session.difficulty,
      totalQuestions: session.totalQuestions,
      attemptedQuestions: session.attemptedQuestions,
      correctAnswers: session.correctAnswers,
      score: session.score,
      accuracy,
      totalTimeSeconds: session.totalTimeSeconds,
      status: session.status,
      completedAt: session.completedAt,
      recommendedDifficulty,
      adaptation,
      strongAreas,
      weakAreas,
      recommendations,
      results,
      questions: session.questions.map((question) => ({
        questionId: question.questionId,
        type: question.type,
        topic: question.topic,
        difficulty: question.difficulty,
        question: question.question,
        options: question.options,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        concept: question.concept || question.skill || question.topic || "",
        optionExplanations: question.optionExplanations || {},
        codingLanguage: question.codingLanguage,
        timeLimitSeconds: question.timeLimitSeconds,
      })),
      answers: session.answers,
    };
  }


  async history(
    userId,
    {
      type,
      limit = 20,
    } = {}
  ) {
    assertUserId(userId);

    const filter = {
      userId,
    };

    if (type) {
      filter.type =
        normalizeType(type);
    }

    const safeLimit =
      Math.min(
        Math.max(
          Number(limit) || 20,
          1
        ),
        100
      );

    const sessions =
      await this.model
        .find(filter)
        .sort({
          createdAt: -1,
        })
        .limit(safeLimit)
        .lean();

    return sessions.map(
      (session) => ({
        sessionId:
          session.sessionId,

        type:
          session.type,

        topic:
          session.topic,

        difficulty:
          session.difficulty,

        totalQuestions:
          session.totalQuestions,

        attemptedQuestions:
          session.attemptedQuestions,

        correctAnswers:
          session.correctAnswers,

        score:
          session.score,

        accuracy:
          session.accuracy,

        totalTimeSeconds:
          session.totalTimeSeconds,

        status:
          session.status,

        createdAt:
          session.createdAt,

        completedAt:
          session.completedAt,
      })
    );
  }


  async getPerformance(
    userId,
    {
      type,
    } = {}
  ) {
    assertUserId(userId);

    const filter = {
      userId,

      status:
        "completed",
    };

    if (type) {
      filter.type =
        normalizeType(type);
    }

    const sessions =
      await this.model
        .find(filter)
        .sort({
          createdAt: -1,
        })
        .lean();

    if (!sessions.length) {
      return {
        available: false,

        sessions: 0,

        totalQuestions: 0,

        attemptedQuestions: 0,

        correctAnswers: 0,

        score: null,

        accuracy: null,

        totalTimeSeconds: 0,

        byType: {},
      };
    }

    const totalQuestions =
      sessions.reduce(
        (
          total,
          session
        ) =>
          total +
          session.totalQuestions,
        0
      );

    const attemptedQuestions =
      sessions.reduce(
        (
          total,
          session
        ) =>
          total +
          session.attemptedQuestions,
        0
      );

    const correctAnswers =
      sessions.reduce(
        (
          total,
          session
        ) =>
          total +
          session.correctAnswers,
        0
      );

    const totalTimeSeconds =
      sessions.reduce(
        (
          total,
          session
        ) =>
          total +
          session.totalTimeSeconds,
        0
      );

    const byType = {};

    for (
      const typeName of
        Object.values(
          PRACTICE_TYPES
        )
    ) {
      const matching =
        sessions.filter(
          (session) =>
            session.type ===
            typeName
        );

      if (!matching.length) {
        continue;
      }

      const questions =
        matching.reduce(
          (
            total,
            session
          ) =>
            total +
            session.totalQuestions,
          0
        );

      const attempted =
        matching.reduce(
          (
            total,
            session
          ) =>
            total +
            session.attemptedQuestions,
          0
        );

      const correct =
        matching.reduce(
          (
            total,
            session
          ) =>
            total +
            session.correctAnswers,
          0
        );

      byType[typeName] = {
        sessions:
          matching.length,

        totalQuestions:
          questions,

        attemptedQuestions:
          attempted,

        correctAnswers:
          correct,

        score:
          questions > 0
            ? Math.round(
                (correct /
                  questions) *
                  100
              )
            : 0,

        accuracy:
          attempted > 0
            ? Math.round(
                (correct /
                  attempted) *
                  100
              )
            : 0,
      };
    }

    return {
      available: true,

      sessions:
        sessions.length,

      totalQuestions,

      attemptedQuestions,

      correctAnswers,

      score:
        totalQuestions > 0
          ? Math.round(
              (correctAnswers /
                totalQuestions) *
                100
            )
          : 0,

      accuracy:
        attemptedQuestions > 0
          ? Math.round(
              (correctAnswers /
                attemptedQuestions) *
                100
            )
          : 0,

      totalTimeSeconds,

      byType,
    };
  }


  sanitizeSession(
    session
  ) {
    return {
      sessionId:
        session.sessionId,

      type:
        session.type,

      topic:
        session.topic,

      difficulty:
        session.difficulty,

      totalQuestions:
        session.totalQuestions,

      status:
        session.status,

      adaptiveMode:
        Boolean(session.adaptiveMode),

      currentDifficulty:
        session.currentDifficulty || session.difficulty,

      weakConceptsTargeted:
        Array.isArray(session.weakConceptsTargeted) ? session.weakConceptsTargeted : [],

      questions:
        session.questions.map(
          (question) => ({
            questionId:
              question.questionId,

            type:
              question.type,

            topic:
              question.topic,

            difficulty:
              question.difficulty,

            question:
              question.question,

            options:
              question.options,

            concept:
              question.concept || question.skill || question.topic || null,

            codingLanguage:
              question.codingLanguage,

            timeLimitSeconds:
              question.timeLimitSeconds,
          })
        ),
    };
  }
}


module.exports = {
  PRACTICE_TYPES,

  DIFFICULTIES,

  PracticeService,

  calculateResult,

  practiceService:
    new PracticeService(),
};
