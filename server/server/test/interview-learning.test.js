"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { learningResourceService } = require("../services/learning/learningResource.service");
const { MockExecutionProvider } = require("../services/coding/execution/mockExecutionProvider");
const { CodingSubmissionService } = require("../services/coding/codingSubmission.service");

test("LearningResourceService: retrieves curated real resources for target skills", () => {
  const dockerResources = learningResourceService.getResources({ skill: "docker", limit: 3 });
  assert.equal(dockerResources.length, 3);
  assert.ok(dockerResources.some((r) => r.provider === "Docker" && r.url.includes("docker.com")));

  const apiResources = learningResourceService.getResources({ skill: "apis", limit: 5 });
  assert.ok(apiResources.some((r) => r.provider === "MDN" && r.url.includes("mozilla.org")));
});

test("LearningResourceService: generates plan-wide resources accurately without empty fields", () => {
  const plan = [
    { skill: "typescript", priority: "HIGH", level: "beginner" },
    { skill: "docker", priority: "MEDIUM", level: "beginner" },
  ];
  const resources = learningResourceService.getResourcesForPlan(plan);
  assert.equal(resources.length, 2);
  assert.equal(resources[0].skill, "typescript");
  assert.ok(resources[0].resources.length > 0);
  assert.equal(resources[1].skill, "docker");
  assert.ok(resources[1].resources.length > 0);
});

test("MockExecutionProvider: handles problem testCases correctly", async () => {
  const provider = new MockExecutionProvider();

  const resultWithTests = await provider.execute({
    problem: {
      testCases: [{ input: "5", expectedOutput: "5" }],
    },
    submission: {
      language: "python",
      sourceCode: "print('hello')",
    },
  });
  assert.equal(resultWithTests.status, "wrong_answer");
  assert.equal(resultWithTests.testResults.length, 1);

  const resultNoTests = await provider.execute({
    problem: { testCases: [] },
    submission: { language: "python", sourceCode: "print('hello')" },
  });
  assert.equal(resultNoTests.status, "system_error");
});
