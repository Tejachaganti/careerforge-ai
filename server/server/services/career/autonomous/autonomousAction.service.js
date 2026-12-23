"use strict";

const { autonomousActionRepository } = require("../../../repositories/autonomousAction.repository");
const { careerAgentService } = require("../careerAgent.service");
const { jobAgentService } = require("../../jobs/jobAgent.service");
const { jobApplicationService } = require("../../jobs/jobApplication.service");
const { jobTrackingService } = require("../../jobs/jobTracking.service");

const ACTIONS = Object.freeze({
  ANALYZE_CAREER: { category: "READ_ONLY", approvalRequired: false, plan: ["load_career_context", "calculate_career_intelligence"] },
  FIND_JOBS: { category: "READ_ONLY", approvalRequired: false, plan: ["load_career_context", "search_jobs", "match_rank_recommend"] },
  PREPARE_APPLICATION: { category: "PREPARATION", approvalRequired: false, plan: ["load_candidate_context", "analyze_job", "prepare_application", "persist_for_review"] },
  SUBMIT_APPLICATION: { category: "CONSEQUENTIAL", approvalRequired: true, plan: ["verify_user_approval", "mark_application_submitted", "verify_tracking"] },
});

function safeError(error) { return String(error?.message || "Action could not be completed.").replace(/[\r\n]+/g, " ").slice(0, 500); }
function actionIdOf(action) { return action?.actionId || String(action?._id || ""); }

class AutonomousActionService {
  constructor({ repository = autonomousActionRepository, careerAgent = careerAgentService, jobAgent = jobAgentService, applications = jobApplicationService, tracking = jobTrackingService } = {}) {
    Object.assign(this, { repository, careerAgent, jobAgent, applications, tracking });
  }

  definition(actionType) {
    const definition = ACTIONS[String(actionType || "").trim().toUpperCase()];
    if (!definition) throw new Error("Unsupported autonomous action type.");
    return definition;
  }

  async getAction({ userId, actionId }) {
    if (!userId) throw new Error("userId is required.");
    if (!actionId) throw new Error("actionId is required.");
    const action = await this.repository.findById(actionId, userId);
    if (!action) throw new Error("Autonomous action was not found.");
    return action;
  }

  async planAction({ userId, actionType, input = {} }) {
    if (!userId) throw new Error("userId is required.");
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("action input must be an object.");
    const definition = this.definition(actionType);
    return this.repository.create({ userId, actionType: String(actionType).trim().toUpperCase(), status: definition.approvalRequired ? "awaiting_approval" : "planned", approvalRequired: definition.approvalRequired, plan: { category: definition.category, steps: definition.plan }, input, requestedAt: new Date() });
  }

  async listActions({ userId, limit }) { if (!userId) throw new Error("userId is required."); return this.repository.listByUser(userId, { limit }); }

  async approveAction({ userId, actionId }) {
    const action = await this.getAction({ userId, actionId });
    if (!action.approvalRequired) throw new Error("This action does not require approval.");
    if (action.status !== "awaiting_approval") throw new Error(`Action cannot be approved from "${action.status}" status.`);
    return this.repository.updateStatus(actionId, userId, "approved", { approvedAt: new Date(), error: "" });
  }

  async rejectAction({ userId, actionId, reason = "" }) {
    const action = await this.getAction({ userId, actionId });
    if (!["awaiting_approval", "planned", "approved"].includes(action.status)) throw new Error(`Action cannot be rejected from "${action.status}" status.`);
    return this.repository.updateStatus(actionId, userId, "rejected", { error: String(reason || "Action rejected by user.").slice(0, 500) });
  }

  async executeAction({ userId, actionId }) {
    const action = await this.getAction({ userId, actionId });
    if (["executing", "verifying", "completed"].includes(action.status)) throw new Error("Action has already been executed and cannot run again.");
    if (action.status === "rejected" || action.status === "failed") throw new Error(`Action cannot execute from "${action.status}" status.`);
    if (action.approvalRequired && action.status !== "approved") throw new Error("Action requires explicit approval before execution.");
    if (!action.approvalRequired && action.status !== "planned") throw new Error(`Action cannot execute from "${action.status}" status.`);
    await this.repository.updateStatus(actionId, userId, "executing", { error: "" });
    try {
      const result = await this.run(action, userId);
      return this.repository.updateStatus(actionId, userId, "verifying", { result, executedAt: new Date() });
    } catch (error) {
      await this.repository.updateStatus(actionId, userId, "failed", { error: safeError(error), executedAt: new Date() });
      throw new Error(safeError(error));
    }
  }

  async run(action, userId) {
    const input = action.input || {};
    switch (action.actionType) {
      case "ANALYZE_CAREER": return this.careerAgent.analyze(userId);
      case "FIND_JOBS": return this.jobAgent.findJobs({ userId, query: input.query, location: input.location, page: input.page, resultsPerPage: input.resultsPerPage });
      case "PREPARE_APPLICATION": return this.applications.prepareApplication({ userId, job: input.job });
      case "SUBMIT_APPLICATION": return this.tracking.markSubmitted({ userId, applicationId: input.applicationId });
      default: throw new Error("Unsupported autonomous action type.");
    }
  }

  async verifyAction({ userId, actionId }) {
    const action = await this.getAction({ userId, actionId });
    if (action.status !== "verifying") throw new Error(`Action cannot be verified from "${action.status}" status.`);
    try {
      await this.verify(action, userId);
      const career = await this.refreshCareerState(userId);
      return this.repository.updateStatus(actionId, userId, "completed", { verifiedAt: new Date(), result: { ...(action.result || {}), career } });
    } catch (error) {
      await this.repository.updateStatus(actionId, userId, "failed", { verifiedAt: new Date(), error: safeError(error) });
      throw new Error(safeError(error));
    }
  }

  async verify(action, userId) {
    const result = action.result || {};
    if (action.actionType === "ANALYZE_CAREER") { if (!result.career || !result.generatedAt) throw new Error("Career analysis verification failed."); return; }
    if (action.actionType === "FIND_JOBS") { if (!Array.isArray(result.jobs) || !result.generatedAt) throw new Error("Job search verification failed."); return; }
    if (action.actionType === "PREPARE_APPLICATION") {
      if (!result.applicationId) throw new Error("Application preparation did not return an application ID.");
      const application = await this.tracking.getApplication({ userId, applicationId: result.applicationId });
      if (application.status !== "ready_for_review") throw new Error("Prepared application is not ready for review.");
      return;
    }
    if (action.actionType === "SUBMIT_APPLICATION") {
      const application = await this.tracking.getApplication({ userId, applicationId: action.input?.applicationId });
      if (application.status !== "submitted" || !application.submittedAt) throw new Error("Application submission verification failed.");
      return;
    }
    throw new Error("Unsupported autonomous action type.");
  }

  refreshCareerState(userId) { return this.careerAgent.analyze(userId); }
}

module.exports = { ACTIONS, AutonomousActionService, autonomousActionService: new AutonomousActionService() };
