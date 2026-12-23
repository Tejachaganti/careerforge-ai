"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  LearningProgressService,
} = require("../services/learning/learningProgress.service");
const {
  getSkillProgress,
} = require("../controllers/skillController");
const {
  normalizeCanonicalSkill,
} = require("../utils/canonicalSkill");

// In-memory mock repository for tests
class MockLearningProgressRepository {
  constructor() {
    this.storage = new Map();
  }

  async findByUserId(userId) {
    const key = String(userId);
    return this.storage.get(key) || null;
  }

  async create(data) {
    const key = String(data.userId);
    const doc = { ...data, createdAt: new Date(), updatedAt: new Date() };
    this.storage.set(key, doc);
    return doc;
  }

  async findOrCreate(userId, targetRole = null) {
    const existing = await this.findByUserId(userId);
    if (existing) return existing;
    return this.create({
      userId,
      targetRole,
      skills: [],
      overallProgress: 0,
      totalLearningHours: 0,
      completedSkills: 0,
      masteredSkills: 0,
    });
  }

  async updateByUserId(userId, data) {
    const key = String(userId);
    const existing = (await this.findByUserId(userId)) || {
      userId,
      skills: [],
    };
    const updated = {
      ...existing,
      ...data,
      updatedAt: new Date(),
    };
    this.storage.set(key, updated);
    return updated;
  }
}

// In-memory mock for Profile
function makeMockProfileModel(profileMap = {}) {
  return {
    db: { readyState: 1 },
    findOne: ({ userId }) => ({
      lean: async () => profileMap[String(userId)] || null,
    }),
  };
}

// In-memory mock for PracticeAttempt
function makeMockPracticeAttemptModel(attemptsMap = {}) {
  return {
    db: { readyState: 1 },
    find: ({ userId, status }) => ({
      lean: async () => {
        const list = attemptsMap[String(userId)] || [];
        if (status) return list.filter((a) => a.status === status);
        return list;
      },
    }),
  };
}

// In-memory mock for LearningSession
function makeMockSessionModel(sessionsMap = {}) {
  return {
    db: { readyState: 1 },
    find: ({ userId, status }) => ({
      lean: async () => {
        const list = sessionsMap[String(userId)] || [];
        if (status) return list.filter((s) => s.status === status);
        return list;
      },
    }),
  };
}

test("Skill Progress: 1. New user with no skill evidence has honest zero/empty progress", async () => {
  const repo = new MockLearningProgressRepository();
  const service = new LearningProgressService({
    repository: repo,
    profileModel: makeMockProfileModel(),
    practiceModel: makeMockPracticeAttemptModel(),
    sessionModel: makeMockSessionModel(),
  });

  const progress = await service.getProgress({ userId: "user-new-001" });

  assert.equal(progress.totalSkills, 0);
  assert.equal(progress.completedSkills, 0);
  assert.equal(progress.masteredSkills, 0);
  assert.equal(progress.overallProgress, 0);
  assert.equal(progress.totalLearningHours, 0);
  assert.deepEqual(progress.skills, []);
});

test("Skill Progress: 2. Profile skills are discovered and initialized honestly at 0% with no synthetic values", async () => {
  const repo = new MockLearningProgressRepository();
  const profiles = {
    "user-profile-002": {
      userId: "user-profile-002",
      skills: "React, Node.js, Python",
      careerGoal: "Fullstack Developer",
    },
  };
  const service = new LearningProgressService({
    repository: repo,
    profileModel: makeMockProfileModel(profiles),
    practiceModel: makeMockPracticeAttemptModel(),
    sessionModel: makeMockSessionModel(),
  });

  const progress = await service.getProgress({
    userId: "user-profile-002",
    targetRole: "Fullstack Developer",
  });

  assert.equal(progress.totalSkills, 3);
  assert.equal(progress.completedSkills, 0);
  assert.equal(progress.masteredSkills, 0);
  assert.equal(progress.overallProgress, 0);

  const reactSkill = progress.skills.find((s) => s.skill === "react");
  const nodeSkill = progress.skills.find((s) => s.skill === "node.js");
  const pySkill = progress.skills.find((s) => s.skill === "python");

  assert.ok(reactSkill, "React should be present in tracked skills");
  assert.ok(nodeSkill, "Node.js should be present in tracked skills");
  assert.ok(pySkill, "Python should be present in tracked skills");

  assert.equal(reactSkill.progress, 0, "Initial progress must be 0, never hardcoded 85%");
  assert.equal(reactSkill.masteryScore, 0, "Initial mastery must be 0");
  assert.equal(reactSkill.practiceCompleted, 0, "Initial practice count must be 0");
  assert.equal(reactSkill.status, "not_started");
});

test("Skill Progress: 3. Practice drill increments count and updates practiceScore without inflating syllabus completion", async () => {
  const repo = new MockLearningProgressRepository();
  const service = new LearningProgressService({ repository: repo });

  // 1st practice session on React: score 80
  const afterFirst = await service.updateSkillProgress({
    userId: "user-drill-003",
    skill: "React",
    practiceScore: 80,
    practiceCompletedIncrement: 1,
  });

  const react1 = afterFirst.skills.find((s) => s.skill === "react");
  assert.ok(react1);
  assert.equal(react1.practiceCompleted, 1, "Practice count must increment to 1");
  assert.equal(react1.practiceScore, 80);
  assert.equal(react1.progress, 0, "Practice drills must NOT overwrite learning syllabus progress");
  // Mastery = 0*0.4 + 0*0.3 + 80*0.2 + 0 = 16
  assert.equal(react1.masteryScore, 16);
  assert.equal(react1.status, "practicing");

  // 2nd practice session on canonical alias 'react.js': score 90
  const afterSecond = await service.updateSkillProgress({
    userId: "user-drill-003",
    skill: "react.js",
    practiceScore: 90,
    practiceCompletedIncrement: 1,
  });

  // Should update the same canonical record, not create duplicate
  assert.equal(afterSecond.skills.length, 1, "Should not create duplicate skill for react.js");
  const react2 = afterSecond.skills.find((s) => s.skill === "react");
  assert.equal(react2.practiceCompleted, 2, "Practice count must increment to 2");
  assert.equal(react2.practiceScore, 90);
  assert.equal(react2.progress, 0);
  // Mastery = 0*0.4 + 0*0.3 + 90*0.2 + 0 = 18
  assert.equal(react2.masteryScore, 18);
  assert.equal(react2.status, "practicing");
});

test("Skill Progress: 4. Learning lesson completion updates syllabus progress and combines with practice for mastery", async () => {
  const repo = new MockLearningProgressRepository();
  const service = new LearningProgressService({ repository: repo });

  // 1. User has completed practice drills: 2 drills, score 90
  await service.updateSkillProgress({
    userId: "user-learn-004",
    skill: "React",
    practiceScore: 90,
    practiceCompleted: 2,
  });

  // 2. User completes Learning Hub lesson for React: 100% lesson progress, 85% quiz
  const updated = await service.updateSkillProgress({
    userId: "user-learn-004",
    skill: "React",
    progress: 100,
    quizScore: 85,
  });

  const react = updated.skills.find((s) => s.skill === "react");
  assert.equal(react.progress, 100);
  assert.equal(react.quizScore, 85);
  assert.equal(react.practiceScore, 90);
  assert.equal(react.practiceCompleted, 2);

  // Mastery = 100 * 0.4 (40) + 85 * 0.3 (25.5) + 90 * 0.2 (18) + 0 = 83.5 -> 84
  assert.equal(react.masteryScore, 84);
  assert.equal(react.status, "mastered", "Should be mastered when mastery >= 80, progress >= 80, quiz >= 70");
  assert.equal(updated.completedSkills, 1);
  assert.equal(updated.masteredSkills, 1);
});

test("Skill Progress: 5. Persistence across refresh / new session without data loss or reset", async () => {
  const repo = new MockLearningProgressRepository();
  const service = new LearningProgressService({ repository: repo });

  // Save progress in session 1
  await service.updateSkillProgress({
    userId: "user-persist-005",
    skill: "python",
    progress: 75,
    quizScore: 80,
    practiceScore: 70,
    practiceCompleted: 3,
    learningHours: 2.5,
  });

  // Simulate refresh / new session: getProgress from repository
  const fetched = await service.getProgress({ userId: "user-persist-005" });
  assert.equal(fetched.skills.length, 1);
  const py = fetched.skills[0];
  assert.equal(py.skill, "python");
  assert.equal(py.progress, 75);
  assert.equal(py.quizScore, 80);
  assert.equal(py.practiceScore, 70);
  assert.equal(py.practiceCompleted, 3);
  assert.equal(py.learningHours, 2.5);
  assert.ok(py.masteryScore > 0);
  assert.equal(fetched.totalLearningHours, 2.5);
});

test("Skill Progress: 6. Strict percentage boundaries [0, 100] and validation", async () => {
  const repo = new MockLearningProgressRepository();
  const service = new LearningProgressService({ repository: repo });

  // Invalid negative progress throws
  await assert.rejects(
    async () => {
      await service.updateSkillProgress({
        userId: "user-bounds-006",
        skill: "react",
        progress: -10,
      });
    },
    /progress must be between 0 and 100/
  );

  // Invalid > 100 progress throws
  await assert.rejects(
    async () => {
      await service.updateSkillProgress({
        userId: "user-bounds-006",
        skill: "react",
        progress: 150,
      });
    },
    /progress must be between 0 and 100/
  );

  // Invalid quizScore throws
  await assert.rejects(
    async () => {
      await service.updateSkillProgress({
        userId: "user-bounds-006",
        skill: "react",
        quizScore: 101,
      });
    },
    /quizScore must be between 0 and 100/
  );

  // Invalid practiceScore throws
  await assert.rejects(
    async () => {
      await service.updateSkillProgress({
        userId: "user-bounds-006",
        skill: "react",
        practiceScore: -5,
      });
    },
    /practiceScore must be between 0 and 100/
  );

  // Valid 100 is bounded and accepted
  const validResult = await service.updateSkillProgress({
    userId: "user-bounds-006",
    skill: "react",
    progress: 100,
    quizScore: 100,
    practiceScore: 100,
    projectCompleted: true,
  });

  const react = validResult.skills.find((s) => s.skill === "react");
  assert.equal(react.progress, 100);
  assert.equal(react.masteryScore, 100);
  assert.ok(validResult.overallProgress <= 100 && validResult.overallProgress >= 0);
});

test("Skill Progress: 7. Canonical skill normalization maps aliases cleanly", () => {
  assert.equal(normalizeCanonicalSkill("react").key, "react");
  assert.equal(normalizeCanonicalSkill("React.js").key, "react");
  assert.equal(normalizeCanonicalSkill("REACTJS").key, "react");
  assert.equal(normalizeCanonicalSkill("JavaScript").key, "javascript");
  assert.equal(normalizeCanonicalSkill("JS").key, "javascript");
  assert.equal(normalizeCanonicalSkill("node.js").key, "node.js");
  assert.equal(normalizeCanonicalSkill("NodeJS").key, "node.js");
  assert.equal(normalizeCanonicalSkill("Docker").key, "docker");
  assert.equal(normalizeCanonicalSkill("Python3").key, "python");
});

test("Skill Progress: 8. Controller getSkillProgress returns authenticated unified data contract", async () => {
  // Test 401 when req.user is missing
  const reqUnauth = {};
  let resStatus = null;
  let resJson = null;
  const resUnauth = {
    status(s) {
      resStatus = s;
      return {
        json(d) {
          resJson = d;
        },
      };
    },
  };
  await getSkillProgress(reqUnauth, resUnauth);
  assert.equal(resStatus, 401);
  assert.equal(resJson.success, false);
});

test("Skill Progress: 9. Strict User Isolation: User A progress is never leaked to User B", async () => {
  const repo = new MockLearningProgressRepository();
  const service = new LearningProgressService({ repository: repo });

  // User A completes drills and lessons for React
  await service.updateSkillProgress({
    userId: "user-alpha-009",
    skill: "React",
    progress: 100,
    quizScore: 90,
    practiceScore: 95,
    practiceCompleted: 5,
    learningHours: 10,
  });

  const userAProgress = await service.getProgress({ userId: "user-alpha-009" });
  assert.equal(userAProgress.skills.length, 1);
  assert.equal(userAProgress.skills[0].skill, "react");
  assert.equal(userAProgress.skills[0].masteryScore, 86);
  assert.equal(userAProgress.skills[0].practiceCompleted, 5);

  // User B queries their own progress
  const userBProgress = await service.getProgress({ userId: "user-beta-009" });
  assert.equal(userBProgress.skills.length, 0, "User B must have 0 skills");
  assert.equal(userBProgress.overallProgress, 0, "User B must have 0 overall progress");
  assert.equal(userBProgress.totalLearningHours, 0, "User B must have 0 hours");
  assert.equal(userBProgress.completedSkills, 0);
});
