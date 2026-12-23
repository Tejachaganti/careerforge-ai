"use strict";

const mongoose = require("mongoose");

const githubAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    username: {
      type: String,
      required: true,
      trim: true,
    },

    profileUrl: {
      type: String,
      required: true,
      trim: true,
    },

    analyzedAt: {
      type: Date,
      default: Date.now,
    },

    profile: {
      name: String,
      bio: String,
      location: String,
      publicRepos: {
        type: Number,
        default: 0,
      },
      followers: {
        type: Number,
        default: 0,
      },
      following: {
        type: Number,
        default: 0,
      },
      accountCreatedAt: Date,
    },

    repositoryStats: {
      total: {
        type: Number,
        default: 0,
      },

      original: {
        type: Number,
        default: 0,
      },

      forks: {
        type: Number,
        default: 0,
      },

      totalStars: {
        type: Number,
        default: 0,
      },

      totalForks: {
        type: Number,
        default: 0,
      },

      recentlyUpdated: {
        type: Number,
        default: 0,
      },

      documented: {
        type: Number,
        default: 0,
      },
    },

    languages: [
      {
        name: String,
        repositories: Number,
        bytes: Number,
        percentage: Number,
      },
    ],

    technologies: [
      {
        type: String,
        trim: true,
      },
    ],

    repositories: [
      {
        name: String,
        fullName: String,
        description: String,
        url: String,
        language: String,
        stars: Number,
        forks: Number,
        topics: [String],
        hasReadme: Boolean,
        isFork: Boolean,
        updatedAt: Date,
        createdAt: Date,
      },
    ],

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
      {
        type: String,
      },
    ],

    weaknesses: [
      {
        type: String,
      },
    ],

    recommendations: [
      {
        type: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

githubAnalysisSchema.index({
  userId: 1,
  analyzedAt: -1,
});

module.exports =
  mongoose.models.GitHubAnalysis ||
  mongoose.model(
    "GitHubAnalysis",
    githubAnalysisSchema
  );