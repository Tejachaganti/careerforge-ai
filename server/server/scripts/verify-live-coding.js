"use strict";

require("dotenv").config();
const jwt = require("jsonwebtoken");
const connectDB = require("../config/db");
const User = require("../models/User");

async function main() {
  await connectDB();
  const user = await User.findOne({});
  if (!user) {
    console.error("No user found in database");
    process.exit(1);
  }

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" });
  console.log("Authenticated as:", user.email);

  // 1. Fetch problems
  const problemsRes = await fetch("http://localhost:5000/api/coding/problems", {
    headers: { Authorization: "Bearer " + token },
  });
  const problemsData = await problemsRes.json();
  console.log("Total problems returned from API:", problemsData.data.length);

  const patternProblems = problemsData.data.filter((p) => p.topic === "patterns");
  console.log("Pattern problems count:", patternProblems.length);
  console.log("Pattern titles:", patternProblems.map((p) => p.title));

  // 2. Test search queries simulated
  const testQueries = ["binary search", "pattern", "palindrome", "two sum", "floyd", "array"];
  for (const q of testQueries) {
    const query = q.toLowerCase();
    const matched = problemsData.data.filter((p) => {
      const matchTitle = p.title?.toLowerCase().includes(query);
      const matchDesc = p.description?.toLowerCase().includes(query);
      const matchTopic = p.topic?.toLowerCase().includes(query);
      const matchSubTopic = p.subTopic?.toLowerCase().includes(query);
      const matchConcepts = Array.isArray(p.concepts) && p.concepts.some((c) => String(c).toLowerCase().includes(query));
      return matchTitle || matchDesc || matchTopic || matchSubTopic || matchConcepts;
    });
    console.log(`Search query "${q}": found ${matched.length} problems (e.g. ${matched.slice(0, 2).map((p) => p.title).join(", ")})`);
  }

  // 3. Create Custom Problem
  const customRes = await fetch("http://localhost:5000/api/coding/problems", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({
      title: "Live Test Custom Calculator",
      description: "Given two numbers a and b, output their product.",
      topic: "basics",
      subTopic: "math",
      difficulty: "easy",
      interviewLevel: "beginner",
      inputFormat: "Two space-separated integers",
      outputFormat: "Integer product",
      testCases: [
        { input: "4 5", expectedOutput: "20", isHidden: false },
        { input: "6 7", expectedOutput: "42", isHidden: true },
      ],
    }),
  });
  const customData = await customRes.json();
  console.log("Create custom problem:", customData.success, customData.data?.title, "isCustom:", customData.data?.isCustom);

  // 4. Verify Custom Problem appears in user's problems
  const refreshedRes = await fetch("http://localhost:5000/api/coding/problems", {
    headers: { Authorization: "Bearer " + token },
  });
  const refreshedData = await refreshedRes.json();
  const foundCustom = refreshedData.data.find((p) => p.title === "Live Test Custom Calculator");
  console.log("Custom problem retrieved in problem list:", !!foundCustom, "isCustom:", foundCustom?.isCustom);

  // 5. Execute submission on custom problem
  const subRes = await fetch("http://localhost:5000/api/coding/submissions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({
      problemId: customData.data.problemId,
      language: "python",
      sourceCode: "import sys\nline = sys.stdin.read().strip()\nif line:\n    a, b = map(int, line.split())\n    print(a * b)",
    }),
  });
  const subData = await subRes.json();
  console.log("Create submission:", subData.success, "submissionId:", subData.data?._id);

  const execRes = await fetch(`http://localhost:5000/api/coding/submissions/${subData.data._id}/execute`, {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
  });
  const execData = await execRes.json();
  console.log("Execution status:", execData.data?.status, "Score:", execData.data?.score, "Test count:", execData.data?.testResults?.length);

  process.exit(0);
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
