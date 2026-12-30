"use strict";

const { escapeRegex } = require("../../practice/practiceQuestionBank").default || {};

function escapeReg(str = "") {
  if (typeof escapeRegex === "function") return escapeRegex(str);
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripHtmlToPlainText(rawHtml = "") {
  const decoded = String(rawHtml || "")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");

  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const KNOWN_TECH_SKILLS = [
  "React", "TypeScript", "JavaScript", "Node.js", "Python", "Java", "Go", "Rust",
  "C++", "C#", ".NET", "Ruby", "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis",
  "GraphQL", "REST", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform",
  "Kafka", "Spark", "Next.js", "Vue", "Angular", "Tailwind CSS", "Express",
  "Spring Boot", "Spring", "Django", "FastAPI", "Flask", "PyTorch", "TensorFlow",
  "Machine Learning", "Deep Learning", "Data Science", "LLM", "RAG",
  "Selenium", "Playwright", "Cypress", "JUnit", "Pytest", "Automation Testing",
  "Microservices", "CI/CD", "Git", "Linux",
];

const INDIA_LOCATION_RE = /\b(india|bengaluru|bangalore|hyderabad|pune|chennai|mumbai|delhi|new delhi|ncr|noida|gurgaon|gurugram|kolkata|ahmedabad|kochi|indore|jaipur|chandigarh|coimbatore|thiruvananthapuram|trivandrum)\b/i;

const INDIA_CITY_SYNONYMS = {
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bangalore", "bengaluru"],
  gurugram: ["gurugram", "gurgaon"],
  gurgaon: ["gurgaon", "gurugram"],
  delhi: ["delhi", "new delhi", "ncr", "noida", "gurgaon", "gurugram"],
};

function isIndiaLocation(locationText = "") {
  return INDIA_LOCATION_RE.test(String(locationText || ""));
}

function matchesIndiaGeographicCompat(candidateLoc = "", jobLoc = "") {
  const cNorm = String(candidateLoc || "").trim().toLowerCase();
  const jNorm = String(jobLoc || "").trim().toLowerCase();
  if (!cNorm || !jNorm) return false;
  if (cNorm === jNorm) return true;
  if ((cNorm === "india" || cNorm.includes("india")) && isIndiaLocation(jNorm)) {
    return true;
  }
  for (const [key, variants] of Object.entries(INDIA_CITY_SYNONYMS)) {
    if ((cNorm.includes(key) || variants.some((v) => cNorm.includes(v))) && variants.some((v) => jNorm.includes(v))) {
      return true;
    }
  }
  return false;
}

function matchSkillInText(textInput, skill) {
  const raw = String(textInput || "");
  const needle = String(skill || "").toLowerCase();
  if (!needle || !raw) return false;

  // Ambiguous short English homographs require technical or cased context
  if (needle === "go") {
    return (
      /\bgolang\b/i.test(raw) ||
      /(?:^|[,/(\s])Go\s*(?:programming|developer|engineer|backend|microservices|services|[,/)])/.test(raw) ||
      /(?:python|java|rust|c\+\+|node\.?js|typescript|kubernetes|docker)[\s,/&]+Go\b/i.test(raw) ||
      /\bGo[\s,/&]+(?:python|java|rust|c\+\+|node\.?js|typescript|kubernetes|docker)\b/.test(raw) ||
      /\b(?:in|with|using)\s+Go\b/.test(raw)
    );
  }
  if (needle === "spark") {
    return /\b(?:apache\s+spark|pyspark|spark\s+(?:sql|streaming|core|mllib)|(?:hadoop|kafka|scala|databricks|etl)\s*[,/&]\s*spark|spark\s*[,/&]\s*(?:hadoop|kafka|scala|databricks|etl))\b/i.test(raw);
  }
  if (needle === "rest") {
    return /\b(?:restful(?:\s+apis?)?|rest\s+apis?)\b/i.test(raw) || /\bREST\b/.test(raw);
  }
  if (needle === "express") {
    if (/\bamerican\s+express\b/i.test(raw) && !/\bexpress\.?js\b/i.test(raw)) {
      return /(?:node\.?js|react|mongodb|typescript|mern)[\s,/&]+express\.?js\b/i.test(raw);
    }
    return (
      /\b(?:express\.?js|expressjs)\b/i.test(raw) ||
      /(?:node\.?js|react|mongodb|typescript|mern)[\s,/&]+express\b/i.test(raw) ||
      /\bexpress[\s,/&]+(?:node\.?js|react|mongodb)\b/i.test(raw)
    );
  }
  if (needle === "spring") {
    return (
      /\bspring\s+(?:boot|framework|mvc|cloud|security|data)\b/i.test(raw) ||
      /(?:java|kotlin|hibernate|microservices)[\s,/&]+spring\b/i.test(raw)
    );
  }

  if (/[^a-z0-9]/i.test(needle)) {
    const pattern = new RegExp(`(^|[^a-z0-9_])${escapeReg(needle)}($|[^a-z0-9_])`, "i");
    return pattern.test(raw);
  }
  const pattern = new RegExp(`\\b${escapeReg(needle)}\\b`, "i");
  return pattern.test(raw);
}

const SENIOR_OR_EXEC_TITLE_RE = /\b(staff|principal|architect|director|vp|vice\s+president|head\s+of|chief)\b/i;
const SENIOR_OR_MANAGER_TITLE_RE = /\b(senior|sr\.?|lead|manager|mgr|team\s+lead|tech\s+lead|engineering\s+manager|senior\s+associate|associate\s+director|associate\s+manager|principal\s+associate)\b/i;

function isGenuineFresherJob(job = {}) {
  const title = String(job.title || "");
  if (SENIOR_OR_EXEC_TITLE_RE.test(title) || SENIOR_OR_MANAGER_TITLE_RE.test(title)) {
    return false;
  }
  const rawMinExp = job.minExperienceYears;
  const hasMinExp = rawMinExp !== null && rawMinExp !== undefined && rawMinExp !== "" && Number.isFinite(Number(rawMinExp));
  if (hasMinExp && Number(rawMinExp) > 1) {
    return false;
  }
  const level = String(job.experienceLevel || "").toLowerCase();
  return level === "fresher" || level === "entry" || (hasMinExp && Number(rawMinExp) === 0);
}

function extractStructuredJobFields({ title = "", description = "", location = "" } = {}) {
  const plain = stripHtmlToPlainText(description);
  const fullText = `${title}\n${plain}\n${location}`;

  // Required vs Preferred skills strictly grounded in text (with homograph safety)
  const foundSkills = KNOWN_TECH_SKILLS.filter((skill) => matchSkillInText(fullText, skill));

  // Experience years: e.g., "3+ years", "2-5 years of experience"
  let minExperienceYears = null;
  let experienceRequirements = null;
  const expRange = fullText.match(/(\d{1,2})\s*(?:-|to|–)\s*(\d{1,2})\+?\s+years?\s+(?:of\s+)?(?:experience|relevant)/i);
  const expMin = fullText.match(/(\d{1,2})\+\s*years?\s+(?:of\s+)?(?:experience|industry|software|engineering|professional)/i) ||
    fullText.match(/at\s+least\s+(\d{1,2})\s+years?\s+(?:of\s+)?experience/i);
  if (expRange) {
    minExperienceYears = Number(expRange[1]);
    experienceRequirements = `${expRange[1]}–${expRange[2]} years`;
  } else if (expMin) {
    minExperienceYears = Number(expMin[1]);
    experienceRequirements = `${expMin[1]}+ years`;
  }

  const isLeadOrExecTitle = SENIOR_OR_EXEC_TITLE_RE.test(title);
  const isSeniorOrManagerTitle = SENIOR_OR_MANAGER_TITLE_RE.test(title);

  let experienceLevel = "unspecified";
  // Evaluate experience requirements primarily from explicit requirements and senior/manager title guards
  if (minExperienceYears !== null && minExperienceYears >= 5) {
    experienceLevel = isLeadOrExecTitle ? "lead" : "senior";
  } else if (isLeadOrExecTitle) {
    experienceLevel = "lead";
  } else if (isSeniorOrManagerTitle) {
    experienceLevel = "senior";
  } else if (minExperienceYears !== null && minExperienceYears >= 2) {
    experienceLevel = "mid";
  } else if (
    /\b(freshers?|graduate\s+(?:engineer|trainee|software|developer|analyst)|campus\s+hire|new\s+grad(?:uate)?s?|0[\s-]*(?:-|to|–)[\s-]*[12]\s+years?)\b/i.test(plain) ||
    /\b(freshers?|graduate\s+(?:engineer|trainee|software|developer)|entry[\s-]level)\b/i.test(title)
  ) {
    experienceLevel = /\bfreshers?\b/i.test(`${title} ${plain}`) ? "fresher" : "entry";
    if (minExperienceYears === null) minExperienceYears = 0;
  } else if (/\b(intern|internship|co-op|graduate\s+trainee|fresher)\b/i.test(title) && minExperienceYears === null) {
    experienceLevel = /\bintern/i.test(title) ? "fresher" : "entry";
    minExperienceYears = 0;
  } else if (minExperienceYears !== null && minExperienceYears <= 1) {
    experienceLevel = "entry";
  }

  // Work mode
  let workMode = "unspecified";
  if (/\b(remote|work from home|wfh|distributed team)\b/i.test(fullText)) {
    workMode = "remote";
  } else if (/\bhybrid\b/i.test(fullText)) {
    workMode = "hybrid";
  } else if (/\b(on-?site|in-?office)\b/i.test(fullText)) {
    workMode = "onsite";
  }

  // Employment type
  let employmentType = "unspecified";
  if (/\b(intern|internship)\b/i.test(`${title} ${fullText.slice(0, 400)}`)) {
    employmentType = "internship";
  } else if (/\b(contract|contractor|freelance|fixed[\s-]term)\b/i.test(fullText)) {
    employmentType = "contract";
  } else if (/\bpart[\s-]time\b/i.test(fullText)) {
    employmentType = "part_time";
  } else if (/\b(full[\s-]time|permanent)\b/i.test(fullText)) {
    employmentType = "full_time";
  }

  // Education requirements (strictly extracted if explicitly stated, case-safe for short degrees, else null)
  let educationRequirements = null;
  const fullEduText = `${title}\n${plain}`;
  const eduMatch =
    fullEduText.match(
      /\b(?:bachelor'?s(?:\s+degree)?|master'?s(?:\s+degree)?|b\.?\s*tech|m\.?\s*tech|m\.?\s*c\.?\s*a\.?|mca|bca|computer science degree|chartered accountant|ca\s+(?:pass[\s-]?out|qualified|fresher|final|inter)|degree in (?:computer science|engineering|information technology|software engineering|mathematics|physics|finance|accounting|business|commerce)[^.\n]{0,40})\b/i
    ) ||
    fullEduText.match(/\b(?:B\.E\.?|B\.S\.?|M\.S\.?|M\.E\.?|B\.Sc\.?|M\.Sc\.?|Ph\.?D\.?)\b/);
  if (eduMatch) {
    educationRequirements = eduMatch[0].replace(/\s+/g, " ").trim().slice(0, 120);
  }

  // Graduation years (strictly from explicit body requirement text)
  const gradYears = new Set();
  const gradContextMatches = plain.matchAll(
    /\b(?:class of|graduat(?:ing|ion)(?:\s+in|\s+year)?|batch(?:\s+of)?)\s*[:\-]?\s*((?:202[3-9]|2030)(?:[\s,/]+(?:or\s+)?(?:202[3-9]|2030))*)\b/gi
  );
  for (const m of gradContextMatches) {
    const years = m[1].match(/202[3-9]|2030/g) || [];
    years.forEach((y) => gradYears.add(Number(y)));
  }
  const suffixGradMatches = plain.matchAll(
    /\b((?:202[3-9]|2030)(?:[\s,/]+(?:or\s+)?(?:202[3-9]|2030))*)\s*(?:graduates?|batch|passout|pass-out)\b/gi
  );
  for (const m of suffixGradMatches) {
    const years = m[1].match(/202[3-9]|2030/g) || [];
    years.forEach((y) => gradYears.add(Number(y)));
  }

  // Deadline ONLY if explicitly published
  let deadlineAt = null;
  const deadlineMatch = fullText.match(
    /(?:application deadline|apply by|closing date|applications close)\s*[:\-]?\s*([A-Za-z]+\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2})/i
  );
  if (deadlineMatch) {
    const parsedDate = new Date(deadlineMatch[1]);
    if (!Number.isNaN(parsedDate.getTime())) {
      deadlineAt = parsedDate.toISOString();
    }
  }

  return {
    plainDescription: plain,
    requiredSkills: foundSkills.slice(0, 15),
    preferredSkills: [],
    minExperienceYears,
    experienceRequirements,
    experienceLevel,
    workMode,
    employmentType,
    educationRequirements,
    graduationYearEligibility: Array.from(gradYears).sort((a, b) => a - b),
    deadlineAt,
  };
}

module.exports = {
  stripHtmlToPlainText,
  extractStructuredJobFields,
  matchSkillInText,
  isIndiaLocation,
  matchesIndiaGeographicCompat,
  isGenuineFresherJob,
  KNOWN_TECH_SKILLS,
};
