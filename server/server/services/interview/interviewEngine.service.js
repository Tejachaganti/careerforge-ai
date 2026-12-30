"use strict";

const { randomUUID } = require("crypto");
const llmService = require("../../ai/llm/llm");
const { aiEngine } = require("../../ai/services/aiEngine");
const Profile = require("../../models/Profile");
const Resume = require("../../models/Resume");
const InterviewAttempt = require("../../models/InterviewAttempt");
const InterviewQuestionAttempt = require("../../models/InterviewQuestionAttempt");
const InterviewSkillMastery = require("../../models/InterviewSkillMastery");
const { careerContextService } = require("../career/careerContext.service");
const { getCuratedInterviewQuestions } = require("./interviewQuestionBank");
const {
  computeInterviewQuestionHash,
  normalizeQuestionForHash,
  detectDuplicateQuestion,
} = require("./interviewQuestionUniqueness.service");

function invokeLlmWithTimeout(client, messages, timeoutMs = 8000) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error("AI request timed out")), timeoutMs);
    timerId.unref?.();
  });
  return Promise.race([
    client.invoke(messages),
    timeoutPromise,
  ]).finally(() => {
    if (timerId) clearTimeout(timerId);
  });
}

async function generateInterviewPromptText(llm, messages, requestPath = "interview/engine") {
  if (llm === llmService && aiEngine && typeof aiEngine.generate === "function") {
    return aiEngine.generate(messages, {
      temperature: 0.3,
      maxPromptTokens: 2400,
      maxTokens: 1100,
      timeoutMs: 15000,
      modelKwargs: { reasoning: { effort: "low" } },
      requestPath,
    });
  }
  const client = llm?.getClient ? llm.getClient() : null;
  if (!client) return null;
  const res = await invokeLlmWithTimeout(client, messages, 8000);
  return extractText(res);
}

function isDbConnected() {
  try {
    const mongoose = require("mongoose");
    return mongoose.connection?.readyState === 1;
  } catch {
    return false;
  }
}

function extractText(response) {
  if (!response) return "";
  if (typeof response.content === "string") return response.content;
  if (Array.isArray(response.content)) {
    return response.content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("");
  }
  return String(response.content || "");
}

function parseJsonArraySafe(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseJsonObjectSafe(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function mapDifficultyStep(current = "medium", delta = 0, maxCap = null) {
  const order = ["easy", "medium", "hard"];
  const idx = Math.max(0, order.indexOf(String(current || "medium").toLowerCase()));
  let nextIdx = Math.max(0, Math.min(order.length - 1, idx + delta));
  if (maxCap && order.includes(maxCap)) {
    nextIdx = Math.min(nextIdx, order.indexOf(maxCap));
  }
  return order[nextIdx];
}

function normalizeCandidateQuestion(raw = {}, defaults = {}) {
  const text = String(raw.question || "").trim();
  const expectedTopics = Array.isArray(raw.expectedTopics)
    ? raw.expectedTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
    : [];
  const skillTags = Array.isArray(raw.skillTags)
    ? raw.skillTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
    : expectedTopics.slice(0, 3);
  const category = String(raw.category || defaults.type || "technical").toLowerCase();
  const difficulty = ["easy", "medium", "hard"].includes(
    String(raw.difficulty || "").toLowerCase()
  )
    ? String(raw.difficulty).toLowerCase()
    : defaults.difficulty || "medium";

  const conceptTag =
    String(raw.conceptTag || skillTags[0] || expectedTopics[0] || category).trim();
  const learningObjective =
    String(raw.learningObjective || "").trim() ||
    `${category}:${conceptTag.toLowerCase()}`;

  return {
    questionId:
      String(raw.questionId || "").trim() ||
      `int_${defaults.generationSource === "ai" ? "ai" : "dyn"}_${randomUUID().slice(0, 8)}`,
    question: text,
    category,
    difficulty,
    expectedTopics,
    skillTags,
    conceptTag,
    learningObjective,
    questionHash: computeInterviewQuestionHash(text),
    adaptiveReason: String(raw.adaptiveReason || defaults.adaptiveReason || "").trim(),
    generationSource: defaults.generationSource || "curated_fallback",
    timeLimitSeconds: Number(raw.timeLimitSeconds) || 180,
    isReview: Boolean(raw.isReview),
  };
}

class InterviewEngineService {
  constructor({
    llm = llmService,
    profileModel = Profile,
    resumeModel = Resume,
    attemptModel = InterviewAttempt,
    questionAttemptModel = InterviewQuestionAttempt,
    skillMasteryModel = InterviewSkillMastery,
    contextService = careerContextService,
  } = {}) {
    this.llm = llm;
    this.profileModel = profileModel;
    this.resumeModel = resumeModel;
    this.attemptModel = attemptModel;
    this.questionAttemptModel = questionAttemptModel;
    this.skillMasteryModel = skillMasteryModel;
    this.contextService = contextService;
  }

  /**
   * Collects authenticated candidate profile, resume context, historical questions,
   * weak skills, mastered skills, and recent interview outcomes.
   */
  async gatherCandidateContext(
    userId,
    { useResume = true, targetRole = "", specialization = "" } = {}
  ) {
    const base = {
      targetRole: String(targetRole || "").trim(),
      experienceLevel: "mid",
      specialization: String(specialization || "").trim(),
      profileSkills: [],
      resumeAvailable: false,
      resumeContextUsed: false,
      resumeSummary: null,
      weakSkills: [],
      masteredSkills: [],
      repeatedMistakes: [],
      priorQuestions: [],
      recentScoreAverage: null,
      recentSessionsCount: 0,
    };

    if (!userId || !isDbConnected()) {
      return base;
    }

    try {
      const [
        careerCtx,
        profileDoc,
        latestResume,
        recentAttempts,
        priorQDocs,
        masteryDocs,
      ] = await Promise.all([
        this.contextService?.getContext
          ? this.contextService.getContext(userId).catch(() => null)
          : null,
        this.profileModel?.findOne
          ? this.profileModel.findOne({ userId }).lean().catch(() => null)
          : null,
        this.resumeModel?.findOne
          ? this.resumeModel
              .findOne({ userId })
              .sort({ createdAt: -1 })
              .lean()
              .catch(() => null)
          : null,
        this.attemptModel?.find
          ? this.attemptModel
              .find({ userId, status: "completed" })
              .sort({ completedAt: -1, createdAt: -1 })
              .limit(8)
              .lean()
              .catch(() => [])
          : [],
        this.questionAttemptModel?.find
          ? this.questionAttemptModel
              .find({ userId })
              .sort({ attemptedAt: -1 })
              .limit(200)
              .select(
                "questionId questionText normalizedText normalizedHash category conceptTag learningObjective score"
              )
              .lean()
              .catch(() => [])
          : [],
        this.skillMasteryModel?.find
          ? this.skillMasteryModel
              .find({ userId })
              .sort({ masteryScore: 1, lastTestedAt: -1 })
              .limit(60)
              .lean()
              .catch(() => [])
          : [],
      ]);

      const resolvedRole =
        base.targetRole ||
        profileDoc?.careerGoal ||
        profileDoc?.targetRole ||
        careerCtx?.targetRole ||
        careerCtx?.careerGoal ||
        latestResume?.ats?.targetRole ||
        "Software Engineer";

      const profileSkills = Array.isArray(profileDoc?.skills)
        ? profileDoc.skills.filter(Boolean)
        : typeof profileDoc?.skills === "string"
        ? profileDoc.skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : Array.isArray(careerCtx?.skills)
        ? careerCtx.skills
        : [];

      const expLevel =
        profileDoc?.experienceLevel &&
        profileDoc.experienceLevel !== "unspecified"
          ? profileDoc.experienceLevel
          : "mid";

      const resumeSkills = Array.isArray(latestResume?.parsedData?.skills)
        ? latestResume.parsedData.skills.filter(Boolean)
        : Array.isArray(latestResume?.extractedSkills)
        ? latestResume.extractedSkills.filter(Boolean)
        : [];
      const resumeProjects = Array.isArray(latestResume?.parsedData?.projects)
        ? latestResume.parsedData.projects
            .map((p) => (typeof p === "string" ? p : p?.title || p?.name))
            .filter(Boolean)
            .slice(0, 4)
        : [];
      const resumeExperience = Array.isArray(latestResume?.parsedData?.experience)
        ? latestResume.parsedData.experience
            .map((e) =>
              typeof e === "string"
                ? e
                : [e?.role || e?.title, e?.company].filter(Boolean).join(" @ ")
            )
            .filter(Boolean)
            .slice(0, 3)
        : [];

      const resumeAvailable = Boolean(
        latestResume &&
          (resumeSkills.length > 0 ||
            resumeProjects.length > 0 ||
            resumeExperience.length > 0 ||
            latestResume?.rawText)
      );

      const weakFromMastery = (masteryDocs || [])
        .filter((m) => m.status === "weak" || (m.masteryScore ?? 100) < 65)
        .map((m) => m.skill);
      const masteredFromDocs = (masteryDocs || [])
        .filter((m) => m.status === "mastered" || (m.masteryScore >= 85 && m.strongAttemptCount >= 2))
        .map((m) => m.skill);
      const repeatedMistakesFromDocs = (masteryDocs || [])
        .flatMap((m) => m.repeatedMistakes || [])
        .filter(Boolean);

      const recentScores = (recentAttempts || [])
        .map((a) => a.evaluation?.overallScore)
        .filter((n) => Number.isFinite(n));
      const weakFromAttempts = (recentAttempts || []).flatMap(
        (a) => a.evaluation?.weakAreas || []
      );
      const missingFromAttempts = (recentAttempts || []).flatMap(
        (a) => a.evaluation?.missingConcepts || []
      );

      // Combine prior questions from dedicated question attempts + recent session questions
      const sessionPriorQuestions = (recentAttempts || []).flatMap((a) =>
        (a.questions || []).map((q) => ({
          questionId: q.questionId,
          question: q.question,
          normalizedText: normalizeQuestionForHash(q.question),
          questionHash: q.questionHash || computeInterviewQuestionHash(q.question),
          category: q.category,
          conceptTag: q.conceptTag,
          learningObjective: q.learningObjective,
        }))
      );

      return {
        targetRole: resolvedRole,
        experienceLevel: expLevel,
        specialization: base.specialization,
        profileSkills: profileSkills.slice(0, 15),
        resumeAvailable,
        resumeContextUsed: Boolean(useResume && resumeAvailable),
        resumeSummary:
          useResume && resumeAvailable
            ? {
                fileName: latestResume?.fileName || latestResume?.title || "Resume",
                skills: resumeSkills.slice(0, 12),
                projects: resumeProjects,
                experience: resumeExperience,
                atsScore: latestResume?.ats?.score ?? null,
              }
            : null,
        weakSkills: Array.from(
          new Set([
            ...weakFromMastery,
            ...weakFromAttempts,
            ...missingFromAttempts,
            ...(careerCtx?.interview?.weaknesses || []).map((w) =>
              typeof w === "string" ? w : w?.area || ""
            ),
            ...(careerCtx?.practice?.weaknesses || []).map((w) =>
              typeof w === "string" ? w : w?.area || ""
            ),
          ])
        )
          .filter(Boolean)
          .slice(0, 10),
        masteredSkills: Array.from(new Set(masteredFromDocs)).slice(0, 10),
        repeatedMistakes: Array.from(
          new Set([
            ...repeatedMistakesFromDocs,
            ...(recentAttempts || []).flatMap(
              (a) => a.evaluation?.repeatedMistakes || []
            ),
          ])
        ).slice(0, 8),
        priorQuestions: [...(priorQDocs || []), ...sessionPriorQuestions],
        recentScoreAverage: recentScores.length
          ? Math.round(recentScores.reduce((s, n) => s + n, 0) / recentScores.length)
          : null,
        recentSessionsCount: (recentAttempts || []).length,
      };
    } catch {
      return base;
    }
  }

  /**
   * Dynamically generates unique, personalized interview questions via LLM when available,
   * validating every generated item through multi-layer duplicate prevention and supplementing
   * with calibrated curated questions if needed.
   */
  async generateSessionQuestions({
    userId,
    type = "technical",
    targetRole = "Software Engineer",
    company = "",
    experienceLevel = "mid",
    specialization = "",
    difficulty = "medium",
    count = 4,
    useResume = true,
    weakSkills = [],
    candidateContext = null,
  } = {}) {
    const safeCount = Math.min(Math.max(Number(count) || 4, 1), 10);
    const context =
      candidateContext ||
      (await this.gatherCandidateContext(userId, {
        useResume,
        targetRole,
        specialization,
      }));

    const combinedWeakSkills = Array.from(
      new Set([...(weakSkills || []), ...(context.weakSkills || [])])
    ).slice(0, 8);
    const priorQuestions = [...(context.priorQuestions || [])];

    let aiQuestions = [];
    const hasProvider =
      this.llm === llmService || Boolean(this.llm?.getClient && this.llm.getClient());

    if (hasProvider) {
      const resumeBlock = context.resumeContextUsed && context.resumeSummary
        ? `Candidate Resume Evidence:
- Skills: ${(context.resumeSummary.skills || []).join(", ") || "None listed"}
- Projects: ${(context.resumeSummary.projects || []).join("; ") || "None listed"}
- Experience: ${(context.resumeSummary.experience || []).join("; ") || "None listed"}`
        : "Resume Context: Not included for this session. Do NOT assume or invent resume projects.";

      const priorSnippets = priorQuestions
        .slice(0, 20)
        .map((q) => `- ${(q.question || q.questionText || "").slice(0, 120)}`)
        .join("\n");

      const prompt = `You are a Principal Interviewer for CareerForge AI.
Generate exactly ${safeCount} DISTINCT interview questions tailored to this candidate.

Session Configuration:
- Target Role: ${targetRole || context.targetRole}
- Experience Level: ${experienceLevel || context.experienceLevel}
- Category: ${type} (technical | behavioral | hr | coding | role_specific | mixed)
- Technical Specialization: ${specialization || "General core stack for target role"}
- Company Focus: ${company || "General competitive engineering org"}
- Difficulty: ${difficulty}

Candidate Intelligence:
- Profile Skills: ${(context.profileSkills || []).join(", ") || "General"}
- Weaknesses / Focus Areas to Test: ${combinedWeakSkills.join(", ") || "None recorded yet"}
- Repeated Mistakes: ${(context.repeatedMistakes || []).join(", ") || "None"}
- Mastered Topics (avoid repeating basic trivia here): ${(context.masteredSkills || []).join(", ") || "None"}
${resumeBlock}

Previously Asked Questions (DO NOT repeat or rephrase these):
${priorSnippets || "None"}

Rules:
- Each question must probe a distinct learningObjective so multiple questions don't test the exact same angle.
- If weak areas exist, include targeted questions from fresh angles to measure real improvement.
- For coding category, require algorithmic design, time/space complexity reasoning, or edge cases.
- Return ONLY a valid JSON array matching:
[
  {
    "question": "...",
    "category": "${type}",
    "difficulty": "${difficulty}",
    "expectedTopics": ["concept1", "concept2"],
    "skillTags": ["skill1", "skill2"],
    "conceptTag": "primary-concept",
    "learningObjective": "distinct-objective-slug",
    "timeLimitSeconds": 180
  }
]`;

      try {
        const rawText = await generateInterviewPromptText(
          this.llm,
          [
            {
              role: "system",
              content:
                "You are a senior technical hiring manager. Return valid JSON array only. Never invent resume details that were not provided.",
            },
            { role: "user", content: prompt },
          ],
          "interview/generate-questions"
        );
        const parsed = parseJsonArraySafe(rawText);
        if (parsed && parsed.length > 0) {
          for (const rawItem of parsed) {
            const normalized = normalizeCandidateQuestion(rawItem, {
              type: type === "mixed" ? rawItem.category || "technical" : type,
              difficulty,
              generationSource: "ai",
            });
            if (!normalized.question) continue;
            const dup = detectDuplicateQuestion(normalized, [
              ...priorQuestions,
              ...aiQuestions,
            ]);
            if (!dup.isDuplicate) {
              aiQuestions.push(normalized);
            }
          }
        }
      } catch (err) {
        console.warn("AI Interview dynamic generation fallback:", err.message);
      }
    }

    if (aiQuestions.length >= safeCount) {
      return {
        questions: aiQuestions.slice(0, safeCount),
        generationSource: "ai",
        resumeContextUsed: context.resumeContextUsed,
        contextUsed: {
          weakSkills: combinedWeakSkills,
          masteredSkills: context.masteredSkills,
        },
      };
    }

    const remaining = safeCount - aiQuestions.length;
    const curatedSupplement = getCuratedInterviewQuestions({
      type,
      targetRole: targetRole || context.targetRole,
      difficulty,
      count: remaining,
      excludedIds: priorQuestions.map((q) => q.questionId).filter(Boolean),
      excludedQuestions: [...priorQuestions, ...aiQuestions],
      weakSkills: combinedWeakSkills,
      masteredSkills: context.masteredSkills,
      specialization,
    }).map((q) =>
      normalizeCandidateQuestion(q, {
        type: q.category || type,
        difficulty: q.difficulty || difficulty,
        generationSource: "curated_fallback",
      })
    );

    const combined = [...aiQuestions, ...curatedSupplement].slice(0, safeCount);
    const generationSource =
      aiQuestions.length > 0 && curatedSupplement.length > 0
        ? "hybrid"
        : aiQuestions.length > 0
        ? "ai"
        : "curated_fallback";

    return {
      questions: combined,
      generationSource,
      resumeContextUsed: context.resumeContextUsed,
      contextUsed: {
        weakSkills: combinedWeakSkills,
        masteredSkills: context.masteredSkills,
      },
    };
  }

  /**
   * Adaptive next-question engine executed after evaluating an individual submitted answer.
   * Respects session scope and configured difficulty ceiling while adjusting complexity or
   * exploring missing concepts with genuinely non-duplicate questions.
   */
  async selectOrGenerateAdaptiveNextQuestion({
    userId,
    session,
    currentQuestion,
    turnEvaluation,
    priorHistoryQuestions = [],
    candidateContext = null,
  }) {
    if (!session || !currentQuestion) {
      return null;
    }

    const score = Number(turnEvaluation?.score ?? 70);
    const missingConcepts = Array.isArray(turnEvaluation?.missingConcepts)
      ? turnEvaluation.missingConcepts.filter(Boolean)
      : [];
    const weakTopic =
      missingConcepts[0] || turnEvaluation?.weakSkillOrTopic || "";

    // Check recent answer streak within current session
    const recentSessionScores = (session.evaluation?.questionReviews || [])
      .map((r) => r.score)
      .filter((n) => Number.isFinite(n));
    recentSessionScores.push(score);
    const consecutiveStrong =
      recentSessionScores.length >= 2 &&
      recentSessionScores.slice(-2).every((s) => s >= 80);

    let mode = "steady";
    let targetDifficulty = currentQuestion.difficulty || session.difficulty || "medium";
    let adaptiveReason = "";

    const configuredCap =
      session.difficulty && session.difficulty !== "adaptive"
        ? session.difficulty
        : null;

    if (score >= 82 || consecutiveStrong) {
      mode = consecutiveStrong ? "escalate_skip_basics" : "harder_deep_dive";
      targetDifficulty = mapDifficultyStep(targetDifficulty, +1, configuredCap || "hard");
      adaptiveReason = consecutiveStrong
        ? `Strong streak (${score}%) — reducing basic questions and escalating to ${targetDifficulty} architectural depth.`
        : `Strong answer (${score}%) — increasing question depth (${targetDifficulty}).`;
    } else if (score < 65 && weakTopic) {
      mode = "explore_missing_concept";
      targetDifficulty =
        score < 45
          ? mapDifficultyStep(targetDifficulty, -1)
          : targetDifficulty;
      adaptiveReason = `Answer scored ${score}% and missed '${weakTopic}' — selecting a fresh question to test '${weakTopic}' from a distinct angle.`;
    } else {
      adaptiveReason = `Consistent performance (${score}%) — continuing configured ${session.type} progression.`;
    }

    const existingQuestions = [
      ...(session.questions || []),
      ...(priorHistoryQuestions || []),
    ];

    // If next pre-generated question in session already aligns well AND session doesn't need remediation pivot,
    // keep it or replace/refine if weakTopic exploration is needed!
    const weakList = weakTopic ? [weakTopic] : [];
    const hasProvider =
      this.llm === llmService || Boolean(this.llm?.getClient && this.llm.getClient());
    let nextQuestion = null;

    if (hasProvider) {
      const prompt = `Adaptive Interview Step for ${session.targetRole || "Software Engineer"} (${session.experienceLevel || "mid"}, Category: ${session.type}).
Previous Question: "${currentQuestion.question}"
Candidate Score: ${score}%
Missing Concepts: ${missingConcepts.join(", ") || "None"}
Adaptation Goal: ${mode} — ${adaptiveReason}
Target Difficulty: ${targetDifficulty}
Focus Topic / Specialization: ${weakTopic || session.specialization || "Next logical topic"}
Avoid Repeating Existing Questions:
${existingQuestions
  .slice(0, 20)
  .map((q) => `- ${(q.question || q.questionText || "").slice(0, 100)}`)
  .join("\n")}

Generate ONE non-duplicate next interview question respecting Category=${session.type} and Difficulty=${targetDifficulty}.
Do NOT rephrase any listed question above.
Return ONLY JSON:
{
  "question": "...",
  "category": "${session.type}",
  "difficulty": "${targetDifficulty}",
  "expectedTopics": ["..."],
  "skillTags": ["..."],
  "conceptTag": "...",
  "learningObjective": "..."
}`;

      try {
        const rawText = await generateInterviewPromptText(
          this.llm,
          [
            {
              role: "system",
              content:
                "You are an adaptive interview engine. Return valid JSON object only.",
            },
            { role: "user", content: prompt },
          ],
          "interview/adaptive-next"
        );
        const parsed = parseJsonObjectSafe(rawText);
        if (parsed && parsed.question) {
          const cand = normalizeCandidateQuestion(parsed, {
            type: session.type,
            difficulty: targetDifficulty,
            adaptiveReason,
            generationSource: "ai",
          });
          const dup = detectDuplicateQuestion(cand, existingQuestions);
          if (!dup.isDuplicate) {
            nextQuestion = cand;
          }
        }
      } catch (_) {
        // Safe deterministic fallback below
      }
    }

    if (!nextQuestion) {
      const fallbackList = getCuratedInterviewQuestions({
        type: session.type,
        targetRole: session.targetRole,
        difficulty: targetDifficulty,
        count: 1,
        excludedQuestions: existingQuestions,
        weakSkills: weakList,
        masteredSkills: candidateContext?.masteredSkills || [],
        specialization: session.specialization || "",
      });
      if (fallbackList.length > 0) {
        nextQuestion = normalizeCandidateQuestion(fallbackList[0], {
          type: session.type,
          difficulty: targetDifficulty,
          adaptiveReason,
          generationSource: "curated_fallback",
        });
      }
    }

    return {
      adaptation: {
        mode,
        targetDifficulty,
        focusTopic: weakTopic || null,
        reason: adaptiveReason,
        consecutiveStrong,
      },
      nextQuestion,
    };
  }
}

module.exports = {
  InterviewEngineService,
  interviewEngineService: new InterviewEngineService(),
  normalizeCandidateQuestion,
  mapDifficultyStep,
};
