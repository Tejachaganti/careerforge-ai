"use strict";

const Profile = require("../models/Profile");

const ALLOWED_FIELDS = [
  "fullName",
  "email",
  "phone",
  "location",
  "linkedin",
  "github",
  "portfolio",
  "skills",
  "careerGoal",
  "targetRole",
  "profileImage",
];

class ProfileRepository {
  async findByUserId(userId) {
    return Profile.findOne({
      userId,
    }).lean();
  }

  async upsert(userId, data = {}) {
    const sanitized = {};
    for (const field of ALLOWED_FIELDS) {
      if (data[field] !== undefined) {
        if (field === "skills" && Array.isArray(data[field])) {
          sanitized[field] = data[field].map((s) => String(s || "").trim()).filter(Boolean).join(", ");
        } else if (typeof data[field] === "string") {
          sanitized[field] = data[field].trim();
        }
      }
    }

    return Profile.findOneAndUpdate(
      { userId },
      {
        $set: {
          ...sanitized,
          userId,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    ).lean();
  }
}

module.exports = {
  ProfileRepository,
  profileRepository: new ProfileRepository(),
};