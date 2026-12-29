"use strict";

const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function runLiveVerification() {
  console.log("================================================================");
  console.log("CAREERFORGE AI — PHASE 19.4 DASHBOARD RESEARCH LIVE E2E AUDIT");
  console.log("================================================================");

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("❌ MONGO_URI missing in .env");
    process.exit(1);
  }

  console.log("1. Connecting to MongoDB Atlas...");
  await mongoose.connect(mongoUri);
  console.log("✓ Connected to MongoDB Atlas");

  const User = require("../models/User");
  let testUser = await User.findOne({ email: "live-phase19-test@careerforge.ai" });
  if (!testUser) {
    testUser = await User.create({
      name: "Phase 19.4 E2E Test User",
      email: "live-phase19-test@careerforge.ai",
      password: "HashedTestPassword123!",
    });
  }

  const userId = testUser._id.toString();
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET || "secret", { expiresIn: "1h" });
  console.log("✓ Generated JWT auth token for test user:", userId);

  const testCases = [
    {
      id: 1,
      name: "Target Query: AI Engineer skills in India (Tavily)",
      query: "What skills are companies currently asking for in AI Engineer jobs in India?",
      expectedIntent: "career_research",
      validate: (data) => {
        const hasResearch = data.research?.available === true && data.research?.provider === "tavily";
        const count = data.research?.results?.length || 0;
        console.log(`   Provider: ${data.research?.provider}, Live sources count: ${count}`);
        if (count > 0) {
          console.log(`   Top Source: "${data.research.results[0].title}"`);
          console.log(`   Source URL: ${data.research.results[0].url}`);
        }
        return data.intent === "career_research" && hasResearch && count >= 5;
      },
    },
    {
      id: 2,
      name: "Secondary Query: Research current AI Engineer skills in India",
      query: "Research current AI Engineer skills in India.",
      expectedIntent: "career_research",
      validate: (data) => {
        const hasResearch = data.research?.available === true && data.research?.provider === "tavily";
        const count = data.research?.results?.length || 0;
        console.log(`   Provider: ${data.research?.provider}, Live sources count: ${count}`);
        return data.intent === "career_research" && hasResearch && count > 0;
      },
    },
    {
      id: 3,
      name: "Navigation Command: Show my job applications",
      query: "Show my job applications",
      expectedIntent: "ui_navigation",
      validate: (data) => {
        const action = data.uiActions?.find((a) => a.type === "PAGE_OPEN");
        console.log(`   Action: ${action?.type} -> ${action?.payload?.path}`);
        return data.intent === "ui_navigation" && action?.payload?.path === "/job-tracker";
      },
    },
    {
      id: 4,
      name: "Job Search Command: Find current AI Engineer internships in India",
      query: "Find current AI Engineer internships in India",
      expectedIntent: "job_search",
      validate: (data) => {
        const jobCount = data.jobs?.jobs?.length || 0;
        console.log(`   Adzuna live jobs returned: ${jobCount}`);
        if (jobCount > 0) {
          console.log(`   Sample job: "${data.jobs.jobs[0].title}" at ${data.jobs.jobs[0].company}`);
        }
        return data.intent === "job_search" && jobCount > 0;
      },
    },
  ];

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    console.log(`\n----------------------------------------------------------------`);
    console.log(`Test #${tc.id}: "${tc.query}"`);
    console.log(`Expected Intent: ${tc.expectedIntent}`);

    try {
      const res = await fetch("http://localhost:5000/api/ai/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Connection: "close",
        },
        body: JSON.stringify({ question: tc.query }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      }

      const data = await res.json();
      const ok = tc.validate(data);

      if (ok) {
        console.log(`>>> RESULT: PASS ✓`);
        passed += 1;
      } else {
        console.log(`>>> RESULT: FAIL ✖ (Validation criteria not met)`);
        failed += 1;
      }
    } catch (err) {
      console.log(`>>> RESULT: ERROR ✖ (${err.message})`);
      failed += 1;
    }

    await new Promise((r) => setTimeout(r, 1500));
  }

  console.log("\n================================================================");
  console.log(`PHASE 19.4 DASHBOARD RESEARCH AUDIT SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("================================================================");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runLiveVerification().catch((err) => {
  console.error("Fatal audit error:", err);
  process.exit(1);
});

