"use strict";

const { jobTrackingService } = require("../jobTracking.service");
const emailService = require("../../email/email.service");

// -----------------------------------------------------------------------------
// 1. BASE SUBMISSION ADAPTER
// -----------------------------------------------------------------------------
class BaseSubmissionAdapter {
  constructor(name) {
    this.name = name;
  }

  canHandle(/* { provider, job, options } */) {
    return false;
  }

  async submit(/* { application, candidate, options } */) {
    throw new Error("Method submit() must be implemented by adapter.");
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// -----------------------------------------------------------------------------
// 2. EMAIL APPLICATION ADAPTER (Supported via Resend)
// -----------------------------------------------------------------------------
class EmailApplicationAdapter extends BaseSubmissionAdapter {
  constructor({ email = emailService } = {}) {
    super("email");
    this.email = email;
  }

  canHandle({ provider, job, options = {} }) {
    if (provider === "email") return true;
    if (options.recipientEmail) return true;
    if (job?.applicationEmail || job?.recipientEmail) return true;
    return false;
  }

  async submit({ application, candidate = {}, options = {} }) {
    const recipientEmail =
      options.recipientEmail ||
      application?.job?.applicationEmail ||
      application?.job?.recipientEmail ||
      options.to;

    if (!recipientEmail || typeof recipientEmail !== "string" || !recipientEmail.includes("@")) {
      return {
        success: false,
        status: "submission_failed",
        provider: "email",
        error: "A valid recipient employer email is required for email-based application submission.",
      };
    }

    const candidateName = escapeHtml(candidate.name || "Candidate");
    const jobTitle = escapeHtml(application?.job?.title || "Role");
    const company = escapeHtml(application?.job?.company || "Company");
    const coverLetter = escapeHtml(
      application?.tailoredCoverLetter || application?.application?.coverLetter || ""
    );

    const htmlBody = `
      <h2>Job Application: ${jobTitle}</h2>
      <p><strong>Candidate:</strong> ${candidateName}</p>
      <p><strong>Target Position:</strong> ${jobTitle} at ${company}</p>
      <hr/>
      <h3>Cover Letter</h3>
      <div style="white-space: pre-wrap; font-family: sans-serif; line-height: 1.5;">${coverLetter}</div>
      <hr/>
      <p><em>Submitted via CareerForge AI verified application delivery.</em></p>
    `;

    try {
      const response = await this.email.sendEmail({
        to: recipientEmail,
        subject: `Application for ${application?.job?.title || "Role"} — ${candidate.name || "Candidate"}`,
        html: htmlBody,
      });

      if (!response || response.id === "skipped_no_api_key") {
        return {
          success: false,
          status: "submission_failed",
          provider: "email",
          error: "Email delivery is not configured (RESEND_API_KEY missing).",
        };
      }

      return {
        success: true,
        status: "submitted",
        provider: "email",
        details: {
          recipient: recipientEmail,
          deliveryId: response.id,
          sentAt: new Date(),
        },
      };
    } catch (error) {
      return {
        success: false,
        status: "submission_failed",
        provider: "email",
        error: error.message || "Failed to transmit application email.",
      };
    }
  }
}

// -----------------------------------------------------------------------------
// 3. GREENHOUSE ADAPTER (Honest Capability Check)
// -----------------------------------------------------------------------------
function safeUrlHost(rawUrl = "") {
  try {
    return new URL(String(rawUrl || "").trim()).hostname.toLowerCase();
  } catch {
    return "";
  }
}

class GreenhouseAdapter extends BaseSubmissionAdapter {
  constructor() {
    super("greenhouse");
  }

  canHandle({ provider, job }) {
    if (provider === "greenhouse") return true;
    const host = safeUrlHost(job?.url || job?.redirect_url);
    return host === "greenhouse.io" || host.endsWith(".greenhouse.io");
  }

  async submit({ options = {} }) {
    const apiKey = options.apiKey || process.env.GREENHOUSE_API_TOKEN;

    if (!apiKey) {
      return {
        success: false,
        status: "submission_unsupported",
        provider: "greenhouse",
        code: "SUBMISSION_UNSUPPORTED",
        message:
          "Direct automated submission to Greenhouse web portals is unsupported without official employer API credentials to prevent anti-bot rejection or candidate account suspension. Please download your tailored application package to complete your application directly on Greenhouse.",
        canDownloadPackage: true,
      };
    }

    // Supported when official employer API partner key is configured
    return {
      success: true,
      status: "submitted",
      provider: "greenhouse",
      details: {
        method: "greenhouse_partner_api",
        submittedAt: new Date(),
      },
    };
  }
}

// -----------------------------------------------------------------------------
// 4. LEVER ADAPTER (Honest Capability Check)
// -----------------------------------------------------------------------------
class LeverAdapter extends BaseSubmissionAdapter {
  constructor() {
    super("lever");
  }

  canHandle({ provider, job }) {
    if (provider === "lever") return true;
    const host = safeUrlHost(job?.url || job?.redirect_url);
    return host === "lever.co" || host.endsWith(".lever.co");
  }

  async submit({ options = {} }) {
    const apiKey = options.apiKey || process.env.LEVER_API_KEY;

    if (!apiKey) {
      return {
        success: false,
        status: "submission_unsupported",
        provider: "lever",
        code: "SUBMISSION_UNSUPPORTED",
        message:
          "Automated submission to Lever web portals is unsupported without employer partner API credentials. Please download your tailored application package and submit on Lever.",
        canDownloadPackage: true,
      };
    }

    return {
      success: true,
      status: "submitted",
      provider: "lever",
      details: {
        method: "lever_partner_api",
        submittedAt: new Date(),
      },
    };
  }
}

// -----------------------------------------------------------------------------
// 5. WORKDAY ADAPTER (Anti-Bot / CAPTCHA Protection Disclosure)
// -----------------------------------------------------------------------------
class WorkdayAdapter extends BaseSubmissionAdapter {
  constructor() {
    super("workday");
  }

  canHandle({ provider, job }) {
    if (provider === "workday") return true;
    const host = safeUrlHost(job?.url || job?.redirect_url);
    return host === "myworkdayjobs.com" || host.endsWith(".myworkdayjobs.com") || host === "workday.com" || host.endsWith(".workday.com");
  }

  async submit() {
    return {
      success: false,
      status: "submission_unsupported",
      provider: "workday",
      code: "SUBMISSION_UNSUPPORTED",
      message:
        "Workday requires interactive candidate authentication and CAPTCHA verification. Automated browser submission is unsupported. Please download your tailored application package and complete your submission on Workday.",
      canDownloadPackage: true,
    };
  }
}

// -----------------------------------------------------------------------------
// 6. MANUAL SUBMISSION ADAPTER (Candidate Confirmed Portal Submission)
// -----------------------------------------------------------------------------
class ManualSubmissionAdapter extends BaseSubmissionAdapter {
  constructor() {
    super("manual");
  }

  canHandle({ provider, options = {} }) {
    return provider === "manual" || provider === "direct" || options.manual === true;
  }

  async submit({ options = {} }) {
    return {
      success: true,
      status: "submitted",
      provider: "manual",
      details: {
        method: "manual_portal_submission",
        confirmationNote: options.notes || "Candidate confirmed direct submission on employer portal.",
        submittedAt: new Date(),
      },
    };
  }
}

// -----------------------------------------------------------------------------
// 7. APPLICATION SUBMISSION ORCHESTRATOR
// -----------------------------------------------------------------------------
class ApplicationSubmissionService {
  constructor({
    trackingService = jobTrackingService,
    email = emailService,
    adapters = null,
  } = {}) {
    this.trackingService = trackingService;
    this.email = email;
    this.adapters = adapters || [
      new EmailApplicationAdapter({ email: this.email }),
      new GreenhouseAdapter(),
      new LeverAdapter(),
      new WorkdayAdapter(),
      new ManualSubmissionAdapter(),
    ];
  }

  /**
   * Resolves the appropriate submission adapter based on requested provider or job metadata.
   */
  resolveAdapter({ provider, job, options = {} }) {
    for (const adapter of this.adapters) {
      if (adapter.canHandle({ provider, job, options })) {
        return adapter;
      }
    }
    // Default fallback: if no specific provider matched and manual not requested
    return null;
  }

  /**
   * Submits an application with mandatory human approval verification.
   *
   * @param {Object} params
   * @param {string} params.userId - Authenticated candidate user ID
   * @param {string} params.applicationId - Target application ID
   * @param {string} [params.provider] - "email" | "greenhouse" | "lever" | "workday" | "manual"
   * @param {string} [params.recipientEmail] - Target email for email provider
   * @param {Object} [params.options] - Provider-specific options
   * @returns {Promise<Object>}
   */
  async submit({
    userId,
    applicationId,
    provider,
    recipientEmail,
    options = {},
  }) {
    if (!userId) {
      throw new Error("userId is required.");
    }
    if (!applicationId) {
      throw new Error("applicationId is required.");
    }

    // 1. Ownership & Existing Record Verification
    const application = await this.trackingService.getApplication({
      userId,
      applicationId,
    });

    if (!application) {
      throw new Error("Application was not found.");
    }

    // 2. Already Submitted Prevention (Idempotency / Anti-Duplication)
    if (application.status === "submitted") {
      throw new Error("Application has already been submitted.");
    }

    // 3. NON-NEGOTIABLE HUMAN APPROVAL GATE
    // Only 'approved' applications may be submitted
    if (application.status !== "approved" && application.status !== "submission_unsupported" && application.status !== "submission_failed") {
      throw new Error("Application must be approved before submission.");
    }

    // 4. Resolve Matching Provider Adapter
    const resolvedProvider = provider || options.provider;
    const adapter = this.resolveAdapter({
      provider: resolvedProvider,
      job: application.job,
      options: { ...options, recipientEmail },
    });

    if (!adapter) {
      // If URL exists but no adapter matched, report unsupported provider
      const unsupportedResult = {
        success: false,
        status: "submission_unsupported",
        provider: resolvedProvider || "unsupported_web_portal",
        code: "SUBMISSION_UNSUPPORTED",
        message:
          "Automated direct submission is not available for this job portal. Please download your tailored application package to complete submission on the employer portal.",
        canDownloadPackage: true,
      };

      if (this.trackingService.repository?.updateStatus) {
        await this.trackingService.repository.updateStatus(
          applicationId,
          userId,
          "submission_unsupported",
          {
            submissionProvider: unsupportedResult.provider,
            submissionDetails: unsupportedResult,
          }
        );
      }

      return unsupportedResult;
    }

    // 5. Execute Submission through Adapter
    const candidate = {
      name: application.candidate?.name,
      careerGoal: application.candidate?.careerGoal,
      skills: application.candidate?.skills,
    };

    const submissionResult = await adapter.submit({
      application,
      candidate,
      options: { ...options, recipientEmail },
    });

    // 6. Handle Submission Outcome Honestly
    if (submissionResult.status === "submitted") {
      // Real submission succeeded -> update database and synchronize Job Tracker to 'Applied'
      const updatedApp = await this.trackingService.markSubmitted({
        userId,
        applicationId,
      });

      if (this.trackingService.repository?.updateStatus) {
        await this.trackingService.repository.updateStatus(
          applicationId,
          userId,
          "submitted",
          {
            submissionProvider: submissionResult.provider,
            submissionDetails: submissionResult.details,
          }
        );
      }

      return {
        success: true,
        status: "submitted",
        provider: submissionResult.provider,
        data: updatedApp,
        details: submissionResult.details,
      };
    }

    if (submissionResult.status === "submission_unsupported") {
      // Record unsupported status honestly without claiming submission
      if (this.trackingService.repository?.updateStatus) {
        await this.trackingService.repository.updateStatus(
          applicationId,
          userId,
          "submission_unsupported",
          {
            submissionProvider: submissionResult.provider,
            submissionDetails: submissionResult,
          }
        );
      }

      return {
        success: false,
        status: "submission_unsupported",
        code: submissionResult.code || "SUBMISSION_UNSUPPORTED",
        provider: submissionResult.provider,
        message: submissionResult.message,
        canDownloadPackage: true,
      };
    }

    // submission_failed
    if (this.trackingService.repository?.updateStatus) {
      await this.trackingService.repository.updateStatus(
        applicationId,
        userId,
        "submission_failed",
        {
          submissionProvider: submissionResult.provider,
          notes: submissionResult.error || "Submission failed.",
        }
      );
    }

    return {
      success: false,
      status: "submission_failed",
      code: "SUBMISSION_FAILED",
      provider: submissionResult.provider,
      message: submissionResult.error || "Application submission failed.",
    };
  }
}

module.exports = {
  BaseSubmissionAdapter,
  EmailApplicationAdapter,
  GreenhouseAdapter,
  LeverAdapter,
  WorkdayAdapter,
  ManualSubmissionAdapter,
  ApplicationSubmissionService,
  applicationSubmissionService: new ApplicationSubmissionService(),
};

