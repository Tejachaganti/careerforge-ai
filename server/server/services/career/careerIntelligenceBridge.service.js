"use strict";

const Profile = require("../../models/Profile");
const Job = require("../../models/Job");
const { resumeRepository } = require("../../repositories/resume.repository");
const {
  careerIntelligenceService,
} = require("./careerIntelligence.service");

const GitHubAnalysis = require("../../models/GitHubAnalysis");

const LinkedInAnalysis =
  require("../../models/LinkedInAnalysis");


function normalizeSkills(value) {
  if (Array.isArray(value)) {
    return value
      .map((skill) => String(skill).trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);
  }

  return [];
}


function normalizeJobs(jobs) {
  return (Array.isArray(jobs) ? jobs : []).map((job) => ({
    id: job._id || job.id || null,
    company: job.company || null,
    role: job.role || null,
    location: job.location || null,
    status: job.status || "Saved",
    appliedDate: job.appliedDate || null,
  }));
}


function normalizeResume(resume) {
  if (!resume) {
    return {
      exists: false,
      id: null,
      documentId: null,
      title: null,
      version: null,
      ats: null,
      review: null,
    };
  }

  return {
    exists: true,
    id: resume._id || resume.id || null,
    documentId: resume.documentId || null,
    title: resume.title || resume.fileName || null,
    version: resume.version || null,
    ats: resume.ats || null,
    review: resume.review || null,
  };
}


class CareerIntelligenceBridgeService {

  async buildEvidence({
    userId,
    userContext = {},
  }) {

    if (!userId) {
      throw new Error("userId is required.");
    }

    const profileDocument =
      await Profile.findOne({
        userId,
      }).lean();

    const jobs =
      await Job.find({
        userId,
      })
        .sort({
          createdAt: -1,
        })
        .limit(100)
        .lean();

    const resumes =
      await resumeRepository.listByUser(
        userId,
        10
      );

    const latestResume =
      Array.isArray(resumes) &&
      resumes.length
        ? resumes[0]
        : null;
    
    const githubAnalysis =
  await GitHubAnalysis.findOne({
    userId,
  })
    .sort({
      analyzedAt: -1,
    })
    .lean();


    const linkedinAnalysis =
  await LinkedInAnalysis.findOne({
    userId,
  })
    .sort({
      analyzedAt: -1,
    })
    .lean();

    const profile =
      profileDocument || {};

    const context =
      userContext || {};


    const mergedSkills = [
      ...normalizeSkills(profile.skills),
      ...normalizeSkills(context.skills),
    ];


    const uniqueSkills =
      [...new Set(
        mergedSkills.map(
          (skill) =>
            skill.toLowerCase()
        )
      )];


    const targetGoal =
      context.careerGoal ||
      context.targetRole ||
      profile.careerGoal ||
      null;


    const links = {
      linkedin:
        context.linkedin ||
        context.links?.linkedin ||
        profile.linkedin ||
        null,

      github:
        context.github ||
        context.links?.github ||
        profile.github ||
        null,

      portfolio:
        context.portfolio ||
        context.links?.portfolio ||
        profile.portfolio ||
        null,
    };
    

    const githubEvidence =
  githubAnalysis
    ? {
        connected: true,

        username:
          githubAnalysis.username,

        profileUrl:
          githubAnalysis.profileUrl,

        score:
          githubAnalysis.score ?? null,

        level:
          githubAnalysis.level ?? null,

        profile:
          githubAnalysis.profile || {},

        repositoryStats:
          githubAnalysis.repositoryStats || {},

        languages:
          githubAnalysis.languages || [],

        technologies:
          githubAnalysis.technologies || [],

        strengths:
          githubAnalysis.strengths || [],

        weaknesses:
          githubAnalysis.weaknesses || [],

        recommendations:
          githubAnalysis.recommendations || [],

        analyzedAt:
          githubAnalysis.analyzedAt || null,

        source:
          "github_analysis",
      }
    : null;
    
     const linkedinEvidence =
  linkedinAnalysis
    ? {
        connected: true,

        profileUrl:
          linkedinAnalysis.profileUrl || null,

        source:
          linkedinAnalysis.source ||
          "user_provided",

        score:
          linkedinAnalysis.score ?? null,

        level:
          linkedinAnalysis.level || null,

        profile:
          linkedinAnalysis.profile || {},

        completeness:
          linkedinAnalysis.completeness || {
            score: null,
            missing: [],
          },

        careerAlignment:
          linkedinAnalysis.careerAlignment || {
            score: null,
            matchedSkills: [],
            missingSkills: [],
          },

        strengths:
          linkedinAnalysis.strengths || [],

        weaknesses:
          linkedinAnalysis.weaknesses || [],

        recommendations:
          linkedinAnalysis.recommendations || [],

        analyzedAt:
          linkedinAnalysis.analyzedAt || null,
      }
    : null;

    return {

      profile: {

        exists:
          Boolean(profileDocument),

        personal: {

          name:
            profile.fullName ||
            context.name ||
            context.fullName ||
            null,

          email:
            profile.email ||
            context.email ||
            null,

          location:
            profile.location ||
            context.location ||
            null,
        },

        skills:
          uniqueSkills,

        careerGoal:
          targetGoal,

        links,
      },


      resume:
        normalizeResume(
          latestResume
        ),


      jobs: {

        count:
          jobs.length,

        items:
          normalizeJobs(
            jobs
          ),
      },


      /*
       * These will be connected by
       * later roadmap steps.
       */
      interview:
        context.interview ||
        null,

      practice:
        context.practice ||
        null,

     github:
  githubEvidence ||
  (
    context.githubAnalysis
      ? {
          ...context.githubAnalysis,
          connected: true,
          source: "user_context",
        }
      : null
  ),

      linkedin:
        context.linkedinAnalysis ||
        null,

      portfolio:
        context.portfolioAnalysis ||
        null,
    };
  }


  async analyze({
    userId,
    userContext = {},
  }) {

    const evidence =
      await this.buildEvidence({
        userId,
        userContext,
      });


    const intelligence =
      careerIntelligenceService.analyze(
        evidence
      );


    return {

      type:
        "career_intelligence",

      userId:
        String(userId),

      generatedAt:
        new Date().toISOString(),

      evidence,

      intelligence,

      summary: {

        readiness:
          intelligence.readiness || null,

        roleFit:
          intelligence.roleFit || [],

        skillGaps:
          intelligence.skillGaps || [],

        nextBestAction:
          intelligence.nextBestAction || null,

      },
    };
  }
}


module.exports = {

  CareerIntelligenceBridgeService,

  careerIntelligenceBridgeService:
    new CareerIntelligenceBridgeService(),
};