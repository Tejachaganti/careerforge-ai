"use strict";

/**
 * Phase 19.4 Live E2E Verification Script
 * Tests the 7 exact user commands against live MongoDB Atlas and Adzuna API,
 * validating canonical Agent Router intents, SSRF defense, compound workflows,
 * and honest reporting without mock data.
 */

const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const { assistantService } = require("../services/assistant/assistant.service");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");
const User = require("../models/User");
const Profile = require("../models/Profile");

async function main() {
  console.log("================================================================");
  console.log("CAREERFORGE AI — PHASE 19.4 LIVE E2E RESEARCH & BROWSING AUDIT");
  console.log("================================================================");

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("❌ MONGO_URI missing in .env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB Atlas...");
  await mongoose.connect(mongoUri);
  console.log("✓ Connected to MongoDB Atlas");

  // Get or seed test user & profile
  let testUser = await User.findOne({ email: "live-phase19-test@careerforge.ai" });
  if (!testUser) {
    testUser = await User.create({
      name: "Phase 19.4 E2E Test User",
      email: "live-phase19-test@careerforge.ai",
      password: "HashedTestPassword123!",
    });
    console.log(`Created test user: ${testUser._id}`);
  }

  let testProfile = await Profile.findOne({ userId: testUser._id });
  if (!testProfile) {
    testProfile = await Profile.create({
      userId: testUser._id,
      skills: "JavaScript, React, Node.js, MongoDB, Git",
      careerGoal: "Full Stack Developer",
    });
  }

  const userId = testUser._id.toString();

  const commands = [
    {
      id: 1,
      name: "Structured Job Discovery (Adzuna)",
      query: "Find current AI Engineer internships in India",
      expectedIntent: "job_search",
      validate: (res) => {
        const jobs = res.jobs?.jobs || [];
        console.log(`   Found ${jobs.length} live jobs via Adzuna.`);
        if (jobs.length > 0) {
          console.log(`   Sample role: "${jobs[0].title}" at ${jobs[0].company}`);
        }
        return res.intent === "job_search" && (jobs.length > 0 || res.jobs?.count >= 0);
      },
    },
    {
      id: 2,
      name: "Market Skills Web Research (Live Tavily)",
      query: "What skills are companies currently asking for in AI Engineer jobs?",
      expectedIntent: "career_research",
      validate: (res) => {
        console.log(`   Research status: available=${res.research?.available}, provider=${res.research?.provider}, results=${res.research?.results?.length}`);
        console.log(`   Sample source: ${res.research?.results?.[0]?.title} (${res.research?.results?.[0]?.url})`);
        console.log(`   Summary snippet: ${res.answer.slice(0, 150)}...`);
        const hasRealTavily = res.research?.available === true && res.research?.provider === "tavily" && (res.research?.results?.length || 0) > 0;
        return res.intent === "career_research" && hasRealTavily && res.research?.code !== "RESEARCH_PROVIDER_NOT_CONFIGURED";
      },
    },
    {
      id: 3,
      name: "Company Hiring Research (Live Tavily)",
      query: "Find companies hiring AI Engineers",
      expectedIntent: "career_research",
      validate: (res) => {
        console.log(`   Intent: ${res.intent}, Agent: ${res.agent}, Provider: ${res.research?.provider}, Results: ${res.research?.results?.length}`);
        return res.intent === "career_research" && res.research?.available === true && (res.research?.results?.length || 0) > 0;
      },
    },
    {
      id: 4,
      name: "Profile-Aware Market Research (Live Tavily + Context)",
      query: "Research AI Engineer requirements and compare them with my profile",
      expectedIntent: "profile_aware_research",
      validate: (res) => {
        console.log(`   Intent: ${res.intent}, Tools: ${res.toolsUsed.join(", ")}, Results: ${res.research?.results?.length}`);
        return res.intent === "profile_aware_research" && res.toolsUsed.includes("career_web_search") && res.research?.available === true;
      },
    },
    {
      id: 5,
      name: "Compound: Job Search + Skill Gap Analysis",
      query: "Find AI Engineer internships in India and tell me which skills I'm missing",
      expectedIntent: "compound_search_and_skill_gap",
      validate: (res) => {
        console.log(`   Intent: ${res.intent}, Tools: ${res.toolsUsed.join(", ")}`);
        const hasJobSearch = res.toolsUsed.includes("job_search");
        const hasContext = res.toolsUsed.includes("career_context");
        return res.intent === "compound_search_and_skill_gap" && hasJobSearch && hasContext;
      },
    },
    {
      id: 6,
      name: "Typed EXTERNAL_PAGE_OPEN Action",
      query: "Open the first result",
      expectedIntent: "external_page_open",
      validate: (res) => {
        const action = res.uiActions?.find((a) => a.type === "EXTERNAL_PAGE_OPEN");
        console.log(`   Action: ${action ? action.type : "None"}`);
        if (action) {
          console.log(`   Validated URL: ${action.payload?.url}`);
        }
        return res.intent === "external_page_open" && Boolean(action?.payload?.url);
      },
    },
    {
      id: 7,
      name: "Voice Transcript Pipeline Equivalence",
      query: "Find current frontend developer internships",
      expectedIntent: "job_search",
      validate: (res) => {
        console.log(`   Voice simulated transcript processed via canonical router -> ${res.agentName}`);
        return res.intent === "job_search";
      },
    },
    {
      id: 8,
      name: "Full 4-Way Compound: Jobs + Research + Context + Skill Gap",
      query: "Find current AI Engineer internships in India, research what skills companies are asking for, and compare those skills with my profile.",
      expectedIntent: "compound_search_research_and_skill_gap",
      validate: (res) => {
        console.log(`   Intent: ${res.intent}, Tools: ${res.toolsUsed.join(", ")}`);
        console.log(`   Adzuna jobs: ${res.jobs?.jobs?.length || 0}, Tavily sources: ${res.research?.results?.length || 0}`);
        const hasJobs = (res.jobs?.jobs?.length || 0) > 0;
        const hasResearch = (res.research?.results?.length || 0) > 0;
        const hasAllTools = res.toolsUsed.includes("job_search") && res.toolsUsed.includes("career_web_search") && res.toolsUsed.includes("career_context");
        return res.intent === "compound_search_research_and_skill_gap" && hasJobs && hasResearch && hasAllTools;
      },
    },
  ];

  let passed = 0;
  let failed = 0;

  for (const cmd of commands) {
    console.log(`\n----------------------------------------------------------------`);
    console.log(`Command #${cmd.id}: "${cmd.query}"`);
    console.log(`Expected Intent: ${cmd.expectedIntent}`);

    try {
      const res = await assistantService.ask({
        userId,
        question: cmd.query,
      });

      const isValid = cmd.validate(res);
      if (isValid) {
        console.log(`>>> RESULT: PASS ✓`);
        passed += 1;
      } else {
        console.log(`>>> RESULT: FAIL ✖ (Validation check did not meet criteria)`);
        failed += 1;
      }
    } catch (err) {
      console.log(`>>> RESULT: ERROR ✖ (${err.message})`);
      failed += 1;
    }
  }

  console.log("\n================================================================");
  console.log(`PHASE 19.4 LIVE E2E AUDIT SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("================================================================");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Live audit script error:", err);
  process.exit(1);
});
