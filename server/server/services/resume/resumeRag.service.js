"use strict";

const { extractStructuredData, detectSectionsDetailed } = require("./resumeParser.service");
const { canonical: canonicalSkill } = require("../jobs/jobMatch.service");

const MAX_RESUME_CHUNK_TOKENS = 260;
const APPROX_CHARS_PER_TOKEN = 4;
const MAX_RESUME_CHUNK_CHARS = MAX_RESUME_CHUNK_TOKENS * APPROX_CHARS_PER_TOKEN; // 1040 chars

const SECTION_LABELS = Object.freeze({
  header: "Header & Contact",
  summary: "Professional Summary",
  skills: "Technical Skills",
  internships: "Internships",
  experience: "Work Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  achievements: "Achievements & Awards",
  other: "Additional Information",
});

const SECTION_QUERY_HINTS = Object.freeze({
  experience: /\b(work|experience|job|role|company|employer|responsib|impact|led|architected|managed|years)\b/i,
  internships: /\b(intern|internship|co-?op|trainee|apprentice)\b/i,
  projects: /\b(project|portfolio|built|created|github|prototype|capstone)\b/i,
  skills: /\b(skill|tech|stack|language|framework|database|tool|cloud|devops)\b/i,
  education: /\b(education|degree|university|college|b\.?tech|bachelor|master|gpa|cgpa|graduat)\b/i,
  certifications: /\b(certif|license|aws certified|cka|ckad|azure|credential)\b/i,
  achievements: /\b(award|honor|achievement|hackathon|dean|scholarship|publication)\b/i,
  summary: /\b(summary|objective|profile|overview|seniority)\b/i,
});

function estimateTokenCount(text) {
  return Math.ceil(String(text || "").length / APPROX_CHARS_PER_TOKEN);
}

function normalizeForDedup(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function extractQueryTerms(query) {
  const tokens = String(query || "").toLowerCase().match(/[a-z0-9+#.-]{2,}/g) || [];
  const stopWords = new Set([
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "about", "what", "which", "your", "resume", "candidate", "how",
  ]);
  const cleaned = tokens.filter((t) => !stopWords.has(t));
  const canonicals = cleaned.map((t) => canonicalSkill(t));
  return [...new Set([...cleaned, ...canonicals])];
}

function detectRelevantSections(query) {
  const matched = new Set();
  const q = String(query || "");
  for (const [section, regex] of Object.entries(SECTION_QUERY_HINTS)) {
    if (regex.test(q)) matched.add(section);
  }
  return matched;
}

function splitSectionIntoBoundedChunks(sectionKey, sectionText) {
  const raw = String(sectionText || "").trim();
  if (!raw) return [];

  const label = SECTION_LABELS[sectionKey] || sectionKey;
  const prefix = `[Section: ${label}]\n`;
  const maxBodyChars = Math.max(240, MAX_RESUME_CHUNK_CHARS - prefix.length);

  const lines = raw.split("\n").map((l) => l.trimEnd()).filter(Boolean);
  const chunks = [];
  let buffer = [];
  let currentLen = 0;

  const flush = () => {
    if (!buffer.length) return;
    const body = buffer.join("\n").trim();
    if (body) {
      chunks.push(`${prefix}${body}`);
    }
    buffer = [];
    currentLen = 0;
  };

  for (const line of lines) {
    if (line.length > maxBodyChars) {
      flush();
      for (let idx = 0; idx < line.length; idx += maxBodyChars) {
        const slice = line.slice(idx, idx + maxBodyChars).trim();
        if (slice) chunks.push(`${prefix}${slice}`);
      }
      continue;
    }

    if (currentLen > 0 && currentLen + line.length + 1 > maxBodyChars) {
      flush();
    }
    buffer.push(line);
    currentLen += line.length + 1;
  }
  flush();
  return chunks;
}

/**
 * Splits a resume into section-aware chunks guaranteed to stay within the
 * 300-token embedding cap while preserving section metadata for filtered hybrid retrieval.
 */
function createSectionAwareResumeChunks(document = {}, baseMetadata = {}) {
  const content = String(document.content || document.text || "").trim();
  if (!content) return [];

  const { sections, sectionOrder } = detectSectionsDetailed(content);
  const orderedKeys = [
    "header",
    ...sectionOrder,
    ...Object.keys(sections).filter((k) => k !== "header" && !sectionOrder.includes(k)),
  ];

  const uniqueKeys = [...new Set(orderedKeys)];
  const parsed = extractStructuredData(content);
  const knownSkills = parsed?.skills?.allSkills || [];

  const chunks = [];
  let globalIndex = 0;

  for (const sectionKey of uniqueKeys) {
    const body = sections[sectionKey];
    if (!body || !body.trim()) continue;

    const sectionChunks = splitSectionIntoBoundedChunks(sectionKey, body);
    for (const chunkText of sectionChunks) {
      const lower = chunkText.toLowerCase();
      const chunkSkills = knownSkills.filter((skill) => lower.includes(skill.toLowerCase()));
      const hasMetrics = /\b\d+(?:\.\d+)?%|\$\s*\d+|\b\d+\s*(?:x|ms|s|sec|users|requests|req\/s|engineers|teams|projects)\b/i.test(chunkText);
      const id = document.documentId
        ? `${document.documentId}:${document.version || 1}:${globalIndex}`
        : `resume-chunk:${globalIndex}`;

      chunks.push({
        id,
        pageContent: chunkText,
        metadata: {
          ...baseMetadata,
          userId: baseMetadata.userId ? String(baseMetadata.userId) : (document.userId ? String(document.userId) : undefined),
          documentId: baseMetadata.documentId || document.documentId,
          version: baseMetadata.version || document.version || 1,
          type: baseMetadata.type || "resume",
          chunkId: id,
          chunkIndex: globalIndex,
          section: sectionKey,
          sectionLabel: SECTION_LABELS[sectionKey] || sectionKey,
          skills: chunkSkills,
          hasMetrics,
          tokenEstimate: estimateTokenCount(chunkText),
        },
      });
      globalIndex += 1;
    }
  }

  return chunks;
}

function scoreChunkLexically(chunkText, chunkSection, queryTerms, preferredSections) {
  const lower = String(chunkText || "").toLowerCase();
  if (!lower) return { lexicalScore: 0, sectionRelevance: 0 };

  let termHits = 0;
  for (const term of queryTerms) {
    if (lower.includes(term)) termHits += 1;
  }
  const lexicalScore = queryTerms.length > 0 ? Math.min(1, termHits / Math.max(1, Math.min(queryTerms.length, 6))) : 0.25;
  const sectionRelevance = preferredSections.size === 0
    ? 0.2
    : (preferredSections.has(chunkSection) ? 1 : 0.1);

  return { lexicalScore, sectionRelevance };
}

/**
 * Hybrid retrieval combining vector search (user & document scoped) with lexical + section-aware scoring,
 * strict tenant isolation, deduplication, and explicit retrieval telemetry.
 */
async function retrieveResumeEvidence({
  userId,
  documentId,
  query,
  resumeText = "",
  knowledge = null,
  sectionFilter = null,
  topK = 12,
} = {}) {
  const normalizedUserId = userId ? String(userId).trim() : "";
  if (!normalizedUserId) {
    throw new Error("userId is required for isolated resume RAG retrieval.");
  }

  const normalizedQuery = String(query || "complete resume skills experience projects education").trim();
  const queryTerms = extractQueryTerms(normalizedQuery);
  const preferredSections = detectRelevantSections(normalizedQuery);

  let vectorHits = [];
  let embeddingStatus = "not_attempted";
  let retrievalErrorCode = null;

  if (knowledge && typeof knowledge.retrieve === "function" && documentId) {
    try {
      const metadataFilter = { documentId: String(documentId) };
      if (sectionFilter) metadataFilter.section = String(sectionFilter);
      const rawHits = await knowledge.retrieve(normalizedQuery.slice(0, 1200), {
        userId: normalizedUserId,
        type: "resume",
        metadata: metadataFilter,
        topK: Math.min(25, Math.max(topK * 2, 10)),
      });

      // Enforce hard tenant + document isolation even if store filter was mocked or bypassed
      vectorHits = (Array.isArray(rawHits) ? rawHits : []).filter((item) => {
        const meta = item?.metadata || {};
        if (meta.userId && String(meta.userId) !== normalizedUserId) return false;
        if (meta.documentId && String(meta.documentId) !== String(documentId)) return false;
        if (sectionFilter && meta.section && meta.section !== sectionFilter) return false;
        return Boolean(item?.content);
      });
      embeddingStatus = vectorHits.length > 0 ? "vector_active" : "vector_empty";
    } catch (err) {
      embeddingStatus = "embedding_unavailable";
      retrievalErrorCode = err?.code || "VECTOR_RETRIEVAL_FAILED";
    }
  }

  // Deterministic section chunks from the persisted/uploaded resume text ensure completeness + lexical fusion
  const localChunks = resumeText
    ? createSectionAwareResumeChunks({ content: resumeText, documentId, userId: normalizedUserId })
        .filter((c) => !sectionFilter || c.metadata.section === sectionFilter)
    : [];

  const mergedByKey = new Map();

  for (const hit of vectorHits) {
    const dedupKey = normalizeForDedup(hit.content);
    if (!dedupKey) continue;
    const section = hit.metadata?.section || "other";
    const { lexicalScore, sectionRelevance } = scoreChunkLexically(hit.content, section, queryTerms, preferredSections);
    const vectorScore = Number.isFinite(Number(hit.score)) ? Math.max(0, Math.min(1, Number(hit.score))) : 0.7;
    const combinedScore = Number((vectorScore * 0.55 + lexicalScore * 0.3 + sectionRelevance * 0.15).toFixed(4));

    mergedByKey.set(dedupKey, {
      id: hit.metadata?.chunkId || hit.metadata?.id || `vec-${mergedByKey.size + 1}`,
      section,
      sectionLabel: hit.metadata?.sectionLabel || SECTION_LABELS[section] || section,
      content: hit.content,
      metadata: { ...hit.metadata, userId: normalizedUserId, documentId },
      vectorScore,
      lexicalScore,
      sectionRelevance,
      score: combinedScore,
      retrievalOrigin: "vector+lexical",
    });
  }

  for (const chunk of localChunks) {
    const dedupKey = normalizeForDedup(chunk.pageContent);
    if (!dedupKey || mergedByKey.has(dedupKey)) continue;
    const section = chunk.metadata.section || "other";
    const { lexicalScore, sectionRelevance } = scoreChunkLexically(chunk.pageContent, section, queryTerms, preferredSections);
    const combinedScore = Number((lexicalScore * 0.65 + sectionRelevance * 0.35).toFixed(4));

    mergedByKey.set(dedupKey, {
      id: chunk.id,
      section,
      sectionLabel: chunk.metadata.sectionLabel,
      content: chunk.pageContent,
      metadata: chunk.metadata,
      vectorScore: 0,
      lexicalScore,
      sectionRelevance,
      score: combinedScore,
      retrievalOrigin: "lexical_section",
    });
  }

  const ranked = [...mergedByKey.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((item, idx) => ({
      ...item,
      citationId: `E${idx + 1}`,
      rank: idx + 1,
    }));

  const mode = vectorHits.length > 0
    ? "hybrid_vector_rag"
    : (ranked.length > 0 ? "hybrid_lexical_section_fallback" : "document_context_fallback");

  return {
    evidence: ranked,
    ragStatus: {
      mode,
      vectorRetrievedCount: vectorHits.length,
      localSectionChunksCount: localChunks.length,
      retrievedCount: ranked.length,
      embeddingStatus,
      retrievalErrorCode,
      sectionFilter: sectionFilter || null,
    },
  };
}

function findSnippetForSkill(skill, lines = []) {
  const target = String(skill || "").toLowerCase();
  const targetCanonical = canonicalSkill(skill);
  for (const line of lines) {
    const lower = line.toLowerCase();
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-z0-9+#.-])${escaped}(?:$|[^a-z0-9+#.-])`, "i");
    if (regex.test(lower)) {
      return line.trim().slice(0, 160);
    }
    if (targetCanonical !== target) {
      const canEscaped = targetCanonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const canRegex = new RegExp(`(?:^|[^a-z0-9+#.-])${canEscaped}(?:$|[^a-z0-9+#.-])`, "i");
      if (canRegex.test(lower)) {
        return line.trim().slice(0, 160);
      }
    }
  }
  return null;
}

/**
 * Distinguishes skills backed by work/project evidence from skills only listed
 * in the Skills section, skills inferred solely from projects/certs, and missing JD skills.
 */
function classifySkillEvidence(parsedData = {}, parsedJd = null) {
  const sections = parsedData?.sections || {};
  const allSkills = parsedData?.skills?.allSkills || [];
  const declaredList = parsedData?.skills?.explicitDeclared?.length
    ? parsedData.skills.explicitDeclared
    : allSkills;

  const workLines = [sections.experience, sections.internships]
    .filter(Boolean)
    .join("\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const projectLines = [sections.projects]
    .filter(Boolean)
    .join("\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const certLines = [sections.certifications, sections.achievements]
    .filter(Boolean)
    .join("\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const unstructuredActionLines = (workLines.length === 0 && projectLines.length === 0)
    ? [sections.header, sections.summary, sections.other]
        .filter(Boolean)
        .join("\n")
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 25 && /\b(?:built|developed|engineered|implemented|designed|optimized|deployed|spearheaded|led|created|serving|using)\b/i.test(l))
    : [];

  const explicitlyDemonstrated = [];
  const inferredFromProjects = [];
  const declaredWithoutEvidence = [];
  const verifiedSkillCanonicals = new Set();

  for (const skill of allSkills) {
    const can = canonicalSkill(skill);
    if (verifiedSkillCanonicals.has(can)) continue;

    const workSnippet = findSnippetForSkill(skill, workLines);
    const projectSnippet = findSnippetForSkill(skill, projectLines);
    const certSnippet = findSnippetForSkill(skill, certLines);
    const unstructuredSnippet = findSnippetForSkill(skill, unstructuredActionLines);
    const isDeclared = declaredList.some((d) => canonicalSkill(d) === can);

    if (workSnippet) {
      verifiedSkillCanonicals.add(can);
      explicitlyDemonstrated.push({
        skill,
        canonical: can,
        classification: "explicitly_demonstrated",
        evidenceSection: sections.internships && sections.internships.toLowerCase().includes(workSnippet.toLowerCase())
          ? "internships"
          : "experience",
        evidenceSnippet: workSnippet,
      });
    } else if (projectSnippet || certSnippet) {
      verifiedSkillCanonicals.add(can);
      const targetBucket = isDeclared ? explicitlyDemonstrated : inferredFromProjects;
      targetBucket.push({
        skill,
        canonical: can,
        classification: isDeclared ? "explicitly_demonstrated_project" : "inferred_from_projects",
        evidenceSection: projectSnippet ? "projects" : "certifications",
        evidenceSnippet: projectSnippet || certSnippet,
      });
    } else if (unstructuredSnippet) {
      verifiedSkillCanonicals.add(can);
      explicitlyDemonstrated.push({
        skill,
        canonical: can,
        classification: "explicitly_demonstrated_context",
        evidenceSection: "unstructured_body",
        evidenceSnippet: unstructuredSnippet,
      });
    } else if (isDeclared) {
      verifiedSkillCanonicals.add(can);
      declaredWithoutEvidence.push({
        skill,
        canonical: can,
        classification: "declared_without_evidence",
        evidenceSection: "skills",
        evidenceSnippet: `Listed in skills section without supporting work, internship, or project example.`,
      });
    }
  }

  const missingRequired = [];
  const missingPreferred = [];
  if (parsedJd) {
    for (const reqSkill of parsedJd.requiredSkills || []) {
      const can = canonicalSkill(reqSkill);
      if (!verifiedSkillCanonicals.has(can)) {
        missingRequired.push(reqSkill);
      }
    }
    for (const prefSkill of parsedJd.preferredSkills || []) {
      const can = canonicalSkill(prefSkill);
      if (!verifiedSkillCanonicals.has(can) && !missingRequired.some((s) => canonicalSkill(s) === can)) {
        missingPreferred.push(prefSkill);
      }
    }
  }

  return {
    explicitlyDemonstrated,
    declaredWithoutEvidence,
    inferredFromProjects,
    missingFromResume: {
      required: missingRequired,
      preferred: missingPreferred,
    },
    counts: {
      demonstrated: explicitlyDemonstrated.length,
      declaredOnly: declaredWithoutEvidence.length,
      projectInferred: inferredFromProjects.length,
      missingRequired: missingRequired.length,
      missingPreferred: missingPreferred.length,
    },
  };
}

module.exports = {
  MAX_RESUME_CHUNK_TOKENS,
  MAX_RESUME_CHUNK_CHARS,
  SECTION_LABELS,
  createSectionAwareResumeChunks,
  retrieveResumeEvidence,
  classifySkillEvidence,
  estimateTokenCount,
};
