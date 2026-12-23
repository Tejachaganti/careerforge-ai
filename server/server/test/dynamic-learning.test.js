"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { DynamicLearningService, topicIdentity } = require("../services/learning/dynamicLearning.service");
const { LearningSessionService } = require("../services/learning/learningSession.service");

const lessonFor = (topic) => {
  const correct = `A topic-specific idea about ${topic}`;
  return {
    title: `${topic} learning path`, skill: topic, level: "beginner", objective: `Apply ${topic}`,
    explanation: `A grounded explanation of ${topic}.`, quickCheck: [0, 1, 2].map((index) => ({
      question: `Which idea belongs to ${topic} (${index + 1})?`, options: [correct, "unrelated topic", "random choice", "another subject"], answer: correct, explanation: `This checks ${topic}.`,
    })),
    practicalTask: { title: `Practice ${topic}`, description: "Apply the idea", expectedOutcome: "A working result" },
    stages: [{ title: "Foundations", objectives: [`Understand ${topic}`], lesson: "Start with its purpose." }],
  };
};

function memorySessions() {
  const items = [];
  let nextId = 1;
  const matches = (item, filter) => Object.entries(filter || {}).every(([key, value]) => item[key] === value);
  return {
    items,
    async findOne(filter) { return items.find((item) => matches(item, filter)) || null; },
    async findOneAndUpdate(filter, update, options = {}) {
      let item = items.find((candidate) => matches(candidate, filter));
      if (!item && options.upsert) {
        item = { _id: String(nextId++), ...update.$setOnInsert, save: async () => {} };
        items.push(item);
      } else if (!item) return null;
      if (update.$set) Object.assign(item, update.$set);
      return item;
    },
    async deleteOne(filter) {
      const index = items.findIndex((item) => matches(item, filter));
      if (index >= 0) items.splice(index, 1);
      return { deletedCount: index >= 0 ? 1 : 0 };
    },
  };
}

function makeService({ store = memorySessions(), generate, sessionService } = {}) {
  let aiCalls = 0;
  const service = new DynamicLearningService({
    ai: { generate: async (prompt) => { aiCalls++; return generate ? generate(prompt) : JSON.stringify(lessonFor(prompt.match(/for "([^"]+)"/)?.[1] || "topic")); } },
    career: { getContext: async () => ({ targetRole: "Backend Engineer" }) },
    progress: { getProgress: async () => ({ skills: [] }), updateSkillProgress: async () => ({}) },
    resources: { getResources: () => [] },
    sessionModel: store,
    sessionService: sessionService || { evaluateSession: async () => ({}) },
  });
  return { service, store, get aiCalls() { return aiCalls; } };
}

test("first open generates and persists the exact lesson; reopening skips AI", async () => {
  const app = makeService();
  const first = await app.service.generateTopic({ userId: "user-a", topic: "RAG" });
  const second = await app.service.generateTopic({ userId: "user-a", topic: "rag" });
  assert.equal(app.aiCalls, 1);
  assert.equal(first.sessionId, second.sessionId);
  assert.equal(first.explanation, second.explanation);
  assert.equal(first.title, second.title);
  assert.equal(app.store.items.length, 1);
  assert.ok(app.store.items[0].topicIdentity);
  assert.equal(app.store.items[0].quiz[0].answer, "A topic-specific idea about RAG");
  assert.ok(!("answer" in second.quickCheck[0]));
});

test("saved lesson records are isolated by authenticated user", async () => {
  const app = makeService();
  const first = await app.service.generateTopic({ userId: "user-a", topic: "Recursion" });
  const other = await app.service.generateTopic({ userId: "user-b", topic: "Recursion" });
  assert.notEqual(first.sessionId, other.sessionId);
  assert.equal(app.store.items.length, 2);
  assert.equal(app.store.items.filter((item) => item.userId === "user-a").length, 1);
  assert.equal(app.store.items.filter((item) => item.userId === "user-b").length, 1);
});

test("an incomplete saved record is regenerated in place while complete records are preserved", async () => {
  const store = memorySessions();
  const identity = topicIdentity("promises");
  store.items.push({
    _id: "incomplete-1", userId: "user-a", topicIdentity: identity, dynamicTopic: true,
    generationStatus: "ready", generationToken: null, sessionId: "old-session", skill: "promises", level: "beginner",
    topicContent: { title: "Incomplete", explanation: "", quickCheck: [] }, quiz: [],
  });
  const app = makeService({ store });
  const regenerated = await app.service.generateTopic({ userId: "user-a", topic: "promises" });
  assert.equal(app.aiCalls, 1);
  assert.equal(regenerated.title, "promises learning path");
  assert.equal(store.items.length, 1);
  assert.equal(store.items[0]._id, "incomplete-1");
});

test("normalized identity keeps similar but distinct topics separate", async () => {
  assert.notEqual(topicIdentity("C"), topicIdentity("C++"));
  assert.notEqual(topicIdentity("Node.js"), topicIdentity("Node js"));
  assert.notEqual(topicIdentity("SQL-indexing"), topicIdentity("SQL indexing"));
  const app = makeService();
  const c = await app.service.generateTopic({ userId: "user-a", topic: "C" });
  const cpp = await app.service.generateTopic({ userId: "user-a", topic: "C++" });
  assert.notEqual(c.sessionId, cpp.sessionId);
  assert.equal(app.store.items.length, 2);
});

test("knowledge-check answers, result, score and session progress resume", async () => {
  const store = memorySessions();
  const evaluator = new LearningSessionService({
    sessionModel: store,
    progress: { updateSkillProgress: async ({ progress, quizScore }) => ({ progress, quizScore }) },
  });
  const app = makeService({ store, sessionService: evaluator });
  const lesson = await app.service.generateTopic({ userId: "user-a", topic: "SQL indexing" });
  const answers = lesson.quickCheck.map((_, questionIndex) => ({ questionIndex, selectedOption: "A topic-specific idea about SQL indexing" }));
  const result = await app.service.recordKnowledgeCheck({ userId: "user-a", sessionId: lesson.sessionId, answers });
  assert.equal(result.evaluation.score, 100);
  const resumed = await app.service.generateTopic({ userId: "user-a", topic: "SQL indexing" });
  assert.equal(app.aiCalls, 1);
  assert.equal(resumed.learningState.quizCompleted, true);
  assert.equal(resumed.learningState.quizScore, 100);
  assert.equal(resumed.learningState.answers.length, 3);
  assert.equal(resumed.learningState.results.length, 3);
  await assert.rejects(app.service.recordKnowledgeCheck({ userId: "user-b", sessionId: lesson.sessionId, answers }), /not found/);
});

test("curated topics still resolve locally", async () => {
  const { resolveDynamicTopic } = await import("../../../client/src/services/curriculum/dynamicTopicEngine.js");
  assert.equal(resolveDynamicTopic("langgraph").id, "dyn-langgraph");
  assert.equal(resolveDynamicTopic("a topic with no local blueprint"), null);
});

test("provider failure and invalid output remain explicit and remove only the failed reservation", async () => {
  for (const generate of [async () => { throw new Error("provider unavailable"); }, async () => "not JSON"]) {
    const app = makeService({ generate });
    await assert.rejects(app.service.generateTopic({ userId: "user-a", topic: "transformers" }));
    assert.equal(app.store.items.length, 0);
  }
});

test("concurrent opens share one reservation and one generated lesson", async () => {
  let generated = 0;
  const app = makeService({ generate: async (prompt) => {
    generated++;
    await new Promise((resolve) => setTimeout(resolve, 30));
    return JSON.stringify(lessonFor(prompt.match(/for "([^"]+)"/)?.[1] || "topic"));
  } });
  const [first, second] = await Promise.all([
    app.service.generateTopic({ userId: "user-a", topic: "MongoDB indexing" }),
    app.service.generateTopic({ userId: "user-a", topic: "MongoDB indexing" }),
  ]);
  assert.equal(generated, 1);
  assert.equal(first.sessionId, second.sessionId);
  assert.equal(first.explanation, second.explanation);
  assert.equal(app.store.items.length, 1);
});
