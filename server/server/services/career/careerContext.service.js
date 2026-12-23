"use strict";

const { profileRepository } = require("../../repositories/profile.repository");
const { resumeRepository } = require("../../repositories/resume.repository");
const { jobRepository } = require("../../repositories/job.repository");
const GitHubAnalysis = require("../../models/GitHubAnalysis");
const LinkedInAnalysis = require("../../models/LinkedInAnalysis");
const PortfolioAnalysis = require("../../models/PortfolioAnalysis");
const CodingSubmission = require("../../models/CodingSubmission");
const { practicePerformanceService } = require("../practice/practicePerformance.service");
const { interviewPerformanceService } = require("../interview/interviewPerformance.service");
const { learningProgressService } = require("../learning/learningProgress.service");
const { communicationPerformanceService } = require("../communication/communicationPerformance.service");
const { buildCodingPerformance } = require("./adapters/codingPerformance.adapter");
const { buildLearningEvidence } = require("./adapters/learningEvidence.adapter");
const { careerEvidenceService } = require("./careerEvidence.service");

function normalizeSkills(value) {
  if (Array.isArray(value)) return value.map((skill) => String(skill).trim()).filter(Boolean);
  return typeof value === "string" ? value.split(",").map((skill) => skill.trim()).filter(Boolean) : [];
}

function normalizePerformance(source, result) {
  const available = Boolean(result?.available);
  return {
    available,
    score: available ? result?.overall?.score ?? result?.score ?? null : null,
    attempts: available ? result?.sessions ?? 0 : 0,
    completed: available ? result?.sessions ?? 0 : 0,
    recentAttempts: [],
    strengths: result?.strengths || [],
    weaknesses: result?.weakAreas || [],
    trend: result?.trend || null,
    details: result || null,
    evidence: { source },
  };
}

class CareerContextService {
  constructor({
    profiles = profileRepository,
    resumes = resumeRepository,
    jobs = jobRepository,
    practice = practicePerformanceService,
    interview = interviewPerformanceService,
    learning = learningProgressService,
    communication = communicationPerformanceService,
    codingModel = CodingSubmission,
    githubModel = GitHubAnalysis,
    linkedinModel = LinkedInAnalysis,
    portfolioModel = PortfolioAnalysis,
    careerEvidence = careerEvidenceService,
  } = {}) {
    Object.assign(this, {
      profiles,
      resumes,
      jobs,
      practice,
      interview,
      learning,
      communication,
      codingModel,
      githubModel,
      linkedinModel,
      portfolioModel,
      careerEvidence,
    });
  }


  async getContext(userId) {
    if (!userId) throw new Error("userId is required.");
    const [
      profile,
      resumes,
      jobs,
      practiceResult,
      interviewResult,
      communicationResult,
      codingSubmissions,
      github,
      linkedin,
      portfolio,
    ] = await Promise.all([
      this.profiles.findByUserId(userId),
      this.resumes.listByUser(userId, 10),
      this.jobs.listByUser(userId, 50),
      this.practice.analyze(userId),
      this.interview.analyze(userId),
      this.communication.analyze(userId),
      this.codingModel.find({ userId, executionMode: { $ne: "run" } }).populate("problemId", "title topic subTopic difficulty interviewLevel").sort({ createdAt: -1 }).limit(100).lean(),
      this.githubModel.findOne({ userId }).sort({ analyzedAt: -1 }).lean(),
      this.linkedinModel.findOne({ userId }).lean(),
      this.portfolioModel.findOne({ userId }).lean(),
    ]);

    const latestResume = resumes?.[0] || null;
    const skills = normalizeSkills(profile?.skills);

    // Canonical target role resolution: profile -> careerGoal -> resume analysis -> null
    let targetRole = null;
    let targetRoleSource = null;

    if (typeof profile?.targetRole === "string" && profile.targetRole.trim()) {
      targetRole = profile.targetRole.trim();
      targetRoleSource = "profile";
    } else if (typeof profile?.careerGoal === "string" && profile.careerGoal.trim()) {
      targetRole = profile.careerGoal.trim();
      targetRoleSource = "career_goal";
    } else if (typeof latestResume?.ats?.targetRole === "string" && latestResume.ats.targetRole.trim()) {
      targetRole = latestResume.ats.targetRole.trim();
      targetRoleSource = "resume";
    } else {
      targetRole = null;
      targetRoleSource = null;
    }

    const learningResult = await this.learning.getProgress({
      userId,
      targetRole: targetRole || "General",
      learningPlan: skills.map((skill) => ({ skill })),
    });

    const coding = buildCodingPerformance(codingSubmissions.map((submission) => ({ ...submission, problem: submission.problemId })));
    const learning = buildLearningEvidence(learningResult);
    const practice = normalizePerformance("practicePerformanceService", practiceResult);
    const interview = normalizePerformance("interviewPerformanceService", interviewResult);
    const communication = normalizePerformance("communicationPerformanceService", communicationResult);

    const verified = {
      github: github ? { connected: true, score: github.score ?? null, strengths: github.strengths || [], weaknesses: github.weaknesses || [], source: "GitHubAnalysis", analyzedAt: github.analyzedAt } : null,
      linkedin: linkedin ? { connected: true, score: linkedin.score ?? null, strengths: linkedin.strengths || [], weaknesses: linkedin.weaknesses || [], source: "LinkedInAnalysis", analyzedAt: linkedin.analyzedAt } : null,
      portfolio: portfolio ? { connected: true, score: portfolio.score ?? null, strengths: portfolio.strengths || [], weaknesses: portfolio.weaknesses || [], source: "PortfolioAnalysis", analyzedAt: portfolio.analyzedAt } : null,
    };

    return {
      userId: String(userId),
      careerGoal: targetRole,
      targetRole,
      targetRoleSource,
      profile: {
        exists: Boolean(profile),
        personal: {
          name: profile?.fullName || null,
          email: profile?.email || null,
          phone: profile?.phone || null,
          location: profile?.location || null,
        },
        links: {
          linkedin: profile?.linkedin || null,
          github: profile?.github || null,
          portfolio: profile?.portfolio || null,
        },
        skills,
        careerGoal: targetRole,
        targetRole,
        targetRoleSource,
      },
      resume: latestResume
        ? {
            exists: true,
            id: String(latestResume._id),
            documentId: latestResume.documentId,
            title: latestResume.title,
            fileName: latestResume.fileName,
            version: latestResume.version,
            ats: latestResume.ats || null,
            review: latestResume.review || null,
          }
        : { exists: false },
      jobs: {
        count: jobs?.length || 0,
        items: (jobs || []).map((job) => ({
          id: String(job._id),
          company: job.company,
          role: job.role,
          location: job.location,
          status: job.status,
          appliedDate: job.appliedDate,
        })),
      },
      declaredEvidence: {
        skills,
        careerGoal: targetRole,
        targetRole,
        targetRoleSource,
        profileLinks: {
          github: profile?.github || null,
          linkedin: profile?.linkedin || null,
          portfolio: profile?.portfolio || null,
        },
      },
      verifiedEvidence: verified,
      performance: {
        practice,
        interview,
        coding,
        learning,
        communication,
      },
      practice,
      interview,
      coding,
      learning,
      communication,
      github: verified.github,
      linkedin: verified.linkedin,
      portfolio: verified.portfolio,
      evidenceGraph: await this.careerEvidence.getEvidenceGraph(userId).catch(() => null),
      completeness: this.calculateCompleteness({ profile, latestResume, jobs }),
    };
  }


  calculateCompleteness({ profile, latestResume, jobs }) {
    const checks = [
      profile,
      profile?.fullName,
      normalizeSkills(profile?.skills).length,
      profile?.careerGoal || profile?.targetRole,
      latestResume,
      jobs?.length,
    ];
    const completed = checks.filter(Boolean).length;
    return { completed, total: checks.length, percentage: Math.round((completed / checks.length) * 100) };
  }
}

module.exports = { CareerContextService, careerContextService: new CareerContextService() };
