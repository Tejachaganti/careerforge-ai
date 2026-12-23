"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { agentRouter } = require("../agent/agent.router");
const {
  ApplicationMessagingService,
  ApplicationWritingError,
  containsOrchestrationArtifacts,
  validateAndNormalizeWriting,
} = require("../services/jobs/applicationMessaging.service");
const { generateMessage, improveMessage } = require("../controllers/jobApplicationController");

function createMockService({ aiImpl, skills = ["Python", "FastAPI", "LangChain", "Docker"], highlights = ["Built multi-agent LLM orchestration services in Python."] } = {}) {
  const mockAI = {
    calls: [],
    async generate(messages, options) {
      this.calls.push({ messages, options });
      return aiImpl(messages, options, this.calls.length);
    },
  };

  const mockCareerContext = {
    async getContext() {
      return {
        profile: {
          exists: true,
          personal: {
            name: "Teja Chaganti",
            email: "teja@example.com",
            phone: "555-0199",
            location: "Hyderabad, India",
          },
        },
        careerGoal: "Python Developer / Agentic AI Engineer",
        skills,
        resume: { id: "resume-1" },
      };
    },
  };

  const mockResumes = {
    async findById() {
      return {
        _id: "resume-1",
        parsedData: {
          skills: { allSkills: skills },
          experience: { estimatedYears: 2, detectedRoles: ["Python Developer"], highlights },
          projects: { projectItems: ["CareerForge Agentic AI Platform"] },
        },
      };
    },
  };

  return {
    mockAI,
    service: new ApplicationMessagingService({
      ai: mockAI,
      careerContext: mockCareerContext,
      resumes: mockResumes,
    }),
  };
}

test("1. Cover Letter generation produces grounded writing for Python Developer at Calpion Inc.", async () => {
  const { service, mockAI } = createMockService({
    aiImpl: async () => `Teja Chaganti
teja@example.com
Hyderabad, India

Dear Hiring Team at Calpion Inc.,

I am excited to apply for the Python Developer / Agentic AI Platform position at Calpion Inc. With hands-on experience in Python, FastAPI, LangChain, and Docker, as well as building multi-agent LLM orchestration services, I am eager to contribute to your agentic systems.

In my project work on the CareerForge Agentic AI Platform, I designed reliable tool-routing workflows and backend APIs in Python. I welcome the opportunity to bring this practical expertise to Calpion Inc.

Sincerely,
Teja Chaganti`,
  });

  const result = await service.generateMessage({
    userId: "user-1",
    format: "cover_letter",
    jobTitle: "Python Developer / Agentic AI Platform",
    company: "Calpion Inc.",
    location: "Remote",
    jobDescription: "Looking for a Python developer who will focus on building multi-agent AI platforms, open source tooling, and scalable FastAPI services.",
    tone: "professional",
    length: "standard",
    focusArea: "skills",
  });

  assert.equal(result.format, "cover_letter");
  assert.equal(result.grounded, true);
  assert.ok(result.content.includes("Calpion Inc."));
  assert.ok(result.content.includes("Python Developer / Agentic AI Platform"));
  assert.ok(!containsOrchestrationArtifacts(result.content));
  assert.ok(result.wordCount > 50);
  assert.equal(mockAI.calls.length, 1);
  // Ensure prompt strictly instructs factual grounding and passes verified skills
  assert.match(mockAI.calls[0].messages[1].content, /Python, FastAPI, LangChain, Docker/);
  assert.match(mockAI.calls[0].messages[1].content, /NEVER invent degrees/i);
});

test("2. Email generation produces complete application email with subject and grounded body", async () => {
  const { service, mockAI } = createMockService({
    aiImpl: async () => `Dear Calpion Inc. Hiring Team,

I am writing to express my strong interest in the Python Developer / Agentic AI Platform role at Calpion Inc. Having built multi-agent LLM orchestration workflows with Python, FastAPI, and LangChain, I am eager to contribute to your engineering team.

My resume is attached for your review. I would welcome the opportunity to discuss how my background aligns with your platform goals.

Best regards,
Teja Chaganti
teja@example.com`,
  });

  const result = await service.generateMessage({
    userId: "user-1",
    format: "email",
    jobTitle: "Python Developer / Agentic AI Platform",
    company: "Calpion Inc.",
    jobDescription: "Python and LLM agent development.",
    tone: "confident",
    length: "short",
    focusArea: "impact",
  });

  assert.equal(result.format, "email");
  assert.match(result.subject, /Python Developer \/ Agentic AI Platform.*Teja Chaganti/);
  assert.ok(result.content.includes("Dear Calpion Inc. Hiring Team"));
  assert.ok(result.content.includes("resume is attached"));
  assert.equal(mockAI.calls.length, 1);
});

test("3. Agent router never misroutes Cover Letter prompts or JD containing 'focus on' / 'open' to UI & Navigation Agent", () => {
  const longWritingPrompt = `You are a professional executive cover letter writer.
Generate a tailored, ATS-optimized, and truthful COVER LETTER for an applicant.
Job Description: The engineer will focus on open source AI pipelines and go to production quickly.`;

  const route1 = agentRouter.classify(longWritingPrompt);
  assert.notEqual(route1.intent, "ui_navigation");
  assert.notEqual(route1.agent, "ui_preference_agent");

  const route2 = agentRouter.classify("Write a tailored cover letter for Python Developer at Calpion Inc.");
  assert.equal(route2.agent, "application_agent");
  assert.notEqual(route2.intent, "ui_navigation");

  const route3 = agentRouter.classify("Draft an application email for Backend Engineer at Stripe");
  assert.equal(route3.agent, "application_agent");
  assert.notEqual(route3.intent, "ui_navigation");

  // Legitimate short UI navigation commands still route properly
  const navRoute = agentRouter.classify("Open Cover Letter");
  assert.equal(navRoute.intent, "ui_navigation");
  assert.equal(navRoute.agent, "ui_preference_agent");
});

test("4. Orchestration / UI Navigation trace outputs are rejected and regenerated via bounded recovery", async () => {
  let attempt = 0;
  const { service, mockAI } = createMockService({
    aiImpl: async () => {
      attempt += 1;
      if (attempt === 1) {
        return `### UI & Navigation Agent

Candidate requested UI navigation, screen focus, or sidebar customization.

Navigation Action: Navigating to Cover Letter (/cover-letter)
Navigation Preference: Preferences updated`;
      }
      return "Dear Hiring Team at Calpion Inc.,\n\nI am applying for the Python Developer position where my FastAPI and Python skills can help build reliable agent workflows.\n\nSincerely,\nTeja Chaganti";
    },
  });

  const result = await service.generateMessage({
    userId: "user-1",
    format: "cover_letter",
    jobTitle: "Python Developer",
    company: "Calpion Inc.",
  });

  assert.equal(mockAI.calls.length, 2, "Must perform exactly 1 bounded recovery attempt");
  assert.ok(!containsOrchestrationArtifacts(result.content));
  assert.match(result.content, /Dear Hiring Team at Calpion Inc\./);
});

test("5. Persistent internal trace or empty/malformed responses fail cleanly after bounded retries without leaking debug text", async () => {
  const { service, mockAI } = createMockService({
    aiImpl: async () => `### UI & Navigation Agent\n\nNavigation Action: Navigating to Cover Letter (/cover-letter)`,
  });

  await assert.rejects(
    async () => {
      await service.generateMessage({
        userId: "user-1",
        format: "cover_letter",
        jobTitle: "Python Developer",
        company: "Calpion Inc.",
      });
    },
    (err) => err instanceof ApplicationWritingError && err.code === "INVALID_WRITING_OUTPUT"
  );
  assert.equal(mockAI.calls.length, 2, "Must stop after 2 attempts (never retry indefinitely)");

  const emptyService = createMockService({ aiImpl: async () => "   " }).service;
  await assert.rejects(
    async () => {
      await emptyService.generateMessage({
        userId: "user-1",
        format: "email",
        jobTitle: "Python Developer",
        company: "Calpion Inc.",
      });
    },
    (err) => err instanceof ApplicationWritingError && err.code === "AI_EMPTY_RESPONSE"
  );
});

test("6. Non-retryable provider errors (402/429 daily quota) fail immediately with zero retries", async () => {
  const { service, mockAI } = createMockService({
    aiImpl: async () => {
      const err = new Error("Insufficient credits");
      err.code = "AI_CREDITS_EXHAUSTED";
      err.status = 402;
      err.retryable = false;
      throw err;
    },
  });

  await assert.rejects(
    async () => {
      await service.generateMessage({
        userId: "user-1",
        format: "cover_letter",
        jobTitle: "Python Developer",
        company: "Calpion Inc.",
      });
    },
    (err) => err instanceof ApplicationWritingError && err.code === "AI_CREDITS_EXHAUSTED"
  );
  assert.equal(mockAI.calls.length, 1, "Must fail immediately without retry loops on 402");
});

test("7. AI improvement action validates draft, calls AI cleanly, and strips markdown fences", async () => {
  const { service } = createMockService({
    aiImpl: async () => "```\nDear Hiring Team at Calpion Inc.,\n\nThis concise revision highlights verified Python and LangChain orchestration impact.\n\nSincerely,\nTeja Chaganti\n```",
  });

  const improved = await service.improveMessage({
    userId: "user-1",
    format: "cover_letter",
    draft: "Dear Hiring Team at Calpion Inc., I want to apply for the Python Developer role.",
    instruction: "Make more concise.",
    goalLabel: "Make more concise",
    jobTitle: "Python Developer",
    company: "Calpion Inc.",
  });

  assert.ok(!improved.content.includes("```"));
  assert.match(improved.content, /concise revision/i);
  assert.equal(improved.goal, "Make more concise");
});

test("8. Validation utility detects internal JSON and agent traces while allowing valid prose", () => {
  assert.equal(containsOrchestrationArtifacts('{"intent":"ui_navigation","toolsUsed":[]}'), true);
  assert.equal(containsOrchestrationArtifacts("### UI & Navigation Agent\nNavigation Action: Navigating to /cover-letter"), true);
  assert.equal(containsOrchestrationArtifacts("Dear Hiring Team at Calpion Inc.,\n\nI am applying for the Python Developer role."), false);

  assert.throws(() => validateAndNormalizeWriting("short", { format: "cover_letter" }), ApplicationWritingError);
});

test("9. Controller endpoints validate required inputs and return 400 on missing role/company", async () => {
  let statusCode = 200;
  let body = null;
  const res = {
    status(c) { statusCode = c; return this; },
    json(b) { body = b; return this; },
  };

  await generateMessage({ user: { _id: "u1" }, body: { format: "cover_letter", jobTitle: "" } }, res);
  assert.equal(statusCode, 400);
  assert.equal(body.success, false);

  await improveMessage({ user: { _id: "u1" }, body: { format: "cover_letter", draft: "" } }, res);
  assert.equal(statusCode, 400);
  assert.equal(body.success, false);
});
