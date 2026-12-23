"use strict";

function clamp(value, min = 0, max = 100) {
  return Math.max(
    min,
    Math.min(max, value)
  );
}

function scoreLevel(score) {
  if (score == null) {
    return "unknown";
  }

  if (score >= 85) {
    return "Strongly Ready";
  }

  if (score >= 70) {
    return "Job Ready";
  }

  if (score >= 50) {
    return "Developing";
  }

  if (score >= 30) {
    return "Building";
  }

  return "Not Ready";
}

function evidenceScore(value) {
  if (value == null) {
    return null;
  }

  if (typeof value === "number") {
    return clamp(value);
  }

  if (
    typeof value === "object" &&
    typeof value.score === "number"
  ) {
    return clamp(value.score);
  }

  return null;
}

function hasEvidence(value) {
  return (
    value !== null &&
    value !== undefined
  );
}

class CareerReadinessService {
  analyze({
    profile = null,
    resume = null,
    roleFit = [],
    skillGap = null,
    jobs = null,
    interview = null,
    practice = null,
    coding = null,
    learning = null,
    communication = null,
    github = null,
    linkedin = null,
    portfolio = null,
  } = {}) {
    /*
     * ---------------------------------------------------
     * 1. PROFILE
     * ---------------------------------------------------
     */
    let profileScore = null;

    if (profile?.exists) {
      let score = 40;

      if (Array.isArray(profile.skills) && profile.skills.length) {
        score += 20;
      }

      if (profile.careerGoal) {
        score += 20;
      }

      if (
        profile.links?.github ||
        profile.links?.linkedin ||
        profile.links?.portfolio
      ) {
        score += 20;
      }

      profileScore = clamp(score);
    }

    /*
     * ---------------------------------------------------
     * 2. RESUME
     * ---------------------------------------------------
     */
    let resumeScore = null;

    if (resume?.exists) {
      const atsScore = evidenceScore(resume.ats);

      if (atsScore != null) {
        resumeScore = clamp(atsScore);
      } else {
        resumeScore = 50;
      }
    }

    /*
     * ---------------------------------------------------
     * 3. ROLE FIT
     * ---------------------------------------------------
     */
    let roleFitScore = null;

    if (Array.isArray(roleFit) && roleFit.length) {
      roleFitScore = clamp(roleFit[0].score);
    }

    /*
     * ---------------------------------------------------
     * 4. SKILL GAP
     * ---------------------------------------------------
     */
    let skillScore = null;

    if (skillGap && typeof skillGap.total === "number") {
      const actionableGaps = Array.isArray(skillGap.gaps)
        ? skillGap.gaps.filter((gap) => gap.status !== "STRONG")
        : [];
      const high = actionableGaps.filter((gap) => gap.priority === "HIGH").length;
      const medium = actionableGaps.filter((gap) => gap.priority === "MEDIUM").length;
      const low = actionableGaps.filter((gap) => gap.priority === "LOW").length;

      const total = high + medium + low;

      if (total > 0) {
        const penalty = high * 12 + medium * 6 + low * 2;
        skillScore = clamp(100 - penalty);
      } else {
        skillScore = 100;
      }
    }

    /*
     * ---------------------------------------------------
     * 5. JOB ACTIVITY
     * ---------------------------------------------------
     */
    let jobScore = null;

    if (jobs && typeof jobs.count === "number") {
      if (jobs.count === 0) {
        jobScore = 0;
      } else {
        let score = 40;
        const items = Array.isArray(jobs.items) ? jobs.items : [];

        const hasInterview = items.some(
          (job) => String(job.status || "").toLowerCase() === "interview"
        );
        const hasOffer = items.some(
          (job) => String(job.status || "").toLowerCase() === "offer"
        );

        if (hasInterview) {
          score += 25;
        }
        if (hasOffer) {
          score += 35;
        }

        jobScore = clamp(score);
      }
    }

    /*
     * ---------------------------------------------------
     * 6. PERFORMANCE
     * ---------------------------------------------------
     */
    const interviewScore = evidenceScore(interview);
    const practiceScore = evidenceScore(practice);
    const codingScore = evidenceScore(coding);
    const learningScore = learning?.mastery == null ? null : clamp(learning.mastery);
    const communicationScore = evidenceScore(communication);

    /*
     * ---------------------------------------------------
     * 7. EXTERNAL SIGNALS
     * ---------------------------------------------------
     */
    const githubScore = evidenceScore(github);
    const linkedinScore = evidenceScore(linkedin);
    const portfolioScore = evidenceScore(portfolio);

    /*
     * ---------------------------------------------------
     * 8. BUILD SIGNALS
     * ---------------------------------------------------
     */
    const signals = [
      {
        name: "profile",
        score: profileScore,
        verified: hasEvidence(profile),
      },
      {
        name: "resume",
        score: resumeScore,
        verified: hasEvidence(resume),
      },
      {
        name: "roleFit",
        score: roleFitScore,
        verified: Array.isArray(roleFit) && roleFit.length > 0,
      },
      {
        name: "skillAlignment",
        score: skillScore,
        verified: hasEvidence(skillGap),
      },
      {
        name: "jobActivity",
        score: jobScore,
        verified: hasEvidence(jobs),
      },
      {
        name: "interview",
        score: interviewScore,
        verified: hasEvidence(interview),
      },
      {
        name: "practice",
        score: practiceScore,
        verified: Boolean(practice?.available),
      },
      {
        name: "coding",
        score: codingScore,
        verified: Boolean(coding?.available),
      },
      {
        name: "learning",
        score: learningScore,
        verified: Boolean(learning?.available),
      },
      {
        name: "communication",
        score: communicationScore,
        verified: Boolean(communication?.available),
      },
      {
        name: "github",
        score: githubScore,
        verified: hasEvidence(github),
      },
      {
        name: "linkedin",
        score: linkedinScore,
        verified: hasEvidence(linkedin),
      },
      {
        name: "portfolio",
        score: portfolioScore,
        verified: hasEvidence(portfolio),
      },
    ];

    /*
     * ---------------------------------------------------
     * 9. WEIGHTED READINESS
     * ---------------------------------------------------
     */
    const weights = {
      profile: 0.05,
      resume: 0.10,
      roleFit: 0.20,
      skillAlignment: 0.15,
      jobActivity: 0.05,
      interview: 0.20,
      practice: 0.20,
      coding: 0.15,
      learning: 0.10,
      communication: 0.10,
      github: 0.02,
      linkedin: 0.015,
      portfolio: 0.015,
    };

    let weightedTotal = 0;
    let totalWeight = 0;

    for (const signal of signals) {
      if (signal.score == null) {
        continue;
      }

      const weight = weights[signal.name] || 0;
      weightedTotal += signal.score * weight;
      totalWeight += weight;
    }

    const rawScore =
      totalWeight > 0
        ? weightedTotal / totalWeight
        : null;

    const score =
      rawScore == null
        ? null
        : Math.round(clamp(rawScore));

    /*
     * ---------------------------------------------------
     * 10. CONFIDENCE
     * ---------------------------------------------------
     */
    const verifiedCount = signals.filter((signal) => signal.verified).length;

    let confidence = "low";
    if (verifiedCount >= 8) {
      confidence = "high";
    } else if (verifiedCount >= 5) {
      confidence = "medium";
    }

    const hasPerformanceEvidence =
      interviewScore != null ||
      practiceScore != null ||
      codingScore != null ||
      learningScore != null ||
      communicationScore != null;

    if (confidence === "high" && !hasPerformanceEvidence) {
      confidence = "medium";
    }

    /*
     * ---------------------------------------------------
     * 11. MISSING EVIDENCE
     * ---------------------------------------------------
     */
    const missingEvidence = signals
      .filter((signal) => !signal.verified)
      .map((signal) => signal.name);

    /*
     * ---------------------------------------------------
     * 12. READINESS REASON
     * ---------------------------------------------------
     */
    let reason = "There is not enough verified evidence to calculate career readiness.";

    if (score != null) {
      if (!hasPerformanceEvidence) {
        reason =
          "Career evidence is available, but interview, practice, or communication performance are not yet connected. Readiness confidence is limited.";
      } else if (score >= 85) {
        reason =
          "Strong evidence across career alignment, skills and performance indicates strong job readiness.";
      } else if (score >= 70) {
        reason =
          "The available evidence indicates that you are approaching or meeting the requirements for your target role.";
      } else if (score >= 50) {
        reason =
          "You have a useful foundation, but several capability or performance gaps should be addressed before relying on this readiness level.";
      } else {
        reason =
          "Your career foundation is still developing and several important evidence or capability gaps remain.";
      }
    }

    /*
     * ---------------------------------------------------
     * 13. NEXT BEST ACTION
     * ---------------------------------------------------
     */
    let nextBestAction = null;

    if (skillGap?.gaps?.length) {
      const highestGap = skillGap.gaps[0];
      nextBestAction = {
        type: "skill_gap",
        title: `Improve ${highestGap.skill}`,
        reason: highestGap.reason,
        action: highestGap.recommendedAction,
      };
    } else if (practiceScore == null) {
      nextBestAction = {
        type: "practice",
        title: "Complete a practice assessment",
        reason:
          "Practice performance provides measurable evidence of technical and aptitude ability.",
      };
    } else if (interviewScore == null) {
      nextBestAction = {
        type: "interview",
        title: "Complete an interview practice",
        reason:
          "Interview performance is needed to validate job readiness.",
      };
    }

    return {
      version: "1.0",
      generatedAt: new Date().toISOString(),
      score,
      level: score == null ? "unknown" : scoreLevel(score),
      confidence,
      reason,
      signals,
      missingEvidence,
      nextBestAction,
      performance: {
        interview:
          interviewScore == null
            ? { status: "insufficient_evidence", score: null }
            : {
                status: scoreLevel(interviewScore).toLowerCase().replace(/\s+/g, "_"),
                score: interviewScore,
              },
        practice:
          practiceScore == null
            ? { status: "insufficient_evidence", score: null }
            : {
                status: scoreLevel(practiceScore).toLowerCase().replace(/\s+/g, "_"),
                score: practiceScore,
              },
        coding:
          codingScore == null
            ? { status: "insufficient_evidence", score: null }
            : {
                status: scoreLevel(codingScore).toLowerCase().replace(/\s+/g, "_"),
                score: codingScore,
              },
        learning:
          learningScore == null
            ? { status: "insufficient_evidence", score: null }
            : {
                status: scoreLevel(learningScore).toLowerCase().replace(/\s+/g, "_"),
                score: learningScore,
              },
        communication:
          communicationScore == null
            ? { status: "insufficient_evidence", score: null }
            : {
                status: scoreLevel(communicationScore).toLowerCase().replace(/\s+/g, "_"),
                score: communicationScore,
              },
      },
    };
  }
}

module.exports = {
  CareerReadinessService,
  careerReadinessService: new CareerReadinessService(),
};
