const mongoose = require("mongoose")

const profileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    fullName: String,
    email: String,
    phone: String,
    location: String,

    linkedin: String,
    github: String,
    portfolio: String,

    skills: String,
    careerGoal: String,
    targetRole: String,

    targetRoles: { type: [String], default: [] },
    preferredLocations: { type: [String], default: [] },
    workModePreference: {
      type: String,
      enum: ["any", "remote", "hybrid", "onsite"],
      default: "any",
    },
    experienceLevel: {
      type: String,
      enum: ["unspecified", "fresher", "entry", "mid", "senior", "lead"],
      default: "unspecified",
    },
    yearsOfExperience: { type: Number, min: 0, max: 60, default: null },
    educationDegree: { type: String, default: "", trim: true },
    graduationYear: { type: Number, min: 1990, max: 2035, default: null },
    expectedSalaryMin: { type: Number, min: 0, default: null },
    preferredEmploymentTypes: { type: [String], default: [] },
    preferredCompanies: { type: [String], default: [] },

    careerRecommendationCheckedAt: { type: Date, default: null, index: true },

    profileImage: String,
  },
  { timestamps: true }
)

module.exports =
  mongoose.model(
    "Profile",
    profileSchema
  )
