"use strict";

function buildLearningEvidence(progress) {
  const skills = Array.isArray(progress?.skills) ? progress.skills : [];
  const hasEvidence = Boolean(progress) && skills.length > 0;
  const strengths = skills.filter((skill) => Number(skill.masteryScore) >= 70).map((skill) => ({ area: skill.skill, score: skill.masteryScore, source: "learning_progress" }));
  const weaknesses = skills.filter((skill) => Number(skill.progress) > 0 && Number(skill.masteryScore) < 50).map((skill) => ({ area: skill.skill, score: skill.masteryScore, source: "learning_progress" }));

  return {
    available: hasEvidence,
    progress: hasEvidence ? Number(progress.overallProgress) || 0 : null,
    mastery: hasEvidence ? Math.round(skills.reduce((sum, skill) => sum + Number(skill.masteryScore || 0), 0) / skills.length) : null,
    quizzes: skills.filter((skill) => skill.quizScore != null).map((skill) => ({ skill: skill.skill, score: skill.quizScore })),
    practice: skills.filter((skill) => skill.practiceScore != null).map((skill) => ({ skill: skill.skill, score: skill.practiceScore, completed: skill.practiceCompleted || 0 })),
    projects: skills.filter((skill) => skill.projectCompleted).map((skill) => skill.skill),
    hours: Number(progress?.totalLearningHours || 0),
    completed: Number(progress?.completedSkills || 0),
    mastered: Number(progress?.masteredSkills || 0),
    skills: skills.map((skill) => ({ skill: skill.skill, status: skill.status, progress: skill.progress, masteryScore: skill.masteryScore, quizScore: skill.quizScore, practiceScore: skill.practiceScore, projectCompleted: skill.projectCompleted, lastStudiedAt: skill.lastStudiedAt || null })),
    strengths,
    weaknesses,
    evidence: { source: "LearningProgress", targetRole: progress?.targetRole || null },
  };
}

module.exports = { buildLearningEvidence };
