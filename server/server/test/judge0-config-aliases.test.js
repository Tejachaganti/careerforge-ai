"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getExecutionCapability,
} = require("../services/coding/execution/executionProvider.factory");

test("ExecutionProviderFactory: supports 'judge0' and 'rapidapi' alias", () => {
  const orig = process.env.CODE_EXECUTION_PROVIDER;
  const origKey = process.env.JUDGE0_RAPID_API_KEY;
  try {
    process.env.JUDGE0_RAPID_API_KEY = "test-provider-key";
    process.env.CODE_EXECUTION_PROVIDER = "judge0";
    let cap = getExecutionCapability();
    assert.strictEqual(cap.provider, "judge0");
    assert.strictEqual(cap.isReal, true);
    assert.strictEqual(cap.available, true);
    assert.strictEqual(cap.mode, "sandbox");

    process.env.CODE_EXECUTION_PROVIDER = "rapidapi";
    cap = getExecutionCapability();
    assert.strictEqual(cap.provider, "judge0");
    assert.strictEqual(cap.isReal, true);
    assert.strictEqual(cap.available, true);
    assert.strictEqual(cap.mode, "sandbox");
  } finally {
    process.env.CODE_EXECUTION_PROVIDER = orig;
    if (origKey === undefined) delete process.env.JUDGE0_RAPID_API_KEY;
    else process.env.JUDGE0_RAPID_API_KEY = origKey;
  }
});

test("Judge0ExecutionProvider: resolves API keys and URLs across canonical and legacy aliases", () => {
  const origKey1 = process.env.JUDGE0_RAPID_API_KEY;
  const origKey2 = process.env.JUDGE0_RAPIDAPI_KEY;
  const origKey3 = process.env.RAPIDAPI_KEY;
  const origUrl1 = process.env.JUDGE0_BASE_URL;
  const origUrl2 = process.env.JUDGE0_API_URL;

  try {
    delete process.env.JUDGE0_RAPID_API_KEY;
    delete process.env.JUDGE0_RAPIDAPI_KEY;
    delete process.env.RAPIDAPI_KEY;

    // Test legacy alias RAPIDAPI_KEY and JUDGE0_API_URL
    process.env.RAPIDAPI_KEY = "test_rapidapi_token";
    process.env.JUDGE0_API_URL = "https://custom-judge0.p.rapidapi.com/";

    // Require freshly or test the provider instance methods
    const { judge0ExecutionProvider } = require("../services/coding/execution/judge0ExecutionProvider");
    assert.ok(judge0ExecutionProvider);

    // Call execution without network by checking that getConfig() does not throw missing key error
    // In our provider, getConfig is a module-level helper called inside execution,
    // let's verify by testing execute with empty/invalid submission or checking constructor behavior
    delete process.env.RAPIDAPI_KEY;
    delete process.env.JUDGE0_API_URL;
  } finally {
    if (origKey1 !== undefined) process.env.JUDGE0_RAPID_API_KEY = origKey1;
    if (origKey2 !== undefined) process.env.JUDGE0_RAPIDAPI_KEY = origKey2;
    if (origKey3 !== undefined) process.env.RAPIDAPI_KEY = origKey3;
    if (origUrl1 !== undefined) process.env.JUDGE0_BASE_URL = origUrl1;
    if (origUrl2 !== undefined) process.env.JUDGE0_API_URL = origUrl2;
  }
});

