"use strict";

const {
  jobSearchService,
} = require("../services/jobs/jobSearch.service");

const {
  jobFilterService,
} = require("../services/jobs/jobFilter.service");

const {
  jobAnalysisService,
} = require("../services/jobs/jobAnalysis.service");

const {
  jobMatchService,
} = require("../services/jobs/jobMatch.service");

const {
  jobRankingService,
} = require("../services/jobs/jobRanking.service");

const {
  jobEligibilityService,
} = require("../services/jobs/jobEligibility.service");

const {
  careerContextService,
} = require("../services/career/careerContext.service");

const {
  careerIntelligenceService,
} = require("../services/career/careerIntelligence.service");


const rankedJobs = async (req, res) => {
  try {
    const {
      q = "",
      location = "",
      page = 1,
      limit = 10,
      keywords,
      remoteOnly,
    } = req.query;

    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const normalizedLimit = Math.min(
      Math.max(Number(limit) || 10, 1),
      10
    );

    const careerContext =
      await careerContextService.getContext(
        userId
      );

    const careerEvidence =
      careerIntelligenceService.analyze(
        careerContext
      );

    const userTargetRole =
      careerContext?.targetRole ||
      careerContext?.careerGoal ||
      "developer";

    /*
     * ------------------------------------------------------
     * 2. Search Jobs
     * ------------------------------------------------------
     */

    const searchResult =
      await jobSearchService.search({
        query: q || userTargetRole,
        location,
        page,
        resultsPerPage:
          normalizedLimit,
      });


    /*
     * ------------------------------------------------------
     * 3. Filter Jobs
     * ------------------------------------------------------
     */

    const keywordList =
      typeof keywords === "string"
        ? keywords
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];


    const filteredJobs =
      jobFilterService.filter({
        jobs:
          searchResult.jobs,

        location,

        keywords:
          keywordList,

        remoteOnly:
          remoteOnly === "true",
      });


    /*
     * ------------------------------------------------------
     * 4. Analyze + Match
     * ------------------------------------------------------
     */

    const evaluatedJobs = [];


    for (const job of filteredJobs) {
      try {
        const analysis =
          await jobAnalysisService.analyze(
            job
          );

        const candidateLocation = careerContext.location || careerContext.profile?.location || "";
        const candidateExperience = careerContext.yearsOfExperience ?? careerContext.profile?.yearsOfExperience ?? null;
        const candidateGraduationYear = careerContext.graduationYear ?? careerContext.profile?.graduationYear ?? null;

        const match =
          jobMatchService.match({
            skills:
              careerContext.skills,

            careerGoal:
              careerContext.careerGoal,

            jobAnalysis:
              analysis,

            careerEvidence,

            candidateLocation,
            jobLocation: job.location,
            candidateExperience,
            candidateGraduationYear,
          });

        const eligibility = jobEligibilityService.evaluate({
          jobAnalysis: { ...analysis, location: job.location },
          match,
          candidateLocation,
          candidateExperience,
          candidateGraduationYear,
        });

        evaluatedJobs.push({
          job,
          analysis,
          match,
          eligibility,
        });

      } catch (error) {
        console.error(
          "JOB EVALUATION ERROR:",
          error
        );

        evaluatedJobs.push({
          job,
          analysis: null,

          match: {
            score: null,

            level:
              "Insufficient data",

            status:
              "analysis_failed",

            reason:
              "Job analysis could not be completed.",

            role:
              job.title || null,

            goalAligned:
              false,
          },
        });
      }
    }


    /*
     * ------------------------------------------------------
     * 5. Rank
     * ------------------------------------------------------
     */

    const ranking =
      jobRankingService.rank(
        evaluatedJobs
      );


    return res.status(200).json({
      query:
        searchResult.query,

      location:
        searchResult.location,

      page:
        searchResult.page,

      total:
        searchResult.total,

      filteredCount:
        filteredJobs.length,

      profile: {
        skills:
          careerContext.skills,

        careerGoal:
          careerContext.careerGoal,

        readiness:
          careerEvidence.readiness || null,
      },

      ...ranking,
    });

  } catch (error) {
    console.error(
      "RANKED JOB SEARCH ERROR:",
      error
    );

    return res.status(500).json({
      message:
        error?.message ||
        "Ranked job search failed.",
    });
  }
};


module.exports = {
  rankedJobs,
};
