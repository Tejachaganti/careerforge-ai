"use strict";

const crypto = require("crypto");
const SavedJobAlert = require("../../models/SavedJobAlert");
const Job = require("../../models/Job");
const { jobSearchService } = require("../jobs/jobSearch.service");
const { jobFilterService } = require("../jobs/jobFilter.service");
const { scoreJobMatch } = require("../jobs/jobMatchScoring.service");
const { careerContextService } = require("../career/careerContext.service");
const { notificationService } = require("./notification.service");
const { notificationPreferenceService } = require("./notificationPreference.service");

const ENUMS = {
  workMode: ["all", "remote", "hybrid", "onsite"],
  experienceLevel: ["all", "entry", "mid", "senior"],
  employmentType: ["all", "full_time", "part_time", "contract", "permanent"],
  frequency: ["daily", "weekly"],
};

function cleanWords(value, name) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw Object.assign(new Error(`${name} must be a list.`), { statusCode: 400 });
  if (value.length > 12) throw Object.assign(new Error(`${name} can contain at most 12 entries.`), { statusCode: 400 });
  return [...new Set(value.map((item) => String(item).trim().slice(0, 60)).filter(Boolean))];
}

function normalizeCriteria(input = {}, current = {}) {
  const merged = { ...current, ...input };
  const title = String(merged.title || "").trim();
  if (!title || title.length > 120) throw Object.assign(new Error("Job title or role is required (maximum 120 characters)."), { statusCode: 400 });
  const criteria = {
    title,
    keywords: cleanWords(merged.keywords ?? [], "keywords"),
    skills: cleanWords(merged.skills ?? [], "skills"),
    location: String(merged.location || "").trim().slice(0, 100),
    workMode: merged.workMode || "all",
    experienceLevel: merged.experienceLevel || "all",
    employmentType: merged.employmentType || "all",
    minMatchScore: merged.minMatchScore === "" || merged.minMatchScore === null || merged.minMatchScore === undefined
      ? null : Number(merged.minMatchScore),
  };
  for (const key of ["workMode", "experienceLevel", "employmentType"]) {
    if (!ENUMS[key].includes(criteria[key])) throw Object.assign(new Error(`Invalid ${key}.`), { statusCode: 400 });
  }
  if (criteria.minMatchScore !== null && (!Number.isFinite(criteria.minMatchScore) || criteria.minMatchScore < 0 || criteria.minMatchScore > 100)) {
    throw Object.assign(new Error("Minimum match score must be between 0 and 100."), { statusCode: 400 });
  }
  return criteria;
}

function stableJobId(job) {
  if (job.id) return `adzuna:${String(job.id)}`;
  const fingerprint = [job.title, job.company, job.location, job.url].map((value) => String(value || "").toLowerCase().trim()).join("|");
  return `adzuna:sha256:${crypto.createHash("sha256").update(fingerprint).digest("hex")}`;
}

const { canonicalizeJobUrl } = require("../jobs/jobVerification.service");

function safeJobUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const check = canonicalizeJobUrl(value);
    return check.valid ? check.canonicalUrl : null;
  } catch { return null; }
}

function nextCheck(frequency, from = new Date()) {
  return new Date(from.getTime() + (frequency === "weekly" ? 7 : 1) * 24 * 60 * 60 * 1000);
}

class SavedJobAlertService {
  constructor({ model = SavedJobAlert, jobs = Job, search = jobSearchService, filter = jobFilterService, careerContext = careerContextService, notifications = notificationService, preferences = notificationPreferenceService } = {}) {
    Object.assign(this, { model, jobs, search, filter, careerContext, notifications, preferences });
  }

  async list(userId) {
    return this.model.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async create(userId, input = {}) {
    const preferences = await this.preferences.get(userId);
    const criteria = normalizeCriteria(input.criteria || input);
    const frequency = input.frequency || preferences.jobAlertFrequency || "daily";
    if (!ENUMS.frequency.includes(frequency)) throw Object.assign(new Error("Frequency must be daily or weekly."), { statusCode: 400 });
    if (criteria.minMatchScore !== null) {
      const context = await this.careerContext.getContext(userId);
      if (!context.profile.skills?.length) throw Object.assign(new Error("A minimum match score requires skills in your CareerForge profile."), { statusCode: 400 });
    }
    const alert = await this.model.create({ userId, criteria, frequency, status: "active", nextCheckAt: new Date() });
    return alert.toObject();
  }

  async update(userId, alertId, input = {}) {
    const alert = await this.model.findOne({ _id: alertId, userId });
    if (!alert) throw Object.assign(new Error("Saved job alert not found."), { statusCode: 404 });
    const criteria = normalizeCriteria(input.criteria || input, alert.criteria.toObject ? alert.criteria.toObject() : alert.criteria);
    const frequency = input.frequency || alert.frequency;
    if (!ENUMS.frequency.includes(frequency)) throw Object.assign(new Error("Frequency must be daily or weekly."), { statusCode: 400 });
    if (criteria.minMatchScore !== null) {
      const context = await this.careerContext.getContext(userId);
      if (!context.profile.skills?.length) throw Object.assign(new Error("A minimum match score requires skills in your CareerForge profile."), { statusCode: 400 });
    }
    alert.criteria = criteria;
    alert.frequency = frequency;
    alert.nextCheckAt = new Date();
    alert.lastError = "";
    await alert.save();
    return alert.toObject();
  }

  async setStatus(userId, alertId, status) {
    if (!["active", "paused"].includes(status)) throw Object.assign(new Error("Invalid saved alert status."), { statusCode: 400 });
    const alert = await this.model.findOneAndUpdate(
      { _id: alertId, userId },
      { $set: { status, ...(status === "active" ? { nextCheckAt: new Date(), lastError: "" } : {}) } },
      { new: true, runValidators: true }
    ).lean();
    if (!alert) throw Object.assign(new Error("Saved job alert not found."), { statusCode: 404 });
    return alert;
  }

  async remove(userId, alertId) {
    const result = await this.model.deleteOne({ _id: alertId, userId });
    if (!result.deletedCount) throw Object.assign(new Error("Saved job alert not found."), { statusCode: 404 });
    return { deleted: true };
  }

  async processDueAlerts({ limit = 5, now = new Date() } = {}) {
    const due = await this.model.find({ status: "active", nextCheckAt: { $lte: now }, $or: [{ checkLeaseUntil: null }, { checkLeaseUntil: { $lte: now } }] })
      .sort({ nextCheckAt: 1 }).limit(Math.min(Math.max(limit, 1), 10)).select("_id").lean();
    const results = [];
    for (const { _id } of due) results.push(await this.checkDueAlert(_id, now));
    return { checked: results.filter((result) => result.status === "checked").length, results };
  }

  async checkDueAlert(alertId, now = new Date()) {
    const leaseUntil = new Date(now.getTime() + 2 * 60 * 1000);
    const alert = await this.model.findOneAndUpdate(
      { _id: alertId, status: "active", nextCheckAt: { $lte: now }, $or: [{ checkLeaseUntil: null }, { checkLeaseUntil: { $lte: now } }] },
      { $set: { checkLeaseUntil: leaseUntil, nextCheckAt: leaseUntil } },
      { new: true }
    );
    if (!alert) return { status: "not_due_or_claimed" };
    try {
      const preferences = await this.preferences.get(alert.userId);
      if (!preferences.jobAlertsEnabled) {
        alert.checkLeaseUntil = null;
        alert.nextCheckAt = nextCheck(alert.frequency, now);
        alert.lastError = "";
        await alert.save();
        return { status: "disabled" };
      }

      let careerContext = null;
      if (alert.criteria.minMatchScore !== null) {
        careerContext = await this.careerContext.getContext(alert.userId);
        if (!careerContext.profile.skills?.length) throw Object.assign(new Error("Profile skills are required for this match threshold."), { code: "PROFILE_MATCH_DATA_MISSING" });
      }
      const criteria = alert.criteria;
      const query = [criteria.title, ...criteria.keywords, ...criteria.skills].join(" ").slice(0, 120);
      const providerResult = await this.search.search({
        query,
        location: criteria.location,
        country: process.env.ADZUNA_COUNTRY || "",
        page: 1,
        resultsPerPage: 50,
        fullTime: criteria.employmentType === "full_time",
        partTime: criteria.employmentType === "part_time",
        contract: criteria.employmentType === "contract",
        permanent: criteria.employmentType === "permanent",
      });
      if (providerResult?.provider !== "adzuna" || !Array.isArray(providerResult.jobs)) {
        throw Object.assign(new Error("The configured job provider did not return a verified Adzuna result."), { code: "JOB_PROVIDER_UNAVAILABLE" });
      }

      const evaluated = providerResult.jobs.map((job) => {
        if (criteria.minMatchScore === null) return job;
        return { ...job, ...scoreJobMatch(job, careerContext.profile.skills, careerContext.targetRole || criteria.title) };
      });
      let matches = this.filter.filter({
        jobs: evaluated,
        location: criteria.location,
        keywords: [...criteria.keywords, ...criteria.skills],
        workMode: criteria.workMode,
        experienceLevel: criteria.experienceLevel,
        employmentType: "all",
      });
      if (criteria.minMatchScore !== null) matches = matches.filter((job) => job.matchScore !== null && job.matchScore >= criteria.minMatchScore);

      const stableIds = matches.map(stableJobId);
      const saved = await this.jobs.find({ userId: alert.userId, jobId: { $in: stableIds.map((id) => id.startsWith("adzuna:") && !id.startsWith("adzuna:sha256:") ? id.slice(7) : "") .filter(Boolean) } }).select("jobId").lean();
      const savedIds = new Set(saved.map((job) => `adzuna:${job.jobId}`));
      const seenIds = new Set((alert.seenJobs || []).map((item) => item.jobId));
      const newlySeen = [];
      let notified = 0;
      for (const job of matches) {
        const identity = stableJobId(job);
        if (seenIds.has(identity)) continue;
        newlySeen.push(identity);
        if (savedIds.has(identity)) continue;
        const url = safeJobUrl(job.url || job.redirectUrl);
        if (!url) continue;
        const postedAt = job.created && Number.isFinite(new Date(job.created).getTime()) ? new Date(job.created).toISOString() : null;
        const message = `${job.title} at ${job.company}. Source: Adzuna.${postedAt ? ` Posted ${new Date(postedAt).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" })}.` : ""}`;
        await this.notifications.createNotification(alert.userId.toString(), {
          type: "job_alert",
          category: "jobs",
          priority: job.matchScore >= 80 ? "high" : "normal",
          title: job.title,
          message,
          idempotencyKey: `job-alert:${identity}`,
          metadata: {
            route: "/jobs",
            url,
            jobId: job.id || null,
            company: job.company,
            source: "Adzuna",
            postedAt,
            matchScore: job.matchScore ?? null,
            matchReasons: job.matchReasons || [],
            savedAlertId: String(alert._id),
          },
        });
        notified += 1;
      }
      alert.seenJobs = [...(alert.seenJobs || []).map((item) => ({ jobId: item.jobId, seenAt: item.seenAt })), ...newlySeen.map((jobId) => ({ jobId, seenAt: now }))].slice(-500);
      alert.lastCheckedAt = now;
      alert.nextCheckAt = nextCheck(alert.frequency, now);
      alert.checkLeaseUntil = null;
      alert.lastError = "";
      await alert.save();
      return { status: "checked", matches: matches.length, notified };
    } catch (error) {
      const retryAt = new Date(now.getTime() + (error.statusCode === 429 || error.code === "JOB_PROVIDER_RATE_LIMITED" ? 4 : 1) * 60 * 60 * 1000);
      await this.model.updateOne({ _id: alert._id, userId: alert.userId }, {
        $set: { checkLeaseUntil: null, nextCheckAt: retryAt, lastCheckedAt: now, lastError: String(error.message || "Job alert check failed.").slice(0, 300) },
      });
      return { status: "failed", code: error.code || "JOB_ALERT_CHECK_FAILED" };
    }
  }
}

module.exports = { SavedJobAlertService, savedJobAlertService: new SavedJobAlertService(), normalizeCriteria, stableJobId, safeJobUrl };
