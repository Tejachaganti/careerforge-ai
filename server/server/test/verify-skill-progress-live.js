"use strict";

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const {
  learningProgressService,
} = require("../services/learning/learningProgress.service");
const LearningProgress = require("../models/LearningProgress");

async function runLiveSkillProgressVerification() {
  console.log("================================================================================");
  console.log("CAREERFORGE AI — LIVE SKILL PROGRESS MONGODB PERSISTENCE & ISOLATION");
  console.log("================================================================================");

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.log("⚠ MONGODB_URI not found. Skipping live database test.");
    return;
  }

  console.log("[1/5] Connecting to MongoDB Atlas...");
  await mongoose.connect(mongoUri);
  console.log("✔ Connected to MongoDB successfully.");

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  try {
    // 1. Initial State for User A (New user)
    console.log("[2/5] Testing initial retrieval for new user A...");
    const initA = await learningProgressService.getProgress({ userId: userA });
    console.log(`✔ User A initial state: totalSkills = ${initA.totalSkills}, overallProgress = ${initA.overallProgress}%`);
    if (initA.totalSkills !== 0 || initA.overallProgress !== 0) {
      throw new Error("New user should have 0 skills and 0% progress.");
    }

    // 2. Persist real updates for User A
    console.log("[3/5] Updating skill progress for user A with real activity evidence...");
    const updatedA = await learningProgressService.updateSkillProgress({
      userId: userA,
      skill: "React",
      progress: 80,
      quizScore: 90,
      practiceScore: 85,
      practiceCompleted: 3,
      learningHours: 4.5,
    });
    console.log(`✔ User A updated: status = ${updatedA.skill.status}, masteryScore = ${updatedA.skill.masteryScore}%`);

    // Verify document directly in MongoDB collection
    const rawDocA = await LearningProgress.findOne({ userId: userA }).lean();
    if (!rawDocA) throw new Error("Document not found in MongoDB!");
    console.log(`✔ MongoDB verified: document saved with ${rawDocA.skills.length} skills, overallProgress = ${rawDocA.overallProgress}%`);
    const savedSkill = rawDocA.skills.find((s) => s.skill === "react");
    if (!savedSkill || savedSkill.masteryScore !== 76) {
      throw new Error(`Expected masteryScore 76 in MongoDB, found ${savedSkill?.masteryScore}`);
    }
    console.log(`✔ Real MongoDB mastery calculation verified: 80*0.4 (32) + 90*0.3 (27) + 85*0.2 (17) + 0 = ${savedSkill.masteryScore}%`);

    // 3. User B Isolation
    console.log("[4/5] Verifying strict user isolation for user B...");
    const userBProgress = await learningProgressService.getProgress({ userId: userB });
    console.log(`✔ User B progress: totalSkills = ${userBProgress.totalSkills}, overallProgress = ${userBProgress.overallProgress}%`);
    if (userBProgress.totalSkills !== 0 || userBProgress.skills.length !== 0) {
      throw new Error("User B leaked User A's progress data!");
    }

    // 4. Persistence across retrieval
    console.log("[5/5] Re-fetching User A to confirm persistence across queries...");
    const reFetchedA = await learningProgressService.getProgress({ userId: userA });
    if (reFetchedA.skills[0].masteryScore !== 76) {
      throw new Error("Re-fetched progress does not match saved progress!");
    }
    console.log("✔ Re-fetch successful: all progress persisted cleanly.");

    console.log("\n================================================================================");
    console.log("✔ ALL LIVE MONGODB SKILL PROGRESS VERIFICATIONS PASSED SUCCESSFULLY!");
    console.log("================================================================================");
  } finally {
    // Cleanup transient test data
    await LearningProgress.deleteMany({ userId: { $in: [userA, userB] } });
    await mongoose.disconnect();
    console.log("✔ Test data cleaned and disconnected from MongoDB.");
  }
}

runLiveSkillProgressVerification().catch((err) => {
  console.error("❌ Live verification failed:", err);
  process.exit(1);
});
