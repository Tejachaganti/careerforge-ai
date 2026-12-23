"use strict";

const { cleanText, SKILL_CATALOG } = require("./resumeParser.service");

const ACTION_VERBS = [
  "achieved", "built", "created", "delivered", "designed", "developed",
  "engineered", "implemented", "improved", "increased", "launched", "led",
  "managed", "mentored", "optimized", "orchestrated", "reduced", "scaled",
  "spearheaded", "transformed",
];

const STANDARD_TECH_SKILLS = [
  "javascript", "typescript", "react", "node", "express", "python", "mongodb",
  "sql", "postgresql", "aws", "docker", "kubernetes", "git", "rest", "graphql",
  "ci/cd", "html", "css", "tailwind", "next.js", "linux", "jest",
];

const ALL_TECH_SKILLS = [
  ...new Set([
    ...STANDARD_TECH_SKILLS,
    ...(SKILL_CATALOG ? Object.values(SKILL_CATALOG).flat() : []),
  ]),
];

const STOP_WORDS = new Set([
  "the", "and", "or", "to", "in", "for", "with", "a", "an", "as", "at", "by", "from",
  "on", "of", "about", "into", "through", "after", "over", "between", "out", "against",
  "during", "without", "before", "under", "around", "among", "will", "would", "shall",
  "should", "can", "could", "may", "might", "must", "have", "has", "had", "having",
  "do", "does", "did", "doing", "be", "is", "am", "are", "was", "were", "being", "been",
  "work", "working", "works", "worked", "team", "teams", "experience", "experienced",
  "experiences", "role", "roles", "candidate", "candidates", "applicant", "applicants",
  "job", "jobs", "responsibility", "responsibilities", "requirement", "requirements",
  "qualification", "qualifications", "required", "preferred", "plus", "ability",
  "abilities", "able", "strong", "skills", "skill", "skilled", "knowledge", "understanding",
  "year", "years", "including", "across", "within", "help", "helping", "drive", "driving",
  "lead", "leading", "ensure", "ensuring", "provide", "providing", "deliver", "delivering",
  "support", "supporting", "maintain", "maintaining", "build", "building", "create",
  "creating", "design", "designing", "develop", "developing", "manage", "managing",
  "management", "successful", "environment", "solutions", "complex", "high", "quality",
  "practices", "best", "demonstrated", "track", "record", "etc", "such", "part", "both",
  "looking", "seeking", "join", "joining", "equal", "opportunity", "employer", "status",
  "position", "company", "client", "business", "ideal", "level", "apply", "contact",
]);

function score(condition, value, fallbackPenalty = 35) {
  return condition ? value : Math.max(0, value - fallbackPenalty);
}

function findMissingKeywords(resumeLower, jobDescription, parsedData = null) {
  if (!jobDescription || !jobDescription.trim()) {
    // If no JD is provided, recommend high-value modern tech skills not yet present
    const existing = parsedData?.skills?.allSkills || [];
    return ALL_TECH_SKILLS.filter((skill) => !resumeLower.includes(skill) && !existing.includes(skill)).slice(0, 6);
  }

  const jdClean = cleanText(jobDescription).toLowerCase();
  const words = jdClean.match(/[a-z][a-z0-9+#./-]{2,}/g) || [];
  const frequency = new Map();
  words.forEach((w) => {
    if (!STOP_WORDS.has(w)) {
      frequency.set(w, (frequency.get(w) || 0) + 1);
    }
  });

  const candidates = [...frequency.entries()]
    .filter(([word, count]) => (count > 1 || ALL_TECH_SKILLS.includes(word)) && !STOP_WORDS.has(word))
    .map(([word]) => word);

  return [...new Set(candidates)]
    .filter((word) => !resumeLower.includes(word) && word.length > 2)
    .slice(0, 15);
}

function analyzeATS(resumeText, jobDescription = "", parsedData = null) {
  const text = cleanText(resumeText);
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);

  if (words.length < 40) {
    throw new Error("Resume text is too short for ATS analysis.");
  }

  const bullets = (text.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])/g) || []).length;
  const metrics = (text.match(/\b\d+(?:\.\d+)?%?\b/g) || []).length;
  const verbs = ACTION_VERBS.filter((verb) => new RegExp(`\\b${verb}`, "i").test(text));

  const detectedSkills = (parsedData?.skills?.allSkills && parsedData.skills.allSkills.length > 0)
    ? parsedData.skills.allSkills
    : ALL_TECH_SKILLS.filter((skill) => {
        const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`(?:^|[^a-z0-9+#.-])${escaped}(?:$|[^a-z0-9+#.-])`, "i").test(lower);
      });

  const estimatedYears = parsedData?.experience?.estimatedYears || 0;
  const projectCount = parsedData?.projects?.projectItems?.length || 0;
  const hasWorkHistory = Boolean(parsedData?.experience?.hasWorkHistory || /(?:experience|employment|work history|career)/i.test(lower));
  const hasProjects = Boolean(parsedData?.projects?.hasProjects || /(?:projects?|portfolio|github\.com)/i.test(lower));
  const hasEducation = Boolean(parsedData?.education?.hasEducation || /(?:education|university|college|bachelor|master|degree)/i.test(lower));
  const hasCerts = Boolean(parsedData?.certifications?.hasCertifications || (parsedData?.certifications?.count || 0) > 0);
  const hasAchievements = Boolean(parsedData?.achievements?.hasAchievements || (parsedData?.achievements?.count || 0) > 0);

  // Fair Fresher Handling: If candidate has 0 years of employment but strong projects / education,
  // do not penalize them with a harsh 40-point experience penalty. Give credit for practical project work.
  const isFresher = estimatedYears === 0 && (!hasWorkHistory || /fresher|graduate|student|intern\b/i.test(lower));
  const experienceScore = hasWorkHistory
    ? 85
    : (isFresher && hasProjects ? Math.min(85, 65 + projectCount * 6) : 45);

  const categoryScores = {
    formatting: score(bullets >= 3 && words.length >= 150 && words.length <= 1800, 85, 30),
    experience: experienceScore,
    projects: score(hasProjects, Math.min(100, 80 + projectCount * 4), 30),
    skills: Math.min(100, Math.max(30, 45 + detectedSkills.length * 5)),
    education: score(hasEducation, 82, 35),
    keywords: Math.min(100, Math.max(35, 40 + detectedSkills.length * 4)),
    readability: score(words.length >= 150 && words.length <= 1500 && !/\s{4,}/.test(text), 85, 25),
    actionVerbs: Math.min(100, Math.max(30, 35 + verbs.length * 5)),
    grammar: score(!/[!]{2,}|\b(?:i|me|my)\b/gi.test(text), 85, 20),
    achievements: Math.min(100, Math.max(25, 30 + metrics * 8 + (hasAchievements ? 12 : 0) + (hasCerts ? 10 : 0))),
  };

  const total = Object.values(categoryScores).reduce((sum, v) => sum + v, 0);
  const overallScore = Math.round(total / Object.keys(categoryScores).length);

  const strengths = [];
  if (categoryScores.skills >= 75) strengths.push(`Strong technical stack with ${detectedSkills.length} identified technologies.`);
  if (hasWorkHistory && categoryScores.experience >= 75) strengths.push("Structured professional experience with defined roles.");
  else if (isFresher && hasProjects) strengths.push("Demonstrated practical application through dedicated technical projects.");
  if (categoryScores.achievements >= 70) strengths.push("Quantified accomplishments with measurable metrics.");
  if (hasCerts) strengths.push("Verified industry certifications supporting technical competency.");
  if (categoryScores.actionVerbs >= 70) strengths.push(`Dynamic impact-driven bullet points utilizing ${verbs.length} action verbs.`);
  if (categoryScores.formatting >= 75) strengths.push("Clean ATS-compliant layout and bullet hierarchy.");
  if (strengths.length === 0) strengths.push("Solid foundational resume text structure.");

  const weaknesses = [];
  if (categoryScores.achievements < 70) weaknesses.push("Low metric density: add specific numbers, percentages, and performance results.");
  if (categoryScores.skills < 70) weaknesses.push("Limited technical skills keywords: expand technology stack.");
  if (categoryScores.actionVerbs < 70) weaknesses.push("Weak action verbs: start bullet points with power verbs like Built, Optimized, Spearheaded.");
  if (categoryScores.experience < 70) weaknesses.push("Experience section lacks structured role headers and timelines.");
  if (categoryScores.projects < 70) weaknesses.push("Add a dedicated Projects section showcasing live applications or GitHub repositories.");
  if (categoryScores.formatting < 70) weaknesses.push("Improve layout formatting with clear bullet points and balanced word count.");

  const missingKeywords = findMissingKeywords(lower, jobDescription, parsedData);
  const missingSkills = missingKeywords.filter((k) => ALL_TECH_SKILLS.includes(k));

  const improvementSuggestions = [
    ...weaknesses,
    metrics < 3 ? "Add at least 3 quantified outcomes (e.g. 'reduced latency by 35%', 'served 50k users')." : null,
    verbs.length < 4 ? "Start experience bullets with strong action verbs (e.g., 'Engineered', 'Orchestrated', 'Delivered')." : null,
    missingSkills.length > 0 ? `Incorporate relevant in-demand skills: ${missingSkills.slice(0, 4).join(", ")}.` : null,
  ].filter(Boolean);

  let matchRate = null;
  if (jobDescription && jobDescription.trim()) {
    const jdKeywords = (cleanText(jobDescription).toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || []);
    const uniqueJd = [...new Set(jdKeywords.filter((k) => ALL_TECH_SKILLS.includes(k)))];
    if (uniqueJd.length > 0) {
      const candidateSkillSet = new Set(detectedSkills.map((s) => s.toLowerCase()));
      const matched = uniqueJd.filter((k) => candidateSkillSet.has(k) || lower.includes(k));
      matchRate = Math.round((matched.length / uniqueJd.length) * 100);
    }
  }

  return {
    overallScore,
    categoryScores,
    strengths,
    weaknesses,
    missingKeywords,
    missingSkills,
    matchRate,
    improvementSuggestions,
  };
}

module.exports = { analyzeATS, findMissingKeywords, ALL_TECH_SKILLS };

