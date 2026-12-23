"use strict";

const CodingProblem = require("../../models/CodingProblem");
const CodingSubmission = require("../../models/CodingSubmission");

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

const LEVEL_HIERARCHY = ["beginner", "junior", "mid", "senior", "advanced"];
const DIFFICULTY_HIERARCHY = ["easy", "medium", "hard"];

const PROBLEM_PROJECTION = Object.freeze({
  _id: 1,
  title: 1,
  description: 1,
  topic: 1,
  subTopic: 1,
  interviewLevel: 1,
  difficulty: 1,
  concepts: 1,
  supportedLanguages: 1,
  starterCode: 1,
  examples: 1,
  constraints: 1,
  timeLimitSeconds: 1,
  memoryLimitMb: 1,
});

class CodingProblemSelectionService {
  constructor({
    problemModel = CodingProblem,
    submissionModel = CodingSubmission,
    careerEvidenceService = null,
  } = {}) {
    this.problemModel = problemModel;
    this.submissionModel = submissionModel;
    this._careerEvidenceService = careerEvidenceService;
  }

  getCareerEvidenceService() {
    if (this._careerEvidenceService) {
      return this._careerEvidenceService;
    }
    try {
      const { careerEvidenceService } = require("../career/careerEvidence.service");
      this._careerEvidenceService = careerEvidenceService;
      return this._careerEvidenceService;
    } catch (_) {
      return null;
    }
  }

  /**
   * Build MongoDB filters from user selection criteria.
   */
  buildFilter({
    level,
    difficulty,
    topic,
    subTopic,
    language,
  } = {}) {
    const filter = {
      isActive: true,
    };

    if (level) {
      if (!VALID_LEVELS.includes(level)) {
        throw new Error(
          `Invalid interview level: ${level}`
        );
      }

      filter.interviewLevel = level;
    }

    if (difficulty) {
      if (!VALID_DIFFICULTIES.includes(difficulty)) {
        throw new Error(
          `Invalid difficulty: ${difficulty}`
        );
      }

      filter.difficulty = difficulty;
    }

    if (topic) {
      filter.topic = String(topic)
        .toLowerCase()
        .trim();
    }

    if (subTopic) {
      filter.subTopic = String(subTopic)
        .toLowerCase()
        .trim();
    }

    if (language) {
      filter.supportedLanguages = {
        $in: [
          String(language)
            .toLowerCase()
            .trim(),
        ],
      };
    }

    return filter;
  }

  /**
   * Get random coding problems.
   *
   * IMPORTANT:
   * Test cases are NEVER exposed to clients.
   */
  async getRandomProblems({
    count = 1,
    level,
    difficulty,
    topic,
    subTopic,
    language,
    excludeProblemIds = [],
  } = {}) {
    const filter = this.buildFilter({
      level,
      difficulty,
      topic,
      subTopic,
      language,
    });

    if (excludeProblemIds.length > 0) {
      filter._id = {
        $nin: excludeProblemIds,
      };
    }

    const safeCount = Math.min(
      Math.max(Number(count) || 1, 1),
      20
    );

    const problems =
      await this.problemModel.aggregate([
        {
          $match: filter,
        },
        {
          $sample: {
            size: safeCount,
          },
        },
        {
          $project: PROBLEM_PROJECTION,
        },
      ]);

    return problems;
  }

  /**
   * Get one random problem.
   */
  async getRandomProblem(options = {}) {
    const problems =
      await this.getRandomProblems({
        ...options,
        count: 1,
      });

    return problems[0] || null;
  }

  /**
   * Get problems for interview mode.
   *
   * IMPORTANT:
   * Hidden and visible test cases are NEVER returned.
   */
  async getInterviewProblems({
    level = "junior",
    language,
    count = 5,
    excludeProblemIds = [],
  } = {}) {
    if (!VALID_LEVELS.includes(level)) {
      throw new Error(
        `Invalid interview level: ${level}`
      );
    }

    const difficultyMap = {
      beginner: ["easy"],
      junior: ["easy", "medium"],
      mid: ["medium", "hard"],
      senior: ["medium", "hard"],
      advanced: ["hard"],
    };

    const allowedDifficulties =
      difficultyMap[level];

    const filter = {
      isActive: true,
      interviewLevel: level,
      difficulty: {
        $in: allowedDifficulties,
      },
    };

    if (language) {
      filter.supportedLanguages = {
        $in: [
          String(language)
            .toLowerCase()
            .trim(),
        ],
      };
    }

    if (excludeProblemIds.length > 0) {
      filter._id = {
        $nin: excludeProblemIds,
      };
    }

    const safeCount = Math.min(
      Math.max(Number(count) || 5, 1),
      20
    );

    const problems =
      await this.problemModel.aggregate([
        {
          $match: filter,
        },
        {
          $sample: {
            size: safeCount,
          },
        },
        {
          $project: PROBLEM_PROJECTION,
        },
      ]);

    return problems;
  }

  /**
   * Adaptive Problem Selection:
   * Connects candidate career evidence, target job skill gaps,
   * recent submission outcomes (adaptive difficulty calibration),
   * and anti-repetition filtering to deliver the Next Best Coding Problem.
   */
  async getAdaptiveProblem({
    userId,
    targetRole = null,
    preferredLanguage = null,
    excludeProblemIds = [],
  } = {}) {
    const rawExclude = Array.isArray(excludeProblemIds)
      ? excludeProblemIds.map(String)
      : [];

    let solvedProblemIds = [];
    let recentSubmissions = [];
    let weakSkills = [];

    // 1. Fetch user submission history if userId provided
    if (userId) {
      try {
        recentSubmissions = await this.submissionModel
          .find({ userId, executionMode: { $ne: "run" } })
          .populate("problemId", "title topic subTopic difficulty interviewLevel")
          .sort({ createdAt: -1 })
          .limit(30)
          .lean();

        for (const sub of recentSubmissions) {
          if (sub.status === "accepted" && sub.score === 100) {
            const pId = String(sub.problemId?._id || sub.problemId);
            if (pId && !solvedProblemIds.includes(pId)) {
              solvedProblemIds.push(pId);
            }
          }
        }
      } catch (err) {
        console.warn("Adaptive selection: error loading past submissions:", err.message);
      }

      // 2. Fetch career evidence / skill gaps if available
      try {
        const evidenceService = this.getCareerEvidenceService();
        if (evidenceService && typeof evidenceService.getUnifiedEvidence === "function") {
          const evidence = await evidenceService.getUnifiedEvidence(userId);
          if (evidence && Array.isArray(evidence.skills)) {
            weakSkills = evidence.skills
              .filter((s) => s.strength === "MENTIONED" || s.strength === "NOT_FOUND" || s.confidence < 0.6)
              .map((s) => s.normalizedSkill || s.skill);
          }
        }
      } catch (_) {
        // Fallback gracefully without throwing
      }
    }

    // 3. Determine calibrated difficulty and interview level
    let calibratedLevel = "junior";
    let calibratedDifficulty = "easy";

    if (recentSubmissions.length > 0) {
      const lastThree = recentSubmissions.slice(0, 3);
      const consecutiveAccepted = lastThree.filter(
        (s) => s.status === "accepted" && s.score >= 80
      ).length;

      const lastSubmission = recentSubmissions[0];
      const lastFailed =
        lastSubmission &&
        ["wrong_answer", "time_limit", "runtime_error", "compile_error"].includes(lastSubmission.status);

      if (consecutiveAccepted >= 2) {
        // Promote difficulty
        calibratedDifficulty = "medium";
        calibratedLevel = "mid";

        if (recentSubmissions.filter((s) => s.status === "accepted").length >= 5) {
          calibratedDifficulty = "hard";
          calibratedLevel = "senior";
        }
      } else if (lastFailed) {
        // Scale down to reinforce fundamentals
        calibratedDifficulty = "easy";
        calibratedLevel = "junior";
      } else {
        calibratedDifficulty = "medium";
        calibratedLevel = "junior";
      }
    }

    // Combine manual excludes with solved problems
    const allExcludes = Array.from(new Set([...rawExclude, ...solvedProblemIds]));

    // 4. Try to find an unsolved problem matching identified weak skills
    let targetProblem = null;
    let selectedTopic = null;
    let rationale = "";

    const candidateTopics = [
      ...weakSkills,
      "arrays",
      "strings",
      "basics",
      "algorithms",
      "math",
      "dynamic programming",
      "trees",
      "hash table",
    ];

    for (const skill of candidateTopics) {
      const topicFilter = {
        isActive: true,
        $or: [
          { topic: new RegExp(`^${skill}$`, "i") },
          { subTopic: new RegExp(`^${skill}$`, "i") },
          { concepts: new RegExp(skill, "i") },
        ],
      };

      if (allExcludes.length > 0) {
        topicFilter._id = { $nin: allExcludes };
      }

      if (preferredLanguage) {
        topicFilter.supportedLanguages = {
          $in: [String(preferredLanguage).toLowerCase().trim()],
        };
      }

      const matching = await this.problemModel.aggregate([
        { $match: topicFilter },
        { $sample: { size: 1 } },
        { $project: PROBLEM_PROJECTION },
      ]);

      if (matching.length > 0) {
        targetProblem = matching[0];
        selectedTopic = skill;
        rationale = `Selected to reinforce verified skill gap in '${skill}' for target role calibration.`;
        break;
      }
    }

    // 5. If no specific skill gap match found, find any unsolved problem calibrated to level
    if (!targetProblem) {
      const generalFilter = {
        isActive: true,
        difficulty: calibratedDifficulty,
      };

      if (allExcludes.length > 0) {
        generalFilter._id = { $nin: allExcludes };
      }

      if (preferredLanguage) {
        generalFilter.supportedLanguages = {
          $in: [String(preferredLanguage).toLowerCase().trim()],
        };
      }

      const matching = await this.problemModel.aggregate([
        { $match: generalFilter },
        { $sample: { size: 1 } },
        { $project: PROBLEM_PROJECTION },
      ]);

      if (matching.length > 0) {
        targetProblem = matching[0];
        rationale = `Calibrated to your current ${calibratedLevel} level (${calibratedDifficulty} difficulty) based on recent submission performance.`;
      }
    }

    // 6. If all problems matching calibrated difficulty are solved, try ANY unsolved active problem
    if (!targetProblem && allExcludes.length > 0) {
      const anyUnsolvedFilter = {
        isActive: true,
        _id: { $nin: allExcludes },
      };

      if (preferredLanguage) {
        anyUnsolvedFilter.supportedLanguages = {
          $in: [String(preferredLanguage).toLowerCase().trim()],
        };
      }

      const matching = await this.problemModel.aggregate([
        { $match: anyUnsolvedFilter },
        { $sample: { size: 1 } },
        { $project: PROBLEM_PROJECTION },
      ]);

      if (matching.length > 0) {
        targetProblem = matching[0];
        rationale = "Next available unsolved challenge in the problem bank.";
      }
    }

    // 7. Spaced Repetition Fallback: If candidate has solved every single active problem!
    let isSpacedRepetition = false;
    if (!targetProblem) {
      const fallbackFilter = { isActive: true };
      if (preferredLanguage) {
        fallbackFilter.supportedLanguages = {
          $in: [String(preferredLanguage).toLowerCase().trim()],
        };
      }

      const matching = await this.problemModel.aggregate([
        { $match: fallbackFilter },
        { $sample: { size: 1 } },
        { $project: PROBLEM_PROJECTION },
      ]);

      if (matching.length > 0) {
        targetProblem = matching[0];
        isSpacedRepetition = true;
        rationale = "All challenges completed! Selected for spaced repetition and mastery retention.";
      }
    }

    if (!targetProblem) {
      return null;
    }

    return {
      ...targetProblem,
      problemId: String(targetProblem._id),
      adaptiveReasoning: {
        targetSkill: selectedTopic || targetProblem.topic || "general",
        calibratedLevel: targetProblem.interviewLevel || calibratedLevel,
        calibratedDifficulty: targetProblem.difficulty || calibratedDifficulty,
        reason: rationale,
        isSpacedRepetition,
        solvedCount: solvedProblemIds.length,
      },
    };
  }

  /**
   * Get available filters/counts.
   */
  async getProblemStats() {
    const stats =
      await this.problemModel.aggregate([
        {
          $match: {
            isActive: true,
          },
        },
        {
          $group: {
            _id: {
              level: "$interviewLevel",
              difficulty: "$difficulty",
              topic: "$topic",
            },
            count: {
              $sum: 1,
            },
          },
        },
        {
          $sort: {
            "_id.level": 1,
            "_id.difficulty": 1,
            "_id.topic": 1,
          },
        },
      ]);

    return stats;
  }
}

const codingProblemSelectionService =
  new CodingProblemSelectionService();

module.exports = {
  CodingProblemSelectionService,
  codingProblemSelectionService,
  VALID_LEVELS,
  VALID_DIFFICULTIES,
  LEVEL_HIERARCHY,
  DIFFICULTY_HIERARCHY,
};
