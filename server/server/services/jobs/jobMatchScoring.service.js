"use strict";

function scoreJobMatch(job, candidateSkills = [], candidateRole = "") {
  const skills = (candidateSkills || []).map((skill) => String(skill).toLowerCase().trim()).filter(Boolean);
  if (!skills.length) return { matchScore: null, matchPercentage: null, matchReasons: [], matchLevel: null };
  const targetRole = String(candidateRole || "").toLowerCase().trim();
  const jobText = `${job.title || ""} ${job.description || ""} ${job.category || ""}`.toLowerCase();
  const matched = skills.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(jobText);
  });
  const skillPoints = Math.round(Math.min(matched.length / Math.max(skills.length, 3), 1) * 60);
  const title = String(job.title || "").toLowerCase();
  let titlePoints = 5;
  if (targetRole && title.includes(targetRole)) titlePoints = 25;
  else if (targetRole && targetRole.split(/\s+/).some((word) => word.length > 3 && title.includes(word))) titlePoints = 15;
  const matchScore = Math.min(Math.max(skillPoints + titlePoints + 15, 20), 98);
  const matchReasons = matched.slice(0, 3).map((skill) => `Matches your verified skill: ${skill}`);
  if (titlePoints >= 20) matchReasons.unshift(`Title matches your target role: ${candidateRole}`);
  return { matchScore, matchPercentage: matchScore, matchReasons, matchLevel: matchScore >= 80 ? "Strong fit" : matchScore >= 60 ? "Moderate fit" : "Developing fit" };
}

module.exports = { scoreJobMatch };
