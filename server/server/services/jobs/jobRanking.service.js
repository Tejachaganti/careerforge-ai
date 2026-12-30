"use strict";

function buildExplainability(item = {}) {
  const job = item.job || {};
  const match = item.match || {};
  const analysis = item.analysis || {};
  const eligibility = item.eligibility || {};
  const matched = Array.isArray(match.matchedRequired) ? match.matchedRequired : [];
  const missing = Array.isArray(match.missingRequired) ? match.missingRequired : [];

  const whyRelevant = match.goalAligned
    ? `Matches target career direction (${match.role || job.title}).`
    : `Opening at ${job.company || "employer"} (${match.level || "evaluated"} fit).`;
  const whyGoodMatch =
    matched.length > 0
      ? `Matched core skills: ${matched.slice(0, 5).join(", ")}.`
      : "Location and experience compatibility evaluated from profile evidence.";
  const eligibilitySummary =
    eligibility.reason ||
    (eligibility.eligible === false ? "Explicit eligibility blocker detected." : "No stated eligibility blockers found.");

  const eligibilityReasons =
    Array.isArray(eligibility.failures) && eligibility.failures.length > 0
      ? eligibility.failures.map((f) => f.reason)
      : [eligibilitySummary];

  const requiredExperience =
    job.experienceRequirements ||
    (job.minExperienceYears != null ? `${job.minExperienceYears}+ years` : analysis.experienceLevel || "Not disclosed");
  const graduationYearRequirements =
    Array.isArray(job.graduationYearEligibility) && job.graduationYearEligibility.length > 0
      ? job.graduationYearEligibility.join(", ")
      : "Not specified";
  const degreeRequirements =
    job.educationRequirements ||
    (analysis.education && analysis.education !== "Not specified" ? analysis.education : "Not specified");

  let recommendedNextStep = "Review official listing and prepare tailored application.";
  if (eligibility.eligible === false) {
    recommendedNextStep = `Address blocker (${eligibility.status || "requirements"}) before applying.`;
  } else if (missing.length > 0) {
    recommendedNextStep = `Bridge missing skills (${missing.slice(0, 3).join(", ")}) or highlight adjacent proof in your cover letter.`;
  }

  return {
    whyRelevant,
    whyGoodMatch,
    skillMatchScore: match.skillMatchScore ?? match.score ?? null,
    eligibilityStatus: eligibility.eligibilityLabel || (eligibility.eligible ? "Eligible" : "Ineligible"),
    eligibilityReasons,
    missingRequirements: missing,
    requiredExperience,
    graduationYearRequirements,
    degreeRequirements,
    verifiedUrl: job.canonicalUrl || job.url || null,
    applicationAvailabilityStatus: job.applicationAvailabilityStatus || "Status Unconfirmed",
    eligibilitySummary,
    recommendedNextStep,
  };
}

class JobRankingService {
  rank(items = []) {
    if (!Array.isArray(items)) {
      throw new TypeError("items must be an array.");
    }

    const rankedJobs = [];
    const insufficientDataJobs = [];
    const excludedJobs = [];

    items.forEach((item) => {
      const score = item?.match?.score;
      const eligibility = item?.eligibility;
      const job = item?.job || {};

      // Exclude explicitly expired/withdrawn/closed jobs from active recommendations
      if (
        job.isExpired ||
        job.applicationAvailabilityStatus === "Expired/Withdrawn" ||
        job.applicationAvailabilityStatus === "Closed"
      ) {
        excludedJobs.push({
          ...item,
          explanation: buildExplainability(item),
        });
        return;
      }

      if (!Number.isFinite(score)) {
        insufficientDataJobs.push({
          ...item,
          explanation: buildExplainability(item),
        });
        return;
      }

      if (eligibility && eligibility.eligible === false) {
        excludedJobs.push({
          ...item,
          explanation: buildExplainability(item),
        });
        return;
      }

      rankedJobs.push({
        ...item,
        explanation: item.explanation || buildExplainability(item),
      });
    });

    rankedJobs.sort((a, b) => {
      const scoreDifference = b.match.score - a.match.score;
      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      if (Boolean(b.match.goalAligned) !== Boolean(a.match.goalAligned)) {
        return b.match.goalAligned ? 1 : -1;
      }

      const bOfficial = b.job?.sourceType === "official_ats" ? 1 : 0;
      const aOfficial = a.job?.sourceType === "official_ats" ? 1 : 0;
      if (bOfficial !== aOfficial) {
        return bOfficial - aOfficial;
      }

      const recommendationWeight = { Apply: 3, Consider: 2, Review: 1 };
      const bWeight = recommendationWeight[b.eligibility?.recommendation] || 0;
      const aWeight = recommendationWeight[a.eligibility?.recommendation] || 0;
      if (bWeight !== aWeight) return bWeight - aWeight;

      const bTime = new Date(b.job?.publishedAt || b.job?.created || 0).getTime();
      const aTime = new Date(a.job?.publishedAt || a.job?.created || 0).getTime();
      return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
    });

    const ranked =
      rankedJobs.map(
        (item, index) => ({
          rank:
            index + 1,

          ...item,
        })
      );

    /*
     * ------------------------------------------------------
     * Return unified ranking state
     * ------------------------------------------------------
     */

    return {
      rankedJobs:

        ranked,

      insufficientDataJobs:

        insufficientDataJobs,

      excludedJobs:

        excludedJobs,

      summary: {

        total:
          items.length,

        ranked:
          ranked.length,

        insufficientData:
          insufficientDataJobs.length,

        excluded:
          excludedJobs.length,

      },
    };
  }
}

module.exports = {
  JobRankingService,

  jobRankingService:
    new JobRankingService(),
};