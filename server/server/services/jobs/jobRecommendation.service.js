"use strict";

function recommendationWeight(recommendation) {
  const weights = {
    Apply: 4,
    Consider: 3,
    Review: 2,
    Skip: 0,
  };

  return (
    weights[recommendation] ?? 0
  );
}

function buildReason(job) {
  const reasons = [];

  const match = job.match || {};
  const eligibility = job.eligibility || {};

  if (match.goalAligned) {
    reasons.push(
      "The role aligns with your career goal."
    );
  }

  if (
    match.roleAlignment?.level ===
    "Exact"
  ) {
    reasons.push(
      "The job title is an exact career-goal match."
    );
  } else if (
    match.roleAlignment?.level ===
    "Strong"
  ) {
    reasons.push(
      "The role has strong alignment with your target role."
    );
  }

  if (
    match.seniorityFit?.suitable
  ) {
    reasons.push(
      "No seniority conflict was detected."
    );
  }

  if (
    Array.isArray(
      match.matchedRequired
    ) &&
    match.matchedRequired.length
  ) {
    reasons.push(
      `You match ${match.matchedRequired.length} required skill(s).`
    );
  }

  if (
    Array.isArray(
      match.missingRequired
    ) &&
    match.missingRequired.length
  ) {
    reasons.push(
      `You are missing ${match.missingRequired.length} required skill(s).`
    );
  }

  const verifiedStrengths =
    match.evidence?.careerEvidence?.verifiedStrengths || [];

  if (verifiedStrengths.length) {
    reasons.push(
      `Verified evidence supports ${verifiedStrengths.map((item) => item.skill).join(", ")}.`
    );
  }

  if (
    (match.evidence?.careerEvidence?.readinessConcerns || []).length
  ) {
    reasons.push(
      "Career readiness evidence should be reviewed before applying."
    );
  }

  if (
    eligibility.recommendation ===
    "Apply"
  ) {
    reasons.push(
      "The overall match is strong enough to prioritize this job."
    );
  }

  if (
    eligibility.recommendation ===
    "Consider"
  ) {
    reasons.push(
      "The job is worth considering despite some skill gaps."
    );
  }

  if (
    eligibility.recommendation ===
    "Review"
  ) {
    reasons.push(
      "The job is eligible but the current match is relatively weak."
    );
  }

  return reasons.length
    ? reasons.join(" ")
    : eligibility.reason ||
        "No strong recommendation signal was detected.";
}

class JobRecommendationService {

  recommend({
    jobs = [],
    maxRecommendations = 10,
  } = {}) {

    if (!Array.isArray(jobs)) {
      throw new TypeError(
        "jobs must be an array."
      );
    }

    const eligibleJobs =
      jobs.filter(
        (job) =>
          job?.eligibility?.eligible === true
      );

    const recommendations =
      eligibleJobs
        .map((job) => {

          const score =
            Number(
              job.match?.score
            );

          const recommendation =
            job.eligibility
              ?.recommendation ||
            "Review";

          const priority =
            recommendationWeight(
              recommendation
            );

          return {
            ...job,

            recommendation: {
              priority,

              label:
                recommendation,

              score:
                Number.isFinite(score)
                  ? score
                  : null,

              reason:
                buildReason(job),
            },
          };
        })
        .sort((a, b) => {

          const priorityDifference =
            b.recommendation.priority -
            a.recommendation.priority;

          if (
            priorityDifference !== 0
          ) {
            return priorityDifference;
          }

          const scoreA =
            Number.isFinite(
              a.recommendation.score
            )
              ? a.recommendation.score
              : -1;

          const scoreB =
            Number.isFinite(
              b.recommendation.score
            )
              ? b.recommendation.score
              : -1;

          return scoreB - scoreA;
        })
        .slice(
          0,
          Math.max(
            Number(maxRecommendations) || 10,
            1
          )
        )
        .map(
          (job, index) => ({
            ...job,

            recommendation: {
              ...job.recommendation,

              rank:
                index + 1,
            },
          })
        );

    return {
      recommendations,

      summary: {
        eligible:
          eligibleJobs.length,

        recommended:
          recommendations.length,

        apply:
          recommendations.filter(
            (job) =>
              job.recommendation.label ===
              "Apply"
          ).length,

        consider:
          recommendations.filter(
            (job) =>
              job.recommendation.label ===
              "Consider"
          ).length,

        review:
          recommendations.filter(
            (job) =>
              job.recommendation.label ===
              "Review"
          ).length,
      },
    };
  }
}

module.exports = {
  JobRecommendationService,

  jobRecommendationService:
    new JobRecommendationService(),
};
