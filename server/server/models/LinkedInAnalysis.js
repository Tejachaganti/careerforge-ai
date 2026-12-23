"use strict";

const mongoose = require("mongoose");

const linkedInAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    profileUrl: {
      type: String,
      trim: true,
    },

    source: {
      type: String,
      enum: [
        "linkedin_api",
        "user_provided",
      ],
      default: "user_provided",
    },

    profile: {
      name: String,
      headline: String,
      about: String,
      location: String,
      email: String,
    },

    experience: [
      {
        title: String,
        company: String,
        location: String,
        description: String,
        startDate: Date,
        endDate: Date,
        current: Boolean,
      },
    ],

    education: [
      {
        institution: String,
        degree: String,
        field: String,
        startDate: Date,
        endDate: Date,
      },
    ],

    skills: [
      {
        type: String,
        trim: true,
      },
    ],

    certifications: [
      {
        name: String,
        issuer: String,
        date: Date,
        url: String,
      },
    ],

    completeness: {
      score: {
        type: Number,
        min: 0,
        max: 100,
      },

      missing: [
        String,
      ],
    },

    careerAlignment: {
      score: {
        type: Number,
        min: 0,
        max: 100,
      },

      matchedSkills: [
        String,
      ],

      missingSkills: [
        String,
      ],
    },

    score: {
      type: Number,
      min: 0,
      max: 100,
    },

    level: {
      type: String,
      enum: [
        "Weak",
        "Developing",
        "Good",
        "Strong",
        "Excellent",
      ],
    },

    strengths: [
      String,
    ],

    weaknesses: [
      String,
    ],

    recommendations: [
      String,
    ],

    analyzedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports =
  mongoose.models.LinkedInAnalysis ||
  mongoose.model(
    "LinkedInAnalysis",
    linkedInAnalysisSchema
  );