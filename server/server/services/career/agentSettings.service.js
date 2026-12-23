"use strict";

const AgentSettings = require("../../models/AgentSettings");

const DEFAULT_SETTINGS = Object.freeze({
  autonomyLevel: "assisted",
  maxApplicationsPerDay: 5,
  minMatchScore: 70,
  permissions: {
    find_jobs: "ALLOWED",
    filter_jobs: "ALLOWED",
    save_jobs: "ALLOWED",
    prepare_applications: "APPROVAL_REQUIRED",
    submit_applications: "APPROVAL_REQUIRED",
    update_resume: "APPROVAL_REQUIRED",
    create_learning_plans: "ALLOWED",
    start_practice_sessions: "ALLOWED",
    send_notifications: "ALLOWED",
  },
});

function isModelAvailable(model) {
  return Boolean(model && model.db && model.db.readyState === 1);
}

class AgentSettingsService {
  constructor({ model = AgentSettings } = {}) {
    this.model = model;
  }

  async getSettings(userId) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!isModelAvailable(this.model)) {
      return { userId: String(userId), ...DEFAULT_SETTINGS };
    }

    try {
      const existing = await this.model.findOne({ userId }).lean();
      if (existing) {
        // Convert Mongoose Map to plain object if needed
        const permissions = existing.permissions instanceof Map
          ? Object.fromEntries(existing.permissions)
          : (existing.permissions || DEFAULT_SETTINGS.permissions);

        return {
          userId: String(userId),
          autonomyLevel: existing.autonomyLevel || DEFAULT_SETTINGS.autonomyLevel,
          maxApplicationsPerDay: existing.maxApplicationsPerDay ?? DEFAULT_SETTINGS.maxApplicationsPerDay,
          minMatchScore: existing.minMatchScore ?? DEFAULT_SETTINGS.minMatchScore,
          permissions,
        };
      }
    } catch {
      // return default fallback
    }

    return { userId: String(userId), ...DEFAULT_SETTINGS };
  }

  async updateSettings(userId, data = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const updates = {};
    if (["manual", "assisted", "autonomous"].includes(data.autonomyLevel)) {
      updates.autonomyLevel = data.autonomyLevel;
    }

    if (Number.isFinite(data.maxApplicationsPerDay) && data.maxApplicationsPerDay > 0) {
      updates.maxApplicationsPerDay = Math.min(Math.max(Math.round(data.maxApplicationsPerDay), 1), 50);
    }

    if (Number.isFinite(data.minMatchScore)) {
      updates.minMatchScore = Math.min(Math.max(Math.round(data.minMatchScore), 0), 100);
    }

    if (data.permissions && typeof data.permissions === "object") {
      const allowedStates = ["ALLOWED", "APPROVAL_REQUIRED", "DISABLED"];
      const validatedPermissions = {};

      for (const [key, state] of Object.entries(data.permissions)) {
        if (typeof key === "string" && allowedStates.includes(state)) {
          // Consequential actions cannot bypass approval
          if (key === "submit_applications" && state === "ALLOWED") {
            validatedPermissions[key] = "APPROVAL_REQUIRED";
          } else {
            validatedPermissions[key] = state;
          }
        }
      }

      if (Object.keys(validatedPermissions).length > 0) {
        updates.permissions = validatedPermissions;
      }
    }

    if (!isModelAvailable(this.model)) {
      return {
        userId: String(userId),
        ...DEFAULT_SETTINGS,
        ...updates,
        permissions: { ...DEFAULT_SETTINGS.permissions, ...(updates.permissions || {}) },
      };
    }

    const updated = await this.model.findOneAndUpdate(
      { userId },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    const permissions = updated.permissions instanceof Map
      ? Object.fromEntries(updated.permissions)
      : (updated.permissions || DEFAULT_SETTINGS.permissions);

    return {
      userId: String(userId),
      autonomyLevel: updated.autonomyLevel,
      maxApplicationsPerDay: updated.maxApplicationsPerDay,
      minMatchScore: updated.minMatchScore,
      permissions,
    };
  }
}

module.exports = {
  AgentSettingsService,
  agentSettingsService: new AgentSettingsService(),
  DEFAULT_SETTINGS,
};
