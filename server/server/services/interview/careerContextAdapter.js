"use strict";

const mongoose = require("mongoose");
const Profile = require("../../models/Profile");
const ResumeAnalysis = require("../../models/ResumeAnalysis");
const PracticeAttempt = require("../../models/PracticeAttempt");

function isDbReady() {
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function parseSkills(skillsValue) {
  if (Array.isArray(skillsValue)) {
    return skillsValue.map((s) => String(s || "").trim()).filter(Boolean);
  }
  if (typeof skillsValue === "string") {
    return skillsValue
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Lightweight Main-project adapter replacing Staging's full careerContextService.
 * Uses existing Main models (Profile, ResumeAnalysis, PracticeAttempt) safely.
 */
class CareerContextAdapter {
  constructor({
    profileModel = Profile,
    resumeAnalysisModel = ResumeAnalysis,
    practiceAttemptModel = PracticeAttempt,
  } = {}) {
    this.profileModel = profileModel;
    this.resumeAnalysisModel = resumeAnalysisModel;
    this.practiceAttemptModel = practiceAttemptModel;
  }

  async getContext(userId) {
    const empty = {
      targetRole: "",
      careerGoal: "",
      skills: [],
      profile: {
        targetRole: "",
        careerGoal: "",
        skills: [],
      },
      interview: {
        weaknesses: [],
      },
      practice: {
        weaknesses: [],
      },
    };

    if (!userId || !isDbReady()) {
      return empty;
    }

    try {
      const [profileDoc, resumeDoc, practiceDocs] = await Promise.all([
        this.profileModel?.findOne
          ? this.profileModel.findOne({ userId }).lean().catch(() => null)
          : null,
        this.resumeAnalysisModel?.findOne
          ? this.resumeAnalysisModel
              .findOne({ userId })
              .sort({ createdAt: -1 })
              .lean()
              .catch(() => null)
          : null,
        this.practiceAttemptModel?.find
          ? this.practiceAttemptModel
              .find({ userId, status: "completed" })
              .sort({ createdAt: -1 })
              .limit(6)
              .lean()
              .catch(() => [])
          : [],
      ]);

      const careerGoal = String(
        profileDoc?.careerGoal || profileDoc?.targetRole || ""
      ).trim();

      const profileSkills = parseSkills(profileDoc?.skills);
      const resumeKeywords = Array.isArray(resumeDoc?.keywords)
        ? resumeDoc.keywords.map((s) => String(s || "").trim()).filter(Boolean)
        : [];
      const resumeGaps = Array.isArray(resumeDoc?.gaps)
        ? resumeDoc.gaps.map((g) => String(g || "").trim()).filter(Boolean)
        : [];

      const practiceWeaknesses = Array.from(
        new Set(
          (practiceDocs || [])
            .filter((p) => Number(p?.accuracy) < 70 || Number(p?.score) < 70)
            .map((p) => String(p?.topic || "").trim())
            .filter(Boolean)
        )
      );

      return {
        targetRole: careerGoal,
        careerGoal,
        skills: Array.from(new Set([...profileSkills, ...resumeKeywords])).slice(0, 15),
        profile: {
          targetRole: careerGoal,
          careerGoal,
          skills: profileSkills,
        },
        interview: {
          weaknesses: resumeGaps.slice(0, 5),
        },
        practice: {
          weaknesses: practiceWeaknesses.slice(0, 6),
        },
      };
    } catch {
      return empty;
    }
  }
}

module.exports = {
  CareerContextAdapter,
  careerContextAdapter: new CareerContextAdapter(),
  careerContextService: new CareerContextAdapter(),
};
