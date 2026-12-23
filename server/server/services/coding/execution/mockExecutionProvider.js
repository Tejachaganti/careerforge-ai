"use strict";

class MockExecutionProvider {
  async execute({
    problem,
    submission,
  }) {
    const testCases =
      Array.isArray(problem?.testCases)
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

    /*
     * This is intentionally a MOCK.
     *
     * It does not execute user code.
     * It only simulates an execution result
     * so that we can test the architecture safely.
     */

    const testResults =
      testCases.map(
        (testCase, index) => ({
          testCaseIndex: index,

          passed:
            false,

          input:
            testCase.isHidden
              ? "[hidden]"
              : testCase.input,

          expectedOutput:
            testCase.isHidden
              ? "[hidden]"
              : testCase.expectedOutput,

          actualOutput:
            "",

          executionTimeMs:
            0,

          error:
            "Mock execution provider: code was not executed.",
        })
      );

    return {
      status: "wrong_answer",

      testResults,

      executionTimeMs: 0,

      memoryUsedMb: 0,
    };
  }
}

module.exports = {
  MockExecutionProvider,

  mockExecutionProvider:
    new MockExecutionProvider(),
};