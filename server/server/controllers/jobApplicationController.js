"use strict";

const {
  jobApplicationService,
} = require("../services/jobs/jobApplication.service");
const {
  jobTrackingService,
} = require("../services/jobs/jobTracking.service");
const {
  resumeRepository,
} = require("../repositories/resume.repository");
const {
  careerContextService,
} = require("../services/career/careerContext.service");
const {
  tailoredResumeExportService,
} = require("../services/jobs/tailoredResumeExport.service");
const {
  applicationMessagingService,
} = require("../services/jobs/applicationMessaging.service");

const prepareApplication = async (req, res) => {
  try {
    const { job, screeningQuestions, customQuestions, coverLetter } = req.body || {};

    if (!job || typeof job !== "object") {
      return res.status(400).json({
        success: false,
        code: "INVALID_JOB",
        message: "Job data is required.",
      });
    }

    const result =
      await jobApplicationService.prepareApplication({
        userId: req.user._id,
        job,
        screeningQuestions: screeningQuestions || customQuestions,
        coverLetter,
      });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error(
      "JOB APPLICATION PREPARATION ERROR:",
      error
    );

    const code = typeof error?.code === "string" ? error.code : "APPLICATION_PREPARATION_FAILED";
    return res.status(code === "AI_RATE_LIMITED" ? 429 : (code.startsWith("AI_") ? 503 : 500)).json({
      success: false,
      code,
      message:
        error?.message ||
        "Application preparation failed.",
    });
  }
};

const generateMessage = async (req, res) => {
  try {
    const {
      format,
      jobTitle,
      company,
      location,
      jobDescription,
      tone,
      length,
      focusArea,
      emailSubject,
      candidateHighlights,
    } = req.body || {};

    const result = await applicationMessagingService.generateMessage({
      userId: req.user._id,
      format,
      jobTitle,
      company,
      location,
      jobDescription,
      tone,
      length,
      focusArea,
      emailSubject,
      candidateHighlights,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const code = typeof error?.code === "string" ? error.code : "WRITING_GENERATION_FAILED";
    const status = error?.statusCode || (code === "AI_RATE_LIMITED" ? 429 : code.startsWith("AI_") ? 503 : 500);
    return res.status(status).json({
      success: false,
      code,
      message: error?.message || "Failed to generate application message.",
    });
  }
};

const improveMessage = async (req, res) => {
  try {
    const {
      format,
      draft,
      instruction,
      goalLabel,
      jobTitle,
      company,
    } = req.body || {};

    const result = await applicationMessagingService.improveMessage({
      userId: req.user._id,
      format,
      draft,
      instruction,
      goalLabel,
      jobTitle,
      company,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const code = typeof error?.code === "string" ? error.code : "WRITING_IMPROVEMENT_FAILED";
    const status = error?.statusCode || (code === "AI_RATE_LIMITED" ? 429 : code.startsWith("AI_") ? 503 : 500);
    return res.status(status).json({
      success: false,
      code,
      message: error?.message || "Failed to improve application message.",
    });
  }
};

const exportTailoredResume = async (req, res) => {
  try {
    const { id } = req.params;
    const format = String(req.query.format || req.params.format || "pdf").toLowerCase().trim();

    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const application = await jobTrackingService.getApplication({
      userId: req.user._id,
      applicationId: id,
    });

    if (!application) {
      return res.status(404).json({
        success: false,
        code: "APPLICATION_NOT_FOUND",
        message: "Application was not found.",
      });
    }

    // Retrieve candidate context and primary resume
    const careerCtx = await careerContextService.getContext(req.user._id);

    let resume = null;
    if (application.resumeId) {
      resume = await resumeRepository.findById(application.resumeId, req.user._id, { includeText: true });
    }
    if (!resume && careerCtx?.resume?.id) {
      resume = await resumeRepository.findById(careerCtx.resume.id, req.user._id, { includeText: true });
    }
    if (!resume) {
      resume = await resumeRepository.getLatestResume(req.user._id);
    }

    const document = tailoredResumeExportService.generateDocument({
      resume,
      userProfile: careerCtx?.profile,
      application,
      format,
    });

    res.setHeader("Content-Type", document.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${document.fileName}"`);
    res.setHeader("Content-Length", document.buffer.length);
    return res.status(200).send(document.buffer);
  } catch (error) {
    console.error("EXPORT TAILORED RESUME ERROR:", error);
    const status = /not found/i.test(error.message) ? 404 : 400;
    return res.status(status).json({
      success: false,
      code: "RESUME_EXPORT_FAILED",
      message: error.message || "Failed to generate tailored resume document.",
    });
  }
};

module.exports = {
  prepareApplication,
  generateMessage,
  improveMessage,
  exportTailoredResume,
};
