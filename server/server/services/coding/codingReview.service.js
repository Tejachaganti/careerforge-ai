"use strict";

const AI = require("../../ai");

function cleanJsonText(text) {
  return String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

function normalizeReview(value) {
  const review =
    value && typeof value === "object"
      ? value
      : {};

  return {
    summary:
      String(review.summary || "").trim(),

    correctness:
      String(review.correctness || "").trim(),

    timeComplexity:
      String(review.timeComplexity || "").trim(),

    spaceComplexity:
      String(review.spaceComplexity || "").trim(),

    codeQuality:
      String(review.codeQuality || "").trim(),

    strengths:
      normalizeArray(review.strengths),

    improvements:
      normalizeArray(review.improvements),

    suggestion:
      String(review.suggestion || "").trim(),
  };
}

class CodingReviewService {
  constructor({
    ai = AI,
  } = {}) {
    this.ai = ai;
  }

  async review({
    problem,
    submission,
    executionResult,
  }) {
    if (!problem) {
      throw new Error(
        "Coding problem is required for AI review."
      );
    }

    if (!submission) {
      throw new Error(
        "Coding submission is required for AI review."
      );
    }

    if (!submission.sourceCode) {
      throw new Error(
        "Source code is required for AI review."
      );
    }

    const visibleResults =
      Array.isArray(executionResult?.testResults)
        ? executionResult.testResults
            .filter(
              (result) =>
                result.input !== "[hidden]"
            )
            .map((result) => ({
              passed: result.passed,
              input: result.input,
              expectedOutput:
                result.expectedOutput,
              actualOutput:
                result.actualOutput,
              error: result.error || "",
            }))
        : [];

    const prompt = `
You are the Code Review component of CareerForge AI.

Review the user's submitted programming solution.

Your role is to provide useful educational feedback.

IMPORTANT RULES:

1. Do not invent execution results.
2. Do not claim the solution passes hidden tests.
3. Docker execution is the source of truth for correctness.
4. Analyze the source code itself.
5. Identify the likely algorithm and complexity.
6. Be concise and practical.
7. Return ONLY valid JSON.
8. Do not wrap the JSON in markdown fences.

Problem:
${problem.title}

Description:
${problem.description}

Topic:
${problem.topic}

Difficulty:
${problem.difficulty}

Programming language:
${submission.language}

Execution status:
${executionResult?.status || "unknown"}

Visible test results:
${JSON.stringify(
  visibleResults,
  null,
  2
)}

User source code:
----------------
${submission.sourceCode}
----------------

Return exactly this JSON structure:

{
  "summary": "Short explanation of the solution.",
  "correctness": "Assessment based on the source code and available execution result.",
  "timeComplexity": "Example: O(n)",
  "spaceComplexity": "Example: O(n)",
  "codeQuality": "Short assessment.",
  "strengths": [
    "Strength 1",
    "Strength 2"
  ],
  "improvements": [
    "Improvement 1",
    "Improvement 2"
  ],
  "suggestion": "One practical recommendation."
}
`;

    const response =
      await this.ai.generate(
        prompt,
        {
          temperature: 0.2,
        }
      );

    let parsed;

    try {
      parsed = JSON.parse(
        cleanJsonText(response)
      );
    } catch (error) {
      throw new Error(
        "AI code review returned invalid JSON."
      );
    }

    return normalizeReview(parsed);
  }
}

module.exports = {
  CodingReviewService,

  codingReviewService:
    new CodingReviewService(),
};