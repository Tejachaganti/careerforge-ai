"use strict";

const { matchesIndiaGeographicCompat } = require("./providers/jobHtmlParser");

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function evaluate({
  jobAnalysis = {},
  match = {},
  candidateLocation = "",
  candidatePreferredLocations = [],
  candidateExperience = null,
  candidateEducation = "",
  candidateGraduationYear = null,
} = {}) {
  /*
   * ------------------------------------------------------
   * Insufficient job evidence
   * ------------------------------------------------------
   */
  if (match.status === "insufficient_job_analysis") {
    return {
      eligible: false,
      status: "insufficient_data",
      recommendation: "Skip",
      reason:
        "The job description does not contain enough structured information for a reliable eligibility decision.",
      score: match.score ?? null,
      checks: [
        { check: "Role Alignment", passed: false, note: "Insufficient job data" },
        { check: "Core Technical Prerequisites", passed: false, note: "Insufficient job data" },
        { check: "Seniority & Experience Baseline", passed: false, note: "Insufficient job data" },
        { check: "Location & Remote Compatibility", passed: false, note: "Insufficient job data" },
      ],
      failures: [
        {
          type: "insufficient_data",
          reason: "The job description does not contain enough structured information.",
        },
      ],
    };
  }

  /*
   * ------------------------------------------------------
   * Insufficient candidate evidence
   * ------------------------------------------------------
   */
  if (match.status === "insufficient_user_profile") {
    return {
      eligible: false,
      status: "insufficient_candidate_data",
      recommendation: "Complete profile",
      reason:
        "More candidate profile information is required before determining eligibility.",
      score: match.score ?? null,
      checks: [
        { check: "Role Alignment", passed: false, note: "Candidate profile incomplete" },
        { check: "Core Technical Prerequisites", passed: false, note: "No user skills recorded" },
        { check: "Seniority & Experience Baseline", passed: false, note: "Experience unrecorded" },
        { check: "Location & Remote Compatibility", passed: true, note: "Pending profile location" },
      ],
      failures: [
        {
          type: "insufficient_candidate_data",
          reason: "More candidate profile information is required before determining eligibility.",
        },
      ],
    };
  }

  const failures = [];
  const checks = [];

  /*
   * ------------------------------------------------------
   * 1. Role alignment check
   * ------------------------------------------------------
   */
  const roleAligned =
    match.roleAlignment
      ? match.roleAlignment.aligned !== false
      : true;

  if (
    !roleAligned &&
    normalize(match.role) &&
    normalize(match.role) !== normalize("not specified")
  ) {
    const reason = `The role "${match.role}" does not align sufficiently with the candidate's career goal.`;
    failures.push({ type: "role_mismatch", reason });
    checks.push({ check: "Role Alignment", passed: false, note: reason });
  } else {
    checks.push({
      check: "Role Alignment",
      passed: true,
      note: match.roleAlignment?.level
        ? `${match.roleAlignment.level} fit with career direction`
        : "Aligned with career direction",
    });
  }

  /*
   * ------------------------------------------------------
   * 2. Core Mandatory Skills check
   * ------------------------------------------------------
   */
  const requiredSkills = Array.isArray(jobAnalysis.requiredSkills)
    ? jobAnalysis.requiredSkills
    : [];
  const matchedRequired = Array.isArray(match.matchedRequired)
    ? match.matchedRequired
    : Array.isArray(match.matchedSkills)
    ? match.matchedSkills
    : [];

  const mandatorySkills = Array.isArray(jobAnalysis.mandatorySkills)
    ? jobAnalysis.mandatorySkills
    : [];

  let mandatorySkillFailed = false;
  let mandatorySkillReason = "";

  if (mandatorySkills.length > 0) {
    const missingMandatory = mandatorySkills.filter(
      (ms) => !matchedRequired.some((m) => normalize(m) === normalize(ms))
    );
    if (missingMandatory.length > 0) {
      mandatorySkillFailed = true;
      mandatorySkillReason = `Missing mandatory prerequisite skill(s): ${missingMandatory.join(", ")}.`;
    }
  } else if (requiredSkills.length > 0 && matchedRequired.length === 0) {
    mandatorySkillFailed = true;
    mandatorySkillReason = `Candidate possesses none of the required core technical skills (${requiredSkills.slice(0, 3).join(", ")}).`;
  }

  if (mandatorySkillFailed) {
    failures.push({ type: "missing_mandatory_skills", reason: mandatorySkillReason });
    checks.push({ check: "Core Technical Prerequisites", passed: false, note: mandatorySkillReason });
  } else {
    const countNote =
      requiredSkills.length > 0
        ? `${matchedRequired.length} of ${requiredSkills.length} required skills matched`
        : "Technical stack compatible";
    checks.push({ check: "Core Technical Prerequisites", passed: true, note: countNote });
  }

  /*
   * ------------------------------------------------------
   * 3. Seniority & Experience baseline check
   * ------------------------------------------------------
   */
  let seniorityFailed = false;
  let seniorityReason = "";

  if (match.seniorityFit && match.seniorityFit.suitable === false) {
    seniorityFailed = true;
    seniorityReason = buildSeniorityReason(jobAnalysis, match);
  } else if (
    candidateExperience != null &&
    Number.isFinite(Number(candidateExperience)) &&
    jobAnalysis.minExperienceYears != null &&
    Number.isFinite(Number(jobAnalysis.minExperienceYears)) &&
    Number(candidateExperience) < Number(jobAnalysis.minExperienceYears)
  ) {
    seniorityFailed = true;
    seniorityReason = `Role requires at least ${jobAnalysis.minExperienceYears} years of experience (candidate has ${candidateExperience} years).`;
  }

  if (seniorityFailed) {
    failures.push({ type: "seniority_mismatch", reason: seniorityReason });
    checks.push({ check: "Seniority & Experience Baseline", passed: false, note: seniorityReason });
  } else {
    const statedMinYears =
      jobAnalysis.minExperienceYears != null && Number.isFinite(Number(jobAnalysis.minExperienceYears))
        ? Number(jobAnalysis.minExperienceYears)
        : null;
    if (statedMinYears !== null) {
      checks.push({
        check: "Seniority & Experience Baseline",
        passed: true,
        note: match.seniorityFit?.level
          ? `${match.seniorityFit.level} fit verified`
          : `Experience requirement (${statedMinYears}+ yrs) satisfied`,
      });
    } else {
      checks.push({
        check: "Seniority & Experience Baseline",
        passed: true,
        note: "Experience requirement not explicitly stated by employer — verify on official portal",
      });
    }
  }

  /*
   * ------------------------------------------------------
   * 4. Location & Remote compatibility check
   * ------------------------------------------------------
   */
  const candLocList = Array.from(
    new Set(
      [candidateLocation, ...(Array.isArray(candidatePreferredLocations) ? candidatePreferredLocations : [])]
        .map((v) => normalize(v))
        .filter(Boolean)
    )
  );
  const candidateLoc = candLocList[0] || "";
  const rawJobLoc = jobAnalysis.location || "";
  const jobLoc = normalize(
    typeof rawJobLoc === "object" ? rawJobLoc.display_name : rawJobLoc
  );
  const isRemote =
    Boolean(jobAnalysis.isRemote) ||
    Boolean(jobAnalysis.remote) ||
    jobLoc.includes("remote") ||
    candLocList.some((c) => c.includes("remote"));

  let locationFailed = false;
  let locationReason = "";

  const anyCandLocMatchesJob =
    candLocList.length === 0 ||
    candLocList.some((cLoc) => {
      const cTok = cLoc.split(/[,\s]+/).filter((t) => t.length > 2);
      const jTok = jobLoc.split(/[,\s]+/).filter((t) => t.length > 2);
      return (
        cTok.some((t) => jobLoc.includes(t)) ||
        jTok.some((t) => cLoc.includes(t)) ||
        matchesIndiaGeographicCompat(cLoc, jobLoc)
      );
    });

  if (!isRemote && candLocList.length > 0 && jobLoc && jobLoc !== "location unspecified") {
    if (!anyCandLocMatchesJob) {
      locationFailed = true;
      locationReason = `On-site role requires physical presence in ${rawJobLoc || "specified location"}, conflicting with candidate locations (${candLocList.join(", ")}).`;
    }
  } else if (match.locationFit && match.locationFit.aligned === false && !anyCandLocMatchesJob) {
    locationFailed = true;
    locationReason =
      match.locationFit.reason ||
      `On-site location (${rawJobLoc}) conflicts with candidate location (${candidateLocation}).`;
  }

  if (locationFailed) {
    failures.push({ type: "location_mismatch", reason: locationReason });
    checks.push({ check: "Location & Remote Compatibility", passed: false, note: locationReason });
  } else {
    checks.push({
      check: "Location & Remote Compatibility",
      passed: true,
      note: isRemote
        ? "Remote work authorized"
        : candidateLoc
        ? "Geographic match confirmed"
        : "Location flexible",
    });
  }

  /*
   * ------------------------------------------------------
   * 5. Graduation Year Eligibility Check (only when explicitly published)
   * ------------------------------------------------------
   */
  const jobGradYears = Array.isArray(jobAnalysis.graduationYearEligibility)
    ? jobAnalysis.graduationYearEligibility
    : [];
  const candGradNum =
    candidateGraduationYear !== null && candidateGraduationYear !== undefined && candidateGraduationYear !== ""
      ? Number(candidateGraduationYear)
      : null;

  if (jobGradYears.length > 0) {
    if (Number.isInteger(candGradNum)) {
      if (!jobGradYears.includes(candGradNum)) {
        const gradReason = `Role specifies graduation batch ${jobGradYears.join("/")} (candidate graduation year: ${candGradNum}).`;
        failures.push({ type: "graduation_year_mismatch", reason: gradReason });
        checks.push({ check: "Graduation Year Eligibility", passed: false, note: gradReason });
      } else {
        checks.push({
          check: "Graduation Year Eligibility",
          passed: true,
          note: `Candidate batch ${candGradNum} meets batch criteria (${jobGradYears.join("/")})`,
        });
      }
    } else {
      checks.push({
        check: "Graduation Year Eligibility",
        passed: true,
        note: `Batch requirement stated (${jobGradYears.join("/")}); confirm candidate graduation year`,
      });
    }
  }

  // 6. Explicit Degree Compatibility Check (only reject when employer states an incompatible degree)
  const jobEduText = String(jobAnalysis.education || jobAnalysis.educationRequirements || "").trim();
  const candEduText = normalize(candidateEducation || "");
  if (jobEduText && !/^not specified$/i.test(jobEduText) && candEduText) {
    const requiresSpecializedNonEng =
      /\b(?:chartered accountant|ca\s+(?:pass[\s-]?out|qualified|fresher|final|inter)|mbbs|ph\.?\s?d)\b/i.test(jobEduText) &&
      !/\b(?:chartered accountant|ca|mbbs|phd)\b/i.test(candEduText);
    const requiresMasterOnly =
      /\b(?:master'?s|m\.?\s?tech|mca|mba)\b/i.test(jobEduText) &&
      !/\b(?:bachelor|b\.?\s?tech|b\.?\s?e|or\s+bachelor|or\s+equivalent)\b/i.test(jobEduText) &&
      /\b(?:b\.?\s?tech|b\.?\s?e|bachelor|bca)\b/i.test(candEduText) &&
      !/\b(?:master|m\.?\s?tech|mca|mba)\b/i.test(candEduText);

    if (requiresSpecializedNonEng || requiresMasterOnly) {
      const degReason = `Role specifies ${jobEduText} qualification (candidate degree: ${candidateEducation}).`;
      failures.push({ type: "degree_mismatch", reason: degReason });
      checks.push({ check: "Degree Qualification", passed: false, note: degReason });
    } else {
      checks.push({
        check: "Degree Qualification",
        passed: true,
        note: `Candidate degree (${candidateEducation}) meets stated qualification (${jobEduText})`,
      });
    }
  }

  /*
   * ------------------------------------------------------
   * Multi-failure & Single-failure Resolution
   * ------------------------------------------------------
   */
  const score = Number.isFinite(Number(match.score))
    ? Number(match.score)
    : null;

  if (failures.length > 1) {
    return {
      eligible: false,
      status: "multiple_eligibility_failures",
      eligibilityLabel: "Does not meet stated requirements",
      recommendation: "Skip",
      reason: failures.map((f) => f.reason).join(" | "),
      score,
      checks,
      failures,
    };
  }

  if (failures.length === 1) {
    return {
      eligible: false,
      status: failures[0].type,
      eligibilityLabel: "Does not meet stated requirements",
      recommendation: "Skip",
      reason: failures[0].reason,
      score,
      checks,
      failures,
    };
  }

  /*
   * ------------------------------------------------------
   * Fully Eligible: Recommendation calibrated to score
   * ------------------------------------------------------
   */
  if (score != null && score >= 80) {
    return {
      eligible: true,
      status: "eligible",
      eligibilityLabel: "Meets stated requirements",
      recommendation: "Apply",
      reason:
        "Strong fit across technical skills, seniority, title, and location with no eligibility blockers.",
      score,
      checks,
      failures: [],
    };
  }

  if (score != null && score >= 65) {
    return {
      eligible: true,
      status: "eligible",
      eligibilityLabel: "Likely eligible",
      recommendation: "Apply",
      reason:
        "Good alignment with role requirements and no major eligibility conflicts detected.",
      score,
      checks,
      failures: [],
    };
  }

  if (score != null && score >= 45) {
    return {
      eligible: true,
      status: "eligible",
      eligibilityLabel: "Potentially eligible — clarification needed",
      recommendation: "Consider",
      reason:
        "Candidate is eligible for the role, but some skill gaps should be addressed before applying.",
      score,
      checks,
      failures: [],
    };
  }

  return {
    eligible: true,
    status: "eligible_low_match",
    eligibilityLabel: "Potentially eligible — clarification needed",
    recommendation: "Review",
    reason:
      "The role is not blocked by eligibility rules, but the current skill match is low.",
    score,
    checks,
    failures: [],
  };
}

function buildSeniorityReason(jobAnalysis, match) {
  const experience = String(jobAnalysis.experienceLevel || "").trim();

  if (
    experience &&
    experience.toLowerCase() !== "not specified"
  ) {
    return `The role requires ${experience}, which does not match the candidate's current seniority profile.`;
  }

  if (match.seniorityFit?.level) {
    return `The role appears to be ${match.seniorityFit.level.toLowerCase()} level and is not currently suitable for the candidate.`;
  }

  return "The role's seniority level is not suitable for the candidate.";
}

class JobEligibilityService {
  evaluate(input) {
    return evaluate(input);
  }
}

module.exports = {
  JobEligibilityService,
  jobEligibilityService: new JobEligibilityService(),
};