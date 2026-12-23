"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { practiceQuestionService } = require("../services/practice/practiceQuestion.service");
const { communicationService } = require("../services/communication/communication.service");
const { InterviewEvaluationService } = require("../services/interview/interviewEvaluation.service");

test("Contract Test: PracticeQuestionService generates valid questions with multiple-choice options", async () => {
  const generated = await practiceQuestionService.generate({
    userId: "66d000000000000000000001",
    type: "technical",
    topic: "JavaScript",
    difficulty: "medium",
    count: 3,
    careerGoal: "Frontend Developer",
  });

  assert.ok(generated);
  assert.equal(generated.type, "technical");
  assert.equal(generated.topic, "JavaScript");
  assert.ok(Array.isArray(generated.questions));
  assert.ok(generated.questions.length > 0);

  for (const q of generated.questions) {
    assert.equal(typeof q.question, "string");
    assert.ok(Array.isArray(q.options));
    assert.equal(q.options.length, 4);
    assert.equal(typeof (q.correctAnswer || q.answer), "string");
    assert.equal(typeof q.explanation, "string");
  }
});

test("Contract Test: CommunicationService responds with real-time coaching metrics", async () => {
  // Use mock AI provider implementing generate()
  const fakeAi = {
    generate: async () => JSON.stringify({
      reply: "Good answer! However, consider explaining how the event loop handles microtasks.",
      correctedSentence: "I have experience implementing asynchronous JavaScript with promises.",
      grammarFeedback: ["Use past tense when discussing previous projects."],
      vocabularyFeedback: ["Use 'architected' instead of 'made'."],
      fluencyFeedback: "Clear speech with minimal hesitation.",
      communicationScore: 85,
      relevanceScore: 90,
      confidenceScore: 80,
      overallScore: 85,
      improvedAnswer: "In my previous role, I architected asynchronous data pipelines using modern async/await patterns.",
      nextQuestion: "Can you elaborate on error handling in async functions?",
    }),
  };

  const commService = new communicationService.constructor({ ai: fakeAi });

  const result = await commService.respond({
    message: "I made async functions in javascript for getting data.",
    conversation: [],
    mode: "interview",
  });

  assert.ok(result);
  assert.equal(typeof result.reply, "string");
  assert.equal(typeof result.correctedSentence, "string");
  assert.ok(Array.isArray(result.grammarFeedback));
  assert.ok(Array.isArray(result.vocabularyFeedback));
  assert.equal(typeof result.communicationScore, "number");
  assert.equal(typeof result.relevanceScore, "number");
  assert.equal(typeof result.confidenceScore, "number");
  assert.equal(typeof result.overallScore, "number");
  assert.equal(typeof result.improvedAnswer, "string");
  assert.equal(typeof result.nextQuestion, "string");
});

test("Contract Test: InterviewEvaluationService evaluates structured mock interview answers", async () => {
  const fakeLlm = {
    getClient: () => ({
      invoke: async () => ({
        content: JSON.stringify({
          technicalScore: 88,
          communicationScore: 90,
          confidenceScore: 85,
          relevanceScore: 92,
          problemSolvingScore: 86,
          overallScore: 89,
          summary: "Candidate demonstrated strong architectural understanding and clear technical communication.",
          strengths: ["Clear explanation of asynchronous event loop", "Structured response format"],
          weakAreas: ["Could provide deeper memory management details"],
          recommendations: ["Review browser garbage collection internals"],
        }),
      }),
    }),
  };

  const evalService = new InterviewEvaluationService({ llm: fakeLlm });

  const evaluation = await evalService.evaluate({
    interviewType: "technical",
    targetRole: "Frontend Developer",
    difficulty: "medium",
    questions: [
      { questionId: "q_1", question: "Explain the JavaScript event loop." },
    ],
    answers: [
      { questionId: "q_1", answer: "The event loop manages the execution of multiple scripts and macro/microtask queues." },
    ],
  });

  assert.ok(evaluation);
  assert.equal(evaluation.overallScore, 89);
  assert.equal(evaluation.technicalScore, 88);
  assert.equal(evaluation.communicationScore, 90);
  assert.equal(evaluation.problemSolvingScore, 86);
  assert.ok(Array.isArray(evaluation.strengths));
  assert.ok(Array.isArray(evaluation.weakAreas));
  assert.ok(Array.isArray(evaluation.recommendations));
});
