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
  QUESTION_BANK_BATCH_SIZE,
  QUESTION_BANK_MAX_TOKENS,
  buildCuratedTopicFallback,
  buildQuestionBankPrompt,
  filterQuestionBankCategories,
  filterTopicQuestionsByDifficulty,
  mergeUniqueQuestions,
  parseTopicQuestionsReply,
} from "../src/utils/questionBankHelpers.js";
import { classifyApiFailure } from "../src/services/api.js";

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

test("Question Bank prompt batching, failure classification, duplicate-safe merging, and retry wiring work cleanly", () => {
  assert.equal(QUESTION_BANK_BATCH_SIZE, 4);
  assert.equal(QUESTION_BANK_MAX_TOKENS, 1800);

  const prompt = buildQuestionBankPrompt({
    category: "Full Stack Developer",
    topic: "React",
    company: "Amazon",
    difficulty: "Intermediate",
    excludeQuestions: ["What is React reconciliation?"],
  });
  assert.match(prompt, /Generate 4 Intermediate interview Q&A items/);
  assert.match(prompt, /Tailor to Amazon interview style/);
  assert.match(prompt, /Do NOT repeat these questions:/);
  assert.match(prompt, /What is React reconciliation\?/);
  assert.ok(prompt.length < 700);

  const merged = mergeUniqueQuestions(
    [{ question: "What is React Fiber?" }, { question: "What are React Hooks?" }],
    [{ question: "what is react fiber?" }, { question: "How does useEffect cleanup work?" }]
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[2].question, "How does useEffect cleanup work?");

  // Distinct classification between browser timeout, OpenRouter timeout, truncated, policy, 429, 5xx, and invalid AI response
  assert.equal(classifyApiFailure({ code: "ECONNABORTED" }).kind, "frontend_timeout");
  assert.equal(
    classifyApiFailure({ response: { status: 408, data: { code: "AI_TIMEOUT", message: "Timed out" } } }).kind,
    "provider_timeout"
  );
  assert.equal(
    classifyApiFailure({ response: { status: 502, data: { code: "AI_TRUNCATED_RESPONSE", message: "Truncated" } } }).kind,
    "provider_truncated"
  );
  assert.equal(
    classifyApiFailure({ response: { status: 422, data: { code: "AI_CONTENT_FILTERED", message: "Filtered" } } }).kind,
    "provider_policy"
  );
  assert.equal(
    classifyApiFailure({
      response: { status: 429, data: { code: "AI_RATE_LIMITED", message: "Slow down", retryAfterSeconds: 5 } },
    }).kind,
    "provider_rate_limit"
  );
  assert.equal(
    classifyApiFailure({ response: { status: 503, data: { code: "AI_PROVIDER_UNAVAILABLE", message: "Busy" } } }).kind,
    "provider_error"
  );
  assert.equal(classifyApiFailure({ code: "ERR_CANCELED" }).kind, "cancelled");

  assert.throws(
    () => parseTopicQuestionsReply("Invalid non-json text"),
    (err) => err?.isInvalidAiFormat === true
  );

  // Verify LearningHubPage keeps server timeout < Axios timeout, uses AbortController deduplication, retry & fallback
  const learningHubSource = fs.readFileSync(
    path.join(clientRoot, "src", "pages", "LearningHubPage.jsx"),
    "utf8"
  );
  assert.match(learningHubSource, /timeoutMs:\s*32000/);
  assert.match(learningHubSource, /timeout:\s*45000/);
  assert.match(learningHubSource, /expectedFormat:\s*"json"/);
  assert.match(learningHubSource, /new AbortController\(\)/);
  assert.match(learningHubSource, /activeQuestionRequestRef/);
  assert.match(learningHubSource, /Retry AI Generation/);
  assert.match(learningHubSource, /buildCuratedTopicFallback/);
  assert.match(learningHubSource, /Load \$\{QUESTION_BANK_BATCH_SIZE\} More/);
});
