"use strict";

const CodingProblem =
  require("../../models/CodingProblem");

class CodingProblemService {
  constructor({
    problemModel = CodingProblem,
  } = {}) {
    this.problemModel = problemModel;
  }

  /*
   * Get active coding problems.
   *
   * IMPORTANT:
   * Hidden test cases are intentionally excluded.
   */
  async getProblems({
    userId,
    level,
    topic,
    subTopic,
    difficulty,
    language,
    isCustom,
  } = {}) {
    const filter = {
      isActive: true,
    };

    if (userId) {
      filter.$or = [
        { isCustom: { $ne: true } },
        { createdBy: userId },
      ];
    }

    if (typeof isCustom === "boolean") {
      filter.isCustom = isCustom;
    } else if (isCustom === "true") {
      filter.isCustom = true;
    } else if (isCustom === "false") {
      filter.isCustom = { $ne: true };
    }

    if (level) {
      filter.interviewLevel = String(level)
        .trim()
        .toLowerCase();
    }

    if (topic) {
      filter.topic = String(topic)
        .trim()
        .toLowerCase();
    }

    if (subTopic) {
      filter.subTopic = String(subTopic)
        .trim()
        .toLowerCase();
    }

    if (difficulty) {
      filter.difficulty = String(difficulty)
        .trim()
        .toLowerCase();
    }

    if (language) {
      filter.supportedLanguages = {
        $in: [
          String(language)
            .trim()
            .toLowerCase(),
        ],
      };
    }

    const problems =
      await this.problemModel
        .find(filter)
        .select(
          "_id title description topic subTopic interviewLevel concepts difficulty supportedLanguages starterCode examples constraints timeLimitSeconds memoryLimitMb isCustom createdBy inputFormat outputFormat"
        )
        .sort({
          difficulty: 1,
          title: 1,
        })
        .lean();

    return problems.map(
      (problem) =>
        this.serializeProblem(problem)
    );
  }

  /*
   * Get one active coding problem.
   *
   * Hidden test cases are NEVER returned.
   */
  async getProblem(problemId, userId = null) {
    if (!problemId) {
      throw new Error(
        "problemId is required."
      );
    }

    const query = {
      _id: problemId,
      isActive: true,
    };

    const problem =
      await this.problemModel
        .findOne(query)
        .select(
         "_id title description topic subTopic interviewLevel concepts difficulty supportedLanguages starterCode examples constraints timeLimitSeconds memoryLimitMb isCustom createdBy inputFormat outputFormat"
        )
        .lean();

    if (!problem) {
      throw new Error(
        "Coding problem was not found."
      );
    }

    return this.serializeProblem(
      problem
    );
  }

  /*
   * Create a user-owned custom coding problem.
   */
  async createCustomProblem({
    userId,
    title,
    description,
    difficulty = "medium",
    topic = "custom",
    subTopic = "",
    interviewLevel = "junior",
    concepts = [],
    inputFormat = "",
    outputFormat = "",
    constraints = [],
    sampleInput = "",
    sampleOutput = "",
    examples = [],
    testCases = [],
    starterCode = {},
    supportedLanguages = ["python", "javascript", "java", "cpp"],
  }) {
    if (!title || !String(title).trim()) {
      throw new Error("Problem title is required.");
    }
    if (!description || !String(description).trim()) {
      throw new Error("Problem description is required.");
    }

    const cleanTitle = String(title).trim();
    const cleanDesc = String(description).trim();
    const cleanDifficulty = ["easy", "medium", "hard"].includes(String(difficulty).toLowerCase())
      ? String(difficulty).toLowerCase()
      : "medium";
    const cleanTopic = String(topic || "custom").trim().toLowerCase();

    // Build examples
    let finalExamples = Array.isArray(examples) && examples.length > 0 ? examples : [];
    if (finalExamples.length === 0 && (sampleInput || sampleOutput)) {
      finalExamples = [
        {
          input: String(sampleInput || "").trim(),
          output: String(sampleOutput || "").trim(),
          explanation: "Sample test case",
        },
      ];
    }

    // Build testCases (ensure valid non-empty inputs and outputs)
    let finalTestCases = Array.isArray(testCases) && testCases.length > 0
      ? testCases
          .map((tc) => ({
            input: String(tc.input ?? "").trim(),
            expectedOutput: String(tc.expectedOutput ?? "").trim(),
            isHidden: Boolean(tc.isHidden),
          }))
          .filter((tc) => tc.input.length > 0 && tc.expectedOutput.length > 0)
      : [];

    if (finalTestCases.length === 0) {
      if (sampleInput && sampleOutput && String(sampleInput).trim() && String(sampleOutput).trim()) {
        finalTestCases = [
          {
            input: String(sampleInput).trim(),
            expectedOutput: String(sampleOutput).trim(),
            isHidden: false,
          },
        ];
      } else {
        finalTestCases = [
          {
            input: "1",
            expectedOutput: "1",
            isHidden: false,
          },
        ];
      }
    }

    // Ensure at least 1 hidden test case exists
    if (!finalTestCases.some((tc) => tc.isHidden === true)) {
      if (finalTestCases.length > 1) {
        finalTestCases[finalTestCases.length - 1].isHidden = true;
      } else {
        finalTestCases.push({
          input: finalTestCases[0].input,
          expectedOutput: finalTestCases[0].expectedOutput,
          isHidden: true,
        });
      }
    }

    if (finalExamples.length === 0 && finalTestCases.length > 0) {
      finalExamples = [
        {
          input: finalTestCases[0].input,
          output: finalTestCases[0].expectedOutput,
          explanation: "Sample test case",
        },
      ];
    }

    // Ensure starter code exists for standard languages
    const normalizedStarterCode = {
      python: starterCode?.python || `def solution(input_data):\n    # Write your solution here\n    return input_data\n`,
      javascript: starterCode?.javascript || `function solution(inputData) {\n    // Write your solution here\n    return inputData;\n}\n`,
      java: starterCode?.java || `public class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}\n`,
      cpp: starterCode?.cpp || `#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}\n`,
      ...(starterCode || {}),
    };

    const problem = await this.problemModel.create({
      title: cleanTitle,
      description: cleanDesc,
      difficulty: cleanDifficulty,
      topic: cleanTopic,
      subTopic: String(subTopic || "").trim(),
      interviewLevel: String(interviewLevel || "junior").toLowerCase(),
      concepts: Array.isArray(concepts) && concepts.length > 0 ? concepts : [cleanTopic],
      inputFormat: String(inputFormat || "").trim(),
      outputFormat: String(outputFormat || "").trim(),
      constraints: Array.isArray(constraints)
        ? constraints.map((c) => String(c).trim()).filter(Boolean)
        : constraints
        ? [String(constraints)]
        : [],
      examples: finalExamples,
      testCases: finalTestCases,
      starterCode: normalizedStarterCode,
      supportedLanguages: supportedLanguages.length > 0 ? supportedLanguages : ["python", "javascript", "java", "cpp"],
      isCustom: true,
      createdBy: userId || null,
      isActive: true,
    });

    return this.serializeProblem(problem);
  }

  serializeProblem(problem) {
    return {
      problemId:
        String(problem._id),

      _id:
        String(problem._id),

      title:
        problem.title,

      description:
        problem.description,

      topic:
        problem.topic,

      subTopic:
        problem.subTopic || "",

      interviewLevel:
        problem.interviewLevel || "beginner",

      concepts:
        problem.concepts || [],

      difficulty:
        problem.difficulty,

      supportedLanguages:
        problem.supportedLanguages || [],

      starterCode:
        problem.starterCode || {},

      examples:
        problem.examples || [],

      constraints:
        problem.constraints || [],

      timeLimitSeconds:
        problem.timeLimitSeconds,

      memoryLimitMb:
        problem.memoryLimitMb,

      isCustom:
        Boolean(problem.isCustom),

      createdBy:
        problem.createdBy ? String(problem.createdBy) : null,

      inputFormat:
        problem.inputFormat || "",

      outputFormat:
        problem.outputFormat || "",
    };
  }
}

module.exports = {
  CodingProblemService,

  codingProblemService:
    new CodingProblemService(),
};