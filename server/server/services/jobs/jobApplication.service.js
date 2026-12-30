"use strict";

const AI = require("../../ai");

const {
  careerContextService,
} = require("../career/careerContext.service");

const {
  jobAnalysisService,
} = require("./jobAnalysis.service");

const {
  jobMatchService,
} = require("./jobMatch.service");

const {
  careerIntelligenceService,
} = require("../career/careerIntelligence.service");

const {
  resumeRepository,
} = require("../../repositories/resume.repository");

const {
  jobTrackingService,
} = require("./jobTracking.service");

const {
  agentSettingsService,
} = require("../career/agentSettings.service");

const { normalizeJob } = require("./jobNormalization.service");

function cleanJsonText(text) {
  return String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function sanitizeQuestionText(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/<[^>]*>/g, "") // strip HTML tags
    .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, "[filtered]")
    .replace(/system\s+prompt/gi, "[filtered]")
    .trim()
    .slice(0, 500);
}

function sanitizeQuestionOptions(options) {
  if (!Array.isArray(options)) return undefined;
  return options
    .map((opt) => String(opt || "").replace(/<[^>]*>/g, "").trim().slice(0, 100))
    .filter(Boolean);
}

function normalizeScreeningQuestions(questions) {
  if (!Array.isArray(questions)) return [];
  return questions
    .map((q) => {
      if (typeof q === "string") {
        const cleaned = sanitizeQuestionText(q);
        return cleaned ? { question: cleaned } : null;
      }
      if (q && typeof q === "object") {
        const cleaned = sanitizeQuestionText(q.question || q.prompt || "");
        const options = sanitizeQuestionOptions(q.options);
        return cleaned ? { question: cleaned, ...(options ? { options } : {}) } : null;
      }
      return null;
    })
    .filter(Boolean);
}

function normalizeArray(value) {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

function normalizeApplication(value) {
  const data =
    value && typeof value === "object"
      ? value
      : {};

  return {
    fitSummary:
      String(data.fitSummary || "").trim(),

    resumeSuggestions:
      normalizeArray(data.resumeSuggestions),

    coverLetter:
      String(data.coverLetter || "").trim(),

    applicationAnswers:
      Array.isArray(data.applicationAnswers)
        ? data.applicationAnswers
            .map((item) => ({
              question: String(item?.question || "").trim(),
              answer: String(item?.answer || "").trim(),
              ...(Array.isArray(item?.options) ? { options: item.options.map(String) } : {}),
            }))
            .filter(
              (item) =>
                item.question ||
                item.answer
            )
        : [],

    missingInformation:
      normalizeArray(data.missingInformation),
  };
}

class JobApplicationService {
  constructor({
    ai = AI,
    careerContext = careerContextService,
    resumeRepository: resumes = resumeRepository,
    resumes: resumesAlias = null,
    jobAnalysis = jobAnalysisService,
    jobMatch = jobMatchService,
    careerIntelligence = careerIntelligenceService,
    jobTracking = jobTrackingService,
    agentSettings = agentSettingsService,
  } = {}) {
    this.ai = ai;
    this.careerContext = careerContext;
    this.resumes = resumesAlias || resumes;
    this.jobAnalysis = jobAnalysis;
    this.jobMatch = jobMatch;
    this.careerIntelligence = careerIntelligence;
    this.jobTracking = jobTracking;
    this.agentSettings = agentSettings;
  }

  async prepareApplication(params = {}, internalOptions = {}) {
    const {
      userId,
      job,
      jobId,
      jobTitle,
      company,
      location,
      jobDescription,
      description,
      title,
      coverLetter,
      resumeId,
    } = params;

    const getCareerContext =
      typeof internalOptions?.getCareerContext === "function"
        ? () => internalOptions.getCareerContext(userId)
        : () => this.careerContext.getContext(userId);

    if (!userId) {
      throw new Error("userId is required.");
    }

    let rawJob = job;
    if (!rawJob || typeof rawJob !== "object") {
      const resolvedTitle = jobTitle || title || "";
      const resolvedId = jobId || (resolvedTitle ? "job-" + Date.now() : "");
      if (resolvedTitle || resolvedId) {
        rawJob = {
          id: resolvedId,
          title: resolvedTitle,
          company: company || "Company",
          location: location || "Remote",
          description: jobDescription || description || `Opportunity for ${resolvedTitle || "role"}.`,
        };
      }
    } else {
      // Never accept client-supplied match scores as authoritative
      const sanitizedJob = { ...rawJob };
      delete sanitizedJob.matchScore;
      delete sanitizedJob.score;
      rawJob = sanitizedJob;
    }

    if (!rawJob || typeof rawJob !== "object") {
      throw new Error("Job data is required.");
    }
    const normalizedJob = normalizeJob(rawJob);
    if (!normalizedJob.id) throw new Error("Job id is required.");
    if (!normalizedJob.title) throw new Error("Job title is required.");
    if (!normalizedJob.description) throw new Error("Job description is required.");

    if (this.agentSettings?.getSettings) {
      const settings = await this.agentSettings.getSettings(userId);
      if (settings?.permissions?.prepare_applications === "DISABLED") {
        throw new Error("Application preparation is disabled in Autonomous Agent Settings.");
      }
    }

    // Check for existing application before spending AI credits
    const existing = await this.jobTracking.repository.findByJobId(
      String(normalizedJob.id),
      userId
    );

    const isRegenerate = Boolean(params.regenerate || params.force);

    if (existing && !isRegenerate) {
      if (existing.status === "submitted") {
        throw new Error("You have already submitted an application for this job.");
      }

      if (typeof coverLetter === "string" && coverLetter.trim().length >= 20 && typeof this.jobTracking?.repository?.updateApplication === "function") {
        const { containsOrchestrationArtifacts } = require("./applicationMessaging.service");
        if (!containsOrchestrationArtifacts(coverLetter)) {
          const updatedAppPayload = {
            ...(existing.application || {}),
            coverLetter: coverLetter.trim(),
          };
          await this.jobTracking.repository.updateApplication(existing._id, userId, {
            application: updatedAppPayload,
          });
          existing.application = updatedAppPayload;
        }
      }

      const careerCtx = await getCareerContext();
      const existingId = String(existing._id || existing.id || "");
      return {
        id: existingId,
        applicationId: existingId,
        status: existing.status,
        trackingStatus: existing.status,
        job: existing.job || {
          title: normalizedJob.title,
          company: normalizedJob.company,
          location: normalizedJob.location,
        },
        analysis: existing.analysis || {},
        match: existing.match || {},
        candidate: {
          name: careerCtx?.profile?.personal?.name || null,
          careerGoal: careerCtx?.careerGoal || null,
          skills: careerCtx?.skills || [],
          resumeId: existing.resumeId,
        },
        application: existing.application || {},
      };
    }

    /*
     * ------------------------------------------------------
     * 1. Candidate context
     * ------------------------------------------------------
     */

    const careerContext = await getCareerContext();

    if (!careerContext.profile.exists) {
      throw new Error(
        "Complete your profile before preparing an application."
      );
    }

    if (!careerContext.resume.exists) {
      throw new Error(
        "Upload a resume before preparing an application."
      );
    }

    /*
     * ------------------------------------------------------
     * 2. Full resume
     * ------------------------------------------------------
     */

    const targetResumeId = resumeId || careerContext.resume.id;
    const resume =
      await this.resumes.findById(
        targetResumeId,
        userId,
        { includeText: true }
      );

    if (!resume) {
      throw new Error(
        resumeId
          ? "Requested resume was not found or access denied."
          : "Latest resume could not be found."
      );
    }

    /*
     * ------------------------------------------------------
     * 3. Analyze job
     * ------------------------------------------------------
     */

    const analysis =
      await this.jobAnalysis.analyze(
        normalizedJob
      );

    /*
     * ------------------------------------------------------
     * 4. Match candidate to job
     * ------------------------------------------------------
     */

    const candidateLoc =
      careerContext.profile?.personal?.location ||
      careerContext.profile?.location ||
      "";
    const jobLoc = normalizedJob.location || "";

    const match =
      this.jobMatch.match({
        skills: careerContext.skills,
        careerGoal: careerContext.careerGoal || normalizedJob.title,
        jobAnalysis: analysis,
        careerEvidence: this.careerIntelligence.analyze(careerContext),
        candidateLocation: candidateLoc,
        jobLocation: jobLoc,
      });

    if (this.agentSettings?.getSettings) {
      const settings = await this.agentSettings.getSettings(userId);
      if (
        settings?.autonomyLevel === "autonomous" &&
        Number.isFinite(settings?.minMatchScore) &&
        Number.isFinite(match?.score) &&
        match.score < settings.minMatchScore
      ) {
        throw new Error(
          `Job match score (${match.score}%) is below minimum required threshold (${settings.minMatchScore}%).`
        );
      }
    }

    /*
     * ------------------------------------------------------
     * 5. Prepare application with AI (budget-compacted)
     * ------------------------------------------------------
     */

    const profile =
      careerContext.profile;

    const {
      compactText,
      extractJobHighlights,
      extractResumeHighlights,
    } = require("./jobTextCompactor");

    const candidateName =
      profile?.personal?.name || profile?.name || "Candidate";
    const careerGoal =
      careerContext.careerGoal || normalizedJob.title || "Software Engineering";
    const matchedSkills =
      Array.isArray(match?.matchedRequired) && match.matchedRequired.length > 0
        ? match.matchedRequired
        : Array.isArray(match?.matchedSkills) && match.matchedSkills.length > 0
        ? match.matchedSkills
        : Array.isArray(careerContext.skills)
        ? careerContext.skills.slice(0, 8)
        : [];
    const missingSkills =
      Array.isArray(match?.missingRequired)
        ? match.missingRequired
        : Array.isArray(match?.missingSkills)
        ? match.missingSkills
        : [];

    const jobHighlights =
      extractJobHighlights(normalizedJob, 400);
    const resumeHighlights =
      extractResumeHighlights(resume, 250);

    const rawQuestions = params.screeningQuestions || params.customQuestions;
    const customQuestions = normalizeScreeningQuestions(rawQuestions);

    const questionsPromptBlock = customQuestions.length > 0
      ? `\nCustom Employer Screening Questions (Answer strictly in this order using ONLY candidate context; if info is missing or depends on personal choice, state "Requires candidate review"):
${customQuestions.map((q, i) => `${i + 1}. Question: "${q.question}"${q.options ? ` (Options: ${q.options.join(", ")})` : ""}`).join("\n")}`
      : "";

    const prompt = `Prepare job application package as JSON only.
Structure:
{"fitSummary":"string","resumeSuggestions":[],"coverLetter":"string","applicationAnswers":[{"question":"string","answer":"string"}],"missingInformation":[]}
Rules: Use strictly provided info. Do not invent facts. No markdown. Never invent companies, certifications, or metrics not in the candidate data. For screening answers that cannot be determined with certainty from candidate context, state "Requires candidate review" rather than inventing answers.

Candidate:
Name: ${candidateName}
Goal: ${careerGoal}
Location: ${candidateLoc || "Unspecified"}
Verified Matching Skills: ${matchedSkills.slice(0, 8).join(", ") || "Technical competencies"}
Identified Skill Gaps: ${missingSkills.slice(0, 6).join(", ") || "None"}

Resume:
${resumeHighlights}

Job:
Role: ${normalizedJob.title}
Company: ${normalizedJob.company || "Target Company"}
Location: ${normalizedJob.location || "Remote"}
${jobHighlights}
Match Score: ${match?.score || 0}%${questionsPromptBlock}`;

    let application;

    try {
      const response =
        await this.ai.generate(
          prompt,
          {
            systemPrompt:
              "You are a career application assistant. Output only valid JSON. Strictly adhere to factual candidate context without fabricating experience or achievements.",
            temperature: 0.2,
          }
        );

      let parsed;
      try {
        parsed = JSON.parse(
          cleanJsonText(response)
        );
      } catch (_) {
        parsed = null;
      }

      if (parsed) {
        application =
          normalizeApplication(
            parsed
          );
        // Ensure custom question options and order are preserved if AI omitted options
        if (customQuestions.length > 0 && Array.isArray(application.applicationAnswers)) {
          application.applicationAnswers = customQuestions.map((cq, idx) => {
            const aiAnswer = application.applicationAnswers.find(
              (a) => a.question && a.question.toLowerCase() === cq.question.toLowerCase()
            ) || application.applicationAnswers[idx];
            return {
              question: cq.question,
              answer: aiAnswer?.answer || "Requires candidate review: Please verify against your personal documentation.",
              ...(cq.options ? { options: cq.options } : {}),
            };
          });
        }
      } else {
        application =
          generateFallbackApplication({
            profile,
            careerContext,
            resume,
            job: normalizedJob,
            analysis,
            match,
            screeningQuestions: customQuestions,
          });
      }
    } catch (error) {
      // Graceful fallback if prompt limit or AI provider error occurs
      application =
        generateFallbackApplication({
          profile,
          careerContext,
          resume,
          job: normalizedJob,
          analysis,
          match,
          screeningQuestions: customQuestions,
        });
    }

    /*
     * ------------------------------------------------------
     * 6. Persist application for review
     * ------------------------------------------------------
     */

    if (typeof coverLetter === "string" && coverLetter.trim().length >= 20) {
      const { containsOrchestrationArtifacts } = require("./applicationMessaging.service");
      if (!containsOrchestrationArtifacts(coverLetter)) {
        application.coverLetter = coverLetter.trim();
      }
    }

    let savedApplication;
    if (existing && isRegenerate && typeof this.jobTracking?.repository?.updateApplication === "function") {
      savedApplication = (await this.jobTracking.repository.updateApplication(existing._id, userId, {
        job: normalizedJob,
        analysis,
        match,
        application,
        status: "ready_for_review",
        resumeId: careerContext.resume.id,
      })) || existing;
      if (savedApplication) {
        savedApplication.analysis = analysis;
        savedApplication.match = match;
        savedApplication.application = application;
        savedApplication.status = "ready_for_review";
      }
    } else {
      savedApplication =
        await this.jobTracking.createApplication({
          userId,
          job: normalizedJob,
          analysis,
          match,
          application,
          resumeId: careerContext.resume.id,
        });
    }

    const appId = String(savedApplication?._id || savedApplication?.id || "");
    return { 
      id: appId,
      applicationId: appId,
      status: "ready_for_review",
      trackingStatus: savedApplication?.status || "ready_for_review",
      matchScore: match?.score ?? null,
      matchedSkills: match?.matchedRequired || match?.matchedSkills || [],
      missingSkills: match?.missingRequired || match?.missingSkills || [],
      tailoredCoverLetter: application?.coverLetter || "",
      resumeSuggestions: application?.resumeSuggestions || [],
      applicationAnswers: application?.applicationAnswers || [],
      missingInformation: application?.missingInformation || [],

      job: {
        title:
          normalizedJob.title ||
          job?.title ||
          job?.role ||
          null,

        company:
          normalizedJob.company ||
          job?.company?.display_name ||
          job?.company ||
          null,

        location:
          normalizedJob.location ||
          job?.location?.display_name ||
          job?.location ||
          null,
      },

      analysis,

      match,

      candidate: {
        name:
          profile.personal.name,

        careerGoal:
          careerContext.careerGoal,

        skills:
          careerContext.skills,

        resumeId:
          careerContext.resume.id,
      },

      application,
    };
  }
}

function generateFallbackApplication({ profile, careerContext, resume, job, analysis, match, screeningQuestions = [] }) {
  const candidateName = profile?.personal?.name || profile?.name || "Candidate";
  const company = job?.company?.display_name || job?.company || "Target Company";
  const role = job?.title || job?.role || "Target Role";
  const matchedSkills =
    Array.isArray(match?.matchedRequired) && match.matchedRequired.length > 0
      ? match.matchedRequired
      : Array.isArray(match?.matchedSkills) && match.matchedSkills.length > 0
      ? match.matchedSkills
      : Array.isArray(careerContext?.skills)
      ? careerContext.skills.slice(0, 5)
      : [];
  const missingSkills =
    Array.isArray(match?.missingRequired)
      ? match.missingRequired
      : Array.isArray(match?.missingSkills)
      ? match.missingSkills
      : [];

  const topSkillsStr = matchedSkills.length > 0 ? matchedSkills.join(", ") : "core technical competencies";

  const fitSummary = matchedSkills.length > 0
    ? `${candidateName} demonstrates verified alignment for the ${role} position at ${company}, bringing practical competencies in ${topSkillsStr}.`
    : `Candidate has foundational capabilities aligned with the ${role} position at ${company}.`;

  const resumeSuggestions = [
    `Highlight practical experience with ${topSkillsStr} prominently in your technical skills section.`,
    `Tailor project bullet points to emphasize impact directly relevant to ${role} responsibilities.`,
  ];

  const coverLetter = `Dear Hiring Team at ${company},

I am writing to express my enthusiastic interest in the ${role} position. With verified competencies in ${topSkillsStr}, I am eager to contribute effectively to your team's goals.

Throughout my technical journey, I have developed practical experience that aligns with the core requirements of this role. I look forward to the opportunity to discuss how my skill set and dedication can deliver immediate value to ${company}.

Sincerely,
${candidateName}`;

  let applicationAnswers;

  if (Array.isArray(screeningQuestions) && screeningQuestions.length > 0) {
    applicationAnswers = screeningQuestions.map((q) => {
      const qText = String(q.question || "").toLowerCase();
      let answer;

      if (qText.includes("why") || qText.includes("interest")) {
        answer = `I am interested in ${company}'s work and want to apply my expertise in ${topSkillsStr} to contribute to high-impact technical initiatives.`;
      } else if (qText.includes("fit") || qText.includes("qualification") || qText.includes("strength")) {
        answer = `My verified competencies in ${topSkillsStr} directly address the core requirements for the ${role} position.`;
      } else if (qText.includes("experience") || qText.includes("years")) {
        const years = resume?.parsedData?.experience?.estimatedYears || 3;
        answer = `I have approximately ${years}+ years of demonstrated technical experience aligned with software engineering responsibilities.`;
      } else if (Array.isArray(q.options) && q.options.length > 0) {
        answer = `Requires candidate review (Options: ${q.options.join(", ")}).`;
      } else {
        answer = `Requires candidate review: Information not specified in candidate profile/resume. Please review and confirm.`;
      }

      return {
        question: q.question,
        answer,
        ...(Array.isArray(q.options) ? { options: q.options } : {}),
      };
    });
  } else {
    applicationAnswers = [
      {
        question: `Why are you interested in joining ${company}?`,
        answer: `I am interested in ${company}'s work and want to apply my expertise in ${topSkillsStr} to contribute to high-impact technical initiatives.`,
      },
      {
        question: `What makes you a great fit for the ${role} role?`,
        answer: `My verified competencies in ${topSkillsStr} directly address the core requirements for this position.`,
      },
      {
        question: `Do you have the required certifications or specialized licenses?`,
        answer: `Requires candidate review. Please verify against your official documentation.`,
      },
    ];
  }

  const missingInformation = missingSkills.map(
    (skill) => `Verify or add practical project context for ${skill}`
  );

  return normalizeApplication({
    fitSummary,
    resumeSuggestions,
    coverLetter,
    applicationAnswers,
    missingInformation,
  });
}

module.exports = {
  JobApplicationService,

  jobApplicationService:
    new JobApplicationService(),
};
