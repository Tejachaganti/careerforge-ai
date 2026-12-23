"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeCriteria, stableJobId, safeJobUrl } = require("../services/notification/savedJobAlert.service");
const { scoreJobMatch } = require("../services/jobs/jobMatchScoring.service");
const { isQuietHours, nextQuietEnd } = require("../services/notification/notificationPreference.service");
const routes = require("../routes/savedJobAlertRoutes");
const Notification = require("../models/Notification");
const webPushService = require("../services/notification/webPush.service");
const { deliverPushBestEffort } = require("../services/notification/notification.service");
const { SavedJobAlertService } = require("../services/notification/savedJobAlert.service");
const { CareerRecommendationService } = require("../services/notification/careerRecommendation.service");
const { NotificationService } = require("../services/notification/notification.service");
const { notificationPreferenceService } = require("../services/notification/notificationPreference.service");

test("saved job criteria normalize input and reject invalid alert filters", () => {
  const criteria = normalizeCriteria({ title: "  Staff Engineer ", keywords: ["Node", "Node", " React "], minMatchScore: "80" });
  assert.equal(criteria.title, "Staff Engineer");
  assert.deepEqual(criteria.keywords, ["Node", "React"]);
  assert.equal(criteria.minMatchScore, 80);
  assert.throws(() => normalizeCriteria({ title: "" }), /required/i);
  assert.throws(() => normalizeCriteria({ title: "Engineer", workMode: "anywhere" }), /workMode/i);
});

test("Adzuna identity and outgoing job URL are stable and safe", () => {
  assert.equal(stableJobId({ id: "123" }), "adzuna:123");
  assert.equal(stableJobId({ title: "Dev", company: "Acme", location: "Remote", url: "https://jobs.example/1" }), stableJobId({ title: "Dev", company: "Acme", location: "Remote", url: "https://jobs.example/1" }));
  assert.equal(safeJobUrl("javascript:alert(1)"), null);
  assert.equal(safeJobUrl("https://jobs.example/1"), "https://jobs.example/1");
});

test("job match score uses verified candidate skills and target role", () => {
  const result = scoreJobMatch({ title: "Senior React Engineer", description: "React and Node.js" }, ["React", "Node.js"], "Engineer");
  assert.ok(result.matchScore >= 80);
  assert.equal(result.matchReasons.length, 3);
  assert.equal(scoreJobMatch({ title: "Engineer" }, [], "Engineer").matchScore, null);
});

test("quiet hours honor timezone and return the next allowed instant", () => {
  const prefs = { quietHours: { enabled: true, start: "22:00", end: "08:00", timezone: "UTC" } };
  const quietInstant = new Date("2026-01-01T23:00:00.000Z");
  assert.equal(isQuietHours(prefs, quietInstant), true);
  const retry = nextQuietEnd(prefs, quietInstant);
  assert.equal(isQuietHours(prefs, retry), false);
  assert.ok(retry > quietInstant);
});

test("saved job alert routes require authentication and expose only scoped CRUD endpoints", () => {
  const methods = routes.stack.filter((layer) => layer.route).flatMap((layer) => Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${layer.route.path}`));
  assert.ok(routes.stack.some((layer) => layer.name === "protect"));
  assert.deepEqual(methods.sort(), ["DELETE /:id", "GET /", "PATCH /:id/pause", "PATCH /:id/resume", "POST /", "PUT /:id"].sort());
});

test("concurrent worker sweeps claim a push notification only once", async () => {
  const originalFindOneAndUpdate = Notification.findOneAndUpdate;
  const originalUpdateOne = Notification.updateOne;
  const originalDeliver = webPushService.deliver;
  let state = "pending";
  let deliveries = 0;
  Notification.findOneAndUpdate = async (_filter, update) => {
    if (state !== "pending") return null;
    state = update.$set.pushStatus;
    return { _id: "push-fixture", ...update.$set };
  };
  Notification.updateOne = async (_filter, update) => { state = update.$set.pushStatus; };
  webPushService.deliver = async () => { deliveries += 1; return { sent: 1 }; };
  try {
    const notification = { _id: "push-fixture", status: "sent", pushStatus: "pending" };
    await Promise.all([
      deliverPushBestEffort("user-fixture", notification),
      deliverPushBestEffort("user-fixture", notification),
    ]);
    assert.equal(deliveries, 1);
    assert.equal(state, "sent");
  } finally {
    Notification.findOneAndUpdate = originalFindOneAndUpdate;
    Notification.updateOne = originalUpdateOne;
    webPushService.deliver = originalDeliver;
  }
});

test("saved Adzuna alert creates one user-scoped job notification for a matching listing", async () => {
  const now = new Date();
  const alertId = "alert-fixture";
  const userId = "user-fixture";
  const state = { seenJobs: [] };
  const alert = {
    _id: alertId,
    userId: { toString: () => userId },
    criteria: { title: "React Engineer", keywords: [], skills: [], location: "Remote", workMode: "remote", experienceLevel: "all", employmentType: "all", minMatchScore: null },
    frequency: "daily",
    seenJobs: state.seenJobs,
    save: async function () { state.seenJobs = this.seenJobs; state.lastCheckedAt = this.lastCheckedAt; },
  };
  const listing = { id: "adzuna-42", title: "React Engineer", company: "Acme", location: "Remote", workMode: "remote", url: "https://jobs.example/42", description: "React role" };
  const notifications = [];
  const service = new SavedJobAlertService({
    model: { findOneAndUpdate: async () => ({ ...alert, seenJobs: [...state.seenJobs], save: alert.save }) },
    jobs: { find: () => ({ select: () => ({ lean: async () => [] }) }) },
    search: { search: async () => ({ provider: "adzuna", isLive: true, jobs: [listing] }) },
    filter: { filter: ({ jobs }) => jobs },
    notifications: { createNotification: async (id, data) => { notifications.push({ id, data }); return { _id: "notification-fixture" }; } },
    preferences: { get: async () => ({ jobAlertsEnabled: true }) },
  });

  assert.equal((await service.checkDueAlert(alertId, now)).notified, 1);
  assert.equal((await service.checkDueAlert(alertId, now)).notified, 0);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].id, userId);
  assert.equal(notifications[0].data.category, "jobs");
  assert.equal(notifications[0].data.metadata.url, listing.url);
  assert.equal(notifications[0].data.idempotencyKey, "job-alert:adzuna:adzuna-42");
});

test("Career Intelligence skill-gap signal produces a deduplicated recommendation destination", async () => {
  const userId = "user-career-fixture";
  const now = new Date();
  const profile = { _id: "profile-fixture", userId };
  const created = [];
  const service = new CareerRecommendationService({
    profiles: {
      find: () => ({ sort: () => ({ limit: () => ({ select: () => ({ lean: async () => [profile] }) }) }) }),
      findOneAndUpdate: async () => profile,
    },
    preferences: { get: async () => ({ careerRecommendationsEnabled: true, channels: { inApp: true, webPush: false } }) },
    context: { getContext: async () => ({ targetRole: "Platform Engineer", profile: { skills: ["JavaScript"] } }) },
    intelligence: { analyze: () => ({ skillGaps: [{ skill: "Kubernetes", priority: "HIGH", status: "GAP", reason: "Kubernetes appears in the target role requirements.", recommendedAction: "Complete a Kubernetes lab." }] }) },
    notifications: { createNotification: async (_userId, data) => { created.push(data); return { _id: "career-notification" }; } },
  });

  assert.deepEqual(await service.processDueProfiles({ limit: 1, now }), { processed: 1, created: 1 });
  assert.equal(created[0].category, "career");
  assert.equal(created[0].idempotencyKey, "career-recommendation:skill-gap:platform-engineer:kubernetes");
  assert.equal(created[0].metadata.route, "/skill-gap?skill=Kubernetes");
  assert.equal(created[0].metadata.evidence.targetRole, "Platform Engineer");
});

test("category preferences suppress job alerts and the in-app channel hides feed and unread count", async () => {
  const originalGet = notificationPreferenceService.get;
  try {
    notificationPreferenceService.get = async () => ({ jobAlertsEnabled: false, careerRecommendationsEnabled: true, channels: { inApp: false, webPush: true } });
    const service = new NotificationService();
    const result = await service.createNotification("user-pref-fixture", { type: "job_alert", category: "jobs", title: "Role", message: "A match" });
    assert.deepEqual(result, { suppressed: true, category: "jobs" });
    assert.deepEqual((await service.listNotifications("user-pref-fixture")).notifications, []);
    assert.equal(await service.getUnreadCount("user-pref-fixture"), 0);
  } finally {
    notificationPreferenceService.get = originalGet;
  }
});
