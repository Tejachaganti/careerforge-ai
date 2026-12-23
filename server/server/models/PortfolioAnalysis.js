"use strict";

const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    technologies: [
      {
        type: String,
        trim: true,
      },
    ],

    githubUrl: {
      type: String,
      trim: true,
    },

    liveUrl: {
      type: String,
      trim: true,
    },

    hasDescription: {
      type: Boolean,
      default: false,
    },

    hasGithub: {
      type: Boolean,
      default: false,
    },

    hasLiveDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const portfolioAnalysisSchema =
  new mongoose.Schema(
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
        index: true,
      },

      portfolioUrl: {
        type: String,
        required: true,
        trim: true,
      },

      source: {
        type: String,
        enum: [
          "user_provided",
          "portfolio_analysis",
        ],
        default: "user_provided",
      },

      profile: {
        name: String,
        headline: String,
        about: String,
        email: String,
        location: String,
      },

      projects: [
        projectSchema,
      ],

      technologies: [
        {
          type: String,
          trim: true,
        },
      ],

      sections: {
        about: {
          type: Boolean,
          default: false,
        },

        projects: {
          type: Boolean,
          default: false,
        },

        skills: {
          type: Boolean,
          default: false,
        },

        contact: {
          type: Boolean,
          default: false,
        },

        resume: {
          type: Boolean,
          default: false,
        },
      },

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

      projectQuality: {
        score: {
          type: Number,
          min: 0,
          max: 100,
        },

        strengths: [
          String,
        ],

        weaknesses: [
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
  mongoose.models.PortfolioAnalysis ||
  mongoose.model(
    "PortfolioAnalysis",
    portfolioAnalysisSchema
  );