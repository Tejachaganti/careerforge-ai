"use strict";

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

      /*
       * ------------------------------------------------------
       * Insufficient match data
       * ------------------------------------------------------
       */

      if (!Number.isFinite(score)) {
        insufficientDataJobs.push({
          ...item,
        });

        return;
      }

      /*
       * ------------------------------------------------------
       * Eligibility filtering
       * ------------------------------------------------------
       */

      if (
        eligibility &&
        eligibility.eligible === false
      ) {
        excludedJobs.push({
          ...item,
        });

        return;
      }

      /*
       * ------------------------------------------------------
       * Eligible jobs
       * ------------------------------------------------------
       */

      rankedJobs.push({
        ...item,
      });
    });

    /*
     * ------------------------------------------------------
     * Rank eligible jobs
     * ------------------------------------------------------
     */

    rankedJobs.sort((a, b) => {

      /*
       * 1. Higher match score first
       */

      const scoreDifference =
        b.match.score -
        a.match.score;

      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      /*
       * 2. Prefer goal-aligned jobs
       */

      if (
        Boolean(b.match.goalAligned) !==
        Boolean(a.match.goalAligned)
      ) {
        return b.match.goalAligned
          ? 1
          : -1;
      }

      /*
       * 3. Prefer stronger recommendations
       */

      const recommendationWeight = {
        Apply: 3,
        Consider: 2,
        Review: 1,
      };

      const bWeight =
        recommendationWeight[
          b.eligibility?.recommendation
        ] || 0;

      const aWeight =
        recommendationWeight[
          a.eligibility?.recommendation
        ] || 0;

      return bWeight - aWeight;
    });

    /*
     * ------------------------------------------------------
     * Add ranking numbers
     * ------------------------------------------------------
     */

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