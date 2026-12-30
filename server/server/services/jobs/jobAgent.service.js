"use strict";

const {
  jobSearchService,
} = require("./jobSearch.service");

const {
  jobAnalysisService,
} = require("./jobAnalysis.service");

const {
  jobMatchService,
} = require("./jobMatch.service");

const {
  jobRankingService,
} = require("./jobRanking.service");

const {
  careerContextService,
} = require("../career/careerContext.service");

const {
  careerIntelligenceService,
} = require("../career/careerIntelligence.service");

const {
  jobEligibilityService,
} = require("./jobEligibility.service");

const {
  jobRecommendationService,
} = require("./jobRecommendation.service");
const { basicAnalysis } = require("./jobNormalization.service");

class JobAgentService {
  constructor({
    searchService = jobSearchService,
    analysisService = jobAnalysisService,
    matchService = jobMatchService,
    eligibilityService = jobEligibilityService,
    rankingService = jobRankingService,
    careerContext = careerContextService,
    careerIntelligence = careerIntelligenceService,
    recommendationService = jobRecommendationService,
  } = {}) {
    this.searchService = searchService;
    this.analysisService = analysisService;
    this.matchService = matchService;
    this.eligibilityService = eligibilityService;
    this.rankingService = rankingService;
    this.careerContext = careerContext;
    this.careerIntelligence = careerIntelligence;
    this.recommendationService = recommendationService;
  }

  /**
   * Search, analyze, match and rank jobs
   * for the current user.
   */
  async findJobs({
    userId,
    query,
    location,
    country,
    page = 1,
    resultsPerPage = 10,
    analysisBudgetMs = 8000,
    analysisConcurrency = 3,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const totalStart = Date.now();

    /*
     * ------------------------------------------------------
     * 1. Candidate career context
     * ------------------------------------------------------
     */
    const ctxStart = Date.now();
    const context = await this.careerContext.getContext(userId);
    const careerEvidence = this.careerIntelligence.analyze(context);
    const careerContextMs = Date.now() - ctxStart;

    /*
     * ------------------------------------------------------
     * 2. Search jobs (includes normalization + dedupe metrics)
     * ------------------------------------------------------
     */
    const searchStart = Date.now();
    const search = await this.searchService.search({
      query: query || context.careerGoal || "software engineer",
      location: location || "",
      country: country || "",
      page,
      resultsPerPage,
    });
    const searchTotalMs = Date.now() - searchStart;

    /*
     * ------------------------------------------------------
     * 3. Analyze + match each job with bounded concurrency,
     *    time budget, and immediate fallback short-circuit
     * ------------------------------------------------------
     */
    const analysisStart = Date.now();
    const budgetDeadline = analysisStart + Math.max(100, Number(analysisBudgetMs) || 8000);
    const jobsList = Array.isArray(search.jobs) ? search.jobs : [];
    const analyzedJobs = new Array(jobsList.length);
    let aiShortCircuitReason = null;

    const TERMINAL_FALLBACK_CODES = new Set([
      "AI_CREDITS_EXHAUSTED",
      "AI_DAILY_QUOTA_EXHAUSTED",
      "AI_RATE_LIMITED",
      "AI_PROVIDER_UNAVAILABLE",
      "AI_PROVIDER_ERROR",
      "AI_TIMEOUT",
      "AI_AUTH_FAILED",
      "AI_FORBIDDEN",
      "AI_MODEL_NOT_FOUND",
    ]);

    const candidateLocation = context?.profile?.location || context?.location || "";
    const candidateExperience = context?.profile?.yearsOfExperience ?? context?.yearsOfExperience ?? null;
    const candidateGraduationYear = context?.profile?.graduationYear ?? context?.graduationYear ?? null;

    const evaluateWithFallback = (job, providerCode = null, message = "") => {
      const fallbackAnalysis = basicAnalysis(job);
      const fallbackMatch = this.matchService.match({
        skills: context.skills,
        careerGoal: context.careerGoal,
        jobAnalysis: fallbackAnalysis,
        careerEvidence,
        candidateLocation,
        jobLocation: job.location,
        candidateExperience,
        candidateGraduationYear,
      });
      return {
        job,
        analysis: fallbackAnalysis,
        match: {
          ...fallbackMatch,
          status: "fallback_match",
          analysisUnavailable: true,
          ...(providerCode ? { providerCode } : {}),
        },
        eligibility: this.eligibilityService.evaluate({
          jobAnalysis: { ...fallbackAnalysis, location: job.location },
          match: fallbackMatch,
          candidateLocation,
          candidateExperience,
          candidateGraduationYear,
        }),
        ...(providerCode ? { analysisError: { code: providerCode, message } } : {}),
      };
    };

    const analyzeOne = async (job, index) => {
      const remainingMs = budgetDeadline - Date.now();
      if (aiShortCircuitReason || remainingMs <= 150) {
        if (!aiShortCircuitReason && remainingMs <= 150) {
          aiShortCircuitReason = { code: "AI_TIMEOUT", message: "AI analysis time budget reached; deterministic matching used for remaining jobs." };
        }
        analyzedJobs[index] = evaluateWithFallback(
          job,
          aiShortCircuitReason.code,
          aiShortCircuitReason.message
        );
        return;
      }

      let timer = null;
      try {
        const analysis = await Promise.race([
          this.analysisService.analyze(job, { timeoutMs: remainingMs }),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error("AI ranking step exceeded time budget.");
              err.code = "AI_TIMEOUT";
              reject(err);
            }, remainingMs);
            timer.unref?.();
          }),
        ]);

        if (analysis?.analysisMode === "basic_match" && analysis?.providerCode) {
          if (TERMINAL_FALLBACK_CODES.has(analysis.providerCode)) {
            aiShortCircuitReason = {
              code: analysis.providerCode,
              message: analysis.providerMessage || "AI analysis unavailable; using deterministic matching.",
            };
          }
          analyzedJobs[index] = evaluateWithFallback(
            job,
            analysis.providerCode,
            analysis.providerMessage || "AI analysis unavailable; basic keyword match applied."
          );
          return;
        }

        const match = this.matchService.match({
          skills: context.skills,
          careerGoal: context.careerGoal,
          jobAnalysis: analysis,
          careerEvidence,
          candidateLocation,
          jobLocation: job.location,
          candidateExperience,
          candidateGraduationYear,
        });
        const eligibility = this.eligibilityService.evaluate({
          jobAnalysis: { ...analysis, location: job.location },
          match,
          candidateLocation,
          candidateExperience,
          candidateGraduationYear,
        });
        analyzedJobs[index] = {
          job,
          analysis,
          match,
          eligibility,
        };
      } catch (error) {
        const providerCode = error?.code;
        if (TERMINAL_FALLBACK_CODES.has(providerCode)) {
          aiShortCircuitReason = { code: providerCode, message: error.message };
          analyzedJobs[index] = evaluateWithFallback(job, providerCode, error.message);
        } else {
          analyzedJobs[index] = {
            job,
            analysis: null,
            match: {
              score: null,
              level: "Insufficient data",
              status: "INSUFFICIENT_JOB_DATA",
              reason: error.message,
            },
            eligibility: {
              eligible: false,
              status: "INSUFFICIENT_JOB_DATA",
              recommendation: "Review",
              reason: "The job posting does not contain enough information for analysis.",
              score: null,
            },
          };
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    const batchSize = Math.max(1, Math.min(5, Number(analysisConcurrency) || 3));
    for (let offset = 0; offset < jobsList.length; offset += batchSize) {
      const slice = jobsList.slice(offset, offset + batchSize);
      await Promise.all(slice.map((job, idx) => analyzeOne(job, offset + idx)));
    }
    const analysisAndMatchingMs = Date.now() - analysisStart;

    /*
     * ------------------------------------------------------
     * 4. Rank jobs
     * ------------------------------------------------------
     */
    const rankStart = Date.now();
    const ranking = this.rankingService.rank(analyzedJobs);
    const recommendation = this.recommendationService.recommend({
      jobs: ranking.rankedJobs,
    });
    const rankingMs = Date.now() - rankStart;

    /*
     * ------------------------------------------------------
     * 5. Return unified Job Agent state
     * ------------------------------------------------------
     */
    const externalSearchMs = search.metrics?.fetchMs ?? searchTotalMs;
    const normalizationAndDedupMs = search.metrics?.normalizeAndDeduplicateMs ?? 0;

    return {
      agent: "job",
      version: "1.0",
      userId: String(userId),
      targetRole: context.careerGoal || null,
      search: {
        query: search.query,
        location: search.location,
        country: search.country || "in",
        page: search.page,
        total: search.total,
        resultsReturned: jobsList.length,
        isCached: Boolean(search.isCached),
      },
      candidate: {
        skills: context.skills,
        careerGoal: context.careerGoal,
        profileCompleteness: context.completeness,
        readiness: careerEvidence.readiness || null,
      },
      jobs: ranking.rankedJobs,
      insufficientDataJobs: ranking.insufficientDataJobs,
      excludedJobs: ranking.excludedJobs,
      summary: ranking.summary,
      recommendations: recommendation.recommendations,
      recommendationSummary: recommendation.summary,
      timingMs: {
        careerContextMs,
        externalSearchMs,
        normalizationAndDedupMs,
        matchingAndAnalysisMs: analysisAndMatchingMs,
        rankingMs,
        totalMs: Date.now() - totalStart,
      },
      generatedAt: new Date().toISOString(),
      analysisAvailability: analyzedJobs.some((item) => item?.analysisError)
        ? {
            available: false,
            code: analyzedJobs.find((item) => item?.analysisError).analysisError.code,
            message:
              "AI analysis is temporarily unavailable or timed out; deterministic keyword matches and retrieved listings are preserved.",
          }
        : { available: true },
    };
  }

  /**
   * Match a specific job (or job criteria) against the candidate's real profile and resume.
   */
  async matchJob({
    userId,
    job = null,
    jobId = null,
    role = "",
    company = "",
    location = "",
    description = "",
    resumeId = null,
    pastedResume = null,
    external = false,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    /* 1. Candidate career context */
    const context = await this.careerContext.getContext(userId);
    const careerEvidence = this.careerIntelligence.analyze(context);

    let selectedResume = context.resume;
    if (resumeId) {
      try {
        const found = await this.careerContext.resumes.findById(resumeId, userId, { includeText: true });
        if (found && String(found.userId) === String(userId)) {
          selectedResume = {
            exists: true,
            id: String(found._id),
            documentId: found.documentId,
            title: found.title,
            fileName: found.fileName,
            version: found.version,
            ats: found.ats || null,
            review: found.review || null,
            parsedData: found.parsedData || null,
            text: found.text || null,
          };
        }
      } catch (_) {}
    } else if (pastedResume && typeof pastedResume === "string" && pastedResume.trim().length > 20) {
      try {
        const { extractStructuredData } = require("../resume/resumeParser.service");
        const parsedData = await extractStructuredData(pastedResume.trim());
        if (parsedData) {
          selectedResume = {
            exists: true,
            title: "Pasted Resume",
            parsedData,
            text: pastedResume.trim(),
          };
        }
      } catch (_) {}
    }

    // Combine declared profile skills and parsed resume skills
    const resumeSkills = [
      ...(selectedResume?.ats?.parsedSkills || []),
      ...(selectedResume?.ats?.matchedSkills || []),
      ...(selectedResume?.parsedData?.skills?.allSkills || []),
    ];
    const candidateSkills = [
      ...new Set([
        ...(context.skills || []),
        ...resumeSkills,
      ]),
    ];
    const candidateLocation = context.profile?.personal?.location || "";
    const candidateExperience =
      selectedResume?.parsedData?.experience?.estimatedYears ??
      context.resume?.parsedData?.experience?.estimatedYears ??
      null;
    const candidateRoles =
      selectedResume?.parsedData?.experience?.detectedRoles ??
      context.resume?.parsedData?.experience?.detectedRoles ??
      [];
    const candidateDegrees =
      selectedResume?.parsedData?.education?.degrees ??
      context.resume?.parsedData?.education?.degrees ??
      [];

    /* 2. Resolve Target Job */
    let targetJob = job;

    if (!targetJob && description && typeof description === "string" && description.trim()) {
      targetJob = {
        id: jobId || (external ? `external-${Date.now()}` : "target-role"),
        title: role || "Target Role",
        company: company || "Target Organization",
        location: location || "Remote / Unspecified",
        description: description.trim(),
        salary: "Competitive",
        source: external ? "external" : "careerforge",
      };
    }

    if (!targetJob && jobId) {
      const saved = (context.jobs?.items || []).find(
        (j) => j.id === String(jobId) || j.jobId === String(jobId)
      );
      if (saved) {
        targetJob = {
          id: saved.id,
          title: saved.role || saved.title,
          company: saved.company,
          location: saved.location,
          url: saved.url || "",
          salary: saved.salary || "Competitive",
          description: saved.description || "",
        };
      }
    }

    if (!targetJob) {
      const queryRole = role || context.careerGoal || "software engineer";
      const targetLocation = location || "";

      try {
        const search = await this.searchService.search({
          query: queryRole,
          location: targetLocation,
          resultsPerPage: 1,
        });
        if (search.jobs && search.jobs.length > 0) {
          targetJob = search.jobs[0];
        }
      } catch {
        // Fallback: use structured parameters
      }

      if (!targetJob) {
        targetJob = {
          id: jobId || "target-role",
          title: queryRole,
          company: company || "Target Organization",
          location: targetLocation || "Location Unspecified",
          description: description || `Opportunity for ${queryRole} in ${targetLocation || "technology"}.`,
          salary: "Competitive",
          source: external ? "external" : "careerforge",
        };
      }
    }

    /* 3. Analyze Job */
    let analysis;
    try {
      analysis = await this.analysisService.analyze(targetJob);
    } catch {
      analysis = basicAnalysis(targetJob);
    }

    /* 4. Match Job */
    const match = this.matchService.match({
      skills: candidateSkills,
      careerGoal: context.careerGoal || targetJob.title,
      jobAnalysis: analysis,
      careerEvidence,
      candidateLocation,
      jobLocation: targetJob.location,
    });

    /* 5. Evaluate Eligibility */
    const eligibility = this.eligibilityService.evaluate({
      jobAnalysis: analysis,
      match,
      candidateLocation,
      candidateExperience,
    });

    /* 6. Actionable recommendations */
    const missingSkills = match.missingRequired || [];
    const recommendations = [];

    if (missingSkills.length > 0) {
      recommendations.push(
        `Close the core gap in ${missingSkills[0]} through targeted practice in the Learning Hub.`
      );
    }
    if (eligibility.eligible && match.score >= 70) {
      recommendations.push(
        "Candidate profile exhibits high qualification alignment. Recommended to prepare application."
      );
      recommendations.push(
        "Tailor resume bullet points to emphasize verified achievements in " +
          (match.matchedRequired?.slice(0, 2).join(" and ") || "key technologies") +
          "."
      );
    } else if (eligibility.eligible) {
      recommendations.push(
        "Complete targeted practice questions to increase verified technical mastery score."
      );
      recommendations.push(
        "Run an AI Mock Interview simulation calibrated for " + (targetJob.title || "this role") + "."
      );
    } else {
      recommendations.push(
        `Eligibility concern: ${eligibility.reason || "Review requirements before applying"}.`
      );
      recommendations.push(
        "Explore recommended alternative roles aligned with current profile in Career Roadmap."
      );
    }

    /* 7. Comprehensive Candidate-vs-Job Grounded Breakdown */
    const matchCategory = (match.score || 0) >= 75 ? "Strong" : (match.score || 0) >= 50 ? "Moderate" : "Weak";
    const jobResponsibilities = analysis.responsibilities || [];
    const responsibilityAlignment = jobResponsibilities.map((resp) => {
      const matchedKeywords = candidateSkills.filter((s) =>
        new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(resp)
      );
      return {
        responsibility: resp,
        matchedKeywords,
        aligned: matchedKeywords.length > 0 || (match.score || 0) >= 60,
      };
    });

    const jobTechnologies = analysis.technologies || [];
    const matchedTechnologies = match.matchedTechnologies || [];
    const missingTechnologies = jobTechnologies.filter((t) => !matchedTechnologies.includes(t));

    const requiredExperience = analysis.experienceLevel || "Not specified";
    const candidateExpDisplay =
      candidateExperience != null
        ? `${candidateExperience} year(s) estimated`
        : candidateRoles.length > 0
        ? candidateRoles.slice(0, 2).join(", ")
        : "Foundational / Project-based";
    const expPoints = match.criteria?.experience?.points ?? 0;
    const expCompatibility = expPoints >= 8 ? "Strong" : expPoints >= 5 ? "Moderate" : "Developing";

    const requiredEducation = analysis.education || "Degree or equivalent practical experience";
    const candidateEduDisplay =
      candidateDegrees.length > 0
        ? candidateDegrees.join("; ")
        : "Technical background / self-directed practical mastery";
    const eduCompatibility = candidateDegrees.length > 0 ? "Compatible" : "Review Requirements";

    const strengths = [];
    if (match.matchedRequired?.length > 0) {
      strengths.push(`Direct alignment on required core skills: ${match.matchedRequired.slice(0, 4).join(", ")}`);
    }
    if (matchedTechnologies.length > 0) {
      strengths.push(`Familiarity with key technologies: ${matchedTechnologies.slice(0, 3).join(", ")}`);
    }
    if (candidateExpDisplay && expCompatibility !== "Developing") {
      strengths.push(`Experience level matches position seniority (${requiredExperience})`);
    }
    if (strengths.length === 0) {
      strengths.push("Foundational profile present; targeted technical drills recommended to strengthen alignment.");
    }

    const gaps = [];
    if (missingSkills.length > 0) {
      gaps.push(`Missing mandatory requirements: ${missingSkills.slice(0, 4).join(", ")}`);
    }
    if (missingTechnologies.length > 0) {
      gaps.push(`Unmatched toolset keywords: ${missingTechnologies.slice(0, 3).join(", ")}`);
    }
    if (expCompatibility === "Developing" && requiredExperience !== "Not specified") {
      gaps.push(`Position targets ${requiredExperience}, profile reflects ${candidateExpDisplay}`);
    }

    return {
      score: match.score,
      level: match.level,
      category: matchCategory,
      job: {
        id: targetJob.id || targetJob._id || "",
        title: targetJob.title || targetJob.role || "Opportunity",
        company: typeof targetJob.company === "object" ? targetJob.company?.display_name : (targetJob.company || "Target Organization"),
        location: typeof targetJob.location === "object" ? targetJob.location?.display_name : (targetJob.location || "Location Unspecified"),
        salary: targetJob.salary || "Competitive",
        url: targetJob.url || targetJob.redirectUrl || "",
        source: targetJob.source || (external ? "external" : "adzuna"),
        contractTime: targetJob.contractTime || null,
        contractType: targetJob.contractType || null,
        description: targetJob.description || "",
      },
      criteria: match.criteria,
      eligibility,
      matchedSkills: match.matchedRequired || [],
      missingSkills,
      skillsAnalysis: {
        required: analysis.requiredSkills || [],
        preferred: analysis.preferredSkills || [],
        matched: match.matchedRequired || [],
        partiallyMatched: match.matchedPreferred || [],
        missing: missingSkills,
      },
      experienceAnalysis: {
        required: requiredExperience,
        candidate: candidateExpDisplay,
        candidateRoles,
        compatibility: expCompatibility,
        points: expPoints,
      },
      educationAnalysis: {
        required: requiredEducation,
        candidate: candidateEduDisplay,
        compatibility: eduCompatibility,
      },
      responsibilitiesAnalysis: {
        responsibilities: jobResponsibilities,
        alignment: responsibilityAlignment,
      },
      keywordsAnalysis: {
        technologies: jobTechnologies,
        matched: matchedTechnologies,
        missing: missingTechnologies,
      },
      strengths,
      gaps,
      candidate: {
        skills: candidateSkills,
        careerGoal: context.careerGoal,
        location: candidateLocation,
        resumeId: selectedResume?.id || null,
        resumeTitle: selectedResume?.title || null,
      },
      recommendations,
    };
  }
}

module.exports = {
  JobAgentService,
  jobAgentService: new JobAgentService(),
};
