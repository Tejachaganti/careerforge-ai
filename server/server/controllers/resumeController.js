"use strict";

const Resume = require("../models/Resume");
const ResumeAnalysis = require("../models/ResumeAnalysis");

/**
 * Minimal adapter to normalize an active V2 Resume document
 * into a legacy V1-compatible response contract while preserving
 * rich V2 fields and ensuring sensitive raw text is not leaked.
 */
function adaptResumeForLegacy(doc) {
  const plain = doc && typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const { text, __v, ...data } = plain;

  const idStr = String(data._id || data.id || "");
  const atsScore = Number(data.atsScore ?? data.ats?.overallScore ?? 0);
  const summary =
    data.summary ||
    data.ats?.executiveSummary ||
    data.review?.executiveSummary ||
    "";
  const strengths =
    (Array.isArray(data.strengths) && data.strengths.length > 0 ? data.strengths : null) ||
    data.ats?.strengths ||
    data.ats?.technicalStrengths ||
    data.review?.technicalStrengths ||
    [];
  const gaps =
    (Array.isArray(data.gaps) && data.gaps.length > 0 ? data.gaps : null) ||
    data.ats?.missingSkills ||
    data.ats?.missingKeywords ||
    data.review?.missingSkills ||
    [];
  const recommendations =
    (Array.isArray(data.recommendations) && data.recommendations.length > 0 ? data.recommendations : null) ||
    data.ats?.improvementSuggestions ||
    data.ats?.actionableRecommendations ||
    data.review?.actionableRecommendations ||
    [];
  const keywords =
    (Array.isArray(data.keywords) && data.keywords.length > 0 ? data.keywords : null) ||
    data.ats?.missingKeywords ||
    data.parsedData?.skills?.allSkills ||
    [];

  return {
    ...data,
    _id: data._id || idStr,
    id: idStr,
    userId: data.userId,
    title: data.title || data.fileName || "Resume Document",
    version: data.version || 1,
    atsScore,
    summary,
    strengths,
    gaps,
    recommendations,
    keywords,
    analysis: data.analysis || data.ats || {},
    extractedData: data.extractedData || data.parsedData || {},
    review: data.review || {},
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

const getHistory = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { page, limit } = req.query || {};

    if (page !== undefined || limit !== undefined) {
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const skip = (parsedPage - 1) * parsedLimit;

      const total = await Resume.countDocuments({ userId: req.user._id });
      const totalPages = Math.ceil(total / parsedLimit);
      const resumes = await Resume.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit);

      return res.status(200).json({
        items: resumes.map(adaptResumeForLegacy),
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages,
          hasNextPage: parsedPage < totalPages,
          hasPreviousPage: parsedPage > 1,
        },
      });
    }

    const resumes = await Resume.find({
      userId: req.user._id,
    }).sort({
      createdAt: -1,
    });

    return res.status(200).json(resumes.map(adaptResumeForLegacy));
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

const deleteHistory = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const deletedFromResume = await Resume.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deletedFromResume) {
      await ResumeAnalysis.findOneAndDelete({
        _id: req.params.id,
        userId: req.user._id,
      });
    }

    return res.status(200).json({
      message: "Analysis deleted",
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  getHistory,
  deleteHistory,
  adaptResumeForLegacy,
};
