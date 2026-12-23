"use strict";

const Profile = require("../../models/Profile");
const { careerContextService } = require("../career/careerContext.service");
const { careerIntelligenceService } = require("../career/careerIntelligence.service");
const { notificationService } = require("./notification.service");
const { notificationPreferenceService } = require("./notificationPreference.service");

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const slug = (value) => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

class CareerRecommendationService {
  constructor({ profiles = Profile, context = careerContextService, intelligence = careerIntelligenceService, notifications = notificationService, preferences = notificationPreferenceService } = {}) {
    Object.assign(this, { profiles, context, intelligence, notifications, preferences });
  }

  async processDueProfiles({ limit = 10, now = new Date() } = {}) {
    const cutoff = new Date(now.getTime() - CHECK_INTERVAL_MS);
    const due = await this.profiles.find({
      userId: { $exists: true },
      $or: [{ careerRecommendationCheckedAt: null }, { careerRecommendationCheckedAt: { $lte: cutoff } }],
    }).sort({ careerRecommendationCheckedAt: 1, _id: 1 }).limit(Math.min(Math.max(limit, 1), 20)).select("_id userId").lean();
    let processed = 0;
    let created = 0;
    for (const profile of due) {
      const claimed = await this.profiles.findOneAndUpdate({
        _id: profile._id,
        $or: [{ careerRecommendationCheckedAt: null }, { careerRecommendationCheckedAt: { $lte: cutoff } }],
      }, { $set: { careerRecommendationCheckedAt: now } }, { new: true });
      if (!claimed) continue;
      processed += 1;
      try {
        const pref = await this.preferences.get(profile.userId);
        if (!pref.careerRecommendationsEnabled || (!pref.channels.inApp && !pref.channels.webPush)) continue;
        const context = await this.context.getContext(profile.userId);
        const role = context.targetRole || context.careerGoal || context.profile?.careerGoal;
        if (!role || !context.profile?.skills?.length) continue;
        const analysis = this.intelligence.analyze(context);
        const gap = (analysis.skillGaps || []).find((item) => item.status !== "STRONG" && ["HIGH", "MEDIUM"].includes(item.priority) && item.skill && item.reason);
        if (!gap) continue;
        const idempotencyKey = `career-recommendation:skill-gap:${slug(role)}:${slug(gap.skill)}`;
        const recommendation = await this.notifications.createNotification(String(profile.userId), {
          type: "recommendation",
          category: "career",
          priority: gap.priority === "HIGH" ? "high" : "normal",
          title: `Build ${gap.skill} for your ${role} goal`,
          message: `${gap.reason} ${gap.recommendedAction || `Review the ${gap.skill} gap and choose a learning activity.`}`,
          idempotencyKey,
          metadata: {
            route: `/skill-gap?skill=${encodeURIComponent(gap.skill)}`,
            recommendationType: "skill_gap",
            actionText: gap.recommendedAction || `Review ${gap.skill} skill gap`,
            evidence: {
              targetRole: role,
              skill: gap.skill,
              priority: gap.priority,
              reason: gap.reason,
              currentProfileSkills: context.profile.skills,
              careerIntelligenceSource: "careerIntelligenceService",
            },
          },
        });
        if (recommendation && !recommendation.suppressed) created += 1;
      } catch (error) {
        // A failed analysis must be eligible for the next worker pass rather than
        // consuming the user's full six-hour recommendation interval.
        await this.profiles.updateOne(
          { _id: profile._id, userId: profile.userId, careerRecommendationCheckedAt: now },
          { $set: { careerRecommendationCheckedAt: new Date(now.getTime() - CHECK_INTERVAL_MS) } }
        ).catch(() => {});
        console.warn("[CareerRecommendations] Profile evaluation failed; code:", error.code || "unknown");
      }
    }
    return { processed, created };
  }
}

module.exports = { CareerRecommendationService, careerRecommendationService: new CareerRecommendationService(), CHECK_INTERVAL_MS };
