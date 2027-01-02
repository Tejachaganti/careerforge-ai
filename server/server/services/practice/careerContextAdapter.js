"use strict";

const Profile = require("../../models/Profile");
const { practicePerformanceService } = require("./practicePerformance.service");

/**
 * Lightweight Phase E adapter replacing staging's full careerContextService.
 * Uses Main Project's Profile model and PracticePerformanceService without
 * importing unintegrated Coding / Learning Hub models.
 */
async function getPracticeCareerContext(
  userId,
  { profileModel = Profile, perfService = practicePerformanceService } = {}
) {
  const empty = {
    targetRole: "",
    careerGoal: "",
    skills: [],
    skillEvidence: [],
    practice: { available: false, weaknesses: [] },
    learning: { available: false, weaknesses: [] },
    coding: { available: false, weaknesses: [] },
  };
  if (!userId) return empty;

  let careerGoal = "";
  let skills = [];
  if (profileModel && (!profileModel.db || profileModel.db.readyState === 1)) {
    try {
      const profile = await profileModel.findOne({ userId }).lean();
      if (profile) {
        careerGoal =
          typeof profile.careerGoal === "string" ? profile.careerGoal.trim() : "";
        skills = Array.isArray(profile.skills)
          ? profile.skills.map((s) => String(s || "").trim()).filter(Boolean)
          : typeof profile.skills === "string"
            ? profile.skills
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : [];
      }
    } catch {
      // optional profile lookup
    }
  }

  let practiceSummary = { available: false, weaknesses: [] };
  if (perfService && typeof perfService.analyze === "function") {
    try {
      const perf = await perfService.analyze(userId);
      if (perf?.available) {
        practiceSummary = {
          available: true,
          weaknesses: Array.isArray(perf.weakAreas) ? perf.weakAreas : [],
        };
      }
    } catch {
      // optional performance lookup
    }
  }

  return {
    targetRole: careerGoal,
    careerGoal,
    skills,
    skillEvidence: [],
    practice: practiceSummary,
    learning: { available: false, weaknesses: [] },
    coding: { available: false, weaknesses: [] },
  };
}

module.exports = {
  getPracticeCareerContext,
};
