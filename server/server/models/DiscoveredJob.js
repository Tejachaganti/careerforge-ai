"use strict";

const mongoose = require("mongoose");

const verificationHistorySchema = new mongoose.Schema(
  {
    checkedAt: { type: Date, required: true },
    status: { type: String, required: true },
    availabilityStatus: { type: String, default: "Status Unconfirmed" },
    httpStatus: { type: Number, default: null },
    method: { type: String, default: "provider_api" },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const discoveredJobSchema = new mongoose.Schema(
  {
    jobKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    requisitionId: {
      type: String,
      default: null,
      index: true,
    },
    requisitionKey: {
      type: String,
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    normalizedCompany: {
      type: String,
      default: "",
      index: true,
    },
    employerDomain: {
      type: String,
      default: null,
      index: true,
    },
    canonicalUrl: {
      type: String,
      required: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
      maxlength: 40000,
    },
    location: {
      type: String,
      default: "Location Unspecified",
      index: true,
    },
    workMode: {
      type: String,
      enum: ["remote", "hybrid", "onsite", "unspecified"],
      default: "unspecified",
      index: true,
    },
    employmentType: {
      type: String,
      enum: ["full_time", "internship", "contract", "part_time", "unspecified"],
      default: "unspecified",
      index: true,
    },
    experienceLevel: {
      type: String,
      enum: ["fresher", "entry", "mid", "senior", "lead", "unspecified"],
      default: "unspecified",
      index: true,
    },
    minExperienceYears: {
      type: Number,
      default: null,
      index: true,
    },
    experienceRequirements: {
      type: String,
      default: null,
    },
    educationRequirements: {
      type: String,
      default: null,
    },
    graduationYearEligibility: {
      type: [Number],
      default: [],
      index: true,
    },
    requiredSkills: {
      type: [String],
      default: [],
      index: true,
    },
    preferredSkills: {
      type: [String],
      default: [],
    },
    salary: {
      type: String,
      default: "Not disclosed",
    },
    salaryDisclosed: {
      type: Boolean,
      default: false,
    },
    salaryMin: {
      type: Number,
      default: null,
      index: true,
    },
    salaryMax: {
      type: Number,
      default: null,
    },
    salaryCurrency: {
      type: String,
      default: null,
    },
    category: {
      type: String,
      default: "General",
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
      index: true,
    },
    deadlineAt: {
      type: Date,
      default: null,
      index: true,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
      index: true,
    },
    sourceProvider: {
      type: String,
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: ["official_ats", "official_career_site", "authorized_api_feed", "user_pasted"],
      default: "official_ats",
      index: true,
    },
    sourceVerificationStatus: {
      type: String,
      enum: [
        "Official Source Verified",
        "Application Link Verified",
        "Open — Last Checked",
        "Possibly Closed — Needs Recheck",
        "Expired/Withdrawn",
        "Verification Unavailable",
        "API Feed (Third-Party Verified Link)",
        "Unverified Pasted Description",
      ],
      default: "Verification Unavailable",
      index: true,
    },
    applicationAvailabilityStatus: {
      type: String,
      enum: ["Accepting Applications", "Closed", "Expired/Withdrawn", "Status Unconfirmed"],
      default: "Status Unconfirmed",
      index: true,
    },
    isExpired: {
      type: Boolean,
      default: false,
      index: true,
    },
    fieldEvidence: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    verificationHistory: {
      type: [verificationHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

discoveredJobSchema.index({ isExpired: 1, publishedAt: -1, lastVerifiedAt: -1 });
discoveredJobSchema.index({ normalizedCompany: 1, requisitionId: 1 });

module.exports = mongoose.model("DiscoveredJob", discoveredJobSchema);
