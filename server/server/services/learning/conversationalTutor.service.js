"use strict";

const crypto = require("node:crypto");
const AI = require("../../ai");
const LearningSession = require("../../models/LearningSession");
const { careerContextService } = require("../career/careerContext.service");

const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 16;

function plain(value) {
  return value?.toObject ? value.toObject() : value;
}

function safeMessage(message) {
  return {
    role: message.role,
    content: message.content,
    kind: message.kind || "message",
    createdAt: message.createdAt,
    ...(message.metadata ? { metadata: message.metadata } : {}),
  };
}

function safeSession(session, includeMessages = true) {
  const value = plain(session);
  if (!value) return null;
  return {
    sessionId: value.sessionId,
    topic: value.title || value.skill,
    skill: value.skill,
    level: value.level,
    status: value.status,
    progress: Number(value.progress || 0),
    quizCompleted: Boolean(value.quizCompleted),
    quizScore: value.quizScore ?? null,
    quiz: (value.quiz || []).map(({ answer, ...question }) => question),
    quizResults: value.quizResults || [],
    ...(value.evidenceStage ? { evidenceStage: value.evidenceStage } : {}),
    createdAt: value.createdAt || value.startedAt,
    updatedAt: value.updatedAt,
    messages: includeMessages ? (value.conversationMessages || []).map(safeMessage) : undefined,
  };
}

function cleanJson(value) {
  return String(value || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function buildPersonalization(context) {
  if (!context) return { available: false };
  const skills = Array.isArray(context.skills)
    ? context.skills.map((item) => typeof item === "string" ? item : item?.skill).filter(Boolean).slice(0, 30)
    : [];
  const gaps = Array.isArray(context.skillGap?.gaps)
    ? context.skillGap.gaps.slice(0, 8).map((gap) => ({ skill: gap.skill, reason: gap.reason, priority: gap.priority }))
    : [];
  const evidenceSkills = Array.isArray(context.skillEvidence)
    ? context.skillEvidence.slice(0, 30).map((item) => ({ skill: item.skill, sources: Array.isArray(item.sources) ? item.sources.slice(0, 5) : [] })).filter((item) => item.skill)
    : [];
  const practice = context.practice || context.performance?.practice || null;
  const learning = context.learning || null;
  return {
    available: true,
    targetRole: context.targetRole || context.careerGoal || null,
    skills,
    evidenceSkills,
    skillGaps: gaps,
    learningWeakAreas: Array.isArray(learning?.weakAreas) ? learning.weakAreas.slice(0, 8) : [],
    practiceWeakAreas: Array.isArray(practice?.weakAreas) ? practice.weakAreas.slice(0, 8) : [],
  };
}

function validateQuiz(raw) {
  let parsed;
  try { parsed = JSON.parse(cleanJson(raw)); }
  catch { throw new Error("The tutor could not create a valid quiz. Please try again."); }
  const questions = parsed?.questions;
  if (!Array.isArray(questions) || questions.length < 2 || questions.length > 5) {
    throw new Error("The tutor returned an incomplete quiz. Please try again.");
  }
  return questions.map((question) => {
    const options = Array.isArray(question.options) ? question.options.map((item) => String(item || "").trim()) : [];
    const answer = String(question.answer || "").trim();
    if (!question.question || options.length !== 4 || new Set(options.map((item) => item.toLowerCase())).size !== 4 || !options.includes(answer) || !question.explanation) {
      throw new Error("The tutor returned an invalid quiz question. Please try again.");
    }
    return { question: String(question.question).trim(), options, answer, explanation: String(question.explanation).trim() };
  });
}

class ConversationalTutorService {
  constructor({ ai = AI, career = careerContextService, sessionModel = LearningSession } = {}) {
    this.ai = ai;
    this.career = career;
    this.sessionModel = sessionModel;
  }

  async createConversation({ userId, topic, level = "beginner", courseContext = null } = {}) {
    const cleanTopic = String(topic || "").trim().replace(/\s+/g, " ");
    if (!userId) throw new Error("userId is required.");
    if (!cleanTopic || cleanTopic.length > 100) throw new Error("Topic must be between 1 and 100 characters.");
    const normalizedLevel = ["beginner", "intermediate", "advanced"].includes(String(level).toLowerCase()) ? String(level).toLowerCase() : "beginner";
    let savedCourseContext = null;
    if (courseContext?.courseSessionId && courseContext?.lessonId) {
      const courseRecord = plain(await this.sessionModel.findOne({ userId, sessionId: courseContext.courseSessionId, structuredType: "course" }));
      if (!courseRecord) throw new Error("Course context not found.");
      let selected = null;
      for (const module of courseRecord.structuredData?.modules || []) {
        if (courseContext.moduleId && module.id !== courseContext.moduleId) continue;
        const lesson = (module.lessons || []).find((item) => item.id === courseContext.lessonId);
        if (lesson) selected = { module, lesson };
      }
      if (!selected) throw new Error("Course lesson context not found.");
      savedCourseContext = {
        courseSessionId: courseRecord.sessionId,
        courseTitle: courseRecord.title,
        moduleTitle: selected.module.title,
        lessonTitle: selected.lesson.title,
        explanation: String(selected.lesson.explanation || "").slice(0, 6000),
        keyTakeaways: selected.lesson.keyTakeaways || [],
        exercise: selected.lesson.exercise || "",
      };
    }
    const session = await this.sessionModel.create({
      sessionId: `tutor-${crypto.randomUUID()}`,
      userId,
      skill: cleanTopic.toLowerCase(),
      title: cleanTopic,
      level: normalizedLevel,
      conversationMode: true,
      conversationMessages: [],
      courseContext: savedCourseContext,
      status: "in_progress",
      progress: 0,
    });
    return safeSession(session);
  }

  async listConversations({ userId, limit = 50 } = {}) {
    if (!userId) throw new Error("userId is required.");
    const boundedLimit = Math.max(1, Math.min(Number(limit) || 50, 100));
    const records = await this.sessionModel.find({ userId, conversationMode: true }).sort({ updatedAt: -1, createdAt: -1 }).limit(boundedLimit).lean();
    return (records || []).map((record) => {
      const session = safeSession(record, false);
      const messages = record.conversationMessages || [];
      const last = messages[messages.length - 1];
      return { ...session, preview: last?.content?.slice(0, 140) || "New conversation", messageCount: messages.length };
    });
  }

  async getConversation({ userId, sessionId } = {}) {
    if (!userId || !sessionId) throw new Error("userId and sessionId are required.");
    const record = await this.sessionModel.findOne({ userId, sessionId, conversationMode: true });
    if (!record) throw new Error("Conversation not found.");
    return safeSession(record);
  }

  async getOwnedSession(userId, sessionId) {
    const record = await this.sessionModel.findOne({ userId, sessionId, conversationMode: true });
    if (!record) throw new Error("Conversation not found.");
    return plain(record);
  }

  async sendMessage({ userId, sessionId, message } = {}) {
    const content = String(message || "").trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) throw new Error(`Message must be between 1 and ${MAX_MESSAGE_LENGTH} characters.`);
    const session = await this.getOwnedSession(userId, sessionId);
    const [careerContext] = await Promise.all([this.career.getContext(userId).catch(() => null)]);
    const personalization = buildPersonalization(careerContext);
    const history = (session.conversationMessages || []).slice(-MAX_HISTORY_MESSAGES).map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 2000) }));
    const prompt = `You are CareerForge's conversational tutor. Teach any technical or non-technical subject clearly and honestly. Adapt to the learner's requested level (${session.level}) and use examples, analogies, and step-by-step reasoning when helpful. Answer follow-ups using the conversation. If the question is ambiguous, ask a concise clarifying question. If uncertain, say what is uncertain. Do not claim to run code or invent sources. Use Markdown and fenced code blocks for code. Never invent learner skills or achievements. Career context is optional personalization only, not evidence that the learner has mastered anything.\n\nAvailable learner context (summarized, user-scoped): ${JSON.stringify(personalization)}\n\nCourse lesson context (user-owned): ${JSON.stringify(session.courseContext || null)}\n\nTopic: ${session.title}\nConversation so far: ${JSON.stringify(history)}\n\nLearner's latest message:\n${content}\n\nTutor response:`;
    const answer = String(await this.ai.generate(prompt, { temperature: 0.35, maxTokens: 1800, requestPath: "conversational_learning" }) || "").trim();
    if (!answer) throw new Error("The tutor returned an empty answer. Please retry.");
    const createdAt = new Date();
    const updated = await this.sessionModel.findOneAndUpdate(
      { userId, sessionId, conversationMode: true },
      { $push: { conversationMessages: { $each: [
        { role: "user", content, kind: "message", createdAt },
        { role: "assistant", content: answer, kind: "message", createdAt: new Date() },
      ] } } },
      { new: true },
    );
    if (!updated) throw new Error("Conversation not found.");
    return { conversation: safeSession(updated), answer, personalized: personalization.available };
  }

  async createActivity({ userId, sessionId, kind, topic } = {}) {
    if (!["quiz", "exercise"].includes(kind)) throw new Error("Activity must be quiz or exercise.");
    const session = await this.getOwnedSession(userId, sessionId);
    const careerContext = await this.career.getContext(userId).catch(() => null);
    const personalization = buildPersonalization(careerContext);
    const activityTopic = String(topic || session.title).trim().slice(0, 120);
    const context = `Topic: ${session.title}. Activity focus: ${activityTopic}. Learner level: ${session.level}. Personalization: ${JSON.stringify(personalization)}.`;
    if (kind === "quiz") {
      const raw = await this.ai.generate(`Create 3 multiple-choice questions for this learner. ${context}\nReturn only JSON: {"questions":[{"question":"...","options":["...","...","...","..."],"answer":"exact option text","explanation":"useful explanation"}]}. Questions must test the requested topic and answers must be unambiguous.`, { temperature: 0.25, maxTokens: 1300, requestPath: "conversational_learning_quiz" });
      const quiz = validateQuiz(raw);
      const createdAt = new Date();
      const saved = await this.sessionModel.findOneAndUpdate(
        { userId, sessionId, conversationMode: true },
        { $set: { quiz, quizCompleted: false, quizScore: null, quizAnswers: [], quizResults: [] }, $push: { conversationMessages: { role: "assistant", kind: "quiz", content: `Quiz: ${activityTopic}`, createdAt } } },
        { new: true },
      );
      if (!saved) throw new Error("Conversation not found.");
      return { kind, sessionId, quiz: quiz.map(({ answer, ...question }) => question), conversation: safeSession(saved) };
    }
    const answer = String(await this.ai.generate(`Create one useful hands-on learning exercise. ${context}\nState the task, constraints, and what the learner should submit. Do not claim the learner completed it. Use concise Markdown.`, { temperature: 0.35, maxTokens: 1000, requestPath: "conversational_learning_exercise" }) || "").trim();
    if (!answer) throw new Error("The tutor could not create an exercise. Please retry.");
    const saved = await this.sessionModel.findOneAndUpdate(
      { userId, sessionId, conversationMode: true },
      { $push: { conversationMessages: { role: "assistant", kind: "exercise", content: answer, createdAt: new Date() } } },
      { new: true },
    );
    if (!saved) throw new Error("Conversation not found.");
    return { kind, sessionId, answer, conversation: safeSession(saved) };
  }
}

module.exports = { ConversationalTutorService, conversationalTutorService: new ConversationalTutorService(), buildPersonalization, validateQuiz, MAX_HISTORY_MESSAGES };
