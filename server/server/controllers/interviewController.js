"use strict";

const { interviewService } = require("../services/interview/interview.service");
const { interviewEvaluationService } = require("../services/interview/interviewEvaluation.service");
const { interviewPerformanceService } = require("../services/interview/interviewPerformance.service");
const { interviewEngineService } = require("../services/interview/interviewEngine.service");
const { detectDuplicateQuestion } = require("../services/interview/interviewQuestionUniqueness.service");
const { careerContextService } = require("../services/career/careerContext.service");
const { interviewCareerBridgeService } = require("../services/career/interviewCareerBridge.service");
const { aiEngine } = require("../ai/services/aiEngine");
const InterviewAttempt = require("../models/InterviewAttempt");
const Job = require("../models/Job");

function sendError(res, error) {
  console.error("INTERVIEW ERROR:", error);

  const status =
    error?.message?.includes("required") ||
    error?.message?.includes("Invalid") ||
    error?.message?.includes("must be")
      ? 400
      : error?.message?.includes("not found")
      ? 404
      : 500;

  return res.status(status).json({
    message: error?.message || "Interview request failed.",
  });
}

/**
 * Generate interview questions dynamically using candidate context, resume data (when enabled),
 * difficulty calibration, and persistent duplicate prevention.
 */
async function generateInterviewQuestions({
  userId,
  type = "technical",
  targetRole = "General Technical Role",
  company = "",
  experienceLevel = "mid",
  specialization = "",
  difficulty = "medium",
  count = 4,
  weakSkills = [],
  useResume = true,
}) {
  const generated = await interviewEngineService.generateSessionQuestions({
    userId,
    type,
    targetRole,
    company,
    experienceLevel,
    specialization,
    difficulty,
    count,
    useResume,
    weakSkills,
  });
  return generated.questions;
}

const getContext = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const { targetRole = "", specialization = "", useResume = "true" } = req.query || {};
    const [context, performance] = await Promise.all([
      interviewEngineService.gatherCandidateContext(userId, {
        useResume: String(useResume) !== "false",
        targetRole: String(targetRole || "").trim(),
        specialization: String(specialization || "").trim(),
      }),
      interviewPerformanceService.analyze(userId).catch(() => null),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...context,
        priorQuestionsCount: Array.isArray(context.priorQuestions)
          ? context.priorQuestions.length
          : 0,
        priorQuestions: undefined,
        performanceSummary: performance || null,
        recommendedNextInterview: performance?.recommendedNextInterview || null,
      },
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const createSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const {
      type = "technical",
      company = "",
      experienceLevel = "mid",
      specialization = "",
      useResume = true,
      adaptiveEnabled = true,
      count = 4,
      questions,
      jobId = "",
    } = req.body || {};

    let linkedJob = null;
    if (jobId && userId) {
      try {
        const trimmedJobId = String(jobId).trim();
        const isMongoId = /^[0-9a-fA-F]{24}$/.test(trimmedJobId);
        const query = isMongoId
          ? { $or: [{ _id: trimmedJobId }, { jobId: trimmedJobId }], userId }
          : { jobId: trimmedJobId, userId };
        linkedJob = await Job.findOne(query).lean();
      } catch (_) {}
    }

    let resolvedRole = typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
    let resolvedCompany = typeof company === "string" ? company.trim() : "";

    if (linkedJob) {
      if (!resolvedRole && linkedJob.role) resolvedRole = linkedJob.role;
      if (!resolvedCompany && linkedJob.company) resolvedCompany = linkedJob.company;
    }

    const [careerContext, engineContext] = await Promise.all([
      userId ? careerContextService.getContext(userId).catch(() => null) : null,
      userId
        ? interviewEngineService
            .gatherCandidateContext(userId, {
              useResume: Boolean(useResume),
              targetRole: resolvedRole,
              specialization: String(specialization || "").trim(),
            })
            .catch(() => null)
        : null,
    ]);

    if (!resolvedRole) {
      resolvedRole =
        (typeof careerContext?.targetRole === "string" && careerContext.targetRole.trim()) ||
        (typeof careerContext?.careerGoal === "string" && careerContext.careerGoal.trim()) ||
        (typeof careerContext?.profile?.targetRole === "string" && careerContext.profile.targetRole.trim()) ||
        (typeof careerContext?.profile?.careerGoal === "string" && careerContext.profile.careerGoal.trim()) ||
        (typeof engineContext?.targetRole === "string" && engineContext.targetRole.trim()) ||
        "General Technical Role";
    }

    let resolvedDifficulty = req.body?.difficulty;
    if (!resolvedDifficulty || resolvedDifficulty === "adaptive") {
      resolvedDifficulty = await interviewService.calculateAdaptiveDifficulty(userId, "medium");
    }

    const jobSkills = Array.isArray(linkedJob?.skills) ? linkedJob.skills : [];
    const weakSkills = Array.from(
      new Set([
        ...jobSkills,
        ...(careerContext?.interview?.weaknesses || []).map((w) => (typeof w === "string" ? w : w?.area || "")),
        ...(careerContext?.practice?.weaknesses || []).map((w) => (typeof w === "string" ? w : w?.area || "")),
        ...(engineContext?.weakSkills || []),
      ].filter(Boolean))
    );

    let sessionQuestions = questions;
    let generationSource = "custom";
    let resumeContextUsed = false;

    if (!Array.isArray(sessionQuestions) || sessionQuestions.length === 0) {
      const generated = await interviewEngineService.generateSessionQuestions({
        userId,
        type,
        targetRole: resolvedRole,
        company: resolvedCompany,
        experienceLevel: String(experienceLevel || engineContext?.experienceLevel || "mid").trim(),
        specialization: String(specialization || "").trim(),
        difficulty: resolvedDifficulty,
        count: Math.min(Math.max(Number(count) || 4, 1), 10),
        useResume: Boolean(useResume),
        weakSkills,
        candidateContext: engineContext,
      });
      sessionQuestions = generated.questions;
      generationSource = generated.generationSource;
      resumeContextUsed = Boolean(generated.resumeContextUsed);
    } else {
      // Deduplicate even custom-passed question lists against prior user attempts when possible
      const priorList = engineContext?.priorQuestions || [];
      sessionQuestions = sessionQuestions.filter((q, idx) => {
        const dup = detectDuplicateQuestion(q, sessionQuestions.slice(0, idx));
        return !dup.isDuplicate;
      });
      if (priorList.length > 0 && sessionQuestions.length > 0) {
        sessionQuestions = sessionQuestions.map((q) => {
          const dup = detectDuplicateQuestion(q, priorList);
          return dup.isDuplicate ? { ...q, isReview: true } : q;
        });
      }
      resumeContextUsed = Boolean(useResume && engineContext?.resumeAvailable);
    }

    const session = await interviewService.createSession({
      userId,
      type,
      targetRole: resolvedRole,
      company: resolvedCompany,
      difficulty: resolvedDifficulty,
      experienceLevel: String(experienceLevel || engineContext?.experienceLevel || "mid").trim(),
      specialization: String(specialization || "").trim(),
      useResume: Boolean(useResume),
      resumeContextUsed,
      adaptiveEnabled: adaptiveEnabled !== false,
      generationSource,
      questions: sessionQuestions,
      jobId: linkedJob?.jobId || (linkedJob?._id ? String(linkedJob._id) : (jobId ? String(jobId).trim() : "")),
    });

    return res.status(201).json({
      success: true,
      data: session,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const startSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;

    const session = await interviewService.startSession(userId, sessionId);
    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const submitTurn = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;
    const { answers = [] } = req.body || {};

    const session = await interviewService.submit({
      userId,
      sessionId,
      answers,
    });

    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const completeSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;
    const { answers = [] } = req.body || {};

    // 1. Submit final answers if provided (sanitizing client input to only questionId and answer)
    if (Array.isArray(answers) && answers.length > 0) {
      await interviewService.submit({
        userId,
        sessionId,
        answers: answers.map((a) => ({
          questionId: a.questionId,
          answer: a.answer,
          timeTakenSeconds: a.timeTakenSeconds,
        })),
      });
    }

    // 2. Fetch authoritative session from DB (enforcing user tenant isolation)
    const session = await InterviewAttempt.findOne({ userId, sessionId });
    if (!session) {
      return res.status(404).json({
        message: "Interview session was not found.",
      });
    }

    if (session.status === "completed") {
      const existingResult = await interviewService.getResult(userId, sessionId);
      return res.status(200).json({
        success: true,
        data: existingResult,
      });
    }

    // 3. Server-owned evaluation: evaluates actual candidate answers with per-question reviews
    const evaluation = await interviewEvaluationService.evaluate({
      type: session.type,
      targetRole: session.targetRole,
      company: session.company,
      difficulty: session.difficulty,
      questions: session.questions,
      answers: session.answers,
    });

    // 4. Mark session completed and persist evaluation via InterviewService
    const completedSession = await interviewService.completeSession({
      userId,
      sessionId,
      answers: session.answers,
      evaluation,
    });

    // 5. Trigger Career Bridge to integrate interview evidence into Career Readiness & next actions
    try {
      if (interviewCareerBridgeService && typeof interviewCareerBridgeService.analyze === "function") {
        interviewCareerBridgeService.analyze({
          userId,
          targetRole: session.targetRole,
          interviewType: session.type,
        }).catch((bridgeErr) => {
          console.warn("Interview Career Bridge integration warning:", bridgeErr.message);
        });
      }
    } catch (_) {}

    return res.status(200).json({
      success: true,
      data: completedSession,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const getActiveSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const session = await interviewService.getActiveSession(userId);
    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const generateFollowUp = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;
    const { questionId, answer } = req.body || {};

    if (!questionId || !answer) {
      return res.status(400).json({
        message: "questionId and answer are required to generate follow-up.",
      });
    }

    const session = await InterviewAttempt.findOne({ userId, sessionId });
    if (!session) {
      return res.status(404).json({
        message: "Interview session was not found.",
      });
    }

    const questionObj = (session.questions || []).find((q) => String(q.questionId) === String(questionId));
    if (!questionObj) {
      return res.status(404).json({
        message: "Question not found in interview session.",
      });
    }

    const answerText = String(answer).trim();
    const wordCount = answerText ? answerText.split(/\s+/).length : 0;
    const isBehavioral = questionObj.category === "behavioral" || session.type === "behavioral";

    let followUpText = "";

    const prompt = `You are a senior technical interviewer conducting a mock interview for the role of ${session.targetRole || "Software Engineer"}.
Candidate was asked: "${questionObj.question}"
Candidate answered: "${answerText}"

Generate a single, direct, probing follow-up question (1-2 sentences maximum) that tests the candidate's depth, edge-case consideration, or concrete metrics based specifically on what they just said. Do NOT repeat the original question.`;
    try {
      const text = await aiEngine.generate(
        [
          { role: "system", content: "Return ONLY the concise follow-up question." },
          { role: "user", content: prompt },
        ],
        {
          temperature: 0.35,
          maxPromptTokens: 1600,
          maxTokens: 350,
          timeoutMs: 12000,
          modelKwargs: { reasoning: { effort: "low" } },
          requestPath: "interview/follow-up",
        }
      );
      if (text && text.trim().length > 10) {
        followUpText = text.replace(/^"|"$/g, "").trim();
      }
    } catch (_) {}

    if (!followUpText) {
      if (isBehavioral) {
        if (!/(result|outcome|improved|reduced|increased|delivered|percent|%|saved)/i.test(answerText)) {
          followUpText = "Could you elaborate on the measurable outcome of this action? What specific metrics or team impact did you observe?";
        } else {
          followUpText = "Looking back on that situation, what is one key lesson you learned or something you would handle differently today?";
        }
      } else {
        if (wordCount < 30) {
          followUpText = "Can you expand on how you would handle failure scenarios or edge cases when implementing this in production?";
        } else {
          followUpText = "What architectural trade-offs or performance bottlenecks did you have to weigh with this approach?";
        }
      }
    }

    const followUp = await interviewService.addFollowUpQuestion(userId, sessionId, questionId, {
      question: followUpText,
      difficulty: questionObj.difficulty,
    });

    return res.status(200).json({
      success: true,
      data: followUp,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

/**
 * Turn-by-turn single answer submission: evaluates submitted answer immediately,
 * updates question attempt + skill mastery, and returns adaptive next-question updates
 * if there is a next slot in the session.
 */
const submitAnswer = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;
    const {
      questionId,
      answer = "",
      timeTakenSeconds = null,
      requestAdaptiveNext = true,
    } = req.body || {};

    if (!questionId) {
      return res.status(400).json({ message: "questionId is required." });
    }

    const session = await InterviewAttempt.findOne({ userId, sessionId });
    if (!session) {
      return res.status(404).json({ message: "Interview session was not found." });
    }
    if (session.status === "completed") {
      return res.status(400).json({ message: "Interview session is already completed." });
    }

    const qIdx = (session.questions || []).findIndex(
      (q) => String(q.questionId) === String(questionId)
    );
    if (qIdx < 0) {
      return res.status(404).json({ message: "Question not found in interview session." });
    }
    const questionObj = session.questions[qIdx];
    const cleanAnswer = String(answer || "").trim();

    // Merge this answer with existing session answers cleanly
    const priorAnswers = Array.isArray(session.answers)
      ? session.answers.filter((a) => String(a.questionId) !== String(questionId))
      : [];
    const mergedAnswers = [
      ...priorAnswers,
      {
        questionId: String(questionId),
        answer: cleanAnswer,
        timeTakenSeconds:
          Number.isFinite(Number(timeTakenSeconds)) ? Number(timeTakenSeconds) : null,
        answered: Boolean(cleanAnswer),
      },
    ];

    await interviewService.submit({
      userId,
      sessionId,
      answers: mergedAnswers,
    });

    // Immediate structured evaluation for this turn
    const turnEvaluation = await interviewEvaluationService.evaluateSingleTurn({
      question: questionObj,
      answer: { questionId, answer: cleanAnswer },
      targetRole: session.targetRole,
      type: session.type,
      difficulty: session.difficulty,
      experienceLevel: session.experienceLevel || "mid",
    });

    await interviewService.updateSkillMasteryFromReviews(userId, session, [
      turnEvaluation,
    ]);

    let adaptation = null;
    let updatedNextQuestion = null;

    const hasNextSlot = qIdx + 1 < (session.questions || []).length;
    if (requestAdaptiveNext && session.adaptiveEnabled !== false && hasNextSlot) {
      const candidateContext = await interviewEngineService
        .gatherCandidateContext(userId, {
          useResume: Boolean(session.useResume),
          targetRole: session.targetRole,
          specialization: session.specialization,
        })
        .catch(() => null);

      const adaptiveResult = await interviewEngineService
        .selectOrGenerateAdaptiveNextQuestion({
          userId,
          session,
          currentQuestion: questionObj,
          turnEvaluation,
          priorHistoryQuestions: candidateContext?.priorQuestions || [],
          candidateContext,
        })
        .catch(() => null);

      if (adaptiveResult?.nextQuestion) {
        adaptation = adaptiveResult.adaptation;
        // Swap the upcoming slot only if adaptive logic escalated OR targeted a weak missing concept
        if (
          adaptation?.mode === "explore_missing_concept" ||
          adaptation?.mode === "harder_deep_dive" ||
          adaptation?.mode === "escalate_skip_basics"
        ) {
          updatedNextQuestion = await interviewService.replaceOrAppendNextQuestion({
            userId,
            sessionId,
            afterIndex: qIdx,
            nextQuestion: adaptiveResult.nextQuestion,
          });
        }
      }
    }

    const updatedSession = await interviewService.getResult(userId, sessionId);

    return res.status(200).json({
      success: true,
      data: {
        turnEvaluation,
        adaptation,
        nextQuestion: updatedNextQuestion,
        session: updatedSession,
      },
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const getSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;

    const session = await interviewService.getResult(userId, sessionId);
    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const history = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const { type, targetRole, limit, page } = req.query || {};

    const sessions = await interviewService.history(userId, {
      type,
      targetRole,
      limit: page ? 1000 : limit,
    });

    if (page !== undefined) {
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const skip = (parsedPage - 1) * parsedLimit;
      const total = sessions.length;
      const totalPages = Math.ceil(total / parsedLimit);
      const items = sessions.slice(skip, skip + parsedLimit);

      return res.status(200).json({
        success: true,
        data: items,
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages,
          hasNextPage: parsedPage < totalPages,
          hasPreviousPage: parsedPage > 1,
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: sessions,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

const performance = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const { type, targetRole, limit } = req.query || {};

    const performanceData = await interviewPerformanceService.analyze(userId, {
      type,
      targetRole,
      limit,
    });

    return res.status(200).json({
      success: true,
      data: performanceData,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

module.exports = {
  getContext,
  createSession,
  startSession,
  submitTurn,
  submitAnswer,
  completeSession,
  finishSession: completeSession,
  getSession,
  getResult: getSession,
  getActiveSession,
  generateFollowUp,
  history,
  listSessions: history,
  performance,
  getPerformance: performance,
  generateInterviewQuestions,
};
