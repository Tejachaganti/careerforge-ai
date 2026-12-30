"use strict";

const { randomUUID } = require("crypto");

const InterviewAttempt =
  require("../../models/InterviewAttempt");
const InterviewQuestionAttempt =
  require("../../models/InterviewQuestionAttempt");
const InterviewSkillMastery =
  require("../../models/InterviewSkillMastery");
const {
  computeInterviewQuestionHash,
  normalizeQuestionForHash,
} = require("./interviewQuestionUniqueness.service");

const INTERVIEW_TYPES = Object.freeze({
  TECHNICAL: "technical",
  BEHAVIORAL: "behavioral",
  HR: "hr",
  CODING: "coding",
  ROLE_SPECIFIC: "role_specific",
  MIXED: "mixed",
});

const DIFFICULTIES = Object.freeze({
  EASY: "easy",
  MEDIUM: "medium",
  HARD: "hard",
});

const STATUSES = Object.freeze({
  CREATED: "created",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
  ABANDONED: "abandoned",
});


function assertUserId(userId) {
  if (!userId) {
    throw new Error("userId is required.");
  }
}


function normalizeType(type) {
  const value =
    String(type || "")
      .trim()
      .toLowerCase();

  if (
    !Object.values(INTERVIEW_TYPES).includes(value)
  ) {
    throw new Error("Invalid interview type.");
  }

  return value;
}


function normalizeDifficulty(difficulty) {
  const value =
    String(difficulty || "medium")
      .trim()
      .toLowerCase();

  if (
    !Object.values(DIFFICULTIES).includes(value)
  ) {
    throw new Error("Invalid difficulty.");
  }

  return value;
}


function normalizeQuestions(questions) {
  if (!Array.isArray(questions)) {
    throw new TypeError(
      "questions must be an array."
    );
  }

  return questions.map((question, index) => ({
    questionId:
      question.questionId ||
      `q_${index + 1}`,

    question:
      String(question.question || "").trim(),

    category:
      question.category ||
      "general",

    difficulty:
      ["easy", "medium", "hard"].includes(String(question.difficulty || "").toLowerCase())
        ? String(question.difficulty).toLowerCase()
        : "medium",

    expectedTopics:
      Array.isArray(question.expectedTopics)
        ? question.expectedTopics
        : [],

    skillTags:
      Array.isArray(question.skillTags)
        ? question.skillTags
        : Array.isArray(question.expectedTopics)
        ? question.expectedTopics.slice(0, 3)
        : [],

    conceptTag:
      String(
        question.conceptTag ||
          (Array.isArray(question.expectedTopics) && question.expectedTopics[0]) ||
          question.category ||
          ""
      ).trim(),

    learningObjective:
      String(question.learningObjective || "").trim(),

    questionHash:
      question.questionHash ||
      computeInterviewQuestionHash(question.question),

    adaptiveReason:
      String(question.adaptiveReason || "").trim(),

    generationSource:
      String(question.generationSource || "curated_fallback").trim(),

    timeLimitSeconds:
      question.timeLimitSeconds ?? null,

    isReview:
      Boolean(question.isReview),
  }));
}


function normalizeAnswers(answers) {
  if (!Array.isArray(answers)) {
    throw new TypeError(
      "answers must be an array."
    );
  }

  return answers.map((answer) => ({
    questionId:
      String(answer.questionId || ""),

    answer:
      String(answer.answer || "").trim(),

    timeTakenSeconds:
      Number.isFinite(
        Number(answer.timeTakenSeconds)
      )
        ? Number(answer.timeTakenSeconds)
        : null,

    answered:
      Boolean(
        String(answer.answer || "").trim()
      ),
  }));
}


function isModelReady(model) {
  if (!model) return false;
  if (!model.db) return true;
  return model.db.readyState === 1;
}

class InterviewService {
  constructor({
    model = InterviewAttempt,
    questionAttemptModel = InterviewQuestionAttempt,
    skillMasteryModel = InterviewSkillMastery,
  } = {}) {
    this.model = model;
    this.questionAttemptModel = questionAttemptModel;
    this.skillMasteryModel = skillMasteryModel;
  }


  /*
  |--------------------------------------------------------------------------
  | Create Interview Session
  |--------------------------------------------------------------------------
  */

  async createSession({
    userId,
    type,
    targetRole = "",
    company = "",
    difficulty = "medium",
    experienceLevel = "mid",
    specialization = "",
    useResume = false,
    resumeContextUsed = false,
    adaptiveEnabled = true,
    generationSource = "curated_fallback",
    questions = [],
    jobId = "",
  }) {
    assertUserId(userId);

    const normalizedType =
      normalizeType(type);

    const normalizedDifficulty =
      normalizeDifficulty(difficulty);

    const normalizedQuestions =
      normalizeQuestions(
        questions
      ).map((question) => ({
        ...question,

        difficulty:
          ["easy", "medium", "hard"].includes(question.difficulty)
            ? question.difficulty
            : normalizedDifficulty,
      }));

    const sessionId =
      randomUUID();

    const session =
      await this.model.create({
        userId,

        sessionId,

        jobId:
          String(jobId || "").trim(),

        type:
          normalizedType,

        targetRole:
          String(targetRole || "").trim(),

        company:
          String(company || "").trim(),

        difficulty:
          normalizedDifficulty,

        experienceLevel:
          String(experienceLevel || "mid").trim(),

        specialization:
          String(specialization || "").trim(),

        useResume:
          Boolean(useResume),

        resumeContextUsed:
          Boolean(resumeContextUsed),

        adaptiveEnabled:
          adaptiveEnabled !== false,

        generationSource:
          String(generationSource || "curated_fallback").trim(),

        questions:
          normalizedQuestions,

        totalQuestions:
          normalizedQuestions.length,

        status:
          STATUSES.CREATED,
      });

    if (this.questionAttemptModel && typeof this.questionAttemptModel.insertMany === "function" && isModelReady(this.questionAttemptModel)) {
      try {
        await this.questionAttemptModel.insertMany(
          normalizedQuestions.map((q) => ({
            userId,
            interviewSessionId: sessionId,
            questionId: q.questionId,
            interviewType: normalizedType,
            targetRole: String(targetRole || "").trim(),
            difficulty: q.difficulty || normalizedDifficulty,
            questionText: q.question,
            normalizedText: normalizeQuestionForHash(q.question),
            normalizedHash: q.questionHash || computeInterviewQuestionHash(q.question),
            category: q.category,
            conceptTag: q.conceptTag || "",
            learningObjective: q.learningObjective || "",
            skillTags: q.skillTags || [],
            generationSource: q.generationSource || generationSource,
            isReview: Boolean(q.isReview),
            answered: false,
            attemptedAt: new Date(),
          }))
        );
      } catch (_) {
        // Safe fallback
      }
    }

    return this.sanitizeSession(
      session
    );
  }

  async getAttemptedQuestionSignatures(userId) {
    if (!userId) return [];
    try {
      if (!isModelReady(this.model)) return [];
      const fromAttempts = await this.model
        .find({ userId })
        .select("questions.questionId questions.question questions.questionHash questions.category questions.conceptTag questions.learningObjective")
        .lean();
      const sessionQs = (fromAttempts || []).flatMap((a) =>
        (a.questions || []).map((q) => ({
          questionId: q.questionId,
          questionText: q.question,
          normalizedText: normalizeQuestionForHash(q.question),
          normalizedHash: q.questionHash || computeInterviewQuestionHash(q.question),
          category: q.category,
          conceptTag: q.conceptTag,
          learningObjective: q.learningObjective,
        }))
      );
      let qaDocs = [];
      if (
        this.questionAttemptModel &&
        typeof this.questionAttemptModel.find === "function" &&
        isModelReady(this.questionAttemptModel)
      ) {
        const res = await this.questionAttemptModel
          .find({ userId })
          .select?.("questionId questionText normalizedText normalizedHash category conceptTag learningObjective score")
          ?.lean?.()
          .catch(() => []);
        if (Array.isArray(res)) qaDocs = res;
      }
      return [...qaDocs, ...sessionQs];
    } catch (_) {
      return [];
    }
  }

  async getAttemptedQuestionIds(userId) {
    if (!userId) return [];
    try {
      if (!isModelReady(this.model)) return [];
      const fromAttempts = await this.model.find({ userId }).select("questions.questionId").lean();
      const historicalIds = (fromAttempts || []).flatMap((a) => (a.questions || []).map((q) => q.questionId)).filter(Boolean);
      let fromQuestionAttempts = [];
      if (this.questionAttemptModel && typeof this.questionAttemptModel.find === "function" && isModelReady(this.questionAttemptModel)) {
        fromQuestionAttempts = await this.questionAttemptModel.find({ userId }).distinct("questionId");
      }
      return [...new Set([...historicalIds, ...(fromQuestionAttempts || []).map(String)])];
    } catch (_) {
      return [];
    }
  }

  async calculateAdaptiveDifficulty(userId, fallback = "medium") {
    if (!userId) return fallback;
    try {
      const recent = await this.model
        .find({ userId, status: STATUSES.COMPLETED })
        .sort({ completedAt: -1, createdAt: -1 })
        .limit(3)
        .lean();
      if (!recent.length) return fallback;
      const scores = recent
        .map((s) => s.evaluation?.overallScore)
        .filter((sc) => Number.isFinite(sc));
      if (!scores.length) return fallback;
      const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
      if (avg >= 80) return "hard";
      if (avg < 60) return "easy";
      return "medium";
    } catch (_) {
      return fallback;
    }
  }

  async getActiveSession(userId) {
    assertUserId(userId);
    if (!isModelReady(this.model)) return null;

    let query = this.model.findOne({
      userId,
      status: { $in: [STATUSES.CREATED, STATUSES.IN_PROGRESS] },
    });
    if (query && typeof query.sort === "function") {
      query = query.sort({ createdAt: -1 });
    }
    const session = await query;

    if (!session) return null;
    return this.formatResult(session);
  }

  async addFollowUpQuestion(userId, sessionId, originalQuestionId, followUpQuestion) {
    assertUserId(userId);
    const session = await this.model.findOne({ userId, sessionId });
    if (!session) {
      throw new Error("Interview session was not found.");
    }
    if (session.status === STATUSES.COMPLETED || session.status === STATUSES.ABANDONED) {
      throw new Error("Cannot add follow-up to an inactive session.");
    }

    const followUp = {
      questionId: followUpQuestion.questionId || `q_fu_${randomUUID().slice(0, 8)}`,
      question: String(followUpQuestion.question || "").trim(),
      category: "follow_up",
      difficulty: followUpQuestion.difficulty || session.difficulty || "medium",
      originalQuestionId: String(originalQuestionId || ""),
      timeLimitSeconds: followUpQuestion.timeLimitSeconds || 120,
    };

    if (!Array.isArray(session.followUpQuestions)) {
      session.followUpQuestions = [];
    }
    session.followUpQuestions.push(followUp);
    await session.save();

    return followUp;
  }


  /*
  |--------------------------------------------------------------------------
  | Start Interview
  |--------------------------------------------------------------------------
  */

  async startSession(
    userId,
    sessionId
  ) {
    assertUserId(userId);

    if (!sessionId) {
      throw new Error(
        "sessionId is required."
      );
    }

    const session =
      await this.model.findOne({
        userId,
        sessionId,
      });

    if (!session) {
      throw new Error(
        "Interview session was not found."
      );
    }

    if (
      session.status ===
      STATUSES.COMPLETED
    ) {
      return this.getResult(
        userId,
        sessionId
      );
    }

    if (
      session.status ===
      STATUSES.ABANDONED
    ) {
      throw new Error(
        "This interview session has been abandoned."
      );
    }

    session.status =
      STATUSES.IN_PROGRESS;

    await session.save();

    return this.sanitizeSession(
      session
    );
  }


  /*
  |--------------------------------------------------------------------------
  | Submit Interview Answers
  |--------------------------------------------------------------------------
  */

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

    const normalizedAnswers =
      normalizeAnswers(
        answers
      );

    const session =
      await this.model.findOne({
        userId,
        sessionId,
      });

    if (!session) {
      throw new Error(
        "Interview session was not found."
      );
    }

    if (
      session.status ===
      STATUSES.COMPLETED
    ) {
      return this.getResult(
        userId,
        sessionId
      );
    }

    if (
      session.status ===
      STATUSES.ABANDONED
    ) {
      throw new Error(
        "This interview session has been abandoned."
      );
    }

    session.answers =
      normalizedAnswers;

    session.answeredQuestions =
      normalizedAnswers.filter(
        (answer) =>
          answer.answered
      ).length;

    session.totalTimeSeconds =
      normalizedAnswers.reduce(
        (total, answer) =>
          total +
          (
            Number.isFinite(
              answer.timeTakenSeconds
            )
              ? answer.timeTakenSeconds
              : 0
          ),
        0
      );

    session.status =
      STATUSES.IN_PROGRESS;

    await session.save();

    if (this.questionAttemptModel && typeof this.questionAttemptModel.updateOne === "function") {
      try {
        for (const answer of normalizedAnswers) {
          await this.questionAttemptModel.updateOne(
            { userId, interviewSessionId: sessionId, questionId: answer.questionId },
            {
              $set: {
                answered: answer.answered,
                answer: answer.answer,
                timeTakenSeconds: answer.timeTakenSeconds,
              },
            }
          );
        }
      } catch (_) {}
    }

    return this.getResult(
      userId,
      sessionId
    );
  }


  /*
  |--------------------------------------------------------------------------
  | Complete Interview
  |--------------------------------------------------------------------------
  */

  async completeSession({
    userId,
    sessionId,
    answers,
    evaluation = {},
  }) {
    assertUserId(userId);

    if (!sessionId) {
      throw new Error(
        "sessionId is required."
      );
    }

    const session =
      await this.model.findOne({
        userId,
        sessionId,
      });

    if (!session) {
      throw new Error(
        "Interview session was not found."
      );
    }

    if (
      session.status ===
      STATUSES.COMPLETED
    ) {
      return this.getResult(
        userId,
        sessionId
      );
    }

    if (answers !== undefined) {
      session.answers =
        normalizeAnswers(
          answers
        );
    }

    const answered =
      session.answers.filter(
        (answer) =>
          answer.answered
      ).length;

    session.answeredQuestions =
      answered;

    session.totalTimeSeconds =
      session.answers.reduce(
        (total, answer) =>
          total +
          (
            Number.isFinite(
              answer.timeTakenSeconds
            )
              ? answer.timeTakenSeconds
              : 0
          ),
        0
      );

    session.evaluation = {
      technicalScore:
        evaluation.technicalScore ??
        null,

      communicationScore:
        evaluation.communicationScore ??
        null,

      confidenceScore:
        evaluation.confidenceScore ??
        null,

      relevanceScore:
        evaluation.relevanceScore ??
        null,

      problemSolvingScore:
        evaluation.problemSolvingScore ??
        null,

      technicalCorrectnessScore:
        evaluation.technicalCorrectnessScore ??
        evaluation.technicalScore ??
        null,

      conceptualUnderstandingScore:
        evaluation.conceptualUnderstandingScore ??
        null,

      communicationClarityScore:
        evaluation.communicationClarityScore ??
        evaluation.communicationScore ??
        null,

      explanationQualityScore:
        evaluation.explanationQualityScore ??
        null,

      overallScore:
        evaluation.overallScore ??
        null,

      summary:
        evaluation.summary || "",

      strengths:
        Array.isArray(evaluation.strengths)
          ? evaluation.strengths
          : [],

      weakAreas:
        Array.isArray(evaluation.weakAreas)
          ? evaluation.weakAreas
          : [],

      strongestAreas:
        Array.isArray(evaluation.strongestAreas)
          ? evaluation.strongestAreas
          : [],

      weakestAreas:
        Array.isArray(evaluation.weakestAreas)
          ? evaluation.weakestAreas
          : [],

      repeatedMistakes:
        Array.isArray(evaluation.repeatedMistakes)
          ? evaluation.repeatedMistakes
          : [],

      missingConcepts:
        Array.isArray(evaluation.missingConcepts)
          ? evaluation.missingConcepts
          : [],

      improvedSampleAnswers:
        Array.isArray(evaluation.improvedSampleAnswers)
          ? evaluation.improvedSampleAnswers
          : [],

      categoryScores:
        evaluation.categoryScores && typeof evaluation.categoryScores === "object"
          ? evaluation.categoryScores
          : {},

      recommendedNextInterview:
        evaluation.recommendedNextInterview || null,

      evaluationMetadata:
        evaluation.evaluationMetadata || {
          evaluationSource: "deterministic_fallback",
          isAiEstimate: false,
          audioVoiceAnalyzed: false,
          clarityBasis: "written_structure_and_completeness",
        },

      recommendations:
        Array.isArray(
          evaluation.recommendations
        )
          ? evaluation.recommendations
          : [],

      questionReviews:
        Array.isArray(
          evaluation.questionReviews
        )
          ? evaluation.questionReviews
          : [],

      communicationMetrics:
        evaluation.communicationMetrics || {
          fillerWords: [],
          fillerWordCount: 0,
          fluencyScore: null,
          clarityScore: null,
        },
    };

    if (evaluation.recommendedNextInterview) {
      session.recommendedNextInterview = evaluation.recommendedNextInterview;
    }

    session.status =
      STATUSES.COMPLETED;

    session.completedAt =
      new Date();

    await session.save();

    if (this.questionAttemptModel && typeof this.questionAttemptModel.updateOne === "function" && isModelReady(this.questionAttemptModel)) {
      try {
        const reviewMap = new Map((evaluation.questionReviews || []).map((r) => [String(r.questionId), r]));
        for (const ans of session.answers) {
          const rev = reviewMap.get(String(ans.questionId));
          await this.questionAttemptModel.updateOne(
            { userId, interviewSessionId: sessionId, questionId: ans.questionId },
            {
              $set: {
                answered: Boolean(ans.answered),
                answer: ans.answer,
                timeTakenSeconds: ans.timeTakenSeconds,
                score: rev?.score ?? null,
                feedback: rev?.improvementSuggestion || rev?.whatWasGood || "",
                strengths: Array.isArray(rev?.strengths) ? rev.strengths : [],
                weaknesses: Array.isArray(rev?.weaknesses) ? rev.weaknesses : [],
                missingConcepts: Array.isArray(rev?.missingConcepts) ? rev.missingConcepts : [],
                improvedAnswer: rev?.suggestedImprovedAnswer || rev?.idealAnswerOutline || "",
                learningRecommendations: Array.isArray(rev?.learningRecommendations)
                  ? rev.learningRecommendations
                  : [],
              },
            }
          );
        }
      } catch (_) {}
    }

    await this.updateSkillMasteryFromReviews(
      userId,
      session,
      evaluation.questionReviews || []
    );

    return this.getResult(
      userId,
      sessionId
    );
  }

  async updateSkillMasteryFromReviews(userId, session, questionReviews = []) {
    if (
      !userId ||
      !this.skillMasteryModel ||
      typeof this.skillMasteryModel.findOneAndUpdate !== "function" ||
      !isModelReady(this.skillMasteryModel)
    ) {
      return;
    }

    const reviewMap = new Map(
      (questionReviews || []).map((r) => [String(r.questionId), r])
    );

    try {
      for (const q of session.questions || []) {
        const rev = reviewMap.get(String(q.questionId));
        if (!rev || !Number.isFinite(Number(rev.score))) continue;

        const score = Math.max(0, Math.min(100, Math.round(Number(rev.score))));
        const skills = Array.from(
          new Set(
            [
              q.conceptTag,
              ...(Array.isArray(q.skillTags) ? q.skillTags : []),
              ...(Array.isArray(q.expectedTopics) ? q.expectedTopics.slice(0, 2) : []),
            ]
              .map((s) => String(s || "").trim())
              .filter(Boolean)
          )
        ).slice(0, 4);

        for (const rawSkill of skills) {
          const normalizedSkill = rawSkill.toLowerCase();
          const existing = await this.skillMasteryModel
            .findOne({ userId, normalizedSkill })
            .lean()
            .catch(() => null);

          const prevHistory = Array.isArray(existing?.scoreHistory)
            ? existing.scoreHistory
            : [];
          const nextHistory = [
            ...prevHistory,
            {
              score,
              sessionId: session.sessionId,
              questionId: q.questionId,
              difficulty: q.difficulty || "medium",
              recordedAt: new Date(),
            },
          ].slice(-12);

          const masteryScore = Math.round(
            nextHistory.reduce((sum, entry) => sum + entry.score, 0) / nextHistory.length
          );
          const exposureCount = (existing?.exposureCount || 0) + 1;
          const attemptCount = (existing?.attemptCount || 0) + 1;
          const strongAttemptCount =
            (existing?.strongAttemptCount || 0) + (score >= 78 ? 1 : 0);
          const weakAttemptCount =
            (existing?.weakAttemptCount || 0) + (score < 65 ? 1 : 0);

          let status = "developing";
          if (strongAttemptCount >= 2 && masteryScore >= 82) {
            status = "mastered";
          } else if (masteryScore >= 72) {
            status = "proficient";
          } else if (masteryScore < 60 || weakAttemptCount >= 2) {
            status = "weak";
          }

          const mistakes = Array.from(
            new Set([
              ...(existing?.repeatedMistakes || []),
              ...(score < 70 && Array.isArray(rev.missingConcepts)
                ? rev.missingConcepts
                : []),
            ])
          ).slice(-6);

          await this.skillMasteryModel.findOneAndUpdate(
            { userId, normalizedSkill },
            {
              $set: {
                skill: rawSkill,
                normalizedSkill,
                category: q.category || session.type || "technical",
                exposureCount,
                attemptCount,
                strongAttemptCount,
                weakAttemptCount,
                masteryScore,
                lastScore: score,
                status,
                repeatedMistakes: mistakes,
                scoreHistory: nextHistory,
                recommendedAction:
                  (rev.learningRecommendations && rev.learningRecommendations[0]) ||
                  rev.improvementSuggestion ||
                  "",
                lastTestedAt: new Date(),
              },
            },
            { upsert: true, new: true }
          );
        }
      }
    } catch (_) {
      // Non-blocking mastery update fallback
    }
  }

  async replaceOrAppendNextQuestion({
    userId,
    sessionId,
    afterIndex,
    nextQuestion,
  }) {
    assertUserId(userId);
    if (!nextQuestion || !nextQuestion.question) return null;

    const session = await this.model.findOne({ userId, sessionId });
    if (
      !session ||
      session.status === STATUSES.COMPLETED ||
      session.status === STATUSES.ABANDONED
    ) {
      return null;
    }

    const normalizedNext = normalizeQuestions([nextQuestion])[0];
    const targetSlot = Number(afterIndex) + 1;

    if (
      Number.isFinite(targetSlot) &&
      targetSlot >= 0 &&
      targetSlot < session.questions.length
    ) {
      // Replace upcoming unanswered slot cleanly within session bounds
      const alreadyAnsweredIds = new Set(
        (session.answers || [])
          .filter((a) => a.answered)
          .map((a) => String(a.questionId))
      );
      const slotQuestion = session.questions[targetSlot];
      if (!alreadyAnsweredIds.has(String(slotQuestion?.questionId))) {
        session.questions[targetSlot] = normalizedNext;
      }
    } else if (session.questions.length < 10) {
      session.questions.push(normalizedNext);
      session.totalQuestions = session.questions.length;
    } else {
      return null;
    }

    await session.save();

    if (
      this.questionAttemptModel &&
      typeof this.questionAttemptModel.findOneAndUpdate === "function" &&
      isModelReady(this.questionAttemptModel)
    ) {
      try {
        await this.questionAttemptModel.findOneAndUpdate(
          {
            userId,
            interviewSessionId: sessionId,
            questionId: normalizedNext.questionId,
          },
          {
            $setOnInsert: {
              userId,
              interviewSessionId: sessionId,
              questionId: normalizedNext.questionId,
              interviewType: session.type,
              targetRole: session.targetRole || "",
              difficulty: normalizedNext.difficulty || session.difficulty,
              questionText: normalizedNext.question,
              normalizedText: normalizeQuestionForHash(normalizedNext.question),
              normalizedHash:
                normalizedNext.questionHash ||
                computeInterviewQuestionHash(normalizedNext.question),
              category: normalizedNext.category,
              conceptTag: normalizedNext.conceptTag || "",
              learningObjective: normalizedNext.learningObjective || "",
              skillTags: normalizedNext.skillTags || [],
              generationSource: normalizedNext.generationSource || "curated_fallback",
              answered: false,
              attemptedAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (_) {}
    }

    return normalizedNext;
  }


  /*
  |--------------------------------------------------------------------------
  | Get Session
  |--------------------------------------------------------------------------
  */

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
        "Interview session was not found."
      );
    }

    return this.formatResult(
      session
    );
  }


  /*
  |--------------------------------------------------------------------------
  | Interview History
  |--------------------------------------------------------------------------
  */

  async history(
    userId,
    {
      type,
      targetRole,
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

    if (targetRole) {
      filter.targetRole =
        String(targetRole).trim();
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

        targetRole:
          session.targetRole,

        company:
          session.company,

        difficulty:
          session.difficulty,

        totalQuestions:
          session.totalQuestions,

        answeredQuestions:
          session.answeredQuestions,

        overallScore:
          session.evaluation?.overallScore ??
          null,

        weakAreas:
          session.evaluation?.weakAreas ||
          [],

        status:
          session.status,

        createdAt:
          session.createdAt,

        completedAt:
          session.completedAt,
      })
    );
  }


  /*
  |--------------------------------------------------------------------------
  | Interview Performance
  |--------------------------------------------------------------------------
  */

  async getPerformance(
    userId,
    {
      type,
      targetRole,
    } = {}
  ) {
    assertUserId(userId);

    const filter = {
      userId,
      status:
        STATUSES.COMPLETED,
    };

    if (type) {
      filter.type =
        normalizeType(type);
    }

    if (targetRole) {
      filter.targetRole =
        String(targetRole).trim();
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

        overallScore: null,

        byType: {},

        strengths: [],

        weakAreas: [],

        recommendations: [],
      };
    }

    const scores =
      sessions
        .map(
          (session) =>
            session.evaluation
              ?.overallScore
        )
        .filter(
          (score) =>
            Number.isFinite(score)
        );

    const overallScore =
      scores.length
        ? Math.round(
            scores.reduce(
              (sum, score) =>
                sum + score,
              0
            ) /
              scores.length
          )
        : null;


    /*
    |--------------------------------------------------------------------------
    | Performance by Interview Type
    |--------------------------------------------------------------------------
    */

    const byType = {};

    for (
      const typeName of
        Object.values(
          INTERVIEW_TYPES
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

      const typeScores =
        matching
          .map(
            (session) =>
              session.evaluation
                ?.overallScore
          )
          .filter(
            (score) =>
              Number.isFinite(score)
          );

      byType[typeName] = {
        sessions:
          matching.length,

        score:
          typeScores.length
            ? Math.round(
                typeScores.reduce(
                  (sum, score) =>
                    sum + score,
                  0
                ) /
                  typeScores.length
              )
            : null,
      };
    }


    /*
    |--------------------------------------------------------------------------
    | Aggregate Strengths / Weak Areas
    |--------------------------------------------------------------------------
    */

    const strengths = [
      ...new Set(
        sessions.flatMap(
          (session) =>
            Array.isArray(
              session.evaluation
                ?.strengths
            )
              ? session.evaluation
                  .strengths
              : []
        )
      ),
    ].slice(0, 10);

    const weakAreas = [
      ...new Set(
        sessions.flatMap(
          (session) =>
            Array.isArray(
              session.evaluation
                ?.weakAreas
            )
              ? session.evaluation
                  .weakAreas
              : []
        )
      ),
    ].slice(0, 10);

    const recommendations = [
      ...new Set(
        sessions.flatMap(
          (session) =>
            Array.isArray(
              session.evaluation
                ?.recommendations
            )
              ? session.evaluation
                  .recommendations
              : []
        )
      ),
    ].slice(0, 10);


    return {
      available: true,

      sessions:
        sessions.length,

      overallScore,

      byType,

      strengths,

      weakAreas,

      recommendations,
    };
  }


  /*
  |--------------------------------------------------------------------------
  | Abandon Interview
  |--------------------------------------------------------------------------
  */

  async abandon(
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
        "Interview session was not found."
      );
    }

    if (
      session.status ===
      STATUSES.COMPLETED
    ) {
      return this.getResult(
        userId,
        sessionId
      );
    }

    session.status =
      STATUSES.ABANDONED;

    await session.save();

    return {
      sessionId:
        session.sessionId,

      status:
        session.status,
    };
  }


  /*
  |--------------------------------------------------------------------------
  | Client-safe Session
  |--------------------------------------------------------------------------
  */

  sanitizeSession(
    session
  ) {
    return {
      sessionId:
        session.sessionId,

      jobId:
        session.jobId || "",

      type:
        session.type,

      targetRole:
        session.targetRole,

      company:
        session.company,

      difficulty:
        session.difficulty,

      experienceLevel:
        session.experienceLevel || "mid",

      specialization:
        session.specialization || "",

      useResume:
        Boolean(session.useResume),

      resumeContextUsed:
        Boolean(session.resumeContextUsed),

      adaptiveEnabled:
        session.adaptiveEnabled !== false,

      generationSource:
        session.generationSource || "curated_fallback",

      totalQuestions:
        session.totalQuestions,

      answeredQuestions:
        session.answeredQuestions,

      status:
        session.status,

      followUpQuestions:
        Array.isArray(session.followUpQuestions) ? session.followUpQuestions : [],

      questions:
        session.questions.map(
          (question) => ({
            questionId:
              question.questionId,

            question:
              question.question,

            category:
              question.category,

            difficulty:
              question.difficulty,

            expectedTopics:
              question.expectedTopics,

            skillTags:
              question.skillTags || [],

            conceptTag:
              question.conceptTag || "",

            learningObjective:
              question.learningObjective || "",

            adaptiveReason:
              question.adaptiveReason || "",

            generationSource:
              question.generationSource || "curated_fallback",

            timeLimitSeconds:
              question.timeLimitSeconds,

            isReview:
              Boolean(question.isReview),
          })
        ),
    };
  }


  /*
  |--------------------------------------------------------------------------
  | Result Formatter
  |--------------------------------------------------------------------------
  */

  formatResult(
    session
  ) {
    let recommendedDifficulty = "medium";
    const overallScore = session.evaluation?.overallScore;
    if (typeof overallScore === "number") {
      if (overallScore >= 80) {
        recommendedDifficulty = session.difficulty === "easy" ? "medium" : "hard";
      } else if (overallScore < 60) {
        recommendedDifficulty = "easy";
      } else {
        recommendedDifficulty = session.difficulty || "medium";
      }
    }

    const weakAreas = Array.isArray(session.evaluation?.weakAreas) ? session.evaluation.weakAreas : [];
    const nextBestAction = weakAreas.length > 0
      ? {
          title: `Practice ${weakAreas[0]}`,
          action: `Focus on ${weakAreas[0]} in the Learning Hub and practice targeted interview questions.`,
          targetRole: session.targetRole,
        }
      : {
          title: "Continue Interview Practice",
          action: "Maintain and elevate your score with an adaptive technical simulation.",
          targetRole: session.targetRole,
        };

    return {
      sessionId:
        session.sessionId,

      jobId:
        session.jobId || "",

      type:
        session.type,

      targetRole:
        session.targetRole,

      company:
        session.company,

      difficulty:
        session.difficulty,

      experienceLevel:
        session.experienceLevel || "mid",

      specialization:
        session.specialization || "",

      useResume:
        Boolean(session.useResume),

      resumeContextUsed:
        Boolean(session.resumeContextUsed),

      adaptiveEnabled:
        session.adaptiveEnabled !== false,

      generationSource:
        session.generationSource || "curated_fallback",

      recommendedNextInterview:
        session.recommendedNextInterview ||
        session.evaluation?.recommendedNextInterview ||
        null,

      recommendedDifficulty,

      nextBestAction,

      totalQuestions:
        session.totalQuestions,

      answeredQuestions:
        session.answeredQuestions,

      totalTimeSeconds:
        session.totalTimeSeconds,

      status:
        session.status,

      followUpQuestions:
        Array.isArray(session.followUpQuestions) ? session.followUpQuestions : [],

      completedAt:
        session.completedAt,

      evaluation:
        session.evaluation,

      questionReviews:
        session.evaluation?.questionReviews || [],

      questions:
        session.questions.map(
          (question) => ({
            questionId:
              question.questionId,

            question:
              question.question,

            category:
              question.category,

            difficulty:
              question.difficulty,

            expectedTopics:
              question.expectedTopics,

            skillTags:
              question.skillTags || [],

            conceptTag:
              question.conceptTag || "",

            learningObjective:
              question.learningObjective || "",

            adaptiveReason:
              question.adaptiveReason || "",

            generationSource:
              question.generationSource || "curated_fallback",

            timeLimitSeconds:
              question.timeLimitSeconds,

            isReview:
              Boolean(question.isReview),
          })
        ),

      answers:
        session.answers,
    };
  }

  async getSession(userId, sessionId) {
    return this.getResult(userId, sessionId);
  }

  async listSessions(userId, options = {}) {
    return this.history(userId, options);
  }

  async finishSession(userId, sessionId, options = {}) {
    return this.completeSession({ userId, sessionId, ...options });
  }
}


module.exports = {
  INTERVIEW_TYPES,

  DIFFICULTIES,

  STATUSES,

  InterviewService,

  interviewService:
    new InterviewService(),
};