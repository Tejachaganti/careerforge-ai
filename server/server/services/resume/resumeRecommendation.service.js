"use strict";

/**
 * Generates evidence-grounded, conditional recommendations across all core resume sections,
 * explicit analysis limitations/transparency warnings, and version-to-version diff intelligence.
 */

function buildEvidenceRecommendations({
  parsedData = {},
  ats = {},
  previousRecommendations = [],
} = {}) {
  const recommendations = [];
  const sections = parsedData.sections || {};
  const skillEvidence = ats.skillEvidence || {};
  const jd = ats.parsedJobDescription || {};
  const diag = parsedData.extractionDiagnostics || {};
  const categoryScores = ats.categoryScores || {};

  // 1. Summary
  if (!sections.summary || sections.summary.length < 40) {
    recommendations.push({
      id: "rec-summary-missing",
      category: "Summary",
      title: "Add a concise role-focused professional summary",
      finding: "No dedicated Summary / Profile section was extracted.",
      supportingEvidence: "Sections detected: " + (diag.presentSections?.join(", ") || "header only"),
      reason: "Recruiters and ATS scanners rely on the top summary to anchor role identity within seconds.",
      priority: "Medium",
      suggestedImprovement: "Add a 2–3 sentence summary highlighting your current academic/work focus and core technologies directly verified in your resume.",
      expectedImpact: "Improves role relevance framing without introducing unverified claims.",
      confidence: 88,
      conditional: false,
      currentSnippet: sections.summary || "No summary section detected.",
    });
  }

  // 2. Skills & Tools
  const unsubstantiated = skillEvidence.declaredWithoutEvidence || [];
  if (unsubstantiated.length > 0) {
    const sample = unsubstantiated.slice(0, 4).map((s) => s.skill).join(", ");
    recommendations.push({
      id: "rec-skills-unsubstantiated",
      category: "Skills & Tools",
      title: "Substantiate declared skills with project or work examples",
      finding: `${unsubstantiated.length} skill(s) (${sample}) appear only in the Skills section without supporting usage evidence.`,
      supportingEvidence: `Skills section declares: ${sample}; missing from Experience, Internships, and Projects.`,
      reason: "ATS and technical reviewers discount standalone skill lists unless backed by applied work or project bullets.",
      priority: "High",
      suggestedImprovement: `If you actually built software using ${sample}, mention specifically where and how you applied them in a work or project bullet.`,
      expectedImpact: "Elevates skill credibility from list-only to demonstrated competence.",
      confidence: 90,
      conditional: true,
      currentSnippet: `Listed in Skills: ${sample}`,
    });
  }

  // 3. Work Experience
  const expHighlights = parsedData.experience?.highlights || [];
  if (!parsedData.experience?.hasWorkHistory && !parsedData.internships?.hasInternships) {
    recommendations.push({
      id: "rec-experience-absent",
      category: "Work Experience",
      title: "Document practical engineering or internship contributions",
      finding: "No structured work experience or internship section was identified.",
      supportingEvidence: "Experience and Internships sections are absent or empty.",
      reason: "Structured experience blocks establish production delivery context and engineering ownership.",
      priority: "High",
      suggestedImprovement: "If you have completed internships, freelance projects, or campus engineering roles, add an Experience or Internships section with dates and measurable bullets.",
      expectedImpact: "Unlocks higher weighting across experience and recruiter screening criteria.",
      confidence: 85,
      conditional: true,
      currentSnippet: "No structured Work Experience or Internships section found.",
    });
  } else if (expHighlights.length > 0 && categoryScores.achievements < 70) {
    recommendations.push({
      id: "rec-experience-metrics",
      category: "Work Experience",
      title: "Quantify verified outcomes in existing role bullets",
      finding: "Experience bullets describe responsibilities cleanly but show low density of measurable outcomes.",
      supportingEvidence: `Reviewed bullet: "${expHighlights[0].slice(0, 140)}"`,
      reason: "Concrete metrics help reviewers gauge technical scale and reliability.",
      priority: "High",
      suggestedImprovement: `If you measured latency, test coverage, throughput, or user scale on this item ("${expHighlights[0].slice(0, 90)}..."), state the actual verified figure rather than leaving the outcome qualitative.`,
      expectedImpact: "Strengthens Achievement & Impact score without fabricating numbers.",
      confidence: 84,
      conditional: true,
      currentSnippet: expHighlights[0],
    });
  }

  // 4. Internships
  if (!parsedData.internships?.hasInternships && !parsedData.experience?.hasWorkHistory) {
    recommendations.push({
      id: "rec-internships-section",
      category: "Internships",
      title: "Include internship or industrial training if completed",
      finding: "No dedicated internship entry was extracted.",
      supportingEvidence: "Internships section is not present in extracted sections.",
      reason: "For entry-level and recent graduate roles, internships differentiate production readiness from coursework alone.",
      priority: "Medium",
      suggestedImprovement: "If you completed an internship, co-op, or industrial training program, list organization, dates, and deliverables under Internships.",
      expectedImpact: "Strengthens early-career eligibility for fresher software roles.",
      confidence: 82,
      conditional: true,
      currentSnippet: "No internship entries extracted.",
    });
  }

  // 5. Projects
  const projCount = Math.max(parsedData.projects?.projectItems?.length || 0, parsedData.projects?.entries?.length || 0);
  if (projCount === 0) {
    recommendations.push({
      id: "rec-projects-missing",
      category: "Projects",
      title: "Add structured technical projects with stack and repositories",
      finding: "No dedicated project entries or technical build highlights were extracted.",
      supportingEvidence: `Projects section text length: ${(sections.projects || "").length} chars.`,
      reason: "Projects validate hands-on architecture, debugging, and API/UI engineering capability.",
      priority: "High",
      suggestedImprovement: "Add 2–3 real projects you built, stating your role, tech stack, architecture decisions, and public repository link if available.",
      expectedImpact: "Raises Project Relevance and provides evidence for declared skills.",
      confidence: 90,
      conditional: false,
      currentSnippet: "No project entries extracted.",
    });
  } else if ((parsedData.projects?.entries || []).some((e) => !e.links?.length)) {
    recommendations.push({
      id: "rec-projects-links",
      category: "Projects",
      title: "Attach live demo or source links to project entries where public",
      finding: "One or more project headings lack a verifiable URL or GitHub reference.",
      supportingEvidence: `Project detected: "${parsedData.projects.entries[0]?.name || "Project entry"}"`,
      reason: "Verifiable links increase reviewer trust and technical transparency.",
      priority: "Low",
      suggestedImprovement: "If a project repository or live deployment is publicly shareable, include its clean link beside the project title.",
      expectedImpact: "Improves technical verification confidence.",
      confidence: 78,
      conditional: true,
      currentSnippet: parsedData.projects.entries[0]?.name || "",
    });
  }

  // 6. Certifications & 7. Achievements
  if (!parsedData.certifications?.hasCertifications) {
    recommendations.push({
      id: "rec-certifications-none",
      category: "Certifications",
      title: "List valid credentials or completed technical certifications if applicable",
      finding: "No formal Certifications section or recognized credential was detected.",
      supportingEvidence: "Certifications section not detected in document.",
      reason: "Verified credentials reinforce cloud, security, or platform specialization when targeting specialized roles.",
      priority: "Low",
      suggestedImprovement: "If you hold active cloud, security, or platform certifications, include a brief Certifications section with issuer and date.",
      expectedImpact: "Adds supporting proof for cloud/platform roles.",
      confidence: 74,
      conditional: true,
      currentSnippet: "No certifications extracted.",
    });
  }

  if (!parsedData.achievements?.hasAchievements && categoryScores.achievements < 75) {
    recommendations.push({
      id: "rec-achievements-none",
      category: "Achievements",
      title: "Surface verifiable honors, rankings, or recognition if earned",
      finding: "No dedicated Achievements/Awards section or academic/competitive milestone was detected.",
      supportingEvidence: `Achievement impact score estimated at ${categoryScores.achievements ?? 0}/100.`,
      reason: "Hackathon placements, scholarships, or engineering awards provide credible differentiation.",
      priority: "Low",
      suggestedImprovement: "If you have earned hackathons, dean's list recognition, publications, or workplace awards, highlight them concisely.",
      expectedImpact: "Enhances Achievement & Impact quality score.",
      confidence: 75,
      conditional: true,
      currentSnippet: "No awards or achievements extracted.",
    });
  }

  // 8. Formatting & Parsing
  if ((diag.emptySections?.length || 0) > 0 || (diag.duplicateSections?.length || 0) > 0 || diag.isLowQualityExtraction) {
    recommendations.push({
      id: "rec-formatting-parsing",
      category: "Formatting & Parsing",
      title: "Resolve resume structure and parsing ambiguities",
      finding: (diag.warnings || []).join(" ") || "Structural formatting warnings detected during extraction.",
      supportingEvidence: `Empty sections: [${(diag.emptySections || []).join(", ")}], Duplicates: [${(diag.duplicateSections || []).join(", ")}].`,
      reason: "Empty headings, duplicate section titles, or dense unformatted blocks cause ATS parsers to misclassify experience.",
      priority: "High",
      suggestedImprovement: "Use standard single headings (Summary, Skills, Experience, Projects, Education), remove blank sections, and export text-based PDF/DOCX instead of scanned images.",
      expectedImpact: "Increases parsing completeness and analysis confidence.",
      confidence: 92,
      conditional: false,
      currentSnippet: (diag.warnings || [])[0] || "Structural parsing warning.",
    });
  }

  // 9. Keywords & 10. JD Relevance
  if (jd.hasJobDescription && (ats.jdComparison?.missingRequired?.length || 0) > 0) {
    const missingList = ats.jdComparison.missingRequired.slice(0, 6).join(", ");
    recommendations.push({
      id: "rec-jd-required-gaps",
      category: "Job Description Relevance",
      title: "Address missing required qualifications from target job description",
      finding: `${ats.jdComparison.missingRequired.length} required skill(s) from the target job description were not found in your resume: ${missingList}.`,
      supportingEvidence: `Target JD (${jd.targetRole || "Target Role"}) lists required terms not verified in resume sections.`,
      reason: "Automated ATS filters rank candidates heavily on required technical alignment.",
      priority: "High",
      suggestedImprovement: `Only if you genuinely possess experience in ${missingList}, add explicit bullets showing where you used them; otherwise prioritize building evidence in those areas before applying.`,
      expectedImpact: "Directly improves Required Skill Alignment and overall estimated ATS fit.",
      confidence: 91,
      conditional: true,
      currentSnippet: `Missing JD requirements: ${missingList}`,
    });
  } else if (!jd.hasJobDescription && (ats.missingSkills?.length || 0) > 0) {
    recommendations.push({
      id: "rec-keywords-no-jd",
      category: "Keywords",
      title: "Provide a target Job Description for accurate keyword benchmarking",
      finding: "Keyword matching ran against general engineering benchmarks because no target job description was supplied.",
      supportingEvidence: "jobDescription input is empty.",
      reason: "Generic keyword lists cannot measure true fit against a specific employer requisition.",
      priority: "Medium",
      suggestedImprovement: "Paste the target job description before re-analyzing so required vs preferred skills and role keywords can be evaluated accurately.",
      expectedImpact: "Raises Analysis Confidence and tailors gap detection.",
      confidence: 95,
      conditional: false,
      currentSnippet: "No target job description attached.",
    });
  }

  // Track which previously flagged recommendation IDs are now resolved in this version
  const openIds = new Set(recommendations.map((r) => r.id));
  const resolvedPreviousIds = (Array.isArray(previousRecommendations) ? previousRecommendations : [])
    .map((item) => (typeof item === "string" ? item : item?.id))
    .filter((id) => id && !openIds.has(id));

  return {
    structuredRecommendations: recommendations,
    resolvedPreviousIds,
  };
}

function buildAnalysisLimitations({
  parsedData = {},
  ats = {},
  ragStatus = {},
  aiStatus = {},
} = {}) {
  const limitations = [];
  const diag = parsedData.extractionDiagnostics || {};
  const jd = ats.parsedJobDescription || {};
  const declaredOnly = ats.skillEvidence?.declaredWithoutEvidence || [];

  if (!jd.hasJobDescription) {
    limitations.push({
      code: "NO_JOB_DESCRIPTION",
      severity: "warning",
      title: "No target job description supplied",
      detail: "Role-specific required/preferred skill match could not be evaluated; overall ATS score reflects general structural and technical readiness only.",
    });
  }

  if (diag.isLowQualityExtraction || (diag.completenessPercent ?? 100) < 60) {
    limitations.push({
      code: "INCOMPLETE_EXTRACTION",
      severity: "warning",
      title: "Incomplete resume structure extracted",
      detail: `Extraction completeness is ${diag.completenessPercent ?? 0}%. Missing core sections: ${(diag.missingSections || []).join(", ") || "none"}. Confidence has been reduced accordingly.`,
    });
  }

  for (const warn of diag.warnings || []) {
    limitations.push({
      code: "PARSING_WARNING",
      severity: "info",
      title: "Document parsing notice",
      detail: warn,
    });
  }

  if (declaredOnly.length > 0) {
    limitations.push({
      code: "UNSUBSTANTIATED_SKILLS",
      severity: "info",
      title: "Listed skills lack project or experience evidence",
      detail: `${declaredOnly.length} skill(s) (${declaredOnly.slice(0, 5).map((s) => s.skill).join(", ")}) were listed only under Skills with no supporting bullets in Experience, Internships, or Projects.`,
    });
  }

  if (ragStatus.embeddingStatus === "embedding_unavailable" || ragStatus.mode === "hybrid_lexical_section_fallback" || ragStatus.mode === "document_context_fallback") {
    limitations.push({
      code: "RAG_FALLBACK_ACTIVE",
      severity: "info",
      title: "Semantic vector index fallback active",
      detail: "Embedding search was unavailable or skipped; retrieval used section-aware lexical hybrid matching across your uploaded resume sections.",
    });
  }

  if (aiStatus && aiStatus.attempted && !aiStatus.succeeded) {
    limitations.push({
      code: "AI_REVIEW_DETERMINISTIC_FALLBACK",
      severity: "warning",
      title: "AI semantic narrative unavailable — deterministic analysis active",
      detail: `Live AI review failed or hit provider limits (${aiStatus.errorCode || "PROVIDER_UNAVAILABLE"}). All scores, skills evidence, and recommendations shown come from deterministic evidence inspection.`,
    });
  }

  return limitations;
}

function computeResumeVersionDiff(left = {}, right = {}) {
  const leftAts = left.ats || left.analysis || {};
  const rightAts = right.ats || right.analysis || {};
  const leftParsed = left.parsedData || left.extractedData || {};
  const rightParsed = right.parsedData || right.extractedData || {};

  const leftCategories = leftAts.categoryScores || {};
  const rightCategories = rightAts.categoryScores || {};

  const scoreChange = (rightAts.overallScore || 0) - (leftAts.overallScore || 0);
  const improvedCategories = Object.keys(rightCategories).filter(
    (key) => (rightCategories[key] ?? 0) > (leftCategories[key] ?? 0)
  );
  const declinedCategories = Object.keys(rightCategories).filter(
    (key) => (rightCategories[key] ?? 0) < (leftCategories[key] ?? 0)
  );

  const leftSkills = new Set((leftParsed.skills?.allSkills || []).map((s) => s.toLowerCase()));
  const rightSkills = new Set((rightParsed.skills?.allSkills || []).map((s) => s.toLowerCase()));
  const addedSkills = [...rightSkills].filter((s) => !leftSkills.has(s));
  const removedSkills = [...leftSkills].filter((s) => !rightSkills.has(s));

  const leftWeaknesses = Array.isArray(leftAts.weaknesses) ? leftAts.weaknesses : [];
  const rightWeaknesses = Array.isArray(rightAts.weaknesses) ? rightAts.weaknesses : [];
  const resolvedWeaknesses = leftWeaknesses.filter((w) => !rightWeaknesses.includes(w));
  const remainingWeaknesses = rightWeaknesses;

  const leftRecs = Array.isArray(leftAts.structuredRecommendations) ? leftAts.structuredRecommendations : [];
  const rightRecs = Array.isArray(rightAts.structuredRecommendations) ? rightAts.structuredRecommendations : [];
  const rightRecIds = new Set(rightRecs.map((r) => r.id));
  const resolvedRecommendations = leftRecs.filter((r) => !rightRecIds.has(r.id)).map((r) => ({ id: r.id, title: r.title, category: r.category }));
  const remainingRecommendations = rightRecs.map((r) => ({ id: r.id, title: r.title, category: r.category, priority: r.priority }));

  const leftBulletCount = (leftParsed.experience?.highlights?.length || 0) + (leftParsed.projects?.projectItems?.length || 0);
  const rightBulletCount = (rightParsed.experience?.highlights?.length || 0) + (rightParsed.projects?.projectItems?.length || 0);

  const leftSections = new Set(leftParsed.extractionDiagnostics?.presentSections || []);
  const rightSections = new Set(rightParsed.extractionDiagnostics?.presentSections || []);
  const addedSections = [...rightSections].filter((s) => !leftSections.has(s));

  const jobCompatibilityDelta = (typeof leftAts.matchRate === "number" && typeof rightAts.matchRate === "number")
    ? rightAts.matchRate - leftAts.matchRate
    : null;
  const confidenceDelta = (typeof leftAts.confidence?.score === "number" && typeof rightAts.confidence?.score === "number")
    ? rightAts.confidence.score - leftAts.confidence.score
    : null;

  return {
    scoreChange,
    improvedCategories,
    declinedCategories,
    addedSkills,
    removedSkills,
    addedSections,
    bulletDelta: rightBulletCount - leftBulletCount,
    resolvedWeaknesses,
    remainingWeaknesses,
    resolvedRecommendations,
    remainingRecommendations,
    jobCompatibilityDelta,
    confidenceDelta,
    summary: `Score changed by ${scoreChange >= 0 ? "+" : ""}${scoreChange} points; ${addedSkills.length} skill(s) added; ${resolvedWeaknesses.length} prior weakness(es) resolved.`,
  };
}

module.exports = {
  buildEvidenceRecommendations,
  buildAnalysisLimitations,
  computeResumeVersionDiff,
};
