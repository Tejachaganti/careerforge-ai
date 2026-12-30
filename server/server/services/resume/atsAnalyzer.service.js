"use strict";

const { cleanText, SKILL_CATALOG, extractStructuredData } = require("./resumeParser.service");
const { classifySkillEvidence } = require("./resumeRag.service");
const { canonical: canonicalSkill } = require("../jobs/jobMatch.service");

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

function matchCatalogSkills(textSegment) {
  const lower = String(textSegment || "").toLowerCase();
  if (!lower) return [];
  const matched = [];
  const seenCanonicals = new Set();

  for (const skill of ALL_TECH_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-z0-9+#.-])${escaped}(?:$|[^a-z0-9+#.-])`, "i");
    if (regex.test(lower)) {
      const can = canonicalSkill(skill);
      if (!seenCanonicals.has(can)) {
        seenCanonicals.add(can);
        matched.push(skill);
      }
    }
  }
  return matched;
}

/**
 * Extracts structured requirements from a Job Description into required vs preferred
 * skills, experience years, education criteria, and responsibilities.
 */
function parseJobDescription(jobDescription = "") {
  const raw = cleanText(jobDescription);
  if (!raw) {
    return {
      hasJobDescription: false,
      targetRole: null,
      requiredSkills: [],
      preferredSkills: [],
      experienceRequirement: null,
      educationRequirement: null,
      responsibilities: [],
      technicalQualifications: [],
    };
  }

  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  let targetRole = null;
  if (lines[0] && lines[0].length <= 90 && !/[.!?]$/.test(lines[0])) {
    targetRole = lines[0].replace(/^(?:role|title|position)\s*:\s*/i, "").trim();
  }

  const requiredSegments = [];
  const preferredSegments = [];
  const responsibilityLines = [];
  let mode = "required";

  for (const line of lines) {
    if (/\b(?:preferred|nice\s+to\s+have|good\s+to\s+have|bonus|optional|plus)\b/i.test(line)) {
      mode = "preferred";
    } else if (/\b(?:required|must\s+have|minimum\s+qualifications|requirements?|basic\s+qualifications|tech\s+stack)\b/i.test(line)) {
      mode = "required";
    } else if (/\b(?:responsibilities|what\s+you(?:'ll|\s+will)\s+do|key\s+duties)\b/i.test(line)) {
      mode = "responsibilities";
      continue;
    }

    if (mode === "preferred") {
      preferredSegments.push(line);
    } else if (mode === "responsibilities") {
      if (line.length > 15) responsibilityLines.push(line.replace(/^[-•*\d.)\s]+/, "").trim());
      requiredSegments.push(line);
    } else {
      requiredSegments.push(line);
    }
  }

  const allSkills = matchCatalogSkills(raw);
  const reqFromSegments = matchCatalogSkills(requiredSegments.join("\n"));
  const prefFromSegments = matchCatalogSkills(preferredSegments.join("\n"));

  const reqCanonicals = new Set(reqFromSegments.map((s) => canonicalSkill(s)));
  const preferredSkills = prefFromSegments.filter((s) => !reqCanonicals.has(canonicalSkill(s)));
  const requiredSkills = reqFromSegments.length > 0 ? reqFromSegments : allSkills;

  const expMatch = raw.match(/(\d{1,2})\+?\s*(?:[-–to]+\s*(\d{1,2}))?\s*(?:years|yrs)\s*(?:of\s+)?(?:experience)?/i);
  const fresherMatch = /\b(?:fresher|entry[- ]level|new\s+grad|graduate|0[-–]1\s*years)\b/i.test(raw);
  let experienceRequirement = null;
  if (expMatch) {
    experienceRequirement = {
      minYears: Number(expMatch[1]),
      maxYears: expMatch[2] ? Number(expMatch[2]) : null,
      label: expMatch[0],
    };
  } else if (fresherMatch) {
    experienceRequirement = { minYears: 0, maxYears: 1, label: "Entry-level / Fresher (0-1 yrs)" };
  }

  const eduMatch = raw.match(/\b(?:bachelor(?:'?s)?|b\.?tech|b\.?e|master(?:'?s)?|m\.?tech|m\.?s|computer\s+science|software\s+engineering|related\s+field)\b/i);

  return {
    hasJobDescription: true,
    targetRole,
    requiredSkills,
    preferredSkills,
    experienceRequirement,
    educationRequirement: eduMatch ? eduMatch[0] : null,
    responsibilities: responsibilityLines.slice(0, 6),
    technicalQualifications: allSkills,
  };
}

function findMissingKeywords(resumeLower, jobDescription, parsedData = null) {
  const resumeSkills = parsedData?.skills?.allSkills || [];
  const resumeSkillCanonicals = new Set(resumeSkills.map((s) => canonicalSkill(s)));

  if (!jobDescription || !jobDescription.trim()) {
    return ALL_TECH_SKILLS.filter(
      (skill) => !resumeLower.includes(skill) && !resumeSkillCanonicals.has(canonicalSkill(skill))
    ).slice(0, 6);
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
    .filter((word) => {
      const can = canonicalSkill(word);
      return !resumeLower.includes(word) && !resumeSkillCanonicals.has(can) && word.length > 2;
    })
    .slice(0, 15);
}

function computeConfidence({ parsedData, parsedJd, skillEvidence, hasWorkHistory, hasProjects }) {
  let conf = 94;
  const factors = [];
  const diag = parsedData?.extractionDiagnostics || {};

  if (!parsedJd.hasJobDescription) {
    conf -= 24;
    factors.push("Target job description omitted; role-specific alignment is estimated.");
  }
  if (diag.isLowQualityExtraction) {
    conf -= 25;
    factors.push("Low extraction quality or sparse resume text reduced parsing reliability.");
  } else if ((diag.completenessPercent ?? 100) < 60) {
    conf -= 12;
    factors.push(`Resume structure completeness is ${diag.completenessPercent}% due to missing standard sections.`);
  }
  if (diag.emptySections?.length > 0 || diag.duplicateSections?.length > 0) {
    conf -= 10;
    factors.push("Empty or duplicate section headings caused mild parsing ambiguity.");
  }
  if (!hasWorkHistory && !hasProjects) {
    conf -= 12;
    factors.push("Neither structured work history nor projects were verified.");
  }
  const totalClassified = (skillEvidence?.counts?.demonstrated || 0)
    + (skillEvidence?.counts?.declaredOnly || 0)
    + (skillEvidence?.counts?.projectInferred || 0);
  if (totalClassified > 0 && (skillEvidence?.counts?.declaredOnly || 0) / totalClassified > 0.5) {
    conf -= 8;
    factors.push("More than half of listed skills appear only in the Skills section without supporting project or work evidence.");
  }

  const finalScore = Math.max(15, Math.min(96, Math.round(conf)));
  const level = finalScore >= 75 ? "High" : finalScore >= 50 ? "Moderate" : "Low";
  if (factors.length === 0) {
    factors.push("Complete structured resume sections and target job description verified against evidence.");
  }

  return { score: finalScore, level, factors };
}

function analyzeATS(resumeText, jobDescription = "", parsedDataInput = null) {
  const text = cleanText(resumeText);
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);

  if (words.length < 40) {
    throw new Error("Resume text is too short for ATS analysis.");
  }

  const parsedData = parsedDataInput || extractStructuredData(text);
  const parsedJd = parseJobDescription(jobDescription);
  const skillEvidence = classifySkillEvidence(parsedData, parsedJd);

  const bullets = (text.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])/g) || []).length;
  const metrics = (text.match(/\b\d+(?:\.\d+)?%|\$\s*\d+|\b\d+(?:\.\d+)?\b/g) || []).length;
  const verbs = ACTION_VERBS.filter((verb) => new RegExp(`\\b${verb}`, "i").test(text));

  const detectedSkills = (parsedData?.skills?.allSkills && parsedData.skills.allSkills.length > 0)
    ? parsedData.skills.allSkills
    : matchCatalogSkills(text);

  const estimatedYears = parsedData?.experience?.estimatedYears || 0;
  const projectCount = Math.max(
    parsedData?.projects?.projectItems?.length || 0,
    parsedData?.projects?.entries?.length || 0
  );
  const hasWorkHistory = Boolean(parsedData?.experience?.hasWorkHistory || /(?:experience|employment|work history|career|internship)/i.test(lower));
  const hasProjects = Boolean(parsedData?.projects?.hasProjects || /(?:projects?|portfolio|github\.com)/i.test(lower));
  const hasEducation = Boolean(parsedData?.education?.hasEducation || /(?:education|university|college|bachelor|master|degree)/i.test(lower));
  const hasCerts = Boolean(parsedData?.certifications?.hasCertifications || (parsedData?.certifications?.count || 0) > 0);
  const hasAchievements = Boolean(parsedData?.achievements?.hasAchievements || (parsedData?.achievements?.count || 0) > 0);
  const diag = parsedData?.extractionDiagnostics || {};

  // Fair Fresher Handling: zero-experience candidates with practical projects are not crushed by a harsh experience penalty
  const isFresher = estimatedYears === 0 && (!hasWorkHistory || /fresher|graduate|student|intern\b/i.test(lower));
  let experienceScore = hasWorkHistory
    ? 85
    : (isFresher && hasProjects ? Math.min(85, 65 + projectCount * 6) : 45);
  if (parsedJd.experienceRequirement && parsedJd.experienceRequirement.minYears > 0) {
    if (estimatedYears >= parsedJd.experienceRequirement.minYears) {
      experienceScore = Math.max(experienceScore, 90);
    } else if (!isFresher && estimatedYears > 0) {
      experienceScore = Math.max(45, Math.round((estimatedYears / parsedJd.experienceRequirement.minYears) * 85));
    }
  }

  // Canonical + Evidence-weighted Skill Alignment (prevents double-counting declared-only skills)
  const demonstratedCanonicals = new Set(
    [...skillEvidence.explicitlyDemonstrated, ...skillEvidence.inferredFromProjects].map((s) => s.canonical)
  );
  const declaredOnlyCanonicals = new Set(skillEvidence.declaredWithoutEvidence.map((s) => s.canonical));

  const scoreSkillListAgainstEvidence = (targetList) => {
    const matched = [];
    const missing = [];
    let weightedHits = 0;

    for (const skill of targetList) {
      const can = canonicalSkill(skill);
      if (demonstratedCanonicals.has(can)) {
        matched.push({ skill, strength: "demonstrated" });
        weightedHits += 1;
      } else if (declaredOnlyCanonicals.has(can)) {
        matched.push({ skill, strength: "declared_only" });
        weightedHits += 0.72;
      } else if (lower.includes(skill.toLowerCase())) {
        matched.push({ skill, strength: "context_match" });
        weightedHits += 0.8;
      } else {
        missing.push(skill);
      }
    }
    const pct = targetList.length > 0 ? Math.round((weightedHits / targetList.length) * 100) : null;
    return { matched, missing, pct };
  };

  const reqEval = parsedJd.hasJobDescription
    ? scoreSkillListAgainstEvidence(parsedJd.requiredSkills)
    : {
        matched: detectedSkills.map((skill) => ({
          skill,
          strength: demonstratedCanonicals.has(canonicalSkill(skill)) ? "demonstrated" : "declared_only",
        })),
        missing: [],
        pct: Math.min(100, Math.max(35, 42 + demonstratedCanonicals.size * 5 + declaredOnlyCanonicals.size * 2)),
      };

  const prefEval = parsedJd.hasJobDescription && parsedJd.preferredSkills.length > 0
    ? scoreSkillListAgainstEvidence(parsedJd.preferredSkills)
    : { matched: [], missing: [], pct: null };

  const missingKeywords = findMissingKeywords(lower, jobDescription, parsedData);
  const missingSkills = parsedJd.hasJobDescription
    ? [...new Set([...reqEval.missing, ...missingKeywords.filter((k) => ALL_TECH_SKILLS.includes(k))])]
    : missingKeywords.filter((k) => ALL_TECH_SKILLS.includes(k));

  let matchRate = null;
  if (parsedJd.hasJobDescription && (parsedJd.requiredSkills.length > 0 || parsedJd.preferredSkills.length > 0)) {
    const totalTargeted = parsedJd.requiredSkills.length + parsedJd.preferredSkills.length * 0.5;
    const achieved = reqEval.matched.reduce((s, m) => s + (m.strength === "demonstrated" ? 1 : 0.7), 0)
      + prefEval.matched.length * 0.5;
    matchRate = Math.min(100, Math.round((achieved / Math.max(1, totalTargeted)) * 100));
  }

  const structurePenalty = (diag.emptySections?.length || 0) * 8 + (diag.duplicateSections?.length || 0) * 8;
  const resumeStructureScore = Math.max(25, Math.min(100, (diag.completenessPercent ?? score(bullets >= 3, 85, 30)) - structurePenalty));
  const formattingParsingScore = Math.max(
    25,
    Math.min(100, score(bullets >= 3 && words.length >= 150 && words.length <= 1800 && !/\s{4,}/.test(text), 88, 25) - (diag.isLowQualityExtraction ? 20 : 0))
  );
  const educationScore = score(hasEducation, 84, 35);
  const projectScore = score(hasProjects, Math.min(100, 78 + projectCount * 4), 30);
  const keywordScore = parsedJd.hasJobDescription
    ? Math.max(30, reqEval.pct ?? 55)
    : Math.min(100, Math.max(35, 42 + detectedSkills.length * 4));
  const achievementScore = Math.min(100, Math.max(25, 30 + metrics * 7 + (verbs.length >= 4 ? 10 : 0) + (hasAchievements ? 12 : 0) + (hasCerts ? 10 : 0)));

  const criteriaBreakdown = [
    {
      key: "keywordRelevance",
      label: "Keyword Relevance",
      weight: 14,
      applicable: true,
      score: keywordScore,
      evidenceUsed: detectedSkills.slice(0, 8),
      explanation: parsedJd.hasJobDescription
        ? `Matched ${reqEval.matched.length} of ${parsedJd.requiredSkills.length || 1} JD keywords against resume evidence.`
        : `Evaluated general industry keyword coverage across ${detectedSkills.length} technical terms (no JD supplied).`,
    },
    {
      key: "requiredSkillAlignment",
      label: "Required Skill Alignment",
      weight: 16,
      applicable: true,
      score: reqEval.pct ?? keywordScore,
      evidenceUsed: reqEval.matched.slice(0, 6).map((m) => `${m.skill} (${m.strength})`),
      explanation: parsedJd.hasJobDescription
        ? `${reqEval.matched.length}/${parsedJd.requiredSkills.length} required skills matched; demonstrated skills weighted higher than list-only mentions.`
        : `${demonstratedCanonicals.size} skills backed by project/work evidence, ${declaredOnlyCanonicals.size} listed without evidence.`,
    },
    {
      key: "preferredSkillAlignment",
      label: "Preferred Skill Alignment",
      weight: 6,
      applicable: prefEval.pct !== null,
      score: prefEval.pct,
      evidenceUsed: prefEval.matched.slice(0, 5).map((m) => m.skill),
      explanation: prefEval.pct !== null
        ? `Matched ${prefEval.matched.length} of ${parsedJd.preferredSkills.length} preferred/nice-to-have skills.`
        : "Not applicable — the supplied job description did not specify separate preferred skills.",
    },
    {
      key: "experienceRelevance",
      label: "Experience Relevance",
      weight: 15,
      applicable: true,
      score: experienceScore,
      evidenceUsed: parsedData?.experience?.detectedRoles?.slice(0, 4) || [],
      explanation: hasWorkHistory
        ? `Detected structured experience (${estimatedYears} yr estimate) with ${parsedData?.experience?.highlights?.length || 0} bullet highlights.`
        : (isFresher && hasProjects ? "Entry-level/fresher profile credited fairly via technical projects." : "No formal work history detected."),
    },
    {
      key: "educationAlignment",
      label: "Education Alignment",
      weight: 8,
      applicable: true,
      score: educationScore,
      evidenceUsed: parsedData?.education?.degrees || [],
      explanation: hasEducation
        ? `Verified education credentials${parsedData?.education?.fieldOfStudy ? ` (${parsedData.education.fieldOfStudy})` : ""}.`
        : "No degree or academic institution section detected.",
    },
    {
      key: "projectRelevance",
      label: "Project Relevance",
      weight: 11,
      applicable: true,
      score: projectScore,
      evidenceUsed: (parsedData?.projects?.entries || []).map((e) => e.name).slice(0, 4),
      explanation: hasProjects
        ? `${projectCount} project item(s) identified for hands-on technical validation.`
        : "No dedicated projects section or build highlights detected.",
    },
    {
      key: "resumeStructure",
      label: "Resume Structure & Completeness",
      weight: 10,
      applicable: true,
      score: resumeStructureScore,
      evidenceUsed: diag.presentSections || [],
      explanation: `Section completeness ${diag.completenessPercent ?? resumeStructureScore}%; empty sections: ${diag.emptySections?.length || 0}, duplicate headings: ${diag.duplicateSections?.length || 0}.`,
    },
    {
      key: "formattingParsingQuality",
      label: "Formatting & Parsing Quality",
      weight: 10,
      applicable: true,
      score: formattingParsingScore,
      evidenceUsed: [`${words.length} words`, `${bullets} bullets`],
      explanation: `ATS readability and extraction check across ${words.length} words and ${bullets} formatted bullet lines.`,
    },
    {
      key: "achievementImpactQuality",
      label: "Achievement & Impact Quality",
      weight: 10,
      applicable: true,
      score: achievementScore,
      evidenceUsed: [`${metrics} numeric metrics`, `${verbs.length} action verbs`],
      explanation: `Measured ${metrics} quantitative indicators, ${verbs.length} strong action verbs, ${hasCerts ? "and verified certifications" : "and impact phrasing"}.`,
    },
  ];

  // Normalize weights across applicable criteria only (guarantees 0-100 scale without double-counting)
  const applicableCriteria = criteriaBreakdown.filter((c) => c.applicable && typeof c.score === "number");
  const totalApplicableWeight = applicableCriteria.reduce((sum, c) => sum + c.weight, 0) || 1;
  let overallScore = 0;
  for (const item of criteriaBreakdown) {
    if (item.applicable && typeof item.score === "number") {
      item.normalizedWeight = Number(((item.weight / totalApplicableWeight) * 100).toFixed(1));
      item.weightedContribution = Number(((item.score * item.weight) / totalApplicableWeight).toFixed(1));
      overallScore += item.weightedContribution;
    } else {
      item.normalizedWeight = 0;
      item.weightedContribution = 0;
    }
  }
  overallScore = Math.max(0, Math.min(100, Math.round(overallScore)));

  // Legacy-compatible 10-key categoryScores for downstream dashboards & tests
  const categoryScores = {
    formatting: formattingParsingScore,
    experience: experienceScore,
    projects: projectScore,
    skills: reqEval.pct ?? keywordScore,
    education: educationScore,
    keywords: keywordScore,
    readability: formattingParsingScore,
    actionVerbs: Math.min(100, Math.max(30, 35 + verbs.length * 5)),
    grammar: score(!/[!]{2,}|\b(?:i|me|my)\b/gi.test(text), 85, 20),
    achievements: achievementScore,
  };

  const strengths = [];
  if (skillEvidence.explicitlyDemonstrated.length >= 3) {
    strengths.push(`Verified hands-on usage for ${skillEvidence.explicitlyDemonstrated.length} skills in experience/projects.`);
  } else if (categoryScores.skills >= 75) {
    strengths.push(`Strong technical stack with ${detectedSkills.length} identified technologies.`);
  }
  if (hasWorkHistory && categoryScores.experience >= 75) strengths.push("Structured professional experience with defined roles.");
  else if (isFresher && hasProjects) strengths.push("Demonstrated practical application through dedicated technical projects.");
  if (categoryScores.achievements >= 70) strengths.push("Quantified accomplishments with measurable metrics.");
  if (hasCerts) strengths.push("Verified industry certifications supporting technical competency.");
  if (categoryScores.actionVerbs >= 70) strengths.push(`Dynamic impact-driven bullet points utilizing ${verbs.length} action verbs.`);
  if (categoryScores.formatting >= 75) strengths.push("Clean ATS-compliant layout and bullet hierarchy.");
  if (strengths.length === 0) strengths.push("Solid foundational resume text structure.");

  const weaknesses = [];
  if (categoryScores.achievements < 70) weaknesses.push("Low metric density: add specific numbers, percentages, or measurable outcomes where you actually achieved them.");
  if (skillEvidence.declaredWithoutEvidence.length > 0 && skillEvidence.explicitlyDemonstrated.length < skillEvidence.declaredWithoutEvidence.length) {
    weaknesses.push(`Several skills (${skillEvidence.declaredWithoutEvidence.slice(0, 4).map((s) => s.skill).join(", ")}) are listed without supporting work or project evidence.`);
  } else if (categoryScores.skills < 70) {
    weaknesses.push("Limited technical skills keywords: expand role-relevant technology coverage.");
  }
  if (categoryScores.actionVerbs < 70) weaknesses.push("Weak action verbs: start bullet points with strong verbs like Built, Engineered, or Optimized.");
  if (categoryScores.experience < 70) weaknesses.push("Experience section lacks structured role headers and timelines.");
  if (categoryScores.projects < 70) weaknesses.push("Projects section lacks structured project titles, stacks, or live links.");
  if (categoryScores.formatting < 70) weaknesses.push("Improve layout formatting with clear bullet points and balanced word count.");
  if (diag.emptySections?.length > 0) weaknesses.push(`Empty section(s) found (${diag.emptySections.join(", ")}); add content or remove blank headers.`);

  const improvementSuggestions = [
    ...weaknesses,
    metrics < 3 ? "Consider adding 2–3 verified quantitative outcomes (latency, scale, reliability, or adoption) to your existing project or role bullets." : null,
    verbs.length < 4 ? "Start experience bullets with strong action verbs (e.g., 'Engineered', 'Orchestrated', 'Delivered')." : null,
    missingSkills.length > 0 ? `If you have hands-on experience with them, incorporate missing role skills: ${missingSkills.slice(0, 4).join(", ")}.` : null,
  ].filter(Boolean);

  const confidence = computeConfidence({ parsedData, parsedJd, skillEvidence, hasWorkHistory, hasProjects });

  const jdComparison = parsedJd.hasJobDescription ? {
    targetRole: parsedJd.targetRole,
    overallFitRate: matchRate,
    matchedRequired: reqEval.matched.map((m) => m.skill),
    missingRequired: reqEval.missing,
    matchedPreferred: prefEval.matched.map((m) => m.skill),
    missingPreferred: prefEval.missing,
    experienceAlignment: parsedJd.experienceRequirement
      ? `${parsedJd.experienceRequirement.label} vs candidate ~${estimatedYears} yr(s)`
      : "No explicit years requirement stated in JD",
    educationAlignment: parsedJd.educationRequirement
      ? `${parsedJd.educationRequirement} vs candidate ${(parsedData?.education?.degrees || []).join(", ") || "unverified"}`
      : "No explicit degree requirement stated in JD",
    responsibilities: parsedJd.responsibilities,
  } : null;

  return {
    overallScore,
    scoreLabel: "Estimated ATS Compatibility Score",
    categoryScores,
    criteriaBreakdown,
    confidence,
    skillEvidence,
    parsedJobDescription: parsedJd,
    jdComparison,
    strengths,
    weaknesses,
    missingKeywords,
    missingSkills,
    matchRate,
    improvementSuggestions,
  };
}

module.exports = {
  analyzeATS,
  findMissingKeywords,
  parseJobDescription,
  ALL_TECH_SKILLS,
  ACTION_VERBS,
};

