"use strict";

const { linkedInAnalyzerService } = require("../services/linkedin/linkedinAnalyzer.service");
const LinkedInAnalysis = require("../models/LinkedInAnalysis");

async function analyze(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { profileData, careerGoal, profileUrl, ...rest } = req.body || {};

    let resolvedProfileData = profileData;
    if (!resolvedProfileData || typeof resolvedProfileData !== "object") {
      resolvedProfileData = {
        profileUrl: profileUrl || rest.profileUrl || null,
        name: rest.name || rest.fullName || "",
        headline: rest.headline || "",
        about: rest.about || rest.summary || "",
        location: rest.location || "",
        email: rest.email || "",
        skills: rest.skills || [],
        experience: Array.isArray(rest.experience) ? rest.experience : [],
        education: Array.isArray(rest.education) ? rest.education : [],
        certifications: Array.isArray(rest.certifications) ? rest.certifications : [],
        fallbackText: rest.fallbackText || rest.pastedText || req.body.fallbackText || req.body.pastedText || "",
      };
    } else {
      if (profileUrl && !resolvedProfileData.profileUrl) {
        resolvedProfileData.profileUrl = profileUrl;
      }
      if (req.body.fallbackText && !resolvedProfileData.fallbackText) {
        resolvedProfileData.fallbackText = req.body.fallbackText;
      }
    }

    const hasContent =
      Boolean(resolvedProfileData.profileUrl) ||
      Boolean(resolvedProfileData.headline) ||
      Boolean(resolvedProfileData.about) ||
      Boolean(resolvedProfileData.fallbackText) ||
      Boolean(resolvedProfileData.skills?.length) ||
      Boolean(resolvedProfileData.experience?.length);

    if (!hasContent) {
      return res.status(400).json({
        success: false,
        message: "Profile data, LinkedIn URL, or profile text is required for analysis.",
      });
    }

    const result = await linkedInAnalyzerService.analyze({
      userId,
      profileData: resolvedProfileData,
      profileUrl: resolvedProfileData.profileUrl,
      careerGoal: careerGoal || req.body.targetRole || null,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const isClientError =
      error instanceof TypeError ||
      /required|invalid|must be a linkedin|personal profile/i.test(error.message);
    const status = isClientError ? 400 : 500;
    return res.status(status).json({
      success: false,
      message: error.message || "Failed to analyze LinkedIn profile.",
    });
  }
}

async function getLatest(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const analysis = await LinkedInAnalysis.findOne({ userId }).lean();
    return res.status(200).json({
      success: true,
      data: analysis || null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve LinkedIn analysis.",
    });
  }
}

module.exports = {
  analyze,
  getLatest,
};

