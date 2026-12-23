"use strict";

const {
  mockExecutionProvider,
} = require("./mockExecutionProvider");

const {
  judge0ExecutionProvider,
} = require("./judge0ExecutionProvider");

const {
  dockerExecutionProvider,
} = require("./dockerExecutionProvider");

function getExecutionCapability() {
  const provider = String(
    process.env.CODE_EXECUTION_PROVIDER || ""
  )
    .trim()
    .toLowerCase();

  const isProd = process.env.NODE_ENV === "production";

  if (provider === "judge0" || provider === "rapidapi") {
    const configured = Boolean(
      process.env.JUDGE0_RAPID_API_KEY ||
      process.env.JUDGE0_RAPIDAPI_KEY ||
      process.env.RAPIDAPI_KEY
    );
    return {
      provider: "judge0",
      isReal: true,
      available: configured,
      mode: "sandbox",
      ...(configured ? {} : { warning: "Configure JUDGE0_RAPID_API_KEY to enable Judge0 code execution." }),
    };
  }

  if (provider === "docker") {
    return {
      provider: "docker",
      isReal: true,
      available: true,
      mode: "container",
    };
  }

  if (provider === "mock") {
    return {
      provider: "mock",
      isReal: false,
      available: !isProd,
      mode: "simulation",
      warning: isProd
        ? "Code execution is not configured for this environment. Mock code execution is disabled in production."
        : "Mock code execution provider active (development/test only).",
    };
  }

  return {
    provider: "none",
    isReal: false,
    available: false,
    mode: "disabled",
    warning: "Code execution is not configured for this environment.",
  };
}

function createExecutionProvider() {
  const capability = getExecutionCapability();
  const isProd = process.env.NODE_ENV === "production";

  switch (capability.provider) {
    case "judge0":
      return judge0ExecutionProvider;

    case "docker":
      return dockerExecutionProvider;

    case "mock":
      if (isProd) {
        throw new Error(
          "Code execution is not configured for this environment. Mock code execution is disabled in production."
        );
      }
      return mockExecutionProvider;

    default:
      if (isProd) {
        throw new Error(
          "Code execution is not configured for this environment."
        );
      }
      return mockExecutionProvider;
  }
}

module.exports = {
  createExecutionProvider,
  getExecutionCapability,
};
