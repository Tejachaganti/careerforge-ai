"use strict";

/*
 * Judge0 execution provider.
 *
 * This provider:
 * 1. Sends source code + stdin to Judge0.
 * 2. Receives a submission token.
 * 3. Polls Judge0 until execution finishes.
 * 4. Converts Judge0's result into CareerForge's
 *    internal execution-result format.
 *
 * It NEVER executes user code inside Node.js.
 */

const DEFAULT_BASE_URL =
  "https://judge0-ce.p.rapidapi.com";

const DEFAULT_HOST =
  "judge0-ce.p.rapidapi.com";

const DEFAULT_POLL_INTERVAL_MS = 1000;

const DEFAULT_MAX_POLL_ATTEMPTS = 30;

const DEFAULT_REQUEST_TIMEOUT_MS = 10000;


/*
 * Judge0 status IDs.
 */
const JUDGE0_STATUS = Object.freeze({
  IN_QUEUE: 1,
  PROCESSING: 2,
  ACCEPTED: 3,
  WRONG_ANSWER: 4,
  TIME_LIMIT: 5,
  COMPILATION_ERROR: 6,

  RUNTIME_ERROR_SIGSEGV: 7,
  RUNTIME_ERROR_SIGXFSZ: 8,
  RUNTIME_ERROR_SIGFPE: 9,
  RUNTIME_ERROR_SIGABRT: 10,
  RUNTIME_ERROR_NZEC: 11,
  RUNTIME_ERROR_OTHER: 12,

  INTERNAL_ERROR: 13,
  EXEC_FORMAT_ERROR: 14,
});


/*
 * Map our language names to Judge0 language names.
 *
 * We intentionally resolve the actual Judge0 ID
 * dynamically instead of hardcoding IDs.
 */
const LANGUAGE_ALIASES = Object.freeze({
  python: [
    "python",
    "python 3",
    "python3",
    "python (3",
  ],

  javascript: [
    "javascript",
    "node.js",
    "nodejs",
  ],

  java: [
    "java",
    "java openjdk",
  ],

  cpp: [
    "c++",
    "c++ (gcc",
    "gnu c++",
  ],

  c: [
    "c",
    "c (gcc",
    "gnu c",
  ],

  typescript: [
    "typescript",
  ],
});


function normalizeLanguageName(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}


function normalizeOutput(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
}


function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}


function getConfig() {
  const apiKey =
    process.env.JUDGE0_RAPID_API_KEY ||
    process.env.JUDGE0_RAPIDAPI_KEY ||
    process.env.RAPIDAPI_KEY;

  const baseUrl =
    String(
      process.env.JUDGE0_BASE_URL ||
        process.env.JUDGE0_API_URL ||
        DEFAULT_BASE_URL
    ).replace(/\/+$/, "");

  const host =
    process.env.JUDGE0_HOST ||
    DEFAULT_HOST;

  if (!apiKey) {
    throw new Error(
      "JUDGE0_RAPID_API_KEY must be configured."
    );
  }

  return {
    apiKey,
    baseUrl,
    host,
  };
}


function createJudge0Error(message, { code = "JUDGE0_UNAVAILABLE", statusCode = 503, cause } = {}) {
  const err = new Error(message);
  err.code = code;
  err.statusCode = statusCode;
  if (cause) err.cause = cause;
  return err;
}

function mapJudge0HttpError(status, bodyText, operation) {
  const snippet = String(bodyText || "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (status === 401 || status === 403) {
    return createJudge0Error(
      `Judge0 authentication failed (${status}) while ${operation}.`,
      { code: "JUDGE0_AUTH_ERROR", statusCode: 502 }
    );
  }
  if (status === 429) {
    return createJudge0Error(
      `Judge0 rate limit exceeded while ${operation}. Please retry shortly.`,
      { code: "JUDGE0_RATE_LIMITED", statusCode: 429 }
    );
  }
  if (status >= 500 && status <= 504) {
    return createJudge0Error(
      `Judge0 service unavailable (${status}) while ${operation}.`,
      { code: "JUDGE0_UNAVAILABLE", statusCode: 503 }
    );
  }
  return createJudge0Error(
    `Judge0 request failed (${status}) while ${operation}${snippet ? `: ${snippet}` : "."}`,
    { code: "JUDGE0_REQUEST_ERROR", statusCode: status >= 400 && status < 500 ? 400 : 502 }
  );
}

class Judge0ExecutionProvider {
  constructor({
    fetchImpl = globalThis.fetch,
    pollIntervalMs =
      DEFAULT_POLL_INTERVAL_MS,
    maxPollAttempts =
      DEFAULT_MAX_POLL_ATTEMPTS,
    requestTimeoutMs =
      DEFAULT_REQUEST_TIMEOUT_MS,
  } = {}) {
    if (typeof fetchImpl !== "function") {
      throw new Error(
        "Fetch API is not available."
      );
    }

    this.fetch = fetchImpl;

    this.pollIntervalMs =
      pollIntervalMs;

    this.maxPollAttempts =
      maxPollAttempts;

    this.requestTimeoutMs =
      Number.isFinite(Number(requestTimeoutMs)) && Number(requestTimeoutMs) > 0
        ? Number(requestTimeoutMs)
        : DEFAULT_REQUEST_TIMEOUT_MS;

    this.languageCache = new Map();
  }

  async fetchWithTimeout(url, fetchOptions, operation) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeoutMs = this.requestTimeoutMs;
    let timer = null;

    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (controller) {
          try {
            controller.abort();
          } catch (_) {}
        }
        reject(
          createJudge0Error(
            `Judge0 request timed out after ${timeoutMs}ms while ${operation}.`,
            { code: "JUDGE0_TIMEOUT", statusCode: 504 }
          )
        );
      }, timeoutMs);
      timer.unref?.();
    });

    const requestOptions = controller
      ? { ...fetchOptions, signal: controller.signal }
      : { ...fetchOptions };

    try {
      const response = await Promise.race([
        this.fetch(url, requestOptions).catch((err) => {
          if (err?.code === "JUDGE0_TIMEOUT") throw err;
          if (err?.name === "AbortError" || err?.code === "ABORT_ERR" || err?.code === "ETIMEDOUT") {
            throw createJudge0Error(
              `Judge0 request timed out after ${timeoutMs}ms while ${operation}.`,
              { code: "JUDGE0_TIMEOUT", statusCode: 504, cause: err }
            );
          }
          throw createJudge0Error(
            `Judge0 provider unavailable while ${operation}: ${err?.message || "network error"}`,
            { code: "JUDGE0_UNAVAILABLE", statusCode: 503, cause: err }
          );
        }),
        timeoutPromise,
      ]);
      return response;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }


  /*
   * Common Judge0 headers.
   */
  getHeaders(config) {
    return {
      "Content-Type":
        "application/json",

      "X-RapidAPI-Key":
        config.apiKey,

      "X-RapidAPI-Host":
        config.host,
    };
  }


  /*
   * Retrieve Judge0's available languages.
   *
   * We cache them because language IDs don't need
   * to be downloaded for every test case.
   */
  async getLanguages() {
    if (this.languageCache.size > 0) {
      return this.languageCache;
    }

    const config =
      getConfig();

    const response =
      await this.fetchWithTimeout(
        `${config.baseUrl}/languages`,
        {
          method: "GET",
          headers:
            this.getHeaders(config),
        },
        "fetching languages"
      );

    if (!response.ok) {
      const body =
        await response.text();

      throw mapJudge0HttpError(
        response.status,
        body,
        "fetching languages"
      );
    }

    const languages =
      await response.json();

    if (!Array.isArray(languages)) {
      throw new Error(
        "Judge0 returned an invalid languages response."
      );
    }

    for (const language of languages) {
      if (
        language?.id === undefined ||
        !language?.name
      ) {
        continue;
      }

      this.languageCache.set(
        normalizeLanguageName(
          language.name
        ),
        Number(language.id)
      );
    }

    return this.languageCache;
  }


  /*
   * Resolve CareerForge language -> Judge0 ID.
   */
  async resolveLanguageId(
    language
  ) {
    const normalized =
      normalizeLanguageName(
        language
      );

    if (!normalized) {
      throw new Error(
        "Programming language is required."
      );
    }

    const languages =
      await this.getLanguages();

    /*
     * First try exact match.
     */
    if (
      languages.has(
        normalized
      )
    ) {
      return languages.get(
        normalized
      );
    }

    /*
     * Then try aliases.
     */
    const aliases =
      LANGUAGE_ALIASES[
        normalized
      ] || [normalized];

    for (const alias of aliases) {
      for (
        const [
          judgeName,
          judgeId,
        ] of languages.entries()
      ) {
        if (
          judgeName === alias ||
          judgeName.includes(alias)
        ) {
          return judgeId;
        }
      }
    }

    throw new Error(
      `Judge0 does not support language '${language}'.`
    );
  }


  /*
   * Submit one test case to Judge0.
   */
  async createSubmission({
    sourceCode,
    languageId,
    input,
    expectedOutput,
    problem,
  }) {
    const config =
      getConfig();

    const payload = {
      source_code:
        sourceCode,

      language_id:
        languageId,

      stdin:
        input || "",

      expected_output:
        expectedOutput || "",

      cpu_time_limit:
        Number(
          problem?.timeLimitSeconds
        ) || 5,

      memory_limit:
        (Number(
          problem?.memoryLimitMb
        ) || 256) * 1024,

      enable_network:
        false,
    };

    const response =
      await this.fetchWithTimeout(
        `${config.baseUrl}/submissions?base64_encoded=false&wait=false`,
        {
          method: "POST",

          headers:
            this.getHeaders(config),

          body:
            JSON.stringify(
              payload
            ),
        },
        "creating submission"
      );

    if (!response.ok) {
      const body =
        await response.text();

      throw mapJudge0HttpError(
        response.status,
        body,
        "creating submission"
      );
    }

    const result =
      await response.json();

    if (!result?.token) {
      throw new Error(
        "Judge0 did not return a submission token."
      );
    }

    return result.token;
  }


  /*
   * Poll one Judge0 submission.
   */
  async getSubmissionResult(
    token
  ) {
    const config =
      getConfig();

    for (
      let attempt = 0;
      attempt <
        this.maxPollAttempts;
      attempt += 1
    ) {
      const response =
        await this.fetchWithTimeout(
          `${config.baseUrl}/submissions/${encodeURIComponent(
            token
          )}?base64_encoded=false`,
          {
            method: "GET",

            headers:
              this.getHeaders(
                config
              ),
          },
          "polling submission result"
        );

      if (!response.ok) {
        const body =
          await response.text();

        throw mapJudge0HttpError(
          response.status,
          body,
          "polling submission result"
        );
      }

      const result =
        await response.json();

      const statusId =
        Number(
          result?.status?.id
        );

      if (
        statusId !==
          JUDGE0_STATUS.IN_QUEUE &&
        statusId !==
          JUDGE0_STATUS.PROCESSING
      ) {
        return result;
      }

      await sleep(
        this.pollIntervalMs
      );
    }

    throw createJudge0Error(
      "Judge0 execution polling timed out.",
      { code: "JUDGE0_EXECUTION_TIMEOUT", statusCode: 504 }
    );
  }


  /*
   * Convert Judge0 status to CareerForge status.
   */
  mapStatus(statusId) {
    switch (
      Number(statusId)
    ) {
      case JUDGE0_STATUS.ACCEPTED:
        return "accepted";

      case JUDGE0_STATUS.WRONG_ANSWER:
        return "wrong_answer";

      case JUDGE0_STATUS.TIME_LIMIT:
        return "time_limit";

      case JUDGE0_STATUS.COMPILATION_ERROR:
        return "compile_error";

      case JUDGE0_STATUS.RUNTIME_ERROR_SIGSEGV:
      case JUDGE0_STATUS.RUNTIME_ERROR_SIGXFSZ:
      case JUDGE0_STATUS.RUNTIME_ERROR_SIGFPE:
      case JUDGE0_STATUS.RUNTIME_ERROR_SIGABRT:
      case JUDGE0_STATUS.RUNTIME_ERROR_NZEC:
      case JUDGE0_STATUS.RUNTIME_ERROR_OTHER:
        return "runtime_error";

      case JUDGE0_STATUS.INTERNAL_ERROR:
      case JUDGE0_STATUS.EXEC_FORMAT_ERROR:
        return "system_error";

      default:
        return "system_error";
    }
  }


  /*
   * Convert one Judge0 result into our test result.
   */
  buildTestResult({
    index,
    testCase,
    result,
  }) {
    const statusId =
      Number(
        result?.status?.id
      );

    const status =
      this.mapStatus(
        statusId
      );

    const actualOutput =
      String(
        result?.stdout || ""
      );

    const expectedOutput =
      String(
        testCase?.expectedOutput || ""
      );

    const passed =
      status === "accepted" &&
      normalizeOutput(
        actualOutput
      ) ===
        normalizeOutput(
          expectedOutput
        );

    let error = "";

    if (!passed) {
      error =
        result?.compile_output ||
        result?.stderr ||
        result?.message ||
        (
          status ===
          "wrong_answer"
            ? "Wrong answer."
            : ""
        );
    }

    return {
      testCaseIndex:
        index,

      passed,

      input:
        testCase?.isHidden
          ? "[hidden]"
          : String(
              testCase?.input || ""
            ),

      expectedOutput:
        testCase?.isHidden
          ? "[hidden]"
          : expectedOutput,

      actualOutput:
        testCase?.isHidden
          ? passed
            ? "[hidden]"
            : "[hidden]"
          : actualOutput,

      executionTimeMs:
        Number.isFinite(
          Number(
            result?.time
          )
        )
          ? Math.round(
              Number(
                result.time
              ) * 1000
            )
          : 0,

      error:
        String(error || ""),
    };
  }


  /*
   * Execute every problem test case.
   */
  async execute({
    problem,
    submission,
  }) {
    if (!problem) {
      throw new Error(
        "Coding problem is required."
      );
    }

    if (!submission) {
      throw new Error(
        "Coding submission is required."
      );
    }

    if (
      !submission.sourceCode
    ) {
      throw new Error(
        "Submission source code is empty."
      );
    }

    const testCases =
      Array.isArray(
        problem.testCases
      )
        ? problem.testCases
        : [];

    if (!testCases.length) {
      return {
        status:
          "system_error",

        testResults: [],

        executionTimeMs: 0,

        memoryUsedMb: 0,
      };
    }

    const languageId =
      await this.resolveLanguageId(
        submission.language
      );

    const testResults = [];

    let totalTimeMs = 0;

    let peakMemoryKb = 0;

    let overallStatus =
      "accepted";

    for (
      let index = 0;
      index <
        testCases.length;
      index += 1
    ) {
      const testCase =
        testCases[index];

      const token =
        await this.createSubmission({
          sourceCode:
            submission.sourceCode,

          languageId,

          input:
            testCase.input,

          expectedOutput:
            testCase.expectedOutput,

          problem,
        });

      const result =
        await this.getSubmissionResult(
          token
        );

      const testResult =
        this.buildTestResult({
          index,
          testCase,
          result,
        });

      testResults.push(
        testResult
      );

      totalTimeMs +=
        Number(
          testResult.executionTimeMs
        ) || 0;

      peakMemoryKb =
        Math.max(
          peakMemoryKb,
          Number(
            result?.memory
          ) || 0
        );

      if (
        !testResult.passed
      ) {
        overallStatus =
          this.mapStatus(
            result?.status?.id
          );

        /*
         * Stop immediately on compile,
         * runtime, timeout or wrong answer.
         */
        break;
      }
    }

    /*
     * If every executed test passed,
     * the submission is accepted.
     */
    if (
      testResults.length ===
        testCases.length &&
      testResults.every(
        (test) =>
          test.passed === true
      )
    ) {
      overallStatus =
        "accepted";
    }

    return {
      status:
        overallStatus,

      testResults,

      executionTimeMs:
        totalTimeMs,

      memoryUsedMb:
        peakMemoryKb > 0
          ? Number(
              (
                peakMemoryKb /
                1024
              ).toFixed(2)
            )
          : 0,
    };
  }
}


module.exports = {
  Judge0ExecutionProvider,

  judge0ExecutionProvider:
    new Judge0ExecutionProvider(),
};