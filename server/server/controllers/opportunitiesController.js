"use strict";

const { jobDiscoveryHubService } = require("../services/jobs/jobDiscoveryHub.service");
const { jobVerificationService } = require("../services/jobs/jobVerification.service");

const searchOpportunities = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const q = req.query || {};
    const result = await jobDiscoveryHubService.searchOpportunities({
      userId: req.user._id,
      query: q.q || q.query || "",
      location: q.location || "",
      company: q.company || "",
      jobFamily: q.jobFamily || "",
      skills: q.skills || "",
      workMode: q.workMode || "all",
      experienceLevel: q.experienceLevel || "all",
      fresherOnly: q.fresherOnly === "true" || q.fresherOnly === true,
      graduationYear: q.graduationYear || null,
      education: q.education || "",
      employmentType: q.employmentType || "all",
      salaryMin: q.salaryMin || null,
      datePosted: q.datePosted || "all",
      minMatch: q.minMatch || null,
      officialOnly: q.officialOnly === "true" || q.officialOnly === true,
      hasDeadline: q.hasDeadline === "true" || q.hasDeadline === true,
      includeAdzuna: q.includeAdzuna !== "false",
      refresh: q.refresh === "true",
      sortBy: q.sortBy || "fit",
      page: q.page || 1,
      limit: q.limit || 20,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to discover opportunities.",
    });
  }
};

const listOfficialEmployers = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      data: jobDiscoveryHubService.listEmployers(),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getOpportunityDetail = async (req, res) => {
  try {
    const detail = await jobDiscoveryHubService.getOpportunityDetail({
      userId: req.user._id,
      jobId: req.params.jobId,
    });
    return res.status(200).json({ success: true, data: detail });
  } catch (error) {
    return res.status(404).json({ success: false, message: error.message });
  }
};

const verifyOpportunity = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const { jobId = "", url = "" } = req.body || {};
    if (!jobId && !url) {
      return res.status(400).json({ success: false, message: "Provide jobId or url to verify." });
    }
    if (url) {
      const { canonicalizeJobUrl } = require("../services/jobs/jobVerification.service");
      const urlCheck = canonicalizeJobUrl(url);
      if (!urlCheck.valid) {
        return res.status(400).json({ success: false, message: urlCheck.reason || "Invalid or unsafe URL." });
      }
    }
    const result = await jobDiscoveryHubService.verifyJobByIdOrUrl({ jobId, url });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

const verifyExternalUrl = async (req, res) => {
  try {
    const { url } = req.body || {};
    const verified = jobVerificationService.verifyStatic({ url, company: req.body?.company || "", sourceType: "user_pasted" });
    return res.status(200).json({ success: true, data: verified });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

const getIntelligence = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const data = await jobDiscoveryHubService.getIntelligence({ userId: req.user._id });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const runAgentSweep = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const { query = "", location = "", notify = true } = req.body || {};
    const result = await jobDiscoveryHubService.runAutomatedAgentSweep({
      userId: req.user._id,
      query,
      location,
      notify: Boolean(notify),
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  searchOpportunities,
  listOfficialEmployers,
  getOpportunityDetail,
  verifyOpportunity,
  verifyExternalUrl,
  getIntelligence,
  runAgentSweep,
};
