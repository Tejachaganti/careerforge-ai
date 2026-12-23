"use strict";

const pdf = require("pdf-parse");
const mammoth = require("mammoth");

function cleanText(value) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractResumeText(file, pastedText) {
  if (file) {
    if (file.mimetype === "application/pdf") return cleanText((await pdf(file.buffer)).text);
    if (file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return cleanText((await mammoth.extractRawText({ buffer: file.buffer })).value);
    if (file.mimetype === "text/plain") return cleanText(file.buffer.toString("utf8"));
    throw new Error("Unsupported resume file type. Use PDF, DOCX, or TXT.");
  }
  return cleanText(pastedText);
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

function extractSkills(text) {
  const lower = text.toLowerCase();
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
      // Word boundary match or special character skill match (e.g. c++, c#)
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?:^|[^a-z0-9+#.-])${escaped}(?:$|[^a-z0-9+#.-])`, "i");
      if (regex.test(lower)) {
        categorized[category].push(skill);
        allSet.add(skill);
      }
    }
  }

  return {
    ...categorized,
    allSkills: [...allSet],
    totalCount: allSet.size,
  };
}

function extractExperience(text) {
  const lower = text.toLowerCase();
  
  // 1. Check for explicit years of experience (e.g. "4 years of experience", "5+ yrs")
  let estimatedYears = 0;
  const expYearMatch = lower.match(/(\d{1,2})\+?\s*(?:years|yrs)\s+(?:of\s+)?experience/);
  if (expYearMatch) {
    estimatedYears = parseInt(expYearMatch[1], 10);
  } else {
    // Check year ranges (e.g. "2020 - 2024", "2019 - Present")
    const ranges = [...text.matchAll(/\b(20\d\d|19\d\d)\s*[-–—to]+\s*(20\d\d|present|current)\b/gi)];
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

  // Extract common roles / positions mentioned
  const commonRoles = [
    "frontend developer", "backend developer", "full stack developer", "full stack engineer",
    "software engineer", "software developer", "web developer", "devops engineer",
    "data engineer", "data scientist", "mobile developer", "qa engineer", "system architect",
    "tech lead", "engineering manager", "intern", "associate engineer", "senior engineer"
  ];
  const detectedRoles = commonRoles.filter((role) => lower.includes(role));

  // Extract bullet points in experience sections
  const bullets = (text.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+([^\n]+)/g) || [])
    .map((b) => b.replace(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+/, "").trim())
    .filter((b) => b.length > 15);

  return {
    estimatedYears: estimatedYears || (detectedRoles.length > 0 ? 1 : 0),
    detectedRoles,
    highlights: bullets.slice(0, 8),
    hasWorkHistory: /(?:experience|employment|work history|career)/i.test(text),
  };
}

function extractEducation(text) {
  const degrees = [];
  const degreePatterns = [
    { name: "Ph.D. / Doctorate", regex: /\b(?:ph\.?d\.?|doctorate|doctor of philosophy)\b/i },
    { name: "Master's Degree", regex: /\b(?:master(?:'?s)?|m\.?s\.?|m\.?tech|m\.?sc|mca|mba)\b/i },
    { name: "Bachelor's Degree", regex: /\b(?:bachelor(?:'?s)?|b\.?s\.?|b\.?tech|b\.?e\.?|b\.?sc|bca)\b/i },
    { name: "Associate's Degree", regex: /\b(?:associate(?:'?s)?|associate of arts|associate of science)\b/i },
  ];

  for (const { name, regex } of degreePatterns) {
    if (regex.test(text)) degrees.push(name);
  }

  const fieldMatch = text.match(/\b(?:computer science|software engineering|information technology|data science|electrical engineering|cybersecurity)\b/i);

  return {
    degrees,
    fieldOfStudy: fieldMatch ? fieldMatch[0] : null,
    hasEducation: degrees.length > 0 || /(?:education|university|college|bachelor|master|institute)/i.test(text),
  };
}

function extractProjects(text) {
  const hasProjectsSection = /(?:projects?|portfolio|github\.com)/i.test(text);
  const projectBullets = (text.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+(?:built|developed|created|designed|implemented)\s+([^\n]+)/gi) || [])
    .map((p) => p.replace(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+/, "").trim());

  return {
    hasProjects: hasProjectsSection || projectBullets.length > 0,
    projectItems: projectBullets.slice(0, 5),
  };
}

const SECTION_HEADERS = [
  { key: "summary", regex: /^(?:professional\s+)?(?:summary|profile|about\s+me|objective)\b/i },
  { key: "skills", regex: /^(?:technical\s+|core\s+)?(?:skills|technologies|competencies|tech\s+stack|tools)\b/i },
  { key: "experience", regex: /^(?:work\s+|professional\s+|relevant\s+)?(?:experience|employment|work\s+history|career\s+history)\b/i },
  { key: "projects", regex: /^(?:technical\s+|academic\s+|personal\s+)?(?:projects|portfolio)\b/i },
  { key: "education", regex: /^(?:education|academics|academic\s+background|qualifications)\b/i },
  { key: "certifications", regex: /^(?:licenses\s*(?:&|and)\s*)?(?:certifications?|certificates?|courses)\b/i },
  { key: "achievements", regex: /^(?:honors|awards|achievements|accomplishments|accolades)\b/i },
];

function detectSections(text) {
  const lines = text.split("\n");
  const sections = {
    header: [],
    summary: [],
    skills: [],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    achievements: [],
    other: [],
  };

  let currentSection = "header";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const isHeadingFormat = line.length <= 40 && !/[.!?]$/.test(line);
    let matchedKey = null;

    if (isHeadingFormat) {
      const cleanHeading = line.replace(/^[#*_\-\s]+|[#*_\-\s:]+$/g, "").trim();
      for (const { key, regex } of SECTION_HEADERS) {
        if (regex.test(cleanHeading)) {
          matchedKey = key;
          break;
        }
      }
    }

    if (matchedKey) {
      currentSection = matchedKey;
    } else {
      sections[currentSection].push(line);
    }
  }

  const result = {};
  for (const [key, lineArr] of Object.entries(sections)) {
    result[key] = lineArr.join("\n").trim();
  }
  return result;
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

function extractStructuredData(resumeText) {
  const text = cleanText(resumeText);
  const sections = detectSections(text);
  return {
    contact: extractContact(text),
    skills: extractSkills(text),
    experience: extractExperience(text),
    education: extractEducation(text),
    projects: extractProjects(text),
    certifications: extractCertifications(text, sections),
    achievements: extractAchievements(text, sections),
    sections,
    wordCount: text.split(/\s+/).filter(Boolean).length,
    characterCount: text.length,
  };
}

module.exports = {
  extractResumeText,
  cleanText,
  extractStructuredData,
  extractContact,
  extractSkills,
  extractExperience,
  extractEducation,
  extractProjects,
  extractCertifications,
  extractAchievements,
  detectSections,
  SKILL_CATALOG,
};

