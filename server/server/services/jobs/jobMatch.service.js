"use strict";

const { matchesIndiaGeographicCompat } = require("./providers/jobHtmlParser");

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function uniqueStrings(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return [
    ...new Set(
      values
        .map(normalize)
        .filter(Boolean)
    ),
  ];
}

const SKILL_ALIASES = {
  js: "javascript",
  "vanilla js": "javascript",
  es6: "javascript",
  ts: "typescript",
  py: "python",
  python3: "python",
  reactjs: "react",
  "react.js": "react",
  "next.js": "nextjs",
  next: "nextjs",
  node: "node.js",
  nodejs: "node.js",
  "express.js": "express",
  mongo: "mongodb",
  nosql: "mongodb",
  postgres: "postgresql",
  psql: "postgresql",
  ml: "machine learning",
  ai: "artificial intelligence",
  api: "apis",
  rest: "apis",
  "rest api": "apis",
  "restful api": "apis",
  "restful apis": "apis",
  aws: "cloud",
  "amazon web services": "cloud",
  gcp: "cloud",
  azure: "cloud",
  k8s: "kubernetes",
  docker: "docker",
  git: "git",
  github: "git",
};

function canonical(value) {
  const normalized = normalize(value);

  return (
    SKILL_ALIASES[normalized] ||
    normalized
  );
}

function matches(userSkill, requiredSkill) {
  return (
    canonical(userSkill) ===
    canonical(requiredSkill)
  );
}

function buildEvidenceSummary({ skills = [], jobAnalysis = {}, careerEvidence = null }) {
  const requiredSkills = uniqueStrings(jobAnalysis.requiredSkills);
  const declared = uniqueStrings(skills);
  const skillGaps = Array.isArray(careerEvidence?.skillGaps) ? careerEvidence.skillGaps : [];
  const codingTopics = Array.isArray(careerEvidence?.performance?.coding?.topics) ? careerEvidence.performance.coding.topics : [];
  const learningSkills = Array.isArray(careerEvidence?.performance?.learning?.skills) ? careerEvidence.performance.learning.skills : [];
  const verifiedStrengths = [], declaredOnly = [], weakEvidence = [], insufficientEvidence = [];

  for (const skill of requiredSkills) {
    const declaredSkill = declared.some((candidateSkill) => matches(candidateSkill, skill));
    const gap = skillGaps.find((item) => matches(item.skill, skill));
    const coding = codingTopics.find((item) => matches(item.topic, skill));
    const learning = learningSkills.find((item) => matches(item.skill, skill));
    const sources = [];
    if (Number.isFinite(coding?.score)) sources.push({ source: "coding", score: coding.score, attempts: coding.attempts });
    if (Number.isFinite(learning?.masteryScore)) sources.push({ source: "learning", score: learning.masteryScore, progress: learning.progress });
    if (Array.isArray(gap?.evidence?.performance)) sources.push(...gap.evidence.performance);
    const scores = sources.map((item) => Number(item.score)).filter(Number.isFinite);
    const score = scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : null;
    const status = gap?.status || (declaredSkill ? "INSUFFICIENT_EVIDENCE" : "MISSING");
    const item = { skill, declared: declaredSkill, status, score, sources };
    if (status === "STRONG" || (score != null && score >= 70)) verifiedStrengths.push(item);
    else if (status === "WEAK" || (score != null && score < 50)) weakEvidence.push(item);
    else if (declaredSkill && !sources.length) declaredOnly.push(item);
    else if (status === "INSUFFICIENT_EVIDENCE" || (declaredSkill && score == null)) insufficientEvidence.push(item);
  }

  const readiness = careerEvidence?.readiness || null;
  const readinessConcerns = [];
  if (readiness?.score != null && readiness.score < 50) readinessConcerns.push({ type: "career_readiness", score: readiness.score, reason: readiness.reason || "Career readiness is still developing." });
  if (Array.isArray(readiness?.missingEvidence) && readiness.missingEvidence.length) readinessConcerns.push({ type: "missing_evidence", areas: readiness.missingEvidence });
  return { verifiedStrengths, declaredOnly, weakEvidence, insufficientEvidence, readiness: readiness ? { score: readiness.score, level: readiness.level, confidence: readiness.confidence } : null, readinessConcerns, sources: ["career_intelligence", "coding_performance", "learning_progress", "skill_gap"] };
}

function roleAlignmentScore(careerGoal, jobRole, targetRoles = []) {
  const role = normalize(jobRole);
  const candidateTargets = Array.from(
    new Set(
      [careerGoal, ...(Array.isArray(targetRoles) ? targetRoles : [])]
        .map(normalize)
        .filter(Boolean)
    )
  );

  if (candidateTargets.length === 0 || !role) {
    return {
      score: 0,
      level: "Unknown",
      aligned: false,
    };
  }

  for (const goal of candidateTargets) {
    if (role === goal) {
      return { score: 15, level: "Exact", aligned: true };
    }
    if (role.includes(goal) || goal.includes(role)) {
      return { score: 12, level: "Strong", aligned: true };
    }
  }

  const TECH_CORE_ALIASES = [
    "software engineer",
    "software developer",
    "software development engineer",
    "sde",
    "graduate engineer trainee",
    "associate software engineer",
    "junior developer",
    "full stack developer",
    "full stack engineer",
    "fullstack",
    "frontend developer",
    "frontend engineer",
    "front-end engineer",
    "web developer",
    "backend developer",
    "backend engineer",
    "back-end engineer",
    "application engineer",
    "qa engineer",
    "quality assurance engineer",
    "sdet",
    "test engineer",
    "automation tester",
    "automation engineer",
    "python developer",
    "python engineer",
    "java developer",
    "java engineer",
    "ai engineer",
    "ml engineer",
    "machine learning engineer",
    "data scientist",
    "member of technical staff",
    "mts",
    "technical services engineer",
    "associate tse",
    "devops engineer",
    "platform engineer",
    "systems engineer",
    "database reliability engineer",
  ];

  const aliases = {
    "software engineer": TECH_CORE_ALIASES,
    "software developer": TECH_CORE_ALIASES,
    "graduate engineer trainee": TECH_CORE_ALIASES,
    "associate software engineer": TECH_CORE_ALIASES,
    "junior developer": TECH_CORE_ALIASES,
    "full stack developer": [
      ...TECH_CORE_ALIASES.filter((x) => /software|full|front|back|web|sde|python|java|application/.test(x)),
    ],
    "frontend developer": ["frontend engineer", "front-end engineer", "software engineer", "react developer", "web developer", "ui developer", "full stack"],
    "backend developer": ["backend engineer", "back-end engineer", "software engineer", "python developer", "java developer", "node developer", "application engineer", "sde", "full stack"],
    "python developer": ["python engineer", "backend developer", "backend engineer", "software engineer", "ai engineer", "ml engineer", "machine learning engineer", "data engineer", "qa"],
    "java developer": ["java engineer", "backend engineer", "backend developer", "software engineer", "sde", "application engineer", "qa"],
    "qa engineer": ["quality assurance", "sdet", "test engineer", "automation tester", "automation engineer", "software engineer", "qa"],
    "ai engineer": ["machine learning engineer", "ml engineer", "ai/ml", "ai developer", "data scientist", "deep learning engineer", "software engineer"],
    "ai/ml engineer": ["ai engineer", "machine learning engineer", "ml engineer", "data scientist", "deep learning engineer", "software engineer"],
    "data analyst": ["business analyst", "data scientist", "bi analyst", "analytics engineer"],
  };

  for (const goal of candidateTargets) {
    const aliasList = aliases[goal] || (TECH_CORE_ALIASES.some((t) => goal.includes(t) || t.includes(goal)) ? TECH_CORE_ALIASES : []);
    if (aliasList.some((alias) => role.includes(alias))) {
      return {
        score: 10,
        level: "Related",
        aligned: true,
      };
    }
  }

  return {
    score: 0,
    level: "Low",
    aligned: false,
  };
}

function seniorityFit(
  careerGoal,
  jobRole,
  experienceLevel
) {
  const text = normalize(
    `${jobRole} ${experienceLevel}`
  );

  const seniorTerms = [
    "senior",
    "sr ",
    "principal",
    "lead",
    "staff",
    "architect",
    "director",
    "manager",
    "head",
  ];

  const entryTerms = [
    "entry",
    "junior",
    "jr ",
    "graduate",
    "fresher",
    "trainee",
    "associate",
    "intern",
  ];

  const isSenior =
    seniorTerms.some(
      (term) =>
        text.includes(term)
    );

  const isEntry =
    entryTerms.some(
      (term) =>
        text.includes(term)
    );

  const engineerLevelMatch =
    text.match(
      /\b(?:software\s+)?engineer\s+(i{1,4}|iv)\b/i
    );

  if (engineerLevelMatch) {
    const level =
      engineerLevelMatch[1].toLowerCase();

    if (level === "i") {
      return {
        score: 10,
        level: "Entry",
        suitable: true,
      };
    }

    if (level === "ii") {
      return {
        score: 8,
        level: "Junior / Mid",
        suitable: true,
      };
    }

    if (
      level === "iii" ||
      level === "iv"
    ) {
      return {
        score: 4,
        level: "Mid / Senior",
        suitable: true,
      };
    }
  }

  if (isSenior) {
    return {
      score: 0,
      level: "Senior",
      suitable: false,
    };
  }

  if (isEntry) {
    return {
      score: 10,
      level: "Entry",
      suitable: true,
    };
  }

  const rangeMatch =
    text.match(
      /(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i
    );

  const plusMatch =
    text.match(
      /(\d+(?:\.\d+)?)\s*\+\s*(?:years?|yrs?)/i
    );

  const singleYearMatch =
    text.match(
      /(\d+(?:\.\d+)?)\s*(?:years?|yrs?)\b/i
    );

  if (rangeMatch) {
    const minimumYears =
      Number(rangeMatch[1]);

    const maximumYears =
      Number(rangeMatch[2]);

    if (
      minimumYears <= 1 &&
      maximumYears <= 2
    ) {
      return {
        score: 10,
        level: "Entry / Junior",
        suitable: true,
      };
    }

    if (
      minimumYears <= 2 &&
      maximumYears <= 4
    ) {
      return {
        score: 6,
        level: "Mid",
        suitable: true,
      };
    }

    if (minimumYears >= 4) {
      return {
        score: 0,
        level: "Senior",
        suitable: false,
      };
    }

    return {
      score: 4,
      level: "Mid",
      suitable: true,
    };
  }

  if (plusMatch) {
    const minimumYears =
      Number(plusMatch[1]);

    if (minimumYears <= 1) {
      return {
        score: 10,
        level: "Entry",
        suitable: true,
      };
    }

    if (minimumYears <= 2) {
      return {
        score: 6,
        level: "Junior / Mid",
        suitable: true,
      };
    }

    if (minimumYears <= 4) {
      return {
        score: 3,
        level: "Mid",
        suitable: true,
      };
    }

    return {
      score: 0,
      level: "Senior",
      suitable: false,
    };
  }

  if (singleYearMatch) {
    const years =
      Number(singleYearMatch[1]);

    if (years <= 1) {
      return {
        score: 10,
        level: "Entry",
        suitable: true,
      };
    }

    if (years <= 2) {
      return {
        score: 6,
        level: "Junior",
        suitable: true,
      };
    }

    if (years <= 4) {
      return {
        score: 3,
        level: "Mid",
        suitable: true,
      };
    }

    return {
      score: 0,
      level: "Senior",
      suitable: false,
    };
  }

  return {
    score: 6,
    level: "Standard",
    suitable: true,
  };
}

function locationFit(candidateLoc = "", jobLoc = "", jobAnalysis = {}) {
  const normCandidate = normalize(candidateLoc);
  const rawJobLoc = jobLoc || jobAnalysis.location || "";
  const normJob = normalize(typeof rawJobLoc === "object" ? rawJobLoc.display_name : rawJobLoc);

  const isRemote =
    Boolean(jobAnalysis.isRemote) ||
    Boolean(jobAnalysis.remote) ||
    normJob.includes("remote") ||
    normCandidate.includes("remote");

  // 1. Remote role: 100% location fit (25 / 25)
  if (isRemote) {
    return {
      score: 25,
      level: "Remote Aligned",
      aligned: true,
      reason: "Role is remote-friendly and compatible with candidate location.",
    };
  }

  // 2. Unspecified candidate or job location: neutral baseline (20 / 25 = 80%)
  if (!normCandidate || !normJob || normJob === "location unspecified") {
    return {
      score: 20,
      level: "Flexible",
      aligned: true,
      reason: "Location flexibility assumed as location is unconstrained.",
    };
  }

  // 3. Exact or token overlap match (e.g. "Bangalore" in "Bangalore, Karnataka")
  const candidateTokens = normCandidate.split(/[,\s]+/).filter((t) => t.length > 2);
  const jobTokens = normJob.split(/[,\s]+/).filter((t) => t.length > 2);

  const tokenMatch =
    candidateTokens.some((t) => normJob.includes(t)) ||
    jobTokens.some((t) => normCandidate.includes(t));

  if (normCandidate === normJob || tokenMatch || matchesIndiaGeographicCompat(normCandidate, normJob)) {
    return {
      score: 25,
      level: "Local Match",
      aligned: true,
      reason: `Direct geographic match (${candidateLoc || rawJobLoc}).`,
    };
  }

  // 4. On-site role in divergent location
  return {
    score: 5,
    level: "Divergent",
    aligned: false,
    reason: `On-site role in ${rawJobLoc || "target city"} differs from candidate location (${candidateLoc}).`,
  };
}

class JobMatchService {
  match({
    skills = [],
    careerGoal = null,
    targetRoles = [],
    jobAnalysis = {},
    careerEvidence = null,
    candidateLocation = "",
    candidatePreferredLocations = [],
    jobLocation = "",
    candidateExperience = null,
    candidateEducation = "",
    candidateGraduationYear = null,
  } = {}) {
    const evidenceSummary =
      buildEvidenceSummary({
        skills,
        jobAnalysis,
        careerEvidence,
      });

    /* Verified skills supplement declared profile skills. */
    const userSkills =
      uniqueStrings([
        ...skills,
        ...evidenceSummary.verifiedStrengths.map(
          (item) => item.skill
        ),
      ]);

    const requiredSkills =
      uniqueStrings(
        jobAnalysis.requiredSkills
      );

    const preferredSkills =
      uniqueStrings(
        jobAnalysis.preferredSkills
      );

    const technologies =
      uniqueStrings(
        jobAnalysis.technologies
      );

    /* Insufficient user evidence */
    if (!userSkills.length) {
      return {
        score: null,
        level: "Insufficient data",
        status: "insufficient_user_profile",
        reason: "No user skills are available for calculating a personalized job match.",
        role: jobAnalysis.role || null,
        goalAligned: false,
        matchedRequired: [],
        missingRequired: requiredSkills,
        matchedPreferred: [],
        matchedTechnologies: [],
        analyzedJobSkills: [
          ...requiredSkills,
          ...preferredSkills,
          ...technologies,
        ],
        criteria: {
          skills: { weight: "50%", score: 0, points: 0 },
          experience: { weight: "10%", score: 0, points: 0 },
          title: { weight: "15%", score: 0, points: 0 },
          location: { weight: "25%", score: 0, points: 0 },
        },
        evidence: {
          source: "job_analysis",
          userSkillsAnalyzed: 0,
          requiredSkillsAnalyzed: requiredSkills.length,
          preferredSkillsAnalyzed: preferredSkills.length,
          technologiesAnalyzed: technologies.length,
          careerEvidence: evidenceSummary,
        },
      };
    }

    /* Insufficient job evidence */
    const hasJobEvidence =
      requiredSkills.length > 0 ||
      preferredSkills.length > 0 ||
      technologies.length > 0;

    if (!hasJobEvidence) {
      return {
        score: null,
        level: "Insufficient data",
        status: "insufficient_job_analysis",
        reason: "The job description does not contain enough structured skill or technology information for reliable matching.",
        role: jobAnalysis.role || null,
        goalAligned: false,
        matchedRequired: [],
        missingRequired: [],
        matchedPreferred: [],
        matchedTechnologies: [],
        analyzedJobSkills: [],
        criteria: {
          skills: { weight: "50%", score: 0, points: 0 },
          experience: { weight: "10%", score: 0, points: 0 },
          title: { weight: "15%", score: 0, points: 0 },
          location: { weight: "25%", score: 0, points: 0 },
        },
        evidence: {
          source: "job_analysis",
          userSkillsAnalyzed: userSkills.length,
          requiredSkillsAnalyzed: 0,
          preferredSkillsAnalyzed: 0,
          technologiesAnalyzed: 0,
          careerEvidence: evidenceSummary,
        },
      };
    }

    /* Required skills */
    const matchedRequired =
      requiredSkills.filter(
        (skill) =>
          userSkills.some(
            (userSkill) =>
              matches(
                userSkill,
                skill
              )
          )
      );

    const missingRequired =
      requiredSkills.filter(
        (skill) =>
          !matchedRequired.includes(
            skill
          )
      );

    /* Preferred skills */
    const matchedPreferred =
      preferredSkills.filter(
        (skill) =>
          userSkills.some(
            (userSkill) =>
              matches(
                userSkill,
                skill
              )
          )
      );

    /* Technologies */
    const matchedTechnologies =
      technologies.filter(
        (technology) =>
          userSkills.some(
            (userSkill) =>
              matches(
                userSkill,
                technology
              )
          )
      );

    /*
     * ------------------------------------------------------
     * Canonical 4-Factor Match Score
     *
     * 1. Skills match           = 50%
     * 2. Seniority/Experience   = 10%
     * 3. Role/Title alignment   = 15%
     * 4. Location compatibility = 25%
     * ------------------------------------------------------
     */

    let skillsScore = 0;
    if (requiredSkills.length > 0) {
      skillsScore = (matchedRequired.length / requiredSkills.length) * 50;
    } else {
      const allJobSkills = [
        ...requiredSkills,
        ...preferredSkills,
        ...technologies,
      ];
      if (allJobSkills.length > 0) {
        const matchedCount = allJobSkills.filter((skill) =>
          userSkills.some((userSkill) => matches(userSkill, skill))
        ).length;
        skillsScore = (matchedCount / allJobSkills.length) * 50;
      }
    }

    const jobTitleOrRole = jobAnalysis.role || jobAnalysis.title || "";
    const roleFit = roleAlignmentScore(
      careerGoal,
      jobTitleOrRole,
      targetRoles
    );
    const roleScore = Math.min(15, roleFit.score);

    let seniority = seniorityFit(
      careerGoal,
      jobTitleOrRole,
      jobAnalysis.experienceLevel
    );

    if (
      candidateExperience !== null &&
      candidateExperience !== undefined &&
      Number.isFinite(Number(candidateExperience))
    ) {
      const years = Number(candidateExperience);
      const minRequired = Number.isFinite(Number(jobAnalysis.minExperienceYears)) && jobAnalysis.minExperienceYears !== null
        ? Number(jobAnalysis.minExperienceYears)
        : seniority.level === "Senior"
        ? 5
        : seniority.level === "Mid / Senior"
        ? 3
        : 0;
      if (years >= minRequired) {
        seniority = { score: 10, level: seniority.level || "Experience Aligned", suitable: true };
      } else {
        seniority = { score: Math.max(0, Math.round((years / Math.max(minRequired, 1)) * 10)), level: seniority.level, suitable: false };
      }
    }
    const seniorityScore = Math.min(10, seniority.score);

    const locCandidates = Array.from(
      new Set(
        [candidateLocation, ...(Array.isArray(candidatePreferredLocations) ? candidatePreferredLocations : [])]
          .map((l) => String(l || "").trim())
          .filter(Boolean)
      )
    );
    let locFit = locationFit(
      locCandidates[0] || "",
      jobLocation || jobAnalysis.location,
      jobAnalysis
    );
    for (const altLoc of locCandidates.slice(1)) {
      if (locFit.aligned) break;
      const altFit = locationFit(altLoc, jobLocation || jobAnalysis.location, jobAnalysis);
      if (altFit.score > locFit.score) {
        locFit = altFit;
      }
    }
    const locScore = Math.min(25, locFit.score);

    const rawTotal = skillsScore + seniorityScore + roleScore + locScore;
    const score = Math.round(Math.min(100, rawTotal));
    const skillMatchScore = Math.round((skillsScore / 50) * 100);

    // Explicit education & graduation-year traceability
    const jobEdu = String(jobAnalysis.education || jobAnalysis.educationRequirements || "").trim();
    const candEduNorm = normalize(candidateEducation);
    const candHasBachelors = /\b(b\.?\s?tech|b\.?\s?e\.?|bachelor|bca|bsc|b\.sc)\b/i.test(candEduNorm);
    const candHasMasters = /\b(m\.?\s?tech|m\.?\s?e\.?|master|mca|msc|m\.sc|mba)\b/i.test(candEduNorm);
    const eduMatched =
      !jobEdu ||
      /^not specified$/i.test(jobEdu) ||
      !candidateEducation ||
      (candHasBachelors && /\b(bachelor|b\.?\s?tech|b\.?\s?e|degree|computer science)\b/i.test(jobEdu)) ||
      (candHasMasters && /\b(master|m\.?\s?tech|mca|m\.s|mba|degree|bachelor)\b/i.test(jobEdu)) ||
      candEduNorm.includes(normalize(jobEdu));

    const jobGradYears = Array.isArray(jobAnalysis.graduationYearEligibility)
      ? jobAnalysis.graduationYearEligibility
      : [];
    const gradYearMatches =
      jobGradYears.length === 0 ||
      !candidateGraduationYear ||
      jobGradYears.includes(Number(candidateGraduationYear));

    let level = "Low";
    if (score >= 80) {
      level = "Strong";
    } else if (score >= 65) {
      level = "Good";
    } else if (score >= 45) {
      level = "Developing";
    }

    const evidenceStrengthScore =
      (userSkills.length >= 3 ? 40 : 15) +
      (requiredSkills.length >= 2 ? 30 : 10) +
      (evidenceSummary.verifiedStrengths.length > 0 ? 30 : 0);

    return {
      score,
      skillMatchScore,
      overallSuitabilityScore: score,
      evidenceConfidence: {
        score: evidenceStrengthScore,
        level: evidenceStrengthScore >= 75 ? "High" : evidenceStrengthScore >= 45 ? "Moderate" : "Low",
        verifiedSkillsCount: evidenceSummary.verifiedStrengths.length,
        declaredSkillsCount: Array.isArray(skills) ? skills.length : 0,
      },
      educationMatch: {
        aligned: eduMatched,
        required: jobEdu || "Not specified",
        candidate: candidateEducation || "Not recorded",
      },
      graduationYearMatch: {
        aligned: gradYearMatches,
        requiredYears: jobGradYears,
        candidateYear: candidateGraduationYear || null,
      },
      level,
      status: "calculated",
      role: jobTitleOrRole || null,
      goalAligned: roleFit.aligned,
      roleAligned: roleFit.aligned,
      roleAlignment: roleFit,
      seniorityFit: seniority,
      locationFit: locFit,
      criteria: {
        skills: {
          weight: "50%",
          score: Math.round((skillsScore / 50) * 100),
          points: Math.round(skillsScore),
        },
        experience: {
          weight: "10%",
          score: Math.round((seniorityScore / 10) * 100),
          points: Math.round(seniorityScore),
        },
        title: {
          weight: "15%",
          score: Math.round((roleScore / 15) * 100),
          points: Math.round(roleScore),
        },
        location: {
          weight: "25%",
          score: Math.round((locScore / 25) * 100),
          points: Math.round(locScore),
        },
      },
      matchedRequired,
      missingRequired,
      matchedPreferred,
      matchedTechnologies,
      analyzedJobSkills: [
        ...requiredSkills,
        ...preferredSkills,
        ...technologies,
      ],
      evidence: {
        source: "job_analysis",
        userSkillsAnalyzed: userSkills.length,
        requiredSkillsAnalyzed: requiredSkills.length,
        preferredSkillsAnalyzed: preferredSkills.length,
        technologiesAnalyzed: technologies.length,
        careerEvidence: evidenceSummary,
      },
    };
  }
}

module.exports = {
  JobMatchService,
  buildEvidenceSummary,
  locationFit,
  canonical,
  matches,
  SKILL_ALIASES,
  jobMatchService: new JobMatchService(),
};
