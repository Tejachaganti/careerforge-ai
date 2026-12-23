"use strict";

const AI = require("../../ai");

const {
  learningProgressService,
} = require("./learningProgress.service");

const {
  learningEvaluationService,
} = require("./learningEvaluation.service");

const LearningSession = require("../../models/LearningSession");

class LearningSessionService {
  constructor({
  ai = AI,
  progress = learningProgressService,
  evaluation = learningEvaluationService,
  sessionModel = LearningSession,
} = {}) {
  this.ai = ai;
  this.progress = progress;
  this.evaluation = evaluation;
  this.sessionModel = sessionModel;
}

  async startSession({
    userId,
    skill,
    level = "beginner",
    goal = "",
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!skill) {
      throw new Error("skill is required.");
    }

    const normalizedSkill = String(skill)
      .trim()
      .toLowerCase();

    const prompt = `
You are the CareerForge AI Learning Tutor.

Create a focused learning session for the skill:
${normalizedSkill}

Difficulty:
${level}

Learning goal:
${goal || `Become job-ready in ${normalizedSkill}.`}

Return ONLY valid JSON using exactly this structure:

{
  "skill": "${normalizedSkill}",
  "level": "${level}",
  "title": "string",
  "objective": "string",
  "explanation": "string",
  "keyConcepts": [
    "string"
  ],
  "examples": [
    {
      "title": "string",
      "explanation": "string"
    }
  ],
  "practice": [
    {
      "question": "string",
      "difficulty": "easy|medium|hard"
    }
  ],
  "quiz": [
    {
      "question": "string",
      "options": [
        "string",
        "string",
        "string",
        "string"
      ],
      "answer": "string",
      "explanation": "string"
    }
  ],
  "practicalTask": {
    "title": "string",
    "description": "string",
    "expectedOutcome": "string"
  }
}

Rules:

- Teach the skill clearly.
- Start from the requested difficulty.
- Do not assume advanced knowledge.
- Use practical software-engineering examples where appropriate.
- Include exactly 5 key concepts.
- Include exactly 2 examples.
- Include exactly 3 practice questions.
- Include exactly 5 quiz questions.
- Every quiz question must have exactly 4 options.
- Every quiz question must have an answer field.
- The answer must exactly match one of the four options.
- Never put the correct answer only in the explanation.
- Include one practical task.
- Do not invent certifications, experience, projects, or personal information.
`;

    let session = null;
    let usedFallback = false;

    try {
      const response = await this.ai.generate(
        prompt,
        {
          temperature: 0.3,
          maxTokens: 2800,
          maxPromptTokens: 2000,
          modelKwargs: { reasoning: { effort: "low" } },
          requestPath: "learning_session_start",
        }
      );

      let cleaned = String(response || "")
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        cleaned = cleaned.slice(firstBrace, lastBrace + 1);
      }

      const parsed = JSON.parse(cleaned);
      if (parsed && Array.isArray(parsed.quiz) && parsed.quiz.length > 0) {
        const normalizedQuiz = [];
        for (const q of parsed.quiz.slice(0, 5)) {
          if (!q?.question || !Array.isArray(q?.options) || q.options.length < 2) continue;
          const opts = q.options.slice(0, 4).map((o) => String(o || "").trim()).filter(Boolean);
          if (opts.length < 4) continue;
          let matchedAns = opts.find(
            (o) => o.toLowerCase() === String(q.answer || "").trim().toLowerCase()
          );
          if (!matchedAns && /^[A-Da-d]$/.test(String(q.answer || "").trim())) {
            matchedAns = opts[String(q.answer).trim().toUpperCase().charCodeAt(0) - 65];
          }
          if (!matchedAns) matchedAns = opts[0];
          normalizedQuiz.push({
            question: String(q.question).trim(),
            options: opts,
            answer: matchedAns,
            explanation: String(q.explanation || `Verifies foundational understanding of ${normalizedSkill}.`).trim(),
          });
        }
        if (normalizedQuiz.length > 0) {
          session = {
            ...parsed,
            quiz: normalizedQuiz,
          };
        }
      }
    } catch (error) {
      console.warn(
        "[LearningSession] AI generation unavailable or malformed JSON; using structured deterministic session:",
        error?.message || error
      );
    }

    if (!session) {
      usedFallback = true;
      const displaySkill = normalizedSkill.toUpperCase() === "SQL" ? "SQL" : normalizedSkill;
      session = {
        skill: normalizedSkill,
        level,
        title: `${displaySkill} Foundations (${level})`,
        objective: `Understand core ${displaySkill} principles, common patterns, and practical application.`,
        explanation: `${displaySkill} enables engineers to build reliable, maintainable solutions in production software workflows. Focus on core primitives, clean problem decomposition, and validating edge cases.`,
        keyConcepts: [
          `Core ${displaySkill} fundamentals and mental model`,
          `Primary syntax, commands, and standard patterns`,
          `Common mistakes and debugging techniques`,
          `Performance, maintainability, and best practices`,
          `Real-world project application`,
        ],
        examples: [
          {
            title: `Foundational ${displaySkill} workflow`,
            explanation: `Start with a minimal verifiable case in ${displaySkill}, confirm expected inputs and outputs, and iterate cleanly.`,
          },
          {
            title: `Handling edge cases in ${displaySkill}`,
            explanation: `Validate missing values, invalid inputs, and boundary conditions before scaling.`,
          },
        ],
        practice: [
          { question: `Explain the primary problem ${displaySkill} solves in production.`, difficulty: "easy" },
          { question: `Describe a common bug when learning ${displaySkill} and how to avoid it.`, difficulty: "medium" },
          { question: `Outline how you would apply ${displaySkill} to a backend service.`, difficulty: "medium" },
        ],
        quiz: [
          {
            question: `What is the best first step when building a solution with ${displaySkill}?`,
            options: [
              "Define inputs, outputs, and validate with a minimal working example",
              "Skip validation and deploy directly to production",
              "Duplicate unrelated modules across the codebase",
              "Ignore error states and edge cases",
            ],
            answer: "Define inputs, outputs, and validate with a minimal working example",
            explanation: "Validating a small end-to-end case prevents compounding design errors early.",
          },
          {
            question: `Why are edge-case checks important in ${displaySkill}?`,
            options: [
              "They prevent runtime failures on empty, malformed, or boundary inputs",
              "They eliminate the need for any testing",
              "They replace version control",
              "They double memory consumption intentionally",
            ],
            answer: "They prevent runtime failures on empty, malformed, or boundary inputs",
            explanation: "Boundary checks make behavior predictable under real-world inputs.",
          },
          {
            question: `Which practice improves long-term maintainability when using ${displaySkill}?`,
            options: [
              "Clear structure, focused responsibilities, and verifiable tests",
              "Hardcoding environment credentials inside source files",
              "Silently swallowing errors without logging",
              "Combining unrelated features into a single helper",
            ],
            answer: "Clear structure, focused responsibilities, and verifiable tests",
            explanation: "Modular design and verification tests keep changes safe to evolve.",
          },
          {
            question: `How should errors be handled during ${displaySkill} workflows?`,
            options: [
              "Surface clear diagnostics and degrade gracefully without leaking secrets",
              "Ignore all failures silently",
              "Expose stack traces and internal credentials to end users",
              "Retry non-retryable validation errors infinitely",
            ],
            answer: "Surface clear diagnostics and degrade gracefully without leaking secrets",
            explanation: "Bounded, honest error handling protects both reliability and security.",
          },
          {
            question: `What demonstrates practical readiness in ${displaySkill}?`,
            options: [
              "Solving real tasks cleanly and explaining why each tradeoff works",
              "Memorizing terminology without applying it",
              "Copying unverified snippets without testing",
              "Avoiding code reviews",
            ],
            answer: "Solving real tasks cleanly and explaining why each tradeoff works",
            explanation: "Practical execution and sound reasoning show true mastery.",
          },
        ],
        practicalTask: {
          title: `Build and verify a minimal ${displaySkill} exercise`,
          description: `Implement one core ${displaySkill} workflow cleanly and verify expected output against at least two test inputs.`,
          expectedOutcome: `A tested, working ${displaySkill} solution ready for review.`,
        },
      };
    }

    const sessionId =
      `${normalizedSkill.replace(/\s+/g, "-")}-${Date.now()}`;

    /*
     * Save the COMPLETE session.
     *
     * Important:
     * Correct quiz answers stay in MongoDB.
     * They are NOT returned to the frontend.
     */
    const savedSession =
      await this.sessionModel.create({
        sessionId,

        userId,

        skill: normalizedSkill,

        level,

        title:
          session.title || "",

        objective:
          session.objective || "",

        explanation:
          session.explanation || "",

        keyConcepts:
          session.keyConcepts || [],

        examples:
          session.examples || [],

        practice:
          session.practice || [],

        quiz:
          session.quiz,

        practicalTask:
          session.practicalTask || {},

        status:
          "in_progress",

        progress:
          0,

        generatedAt:
          new Date(),
      });

    /*
     * Return only the safe quiz.
     * The answer field is intentionally removed.
     */
    const safeQuiz =
      savedSession.quiz.map(
        (question) => ({
          question:
            question.question,

          options:
            question.options || [],

          explanation:
            question.explanation || "",
        })
      );

    return {
      sessionId:
        savedSession.sessionId,

      userId:
        String(savedSession.userId),

      skill:
        savedSession.skill,

      level:
        savedSession.level,

      title:
        savedSession.title,

      objective:
        savedSession.objective,

      explanation:
        savedSession.explanation,

      keyConcepts:
        savedSession.keyConcepts,

      examples:
        savedSession.examples,

      practice:
        savedSession.practice,

      quiz:
        safeQuiz,

      practicalTask:
        savedSession.practicalTask,

      status:
        savedSession.status,

      progress:
        savedSession.progress,

      generatedAt:
        savedSession.generatedAt,

      source: usedFallback ? "deterministic_fallback" : "ai",

      isFallback: usedFallback,
    };
  }

  async evaluateSession({
  userId,
  sessionId,
  answers = [],
} = {}) {
  if (!userId) {
    throw new Error("userId is required.");
  }

  if (!sessionId) {
    throw new Error("sessionId is required.");
  }

  if (!Array.isArray(answers)) {
    throw new Error("answers must be an array.");
  }

  const session =
    await this.sessionModel.findOne({
      sessionId,
      userId,
    });

  if (!session) {
    throw new Error(
      "Learning session not found."
    );
  }

  const quiz =
    session.quiz || [];

  if (!quiz.length) {
    throw new Error(
      "Learning session has no quiz."
    );
  }

  /*
   * Evaluation responsibility belongs to
   * LearningEvaluationService.
   *
   * LearningSessionService only coordinates:
   * Session → Evaluation → Progress.
   */
  const evaluation =
    this.evaluation.evaluateQuiz({
      quiz,
      answers,
    });

  session.quizScore =
    evaluation.score;

  session.quizAnswers = answers.map((answer) => ({
    questionIndex: Number(answer?.questionIndex ?? answer?.index ?? 0),
    selectedOption: String(answer?.selectedOption ?? answer?.answer ?? ""),
  }));
  session.quizResults = evaluation.results;

  session.quizCompleted =
    true;

  session.progress =
    Math.max(
      Number(session.progress || 0),
      evaluation.score
    );

  if (evaluation.score >= 70) {
    session.status =
      "completed";

    session.completedAt =
      new Date();
  }

  await session.save();

  const progress =
    await this.progress.updateSkillProgress({
      userId,
      skill: session.skill,
      progress: session.progress,
      quizScore: evaluation.score,
    });

  return {
    evaluation,
    progress,
  };
}
}


module.exports = {
  LearningSessionService,

  learningSessionService:
    new LearningSessionService(),
};
