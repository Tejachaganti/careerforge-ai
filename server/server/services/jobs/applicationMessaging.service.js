"use strict";

const AI = require("../../ai");
const { careerContextService } = require("../career/careerContext.service");
const { resumeRepository } = require("../../repositories/resume.repository");

class ApplicationWritingError extends Error {
  constructor(message, { code = "WRITING_GENERATION_FAILED", statusCode = 502 } = {}) {
    super(message);
    this.name = "ApplicationWritingError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const ORCHESTRATION_TRACE_PATTERNS = [
  /^\s*#{1,6}\s*(?:ui\s*(?:&|and)\s*navigation|general career assistant|resume intelligence|job matching|career intelligence|career web research|notification|application|learning|coding|interview|communication|profile intelligence)\s+agent\b/im,
  /\bNavigation Action\s*:/i,
  /\bNavigation Preference\s*:/i,
  /\bCandidate requested UI navigation, screen focus, or sidebar customization\b/i,
  /\bExecuted request across authorized domain tools\b/i,
  /^\s*\{\s*"(?:intent|agent|agentName|toolsUsed|uiActions|stepResults|executionPlan)"\s*:/i,
  /\b(?:toolCallCount|executionPlan|requiresHumanApproval)\b/i,
];

function containsOrchestrationArtifacts(text) {
  if (!text || typeof text !== "string") return false;
  return ORCHESTRATION_TRACE_PATTERNS.some((pattern) => pattern.test(text));
}

function stripFormattingArtifacts(rawText) {
  let text = String(rawText || "").trim();
  // Remove reasoning/thinking XML blocks if any escaped AIEngine
  text = text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .trim();

  // Strip surrounding markdown code fences
  text = text.replace(/^```(?:[a-z]+)?\s*/i, "").replace(/\s*```$/i, "").trim();

  // Strip wrapping triple quotes if model echoed them
  if (text.startsWith('"""') && text.endsWith('"""') && text.length > 6) {
    text = text.slice(3, -3).trim();
  }

  return text;
}

function validateAndNormalizeWriting(rawText, { format = "cover_letter" } = {}) {
  const cleaned = stripFormattingArtifacts(rawText);

  if (!cleaned || cleaned.length < 40) {
    throw new ApplicationWritingError(
      `Generated ${format === "email" ? "email" : "cover letter"} was empty or too short.`,
      { code: "AI_EMPTY_RESPONSE", statusCode: 502 }
    );
  }

  if (containsOrchestrationArtifacts(cleaned)) {
    throw new ApplicationWritingError(
      "AI response contained internal routing/navigation metadata instead of professional writing.",
      { code: "INVALID_WRITING_OUTPUT", statusCode: 502 }
    );
  }

  return cleaned;
}

function extractVerifiedCandidateDetails({ context, resume, candidateHighlights }) {
  const personal = context?.profile?.personal || {};
  const parsed = resume?.parsedData || {};
  const skills = Array.isArray(context?.skills) && context.skills.length > 0
    ? context.skills
    : (Array.isArray(parsed?.skills?.allSkills) ? parsed.skills.allSkills : []);

  const highlights = Array.isArray(parsed?.experience?.highlights)
    ? parsed.experience.highlights.slice(0, 4)
    : [];

  const projects = Array.isArray(parsed?.projects?.projectItems)
    ? parsed.projects.projectItems.slice(0, 3)
    : [];

  const certs = Array.isArray(parsed?.certifications?.items)
    ? parsed.certifications.items.slice(0, 3)
    : [];

  return {
    name: personal.name || parsed?.contact?.name || "Candidate",
    email: personal.email || parsed?.contact?.email || "",
    phone: personal.phone || parsed?.contact?.phone || "",
    location: personal.location || context?.profile?.location || "",
    careerGoal: context?.careerGoal || "",
    skills: skills.slice(0, 14),
    highlights,
    projects,
    certifications: certs,
    customHighlights: typeof candidateHighlights === "string" ? candidateHighlights.trim().slice(0, 1500) : "",
    estimatedYears: parsed?.experience?.estimatedYears || 0,
    detectedRoles: Array.isArray(parsed?.experience?.detectedRoles) ? parsed.experience.detectedRoles : [],
  };
}

function computeStats(text) {
  const normalized = String(text || "");
  const trimmed = normalized.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  return {
    wordCount,
    charCount: normalized.length,
  };
}

function isNonRetryableProviderError(err) {
  const code = String(err?.code || "").toUpperCase();
  if ([
    "AI_CREDITS_EXHAUSTED",
    "AI_DAILY_QUOTA_EXHAUSTED",
    "AI_AUTH_FAILED",
    "AI_FORBIDDEN",
    "AI_MODEL_NOT_FOUND",
    "AI_CONTEXT_LENGTH_EXCEEDED",
    "AI_PROMPT_TOO_LARGE",
    "AI_INVALID_REQUEST",
  ].includes(code)) {
    return true;
  }
  const status = Number(err?.status || err?.statusCode || 0);
  return [400, 401, 402, 403, 404, 429].includes(status) && err?.retryable === false;
}

class ApplicationMessagingService {
  constructor({ ai = AI, careerContext = careerContextService, resumes = resumeRepository } = {}) {
    this.ai = ai;
    this.careerContext = careerContext;
    this.resumes = resumes;
  }

  async loadCandidateEvidence(userId, candidateHighlights = "") {
    let context = null;
    let resume = null;

    if (userId) {
      try {
        context = await this.careerContext.getContext(userId);
      } catch (_) {}

      try {
        if (context?.resume?.id) {
          resume = await this.resumes.findById(context.resume.id, userId);
        } else if (typeof this.resumes.getLatestResume === "function") {
          resume = await this.resumes.getLatestResume(userId);
        }
      } catch (_) {}
    }

    return extractVerifiedCandidateDetails({ context, resume, candidateHighlights });
  }

  buildGenerationPrompt({
    format,
    jobTitle,
    company,
    location,
    jobDescription,
    tone,
    length,
    focusArea,
    emailSubject,
    candidate,
  }) {
    const today = new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    const evidenceLines = [];
    if (candidate.skills.length > 0) {
      evidenceLines.push(`Verified Skills: ${candidate.skills.join(", ")}`);
    }
    if (candidate.detectedRoles.length > 0) {
      evidenceLines.push(`Roles in Profile/Resume: ${candidate.detectedRoles.join(", ")}${candidate.estimatedYears ? ` (~${candidate.estimatedYears} yrs)` : ""}`);
    }
    if (candidate.highlights.length > 0) {
      evidenceLines.push(`Verified Experience Highlights: ${candidate.highlights.join("; ")}`);
    }
    if (candidate.projects.length > 0) {
      evidenceLines.push(`Verified Projects: ${candidate.projects.join("; ")}`);
    }
    if (candidate.certifications.length > 0) {
      evidenceLines.push(`Certifications: ${candidate.certifications.join(", ")}`);
    }
    if (candidate.customHighlights) {
      evidenceLines.push(`Additional Candidate Evidence: ${candidate.customHighlights}`);
    }

    const evidenceBlock = evidenceLines.length > 0
      ? evidenceLines.join("\n")
      : "No formal prior employment history listed; highlight verified core capabilities honestly without inventing companies, titles, degrees, or metrics.";

    const jdBlock = String(jobDescription || "").trim().slice(0, 750) || `${jobTitle} at ${company}`;

    if (format === "email") {
      const targetWords = length === "direct" ? "80-110 words" : "130-180 words";
      return `Write a ${tone} recruiter application email (${targetWords}, emphasis: ${focusArea}) using ONLY verified candidate facts below (no placeholders, no invented experience/metrics, no markdown fences or agent headers).

Role: ${jobTitle} | Company: ${company}${location ? ` | Location: ${location}` : ""}
Subject Context: ${emailSubject || `Application: ${jobTitle} - ${candidate.name}`}
JD Summary: ${jdBlock}

Candidate: ${candidate.name}${candidate.email ? ` | ${candidate.email}` : ""}${candidate.phone ? ` | ${candidate.phone}` : ""}${candidate.location ? ` | ${candidate.location}` : ""}
${evidenceBlock}

Include: "Dear Hiring Team at ${company},", role alignment with verified skills/projects, brief note that the resume is attached/available, and sign-off "Best regards,\n${candidate.name}".`;
    }

    const targetWords = length === "short" ? "170-220 words" : "240-320 words";
    const contactHeader = [candidate.name, candidate.email, candidate.phone, candidate.location, today].filter(Boolean).join(" | ");

    return `Write a ${tone} cover letter (${targetWords}, emphasis: ${focusArea}) using ONLY verified facts below. No placeholders like [Company], NEVER invent degrees, roles, or metrics, and no markdown fences or agent headers.

Applicant Header: ${contactHeader}
Role: ${jobTitle} at ${company}${location ? ` (${location})` : ""}
JD Summary: ${jdBlock}

Verified Evidence:
${evidenceBlock}

Structure: header line, "Dear Hiring Team at ${company},", concise opening + 1-2 alignment paragraphs + closing with "Sincerely,\n${candidate.name}".`;
  }

  async invokeWithBoundedRecovery(messages, { format, mode, requestPath }) {
    let lastError = null;
    const maxAttempts = 2; // 1 primary + at most 1 bounded recovery attempt on invalid/empty output

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const attemptMessages = attempt === 1
        ? messages
        : [
            ...messages,
            {
              role: "user",
              content: `Your previous output was rejected because it was empty or contained non-letter system metadata. Return ONLY the clean final ${format === "email" ? "application email" : "cover letter"} prose with zero meta commentary.`,
            },
          ];

      try {
        const raw = await this.ai.generate(attemptMessages, {
          temperature: mode === "improve" ? 0.25 : 0.35,
          maxTokens: 3200,
          maxPromptTokens: 4000,
          modelKwargs: { reasoning: { effort: "low" } },
          requestPath,
        });

        const content = validateAndNormalizeWriting(raw, { format, mode });
        return content;
      } catch (err) {
        lastError = err;
        if (isNonRetryableProviderError(err)) {
          throw new ApplicationWritingError(
            "AI writing assistant is temporarily unavailable due to provider quota or credit limits. Your existing draft has been preserved.",
            { code: err.code || "AI_PROVIDER_UNAVAILABLE", statusCode: err.status || 503 }
          );
        }
        if (err instanceof ApplicationWritingError && attempt < maxAttempts) {
          continue;
        }
        if (attempt >= maxAttempts) {
          break;
        }
      }
    }

    if (lastError instanceof ApplicationWritingError) {
      throw lastError;
    }

    throw new ApplicationWritingError(
      lastError?.message || "Unable to generate application writing right now. Please retry shortly.",
      { code: lastError?.code || "WRITING_GENERATION_FAILED", statusCode: lastError?.status || 502 }
    );
  }

  async generateMessage({
    userId,
    format = "cover_letter",
    jobTitle = "",
    company = "",
    location = "",
    jobDescription = "",
    tone = "professional",
    length = "standard",
    focusArea = "skills",
    emailSubject = "",
    candidateHighlights = "",
  } = {}) {
    if (!userId) {
      throw new ApplicationWritingError("Authentication required.", { code: "UNAUTHORIZED", statusCode: 401 });
    }

    const normalizedFormat = String(format || "cover_letter").toLowerCase().trim() === "email" ? "email" : "cover_letter";
    const resolvedRole = String(jobTitle || "").trim();
    const resolvedCompany = String(company || "").trim();

    if (!resolvedRole || !resolvedCompany) {
      throw new ApplicationWritingError("Target job title and company name are required.", {
        code: "INVALID_INPUT",
        statusCode: 400,
      });
    }

    const candidate = await this.loadCandidateEvidence(userId, candidateHighlights);
    const prompt = this.buildGenerationPrompt({
      format: normalizedFormat,
      jobTitle: resolvedRole,
      company: resolvedCompany,
      location: String(location || "").trim(),
      jobDescription: String(jobDescription || "").trim(),
      tone: String(tone || "professional").trim(),
      length: String(length || (normalizedFormat === "email" ? "short" : "standard")).trim(),
      focusArea: String(focusArea || "skills").trim(),
      emailSubject: String(emailSubject || "").trim(),
      candidate,
    });

    const systemPrompt =
      normalizedFormat === "email"
        ? "You are an executive career writing specialist. Output ONLY the requested recruiter application email. Never emit agent names, navigation commands, JSON envelopes, or system traces."
        : "You are an executive cover letter writer. Output ONLY the requested job-specific cover letter. Never emit agent names, navigation commands, JSON envelopes, or system traces.";

    const content = await this.invokeWithBoundedRecovery(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
      {
        format: normalizedFormat,
        mode: "generate",
        requestPath: normalizedFormat === "email" ? "application_email_generate" : "application_cover_letter_generate",
      }
    );

    const resolvedSubject = normalizedFormat === "email"
      ? (String(emailSubject || "").trim() || `Application: ${resolvedRole} - ${candidate.name}`)
      : null;

    return {
      format: normalizedFormat,
      content,
      subject: resolvedSubject,
      candidateName: candidate.name,
      grounded: true,
      ...computeStats(content),
    };
  }

  async improveMessage({
    userId,
    format = "cover_letter",
    draft = "",
    instruction = "",
    goalLabel = "",
    jobTitle = "",
    company = "",
  } = {}) {
    if (!userId) {
      throw new ApplicationWritingError("Authentication required.", { code: "UNAUTHORIZED", statusCode: 401 });
    }

    const normalizedFormat = String(format || "cover_letter").toLowerCase().trim() === "email" ? "email" : "cover_letter";
    const cleanDraft = String(draft || "").trim();

    if (!cleanDraft || cleanDraft.length < 15) {
      throw new ApplicationWritingError("Please enter or generate a draft before requesting AI improvements.", {
        code: "INVALID_INPUT",
        statusCode: 400,
      });
    }

    if (containsOrchestrationArtifacts(cleanDraft)) {
      throw new ApplicationWritingError("Current draft contains invalid system text rather than application writing. Please regenerate a clean draft first.", {
        code: "INVALID_DRAFT",
        statusCode: 400,
      });
    }

    const resolvedInstruction = String(instruction || goalLabel || "Improve clarity, flow, and professional tone.").trim();

    const prompt = `Revise the following ${normalizedFormat === "email" ? "Application Email" : "Cover Letter"} according to the requested goal.

REVISION GOAL:
${resolvedInstruction}

TARGET CONTEXT:
Role: ${String(jobTitle || "Target Role").trim()}
Company: ${String(company || "Target Company").trim()}

RULES:
- Preserve ALL factual details; never invent new employers, degrees, certifications, or fake metrics.
- Keep the candidate's voice and real contact details intact.
- Return ONLY the revised ${normalizedFormat === "email" ? "email body" : "cover letter"} with no preamble, no code fences, and no system/agent commentary.

CURRENT DRAFT:
"""
${cleanDraft.slice(0, 6000)}
"""`;

    const content = await this.invokeWithBoundedRecovery(
      [
        {
          role: "system",
          content: "You are a precise career writing editor. Return ONLY the improved cover letter or email text.",
        },
        { role: "user", content: prompt },
      ],
      {
        format: normalizedFormat,
        mode: "improve",
        requestPath: "application_writing_improve",
      }
    );

    return {
      format: normalizedFormat,
      content,
      goal: goalLabel || resolvedInstruction,
      ...computeStats(content),
    };
  }
}

module.exports = {
  ApplicationMessagingService,
  applicationMessagingService: new ApplicationMessagingService(),
  ApplicationWritingError,
  containsOrchestrationArtifacts,
  validateAndNormalizeWriting,
};
