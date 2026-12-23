"use strict";

/**
 * Compact and clean text safely, cutting at sentence or word boundary.
 */
function compactText(text, maxChars = 500) {
  if (!text || typeof text !== "string") return "";
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxChars) return cleaned;

  // Try to find the last sentence end before maxChars
  const cutTarget = maxChars - 3;
  const sentenceSlice = cleaned.slice(0, cutTarget);
  const lastPeriod = Math.max(
    sentenceSlice.lastIndexOf(". "),
    sentenceSlice.lastIndexOf("! "),
    sentenceSlice.lastIndexOf("? ")
  );

  if (lastPeriod > cutTarget * 0.6) {
    return cleaned.slice(0, lastPeriod + 1).trim();
  }

  // Otherwise cut at last space
  const lastSpace = sentenceSlice.lastIndexOf(" ");
  if (lastSpace > cutTarget * 0.5) {
    return `${cleaned.slice(0, lastSpace).trim()}...`;
  }

  return `${sentenceSlice.trim()}...`;
}

/**
 * Extract concise job highlights for prompt inclusion.
 */
function extractJobHighlights(job = {}, maxChars = 750) {
  const title = String(job.title || job.role || "").trim();
  const company = String(
    job.company?.display_name || job.company || ""
  ).trim();
  const location = String(
    job.location?.display_name || job.location || ""
  ).trim();
  const description = String(job.description || "").trim();

  const lines = [];
  if (title) lines.push(`Role: ${title}`);
  if (company) lines.push(`Company: ${company}`);
  if (location) lines.push(`Location: ${location}`);

  const headerLength = lines.join("\n").length;
  const remainingChars = Math.max(100, maxChars - headerLength - 20);

  if (description) {
    const compactedDesc = compactText(description, remainingChars);
    lines.push(`Requirements/Details: ${compactedDesc}`);
  }

  return lines.join("\n");
}

/**
 * Extract concise resume highlights for prompt inclusion.
 */
function extractResumeHighlights(resume = {}, maxChars = 350) {
  if (!resume || typeof resume !== "object") return "";

  const lines = [];

  // Summary
  const summary = String(
    resume.summary ||
      resume.review?.summary ||
      resume.ats?.summary ||
      ""
  ).trim();
  if (summary) {
    lines.push(`Summary: ${compactText(summary, 160)}`);
  }

  // Skills
  const skills = Array.isArray(resume.skills)
    ? resume.skills
    : Array.isArray(resume.ats?.matchedSkills)
    ? resume.ats.matchedSkills
    : [];

  if (skills.length > 0) {
    const topSkills = skills
      .slice(0, 10)
      .map((s) => (typeof s === "string" ? s : s?.name || ""))
      .filter(Boolean);
    if (topSkills.length > 0) {
      lines.push(`Skills: ${topSkills.join(", ")}`);
    }
  }

  // If no summary/skills from fields, use raw text fallback
  if (lines.length === 0 && (resume.text || resume.content)) {
    const rawText = String(resume.text || resume.content);
    return compactText(rawText, maxChars);
  }

  const combined = lines.join("\n");
  return combined.length <= maxChars ? combined : compactText(combined, maxChars);
}

/**
 * Extract candidate context highlights.
 */
function extractCandidateHighlights(candidate = {}, maxChars = 250) {
  if (!candidate || typeof candidate !== "object") return "";
  const lines = [];

  const name = String(
    candidate.name || candidate.profile?.personal?.name || ""
  ).trim();
  if (name) lines.push(`Name: ${name}`);

  const goal = String(
    candidate.careerGoal || candidate.targetRole || ""
  ).trim();
  if (goal) lines.push(`Target Role: ${goal}`);

  const skills = Array.isArray(candidate.skills)
    ? candidate.skills.slice(0, 12).join(", ")
    : String(candidate.skills || "").trim();
  if (skills) lines.push(`Skills: ${skills}`);

  const combined = lines.join("\n");
  return combined.length <= maxChars ? combined : compactText(combined, maxChars);
}

module.exports = {
  compactText,
  extractJobHighlights,
  extractResumeHighlights,
  extractCandidateHighlights,
};

