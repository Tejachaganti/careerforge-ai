"use strict";

const pdf = require("pdf-parse");
const mammoth = require("mammoth");

function cleanText(value) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .replace(/\uFFFD/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function inspectExtractionQuality(rawText, cleanedText, file = null) {
  const raw = String(rawText || "");
  const cleaned = String(cleanedText || "");
  const controlMatches = raw.match(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/g) || [];
  const nonAsciiRatio = cleaned.length > 0
    ? (cleaned.match(/[^\x20-\x7E\n\t]/g) || []).length / cleaned.length
    : 0;
  const unreadableRatio = raw.length > 0 ? controlMatches.length / raw.length : 0;
  const warnings = [];

  if (file?.mimetype === "application/pdf" && cleaned.length < 120) {
    warnings.push("Very little text could be extracted from the PDF (it may be scanned or image-based).");
  }
  if (unreadableRatio > 0.03 || nonAsciiRatio > 0.25) {
    warnings.push("Some characters could not be decoded cleanly; verify formatting and special symbols.");
  }
  if (cleaned.length > 0 && cleaned.split(/\s+/).filter(Boolean).length < 40) {
    warnings.push("Extracted resume text is unusually brief (under 40 words); analysis confidence is reduced.");
  }

  return {
    fileType: file?.mimetype || "text/plain",
    fileName: file?.originalname || null,
    rawLength: raw.length,
    cleanedLength: cleaned.length,
    unreadableRatio: Number(unreadableRatio.toFixed(4)),
    warnings,
    isLowQuality: warnings.length > 0 && cleaned.length < 150,
  };
}

async function extractResumeTextWithDiagnostics(file, pastedText) {
  if (file) {
    let rawText = "";
    if (file.mimetype === "application/pdf") {
      try {
        const parsed = await pdf(file.buffer);
        rawText = parsed?.text || "";
      } catch (err) {
        throw new Error(`Unable to parse PDF file: ${err.message}`);
      }
    } else if (file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      try {
        const parsed = await mammoth.extractRawText({ buffer: file.buffer });
        rawText = parsed?.value || "";
      } catch (err) {
        throw new Error(`Unable to parse DOCX file: ${err.message}`);
      }
    } else if (file.mimetype === "text/plain") {
      rawText = file.buffer.toString("utf8");
    } else {
      throw new Error("Unsupported resume file type. Use PDF, DOCX, or TXT.");
    }
    const text = cleanText(rawText);
    return { text, fileExtraction: inspectExtractionQuality(rawText, text, file) };
  }

  const rawText = String(pastedText || "");
  const text = cleanText(rawText);
  return { text, fileExtraction: inspectExtractionQuality(rawText, text, null) };
}

async function extractResumeText(file, pastedText) {
  const { text } = await extractResumeTextWithDiagnostics(file, pastedText);
  return text;
}

const SKILL_CATALOG = Object.freeze({
  languages: [
    "javascript", "typescript", "python", "java", "c++", "c#", "go", "golang",
    "rust", "ruby", "php", "sql", "html", "html5", "css", "css3", "sass", "scss",
    "bash", "shell", "swift", "kotlin", "dart",
  ],
  frameworks: [
    "react", "react.js", "next.js", "nextjs", "vue", "vue.js", "angular", "node",
    "node.js", "express", "express.js", "nestjs", "django", "flask", "fastapi",
    "spring", "spring boot", "asp.net", "dotnet", "laravel", "ruby on rails",
    "tailwind", "tailwind css", "bootstrap", "redux", "zustand", "graphql", "rest", "rest api",
  ],
  databases: [
    "mongodb", "postgresql", "postgres", "mysql", "redis", "sqlite", "dynamodb",
    "oracle", "cassandra", "elasticsearch", "mariadb", "firebase", "supabase", "prisma", "mongoose",
  ],
  cloud_devops: [
    "aws", "amazon web services", "azure", "gcp", "google cloud", "docker",
    "kubernetes", "k8s", "ci/cd", "terraform", "ansible", "jenkins", "github actions",
    "gitlab ci", "linux", "nginx", "apache", "serverless",
  ],
  tools_testing: [
    "git", "github", "gitlab", "jira", "postman", "jest", "cypress",
    "playwright", "vitest", "webpack", "vite", "babel", "eslint", "prettier",
  ],
  soft_skills: [
    "leadership", "mentorship", "communication", "problem solving",
    "teamwork", "collaboration", "agile", "scrum", "project management",
  ],
});

function extractContact(text) {
  const emailMatch = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  const phoneMatch = text.match(/(?:(?:\+?\d{1,3}[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4})/);
  const githubMatch = text.match(/github\.com\/([a-zA-Z0-9_-]+)/i);
  const linkedinMatch = text.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/i);

  return {
    email: emailMatch ? emailMatch[0].toLowerCase() : null,
    phone: phoneMatch ? phoneMatch[0].trim() : null,
    github: githubMatch ? `https://github.com/${githubMatch[1]}` : null,
    linkedin: linkedinMatch ? `https://linkedin.com/in/${linkedinMatch[1]}` : null,
  };
}

function matchSkillsInText(text) {
  const lower = String(text || "").toLowerCase();
  const categorized = {
    languages: [],
    frameworks: [],
    databases: [],
    cloud_devops: [],
    tools_testing: [],
    soft_skills: [],
  };
  const allSet = new Set();

  for (const [category, list] of Object.entries(SKILL_CATALOG)) {
    for (const skill of list) {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?:^|[^a-z0-9+#.-])${escaped}(?:$|[^a-z0-9+#.-])`, "i");
      if (regex.test(lower)) {
        categorized[category].push(skill);
        allSet.add(skill);
      }
    }
  }

  return { categorized, allSkills: [...allSet] };
}

function extractSkills(text, sections = null) {
  const whole = matchSkillsInText(text);
  const explicitDeclared = sections?.skills ? matchSkillsInText(sections.skills).allSkills : [];
  const contextText = sections
    ? [sections.experience, sections.internships, sections.projects].filter(Boolean).join("\n")
    : "";
  const contextUsed = contextText ? matchSkillsInText(contextText).allSkills : [];

  return {
    ...whole.categorized,
    allSkills: whole.allSkills,
    explicitDeclared,
    contextUsed,
    totalCount: whole.allSkills.length,
  };
}

function extractTools(text, skills = null) {
  const resolved = skills || extractSkills(text);
  const toolSet = new Set([
    ...(resolved.tools_testing || []),
    ...(resolved.cloud_devops || []),
    ...(resolved.databases || []),
  ]);
  return [...toolSet];
}

function parseStructuredEntries(sectionText, { isInternshipSection = false } = {}) {
  const content = String(sectionText || "").trim();
  if (!content) return [];
  const lines = content.split("\n").map((l) => l.trim()).filter(Boolean);
  const entries = [];
  let current = null;

  for (const line of lines) {
    const isBullet = /^(?:[-•*]|\d+[.)])\s+/.test(line);
    if (isBullet) {
      const cleanBullet = line.replace(/^(?:[-•*]|\d+[.)])\s+/, "").trim();
      if (!current) {
        current = { title: isInternshipSection ? "Internship Role" : "Role", organization: null, duration: null, highlights: [], isInternship: isInternshipSection };
        entries.push(current);
      }
      if (cleanBullet.length > 4) current.highlights.push(cleanBullet);
      continue;
    }

    const durationMatch = line.match(/\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|(?:19|20)\d\d)\s*[-–—to]+\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|(?:19|20)\d\d|present|current)\b/i);
    const parts = line.split(/\s+[|@—–-]\s+|\s+at\s+/i).map((p) => p.trim()).filter(Boolean);

    if (!current || durationMatch || parts.length >= 2 || line.length < 90) {
      current = {
        title: parts[0] || line,
        organization: parts[1] && (!durationMatch || !durationMatch[0].includes(parts[1])) ? parts[1] : null,
        duration: durationMatch ? durationMatch[0] : (parts.length >= 3 ? parts[parts.length - 1] : null),
        highlights: [],
        isInternship: isInternshipSection || /\bintern(?:ship)?\b/i.test(line),
      };
      entries.push(current);
    } else if (current) {
      current.highlights.push(line);
    }
  }

  return entries.slice(0, 12);
}

function extractInternships(text, sections = null) {
  const internshipText = sections?.internships || "";
  const entries = parseStructuredEntries(internshipText, { isInternshipSection: true });

  // Also capture internship-labeled entries nested inside general Experience section
  const expEntries = sections?.experience
    ? parseStructuredEntries(sections.experience).filter((e) => e.isInternship)
    : [];

  const combined = [...entries];
  for (const candidate of expEntries) {
    if (!combined.some((e) => e.title.toLowerCase() === candidate.title.toLowerCase())) {
      combined.push(candidate);
    }
  }

  return {
    hasInternships: combined.length > 0 || /\bintern(?:ship|ships)?\b/i.test(text),
    entries: combined,
    count: combined.length,
  };
}

function extractExperience(text, sections = null) {
  const lower = text.toLowerCase();
  const expSource = [sections?.experience, sections?.internships].filter(Boolean).join("\n") || text;

  // 1. Check for explicit years of experience (e.g. "4 years of experience", "5+ yrs")
  let estimatedYears = 0;
  const expYearMatch = lower.match(/(\d{1,2})\+?\s*(?:years|yrs)\s+(?:of\s+)?experience/);
  if (expYearMatch) {
    estimatedYears = parseInt(expYearMatch[1], 10);
  } else {
    const ranges = [...expSource.matchAll(/\b(20\d\d|19\d\d)\s*[-–—to]+\s*(20\d\d|present|current)\b/gi)];
    if (ranges.length > 0) {
      const currentYear = new Date().getFullYear();
      let totalSpan = 0;
      for (const r of ranges) {
        const start = parseInt(r[1], 10);
        const end = /present|current/i.test(r[2]) ? currentYear : parseInt(r[2], 10);
        if (end >= start && end - start <= 40) {
          totalSpan += Math.max(1, end - start);
        }
      }
      estimatedYears = Math.min(40, totalSpan);
    }
  }

  const commonRoles = [
    "frontend developer", "backend developer", "full stack developer", "full stack engineer",
    "software engineer", "software developer", "web developer", "devops engineer",
    "data engineer", "data scientist", "mobile developer", "qa engineer", "system architect",
    "tech lead", "engineering manager", "intern", "associate engineer", "senior engineer"
  ];
  const detectedRoles = commonRoles.filter((role) => lower.includes(role));

  const entries = sections?.experience ? parseStructuredEntries(sections.experience) : [];
  const bullets = (expSource.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+([^\n]+)/g) || [])
    .map((b) => b.replace(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+/, "").trim())
    .filter((b) => b.length > 15);

  return {
    estimatedYears: estimatedYears || (detectedRoles.length > 0 ? 1 : 0),
    detectedRoles,
    highlights: bullets.slice(0, 12),
    entries,
    hasWorkHistory: /(?:experience|employment|work history|career|internship)/i.test(text),
  };
}

function extractEducation(text, sections = null) {
  const eduText = sections?.education || text;
  const degrees = [];
  const degreePatterns = [
    { name: "Ph.D. / Doctorate", regex: /\b(?:ph\.?d\.?|doctorate|doctor of philosophy)\b/i },
    { name: "Master's Degree", regex: /\b(?:master(?:'?s)?|m\.?s\.?|m\.?tech|m\.?sc|mca|mba)\b/i },
    { name: "Bachelor's Degree", regex: /\b(?:bachelor(?:'?s)?|b\.?s\.?|b\.?tech|b\.?e\.?|b\.?sc|bca)\b/i },
    { name: "Associate's Degree", regex: /\b(?:associate(?:'?s)?|associate of arts|associate of science)\b/i },
  ];

  for (const { name, regex } of degreePatterns) {
    if (regex.test(eduText) || regex.test(text)) degrees.push(name);
  }

  const fieldMatch = text.match(/\b(?:computer science|software engineering|information technology|data science|electrical engineering|electronics|cybersecurity|artificial intelligence)\b/i);
  const gpaMatch = eduText.match(/\b(?:gpa|cgpa)\s*[:=]?\s*(\d(?:\.\d{1,2})?(?:\s*\/\s*(?:4(?:\.0)?|10(?:\.0)?))?)/i);
  const graduationYears = [...new Set([...eduText.matchAll(/\b((?:19|20)\d\d)\b/g)].map((m) => Number(m[1])))];

  return {
    degrees,
    fieldOfStudy: fieldMatch ? fieldMatch[0] : null,
    gpa: gpaMatch ? gpaMatch[1] : null,
    graduationYears,
    hasEducation: degrees.length > 0 || /(?:education|university|college|bachelor|master|institute)/i.test(text),
  };
}

function extractProjects(text, sections = null) {
  const projSection = sections?.projects || "";
  const entries = [];

  if (projSection) {
    const blocks = projSection.split(/\n(?=[A-Z0-9][^\n]{2,80}$)/m);
    let current = null;
    for (const rawLine of projSection.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;
      const isBullet = /^(?:[-•*]|\d+[.)])\s+/.test(line);
      if (isBullet) {
        const cleanBullet = line.replace(/^(?:[-•*]|\d+[.)])\s+/, "").trim();
        if (!current) {
          current = { name: cleanBullet.slice(0, 60), techStack: [], highlights: [], links: [] };
          entries.push(current);
        }
        current.highlights.push(cleanBullet);
        const skillsInLine = matchSkillsInText(cleanBullet).allSkills;
        current.techStack = [...new Set([...current.techStack, ...skillsInLine])];
      } else {
        const parts = line.split(/\s+\|\s+/);
        const links = line.match(/(?:https?:\/\/|github\.com\/)[^\s|]+/gi) || [];
        current = {
          name: parts[0].trim(),
          links,
          techStack: matchSkillsInText(line).allSkills,
          highlights: [],
        };
        entries.push(current);
      }
    }
    void blocks;
  }

  const projectBullets = (
    (projSection
      ? (projSection.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+([^\n]+)/gi) || [])
      : (text.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+(?:built|developed|created|designed|implemented|engineered|architected)\s+([^\n]+)/gi) || [])
    )
  ).map((p) => p.replace(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+/, "").trim());

  const projectItems = projectBullets.length > 0
    ? projectBullets.slice(0, 8)
    : entries.flatMap((e) => e.highlights.length ? e.highlights : [e.name]).slice(0, 8);

  const hasProjectsSection = Boolean(projSection) || /(?:projects?|portfolio|github\.com)/i.test(text);

  return {
    hasProjects: hasProjectsSection || projectItems.length > 0 || entries.length > 0,
    projectItems,
    entries: entries.slice(0, 8),
  };
}

const SECTION_HEADERS = [
  { key: "summary", regex: /^(?:professional\s+|career\s+|executive\s+)?(?:summary|profile|about\s+me|objective)\b/i },
  { key: "skills", regex: /^(?:technical\s+|core\s+|key\s+)?(?:skills|technologies|competencies|tech\s+stack|tools(?:\s*(?:&|and)\s*technologies)?)\b/i },
  { key: "internships", regex: /^(?:internship(?:s|\s+experience)?|industrial\s+training|co-?op\s+experience)\b/i },
  { key: "experience", regex: /^(?:work\s+|professional\s+|relevant\s+|industry\s+)?(?:experience|employment(?:\s+history)?|work\s+history|career\s+history)\b/i },
  { key: "projects", regex: /^(?:technical\s+|academic\s+|personal\s+|key\s+)?(?:projects|portfolio)\b/i },
  { key: "education", regex: /^(?:education(?:al\s+background)?|academics|academic\s+background|qualifications)\b/i },
  { key: "certifications", regex: /^(?:licenses\s*(?:&|and)\s*)?(?:certifications?|certificates?|courses|credentials)\b/i },
  { key: "achievements", regex: /^(?:honors(?:\s*(?:&|and)\s*awards)?|awards|achievements|accomplishments|accolades|recognition)\b/i },
];

function detectSectionsDetailed(text) {
  const lines = String(text || "").split("\n");
  const sections = {
    header: [],
    summary: [],
    skills: [],
    internships: [],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    achievements: [],
    other: [],
  };

  let currentSection = "header";
  const headingOccurrences = {};
  const sectionOrder = [];
  const emptySections = [];
  let currentLineCount = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Support inline headings like "Skills: Python, React" as well as standalone headers
    const colonIdx = line.indexOf(":");
    const headCandidate = colonIdx > 0 && colonIdx <= 45 ? line.slice(0, colonIdx) : line;
    const inlineTail = colonIdx > 0 && colonIdx <= 45 ? line.slice(colonIdx + 1).trim() : "";

    const isHeadingFormat = headCandidate.length <= 55 && !/[.!?]$/.test(headCandidate) && !/^(?:[-•*]|\d+[.)])\s+/.test(headCandidate);
    let matchedKey = null;

    if (isHeadingFormat) {
      const cleanHeading = headCandidate.replace(/^[#*_\-\s]+|[#*_\-\s:]+$/g, "").trim();
      for (const { key, regex } of SECTION_HEADERS) {
        if (regex.test(cleanHeading)) {
          matchedKey = key;
          break;
        }
      }
    }

    if (matchedKey) {
      if (currentSection !== "header" && currentLineCount === 0 && !emptySections.includes(currentSection)) {
        emptySections.push(currentSection);
      }
      headingOccurrences[matchedKey] = (headingOccurrences[matchedKey] || 0) + 1;
      if (!sectionOrder.includes(matchedKey)) sectionOrder.push(matchedKey);
      currentSection = matchedKey;
      currentLineCount = 0;
      if (inlineTail) {
        sections[currentSection].push(inlineTail);
        currentLineCount += 1;
      }
    } else {
      sections[currentSection].push(line);
      currentLineCount += 1;
    }
  }

  if (currentSection !== "header" && currentLineCount === 0 && !emptySections.includes(currentSection)) {
    emptySections.push(currentSection);
  }

  const duplicateSections = Object.entries(headingOccurrences)
    .filter(([, count]) => count > 1)
    .map(([key]) => key);

  const normalized = {};
  for (const [key, lineArr] of Object.entries(sections)) {
    normalized[key] = lineArr.join("\n").trim();
  }

  return {
    sections: normalized,
    sectionOrder,
    headingOccurrences,
    emptySections,
    duplicateSections,
  };
}

function detectSections(text) {
  return detectSectionsDetailed(text).sections;
}

const KNOWN_CERTIFICATIONS = [
  { name: "AWS Certified Solutions Architect", regex: /\baws\s+certified\s+solutions\s+architect\b/i },
  { name: "AWS Certified Developer", regex: /\baws\s+certified\s+developer\b/i },
  { name: "AWS Certified SysOps Administrator", regex: /\baws\s+certified\s+sysops\b/i },
  { name: "AWS Certified Cloud Practitioner", regex: /\baws\s+certified\s+cloud\s+practitioner\b/i },
  { name: "AWS Certified DevOps Engineer", regex: /\baws\s+certified\s+devops\b/i },
  { name: "Azure Solutions Architect Expert", regex: /\bazure\s+solutions\s+architect\b/i },
  { name: "Azure Administrator (AZ-104)", regex: /\b(?:azure\s+administrator|az-?104)\b/i },
  { name: "Azure Developer (AZ-204)", regex: /\b(?:azure\s+developer|az-?204)\b/i },
  { name: "Azure Fundamentals (AZ-900)", regex: /\b(?:azure\s+fundamentals|az-?900)\b/i },
  { name: "Google Cloud Certified Professional Cloud Architect", regex: /\b(?:gcp|google\s+cloud)\s+certified\s+professional\s+cloud\s+architect\b/i },
  { name: "Google Cloud Associate Cloud Engineer", regex: /\b(?:gcp|google\s+cloud)\s+associate\s+cloud\s+engineer\b/i },
  { name: "Certified Kubernetes Administrator (CKA)", regex: /\b(?:certified\s+kubernetes\s+administrator|cka)\b/i },
  { name: "Certified Kubernetes Application Developer (CKAD)", regex: /\b(?:certified\s+kubernetes\s+application\s+developer|ckad)\b/i },
  { name: "Project Management Professional (PMP)", regex: /\b(?:project\s+management\s+professional|pmp)\b/i },
  { name: "Certified ScrumMaster (CSM)", regex: /\b(?:certified\s+scrummaster|csm|psm\s*i?)\b/i },
  { name: "CompTIA Security+", regex: /\bcomptia\s+security\+?\b/i },
  { name: "CompTIA Network+", regex: /\bcomptia\s+network\+?\b/i },
  { name: "Cisco Certified Network Associate (CCNA)", regex: /\b(?:cisco\s+certified\s+network\s+associate|ccna)\b/i },
  { name: "HashiCorp Certified Terraform Associate", regex: /\bterraform\s+associate\b/i },
];

function extractCertifications(text, sections = null) {
  const found = new Set();
  const searchSource = sections?.certifications ? `${sections.certifications}\n${text}` : text;

  for (const { name, regex } of KNOWN_CERTIFICATIONS) {
    if (regex.test(searchSource)) {
      found.add(name);
    }
  }

  if (sections?.certifications) {
    const certLines = sections.certifications.split("\n")
      .map((l) => l.replace(/^[-•*–—\d.)\s]+/, "").trim())
      .filter((l) => l.length > 4 && l.length < 100);
    for (const line of certLines) {
      if (![...found].some((c) => c.toLowerCase() === line.toLowerCase())) {
        found.add(line);
      }
    }
  }

  const items = [...found];
  return {
    hasCertifications: items.length > 0 || /(?:certif(?:ied|icate|ication)|license)/i.test(text),
    items: items.slice(0, 10),
    count: items.length,
  };
}

const ACHIEVEMENT_PATTERNS = [
  { name: "Hackathon Winner / Place", regex: /\b(?:hackathon\s+(?:winner|1st\s+place|2nd\s+place|finalist)|won\s+(?:first|1st|second|2nd)\s+place\s+(?:in|at)\s+hackathon)\b/i },
  { name: "Dean's List / Academic Honor", regex: /\b(?:dean'?s\s+list|academic\s+excellence|valedictorian|magna\s+cum\s+laude|summa\s+cum\s+laude|gold\s+medalist)\b/i },
  { name: "Employee Excellence Award", regex: /\b(?:employee\s+of\s+the\s+(?:month|quarter|year)|spot\s+award|star\s+award|excellence\s+award)\b/i },
  { name: "Scholarship / Fellowship", regex: /\b(?:merit\s+scholarship|fellowship\s+recipient|scholarship\s+award)\b/i },
  { name: "Published Research / Paper", regex: /\b(?:published\s+(?:paper|research|article)|ieee|acm|patent)\b/i },
];

function extractAchievements(text, sections = null) {
  const found = new Set();
  const searchSource = sections?.achievements ? `${sections.achievements}\n${text}` : text;

  for (const { name, regex } of ACHIEVEMENT_PATTERNS) {
    if (regex.test(searchSource)) {
      found.add(name);
    }
  }

  if (sections?.achievements) {
    const achLines = sections.achievements.split("\n")
      .map((l) => l.replace(/^[-•*–—\d.)\s]+/, "").trim())
      .filter((l) => l.length > 6 && l.length < 140);
    for (const line of achLines) {
      if (![...found].some((a) => a.toLowerCase() === line.toLowerCase())) {
        found.add(line);
      }
    }
  }

  const items = [...found];
  return {
    hasAchievements: items.length > 0 || /(?:honor|award|achievement|fellowship|scholarship)/i.test(text),
    items: items.slice(0, 8),
    count: items.length,
  };
}

function buildExtractionDiagnostics(text, sectionDetails, parsedCore, fileExtraction = null) {
  const { sections, emptySections, duplicateSections } = sectionDetails;
  const trackedKeys = ["summary", "skills", "experience", "projects", "education"];
  const optionalKeys = ["internships", "certifications", "achievements"];
  const presentSections = [...trackedKeys, ...optionalKeys].filter((k) => Boolean(sections[k] && sections[k].trim()));
  const missingSections = trackedKeys.filter((k) => !sections[k] || !sections[k].trim());
  const warnings = [...(fileExtraction?.warnings || [])];
  const ambiguityFlags = [];

  if (emptySections.length > 0) {
    warnings.push(`Empty section heading(s) detected without body content: ${emptySections.join(", ")}.`);
    ambiguityFlags.push("empty_sections");
  }
  if (duplicateSections.length > 0) {
    warnings.push(`Duplicate section heading(s) detected: ${duplicateSections.join(", ")}.`);
    ambiguityFlags.push("duplicate_sections");
  }
  if (sections.other && sections.other.length > 200 && missingSections.length >= 2) {
    warnings.push("Substantial resume text could not be mapped to standard section headings.");
    ambiguityFlags.push("unclassified_sections");
  }
  if (!parsedCore.contact?.email && !parsedCore.contact?.phone) {
    warnings.push("Contact details (email/phone) were not clearly extracted.");
    ambiguityFlags.push("missing_contact");
  }

  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const lineCount = text.split("\n").filter((l) => l.trim()).length;
  if (wordCount < 60) {
    warnings.push("Resume content is very short (< 60 words), limiting parsing accuracy.");
    ambiguityFlags.push("short_resume_text");
  }

  const coreCompleteness = ((trackedKeys.length - missingSections.length) / trackedKeys.length) * 100;
  const bonusCompleteness = (parsedCore.contact?.email ? 10 : 0) + (parsedCore.skills?.totalCount >= 5 ? 10 : 0);
  const completenessPercent = Math.min(100, Math.round(coreCompleteness * 0.8 + bonusCompleteness));
  const isLowQualityExtraction = Boolean(fileExtraction?.isLowQuality) || completenessPercent < 40 || wordCount < 40;

  return {
    completenessPercent,
    presentSections,
    missingSections,
    emptySections,
    duplicateSections,
    warnings,
    ambiguityFlags,
    wordCount,
    lineCount,
    textQuality: isLowQualityExtraction ? "low" : completenessPercent >= 75 ? "good" : "fair",
    isLowQualityExtraction,
  };
}

function extractStructuredData(resumeText, options = {}) {
  const text = cleanText(resumeText);
  const sectionDetails = detectSectionsDetailed(text);
  const { sections } = sectionDetails;
  const contact = extractContact(text);
  const skills = extractSkills(text, sections);
  const tools = extractTools(text, skills);
  const internships = extractInternships(text, sections);
  const experience = extractExperience(text, sections);
  const education = extractEducation(text, sections);
  const projects = extractProjects(text, sections);
  const certifications = extractCertifications(text, sections);
  const achievements = extractAchievements(text, sections);

  const core = { contact, skills, experience, internships, education, projects, certifications, achievements };
  const extractionDiagnostics = buildExtractionDiagnostics(
    text,
    sectionDetails,
    core,
    options.fileExtraction || null
  );

  return {
    contact,
    summary: sections.summary || "",
    skills,
    tools,
    experience,
    internships,
    education,
    projects,
    certifications,
    achievements,
    sections,
    extractionDiagnostics,
    wordCount: text.split(/\s+/).filter(Boolean).length,
    characterCount: text.length,
  };
}

module.exports = {
  extractResumeText,
  extractResumeTextWithDiagnostics,
  inspectExtractionQuality,
  cleanText,
  extractStructuredData,
  extractContact,
  extractSkills,
  extractTools,
  extractExperience,
  extractInternships,
  extractEducation,
  extractProjects,
  extractCertifications,
  extractAchievements,
  detectSections,
  detectSectionsDetailed,
  SKILL_CATALOG,
};

