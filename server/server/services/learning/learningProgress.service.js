"use strict";

const {
  learningProgressRepository,
} = require("../../repositories/learningProgress.repository");
const {
  normalizeCanonicalSkill,
} = require("../../utils/canonicalSkill");

function normalizeSkill(skill) {
  return String(skill || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function canonicalKey(skill) {
  const c = normalizeCanonicalSkill(skill);
  return c.key || normalizeSkill(skill);
}

function calculateSkillStatus(skill) {
  const progress = Number(skill.progress || 0);
  const quizScore = Number(skill.quizScore || 0);
  const practiceScore =
    skill.practiceScore === null || skill.practiceScore === undefined
      ? null
      : Number(skill.practiceScore);
  const practiceCompleted = Number(skill.practiceCompleted || 0);
  const projectCompleted = Boolean(skill.projectCompleted);

  if (
    progress >= 100 &&
    quizScore >= 70 &&
    practiceCompleted > 0 &&
    projectCompleted
  ) {
    return "completed";
  }

  if (
    progress >= 60 ||
    quizScore >= 70 ||
    practiceCompleted > 0
  ) {
    return "practicing";
  }

  if (progress > 0) {
    return "in_progress";
  }

  return "not_started";
}

function calculateMasteryScore(skill) {
  const progress = Number(skill.progress || 0);
  const quiz = Number(skill.quizScore || 0);
  const practice = Number(skill.practiceScore || 0);
  const project = skill.projectCompleted ? 100 : 0;

  const score =
    progress * 0.4 +
    quiz * 0.3 +
    practice * 0.2 +
    project * 0.1;

  return Math.round(
    Math.min(
      100,
      Math.max(0, score)
    )
  );
}

class LearningProgressService {
  constructor({
    repository = learningProgressRepository,
    practiceModel = null,
    profileModel = null,
    sessionModel = null,
  } = {}) {
    this.repository = repository;
    this._practiceModel = practiceModel;
    this._profileModel = profileModel;
    this._sessionModel = sessionModel;
  }

  get practiceModel() {
    if (this._practiceModel) return this._practiceModel;
    try {
      return require("../../models/PracticeAttempt");
    } catch (_) {
      return null;
    }
  }

  get profileModel() {
    if (this._profileModel) return this._profileModel;
    try {
      return require("../../models/Profile");
    } catch (_) {
      return null;
    }
  }

  get sessionModel() {
    if (this._sessionModel) return this._sessionModel;
    try {
      return require("../../models/LearningSession");
    } catch (_) {
      return null;
    }
  }

  async _syncEvidence({ userId, skillsMap }) {
    try {
      // 1. Sync Profile Skills (Declared/verified in profile)
      const Profile = this.profileModel;
      if (Profile && Profile.db && Profile.db.readyState === 1) {
        const profile = await Profile.findOne({ userId }).lean().catch(() => null);
        if (profile?.skills) {
          const rawSkills = Array.isArray(profile.skills)
            ? profile.skills
            : typeof profile.skills === "string"
            ? profile.skills.split(",").map((s) => s.trim()).filter(Boolean)
            : [];

          for (const raw of rawSkills) {
            const canonical = normalizeCanonicalSkill(raw);
            const key = canonical.key || normalizeSkill(raw);
            if (!skillsMap.has(key)) {
              skillsMap.set(key, {
                skill: key,
                displayName: canonical.display || raw,
                status: "not_started",
                progress: 0,
                masteryScore: 0,
                quizScore: null,
                practiceScore: null,
                practiceCompleted: 0,
                projectCompleted: false,
                learningHours: 0,
                resources: [],
                estimatedHours: 0,
                startedAt: null,
                lastStudiedAt: null,
                completedAt: null,
              });
            }
          }
        }
      }

      // 2. Sync PracticeAttempt Completed Sessions (Drill activity & score)
      const PracticeAttempt = this.practiceModel;
      if (PracticeAttempt && PracticeAttempt.db && PracticeAttempt.db.readyState === 1) {
        const attempts = await PracticeAttempt.find({
          userId,
          status: "completed",
        }).lean().catch(() => []);

        if (Array.isArray(attempts) && attempts.length > 0) {
          const practiceBySkill = new Map();
          for (const attempt of attempts) {
            if (!attempt.topic) continue;
            const canonical = normalizeCanonicalSkill(attempt.topic);
            const key = canonical.key || normalizeSkill(attempt.topic);
            if (!practiceBySkill.has(key)) {
              practiceBySkill.set(key, {
                count: 0,
                bestScore: 0,
                latestDate: attempt.completedAt || attempt.createdAt,
                display: canonical.display,
              });
            }
            const group = practiceBySkill.get(key);
            group.count += 1;
            const attemptScore = Number(attempt.score ?? attempt.accuracy ?? 0);
            if (attemptScore > group.bestScore) group.bestScore = attemptScore;
            if (attempt.completedAt && (!group.latestDate || attempt.completedAt > group.latestDate)) {
              group.latestDate = attempt.completedAt;
            }
          }

          for (const [key, pData] of practiceBySkill.entries()) {
            if (skillsMap.has(key)) {
              const existing = skillsMap.get(key);
              existing.practiceCompleted = Math.max(existing.practiceCompleted, pData.count);
              existing.practiceScore = existing.practiceScore === null
                ? pData.bestScore
                : Math.max(existing.practiceScore, pData.bestScore);
              if (pData.latestDate && (!existing.lastStudiedAt || pData.latestDate > existing.lastStudiedAt)) {
                existing.lastStudiedAt = pData.latestDate;
              }
            } else {
              skillsMap.set(key, {
                skill: key,
                displayName: pData.display || key,
                status: "practicing",
                progress: 0,
                masteryScore: Math.round(pData.bestScore * 0.2),
                quizScore: null,
                practiceScore: pData.bestScore,
                practiceCompleted: pData.count,
                projectCompleted: false,
                learningHours: 0,
                resources: [],
                estimatedHours: 0,
                startedAt: pData.latestDate || new Date(),
                lastStudiedAt: pData.latestDate || new Date(),
                completedAt: null,
              });
            }
          }
        }
      }

      // 3. Sync LearningSession Completed Sessions (Syllabus/Lesson completion)
      const LearningSession = this.sessionModel;
      if (LearningSession && LearningSession.db && LearningSession.db.readyState === 1) {
        const sessions = await LearningSession.find({
          userId,
          status: "completed",
        }).lean().catch(() => []);

        if (Array.isArray(sessions) && sessions.length > 0) {
          for (const sess of sessions) {
            if (!sess.skill) continue;
            const canonical = normalizeCanonicalSkill(sess.skill);
            const key = canonical.key || normalizeSkill(sess.skill);
            const sessScore = Number(sess.quizScore ?? sess.progress ?? 0);
            if (skillsMap.has(key)) {
              const existing = skillsMap.get(key);
              existing.progress = Math.min(100, Math.max(existing.progress, 100));
              existing.quizScore = existing.quizScore === null
                ? sessScore
                : Math.max(existing.quizScore, sessScore);
              if (sess.completedAt && (!existing.lastStudiedAt || sess.completedAt > existing.lastStudiedAt)) {
                existing.lastStudiedAt = sess.completedAt;
              }
            } else {
              skillsMap.set(key, {
                skill: key,
                displayName: canonical.display || sess.skill,
                status: "in_progress",
                progress: 100,
                masteryScore: Math.round(100 * 0.4 + sessScore * 0.3),
                quizScore: sessScore,
                practiceScore: null,
                practiceCompleted: 0,
                projectCompleted: false,
                learningHours: 0,
                resources: [],
                estimatedHours: 0,
                startedAt: sess.createdAt || new Date(),
                lastStudiedAt: sess.completedAt || new Date(),
                completedAt: sess.completedAt || null,
              });
            }
          }
        }
      }
    } catch (_) {
      // Non-fatal synchronization notice
    }
  }

  async getProgress({
    userId,
    targetRole = null,
    learningPlan = [],
    priorities = [],
    persist = true,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    // Callers that only need a snapshot must not create or update progress.
    const document = persist
      ? await this.repository.findOrCreate(userId, targetRole)
      : await this.repository.findByUserId(userId) || {
          userId,
          targetRole,
          skills: [],
        };

    const skillsMap = new Map();

    // 1. Load existing persisted skills from MongoDB
    for (const item of (document.skills || [])) {
      const canonical = normalizeCanonicalSkill(item.skill);
      const key = canonical.key || normalizeSkill(item.skill);
      if (!skillsMap.has(key)) {
        skillsMap.set(key, {
          skill: key,
          displayName: item.displayName || canonical.display || item.skill,
          priority: item.priority || "MEDIUM",
          status: item.status || "not_started",
          progress: Math.min(100, Math.max(0, Number(item.progress || 0))),
          masteryScore: Math.min(100, Math.max(0, Number(item.masteryScore || 0))),
          quizScore:
            item.quizScore !== undefined && item.quizScore !== null
              ? Math.min(100, Math.max(0, Number(item.quizScore)))
              : null,
          practiceScore:
            item.practiceScore !== undefined && item.practiceScore !== null
              ? Math.min(100, Math.max(0, Number(item.practiceScore)))
              : null,
          practiceCompleted: Math.max(0, Number(item.practiceCompleted || 0)),
          projectCompleted: Boolean(item.projectCompleted),
          learningHours: Math.max(0, Number(item.learningHours || 0)),
          resources: Array.isArray(item.resources) ? item.resources : [],
          estimatedHours: Math.max(0, Number(item.estimatedHours || 0)),
          startedAt: item.startedAt || null,
          lastStudiedAt: item.lastStudiedAt || null,
          completedAt: item.completedAt || null,
        });
      } else {
        const existing = skillsMap.get(key);
        existing.progress = Math.min(100, Math.max(existing.progress, Number(item.progress || 0)));
        existing.masteryScore = Math.min(100, Math.max(existing.masteryScore, Number(item.masteryScore || 0)));
        if (item.practiceScore !== null && item.practiceScore !== undefined) {
          existing.practiceScore =
            existing.practiceScore === null
              ? Number(item.practiceScore)
              : Math.max(existing.practiceScore, Number(item.practiceScore));
        }
        if (item.quizScore !== null && item.quizScore !== undefined) {
          existing.quizScore =
            existing.quizScore === null
              ? Number(item.quizScore)
              : Math.max(existing.quizScore, Number(item.quizScore));
        }
        existing.practiceCompleted = Math.max(
          existing.practiceCompleted,
          Number(item.practiceCompleted || 0)
        );
        existing.learningHours = existing.learningHours + Number(item.learningHours || 0);
      }
    }

    // 2. Synchronize real activity evidence from MongoDB collections
    await this._syncEvidence({ userId, skillsMap });

    // 3. Overlay learning plan milestones
    if (Array.isArray(learningPlan)) {
      for (const item of learningPlan) {
        const canonical = normalizeCanonicalSkill(item.skill);
        const key = canonical.key || normalizeSkill(item.skill);
        if (skillsMap.has(key)) {
          const existing = skillsMap.get(key);
          existing.priority = item.priority || existing.priority || "MEDIUM";
          if (item.estimatedHours) existing.estimatedHours = item.estimatedHours;
        } else {
          skillsMap.set(key, {
            skill: key,
            displayName: canonical.display || item.skill,
            priority: item.priority || "MEDIUM",
            status: "not_started",
            progress: 0,
            masteryScore: 0,
            quizScore: null,
            practiceScore: null,
            practiceCompleted: 0,
            projectCompleted: false,
            learningHours: 0,
            resources: [],
            estimatedHours: item.estimatedHours || 0,
            startedAt: null,
            lastStudiedAt: null,
            completedAt: null,
          });
        }
      }
    }

    // 4. Recalculate status and masteryScore accurately
    const skills = Array.from(skillsMap.values()).map((skillEntry) => {
      skillEntry.status = calculateSkillStatus(skillEntry);
      skillEntry.masteryScore = calculateMasteryScore(skillEntry);
      if (
        skillEntry.masteryScore >= 80 &&
        skillEntry.progress >= 80 &&
        Number(skillEntry.quizScore || 0) >= 70
      ) {
        skillEntry.status = "mastered";
      }
      return skillEntry;
    });

    const totalSkills = skills.length;
    const completedSkills = skills.filter(
      (item) =>
        item.status === "completed" ||
        item.status === "mastered" ||
        item.progress >= 100
    ).length;

    const masteredSkills = skills.filter(
      (item) => item.status === "mastered"
    ).length;

    const overallProgress = totalSkills
      ? Math.round(
          skills.reduce((sum, item) => sum + Number(item.progress || 0), 0) /
            totalSkills
        )
      : 0;

    const totalLearningHours = skills.reduce(
      (sum, item) => sum + Number(item.learningHours || 0),
      0
    );

    // Persist verified unified state to MongoDB
    if (persist) {
      try {
        await this.repository.updateByUserId(userId, {
          skills,
          overallProgress: Math.min(100, Math.max(0, overallProgress)),
          totalLearningHours,
          completedSkills,
          masteredSkills,
        });
      } catch (_) {}
    }

    return {
      targetRole: targetRole || document.targetRole || null,
      overallProgress: Math.min(100, Math.max(0, overallProgress)),
      totalLearningHours,
      totalSkills,
      completedSkills,
      masteredSkills,
      skills,
    };
  }

  async recalculateProgress(options = {}) {
    return this.getProgress({ ...options, persist: true });
  }

  async updateSkillProgress({
    userId,
    skill,
    progress,
    quizScore,
    practiceScore,
    practiceCompleted,
    practiceCompletedIncrement,
    projectCompleted,
    learningHours = 0,
  }) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const canonical = normalizeCanonicalSkill(skill);
    const normalizedSkill = canonical.key || normalizeSkill(skill);

    if (!normalizedSkill) {
      throw new Error("skill is required.");
    }

    let numericProgress = null;
    if (progress !== undefined && progress !== null) {
      numericProgress = Number(progress);
      if (
        !Number.isFinite(numericProgress) ||
        numericProgress < 0 ||
        numericProgress > 100
      ) {
        throw new Error("progress must be between 0 and 100.");
      }
    }

    const document = await this.repository.findOrCreate(userId);
    const skills = [...(document.skills || [])];

    let skillEntry = skills.find(
      (item) =>
        canonicalKey(item.skill) === normalizedSkill ||
        normalizeSkill(item.skill) === normalizedSkill
    );

    if (!skillEntry) {
      skillEntry = {
        skill: normalizedSkill,
        displayName: canonical.display || skill,
        status: "not_started",
        progress: 0,
        masteryScore: 0,
        quizScore: null,
        practiceScore: null,
        practiceCompleted: 0,
        projectCompleted: false,
        learningHours: 0,
        resources: [],
      };
      skills.push(skillEntry);
    } else {
      skillEntry.skill = normalizedSkill;
      skillEntry.displayName = skillEntry.displayName || canonical.display || skill;
    }

    if (numericProgress !== null) {
      skillEntry.progress = Math.min(
        100,
        Math.max(Number(skillEntry.progress || 0), numericProgress)
      );
    }

    if (quizScore !== undefined && quizScore !== null) {
      const numericQuiz = Number(quizScore);
      if (
        !Number.isFinite(numericQuiz) ||
        numericQuiz < 0 ||
        numericQuiz > 100
      ) {
        throw new Error("quizScore must be between 0 and 100.");
      }
      skillEntry.quizScore = Math.min(
        100,
        Math.max(Number(skillEntry.quizScore || 0), numericQuiz)
      );
    }

    if (practiceScore !== undefined && practiceScore !== null) {
      const numericPractice = Number(practiceScore);
      if (
        !Number.isFinite(numericPractice) ||
        numericPractice < 0 ||
        numericPractice > 100
      ) {
        throw new Error("practiceScore must be between 0 and 100.");
      }
      skillEntry.practiceScore = Math.min(
        100,
        Math.max(Number(skillEntry.practiceScore || 0), numericPractice)
      );
    }

    if (practiceCompletedIncrement !== undefined && practiceCompletedIncrement !== null) {
      skillEntry.practiceCompleted = Math.max(
        0,
        Number(skillEntry.practiceCompleted || 0) + Number(practiceCompletedIncrement)
      );
    } else if (practiceCompleted !== undefined && practiceCompleted !== null) {
      skillEntry.practiceCompleted = Math.max(
        Number(skillEntry.practiceCompleted || 0),
        Math.max(0, Number(practiceCompleted))
      );
    }

    if (projectCompleted !== undefined) {
      skillEntry.projectCompleted = Boolean(projectCompleted);
    }

    skillEntry.learningHours = Math.max(
      0,
      Number(skillEntry.learningHours || 0) + Number(learningHours || 0)
    );

    skillEntry.status = calculateSkillStatus(skillEntry);
    skillEntry.masteryScore = calculateMasteryScore(skillEntry);

    if (
      skillEntry.masteryScore >= 80 &&
      skillEntry.progress >= 80 &&
      Number(skillEntry.quizScore || 0) >= 70
    ) {
      skillEntry.status = "mastered";
    }

    const now = new Date();
    if (!skillEntry.startedAt) {
      skillEntry.startedAt = now;
    }
    skillEntry.lastStudiedAt = now;

    if (skillEntry.progress >= 100) {
      skillEntry.completedAt = skillEntry.completedAt || now;
    } else {
      skillEntry.completedAt = null;
    }

    const completedSkills = skills.filter(
      (item) =>
        item.status === "completed" ||
        item.status === "mastered" ||
        item.progress >= 100
    ).length;

    const masteredSkills = skills.filter(
      (item) => item.status === "mastered"
    ).length;

    const overallProgress = skills.length
      ? Math.round(
          skills.reduce((sum, item) => sum + Number(item.progress || 0), 0) /
            skills.length
        )
      : 0;

    const totalLearningHours = skills.reduce(
      (sum, item) => sum + Number(item.learningHours || 0),
      0
    );

    const updated = await this.repository.updateByUserId(userId, {
      skills,
      overallProgress: Math.min(100, Math.max(0, overallProgress)),
      totalLearningHours,
      completedSkills,
      masteredSkills,
      lastActivityAt: now,
    });

    const doc = updated?.toObject ? updated.toObject() : updated;

    return {
      targetRole: doc.targetRole || null,
      overallProgress: doc.overallProgress,
      totalLearningHours: doc.totalLearningHours,
      completedSkills: doc.completedSkills,
      masteredSkills: doc.masteredSkills,
      skills: doc.skills,
      skill: doc.skills.find(
        (item) =>
          canonicalKey(item.skill) === normalizedSkill ||
          normalizeSkill(item.skill) === normalizedSkill
      ),
    };
  }
}

module.exports = {
  LearningProgressService,
  learningProgressService: new LearningProgressService(),
};
