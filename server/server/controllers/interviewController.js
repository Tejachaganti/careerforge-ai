"use strict";

const { interviewService } = require("../services/interview/interview.service");
const { interviewEvaluationService } = require("../services/interview/interviewEvaluation.service");
const { interviewPerformanceService } = require("../services/interview/interviewPerformance.service");
const { getCuratedInterviewQuestions } = require("../services/interview/interviewQuestionBank");
const { careerContextService } = require("../services/career/careerContext.service");
const { interviewCareerBridgeService } = require("../services/career/interviewCareerBridge.service");
const InterviewAttempt = require("../models/InterviewAttempt");
const InterviewQuestionAttempt = require("../models/InterviewQuestionAttempt");
const Job = require("../models/Job");
const AI = require("../ai");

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
 * Generate interview questions based on type, role, difficulty, and weak skills with persistent anti-repetition.
 */
async function generateInterviewQuestions({
  userId,
  type = "technical",
  targetRole = "General Technical Role",
  difficulty = "medium",
  count = 4,
  weakSkills = [],
  strongSkills = [],
}) {
  let excludedIds = [];
  if (userId) {
    try {
      excludedIds = await interviewService.getAttemptedQuestionIds(userId);
    } catch (_) {
      // Safe fallback
    }
  }

  // First try AI question generation if explicitly enabled
  if (process.env.INTERVIEW_AI_MODE === "ai") {
    const prompt = `You are a senior technical hiring manager and interview coach.
Generate exactly ${count} realistic interview questions for a candidate applying for the role of ${targetRole}.
Interview Type: ${type}
Difficulty Level: ${difficulty}
Weak skills to probe: ${weakSkills.join(", ") || "None specified"}
Avoid these already asked question IDs: ${excludedIds.slice(-30).join(", ")}

Return ONLY a JSON array with this exact structure:
[
  {
    "questionId": "int_ai_${Date.now()}_1",
    "question": "The question text here...",
    "category": "${type}",
    "difficulty": "${difficulty}",
    "expectedTopics": ["topic1", "topic2"],
    "timeLimitSeconds": 180
  }
]`;

    try {
      const aiResponse = await AI.ask({ prompt });
      const text = typeof aiResponse === "string" ? aiResponse : (aiResponse.reply || aiResponse.answer || JSON.stringify(aiResponse));
      const cleaned = text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
      const start = cleaned.indexOf("[");
      const end = cleaned.lastIndexOf("]");
      if (start >= 0 && end > start) {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item, idx) => ({
            questionId: item.questionId || `int_ai_${Date.now()}_${idx + 1}`,
            question: String(item.question || "").trim(),
            category: item.category || type,
            difficulty: item.difficulty || difficulty,
            expectedTopics: Array.isArray(item.expectedTopics) ? item.expectedTopics : [],
            timeLimitSeconds: Number(item.timeLimitSeconds) || 180,
            isReview: false,
          }));
        }
      }
    } catch (err) {
      console.warn("AI Question generation fallback triggered:", err.message);
    }
  }

  // High-yield curated role-specific bank with anti-repetition, difficulty calibration, and weak-skill matching
  return getCuratedInterviewQuestions({
    type,
    targetRole,
    difficulty,
    count,
    excludedIds,
    weakSkills,
    strongSkills,
  });
}

const createSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const {
      type = "technical",
      company = "",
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

    // 1. Resolve target role following canonical priority hierarchy:
    // (a) explicit request targetRole
    // (b) linked job role (from Job Match / saved jobs)
    // (c) active career goal / targetRole from profile
    // (d) resume-derived target role
    // (e) generic fallback
    let resolvedRole = typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
    let resolvedCompany = typeof company === "string" ? company.trim() : "";

    if (linkedJob) {
      if (!resolvedRole && linkedJob.role) resolvedRole = linkedJob.role;
      if (!resolvedCompany && linkedJob.company) resolvedCompany = linkedJob.company;
    }

    let careerContext = null;

    if (userId) {
      try {
        careerContext = await careerContextService.getContext(userId);
      } catch (_) {
        // Fallback if career context unavailable
      }
    }

    if (!resolvedRole) {
      resolvedRole =
        (typeof careerContext?.targetRole === "string" && careerContext.targetRole.trim()) ||
        (typeof careerContext?.careerGoal === "string" && careerContext.careerGoal.trim()) ||
        (typeof careerContext?.profile?.targetRole === "string" && careerContext.profile.targetRole.trim()) ||
        (typeof careerContext?.profile?.careerGoal === "string" && careerContext.profile.careerGoal.trim()) ||
        (typeof careerContext?.resume?.ats?.targetRole === "string" && careerContext.resume.ats.targetRole.trim()) ||
        "General Technical Role";
    }

    // 2. Determine adaptive difficulty if not explicitly set or set to "adaptive"
    let resolvedDifficulty = req.body?.difficulty;
    if (!resolvedDifficulty || resolvedDifficulty === "adaptive") {
      resolvedDifficulty = await interviewService.calculateAdaptiveDifficulty(userId, "medium");
    }

    // 3. Extract weak skills from Career Intelligence & Job requirements to probe remediation areas
    const jobSkills = Array.isArray(linkedJob?.skills) ? linkedJob.skills : [];
    const weakSkills = [
      ...jobSkills,
      ...(careerContext?.interview?.weaknesses || []),
      ...(careerContext?.practice?.weaknesses || []),
    ];

    let sessionQuestions = questions;
    if (!Array.isArray(sessionQuestions) || sessionQuestions.length === 0) {
      sessionQuestions = await generateInterviewQuestions({
        userId,
        type,
        targetRole: resolvedRole,
        difficulty: resolvedDifficulty,
        count: Math.min(Math.max(Number(count) || 4, 1), 10),
        weakSkills,
      });
    }

    const session = await interviewService.createSession({
      userId,
      type,
      targetRole: resolvedRole,
      company: resolvedCompany,
      difficulty: resolvedDifficulty,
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

    if (process.env.INTERVIEW_AI_MODE === "ai") {
      const prompt = `You are a senior technical interviewer conducting a mock interview for the role of ${session.targetRole || "Software Engineer"}.
Candidate was asked: "${questionObj.question}"
Candidate answered: "${answerText}"

Generate a single, direct, probing follow-up question (1-2 sentences maximum) that tests the candidate's depth, edge-case consideration, or concrete metrics based specifically on what they just said. Do NOT repeat the original question.`;
      try {
        const aiResponse = await AI.ask({ prompt });
        const text = typeof aiResponse === "string" ? aiResponse : (aiResponse.reply || aiResponse.answer || "");
        if (text && text.length > 10) {
          followUpText = text.replace(/^"|"$/g, "").trim();
        }
      } catch (_) {}
    }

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
  createSession,
  startSession,
  submitTurn,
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
