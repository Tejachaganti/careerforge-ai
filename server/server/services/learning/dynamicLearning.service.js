"use strict";

const crypto = require("node:crypto");
const AI = require("../../ai");
const { learningProgressService } = require("./learningProgress.service");
const { learningResourceService } = require("./learningResource.service");
const { careerContextService } = require("../career/careerContext.service");
const LearningSession = require("../../models/LearningSession");
const { learningSessionService } = require("./learningSession.service");

const GENERATION_LEASE_MS = 60_000;
const RESUME_WAIT_MS = 8_000;
const POLL_INTERVAL_MS = 100;

function cleanJson(value) {
  return String(value || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function normalizeTopic(topic) {
  return String(topic || "").trim().replace(/\s+/g, " ").normalize("NFKC").toLocaleLowerCase("en-US");
}

function topicIdentity(topic) {
  return crypto.createHash("sha256").update(normalizeTopic(topic), "utf8").digest("hex");
}

function isValidSavedLesson(record) {
  const lesson = record?.topicContent;
  if (!record?.sessionId || !lesson?.title || !lesson?.explanation || !Array.isArray(lesson.quickCheck) || lesson.quickCheck.length < 2 || !Array.isArray(record.quiz) || record.quiz.length !== lesson.quickCheck.length) return false;
  return record.quiz.every((question, index) => question?.question && Array.isArray(question.options) && question.options.length === 4 && question.options.includes(question.answer) && question.explanation && lesson.quickCheck[index]?.question === question.question);
}

function asPlain(record) {
  return record?.toObject ? record.toObject() : record;
}

class DynamicLearningService {
  constructor({ ai = AI, progress = learningProgressService, resources = learningResourceService, career = careerContextService, sessionModel = LearningSession, sessionService = learningSessionService } = {}) {
    this.ai = ai;
    this.progress = progress;
    this.resources = resources;
    this.career = career;
    this.sessionModel = sessionModel;
    this.sessionService = sessionService;
    this.indexReady = null;
  }

  async findTopicSession(userId, identity) {
    return asPlain(await this.sessionModel.findOne({ userId, topicIdentity: identity, dynamicTopic: true }));
  }

  ensureIndexes() {
    if (!this.indexReady) {
      this.indexReady = typeof this.sessionModel.createIndexes === "function"
        ? this.sessionModel.createIndexes()
        : Promise.resolve();
    }
    return this.indexReady;
  }

  buildResponse(record) {
    const lesson = { ...record.topicContent, sessionId: record.sessionId };
    // Saved lessons never contain answer keys in topicContent; keys remain in LearningSession.quiz.
    lesson.learningState = {
      progress: Number(record.progress || 0),
      quizCompleted: Boolean(record.quizCompleted),
      quizScore: record.quizScore ?? null,
      answers: record.quizAnswers || [],
      results: record.quizResults || [],
    };
    return lesson;
  }

  async claimNewSession({ userId, title, identity, level }) {
    const token = crypto.randomUUID();
    const sessionId = `dynamic-${crypto.randomUUID()}`;
    try {
      const record = await this.sessionModel.findOneAndUpdate(
        { userId, topicIdentity: identity, dynamicTopic: true },
        { $setOnInsert: { userId, topicIdentity: identity, dynamicTopic: true, generationStatus: "generating", generationToken: token, generationStartedAt: new Date(), sessionId, skill: title.toLowerCase(), title, level, quiz: [], topicContent: null } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      const plain = asPlain(record);
      return { record: plain, token: plain?.generationToken === token ? token : null };
    } catch (error) {
      // A competing upsert may win the unique user/topic index. Read that winner below.
      if (error?.code !== 11000) throw error;
      return { record: await this.findTopicSession(userId, identity), token: null };
    }
  }

  async claimStaleSession(record) {
    const token = crypto.randomUUID();
    const priorStartedAt = record.generationStartedAt || null;
    const claimFilter = record.generationStatus === "generating"
      ? { _id: record._id, generationStatus: "generating", generationStartedAt: priorStartedAt }
      : { _id: record._id, generationStatus: record.generationStatus };
    const claimed = await this.sessionModel.findOneAndUpdate(
      claimFilter,
      { $set: { generationStatus: "generating", generationToken: token, generationStartedAt: new Date() } },
      { new: true }
    );
    const plain = asPlain(claimed);
    return plain?.generationToken === token ? { record: plain, token } : { record: plain || await this.findTopicSession(record.userId, record.topicIdentity), token: null };
  }

  async reserveSession({ userId, title, identity, level }) {
    const start = Date.now();
    let current = null;
    while (Date.now() - start < RESUME_WAIT_MS) {
      current = current || await this.findTopicSession(userId, identity);
      if (!current) {
        const fresh = await this.claimNewSession({ userId, title, identity, level });
        current = fresh.record;
        if (fresh.token) return fresh;
      }
      if (isValidSavedLesson(current)) return { record: current, token: null };

      const leaseAge = current.generationStartedAt ? Date.now() - new Date(current.generationStartedAt).getTime() : Infinity;
      if (current.generationStatus !== "generating" || leaseAge >= GENERATION_LEASE_MS) {
        const claim = await this.claimStaleSession(current);
        if (claim.token) return claim;
        current = claim.record;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      current = await this.findTopicSession(userId, identity);
    }
    if (isValidSavedLesson(current)) return { record: current, token: null };
    throw new Error("This topic lesson is already being generated. Please reopen it in a moment.");
  }

  async generateLessonContent({ title, requestedLevel, goal, targetRole, savedSkill }) {
    const prompt = `Create an accurate, topic-specific learning module for "${title}". Treat it as a technology or a focused concept, as appropriate. Learner level: ${requestedLevel}. Career target: ${targetRole || "not available"}. Learning goal: ${goal || "understand and apply the topic"}. Existing progress: ${savedSkill ? `${savedSkill.progress}% progress, ${savedSkill.status}, quiz score ${savedSkill.quizScore ?? "not recorded"}` : "no saved progress"}.
Return only JSON with: title, skill, level, category, duration, objective, objectives (3-5), prerequisites (0-4), explanation (simple-to-technical explanation), intuition, practicalUse, beginnerExplanation, syntax (string or empty), codeExample ({title,code,explanation} or null), expectedOutput (string or empty), howItWorks (3-6 steps), commonMistakes (2-4), interviewTips (string or empty), quickCheck (3 topic-specific questions each with question, exactly 4 options, answer exactly matching an option, and explanation), relatedTopics (2-4), stages (3-6 items with title, objectives, and lesson), and practicalTask ({title,description,expectedOutcome}).
Teach from the requested level and adapt stages to the topic. Use plausible code only when appropriate; explain expected output and do not claim execution. Avoid unsupported claims, invented citations, and URLs. Keep concise and concrete. Questions and answers must be exclusively about this topic. Do not claim user facts beyond the supplied context.`;
    const raw = await this.ai.generate(prompt, { temperature: 0.25 });
    let lesson;
    try { lesson = JSON.parse(cleanJson(raw)); }
    catch { throw new Error("The learning provider returned an invalid topic lesson. Please try again."); }
    if (!lesson || !lesson.title || typeof lesson.explanation !== "string" || !Array.isArray(lesson.quickCheck) || lesson.quickCheck.length < 2 || lesson.quickCheck.length > 5) {
      throw new Error("The learning provider returned an incomplete topic lesson. Please try again.");
    }
    for (const question of lesson.quickCheck) {
      if (!question.question || !Array.isArray(question.options) || question.options.length !== 4 || !question.options.includes(question.answer) || !question.explanation) {
        throw new Error("The learning provider returned an invalid knowledge check. Please try again.");
      }
    }
    return lesson;
  }

  async generateTopic({ userId, topic, level, goal } = {}) {
    const title = String(topic || "").trim().replace(/\s+/g, " ");
    if (!userId) throw new Error("userId is required.");
    if (!title || title.length > 100) throw new Error("topic must be between 1 and 100 characters.");
    const identity = topicIdentity(title);
    await this.ensureIndexes();
    const requestedLevel = ["beginner", "intermediate", "advanced"].includes(String(level).toLowerCase()) ? String(level).toLowerCase() : "beginner";
    const reservation = await this.reserveSession({ userId, title, identity, level: requestedLevel });
    if (!reservation.token) return this.buildResponse(reservation.record);

    try {
      const [careerContext, progress] = await Promise.all([
        this.career.getContext(userId).catch(() => null),
        this.progress.getProgress({ userId }).catch(() => null),
      ]);
      const targetRole = careerContext?.targetRole || progress?.targetRole || null;
      const savedSkill = progress?.skills?.find((entry) => entry.skill?.toLowerCase() === title.toLowerCase());
      const inferredLevel = ["beginner", "intermediate", "advanced"].includes(String(level).toLowerCase())
        ? String(level).toLowerCase()
        : (savedSkill?.status === "mastered" ? "advanced" : savedSkill?.status === "practicing" ? "intermediate" : "beginner");
      // The reservation's level is advisory; use actual saved knowledge when no explicit level was requested.
      const lesson = await this.generateLessonContent({ title, requestedLevel: inferredLevel, goal, targetRole, savedSkill });
      const catalogMatches = this.resources.getResources({ skill: title, level: inferredLevel, limit: 5 })
        .filter((resource) => resource.provider !== "Web Reference" && resource.provider !== "YouTube" && resource.url)
        .map(({ title: resourceTitle, provider, url, description, level: resourceLevel }) => ({ title: resourceTitle, source: provider, url, description, level: resourceLevel, verified: false }));
      const normalizedSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const topicContent = {
        ...lesson,
        skill: lesson.skill || title,
        slug: normalizedSlug,
        id: `dyn-${normalizedSlug}`,
        duration: lesson.duration || "20 min",
        level: lesson.level || inferredLevel,
        verifiedResources: catalogMatches,
        personalization: { targetRole, progress: savedSkill || null },
      };
      if (Array.isArray(topicContent.quickCheck)) topicContent.quickCheck = topicContent.quickCheck.map(({ answer, ...question }) => question);
      const saved = await this.sessionModel.findOneAndUpdate(
        { userId, topicIdentity: identity, dynamicTopic: true, generationToken: reservation.token },
        { $set: { skill: String(topicContent.skill).toLowerCase(), level: inferredLevel, title: topicContent.title, objective: topicContent.objective || "", explanation: topicContent.explanation, quiz: lesson.quickCheck, practicalTask: lesson.practicalTask || {}, topicContent, generationStatus: "ready", generationToken: null, generationStartedAt: null } },
        { new: true }
      );
      const plain = asPlain(saved);
      if (!isValidSavedLesson(plain)) throw new Error("The generated topic lesson could not be saved. Please try again.");
      return this.buildResponse(plain);
    } catch (error) {
      await this.sessionModel.deleteOne({ userId, topicIdentity: identity, dynamicTopic: true, generationToken: reservation.token, generationStatus: "generating" }).catch(() => {});
      throw error;
    }
  }

  async recordKnowledgeCheck({ userId, sessionId, answers } = {}) {
    if (!Array.isArray(answers)) throw new Error("answers must be an array.");
    return this.sessionService.evaluateSession({ userId, sessionId, answers });
  }
}

module.exports = { DynamicLearningService, dynamicLearningService: new DynamicLearningService(), normalizeTopic, topicIdentity, isValidSavedLesson };
