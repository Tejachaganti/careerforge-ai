import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  extractCandidateTopics,
  getNaturalAcknowledgement,
  buildStrategicQuestions,
  contextualizeNextQuestion,
  createInterviewContext,
} from "../src/services/interviewStrategy.js";
import questionBankData from "../src/data/questionBankData.js";
import {
  buildCuratedTopicFallback,
  filterQuestionBankCategories,
  filterTopicQuestionsByDifficulty,
  parseTopicQuestionsReply,
} from "../src/utils/questionBankHelpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, "..");

test("App and Sidebar route Learning Hub and Mock Interview independently while keeping /interview-prep alias", () => {
  const appSource = fs.readFileSync(path.join(clientRoot, "src", "App.jsx"), "utf8");
  const sidebarSource = fs.readFileSync(
    path.join(clientRoot, "src", "components", "common", "Sidebar.jsx"),
    "utf8"
  );

  assert.match(appSource, /path="\/learning-hub"/);
  assert.match(appSource, /path="\/interview-prep"/);
  assert.match(appSource, /path="\/mock-interview"/);
  assert.doesNotMatch(appSource, /CodingArena|path="\/coding"/);

  assert.match(sidebarSource, /name:\s*"Mock Interview"/);
  assert.match(sidebarSource, /path:\s*"\/mock-interview"/);
  assert.match(sidebarSource, /name:\s*"Learning Hub"/);
  assert.match(sidebarSource, /path:\s*"\/learning-hub"/);

  // Ensure no duplicate route paths exist in Sidebar menu definitions
  const paths = [...sidebarSource.matchAll(/path:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(paths.length, new Set(paths).size);
  assert.ok(!paths.includes("/interview-prep"));
});

test("LearningHubPage keeps Question Bank, filters, PDF export, and Success Hub while extracting Mock Interview to /mock-interview", () => {
  const learningHubSource = fs.readFileSync(
    path.join(clientRoot, "src", "pages", "LearningHubPage.jsx"),
    "utf8"
  );
  const mockInterviewSource = fs.readFileSync(
    path.join(clientRoot, "src", "pages", "MockInterviewPage.jsx"),
    "utf8"
  );

  assert.match(learningHubSource, /questionBankData/);
  assert.match(learningHubSource, /Question Bank/);
  assert.match(learningHubSource, /Difficulty Level/);
  assert.match(learningHubSource, /setDifficulty\(/);
  assert.match(learningHubSource, /generateTopicQuestions/);
  assert.match(learningHubSource, /exportPdf/);
  assert.match(learningHubSource, /Interview Success Hub/);
  assert.match(learningHubSource, /Quick Preparation Hub/);
  assert.match(learningHubSource, /navigate\("\/mock-interview/);
  assert.doesNotMatch(learningHubSource, /evaluateInterview/);

  assert.match(mockInterviewSource, /Mock Interview Studio/);
  assert.match(mockInterviewSource, /InterviewStudioDashboard/);
  assert.match(mockInterviewSource, /InterviewConfigurator/);
  assert.match(mockInterviewSource, /ActiveInterviewWorkspace/);
  assert.match(mockInterviewSource, /InterviewReportView/);
  assert.match(mockInterviewSource, /\/learning-hub/);
  assert.doesNotMatch(mockInterviewSource, /DesignSystem|useCareerAgent/);
});

test("interviewStrategy extracts topics, avoids duplicate acknowledgements, and contextualizes follow-up questions", () => {
  const topics = extractCandidateTopics("I scaled a Node.js and PostgreSQL service backed by Redis caching.");
  assert.deepEqual(topics, ["Node.js", "PostgreSQL", "Redis"]);

  const ack1 = getNaturalAcknowledgement({ isFollowUp: true, turnIndex: 0, lastAck: "" });
  const ack2 = getNaturalAcknowledgement({ isFollowUp: true, turnIndex: 0, lastAck: ack1 });
  assert.notEqual(ack1, ack2);

  const questions = buildStrategicQuestions({
    track: "technical",
    targetRole: "Backend Developer",
    count: 3,
  });
  assert.equal(questions.length, 3);

  const ctx = createInterviewContext({
    targetRole: "Backend Developer",
    track: "technical",
    questions,
  });
  assert.equal(ctx.questionIndex, 0);
  assert.equal(ctx.questionsAsked.length, 1);

  const contextual = contextualizeNextQuestion({
    baseQuestion: "Tell me about a recent project you delivered.",
    topicsCovered: ["Node.js", "Redis"],
    questionIndex: 1,
  });
  assert.match(contextual, /Node\.js and Redis/);
});

test("Question Bank helpers parse fenced/wrapped AI JSON, filter categories/topics/difficulty, and build offline fallback", () => {
  const fenced = "Here are your questions:\n```json\n" +
    JSON.stringify([
      {
        question: "What is React reconciliation?",
        difficulty: "Intermediate",
        answer: "Fiber diffs virtual trees efficiently.",
        explanation: "Reconciliation minimizes DOM mutations.",
        example: "Keys track list item identity.",
        tip: "Mention keys and Fiber scheduling.",
      },
      {
        question: "What is JSX?",
        difficulty: "Beginner",
        answer: "Syntactic sugar for React.createElement.",
        explanation: "Compiled at build time.",
        example: "<div>Hello</div>",
        tip: "Keep components readable.",
      },
    ]) +
    "\n```";

  const parsed = parseTopicQuestionsReply(fenced);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].question, "What is React reconciliation?");

  const wrappedObj = parseTopicQuestionsReply(JSON.stringify({ questions: [parsed[0]] }));
  assert.equal(wrappedObj.length, 1);

  assert.throws(() => parseTopicQuestionsReply("not json at all"), /valid JSON/);

  const filteredByTopic = filterQuestionBankCategories(questionBankData, "Kubernetes");
  assert.ok(filteredByTopic.some((c) => c.category === "DevOps Engineer"));

  const intermediateOnly = filterTopicQuestionsByDifficulty(parsed, "Intermediate");
  assert.equal(intermediateOnly.length, 1);
  assert.equal(intermediateOnly[0].difficulty, "Intermediate");

  const fallback = buildCuratedTopicFallback({
    category: "Full Stack Developer",
    topic: "REST APIs",
    difficulty: "Advanced",
    company: "Google",
  });
  assert.ok(fallback.length >= 4);
  assert.ok(fallback[0].question.includes("REST APIs"));
  assert.equal(fallback[0].difficulty, "Advanced");
});
