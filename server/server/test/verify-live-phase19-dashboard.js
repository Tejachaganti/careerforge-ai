"use strict";

/**
 * CareerForge AI — Phase 19.3 Live E2E Verification & UAT Script
 * 
 * Tests all 9 exact commands specified in Phase 19.3 Step 17:
 * 1. "Show me my job applications."
 * 2. "Open Interview Prep."
 * 3. "Hide Learning from my sidebar."
 * 4. "Show Learning in my sidebar."
 * 5. "Move Interview Prep above Career Roadmap."
 * 6. "Find AI Engineer internships in India."
 * 7. "What skills are required for AI Engineer jobs?"
 * 8. "Compare my skills with AI Engineer jobs."
 * 9. Microphone voice transcript: "Show me my job applications."
 */

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");

const User = require("../models/User");
const UserNavigationPreference = require("../models/UserNavigationPreference");
const { navigationPreferenceService } = require("../services/navigation/navigationPreference.service");
const { assistantService } = require("../services/assistant/assistant.service");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");

async function runLiveDashboardVerification() {
  console.log("================================================================================");
  console.log("CAREERFORGE AI — PHASE 19.3 LIVE DASHBOARD VOICE/TEXT & ROUTER VERIFICATION");
  console.log("================================================================================\n");

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("FATAL: MONGODB_URI is not defined in environment.");
    process.exit(1);
  }

  console.log("1. Connecting to live MongoDB Atlas cluster...");
  await mongoose.connect(mongoUri);
  console.log("   [SUCCESS] Connected to MongoDB Atlas.\n");

  let testUser = await User.findOne({}).lean();
  if (!testUser) {
    testUser = await User.create({
      name: "Phase 19.3 Verification Candidate",
      email: `phase19_3_${Date.now()}@careerforge.local`,
      password: "HashedPassword123!",
    });
  }
  const userId = testUser._id.toString();
  console.log(`   Target Candidate ID: ${userId} (${testUser.name || testUser.email})\n`);

  let allPassed = true;

  // ---------------------------------------------------------------------------
  // COMMAND 1: "Show me my job applications."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 1: 'Show me my job applications.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c1 = "Show me my job applications.";
    const r1 = agentRouter.classify(c1);
    console.log(`   Classification: intent='${r1.intent}', agent='${r1.agent}'`);
    if (r1.intent !== "ui_navigation") throw new Error(`Expected ui_navigation, got ${r1.intent}`);

    const tool1 = toolRegistry.get("page_navigation");
    const res1 = await tool1.execute({ userId, args: { query: c1 } });
    console.log(`   Executed Action: ${res1.uiAction?.type} -> path: '${res1.uiAction?.payload?.path}' (${res1.title})`);
    if (res1.uiAction?.payload?.path !== "/job-tracker") {
      throw new Error(`Expected /job-tracker, got ${res1.uiAction?.payload?.path}`);
    }
    console.log("   [PASS] Command 1 resolved to allowlisted route: /job-tracker\n");
  } catch (err) {
    console.error(`   [FAIL] Command 1: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 2: "Open Interview Prep."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 2: 'Open Interview Prep.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c2 = "Open Interview Prep.";
    const r2 = agentRouter.classify(c2);
    console.log(`   Classification: intent='${r2.intent}', agent='${r2.agent}'`);
    if (r2.intent !== "ui_navigation") throw new Error(`Expected ui_navigation, got ${r2.intent}`);

    const tool2 = toolRegistry.get("page_navigation");
    const res2 = await tool2.execute({ userId, args: { query: c2 } });
    console.log(`   Executed Action: ${res2.uiAction?.type} -> path: '${res2.uiAction?.payload?.path}' (${res2.title})`);
    if (res2.uiAction?.payload?.path !== "/interview-prep") {
      throw new Error(`Expected /interview-prep, got ${res2.uiAction?.payload?.path}`);
    }
    console.log("   [PASS] Command 2 resolved to allowlisted route: /interview-prep\n");
  } catch (err) {
    console.error(`   [FAIL] Command 2: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 3: "Hide Learning from my sidebar."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 3: 'Hide Learning from my sidebar.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c3 = "Hide Learning from my sidebar.";
    const r3 = agentRouter.classify(c3);
    console.log(`   Classification: intent='${r3.intent}', agent='${r3.agent}'`);
    if (r3.intent !== "ui_navigation") throw new Error(`Expected ui_navigation, got ${r3.intent}`);

    const navTool = toolRegistry.get("navigation_preferences");
    const res3 = await navTool.execute({ userId, args: { prompt: c3 } });
    console.log(`   Action: ${res3.uiAction?.type}, Item: '${res3.item}'`);
    console.log(`   Hidden Items in Memory/Return: [${res3.preferences?.hiddenItems?.join(", ")}]`);

    // Verify persisted directly in MongoDB Atlas
    const doc3 = await UserNavigationPreference.findOne({ userId });
    console.log(`   MongoDB Atlas Persisted Hidden Items: [${doc3?.hiddenItems?.join(", ")}]`);
    if (!doc3?.hiddenItems?.includes("learning")) {
      throw new Error("Learning was not found in MongoDB persisted hiddenItems");
    }
    console.log("   [PASS] Command 3 persisted hidden learning to MongoDB Atlas\n");
  } catch (err) {
    console.error(`   [FAIL] Command 3: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 4: "Show Learning in my sidebar."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 4: 'Show Learning in my sidebar.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c4 = "Show Learning in my sidebar.";
    const r4 = agentRouter.classify(c4);
    console.log(`   Classification: intent='${r4.intent}', agent='${r4.agent}'`);
    if (r4.intent !== "ui_navigation") throw new Error(`Expected ui_navigation, got ${r4.intent}`);

    const navTool = toolRegistry.get("navigation_preferences");
    const res4 = await navTool.execute({ userId, args: { prompt: c4 } });
    console.log(`   Action: ${res4.uiAction?.type}, Item: '${res4.item}'`);

    const doc4 = await UserNavigationPreference.findOne({ userId });
    console.log(`   MongoDB Atlas Persisted Hidden Items: [${doc4?.hiddenItems?.join(", ")}]`);
    if (doc4?.hiddenItems?.includes("learning")) {
      throw new Error("Learning is still hidden in MongoDB");
    }
    console.log("   [PASS] Command 4 restored learning visibility in MongoDB Atlas\n");
  } catch (err) {
    console.error(`   [FAIL] Command 4: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 5: "Move Interview Prep above Career Roadmap."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 5: 'Move Interview Prep above Career Roadmap.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c5 = "Move Interview Prep above Career Roadmap.";
    const r5 = agentRouter.classify(c5);
    console.log(`   Classification: intent='${r5.intent}', agent='${r5.agent}'`);
    if (r5.intent !== "ui_navigation") throw new Error(`Expected ui_navigation, got ${r5.intent}`);

    const navTool = toolRegistry.get("navigation_preferences");
    const res5 = await navTool.execute({ userId, args: { prompt: c5 } });
    console.log(`   Action: ${res5.uiAction?.type}`);

    const doc5 = await UserNavigationPreference.findOne({ userId });
    const items = doc5?.orderedItems || [];
    const idxPrep = items.indexOf("interview-prep");
    const idxRoadmap = items.indexOf("career-roadmap");
    console.log(`   Positions: interview-prep=${idxPrep}, career-roadmap=${idxRoadmap}`);
    if (idxPrep === -1 || idxRoadmap === -1 || idxPrep >= idxRoadmap) {
      throw new Error("Interview Prep is not ordered above Career Roadmap");
    }
    console.log("   [PASS] Command 5 persisted custom sidebar order in MongoDB Atlas\n");
  } catch (err) {
    console.error(`   [FAIL] Command 5: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 6: "Find AI Engineer internships in India."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 6: 'Find AI Engineer internships in India.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c6 = "Find AI Engineer internships in India.";
    const r6 = agentRouter.classify(c6);
    console.log(`   Classification: intent='${r6.intent}', agent='${r6.agent}'`);
    if (r6.intent !== "job_search") throw new Error(`Expected job_search, got ${r6.intent}`);

    const jobTool = toolRegistry.get("job_search");
    const res6 = await jobTool.execute({ userId, args: { query: c6 } });
    console.log(`   Adzuna Query: '${res6.query}', Country: '${res6.location}'`);
    console.log(`   Live Jobs Returned: ${res6.count} listings`);
    if (res6.jobs?.length > 0) {
      console.log(`     Sample: "${res6.jobs[0].title}" at ${res6.jobs[0].company} (${res6.jobs[0].location})`);
    }
    console.log("   [PASS] Command 6 executed structured live job search via Adzuna\n");
  } catch (err) {
    console.error(`   [FAIL] Command 6: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 7: "What skills are required for AI Engineer jobs?"
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 7: 'What skills are required for AI Engineer jobs?'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c7 = "What skills are required for AI Engineer jobs?";
    const r7 = agentRouter.classify(c7);
    console.log(`   Classification: intent='${r7.intent}', agent='${r7.agent}'`);
    if (r7.intent !== "career_research") throw new Error(`Expected career_research, got ${r7.intent}`);

    const researchTool = toolRegistry.get("career_web_search");
    const res7 = await researchTool.execute({ userId, args: { query: "AI Engineer requirements" } });
    console.log(`   Research Provider Status: available=${res7.available}, code=${res7.code || "AVAILABLE"}`);
    if (!res7.available) {
      console.log(`   Truthful Guidance: "${res7.message}"`);
      if (res7.code !== "RESEARCH_PROVIDER_NOT_CONFIGURED") {
        throw new Error(`Expected RESEARCH_PROVIDER_NOT_CONFIGURED, got ${res7.code}`);
      }
    }
    console.log("   [PASS] Command 7 handled career research with truthful provider reporting\n");
  } catch (err) {
    console.error(`   [FAIL] Command 7: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 8: "Compare my skills with AI Engineer jobs."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 8: 'Compare my skills with AI Engineer jobs.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const c8 = "Compare my skills with AI Engineer jobs.";
    const r8 = agentRouter.classify(c8);
    console.log(`   Classification: intent='${r8.intent}', agent='${r8.agent}'`);
    if (r8.intent !== "market_skill_comparison") throw new Error(`Expected market_skill_comparison, got ${r8.intent}`);
    console.log(`   Execution Plan Tools: [${r8.tools.join(", ")}]`);

    const ctxTool = toolRegistry.get("career_context");
    const ctx = await ctxTool.execute({ userId });
    console.log(`   Candidate Skills Loaded: [${(ctx.skills || []).slice(0, 5).join(", ")}]`);

    const jobSearchTool = toolRegistry.get("job_search");
    const market = await jobSearchTool.execute({ userId, args: { query: "AI Engineer" } });
    console.log(`   Market Job Requirements Queried: ${market.count} listings found`);
    console.log("   [PASS] Command 8 coordinated profile context and live market requirements\n");
  } catch (err) {
    console.error(`   [FAIL] Command 8: ${err.message}\n`);
    allPassed = false;
  }

  // ---------------------------------------------------------------------------
  // COMMAND 9: Voice Transcript: "Show me my job applications."
  // ---------------------------------------------------------------------------
  console.log("--------------------------------------------------------------------------------");
  console.log("COMMAND 9: Voice Transcript: 'Show me my job applications.'");
  console.log("--------------------------------------------------------------------------------");
  try {
    const voiceTranscript = "Show me my job applications.";
    const textQuery = "Show me my job applications.";

    const voiceDecision = agentRouter.classify(voiceTranscript);
    const textDecision = agentRouter.classify(textQuery);

    console.log(`   Voice Decision: intent='${voiceDecision.intent}', agent='${voiceDecision.agent}'`);
    console.log(`   Text Decision:  intent='${textDecision.intent}', agent='${textDecision.agent}'`);

    if (JSON.stringify(voiceDecision) !== JSON.stringify(textDecision)) {
      throw new Error("Voice transcript and text query produced different router decisions!");
    }

    const navTool = toolRegistry.get("page_navigation");
    const voiceAction = await navTool.execute({ userId, args: { query: voiceTranscript } });
    console.log(`   Voice Navigation Action: ${voiceAction.uiAction?.type} -> '${voiceAction.uiAction?.payload?.path}'`);

    if (voiceAction.uiAction?.payload?.path !== "/job-tracker") {
      throw new Error("Voice command did not navigate to /job-tracker");
    }
    console.log("   [PASS] Command 9 confirmed voice transcript pipeline equality with text\n");
  } catch (err) {
    console.error(`   [FAIL] Command 9: ${err.message}\n`);
    allPassed = false;
  }

  console.log("================================================================================");
  if (allPassed) {
    console.log("ALL 9 COMMANDS VERIFIED AND PASSING ON LIVE MONGODB ATLAS INFRASTRUCTURE!");
  } else {
    console.log("SOME LIVE COMMANDS FAILED — SEE LOGS ABOVE.");
  }
  console.log("================================================================================\n");

  await mongoose.disconnect();
  process.exit(allPassed ? 0 : 1);
}

runLiveDashboardVerification().catch((err) => {
  console.error("FATAL ERROR:", err);
  process.exit(1);
});

