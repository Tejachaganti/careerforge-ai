"use strict";

const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const LANGUAGE_CONFIG = Object.freeze({
  python: {
    image: "python:3.12-slim",
    sourceFile: "main.py",
    command: ["python", "/workspace/main.py"],
  },

  javascript: {
    image: "node:22-slim",
    sourceFile: "main.js",
    command: ["node", "/workspace/main.js"],
  },

  java: {
    image: "eclipse-temurin:21-jdk",
    sourceFile: "Main.java",
    command: [
      "sh",
      "-c",
      "mkdir -p /tmp/cf && javac /workspace/Main.java -d /tmp/cf && java -cp /tmp/cf Main",
    ],
  },

  cpp: {
    image: "gcc:14",
    sourceFile: "main.cpp",
    command: [
      "sh",
      "-c",
    "mkdir -p /run/cf && cp /workspace/main.cpp /run/cf/main.cpp && TMPDIR=/run/cf g++ /run/cf/main.cpp -O2 -o /run/cf/main && /run/cf/main",
    ],
  },
});

function normalizeLanguage(value) {
  const language = String(value || "")
    .trim()
    .toLowerCase();

  const aliases = {
    py: "python",
    python3: "python",
    js: "javascript",
    node: "javascript",
    nodejs: "javascript",
    cxx: "cpp",
    "c++": "cpp",
  };

  return aliases[language] || language;
}

function normalizeOutput(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\s*([\[\]\{\}\(\),:])\s*/g, "$1")
    )
    .join("\n")
    .trim();
}

function clampNumber(value, fallback, min, max) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(Math.max(number, min), max);
}

function checkDockerAvailability(timeoutMs = 2000) {
  return new Promise((resolve) => {
    let child;
    let settled = false;
    const finish = (available, warning) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ available, ...(warning ? { warning } : {}) });
    };
    const timer = setTimeout(() => {
      try { child?.kill("SIGKILL"); } catch (_) {}
      finish(false, "Docker did not respond. Start Docker Desktop or configure Judge0 code execution.");
    }, timeoutMs);

    try {
      child = spawn("docker", ["info", "--format", "{{.ServerVersion}}"], {
        windowsHide: true,
        stdio: "ignore",
      });
    } catch (error) {
      finish(false, dockerUnavailableMessage(error));
      return;
    }
    child.on("error", (error) => finish(false, dockerUnavailableMessage(error)));
    child.on("close", (code) => code === 0
      ? finish(true)
      : finish(false, "Docker is installed but its daemon is unavailable. Start Docker Desktop or configure Judge0 code execution."));
  });
}

function dockerUnavailableMessage(error) {
  return error?.code === "ENOENT"
    ? "Docker CLI is not installed or is missing from the server PATH. Install/start Docker Desktop, or configure Judge0 code execution with a Judge0 API key."
    : "Docker is unavailable. Start Docker Desktop or configure Judge0 code execution.";
}

function runProcess(command, args, input, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const startedAt = Date.now();

    const timer = setTimeout(() => {
      if (settled) return;

      settled = true;

      try {
        child.kill("SIGKILL");
      } catch (_) {}

      resolve({
        stdout,
        stderr: `${stderr}\nExecution timed out.`,
        exitCode: null,
        timedOut: true,
        executionTimeMs: Date.now() - startedAt,
      });
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      if (settled) return;

      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.on("close", (exitCode) => {
      if (settled) return;

      settled = true;
      clearTimeout(timer);

      resolve({
        stdout,
        stderr,
        exitCode,
        timedOut: false,
        executionTimeMs: Date.now() - startedAt,
      });
    });

    child.stdin.end(input == null ? "" : String(input));
  });
}

class DockerExecutionProvider {
  async execute({ problem, submission }) {
    if (!problem) {
      throw new Error("Coding problem is required.");
    }

    if (!submission) {
      throw new Error("Coding submission is required.");
    }

    if (!submission.sourceCode) {
      throw new Error("Submission source code is empty.");
    }

    const testCases = Array.isArray(problem.testCases)
      ? problem.testCases
      : [];

    if (!testCases.length) {
      return {
        status: "system_error",
        testResults: [],
        executionTimeMs: 0,
        memoryUsedMb: 0,
      };
    }

    const language = normalizeLanguage(submission.language);
    const config = LANGUAGE_CONFIG[language];

    if (!config) {
      return {
        status: "system_error",
        testResults: [],
        executionTimeMs: 0,
        memoryUsedMb: 0,
      };
    }

    const supportedLanguages = Array.isArray(problem.supportedLanguages)
      ? problem.supportedLanguages.map(normalizeLanguage)
      : [];

    if (
      supportedLanguages.length &&
      !supportedLanguages.includes(language)
    ) {
      return {
        status: "system_error",
        testResults: [],
        executionTimeMs: 0,
        memoryUsedMb: 0,
      };
    }

    const timeLimitSeconds = clampNumber(
      problem.timeLimitSeconds,
      5,
      1,
      30
    );

    const memoryLimitMb = clampNumber(
      problem.memoryLimitMb,
      256,
      64,
      1024
    );

    const timeoutMs = timeLimitSeconds * 1000 + 2000;

    const testResults = [];

    let totalTimeMs = 0;
    let overallStatus = "accepted";

    for (let index = 0; index < testCases.length; index += 1) {
      const testCase = testCases[index];

      const result = await this.executeTestCase({
  language,
  config,
  sourceCode: submission.sourceCode,
  input: testCase.input || "",
  timeoutMs,
  memoryLimitMb,
});

      const actualOutput = normalizeOutput(result.stdout);
      const expectedOutput = normalizeOutput(
        testCase.expectedOutput
      );

      const passed =
        !result.timedOut &&
        result.exitCode === 0 &&
        actualOutput === expectedOutput;

      let status = "accepted";

      if (result.timedOut) {
        status = "time_limit";
      } else if (result.exitCode !== 0) {
        status = "runtime_error";
      } else if (!passed) {
        status = "wrong_answer";
      }

      testResults.push({
        testCaseIndex: index,

        passed,

        input: testCase.isHidden
          ? "[hidden]"
          : String(testCase.input || ""),

        expectedOutput: testCase.isHidden
          ? "[hidden]"
          : String(testCase.expectedOutput || ""),

        actualOutput: testCase.isHidden
          ? "[hidden]"
          : actualOutput,

        executionTimeMs: result.executionTimeMs,

        error: result.timedOut
          ? "Execution timed out."
          : normalizeOutput(result.stderr),
      });

      totalTimeMs += result.executionTimeMs || 0;

      if (!passed) {
        overallStatus = status;
        break;
      }
    }

    return {
      status: overallStatus,

      testResults,

      executionTimeMs: totalTimeMs,

      memoryUsedMb: 0,
    };
  }

 async executeTestCase({
  language,
  config,
  sourceCode,
  input,
  timeoutMs,
  memoryLimitMb,
}) {
    const directoryName =
      `careerforge-${crypto.randomUUID()}`;

    const tempDirectory = path.join(
      os.tmpdir(),
      directoryName
    );

    const sourcePath = path.join(
      tempDirectory,
      config.sourceFile
    );

    await fs.mkdir(tempDirectory, {
      recursive: true,
    });

    try {
      await fs.writeFile(
        sourcePath,
        sourceCode,
        {
          encoding: "utf8",
          mode: 0o444,
        }
      );

      const dockerArgs = [
  "run",
  "--rm",

  "-i",

  "--network",
  "none",

        "--memory",
        `${memoryLimitMb}m`,

        "--cpus",
        "1",

        "--pids-limit",
        "64",

        "--cap-drop",
        "ALL",

        "--security-opt",
        "no-new-privileges",

        "--read-only",
        
      "--tmpfs",
"/tmp:rw,noexec,nosuid,size=64m",

...(language === "cpp"
  ? [
      "--tmpfs",
      "/run/cf:rw,exec,nosuid,size=64m",
    ]
  : []),
        "--workdir",
        "/workspace",

        "--mount",
        `type=bind,source=${tempDirectory},target=/workspace,readonly`,

        config.image,

        ...config.command,
      ];

      try {
        return await runProcess(
          "docker",
          dockerArgs,
          input,
          timeoutMs
        );
      } catch (error) {
        if (error?.code === "ENOENT") {
          throw new Error("Docker code execution is selected, but the Docker CLI is not installed or is missing from the server PATH. Install/start Docker Desktop, or configure CODE_EXECUTION_PROVIDER=judge0 with a Judge0 API key.");
        }
        throw error;
      }
    } finally {
      await fs.rm(tempDirectory, {
        recursive: true,
        force: true,
      });
    }
  }
}

module.exports = {
  DockerExecutionProvider,
  checkDockerAvailability,

  dockerExecutionProvider:
    new DockerExecutionProvider(),
};
