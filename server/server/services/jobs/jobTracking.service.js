"use strict";

const {
  jobApplicationRepository,
} = require("../../repositories/jobApplication.repository");
const {
  jobRepository,
} = require("../../repositories/job.repository");
const Job = require("../../models/Job");
const {
  agentSettingsService,
} = require("../career/agentSettings.service");

async function syncTrackedJob({ userId, job, status = "Saved", appliedDate = null }) {
  if (!userId || !job) return null;
  if (!Job || (Job.db && Job.db.readyState !== 1)) return null;
  const rawJobId = String(job.id || job._id || job.jobId || "").trim();
  const rawCompany = String(typeof job.company === "object" ? job.company?.display_name : (job.company || "")).trim();
  const rawRole = String(job.title || job.role || "").trim();
  const rawLocation = String(typeof job.location === "object" ? job.location?.display_name : (job.location || "")).trim();
  const rawUrl = String(job.redirect_url || job.url || "").trim();
  const rawSalary = String(job.salary || "").trim();
  const rawSource = String(job.source || "adzuna").trim();

  if (!rawCompany || !rawRole) return null;

  try {
    const filter = rawJobId
      ? { userId, jobId: rawJobId }
      : {
          userId,
          company: { $regex: new RegExp(`^${rawCompany.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
          role: { $regex: new RegExp(`^${rawRole.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
        };

    const update = {
      $set: {
        company: rawCompany,
        role: rawRole,
        location: rawLocation,
        url: rawUrl,
        salary: rawSalary,
        source: rawSource,
        status,
        ...(appliedDate ? { appliedDate } : {}),
      },
      $setOnInsert: {
        userId,
        jobId: rawJobId,
        createdAt: new Date(),
      },
    };

    return await Job.findOneAndUpdate(filter, update, { upsert: true, new: true, runValidators: true });
  } catch {
    return null;
  }
}

function formatApplicationDto(app) {
  if (!app) return null;
  const raw = typeof app.toObject === "function" ? app.toObject() : app;
  return {
    ...raw,
    id: String(raw._id),
    jobId: raw.jobId || String(raw.job?.id || ""),
    jobTitle: raw.job?.title || raw.jobTitle || raw.role || "",
    company: raw.job?.company || raw.company || "",
    location: raw.job?.location || raw.location || "",
    url: raw.job?.url || raw.url || "",
    matchScore: raw.match?.score ?? raw.matchScore ?? null,
    whyItMatches: raw.application?.fitSummary || raw.whyItMatches || raw.match?.reason || "",
    tailoredCoverLetter: raw.application?.coverLetter || raw.tailoredCoverLetter || "",
    resumeSuggestions: raw.application?.resumeSuggestions || raw.resumeSuggestions || [],
    applicationAnswers: raw.application?.applicationAnswers || raw.applicationAnswers || [],
    missingInformation: raw.application?.missingInformation || raw.missingInformation || [],
  };
}

class JobTrackingService {
  constructor({
    repository = jobApplicationRepository,
    jobsRepo = jobRepository,
    agentSettings = agentSettingsService,
  } = {}) {
    this.repository = repository;
    this.jobsRepo = jobsRepo;
    this.agentSettings = agentSettings;
  }

  async createApplication({
    userId,
    job,
    analysis,
    match,
    application,
    resumeId,
  }) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!job || !job.id) {
      throw new Error("A valid job is required.");
    }

    if (this.agentSettings?.getSettings) {
      const settings = await this.agentSettings.getSettings(userId);
      if (settings?.permissions?.prepare_applications === "DISABLED") {
        throw new Error("Application preparation is disabled in Autonomous Agent Settings.");
      }
    }

    const existing =
      await this.repository.findByJobId(
        String(job.id),
        userId
      );

    if (existing) {
      if (existing.status === "submitted") {
        throw new Error("An application for this job has already been submitted.");
      }
      return formatApplicationDto(existing);
    }

    try {
      const created = await this.repository.create({
        userId,
        jobId: String(job.id),
        job: {
          id: String(job.id),
          title: job.title || "",
          company: job.company?.display_name || job.company || "",
          location: job.location?.display_name || job.location || "",
          url: job.redirect_url || job.url || "",
        },
        resumeId: resumeId || null,
        analysis: analysis || {},
        match: match || {},
        application: application || {},
        status: "ready_for_review",
      });

      // Synchronize into Job Tracker as Saved
      await syncTrackedJob({
        userId,
        job,
        status: "Saved",
      });

      return formatApplicationDto(created);
    } catch (error) {
      if (error?.code === 11000) {
        const found = await this.repository.findByJobId(String(job.id), userId);
        return formatApplicationDto(found);
      }
      throw error;
    }
  }

  async getApplication({
    userId,
    applicationId,
  }) {
    const application =
      await this.repository.findById(
        applicationId,
        userId
      );

    if (!application || (userId && application.userId && String(application.userId) !== String(userId))) {
      throw new Error(
        "Application was not found."
      );
    }

    return formatApplicationDto(application);
  }

  async listApplications({
    userId,
    status,
    limit = 50,
  }) {
    const list = await this.repository.listByUser(
      userId,
      {
        status,
        limit,
      }
    );
    return Array.isArray(list) ? list.map(formatApplicationDto) : [];
  }

  async approveApplication({
    userId,
    applicationId,
    coverLetter,
  }) {
    const application =
      await this.getApplication({
        userId,
        applicationId,
      });

    if (
      application.status !==
      "ready_for_review"
    ) {
      throw new Error(
        `Application cannot be approved from "${application.status}" status.`
      );
    }

    const extra = {
      approvedAt: new Date(),
    };

    if (typeof coverLetter === "string" && coverLetter.trim().length >= 20) {
      const { containsOrchestrationArtifacts } = require("./applicationMessaging.service");
      if (!containsOrchestrationArtifacts(coverLetter)) {
        extra.application = {
          ...(application.application || {}),
          coverLetter: coverLetter.trim(),
        };
      }
    }

    const updated = await this.repository.updateStatus(
      applicationId,
      userId,
      "approved",
      extra
    );

    return formatApplicationDto(updated);
  }

  async markSubmitted({
    userId,
    applicationId,
  }) {
    if (this.agentSettings?.getSettings) {
      const settings = await this.agentSettings.getSettings(userId);
      if (settings?.permissions?.submit_applications === "DISABLED") {
        throw new Error("Application submission is disabled in Autonomous Agent Settings.");
      }

      let todayCount = 0;
      if (typeof this.repository.listByUser === "function") {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const allSubmitted = await this.repository.listByUser(userId, { status: "submitted", limit: 100 });
        todayCount = (allSubmitted || []).filter(
          (app) => app.submittedAt && new Date(app.submittedAt) >= startOfDay
        ).length;
      }

      const maxAllowed = settings?.maxApplicationsPerDay ?? 5;
      if (todayCount >= maxAllowed) {
        throw new Error(`Daily application limit (${maxAllowed}) reached.`);
      }
    }

    const application =
      await this.getApplication({
        userId,
        applicationId,
      });

    if (application.status === "submitted") {
      throw new Error("Application has already been submitted.");
    }

    /*
     * Submission is allowed only after explicit user approval.
     */
    if (
      application.status !==
      "approved"
    ) {
      throw new Error(
        "Application must be approved before submission."
      );
    }

    const submittedDate = new Date();
    const updated = await this.repository.updateStatus(
      applicationId,
      userId,
      "submitted",
      {
        submittedAt: submittedDate,
      }
    );

    // Synchronize to Job Tracker as Applied
    await syncTrackedJob({
      userId,
      job: application.job,
      status: "Applied",
      appliedDate: submittedDate,
    });

    return formatApplicationDto(updated);
  }

  async submitApplication(args) {
    return this.markSubmitted(args);
  }

  async updateStatus({
    userId,
    applicationId,
    status,
    notes,
  }) {
    const transitions = {
      submitted: ["under_review", "interview", "rejected", "withdrawn"],
      under_review: ["interview", "rejected", "withdrawn"],
      interview: ["offer", "rejected", "withdrawn"],
      offer: ["withdrawn"],
    };

    const application =
      await this.getApplication({
        userId,
        applicationId,
      });

    const allowedNextStatuses =
      transitions[application.status] || [];

    if (!allowedNextStatuses.includes(status)) {
      throw new Error(
        `Cannot change application status from "${application.status}" to "${status}".`
      );
    }

    const updated = await this.repository.updateStatus(
      applicationId,
      userId,
      status,
      notes ? { notes } : {}
    );

    // Synchronize status changes to Job Tracker
    const statusMap = {
      under_review: "Applied",
      interview: "Interview",
      offer: "Offer",
      rejected: "Rejected",
      withdrawn: "Saved",
    };
    const mappedJobStatus = statusMap[status] || "Applied";
    await syncTrackedJob({
      userId,
      job: application.job,
      status: mappedJobStatus,
    });

    return formatApplicationDto(updated);
  }

  async deleteApplication({
    userId,
    applicationId,
  }) {
    const deleted =
      await this.repository.deleteById(
        applicationId,
        userId
      );

    if (!deleted) {
      throw new Error(
        "Application was not found."
      );
    }

    return formatApplicationDto(deleted);
  }

  async getApplicationStats(userId) {
    return this.jobsRepo.getApplicationStats(userId);
  }
}

module.exports = {
  JobTrackingService,
  jobTrackingService: new JobTrackingService(),
  formatApplicationDto,
  syncTrackedJob,
};
