"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { ConversationalTutorService } = require("../services/learning/conversationalTutor.service");
const { LearningSessionService } = require("../services/learning/learningSession.service");

function memorySessions() {
  const items = [];
  const matches = (item, filter) => Object.entries(filter || {}).every(([key, value]) => item[key] === value);
  return {
    items,
    async create(value) {
      const item = { ...value, _id: String(items.length + 1), createdAt: new Date(), updatedAt: new Date(), save: async function save() { return this; } };
      items.push(item);
      return item;
    },
    async findOne(filter) { return items.find((item) => matches(item, filter)) || null; },
    async findOneAndUpdate(filter, update) {
      const item = items.find((candidate) => matches(candidate, filter));
      if (!item) return null;
      if (update.$set) Object.assign(item, update.$set);
      if (update.$push?.conversationMessages?.$each) item.conversationMessages.push(...update.$push.conversationMessages.$each);
      else if (update.$push?.conversationMessages) item.conversationMessages.push(update.$push.conversationMessages);
      item.updatedAt = new Date();
      return item;
    },
    find(filter) {
      let results = items.filter((item) => matches(item, filter));
      const query = {
        sort() { results = results.slice().reverse(); return query; },
        limit(value) { results = results.slice(0, value); return query; },
        lean() { return Promise.resolve(results); },
      };
      return query;
    },
  };
}

const quiz = { questions: [0, 1, 2].map((index) => ({
  question: `Question ${index + 1} about arrays?`,
  options: ["Correct concept", "Wrong one", "Another wrong answer", "Last wrong choice"],
  answer: "Correct concept",
  explanation: "Arrays preserve ordered elements and support indexed access.",
})) };

function setup({ generate, context, store = memorySessions() } = {}) {
  const prompts = [];
  const service = new ConversationalTutorService({
    sessionModel: store,
    ai: { generate: async (prompt) => { prompts.push(prompt); if (generate) return generate(prompt); return "A clear answer with a concrete example."; } },
    career: { getContext: async () => context === undefined ? ({ targetRole: "Backend Engineer", skills: ["JavaScript"], skillEvidence: [{ skill: "JavaScript", sources: ["resume", "profile"], evidence: [{ detail: "private source text must not be sent" }] }], profile: { personal: { email: "private@example.test" } }, resume: { title: "private resume title" }, skillGap: { gaps: [{ skill: "SQL", priority: "HIGH" }] }, learning: { weakAreas: ["database joins"] }, practice: { weakAreas: ["arrays"] } }) : context },
  });
  return { service, store, prompts };
}

test("conversation creation, continuation, and history persist under the owner", async () => {
  const app = setup();
  const created = await app.service.createConversation({ userId: "user-a", topic: "Negotiation", level: "intermediate" });
  await app.service.sendMessage({ userId: "user-a", sessionId: created.sessionId, message: "How should I prepare?" });
  const session = await app.service.getConversation({ userId: "user-a", sessionId: created.sessionId });
  assert.equal(session.messages.length, 2);
  assert.equal(session.messages[0].role, "user");
  assert.equal(session.messages[1].content, "A clear answer with a concrete example.");
  assert.equal(app.prompts[0].includes("How should I prepare?"), true);
  const history = await app.service.listConversations({ userId: "user-a" });
  assert.equal(history.length, 1);
  assert.equal((await app.service.listConversations({ userId: "user-b" })).length, 0);
  await assert.rejects(app.service.getConversation({ userId: "user-b", sessionId: created.sessionId }), /not found/);
});

test("follow-up prompts retain prior turns and use only summarized user career context", async () => {
  const app = setup();
  const created = await app.service.createConversation({ userId: "user-a", topic: "JavaScript closures" });
  await app.service.sendMessage({ userId: "user-a", sessionId: created.sessionId, message: "Explain closures simply." });
  await app.service.sendMessage({ userId: "user-a", sessionId: created.sessionId, message: "Can you show an example?" });
  assert.match(app.prompts[1], /Explain closures simply/);
  assert.match(app.prompts[1], /Can you show an example/);
  assert.match(app.prompts[1], /Backend Engineer/);
  assert.match(app.prompts[1], /database joins/);
  assert.match(app.prompts[1], /resume/);
  assert.doesNotMatch(app.prompts[1], /private source text|private@example.test|private resume title/);
  assert.doesNotMatch(app.prompts[1], /raw resume|email address/i);
});

test("another user's session is not readable or writable", async () => {
  const app = setup();
  const created = await app.service.createConversation({ userId: "user-a", topic: "System design" });
  await assert.rejects(app.service.sendMessage({ userId: "user-b", sessionId: created.sessionId, message: "Read this" }), /not found/);
  assert.equal(app.store.items[0].conversationMessages.length, 0);
});

test("lesson-aware tutor context is verified against the same owner's saved course", async () => {
  const app = setup();
  app.store.items.push({
    _id: "course-a", userId: "user-a", sessionId: "course-a-session", structuredType: "course", title: "Distributed Systems",
    structuredData: { modules: [{ id: "module-a", title: "Consensus", lessons: [{ id: "lesson-a", title: "Leader election", explanation: "A cluster chooses one coordinator so nodes can sequence requests.", keyTakeaways: ["Membership can change"], exercise: "Compare leader-based and leaderless approaches." }] }] },
  });
  const conversation = await app.service.createConversation({ userId: "user-a", topic: "Leader election", courseContext: { courseSessionId: "course-a-session", moduleId: "module-a", lessonId: "lesson-a" } });
  await app.service.sendMessage({ userId: "user-a", sessionId: conversation.sessionId, message: "Why is a coordinator useful?" });
  assert.match(app.prompts[0], /Distributed Systems/);
  assert.match(app.prompts[0], /A cluster chooses one coordinator/);
  await assert.rejects(app.service.createConversation({ userId: "user-b", topic: "Leader election", courseContext: { courseSessionId: "course-a-session", moduleId: "module-a", lessonId: "lesson-a" } }), /Course context not found/);
});

test("provider failure is honest and leaves the user's turn retryable", async () => {
  const app = setup({ generate: async () => { throw new Error("provider unavailable"); } });
  const created = await app.service.createConversation({ userId: "user-a", topic: "Cloud security" });
  await assert.rejects(app.service.sendMessage({ userId: "user-a", sessionId: created.sessionId, message: "Explain least privilege." }), /provider unavailable/);
  assert.equal(app.store.items[0].conversationMessages.length, 0);
});

test("quiz questions are validated and answer keys are hidden until evaluation", async () => {
  const app = setup({ generate: async () => JSON.stringify(quiz) });
  const created = await app.service.createConversation({ userId: "user-a", topic: "Arrays" });
  const activity = await app.service.createActivity({ userId: "user-a", sessionId: created.sessionId, kind: "quiz" });
  assert.equal(activity.quiz.length, 3);
  assert.equal("answer" in activity.quiz[0], false);
  assert.equal(app.store.items[0].quiz[0].answer, "Correct concept");
  let update;
  const evaluator = new LearningSessionService({ sessionModel: app.store, progress: { updateSkillProgress: async (input) => { update = input; return input; } } });
  const result = await evaluator.evaluateSession({ userId: "user-a", sessionId: created.sessionId, answers: quiz.questions.map((question, questionIndex) => ({ questionIndex, selectedOption: question.answer })) });
  assert.equal(result.evaluation.score, 100);
  assert.equal(update.skill, "arrays");
  assert.equal(update.quizScore, 100);
  assert.equal((await app.service.getConversation({ userId: "user-a", sessionId: created.sessionId })).quizCompleted, true);
});

test("invalid quiz payloads and exercise provider failures are rejected without fake activity", async () => {
  const invalid = setup({ generate: async () => JSON.stringify({ questions: [0, 1, 2].map((index) => ({ question: `Bad ${index}`, options: ["a", "b"], answer: "a", explanation: "No" })) }) });
  const created = await invalid.service.createConversation({ userId: "user-a", topic: "Algebra" });
  await assert.rejects(invalid.service.createActivity({ userId: "user-a", sessionId: created.sessionId, kind: "quiz" }), /invalid quiz question/);
  assert.equal(invalid.store.items[0].conversationMessages.length, 0);
  const failed = setup({ generate: async () => "" });
  const second = await failed.service.createConversation({ userId: "user-a", topic: "Writing" });
  await assert.rejects(failed.service.createActivity({ userId: "user-a", sessionId: second.sessionId, kind: "exercise" }), /could not create an exercise/);
  assert.equal(failed.store.items[0].conversationMessages.length, 0);
});
