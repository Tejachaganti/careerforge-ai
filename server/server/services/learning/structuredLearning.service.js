"use strict";

const crypto = require("node:crypto");
const AI = require("../../ai");
const LearningSession = require("../../models/LearningSession");
const { careerContextService } = require("../career/careerContext.service");
const { learningResourceService } = require("./learningResource.service");
const { learningEvaluationService } = require("./learningEvaluation.service");
const { learningProgressService } = require("./learningProgress.service");

function plain(record) { return record?.toObject ? record.toObject() : record; }
function cleanJson(value) { return String(value || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim(); }
function slug(value) { return String(value || "course").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "course"; }
function list(value, max = 12) { return Array.isArray(value) ? value.map((item) => typeof item === "string" ? item.trim() : item).filter(Boolean).slice(0, max) : []; }

function normalizeQuestion(question, index = 0) {
  const options = Array.isArray(question?.options) ? question.options.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 6) : [];
  let answer = question?.answer ?? question?.correctAnswer;
  if (typeof answer === "number" && options[answer] !== undefined) answer = options[answer];
  if (typeof answer === "string" && /^[A-D]$/i.test(answer.trim())) answer = options[answer.trim().toUpperCase().charCodeAt(0) - 65];
  answer = String(answer || "").trim();
  if (!String(question?.question || "").trim() || options.length < 2 || new Set(options.map((option) => option.toLowerCase())).size !== options.length || !answer || !options.some((option) => option.toLowerCase() === answer.toLowerCase())) return null;
  const matchedAnswer = options.find((option) => option.toLowerCase() === answer.toLowerCase());
  return {
    question: String(question.question).trim().slice(0, 900),
    options: options.slice(0, 6),
    answer: matchedAnswer,
    explanation: String(question.explanation || "Review the lesson explanation and compare each option against the concept.").trim().slice(0, 1400),
    id: String(question.id || `q-${index + 1}`).slice(0, 80),
  };
}

function normalizeCourse(input, { requireComplete = false } = {}) {
  if (!input || typeof input !== "object") throw new Error("Course data is missing.");
  const title = String(input.title || input.name || "").trim().slice(0, 140);
  const rawModules = Array.isArray(input.modules) ? input.modules : [];
  if (!title || rawModules.length < 1 || rawModules.length > 16) throw new Error("Course needs a title and at least one valid module.");
  const modules = rawModules.map((module, moduleIndex) => {
    const moduleTitle = String(module?.title || module?.name || "").trim().slice(0, 140);
    const rawLessons = Array.isArray(module?.lessons) ? module.lessons : [];
    if (!moduleTitle || rawLessons.length < 1 || rawLessons.length > 20) throw new Error(`Module ${moduleIndex + 1} is missing lessons.`);
    const lessons = rawLessons.map((lesson, lessonIndex) => {
      const lessonTitle = String(lesson?.title || lesson?.name || "").trim().slice(0, 160);
      const explanation = String(lesson?.explanation || lesson?.content || lesson?.body || "").trim().slice(0, 12000);
      if (!lessonTitle || (requireComplete && explanation.length < 40)) throw new Error(`Lesson ${moduleIndex + 1}.${lessonIndex + 1} is incomplete.`);
      const checksSource = lesson?.knowledgeCheck || lesson?.quickCheck || lesson?.assessment || [];
      const knowledgeCheck = list(checksSource, 5).map(normalizeQuestion).filter(Boolean);
      if (requireComplete && knowledgeCheck.length < 2) throw new Error(`Lesson ${moduleIndex + 1}.${lessonIndex + 1} needs at least two valid knowledge checks.`);
      const codeExample = lesson?.codeExample && typeof lesson.codeExample === "object"
        ? { title: String(lesson.codeExample.title || "Example").slice(0, 120), code: String(lesson.codeExample.code || "").slice(0, 6000), explanation: String(lesson.codeExample.explanation || "").slice(0, 1000) }
        : null;
      return {
        id: String(lesson.id || `${slug(moduleTitle)}-${lessonIndex + 1}`).slice(0, 100),
        title: lessonTitle,
        explanation,
        examples: list(lesson.examples, 5).map((example) => typeof example === "string" ? { title: "Example", explanation: example.slice(0, 2000) } : { title: String(example?.title || "Example").slice(0, 120), explanation: String(example?.explanation || example?.content || "").slice(0, 2000) }),
        codeExample,
        keyTakeaways: list(lesson.keyTakeaways || lesson.keyConcepts, 10).map((item) => String(item).slice(0, 300)),
        knowledgeCheck,
        exercise: String(lesson.exercise || lesson.practicalTask?.description || "").slice(0, 3000),
      };
    });
    return { id: String(module.id || `module-${moduleIndex + 1}-${slug(moduleTitle)}`).slice(0, 100), title: moduleTitle, objective: String(module.objective || module.description || "").slice(0, 800), lessons };
  });
  const allQuestions = modules.flatMap((module) => module.lessons.flatMap((lesson) => lesson.knowledgeCheck));
  let assessment = list(input.assessment || input.finalAssessment, 12).map(normalizeQuestion).filter(Boolean);
  if (assessment.length === 0) assessment = allQuestions.slice(0, 10);
  if (requireComplete && assessment.length < 3) throw new Error("Course needs at least three valid final assessment questions.");
  const estimatedHours = Number(input.estimatedHours ?? input.durationHours ?? 8);
  return {
    id: String(input.id || `generated-${slug(title)}-${crypto.randomUUID().slice(0, 8)}`).slice(0, 120),
    title,
    description: String(input.description || input.summary || "").trim().slice(0, 1800),
    skill: String(input.skill || input.primarySkill || title).trim().slice(0, 100),
    level: ["beginner", "intermediate", "advanced"].includes(String(input.level || input.difficulty).toLowerCase()) ? String(input.level || input.difficulty).toLowerCase() : "beginner",
    prerequisites: list(input.prerequisites, 12).map((item) => String(item).slice(0, 180)),
    objectives: list(input.objectives || input.learningObjectives, 12).map((item) => String(item).slice(0, 300)),
    estimatedHours: Number.isFinite(estimatedHours) ? Math.max(1, Math.min(400, estimatedHours)) : 8,
    modules,
    assessment,
    completionCriteria: { requiredLessonCompletion: true, passingAssessmentScore: 70 },
  };
}

function validatePath(input, { minCourses = 3 } = {}) {
  const title = String(input?.title || "").trim().slice(0, 140);
  const rawCourses = Array.isArray(input?.courses) ? input.courses : [];
  if (!title || rawCourses.length < minCourses || rawCourses.length > 10) throw new Error(`A learning path needs a title and ${minCourses} to ten ordered courses.`);
  const courses = rawCourses.map((course, index) => {
    const courseTitle = String(course?.title || "").trim().slice(0, 140);
    const modules = list(course?.modules, 12).map((module) => typeof module === "string" ? { title: module, topics: [] } : { title: String(module?.title || "").slice(0, 140), topics: list(module?.topics || module?.lessons, 10).map((topic) => String(topic).slice(0, 180)) });
    if (!courseTitle || modules.length < 1 || modules.some((module) => !module.title)) throw new Error(`Learning path course ${index + 1} is incomplete.`);
    return {
      id: `${slug(courseTitle)}-${index + 1}`,
      order: index + 1,
      title: courseTitle,
      skill: String(course.skill || courseTitle).slice(0, 100),
      description: String(course.description || "").slice(0, 1200),
      level: ["beginner", "intermediate", "advanced"].includes(String(course.level).toLowerCase()) ? String(course.level).toLowerCase() : "beginner",
      estimatedHours: Math.max(1, Math.min(300, Number(course.estimatedHours) || 8)),
      prerequisites: list(course.prerequisites, 8).map((item) => String(item).slice(0, 180)),
      objectives: list(course.objectives, 8).map((item) => String(item).slice(0, 240)),
      modules,
    };
  });
  const rawLevel = String(input.level || "beginner").toLowerCase();
  const level = ["beginner", "intermediate", "advanced"].includes(rawLevel) ? rawLevel : "beginner";
  return { id: `path-${slug(title)}-${crypto.randomUUID().slice(0, 8)}`, title, description: String(input.description || "").slice(0, 1600), goal: String(input.goal || "").slice(0, 500), level, courses, estimatedHours: courses.reduce((sum, course) => sum + course.estimatedHours, 0) };
}

function publicCourse(course) {
  return { ...course, assessment: (course.assessment || []).map(({ answer, ...question }) => question), modules: course.modules.map((module) => ({ ...module, lessons: module.lessons.map((lesson) => ({ ...lesson, knowledgeCheck: lesson.knowledgeCheck.map(({ answer, ...question }) => question) })) })) };
}

function publicRecord(record) {
  const value = plain(record);
  if (!value) return null;
  return {
    sessionId: value.sessionId,
    type: value.structuredType,
    catalogId: value.catalogId || null,
    title: value.title,
    skill: value.skill,
    level: value.level,
    data: value.structuredType === "course" ? publicCourse(value.structuredData) : value.structuredData,
    progress: value.structuredProgress || {},
    status: value.status,
    createdAt: value.createdAt || value.startedAt,
    updatedAt: value.updatedAt,
  };
}

function compactCareerContext(context) {
  if (!context) return { available: false };
  return {
    available: true,
    targetRole: context.targetRole || null,
    skills: (context.skills || []).slice(0, 30),
    skillGaps: (context.skillGap?.gaps || []).slice(0, 10).map((gap) => ({ skill: gap.skill, reason: gap.reason, priority: gap.priority })),
    learningWeakAreas: (context.learning?.weakAreas || []).slice(0, 8),
  };
}

class StructuredLearningService {
  constructor({ ai = AI, sessions = LearningSession, career = careerContextService, resources = learningResourceService, evaluation = learningEvaluationService, progress = learningProgressService } = {}) {
    Object.assign(this, { ai, sessions, career, resources, evaluation, progress });
  }

  async list({ userId } = {}) {
    if (!userId) throw new Error("userId is required.");
    const records = await this.sessions.find({ userId, structuredType: { $in: ["course", "path"] } }).sort({ updatedAt: -1, createdAt: -1 }).limit(100).lean();
    return (records || []).map(publicRecord);
  }

  async get({ userId, sessionId } = {}) {
    if (!userId || !sessionId) throw new Error("userId and sessionId are required.");
    const record = await this.sessions.findOne({ userId, sessionId, structuredType: { $in: ["course", "path"] } });
    if (!record) throw new Error("Learning item not found.");
    return publicRecord(record);
  }

  async generatePath({ userId, goal, level = "beginner" } = {}) {
    const cleanGoal = String(goal || "").trim().slice(0, 180);
    if (!userId || !cleanGoal) throw new Error("A learning goal is required.");
    const context = compactCareerContext(await this.career.getContext(userId).catch(() => null));
    const raw = await this.ai.generate(`Design a coherent, ordered personalized learning path for the learner goal: ${cleanGoal}. Starting level: ${level}. User-scoped context: ${JSON.stringify(context)}. Return only JSON with title, description, goal, level and 3-6 courses. Each course needs title, skill, description, level, estimatedHours, prerequisites, objectives, and 2-5 ordered modules with title and topic bullet strings. Move from foundations to advanced application. Do not invent learner history or claim completion.`, { temperature: 0.3, maxTokens: 2600, requestPath: "structured_learning_path" });
    let path;
    try { path = validatePath(JSON.parse(cleanJson(raw))); } catch (error) { throw error?.message?.startsWith("A learning path") || error?.message?.startsWith("Learning path") ? error : new Error("The AI provider returned an invalid learning path. Please retry."); }
    const sessionId = `path-${crypto.randomUUID()}`;
    const record = await this.sessions.create({ userId, sessionId, skill: `path: ${cleanGoal}`.toLowerCase(), title: path.title, level: path.level, structuredType: "path", structuredData: path, structuredProgress: { enrollmentStatus: "generated", completedCourseIds: [], assessmentAttempts: [], progress: 0 }, status: "in_progress" });
    return publicRecord(record);
  }

  async generateCourse({ userId, topic, goal = "", level = "beginner", pathSessionId = null, pathCourseId = null } = {}) {
    const cleanTopic = String(topic || "").trim().slice(0, 120);
    if (!userId || !cleanTopic) throw new Error("A course topic is required.");
    let parentPath = null;
    if (pathSessionId) {
      parentPath = plain(await this.sessions.findOne({ userId, sessionId: pathSessionId, structuredType: "path" }));
      if (!parentPath || !parentPath.structuredData?.courses?.some((item) => item.id === pathCourseId)) throw new Error("Learning path course not found.");
    }
    const context = compactCareerContext(await this.career.getContext(userId).catch(() => null));
    const raw = await this.ai.generate(`Create a coherent complete course about ${cleanTopic}. Learner goal: ${String(goal || "learn and apply this topic").slice(0, 180)}. Starting level: ${level}. User-scoped context: ${JSON.stringify(context)}. Return only JSON with title, description, skill, level, prerequisites (array), objectives (3-8), estimatedHours, modules (2-8). Each module has title, objective and 2-6 lessons. Each lesson has id, title, explanation (at least 70 words), examples (0-3 string or {title,explanation}), codeExample ({title,code,explanation} or null only when relevant), keyTakeaways (2-5), knowledgeCheck (exactly 2 questions each with question, 4 options, exact answer option, and useful explanation), and exercise. Include a final assessment with 5 questions of the same format. Ensure prerequisite order and progression from fundamentals to application. Never invent user skills, achievements, sources, links or course completion.`, { temperature: 0.25, maxTokens: 5200, requestPath: "structured_course_generation" });
    let course;
    try { course = normalizeCourse(JSON.parse(cleanJson(raw)), { requireComplete: true }); }
    catch { throw new Error("The AI provider returned an incomplete or invalid course. Please retry."); }
    course.resources = this.resources.getResources({ skill: course.skill, level: course.level, limit: 5 }).filter((resource) => resource.url && resource.provider !== "YouTube").map(({ title: resourceTitle, provider, url, description, level: resourceLevel }) => ({ title: resourceTitle, provider, url, description, level: resourceLevel, verified: true }));
    const sessionId = `course-${crypto.randomUUID()}`;
    const record = await this.sessions.create({ userId, sessionId, skill: course.skill.toLowerCase(), title: course.title, level: course.level, structuredType: "course", structuredData: course, structuredProgress: { enrollmentStatus: "generated", completedLessonIds: [], completedModuleIds: [], assessmentAttempts: [], assessmentPassed: false, progress: 0, pathSessionId: parentPath ? pathSessionId : null, pathCourseId: parentPath ? pathCourseId : null }, status: "in_progress" });
    return publicRecord(record);
  }

  async enrollCatalogCourse({ userId, course: input, pathSessionId = null, pathCourseId = null } = {}) {
    if (!userId) throw new Error("userId is required.");
    const course = normalizeCourse(input);
    const catalogId = String(input.id || course.id).slice(0, 120);
    let parentPath = null;
    if (pathSessionId) {
      parentPath = plain(await this.sessions.findOne({ userId, sessionId: pathSessionId, structuredType: "path" }));
      if (!parentPath || !parentPath.structuredData?.courses?.some((item) => item.id === pathCourseId)) throw new Error("Learning path course not found.");
    }
    const existing = await this.sessions.findOne({ userId, structuredType: "course", catalogId });
    if (existing) {
      if (parentPath) {
        const linked = await this.sessions.findOneAndUpdate({ userId, sessionId: existing.sessionId, structuredType: "course" }, { $set: { "structuredProgress.pathSessionId": pathSessionId, "structuredProgress.pathCourseId": pathCourseId } }, { new: true });
        return publicRecord(linked);
      }
      return publicRecord(existing);
    }
    course.id = catalogId;
    course.resources = this.resources.getResources({ skill: course.skill, level: course.level, limit: 5 }).filter((resource) => resource.url && resource.provider !== "YouTube").map(({ title, provider, url, description, level }) => ({ title, provider, url, description, level, verified: true }));
    const record = await this.sessions.create({ userId, sessionId: `course-${crypto.randomUUID()}`, skill: course.skill.toLowerCase(), title: course.title, level: course.level, structuredType: "course", catalogId, structuredData: course, structuredProgress: { enrollmentStatus: "enrolled", completedLessonIds: [], completedModuleIds: [], assessmentAttempts: [], assessmentPassed: false, progress: 0, pathSessionId: parentPath ? pathSessionId : null, pathCourseId: parentPath ? pathCourseId : null }, status: "in_progress" });
    return publicRecord(record);
  }

  async enrollCatalogPath({ userId, path: input } = {}) {
    if (!userId) throw new Error("userId is required.");
    const path = validatePath(input, { minCourses: 1 });
    const catalogId = String(input.id || path.id).slice(0, 120);
    const existing = await this.sessions.findOne({ userId, structuredType: "path", catalogId });
    if (existing) return publicRecord(existing);
    path.id = catalogId;
    const record = await this.sessions.create({ userId, sessionId: `path-${crypto.randomUUID()}`, skill: `path: ${path.title}`.toLowerCase(), title: path.title, level: path.level, structuredType: "path", catalogId, structuredData: path, structuredProgress: { enrollmentStatus: "enrolled", completedCourseIds: [], assessmentAttempts: [], progress: 0 }, status: "in_progress" });
    return publicRecord(record);
  }

  async enroll({ userId, sessionId } = {}) {
    const updated = await this.sessions.findOneAndUpdate({ userId, sessionId, structuredType: { $in: ["course", "path"] } }, { $set: { "structuredProgress.enrollmentStatus": "enrolled" } }, { new: true });
    if (!updated) throw new Error("Learning item not found.");
    return publicRecord(updated);
  }

  async completeLesson({ userId, sessionId, lessonId, answers = [], reflection = "" } = {}) {
    const record = plain(await this.sessions.findOne({ userId, sessionId, structuredType: "course" }));
    if (!record) throw new Error("Course not found.");
    if (record.structuredProgress?.enrollmentStatus !== "enrolled") throw new Error("Enroll in this course before completing lessons.");
    let found;
    for (const module of record.structuredData.modules || []) for (const lesson of module.lessons || []) if (lesson.id === lessonId) found = { module, lesson };
    if (!found) throw new Error("Lesson not found in this course.");
    const completed = new Set(record.structuredProgress?.completedLessonIds || []);
    if (completed.has(lessonId)) return { course: publicRecord(record), completed: true, alreadyCompleted: true };
    let outcome = null;
    if (found.lesson.knowledgeCheck?.length) {
      if (!Array.isArray(answers) || answers.length !== found.lesson.knowledgeCheck.length) throw new Error("Answer every lesson knowledge-check question to complete this lesson.");
      outcome = this.evaluation.evaluateQuiz({ quiz: found.lesson.knowledgeCheck, answers });
      if (outcome.score < 60) {
        const attempt = { id: crypto.randomUUID(), scope: "lesson", scopeId: lessonId, score: outcome.score, correct: outcome.correct, total: outcome.total, results: outcome.results, attemptedAt: new Date() };
        const progress = { ...(record.structuredProgress || {}), assessmentAttempts: [...(record.structuredProgress?.assessmentAttempts || []), attempt].slice(-100) };
        const updated = await this.sessions.findOneAndUpdate({ userId, sessionId, structuredType: "course" }, { $set: { structuredProgress: progress } }, { new: true });
        return { course: publicRecord(updated), completed: false, evaluation: outcome, message: "Review the explanations, then retry this lesson check." };
      }
    } else if (String(reflection || "").trim().length < 20) {
      throw new Error("Write a short reflection of at least 20 characters to complete this lesson.");
    }
    completed.add(lessonId);
    const allLessons = (record.structuredData.modules || []).flatMap((module) => module.lessons || []);
    const completedModules = (record.structuredData.modules || []).filter((module) => module.lessons.every((lesson) => completed.has(lesson.id))).map((module) => module.id);
    const hasAssessment = (record.structuredData.assessment || []).length > 0;
    const lessonRatio = allLessons.length ? completed.size / allLessons.length : 0;
    const progress = Math.round(lessonRatio * (hasAssessment ? 90 : 100) + (record.structuredProgress?.assessmentPassed && hasAssessment ? 10 : 0));
    const courseCompleted = completed.size === allLessons.length && (!hasAssessment || record.structuredProgress?.assessmentPassed);
    const lessonAttempt = outcome ? { id: crypto.randomUUID(), scope: "lesson", scopeId: lessonId, score: outcome.score, correct: outcome.correct, total: outcome.total, results: outcome.results, attemptedAt: new Date() } : null;
    const structuredProgress = { ...(record.structuredProgress || {}), completedLessonIds: [...completed], completedModuleIds: completedModules, assessmentAttempts: lessonAttempt ? [...(record.structuredProgress?.assessmentAttempts || []), lessonAttempt].slice(-100) : record.structuredProgress?.assessmentAttempts || [], progress, lastLessonOutcome: outcome ? { lessonId, score: outcome.score, completedAt: new Date() } : { lessonId, reflectionCompleted: true, completedAt: new Date() } };
    const updated = await this.sessions.findOneAndUpdate({ userId, sessionId, structuredType: "course" }, { $set: { structuredProgress, progress, status: courseCompleted ? "completed" : "in_progress", completedAt: courseCompleted ? new Date() : null } }, { new: true });
    await this.progress.updateSkillProgress({ userId, skill: record.structuredData.skill, progress: Math.round(lessonRatio * (hasAssessment ? 90 : 100)) }).catch(() => null);
    const courseSnapshot = publicRecord(updated);
    await this.syncPathProgress(updated, courseCompleted);
    return { course: courseSnapshot, completed: true, evaluation: outcome };
  }

  async assess({ userId, sessionId, scope = "course", scopeId = null, answers = [] } = {}) {
    const record = plain(await this.sessions.findOne({ userId, sessionId, structuredType: "course" }));
    if (!record) throw new Error("Course not found.");
    if (record.structuredProgress?.enrollmentStatus !== "enrolled") throw new Error("Enroll in this course before taking assessments.");
    let questions = [];
    if (scope === "course") questions = record.structuredData.assessment || [];
    else {
      const modules = record.structuredData.modules || [];
      const targetModules = scope === "module" ? modules.filter((module) => module.id === scopeId) : modules;
      if (scope === "module" && targetModules.length === 0) throw new Error("Module not found in this course.");
      if (scope === "lesson") {
        const lesson = modules.flatMap((module) => module.lessons).find((item) => item.id === scopeId);
        if (!lesson) throw new Error("Lesson not found in this course.");
        questions = lesson.knowledgeCheck || [];
      } else questions = targetModules.flatMap((module) => module.lessons.flatMap((lesson) => lesson.knowledgeCheck || []));
    }
    if (!questions.length) throw new Error("No assessment is available here yet. Start adaptive practice for this topic.");
    const evaluation = this.evaluation.evaluateQuiz({ quiz: questions, answers });
    const attempt = { id: crypto.randomUUID(), scope, scopeId, score: evaluation.score, correct: evaluation.correct, total: evaluation.total, results: evaluation.results, attemptedAt: new Date() };
    const priorProgress = record.structuredProgress || {};
    const assessmentPassed = priorProgress.assessmentPassed || (scope === "course" && evaluation.score >= 70);
    const allLessons = (record.structuredData.modules || []).flatMap((module) => module.lessons || []);
    const lessonRatio = allLessons.length ? (priorProgress.completedLessonIds || []).length / allLessons.length : 0;
    const hasAssessment = (record.structuredData.assessment || []).length > 0;
    const progress = Math.round(lessonRatio * (hasAssessment ? 90 : 100) + (assessmentPassed && hasAssessment ? 10 : 0));
    const courseCompleted = allLessons.length > 0 && (priorProgress.completedLessonIds || []).length === allLessons.length && (!hasAssessment || assessmentPassed);
    const structuredProgress = { ...priorProgress, assessmentAttempts: [...(priorProgress.assessmentAttempts || []), attempt].slice(-100), assessmentPassed, progress };
    const updated = await this.sessions.findOneAndUpdate({ userId, sessionId, structuredType: "course" }, { $set: { structuredProgress, progress, status: courseCompleted ? "completed" : record.status, completedAt: courseCompleted ? new Date() : record.completedAt || null } }, { new: true });
    if (scope === "course" && evaluation.score >= 70) await this.progress.updateSkillProgress({ userId, skill: record.structuredData.skill, progress, quizScore: evaluation.score }).catch(() => null);
    const courseSnapshot = publicRecord(updated);
    await this.syncPathProgress(updated, courseCompleted);
    return { evaluation, attempt, course: courseSnapshot, courseCompleted };
  }

  async syncPathProgress(courseRecord, courseCompleted) {
    const course = plain(courseRecord);
    const pathSessionId = course?.structuredProgress?.pathSessionId;
    const pathCourseId = course?.structuredProgress?.pathCourseId;
    if (!pathSessionId || !pathCourseId || !courseCompleted) return;
    const path = plain(await this.sessions.findOne({ userId: course.userId, sessionId: pathSessionId, structuredType: "path" }));
    if (!path) return;
    const completedCourseIds = new Set(path.structuredProgress?.completedCourseIds || []);
    completedCourseIds.add(pathCourseId);
    const total = path.structuredData?.courses?.length || 0;
    const progress = total ? Math.round(completedCourseIds.size / total * 100) : 0;
    await this.sessions.findOneAndUpdate(
      { userId: course.userId, sessionId: pathSessionId, structuredType: "path" },
      { $set: { "structuredProgress.completedCourseIds": [...completedCourseIds], "structuredProgress.progress": progress, status: total > 0 && completedCourseIds.size >= total ? "completed" : "in_progress", progress } },
      { new: true },
    );
  }
}

module.exports = { StructuredLearningService, structuredLearningService: new StructuredLearningService(), normalizeCourse, validatePath, normalizeQuestion, publicCourse, compactCareerContext };
