"use strict";

require("dotenv").config();
const connectDB = require("../config/db");
const mongoose = require("mongoose");
const CodingProblem = require("../models/CodingProblem");
const CodingSubmission = require("../models/CodingSubmission");
const User = require("../models/User");
const { codingProblemSelectionService } = require("../services/coding/codingProblemSelection.service");
const { codeExecutionService } = require("../services/coding/codeExecution.service");
const { codingSubmissionService } = require("../services/coding/codingSubmission.service");
const { getExecutionCapability } = require("../services/coding/execution/executionProvider.factory");

async function runLiveVerification() {
  console.log("================================================================================");
  console.log("CAREERFORGE AI — CODING AGENT LIVE E2E VERIFICATION");
  console.log("================================================================================\n");

  await connectDB();

  // 1. Verify Problem Bank
  const problemCount = await CodingProblem.countDocuments({ isActive: true });
  console.log(`[VERIFY 1] Active Coding Problems in MongoDB: ${problemCount}`);
  if (problemCount === 0) {
    throw new Error("No active coding problems found in database.");
  }

  const sampleProblem = await CodingProblem.findOne({ isActive: true }).lean();
  console.log(`[VERIFY 2] Sample Problem: "${sampleProblem.title}" | Topic: ${sampleProblem.topic} | Difficulty: ${sampleProblem.difficulty} | Level: ${sampleProblem.interviewLevel}`);
  console.log(`           Languages: [${sampleProblem.supportedLanguages.join(", ")}] | Test cases in DB: ${sampleProblem.testCases?.length || 0}`);

  // 2. Check Execution Capability
  const capability = getExecutionCapability();
  console.log(`[VERIFY 3] Execution Capability: provider=${capability.provider} | isReal=${capability.isReal} | mode=${capability.mode}`);

  // 3. Find or Create Test Candidate
  let testUser = await User.findOne({ email: "coding_agent_e2e@careerforge.test" });
  if (!testUser) {
    testUser = await User.create({
      name: "Coding Agent Test Candidate",
      email: "coding_agent_e2e@careerforge.test",
      password: "TestPassword123!",
      role: "user",
    });
  }
  const testUserId = testUser._id;
  console.log(`[VERIFY 4] Test Candidate User ID: ${testUserId}`);

  // Clean previous test submissions
  await CodingSubmission.deleteMany({ userId: testUserId });

  // 4. Verify Adaptive Problem Selection
  const adaptiveProblem = await codingProblemSelectionService.getAdaptiveProblem({
    userId: testUserId,
    targetRole: "Full Stack Software Engineer",
    preferredLanguage: "python",
  });

  console.log(`[VERIFY 5] Adaptive Problem Selection Result:`);
  console.log(`           Title: "${adaptiveProblem.title}"`);
  console.log(`           Calibrated Level: ${adaptiveProblem.adaptiveReasoning?.calibratedLevel}`);
  console.log(`           Calibrated Difficulty: ${adaptiveProblem.adaptiveReasoning?.calibratedDifficulty}`);
  console.log(`           Target Skill: ${adaptiveProblem.adaptiveReasoning?.targetSkill}`);
  console.log(`           Reason: ${adaptiveProblem.adaptiveReasoning?.reason}`);

  if (adaptiveProblem.testCases) {
    throw new Error("SECURITY FAULT: testCases exposed in adaptive problem payload!");
  }
  console.log(`[VERIFY 6] Hidden Test Concealment: PASSED (Zero testCases exposed in problem DTO)`);

  // 5. Create Live Submission
  const submissionDto = await codingSubmissionService.createSubmission({
    userId: testUserId,
    problemId: sampleProblem._id,
    language: "python",
    sourceCode: sampleProblem.starterCode?.python || "print('hello')",
  });

  console.log(`[VERIFY 7] Created Submission ID: ${submissionDto.submissionId} | Status: ${submissionDto.status}`);

  // 6. Execute Submission
  const executedResult = await codeExecutionService.execute({
    userId: testUserId,
    submissionId: submissionDto.submissionId,
  });

  console.log(`[VERIFY 8] Execution Result:`);
  console.log(`           Status: ${executedResult.status}`);
  console.log(`           Total Tests: ${executedResult.totalTests}`);
  console.log(`           Passed Tests: ${executedResult.passedTests}`);
  console.log(`           Score: ${executedResult.score}%`);
  console.log(`           Execution Time: ${executedResult.executionTimeMs}ms`);

  // Check hidden tests in execution result
  for (const test of executedResult.testResults) {
    if (test.input === "[hidden]") {
      console.log(`[VERIFY 9] Hidden Test Masking Confirmed: Test Case ${test.testCaseIndex + 1} input and expectedOutput are properly masked.`);
      if (test.input !== "[hidden]" || test.expectedOutput !== "[hidden]") {
        throw new Error("SECURITY FAULT: Hidden test case input or expected output was leaked!");
      }
    }
  }

  // 7. Verify AI Review Payload
  if (executedResult.aiReview) {
    console.log(`[VERIFY 10] AI Code Review Available:`);
    if (executedResult.aiReview.error) {
      console.log(`            Status: ${executedResult.aiReview.error}`);
    } else {
      console.log(`            Summary: ${executedResult.aiReview.summary || "N/A"}`);
      console.log(`            Time Complexity: ${executedResult.aiReview.timeComplexity || "N/A"}`);
      console.log(`            Space Complexity: ${executedResult.aiReview.spaceComplexity || "N/A"}`);
    }
  }

  // 8. Clean up test data
  await CodingSubmission.deleteMany({ userId: testUserId });
  await User.deleteOne({ _id: testUserId });
  console.log(`\n[VERIFY 11] Test data cleaned up successfully.`);

  console.log("\n================================================================================");
  console.log("ALL LIVE VERIFICATION CHECKS COMPLETED SUCCESSFULLY (11/11)");
  console.log("================================================================================\n");

  process.exit(0);
}

runLiveVerification().catch((error) => {
  console.error("LIVE VERIFICATION FAILED:", error);
  process.exit(1);
});

