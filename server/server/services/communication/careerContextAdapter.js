"use strict";

const Profile = require("../../models/Profile");

/**
 * Lightweight Phase D adapter replacing staging's full careerContextService.
 * Reads optional careerGoal / skills from the Main Project's Profile model.
 */
async function getCommunicationCareerContext(userId, { profileModel = Profile } = {}) {
  const empty = { targetRole: "", careerGoal: "", skills: [] };
  if (!userId || !profileModel) return empty;
  if (profileModel.db && profileModel.db.readyState !== 1) return empty;

  try {
    const profile = await profileModel.findOne({ userId }).lean();
    if (!profile) return empty;

    const careerGoal =
      typeof profile.careerGoal === "string" ? profile.careerGoal.trim() : "";
    const skills = Array.isArray(profile.skills)
      ? profile.skills.map((s) => String(s || "").trim()).filter(Boolean)
      : typeof profile.skills === "string"
        ? profile.skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    return {
      targetRole: careerGoal,
      careerGoal,
      skills,
      profile,
    };
  } catch {
    return empty;
  }
}

module.exports = {
  getCommunicationCareerContext,
};
