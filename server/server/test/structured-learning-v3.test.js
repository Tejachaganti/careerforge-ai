"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { StructuredLearningService, normalizeCourse, validatePath } = require("../services/learning/structuredLearning.service");

const question = (label) => ({ question: `About ${label}?`, options: [`${label} answer`, "Wrong A", "Wrong B", "Wrong C"], answer: `${label} answer`, explanation: `${label} is the correct concept because it follows the lesson.` });
function courseFixture() {
  return {
    title: "Arrays in Practice", description: "Learn array fundamentals and applications.", skill: "Arrays", level: "beginner", estimatedHours: 5,
    prerequisites: ["Basic programming"], objectives: ["Explain arrays", "Use indexed access"],
    modules: [0, 1].map((moduleIndex) => ({ title: `Module ${moduleIndex + 1}`, objective: "Build ordered reasoning", lessons: [0, 1].map((lessonIndex) => ({
      id: `m${moduleIndex + 1}-l${lessonIndex + 1}`, title: `Lesson ${moduleIndex + 1}.${lessonIndex + 1}`, explanation: "Arrays hold ordered values that can be read or changed using an index. A clear example demonstrates how the first element is stored at index zero.", examples: ["const values = [2, 4];"], keyTakeaways: ["Indexes start at zero"], knowledgeCheck: [question(`lesson-${moduleIndex}-${lessonIndex}-a`), question(`lesson-${moduleIndex}-${lessonIndex}-b`)], exercise: "Inspect an array and explain the index of each value.",
    })) })),
    assessment: [question("final-a"), question("final-b"), question("final-c")],
  };
}

function pathFixture() {
  return { title: "Backend Foundations", description: "A path toward backend engineering.", goal: "Backend engineer", level: "beginner", courses: [0, 1, 2].map((index) => ({ title: `Course ${index + 1}`, skill: `Skill ${index + 1}`, description: "Ordered course", level: index ? "intermediate" : "beginner", estimatedHours: 6, prerequisites: index ? [`Course ${index}`] : [], objectives: ["Build a foundation"], modules: [{ title: `Unit ${index + 1}`, topics: ["Purpose", "Application"] }] })) };
}

function memorySessions() {
  const items = [];
  const matches = (record, filter) => Object.entries(filter || {}).every(([key, value]) => {
    if (value && typeof value === "object" && "$in" in value) return value.$in.includes(record[key]);
    return record[key] === value;
  });
  return {
    items,
    async create(data) { const record = { ...data, _id: String(items.length + 1), createdAt: new Date(), updatedAt: new Date() }; items.push(record); return record; },
    async findOne(filter) { return items.find((record) => matches(record, filter)) || null; },
    async findOneAndUpdate(filter, update) {
      const record = items.find((candidate) => matches(candidate, filter));
      if (!record) return null;
      for (const [key, value] of Object.entries(update.$set || {})) {
        const parts = key.split(".");
        let current = record;
        while (parts.length > 1) { const part = parts.shift(); current[part] ||= {}; current = current[part]; }
        current[parts[0]] = value;
      }
      record.updatedAt = new Date();
      return record;
    },
    find(filter) {
      let results = items.filter((record) => matches(record, filter));
      const query = { sort() { results = results.slice().reverse(); return query; }, limit(count) { results = results.slice(0, count); return query; }, lean() { return Promise.resolve(results); } };
      return query;
    },
  };
}

function setup({ generate, context } = {}) {
  const store = memorySessions();
  const prompts = [];
  const progressUpdates = [];
  const service = new StructuredLearningService({
    sessions: store,
    ai: { generate: async (prompt) => { prompts.push(prompt); if (generate) return generate(prompt); return JSON.stringify(prompt.includes("ordered personalized learning path") ? pathFixture() : courseFixture()); } },
    career: { getContext: async () => context || ({ targetRole: "Backend Engineer", skills: ["JavaScript"], skillGap: { gaps: [{ skill: "Arrays", priority: "HIGH", reason: "Required for problem solving" }] }, learning: { weakAreas: ["index boundaries"] }, resume: { title: "private resume", ats: { privateText: "sensitive" } }, profile: { personal: { email: "private@example.test" } } }) },
    resources: { getResources: () => [{ title: "Trusted docs", provider: "Docs", url: "https://example.test/docs", description: "Official guide", level: "beginner" }, { title: "No URL", provider: "bad", url: null }] },
    progress: { updateSkillProgress: async (input) => { progressUpdates.push(input); return input; } },
  });
  return { service, store, prompts, progressUpdates };
}

function answersFor(questions, answerIndex = 0) {
  return questions.map((item, questionIndex) => ({ questionIndex, selectedOption: item.options[answerIndex] }));
}

test("validates course structure and rejects incomplete generated content", () => {
  const normalized = normalizeCourse(courseFixture(), { requireComplete: true });
  assert.equal(normalized.modules.length, 2);
  assert.equal(normalized.modules[0].lessons[0].knowledgeCheck.length, 2);
  assert.throws(() => normalizeCourse({ title: "Broken", modules: [{ title: "Empty", lessons: [{ title: "No explanation" }] }] }, { requireComplete: true }), /incomplete/);
  assert.throws(() => normalizeCourse({ title: "Bad quiz", modules: [{ title: "One", lessons: [{ title: "Lesson", explanation: "Long enough explanation that is more than forty characters for a valid lesson", knowledgeCheck: [{ question: "Q", options: ["A", "B"], answer: "C" }] }] }] }, { requireComplete: true }), /knowledge checks/);
});

test("AI course generation uses personalized career context and saves an answer-safe course", async () => {
  const app = setup();
  const saved = await app.service.generateCourse({ userId: "user-a", topic: "Arrays", level: "beginner", goal: "Prepare for backend interviews" });
  assert.equal(saved.type, "course");
  assert.equal(saved.progress.enrollmentStatus, "generated");
  assert.equal(saved.data.modules.length, 2);
  assert.equal(saved.data.resources[0].verified, true);
  assert.equal("answer" in saved.data.assessment[0], false);
  assert.match(app.prompts[0], /Backend Engineer/);
  assert.match(app.prompts[0], /index boundaries/);
  assert.doesNotMatch(app.prompts[0], /private@example.test|private resume|sensitive/);
});

test("path generation validates ordered courses and records path state", async () => {
  const app = setup();
  const path = await app.service.generatePath({ userId: "user-a", goal: "Become a backend engineer" });
  assert.equal(path.type, "path");
  assert.equal(path.data.courses.length, 3);
  assert.deepEqual(path.data.courses.map((item) => item.order), [1, 2, 3]);
  assert.throws(() => validatePath({ title: "Short", courses: pathFixture().courses.slice(0, 2) }), /3 to ten/);
});

test("catalog enrollment is idempotent and isolated by user", async () => {
  const app = setup();
  const first = await app.service.enrollCatalogCourse({ userId: "user-a", course: { ...courseFixture(), id: "catalog-arrays" } });
  const same = await app.service.enrollCatalogCourse({ userId: "user-a", course: { ...courseFixture(), id: "catalog-arrays" } });
  assert.equal(first.sessionId, same.sessionId);
  assert.equal(app.store.items.length, 1);
  assert.equal(first.progress.enrollmentStatus, "enrolled");
  await assert.rejects(app.service.get({ userId: "user-b", sessionId: first.sessionId }), /not found/);
  assert.equal((await app.service.list({ userId: "user-b" })).length, 0);
});

test("lesson completion requires enrollment and evidence, and persists only a passing check", async () => {
  const app = setup();
  const course = await app.service.enrollCatalogCourse({ userId: "user-a", course: courseFixture() });
  await app.service.enroll({ userId: "user-a", sessionId: course.sessionId });
  const firstLesson = course.data.modules[0].lessons[0];
  const failed = await app.service.completeLesson({ userId: "user-a", sessionId: course.sessionId, lessonId: firstLesson.id, answers: answersFor(firstLesson.knowledgeCheck, 1) });
  assert.equal(failed.completed, false);
  assert.equal(failed.evaluation.score, 0);
  assert.equal(failed.course.progress.assessmentAttempts.length, 1);
  const passed = await app.service.completeLesson({ userId: "user-a", sessionId: course.sessionId, lessonId: firstLesson.id, answers: answersFor(firstLesson.knowledgeCheck) });
  assert.equal(passed.completed, true);
  assert.deepEqual(passed.course.progress.completedLessonIds, [firstLesson.id]);
  assert.equal(passed.course.progress.assessmentAttempts.length, 2);
  assert.equal(app.progressUpdates.at(-1).skill, "Arrays");
  await assert.rejects(app.service.completeLesson({ userId: "user-b", sessionId: course.sessionId, lessonId: firstLesson.id, answers: answersFor(firstLesson.knowledgeCheck) }), /not found/);
});

test("reflection is required when a catalog lesson has no knowledge check", async () => {
  const app = setup();
  const raw = { id: "reflection-course", title: "Writing", skill: "Writing", modules: [{ title: "Drafting", lessons: [{ id: "draft", title: "Make a draft", explanation: "Learn to outline and write a clear first draft." }] }] };
  const course = await app.service.enrollCatalogCourse({ userId: "user-a", course: raw });
  await assert.rejects(app.service.completeLesson({ userId: "user-a", sessionId: course.sessionId, lessonId: "draft" }), /reflection/);
  const result = await app.service.completeLesson({ userId: "user-a", sessionId: course.sessionId, lessonId: "draft", reflection: "I created an outline and revised the main idea." });
  assert.equal(result.completed, true);
  assert.equal(result.course.progress.progress, 100);
});

test("course assessment attempts and results persist and count toward completion only after lessons", async () => {
  const app = setup();
  const course = await app.service.enrollCatalogCourse({ userId: "user-a", course: courseFixture() });
  await app.service.enroll({ userId: "user-a", sessionId: course.sessionId });
  const failed = await app.service.assess({ userId: "user-a", sessionId: course.sessionId, scope: "course", answers: answersFor(course.data.assessment, 1) });
  assert.equal(failed.evaluation.score, 0);
  assert.equal(failed.courseCompleted, false);
  assert.equal(failed.course.progress.assessmentAttempts.length, 1);
  const stored = app.store.items[0];
  for (const module of stored.structuredData.modules) for (const lesson of module.lessons) await app.service.completeLesson({ userId: "user-a", sessionId: course.sessionId, lessonId: lesson.id, answers: answersFor(lesson.knowledgeCheck) });
  const passed = await app.service.assess({ userId: "user-a", sessionId: course.sessionId, scope: "course", answers: answersFor(course.data.assessment) });
  assert.equal(passed.evaluation.score, 100);
  assert.equal(passed.courseCompleted, true);
  assert.equal(passed.course.status, "completed");
  assert.equal(passed.course.progress.assessmentAttempts.length, 6);
  assert.equal(app.progressUpdates.at(-1).quizScore, 100);
});

test("module assessments use the shared evaluator and persist owner-scoped attempts", async () => {
  const app = setup();
  const course = await app.service.enrollCatalogCourse({ userId: "user-a", course: courseFixture() });
  await app.service.enroll({ userId: "user-a", sessionId: course.sessionId });
  const result = await app.service.assess({ userId: "user-a", sessionId: course.sessionId, scope: "module", scopeId: course.data.modules[0].id, answers: answersFor(course.data.modules[0].lessons.flatMap((lesson) => lesson.knowledgeCheck)) });
  assert.equal(result.evaluation.score, 100);
  assert.equal(result.attempt.scope, "module");
  assert.equal(result.course.progress.assessmentAttempts.length, 1);
  await assert.rejects(app.service.assess({ userId: "user-b", sessionId: course.sessionId, scope: "course", answers: [] }), /not found/);
});

test("linked course completion updates path completion and progress", async () => {
  const app = setup();
  const path = await app.service.generatePath({ userId: "user-a", goal: "Backend engineer" });
  await app.service.enroll({ userId: "user-a", sessionId: path.sessionId });
  const firstPathCourse = path.data.courses[0];
  const linkedCourse = await app.service.generateCourse({ userId: "user-a", topic: firstPathCourse.title, goal: path.data.goal, level: firstPathCourse.level, pathSessionId: path.sessionId, pathCourseId: firstPathCourse.id });
  await app.service.enroll({ userId: "user-a", sessionId: linkedCourse.sessionId });
  const storedCourse = app.store.items.find((item) => item.sessionId === linkedCourse.sessionId);
  for (const module of storedCourse.structuredData.modules) for (const lesson of module.lessons) await app.service.completeLesson({ userId: "user-a", sessionId: linkedCourse.sessionId, lessonId: lesson.id, answers: answersFor(lesson.knowledgeCheck) });
  await app.service.assess({ userId: "user-a", sessionId: linkedCourse.sessionId, scope: "course", answers: answersFor(linkedCourse.data.assessment) });
  const savedPath = await app.service.get({ userId: "user-a", sessionId: path.sessionId });
  assert.deepEqual(savedPath.progress.completedCourseIds, [firstPathCourse.id]);
  assert.equal(savedPath.progress.progress, 33);
});
