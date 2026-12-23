"use strict";

require("dotenv").config();

const connectDB = require("../config/db");
const CodingProblem = require("../models/CodingProblem");

const VALID_LEVELS = [
  "beginner",
  "junior",
  "mid",
  "senior",
  "advanced",
];

const VALID_DIFFICULTIES = [
  "easy",
  "medium",
  "hard",
];

const REQUIRED_LANGUAGES = [
  "javascript",
  "python",
];

function addError(errors, title, message) {
  errors.push(`${title}: ${message}`);
}

async function main() {
  await connectDB();

  const problems =
    await CodingProblem.find({
      isActive: true,
    }).lean();

  console.log(
    `\nValidating ${problems.length} active coding problems...\n`
  );

  const errors = [];
  const warnings = [];

  for (const problem of problems) {
    const title =
      problem.title || "<UNTITLED>";

    if (!problem.title?.trim()) {
      addError(
        errors,
        title,
        "title is missing"
      );
    }

    if (
      !VALID_LEVELS.includes(
        problem.interviewLevel
      )
    ) {
      addError(
        errors,
        title,
        `invalid interviewLevel: ${problem.interviewLevel}`
      );
    }

    if (
      !VALID_DIFFICULTIES.includes(
        problem.difficulty
      )
    ) {
      addError(
        errors,
        title,
        `invalid difficulty: ${problem.difficulty}`
      );
    }

    if (
      !problem.topic?.trim()
    ) {
      addError(
        errors,
        title,
        "topic is missing"
      );
    }

    if (
      !problem.subTopic?.trim()
    ) {
      warnings.push(
        `${title}: subTopic is missing`
      );
    }

    if (
      !Array.isArray(
        problem.concepts
      ) ||
      problem.concepts.length === 0
    ) {
      warnings.push(
        `${title}: concepts are missing`
      );
    }

    if (
      !Array.isArray(
        problem.supportedLanguages
      ) ||
      problem.supportedLanguages.length === 0
    ) {
      addError(
        errors,
        title,
        "supportedLanguages is empty"
      );
    }

    for (
      const language
      of REQUIRED_LANGUAGES
    ) {
      const supported =
        Array.isArray(
          problem.supportedLanguages
        ) &&
        problem.supportedLanguages
          .map((item) =>
            String(item).toLowerCase()
          )
          .includes(language);

      if (!supported) {
        warnings.push(
          `${title}: ${language} is not supported`
        );
      }

      if (
        supported &&
        (!problem.starterCode ||
          typeof problem.starterCode[
            language
          ] !== "string" ||
          !problem.starterCode[
            language
          ].trim())
      ) {
        addError(
          errors,
          title,
          `starterCode missing for ${language}`
        );
      }
    }

    if (
      !Array.isArray(
        problem.testCases
      ) ||
      problem.testCases.length === 0
    ) {
      addError(
        errors,
        title,
        "no test cases"
      );
      continue;
    }

    let hiddenCount = 0;

    problem.testCases.forEach(
      (testCase, index) => {
        if (
          typeof testCase.input !==
            "string" ||
          !testCase.input.trim()
        ) {
          addError(
            errors,
            title,
            `testCases[${index}].input is empty`
          );
        }

        if (
          typeof testCase.expectedOutput !==
            "string" ||
          !testCase.expectedOutput.trim()
        ) {
          addError(
            errors,
            title,
            `testCases[${index}].expectedOutput is empty`
          );
        }

        if (
          testCase.isHidden === true
        ) {
          hiddenCount++;
        }
      }
    );

    if (hiddenCount === 0) {
      warnings.push(
        `${title}: no hidden test cases`
      );
    }

    if (
      !Number.isFinite(
        problem.timeLimitSeconds
      ) ||
      problem.timeLimitSeconds <= 0
    ) {
      addError(
        errors,
        title,
        "invalid timeLimitSeconds"
      );
    }

    if (
      !Number.isFinite(
        problem.memoryLimitMb
      ) ||
      problem.memoryLimitMb <= 0
    ) {
      addError(
        errors,
        title,
        "invalid memoryLimitMb"
      );
    }
  }

  console.log(
    "========================================"
  );

  console.log(
    `PROBLEMS CHECKED : ${problems.length}`
  );

  console.log(
    `ERRORS           : ${errors.length}`
  );

  console.log(
    `WARNINGS         : ${warnings.length}`
  );

  console.log(
    "========================================\n"
  );

  if (errors.length > 0) {
    console.log("ERRORS:");

    errors.forEach((error) => {
      console.log(`? ${error}`);
    });

    console.log("");
  }

  if (warnings.length > 0) {
    console.log("WARNINGS:");

    warnings.forEach((warning) => {
      console.log(`??  ${warning}`);
    });

    console.log("");
  }

  if (errors.length === 0) {
    console.log(
      "? CODING PROBLEM VALIDATION PASSED"
    );
  } else {
    console.log(
      "? CODING PROBLEM VALIDATION FAILED"
    );

    process.exitCode = 1;
  }

  await CodingProblem.db.close();
}

main().catch(async (error) => {
  console.error(
    "CODING PROBLEM VALIDATION ERROR:",
    error
  );

  try {
    await CodingProblem.db.close();
  } catch {}

  process.exitCode = 1;
});
