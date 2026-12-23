"use strict";

const assert = require("assert");
const { jobMatchService } = require("./services/jobs/jobMatch.service");
const { jobRecommendationService } = require("./services/jobs/jobRecommendation.service");

const jobAnalysis = {
  role: "Software Engineer",
  requiredSkills: ["JavaScript", "React", "SQL"],
  preferredSkills: [],
  technologies: ["JavaScript", "React"],
  experienceLevel: "0-1 years",
};
const skills = ["JavaScript", "React"];
const careerEvidence = {
  readiness: { score: 68, level: "Developing", confidence: "medium", missingEvidence: ["interview"] },
  skillGaps: [
    { skill: "javascript", status: "STRONG", evidence: { performance: [{ source: "coding", score: 90, attempts: 3 }] } },
    { skill: "react", status: "INSUFFICIENT_EVIDENCE", evidence: { performance: [] } },
    { skill: "sql", status: "MISSING", evidence: { performance: [] } },
  ],
  performance: {
    coding: { topics: [{ topic: "javascript", score: 90, attempts: 3 }] },
    learning: { skills: [{ skill: "javascript", masteryScore: 85, progress: 90 }] },
  },
};

const declaredOnly = jobMatchService.match({ skills, careerGoal: "software engineer", jobAnalysis });
const verified = jobMatchService.match({ skills, careerGoal: "software engineer", jobAnalysis, careerEvidence });
assert.equal(verified.score, declaredOnly.score, "verified evidence must not replace the established match score");
assert.equal(verified.evidence.careerEvidence.verifiedStrengths[0].skill, "javascript");
assert.equal(verified.evidence.careerEvidence.declaredOnly[0].skill, "react");
assert.equal(verified.missingRequired[0], "sql");
assert.equal(verified.evidence.careerEvidence.readinessConcerns[0].type, "missing_evidence");

const verifiedWithoutDeclaration = jobMatchService.match({ skills: [], careerGoal: "software engineer", jobAnalysis, careerEvidence });
assert.notEqual(verifiedWithoutDeclaration.score, null, "verified skill evidence should support matching when a profile declaration is absent");
assert.ok(verifiedWithoutDeclaration.matchedRequired.includes("javascript"));

const recommendation = jobRecommendationService.recommend({ jobs: [{ match: verified, eligibility: { eligible: true, recommendation: "Consider" } }] });
assert.ok(recommendation.recommendations[0].recommendation.reason.includes("Verified evidence supports javascript"));
console.log("Job verified-evidence integration verification passed.");
