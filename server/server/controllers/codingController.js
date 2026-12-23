"use strict";

const {
  codingSubmissionService,
} = require("../services/coding/codingSubmission.service");

const {
  codeExecutionService,
} = require("../services/coding/codeExecution.service");

const {
  codingProblemService,
} = require("../services/coding/codingProblem.service");

const {
  codingProblemSelectionService,
} = require("../services/coding/codingProblemSelection.service");


const {
  getExecutionCapability,
} = require("../services/coding/execution/executionProvider.factory");
const {
  checkDockerAvailability,
} = require("../services/coding/execution/dockerExecutionProvider");

/*
|--------------------------------------------------------------------------
| Error Handler
|--------------------------------------------------------------------------
*/

function sendError(res, error) {
  console.error("CODING ERROR:", error);

  const message =
    error?.message ||
    "Coding request failed.";

  const status =
    Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode <= 599
      ? error.statusCode
      : message.includes("not configured") ||
        message.includes("Code execution unavailable") ||
        message.includes("Docker CLI") ||
        message.includes("Docker is unavailable") ||
        message.includes("Docker did not respond")
      ? 503
      : message.includes("not found")
      ? 404
      : message.includes("required") ||
        message.includes("Invalid") ||
        message.includes("must be") ||
        message.includes("not supported")
      ? 400
      : 500;

  return res.status(status).json({
    success: false,
    message,
  });
}

async function assertExecutionAvailable() {
  const capability = getExecutionCapability();
  if (!capability.available || !capability.isReal) {
    throw new Error(`Code execution unavailable: ${capability.warning || "Configure Docker or Judge0."}`);
  }
  if (capability.provider === "docker") {
    const docker = await checkDockerAvailability();
    if (!docker.available) throw new Error(`Code execution unavailable: ${docker.warning}`);
  }
}


/*
|--------------------------------------------------------------------------
| Create Coding Submission
|--------------------------------------------------------------------------
*/

const createSubmission = async (req, res) => {
  try {
    await assertExecutionAvailable();
    const userId = req.user._id;

    const {
      problemId,
      language,
      sourceCode,
      executionMode,
    } = req.body || {};

    const submission =
      await codingSubmissionService.createSubmission({
        userId,
        problemId,
        language,
        sourceCode,
        executionMode,
      });

    return res.status(201).json({
      success: true,
      data: submission,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Execute Coding Submission
|--------------------------------------------------------------------------
*/

const executeSubmission = async (req, res) => {
  try {
    await assertExecutionAvailable();
    const userId = req.user._id;

    const {
      submissionId,
    } = req.params;

    const result =
      await codeExecutionService.execute({
        userId,
        submissionId,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Get Coding Submission
|--------------------------------------------------------------------------
*/

const getSubmission = async (req, res) => {
  try {
    const userId = req.user._id;

    const {
      submissionId,
    } = req.params;

    const result =
      await codingSubmissionService.getSubmission({
        userId,
        submissionId,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


const getCapability = async (req, res) => {
  try {
    const capability = getExecutionCapability();
    if (capability.provider === "docker" && capability.available) {
      Object.assign(capability, await checkDockerAvailability());
    }
    return res.status(200).json({
      success: true,
      data: capability,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

/*
|--------------------------------------------------------------------------
| Coding Submission History
|--------------------------------------------------------------------------
*/

const history = async (req, res) => {
  try {
    const userId = req.user._id;

    const {
      problemId,
      limit,
      page,
    } = req.query;

    const result =
      await codingSubmissionService.getUserSubmissions({
        userId,
        problemId,
        limit: page ? 1000 : limit,
      });

    if (page !== undefined) {
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const skip = (parsedPage - 1) * parsedLimit;
      const total = result.length;
      const totalPages = Math.ceil(total / parsedLimit);
      const items = result.slice(skip, skip + parsedLimit);

      return res.status(200).json({
        success: true,
        data: items,
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages,
          hasNextPage: parsedPage < totalPages,
          hasPreviousPage: parsedPage > 1,
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Coding Problems
|--------------------------------------------------------------------------
|
| Legacy/general problem listing.
|
*/

const getProblems = async (req, res) => {
  try {
    const {
      level,
      topic,
      subTopic,
      difficulty,
      language,
    } = req.query;

    const userId = req.user?._id;

    const result =
      await codingProblemService.getProblems({
        level,
        topic,
        subTopic,
        difficulty,
        language,
        userId,
      });

    return res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    return sendError(res, error);
  }
};

/*
|--------------------------------------------------------------------------
| Create Custom Problem
|--------------------------------------------------------------------------
*/

const createCustomProblem = async (req, res) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required to create custom problems.",
      });
    }

    const {
      title,
      description,
      difficulty,
      topic,
      subTopic,
      interviewLevel,
      concepts,
      inputFormat,
      outputFormat,
      constraints,
      sampleInput,
      sampleOutput,
      examples,
      testCases,
      starterCode,
      supportedLanguages,
    } = req.body || {};

    const problem = await codingProblemService.createCustomProblem({
      userId,
      title,
      description,
      difficulty,
      topic,
      subTopic,
      interviewLevel,
      concepts,
      inputFormat,
      outputFormat,
      constraints,
      sampleInput,
      sampleOutput,
      examples,
      testCases,
      starterCode,
      supportedLanguages,
    });

    return res.status(201).json({
      success: true,
      data: problem,
      message: "Custom problem created successfully.",
    });
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Get One Coding Problem
|--------------------------------------------------------------------------
*/

const getProblem = async (req, res) => {
  try {
    const {
      problemId,
    } = req.params;

    const result =
      await codingProblemService.getProblem(
        problemId
      );

    return res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Random Coding Problem
|--------------------------------------------------------------------------
|
| Supports:
|   level
|   difficulty
|   topic
|   subTopic
|   language
|   excludeProblemIds
|
*/

const getRandomCodingProblem = async (req, res) => {
  try {
    const {
      level,
      difficulty,
      topic,
      subTopic,
      language,
      excludeProblemIds,
    } = req.query;

    const problem =
      await codingProblemSelectionService.getRandomProblem({
        level,
        difficulty,
        topic,
        subTopic,
        language,

        excludeProblemIds:
          excludeProblemIds
            ? excludeProblemIds
                .split(",")
                .filter(Boolean)
            : [],
      });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message:
          "No coding problem found for the selected filters.",
      });
    }

    return res.status(200).json({
      success: true,
      data: problem,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Interview Coding Problems
|--------------------------------------------------------------------------
|
| Supports:
|   beginner
|   junior
|   mid
|   senior
|   advanced
|
*/

const getInterviewCodingProblems = async (req, res) => {
  try {
    const {
      level = "junior",
      language,
      count = 5,
      excludeProblemIds,
    } = req.query;

    const problems =
      await codingProblemSelectionService.getInterviewProblems({
        level,
        language,
        count: Number(count),

        excludeProblemIds:
          excludeProblemIds
            ? excludeProblemIds
                .split(",")
                .filter(Boolean)
            : [],
      });

    return res.status(200).json({
      success: true,
      mode: "interview",
      level,
      count: problems.length,
      data: problems,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Coding Problem Statistics
|--------------------------------------------------------------------------
*/

const getCodingProblemStats = async (req, res) => {
  try {
    const stats =
      await codingProblemSelectionService.getProblemStats();

    return res.status(200).json({
      success: true,
      data: stats,
    });

  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Adaptive Coding Problem
|--------------------------------------------------------------------------
*/

const getAdaptiveCodingProblem = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { targetRole, language, excludeProblemIds } = req.query;

    const problem = await codingProblemSelectionService.getAdaptiveProblem({
      userId,
      targetRole,
      preferredLanguage: language,
      excludeProblemIds: excludeProblemIds
        ? excludeProblemIds.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
    });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message: "No suitable coding problem found for your current profile and calibration.",
      });
    }

    return res.status(200).json({
      success: true,
      data: problem,
    });
  } catch (error) {
    return sendError(res, error);
  }
};


/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  createSubmission,
  executeSubmission,
  getSubmission,
  history,
  getCapability,

  getProblems,
  getProblem,
  createCustomProblem,

  getRandomCodingProblem,
  getInterviewCodingProblems,
  getCodingProblemStats,
  getAdaptiveCodingProblem,
};
