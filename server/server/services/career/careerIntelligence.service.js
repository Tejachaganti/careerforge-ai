"use strict";

const {
  roleFitService,
} = require("./roleFit.service");

const {
  skillGapService,
} = require("./skillGap.service");

const {
  careerReadinessService,
} = require("./careerReadiness.service");

const {
  nextBestActionService,
} = require("./nextBestAction.service");


function toArray(value) {
  return Array.isArray(value)
    ? value
    : [];
}


function cleanString(value) {
  return typeof value === "string"
    ? value.trim()
    : "";
}


function uniqueStrings(values) {
  return [
    ...new Set(
      toArray(values)
        .map(cleanString)
        .filter(Boolean)
    ),
  ];
}


function normalizeScore(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return null;
  }

  return Math.max(
    0,
    Math.min(
      100,
      Math.round(number)
    )
  );
}


/*
|--------------------------------------------------------------------------
| Normalize Career Evidence
|--------------------------------------------------------------------------
*/

function normalizeCareerEvidence(context = {}) {

  const profile =
    context.profile || {};

  const resume =
    context.resume || {};

  const jobs =
    context.jobs || {};


  return {

    profile: {

      exists:
        Boolean(profile.exists),

      name:
        cleanString(
          profile.personal?.name
        ) || null,

      location:
        cleanString(
          profile.personal?.location
        ) || null,

      skills:
        uniqueStrings(
          profile.skills
        ),

      careerGoal:
        cleanString(
          profile.careerGoal ||
          profile.targetRole
        ) || null,

      links: {

        linkedin:
          cleanString(
            profile.links?.linkedin
          ) || null,

        github:
          cleanString(
            profile.links?.github
          ) || null,

        portfolio:
          cleanString(
            profile.links?.portfolio
          ) || null,
      },
    },


    resume: {

      exists:
        Boolean(resume.exists),

      id:
        resume.id || null,

      documentId:
        resume.documentId || null,

      title:
        resume.title || null,

      version:
        resume.version || null,

      ats:
        resume.ats || null,

      review:
        resume.review || null,
    },


    jobs: {

      count:
        Number(jobs.count) || 0,

      items:
        toArray(jobs.items).map(
          (job) => ({

            id:
              job.id || null,

            company:
              cleanString(
                job.company
              ) || null,

            role:
              cleanString(
                job.role
              ) || null,

            location:
              cleanString(
                job.location
              ) || null,

            status:
              cleanString(
                job.status
              ) || null,

            appliedDate:
              job.appliedDate ||
              null,
          })
        ),
    },


    /*
     * These remain null until actual
     * persistence/connectors are available.
     *
     * Never invent evidence.
     */

    interview:
      context.interview ||
      null,

    practice:
      context.practice ||
      null,

    coding:
      context.coding ||
      context.performance?.coding ||
      null,

    learning:
      context.learning ||
      context.performance?.learning ||
      null,

    communication:
      context.communication ||
      context.performance?.communication ||
      null,

    github:
      context.github ||
      null,

    linkedin:
      context.linkedin ||
      null,

    portfolio:
      context.portfolio ||
      null,
  };
}

function analyzeProfileEvidence(evidence) {
  const strengths = [];
  const gaps = [];
  const weakAreas = [];
  const opportunities = [];

  if (evidence.profile.skills.length > 0) {
    strengths.push({
      area:
        "Skills",

      reason:
        "Your profile contains declared technical skills.",

      evidence:
        evidence.profile.skills,
    });

  } else {

    gaps.push({

      area:
        "Skills",

      reason:
        "No skills are currently recorded in your profile.",
    });
  }


  if (
    evidence.profile.careerGoal
  ) {

    strengths.push({

      area:
        "Career Direction",

      reason:
        "A career goal is defined.",

      evidence:
        evidence.profile.careerGoal,
    });

  } else {

    gaps.push({

      area:
        "Career Goal",

      reason:
        "A specific career goal has not been recorded.",
    });
  }


 if (evidence.github?.connected) {
  const githubScore =
    Number(evidence.github.score);

  strengths.push({
    area: "GitHub",
    reason:
      "Your GitHub profile provides project and technical evidence.",
    score:
      Number.isFinite(githubScore)
        ? githubScore
        : null,
    evidence: {
      username:
        evidence.github.username,

      repositories:
        evidence.github.repositoryStats?.total || 0,

      originalProjects:
        evidence.github.repositoryStats?.original || 0,

      languages:
        evidence.github.languages || [],

      technologies:
        evidence.github.technologies || [],
    },
  });

  if (
    Number.isFinite(githubScore) &&
    githubScore < 50
  ) {
    weakAreas.push({
      area: "GitHub",
      reason:
        "Your GitHub currently provides limited project evidence.",
    });

    opportunities.push({
      type: "github",
      title: "Strengthen GitHub projects",
      reason:
        "Add stronger original projects, documentation and recent development activity.",
    });
  }

  if (
    Array.isArray(
      evidence.github.weaknesses
    )
  ) {
    for (
      const weakness of
        evidence.github.weaknesses
    ) {
      weakAreas.push({
        area: "GitHub",
        reason: weakness,
      });
    }
  }

} else {
  weakAreas.push({
    area: "GitHub",
    reason:
      "No GitHub analysis is currently available.",
  });

  opportunities.push({
    type: "github",
    title: "Connect GitHub",
    reason:
      "GitHub analysis can provide project and technical evidence.",
  });
}


  if (evidence.linkedin?.connected) {
  const linkedinScore =
    Number(evidence.linkedin.score);

  strengths.push({
    area: "LinkedIn",
    reason:
      "Your LinkedIn profile provides professional and career evidence.",
    score:
      Number.isFinite(linkedinScore)
        ? linkedinScore
        : null,
    evidence: {
      profileUrl:
        evidence.linkedin.profileUrl,

      completeness:
        evidence.linkedin.completeness,

      careerAlignment:
        evidence.linkedin.careerAlignment,
    },
  });

  if (
    Number.isFinite(linkedinScore) &&
    linkedinScore < 50
  ) {
    weakAreas.push({
      area: "LinkedIn",
      reason:
        "Your LinkedIn profile currently provides limited professional evidence.",
    });
  }

  for (
    const weakness of
      evidence.linkedin.weaknesses || []
  ) {
    weakAreas.push({
      area: "LinkedIn",
      reason: weakness,
    });
  }

  for (
    const recommendation of
      evidence.linkedin.recommendations || []
  ) {
    opportunities.push({
      type: "linkedin",
      title: "Improve LinkedIn Profile",
      reason: recommendation,
    });
  }

} else {
  weakAreas.push({
    area: "LinkedIn",
    reason:
      "No LinkedIn analysis is currently available.",
  });

  opportunities.push({
    type: "linkedin",
    title: "Connect LinkedIn",
    reason:
      "LinkedIn analysis can provide additional professional evidence.",
  });
}


  return {
  strengths,
  gaps,
  weakAreas,
  opportunities,
};
}


/*
|--------------------------------------------------------------------------
| Resume Evidence
|--------------------------------------------------------------------------
*/

function analyzeResumeEvidence(evidence) {

  const strengths = [];

  const gaps = [];


  if (
    evidence.resume.exists
  ) {

    strengths.push({

      area:
        "Resume",

      reason:
        "A resume is available for career analysis.",

      evidence: {

        resumeId:
          evidence.resume.id,

        documentId:
          evidence.resume.documentId,
      },
    });

  } else {

    gaps.push({

      area:
        "Resume",

      reason:
        "No resume is currently connected.",
    });
  }


  const atsScore =
    normalizeScore(
      evidence.resume.ats?.score ??
      evidence.resume.ats?.atsScore ??
      evidence.resume.ats?.overallScore
    );


  if (
    atsScore !== null
  ) {

    if (
      atsScore >= 80
    ) {

      strengths.push({

        area:
          "Resume ATS",

        reason:
          "The available ATS score indicates strong resume compatibility.",

        score:
          atsScore,
      });

    } else if (
      atsScore < 60
    ) {

      gaps.push({

        area:
          "Resume ATS",

        reason:
          "The available ATS score indicates that resume optimization may be needed.",

        score:
          atsScore,
      });
    }
  }


  return {
    strengths,
    gaps,
  };
}


/*
|--------------------------------------------------------------------------
| Job Evidence
|--------------------------------------------------------------------------
*/

function analyzeJobEvidence(evidence) {

  const jobs =
    evidence.jobs.items;

  const strengths = [];

  const gaps = [];


  const funnel = {

    saved: 0,

    applied: 0,

    interview: 0,

    offer: 0,

    rejected: 0,
  };


  if (
    evidence.jobs.count === 0
  ) {

    gaps.push({

      area:
        "Job Applications",

      reason:
        "No tracked applications are currently available.",
    });

    return {
      strengths,
      gaps,
      funnel,
    };
  }


  for (
    const job of jobs
  ) {

    const status =
      String(
        job.status || ""
      ).toLowerCase();


    if (
      status === "saved"
    ) {
      funnel.saved += 1;
    }

    if (
      status === "applied"
    ) {
      funnel.applied += 1;
    }

    if (
      status === "interview"
    ) {
      funnel.interview += 1;
    }

    if (
      status === "offer"
    ) {
      funnel.offer += 1;
    }

    if (
      status === "rejected"
    ) {
      funnel.rejected += 1;
    }
  }


  strengths.push({

    area:
      "Job Tracking",

    reason:
      "Your application activity is being tracked in CareerForge.",

    evidence: {

      total:
        evidence.jobs.count,

      funnel,
    },
  });


  return {
    strengths,
    gaps,
    funnel,
  };
}


/*
|--------------------------------------------------------------------------
| Profile Readiness
|--------------------------------------------------------------------------
*/

function calculateProfileReadiness(evidence) {

  const checks = [

    {
      key:
        "profile",

      complete:
        evidence.profile.exists,
    },

    {
      key:
        "skills",

      complete:
        evidence.profile.skills.length > 0,
    },

    {
      key:
        "careerGoal",

      complete:
        Boolean(
          evidence.profile.careerGoal
        ),
    },

    {
      key:
        "resume",

      complete:
        evidence.resume.exists,
    },

    {
      key:
        "github",

      complete:
        Boolean(
          evidence.profile.links.github
        ),
    },

    {
      key:
        "linkedin",

      complete:
        Boolean(
          evidence.profile.links.linkedin
        ),
    },

    {
      key:
        "portfolio",

      complete:
        Boolean(
          evidence.profile.links.portfolio
        ),
    },
  ];


  const completed =
    checks.filter(
      (item) =>
        item.complete
    ).length;


  const total =
    checks.length;


  return {

    completed,

    total,

    percentage:
      Math.round(
        (completed / total) *
        100
      ),

    missing:
      checks
        .filter(
          (item) =>
            !item.complete
        )
        .map(
          (item) =>
            item.key
        ),
  };
}


/*
|--------------------------------------------------------------------------
| Strength Builder
|--------------------------------------------------------------------------
*/

function buildStrengths({
  profile,
  resume,
  jobs,
  roleFit,
  github,
  linkedin,
  portfolio,
}) {

  const strengths = [];


  const skills =
    Array.isArray(
      profile?.skills
    )
      ? profile.skills
      : [];


  if (
    skills.length
  ) {

    strengths.push({

      area:
        "Skills",

      reason:
        "Your career profile contains declared skills that can be evaluated against target roles.",

      evidence:
        skills,
    });
  }


  if (
    profile?.careerGoal
  ) {

    strengths.push({

      area:
        "Career Direction",

      reason:
        "A career goal is defined, allowing CareerForge to evaluate role alignment.",

      evidence:
        profile.careerGoal,
    });
  }


  if (
    resume?.exists
  ) {

    strengths.push({

      area:
        "Resume",

      reason:
        "A resume is available as career evidence.",

      evidence: {

        resumeId:
          resume.id ||
          null,

        atsScore:
          resume.ats?.score ??
          null,
      },
    });
  }


  if (
    Array.isArray(roleFit) &&
    roleFit.length
  ) {

    const bestRole =
      roleFit[0];


    if (
      bestRole.score >= 60
    ) {

      strengths.push({

        area:
          "Role Alignment",

        reason:
          `Your current skills show meaningful alignment with ${bestRole.role}.`,

        evidence: {

          role:
            bestRole.role,

          score:
            bestRole.score,
        },
      });
    }
  }


  if (
    jobs?.count > 0
  ) {

    strengths.push({

      area:
        "Job Activity",

      reason:
        "You are actively tracking career opportunities.",

      evidence: {

        applications:
          jobs.count,
      },
    });
  }


  if (github) {

    strengths.push({

      area:
        "GitHub",

      reason:
        "A GitHub profile is connected and can provide project evidence.",
    });
  }


  if (linkedin) {

    strengths.push({

      area:
        "LinkedIn",

      reason:
        "A LinkedIn profile is connected and can provide professional evidence.",
    });
  }


  if (portfolio) {

    strengths.push({

      area:
        "Portfolio",

      reason:
        "A portfolio is connected and can provide project presentation evidence.",
    });
  }


  return strengths;
}


/*
|--------------------------------------------------------------------------
| Main Career Intelligence Service
|--------------------------------------------------------------------------
*/

class CareerIntelligenceService {

  normalizeContext(context) {

    return normalizeCareerEvidence(
      context
    );
  }


  analyze(context = {}) {

    const evidence =
      this.normalizeContext(
        context
      );


    /*
     * ------------------------------------------------------
     * 1. BASIC EVIDENCE ANALYSIS
     * ------------------------------------------------------
     */

    const profileAnalysis =
      analyzeProfileEvidence(
        evidence
      );


    const resumeAnalysis =
      analyzeResumeEvidence(
        evidence
      );


    const jobAnalysis =
      analyzeJobEvidence(
        evidence
      );


    /*
     * ------------------------------------------------------
     * 2. ROLE FIT
     * ------------------------------------------------------
     */

    const roleFit =
      roleFitService.analyze({

        skills:
          evidence.profile.skills,

        careerGoal:
          evidence.profile.careerGoal,

        jobs:
          evidence.jobs.items,
      });


    /*
     * ------------------------------------------------------
     * 3. SKILL GAP
     * ------------------------------------------------------
     */

    const skillGap =
      skillGapService.analyze({

        skills:
          evidence.profile.skills,

        careerGoal:
          evidence.profile.careerGoal,

        roleFit,

        performance: {
          practice: evidence.practice,
          interview: evidence.interview,
          coding: evidence.coding,
          learning: evidence.learning,
        },
      });


    /*
     * ------------------------------------------------------
     * 4. PROFILE COMPLETENESS
     * ------------------------------------------------------
     */

    const profileReadiness =
      calculateProfileReadiness(
        evidence
      );


    /*
     * ------------------------------------------------------
     * 5. CAREER READINESS
     *
     * IMPORTANT:
     * We now use the dedicated readiness engine.
     * Missing evidence remains missing.
     * ------------------------------------------------------
     */

    const readiness =
      careerReadinessService.analyze({

        profile:
          evidence.profile,

        resume:
          evidence.resume,

        roleFit,

        skillGap,

        jobs:
          evidence.jobs,

        interview:
          evidence.interview,

        practice:
          evidence.practice,

        coding:
          evidence.coding,

        learning:
          evidence.learning,

        communication:
          evidence.communication,

        github:
          evidence.github,

        linkedin:
          evidence.linkedin,

        portfolio:
          evidence.portfolio,
      });


    /*
     * ------------------------------------------------------
     * 6. STRENGTHS
     * ------------------------------------------------------
     */

    const strengths = [

      ...profileAnalysis.strengths,

      ...resumeAnalysis.strengths,

      ...jobAnalysis.strengths,

    ];


    /*
     * Add role-fit strength only
     * when evidence is meaningful.
     */

    if (
      roleFit.length &&
      roleFit[0].score >= 60
    ) {

      strengths.push({

        area:
          "Role Alignment",

        reason:
          `Your strongest current role alignment is ${roleFit[0].role}.`,

        evidence: {

          role:
            roleFit[0].role,

          score:
            roleFit[0].score,
        },
      });
    }


    /*
     * ------------------------------------------------------
     * 7. SKILL GAPS
     * ------------------------------------------------------
     */

    const skillGaps =
      Array.isArray(
        skillGap.gaps
      )
        ? skillGap.gaps
        : [];


    /*
     * ------------------------------------------------------
     * 8. WEAK AREAS
     * ------------------------------------------------------
     */

    const weakAreas = [];


    for (
      const gap of skillGaps
    ) {

      if (
        gap.priority === "HIGH" ||
        gap.priority === "MEDIUM"
      ) {

        weakAreas.push({

          area:
            gap.skill,

          priority:
            gap.priority,

          reason:
            gap.reason,

          action:
            gap.recommendedAction ||
            null,
        });
      }
    }


    /*
     * Add evidence gaps.
     */

    for (
      const gap of profileAnalysis.gaps
    ) {

      weakAreas.push({
        ...gap,
        priority:
          gap.priority ||
          "MEDIUM",
      });
    }


    for (
      const gap of resumeAnalysis.gaps
    ) {

      weakAreas.push({
        ...gap,
        priority:
          gap.priority ||
          "MEDIUM",
      });
    }


    /*
     * ------------------------------------------------------
     * 9. OPPORTUNITIES
     * ------------------------------------------------------
     */

    const opportunities = [];


    if (
      !evidence.profile.links.github
    ) {

      opportunities.push({

        type:
          "profile",

        title:
          "Connect GitHub",

        reason:
          "GitHub analysis can provide additional project and coding evidence.",
      });
    }


    if (
      !evidence.profile.links.linkedin
    ) {

      opportunities.push({

        type:
          "profile",

        title:
          "Connect LinkedIn",

        reason:
          "LinkedIn analysis can provide additional professional profile evidence.",
      });
    }


    if (
      !evidence.profile.links.portfolio
    ) {

      opportunities.push({

        type:
          "profile",

        title:
          "Connect Portfolio",

        reason:
          "Portfolio analysis can provide project and presentation evidence.",
      });
    }


    if (
      !evidence.interview
    ) {

      opportunities.push({

        type:
          "performance",

        title:
          "Complete an interview practice",

        reason:
          "Interview performance provides evidence for career readiness.",
      });
    }


    if (
      !evidence.practice
    ) {

      opportunities.push({

        type:
          "performance",

        title:
          "Complete practice assessments",

        reason:
          "Practice results provide measurable technical and aptitude evidence.",
      });
    }


    /*
     * ------------------------------------------------------
     * 10. NEXT BEST ACTION
     * ------------------------------------------------------
     */

    const nextBestActionResult =
  nextBestActionService.analyze({

    careerGoal:
      evidence.profile.careerGoal,

    roleFit,

    skillGap,

    readiness,

    profileReadiness,

    interview:
      evidence.interview,

    practice:
      evidence.practice,

    coding:
      evidence.coding,

    learning:
      evidence.learning,

    communication:
      evidence.communication,

    github:
      evidence.github,

    linkedin:
      evidence.linkedin,

    portfolio:
      evidence.portfolio,

    resume:
      evidence.resume,
  });

const nextBestAction =
  nextBestActionResult.action ||
  null;


    /*
     * ------------------------------------------------------
     * 11. FINAL UNIFIED RESULT
     * ------------------------------------------------------
     */

    return {

      version:
        "2.0",

      generatedAt:
        new Date().toISOString(),


      careerGoal:
        evidence.profile.careerGoal,


      evidence,


      strengths,


      roleFit,


      skillGaps,


      skillGapSummary: {

        total:
          skillGap.total,

        high:
          skillGap.high,

        medium:
          skillGap.medium,

        low:
          skillGap.low,
      },


      readiness,


      weakAreas,


      opportunities,


      profileReadiness,


      performance: {

        interview:
          evidence.interview,

        practice:
          evidence.practice,

        coding:
          evidence.coding,

        learning:
          evidence.learning,

        communication:
          evidence.communication,
      },


      confidence:
        readiness.confidence,


      nextBestActionEngine:
  nextBestActionResult,

      nextBestAction,
    };
  }
}


module.exports = {

  CareerIntelligenceService,

  careerIntelligenceService:
    new CareerIntelligenceService(),
};
