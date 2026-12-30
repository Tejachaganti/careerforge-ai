"use strict";

const {
  jobAgentService,
} = require("../services/jobs/jobAgent.service");

const findJobs = async (req, res) => {
  try {
    const result = await jobAgentService.findJobs({
      userId: req.user._id,
      query: req.query.query,
      location: req.query.location,
      country: req.query.country,
      page: req.query.page,
      resultsPerPage: req.query.resultsPerPage,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error(
      "JOB AGENT ERROR:",
      error
    );

    const code = typeof error?.code === "string" ? error.code : "JOB_AGENT_ERROR";
    return res.status(code === "AI_RATE_LIMITED" ? 429 : (code.startsWith("AI_") ? 503 : 500)).json({
      success: false,
      code,
      message: error.message,
    });
  }
};

const {
  jobTrackingService,
} = require("../services/jobs/jobTracking.service");
const {
  applicationSubmissionService,
} = require("../services/jobs/submission/applicationSubmission.service");
const {
  careerContextService,
} = require("../services/career/careerContext.service");

const listApplications = async (req, res) => {
  try {
    const applications =
      await jobTrackingService.listApplications({
        userId: req.user._id,
        status: req.query.status,
        limit: req.query.limit
          ? Number(req.query.limit)
          : 50,
      });

    return res.status(200).json({
      success: true,
      data: applications,
    });
  } catch (error) {
    console.error(
      "LIST APPLICATIONS ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


const getApplication = async (req, res) => {
  try {
    const application =
      await jobTrackingService.getApplication({
        userId: req.user._id,
        applicationId: req.params.id,
      });

    return res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    return res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};


const approveApplication = async (req, res) => {
  try {
    const application =
      await jobTrackingService.approveApplication({
        userId: req.user._id,
        applicationId: req.params.id,
        coverLetter: req.body?.coverLetter,
      });

    return res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};


const getApplicationPackage = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const application = await jobTrackingService.getApplication({
      userId: req.user._id,
      applicationId: req.params.id,
    });

    if (!application) {
      return res.status(404).json({
        success: false,
        code: "APPLICATION_NOT_FOUND",
        message: "Application was not found.",
      });
    }

    const careerCtx = await careerContextService.getContext(req.user._id);

    const packageData = {
      applicationId: application.id,
      status: application.status,
      job: {
        id: application.jobId,
        title: application.jobTitle,
        company: application.company,
        location: application.location,
        url: application.url,
      },
      candidate: {
        name: careerCtx?.profile?.personal?.name || application.candidate?.name || "Candidate",
        careerGoal: careerCtx?.careerGoal || application.candidate?.careerGoal || null,
        skills: careerCtx?.skills || application.candidate?.skills || [],
        contact: {
          email: careerCtx?.profile?.personal?.email || null,
          phone: careerCtx?.profile?.personal?.phone || null,
          location: careerCtx?.profile?.personal?.location || null,
        },
      },
      fit: {
        matchScore: application.matchScore,
        whyItMatches: application.whyItMatches,
        matchedSkills: application.match?.matchedRequired || application.match?.matchedSkills || [],
        missingSkills: application.match?.missingRequired || application.match?.missingSkills || [],
      },
      coverLetter: application.tailoredCoverLetter || application.application?.coverLetter || "",
      screeningAnswers: application.applicationAnswers || application.application?.applicationAnswers || [],
      missingInformation: application.missingInformation || application.application?.missingInformation || [],
      resume: {
        resumeId: application.resumeId,
        resumeSuggestions: application.resumeSuggestions || application.application?.resumeSuggestions || [],
        exportUrls: {
          pdf: `/api/job-agent/applications/${application.id}/resume?format=pdf`,
          docx: `/api/job-agent/applications/${application.id}/resume?format=docx`,
        },
      },
      approval: {
        isApproved: application.status === "approved" || application.status === "submitted",
        approvedAt: application.approvedAt || null,
        canSubmit: application.status === "approved" || application.status === "submission_unsupported" || application.status === "submission_failed",
      },
      submission: {
        isSubmitted: application.status === "submitted",
        submittedAt: application.submittedAt || null,
        provider: application.submissionProvider || null,
        details: application.submissionDetails || null,
      },
      notes: application.notes || "",
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
    };

    return res.status(200).json({
      success: true,
      data: packageData,
    });
  } catch (error) {
    const status = /not found/i.test(error.message) ? 404 : 400;
    return res.status(status).json({
      success: false,
      message: error.message,
    });
  }
};

const submitApplication = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { provider, recipientEmail, options } = req.body || {};
    const result = await applicationSubmissionService.submit({
      userId: req.user._id,
      applicationId: req.params.id,
      provider,
      recipientEmail,
      options: options || req.body,
    });

    const statusCode = result.success ? 200 : (result.status === "submission_unsupported" ? 200 : 400);
    return res.status(statusCode).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};


const updateApplicationStatus = async (req, res) => {
  try {
    const application =
      await jobTrackingService.updateStatus({
        userId: req.user._id,
        applicationId: req.params.id,
        status: req.body.status,
        notes: req.body.notes,
      });

    return res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};


const deleteApplication = async (req, res) => {
  try {
    await jobTrackingService.deleteApplication({
      userId: req.user._id,
      applicationId: req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: "Application deleted successfully.",
    });
  } catch (error) {
    return res.status(404).json({
      success: false,
      message: error.message,
    });
  }
};

const matchJob = async (req, res) => {
  try {
    const { job, jobId, role, company, location, description, resumeId, pastedResume, external } = req.body || {};
    const result = await jobAgentService.matchJob({
      userId: req.user._id,
      job,
      jobId,
      role,
      company,
      location,
      description,
      resumeId,
      pastedResume,
      external,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("JOB MATCH ERROR:", error);
    const code = typeof error?.code === "string" ? error.code : "JOB_MATCH_ERROR";
    const status =
      code === "AI_RATE_LIMITED"
        ? 429
        : code.startsWith("AI_")
        ? 503
        : (error.statusCode || 500);

    return res.status(status).json({
      success: false,
      code,
      message: error.message || "Failed to analyze job match.",
    });
  }
};

module.exports = {
  findJobs,
  matchJob,
  listApplications,
  getApplication,
  getApplicationPackage,
  approveApplication,
  submitApplication,
  updateApplicationStatus,
  deleteApplication,
};

