"use strict";

/**
 * Curated registry of independently verified public official employer career boards.
 * Each entry binds an employer identity and official corporate domain to its
 * verified ATS API board token alongside stored corporate ownership evidence.
 * Never infer ownership from an ATS hostname alone.
 */
const OFFICIAL_EMPLOYER_REGISTRY = Object.freeze([
  {
    employerId: "groww",
    company: "Groww",
    officialDomain: "groww.in",
    careerPortalUrl: "https://groww.in/careers",
    atsProvider: "greenhouse",
    boardToken: "groww",
    indiaHiring: true,
    allowedJobHosts: ["groww.in", "boards.greenhouse.io", "job-boards.greenhouse.io", "job-boards.eu.greenhouse.io"],
    regions: ["India", "Bengaluru"],
    focus: ["Backend", "Android", "Frontend", "Full Stack", "QA", "Data Engineering"],
    verificationEvidence: {
      careersPageUrl: "https://groww.in/careers",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/groww/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Groww corporate careers portal links directly to Greenhouse board token 'groww' (EU Greenhouse hosts India roles).",
    },
  },
  {
    employerId: "mongodb",
    company: "MongoDB",
    officialDomain: "mongodb.com",
    careerPortalUrl: "https://www.mongodb.com/company/careers",
    atsProvider: "greenhouse",
    boardToken: "mongodb",
    indiaHiring: true,
    allowedJobHosts: ["mongodb.com", "www.mongodb.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Gurugram", "Gurgaon", "Mumbai", "Global"],
    focus: ["Backend", "Full Stack", "Database Internals", "AI", "ML", "Graduate"],
    verificationEvidence: {
      careersPageUrl: "https://www.mongodb.com/company/careers",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/mongodb/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "MongoDB corporate careers portal serves India/global requisitions backed by Greenhouse board 'mongodb' with mongodb.com/careers/job?gh_jid URLs.",
    },
  },
  {
    employerId: "rubrik",
    company: "Rubrik",
    officialDomain: "rubrik.com",
    careerPortalUrl: "https://www.rubrik.com/company/careers",
    atsProvider: "greenhouse",
    boardToken: "rubrik",
    indiaHiring: true,
    allowedJobHosts: ["rubrik.com", "www.rubrik.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Pune", "Global"],
    focus: ["Backend", "Distributed Systems", "Frontend", "QA", "Security", "Graduate"],
    verificationEvidence: {
      careersPageUrl: "https://www.rubrik.com/company/careers",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/rubrik/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Rubrik official careers site serves Bengaluru & Pune roles mapped to Greenhouse board 'rubrik' with rubrik.com/company/careers/departments/job URLs.",
    },
  },
  {
    employerId: "freshworks",
    company: "Freshworks",
    officialDomain: "freshworks.com",
    careerPortalUrl: "https://www.freshworks.com/company/careers/",
    atsProvider: "smartrecruiters",
    boardToken: "Freshworks",
    indiaHiring: true,
    allowedJobHosts: ["freshworks.com", "www.freshworks.com", "jobs.smartrecruiters.com", "careers.smartrecruiters.com"],
    regions: ["India", "Chennai", "Bengaluru", "Hyderabad"],
    focus: ["Full Stack", "Backend", "Frontend", "QA", "AI", "Support Engineering"],
    verificationEvidence: {
      careersPageUrl: "https://www.freshworks.com/company/careers/",
      atsApiEndpoint: "https://api.smartrecruiters.com/v1/companies/Freshworks/postings",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Freshworks official careers page links to SmartRecruiters board token 'Freshworks' with Chennai, Bengaluru, and Hyderabad roles.",
    },
  },
  {
    employerId: "browserstack",
    company: "BrowserStack",
    officialDomain: "browserstack.com",
    careerPortalUrl: "https://www.browserstack.com/careers",
    atsProvider: "workday",
    boardToken: "External",
    workdayTenant: "browserstack",
    workdayDatacenter: "wd3",
    indiaHiring: true,
    allowedJobHosts: ["browserstack.com", "www.browserstack.com", "browserstack.wd3.myworkdayjobs.com"],
    regions: ["India", "Mumbai", "Bengaluru", "Remote"],
    focus: ["QA", "Testing", "Automation", "Backend", "Full Stack", "AI"],
    verificationEvidence: {
      careersPageUrl: "https://www.browserstack.com/careers",
      atsApiEndpoint: "https://browserstack.wd3.myworkdayjobs.com/wday/cxs/browserstack/External/jobs",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "BrowserStack official careers page integrates Workday CXS portal browserstack.wd3.myworkdayjobs.com/External for India Remote/Mumbai engineering & QA.",
    },
  },
  {
    employerId: "paypal",
    company: "PayPal",
    officialDomain: "paypal.com",
    careerPortalUrl: "https://careers.pypl.com/",
    atsProvider: "workday",
    boardToken: "jobs",
    workdayTenant: "paypal",
    workdayDatacenter: "wd1",
    indiaHiring: true,
    allowedJobHosts: ["paypal.com", "careers.pypl.com", "paypal.wd1.myworkdayjobs.com"],
    regions: ["India", "Chennai", "Bengaluru", "Mumbai", "Global"],
    focus: ["Software Engineering", "Backend", "QA", "Payments", "AI", "ML"],
    verificationEvidence: {
      careersPageUrl: "https://careers.pypl.com/",
      atsApiEndpoint: "https://paypal.wd1.myworkdayjobs.com/wday/cxs/paypal/jobs/jobs",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "PayPal corporate careers (careers.pypl.com) resolves to Workday tenant paypal.wd1.myworkdayjobs.com/jobs.",
    },
  },
  {
    employerId: "cred",
    company: "CRED",
    officialDomain: "cred.club",
    careerPortalUrl: "https://careers.cred.club/",
    atsProvider: "lever",
    boardToken: "cred",
    indiaHiring: true,
    allowedJobHosts: ["cred.club", "careers.cred.club", "jobs.lever.co"],
    regions: ["India", "Bengaluru"],
    focus: ["Backend", "Frontend", "Android", "Data Science", "ML", "Fintech"],
    verificationEvidence: {
      careersPageUrl: "https://careers.cred.club/",
      atsApiEndpoint: "https://api.lever.co/v0/postings/cred?mode=json",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "CRED official careers portal links to Lever board token 'cred' serving Bengaluru engineering positions.",
    },
  },
  {
    employerId: "twilio",
    company: "Twilio",
    officialDomain: "twilio.com",
    careerPortalUrl: "https://jobs.twilio.com/careers",
    atsProvider: "greenhouse",
    boardToken: "twilio",
    indiaHiring: true,
    allowedJobHosts: ["twilio.com", "jobs.twilio.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Remote", "Global"],
    focus: ["Backend", "Full Stack", "Platform", "Cloud", "API"],
    verificationEvidence: {
      careersPageUrl: "https://jobs.twilio.com/careers",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/twilio/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Twilio official careers site references Greenhouse board 'twilio' with India remote & Bengaluru engineering openings.",
    },
  },
  {
    employerId: "datadog",
    company: "Datadog",
    officialDomain: "datadoghq.com",
    careerPortalUrl: "https://careers.datadoghq.com/",
    atsProvider: "greenhouse",
    boardToken: "datadog",
    indiaHiring: true,
    allowedJobHosts: ["datadoghq.com", "careers.datadoghq.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Global"],
    focus: ["Systems", "Backend", "Full Stack", "Cloud", "AI", "Observability"],
    verificationEvidence: {
      careersPageUrl: "https://careers.datadoghq.com/",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/datadog/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Datadog official careers portal serves Greenhouse-backed job detail URLs under careers.datadoghq.com/detail?gh_jid.",
    },
  },
  {
    employerId: "meesho",
    company: "Meesho",
    officialDomain: "meesho.com",
    careerPortalUrl: "https://www.meesho.io/jobs",
    atsProvider: "lever",
    boardToken: "meesho",
    indiaHiring: true,
    allowedJobHosts: ["meesho.com", "meesho.io", "www.meesho.io", "jobs.lever.co"],
    regions: ["India", "Bengaluru"],
    focus: ["Backend", "Frontend", "Android", "Data Science", "SDE", "Graduate"],
    verificationEvidence: {
      careersPageUrl: "https://www.meesho.io/jobs",
      atsApiEndpoint: "https://api.lever.co/v0/postings/meesho?mode=json",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Meesho corporate site links to Lever board 'meesho' hosting India SDE & Data Science roles.",
    },
  },
  {
    employerId: "bosch",
    company: "Bosch Group",
    officialDomain: "bosch.com",
    careerPortalUrl: "https://careers.smartrecruiters.com/BoschGroup",
    atsProvider: "smartrecruiters",
    boardToken: "BoschGroup",
    indiaHiring: true,
    allowedJobHosts: ["bosch.com", "jobs.smartrecruiters.com", "careers.smartrecruiters.com"],
    regions: ["India", "Bengaluru", "Pune", "Coimbatore", "Europe", "Global"],
    focus: ["Embedded", "Software Engineer", "Java", "Python", "QA", "Graduate"],
    verificationEvidence: {
      careersPageUrl: "https://careers.smartrecruiters.com/BoschGroup",
      atsApiEndpoint: "https://api.smartrecruiters.com/v1/companies/BoschGroup/postings",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Bosch official global SmartRecruiters portal hosts India graduate trainee, embedded, and software roles.",
    },
  },
  {
    employerId: "salesforce",
    company: "Salesforce",
    officialDomain: "salesforce.com",
    careerPortalUrl: "https://careers.salesforce.com",
    atsProvider: "workday",
    boardToken: "External_Career_Site",
    workdayTenant: "salesforce",
    workdayDatacenter: "wd12",
    indiaHiring: true,
    allowedJobHosts: ["salesforce.com", "careers.salesforce.com", "salesforce.wd12.myworkdayjobs.com"],
    regions: ["India", "Hyderabad", "Bengaluru", "Mumbai", "Global"],
    focus: ["Software Engineering", "Cloud", "Java", "AI", "QA"],
    verificationEvidence: {
      careersPageUrl: "https://careers.salesforce.com",
      atsApiEndpoint: "https://salesforce.wd12.myworkdayjobs.com/wday/cxs/salesforce/External_Career_Site/jobs",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Salesforce Workday CXS portal salesforce.wd12.myworkdayjobs.com/External_Career_Site.",
    },
  },
  {
    employerId: "stripe",
    company: "Stripe",
    officialDomain: "stripe.com",
    careerPortalUrl: "https://stripe.com/jobs",
    atsProvider: "greenhouse",
    boardToken: "stripe",
    indiaHiring: true,
    allowedJobHosts: ["stripe.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Global", "US", "Europe"],
    focus: ["Backend", "Full Stack", "Distributed Systems", "Frontend", "Security"],
    verificationEvidence: {
      careersPageUrl: "https://stripe.com/jobs",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Stripe official jobs portal renders Greenhouse requisitions via stripe.com/jobs/search?gh_jid.",
    },
  },
  {
    employerId: "cloudflare",
    company: "Cloudflare",
    officialDomain: "cloudflare.com",
    careerPortalUrl: "https://www.cloudflare.com/careers/",
    atsProvider: "greenhouse",
    boardToken: "cloudflare",
    indiaHiring: true,
    allowedJobHosts: ["cloudflare.com", "www.cloudflare.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Global", "US", "Europe"],
    focus: ["Systems", "Networking", "Full Stack", "Distributed Systems", "Security"],
    verificationEvidence: {
      careersPageUrl: "https://www.cloudflare.com/careers/",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Cloudflare careers portal embeds Greenhouse board token 'cloudflare'.",
    },
  },
  {
    employerId: "databricks",
    company: "Databricks",
    officialDomain: "databricks.com",
    careerPortalUrl: "https://www.databricks.com/company/careers",
    atsProvider: "greenhouse",
    boardToken: "databricks",
    indiaHiring: true,
    allowedJobHosts: ["databricks.com", "www.databricks.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["India", "Bengaluru", "Global", "US", "Europe"],
    focus: ["Data Engineering", "Distributed Systems", "ML", "Backend"],
    verificationEvidence: {
      careersPageUrl: "https://www.databricks.com/company/careers",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/databricks/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Databricks careers site serves Greenhouse requisitions via databricks.com/company/careers/open-positions/job?gh_jid.",
    },
  },
  {
    employerId: "gitlab",
    company: "GitLab",
    officialDomain: "gitlab.com",
    careerPortalUrl: "https://about.gitlab.com/jobs/",
    atsProvider: "greenhouse",
    boardToken: "gitlab",
    indiaHiring: true,
    allowedJobHosts: ["about.gitlab.com", "gitlab.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["Remote", "India", "Global"],
    focus: ["Backend", "DevOps", "Go", "Ruby", "Platform", "Security"],
    verificationEvidence: {
      careersPageUrl: "https://about.gitlab.com/jobs/",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "GitLab official handbook/jobs page links to Greenhouse board 'gitlab'.",
    },
  },
  {
    employerId: "notion",
    company: "Notion",
    officialDomain: "notion.so",
    careerPortalUrl: "https://www.notion.so/careers",
    atsProvider: "ashby",
    boardToken: "notion",
    indiaHiring: true,
    allowedJobHosts: ["notion.so", "www.notion.so", "jobs.ashbyhq.com"],
    regions: ["India", "Hyderabad", "US", "Global"],
    focus: ["Full Stack", "Product Engineering", "AI", "Infrastructure"],
    verificationEvidence: {
      careersPageUrl: "https://www.notion.so/careers",
      atsApiEndpoint: "https://api.ashbyhq.com/posting-api/job-board/notion",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Notion careers portal embeds Ashby board 'notion'.",
    },
  },
  {
    employerId: "figma",
    company: "Figma",
    officialDomain: "figma.com",
    careerPortalUrl: "https://www.figma.com/careers/",
    atsProvider: "greenhouse",
    boardToken: "figma",
    indiaHiring: false,
    allowedJobHosts: ["figma.com", "www.figma.com", "boards.greenhouse.io", "job-boards.greenhouse.io"],
    regions: ["US", "Global"],
    focus: ["Frontend", "Graphics", "Infrastructure", "Product Engineering"],
    verificationEvidence: {
      careersPageUrl: "https://www.figma.com/careers/",
      atsApiEndpoint: "https://boards-api.greenhouse.io/v1/boards/figma/jobs?content=true",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Figma careers site links to Greenhouse board token 'figma'.",
    },
  },
  {
    employerId: "linear",
    company: "Linear",
    officialDomain: "linear.app",
    careerPortalUrl: "https://linear.app/careers",
    atsProvider: "ashby",
    boardToken: "linear",
    indiaHiring: false,
    allowedJobHosts: ["linear.app", "jobs.ashbyhq.com"],
    regions: ["Remote", "US", "Europe"],
    focus: ["Product Engineering", "TypeScript", "React", "Backend"],
    verificationEvidence: {
      careersPageUrl: "https://linear.app/careers",
      atsApiEndpoint: "https://api.ashbyhq.com/posting-api/job-board/linear",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "Linear careers page integrates Ashby board token 'linear'.",
    },
  },
  {
    employerId: "openai",
    company: "OpenAI",
    officialDomain: "openai.com",
    careerPortalUrl: "https://openai.com/careers",
    atsProvider: "ashby",
    boardToken: "openai",
    indiaHiring: false,
    allowedJobHosts: ["openai.com", "jobs.ashbyhq.com"],
    regions: ["US", "Global"],
    focus: ["AI", "ML", "Research", "Distributed Systems", "Backend"],
    verificationEvidence: {
      careersPageUrl: "https://openai.com/careers",
      atsApiEndpoint: "https://api.ashbyhq.com/posting-api/job-board/openai",
      evidenceType: "corporate_careers_verified_link",
      verifiedAt: "2026-12-30",
      notes: "OpenAI careers page serves Ashby job board token 'openai'.",
    },
  },
]);

function normalizeCompanyName(name = "") {
  return String(name || "")
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\b(inc|llc|ltd|pvt|private|limited|corp|corporation|gmbh|technologies|technology|group)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(str = "") {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findRegistryEmployerByCompany(companyName = "") {
  const norm = normalizeCompanyName(companyName);
  if (!norm || norm.length < 2) return null;

  const exact = OFFICIAL_EMPLOYER_REGISTRY.find(
    (entry) => normalizeCompanyName(entry.company) === norm || entry.employerId === norm
  );
  if (exact) return exact;

  if (norm.length < 4) return null;
  return (
    OFFICIAL_EMPLOYER_REGISTRY.find((entry) => {
      const entryNorm = normalizeCompanyName(entry.company);
      if (!entryNorm || entryNorm.length < 3) return false;
      const entryInNorm = new RegExp(`(?:^|\\s)${escapeRegExp(entryNorm)}(?:$|\\s)`).test(norm);
      const normInEntry = new RegExp(`(?:^|\\s)${escapeRegExp(norm)}(?:$|\\s)`).test(entryNorm);
      return entryInNorm || normInEntry;
    }) || null
  );
}

function findRegistryEmployerByBoard(atsProvider, boardToken) {
  const prov = String(atsProvider || "").toLowerCase();
  const tok = String(boardToken || "").toLowerCase();
  if (!prov || !tok) return null;
  return (
    OFFICIAL_EMPLOYER_REGISTRY.find(
      (entry) => entry.atsProvider === prov && String(entry.boardToken || "").toLowerCase() === tok
    ) || null
  );
}

function listOfficialEmployers() {
  return OFFICIAL_EMPLOYER_REGISTRY.map((e) => ({
    ...e,
    verificationEvidence: e.verificationEvidence ? { ...e.verificationEvidence } : null,
  }));
}

module.exports = {
  OFFICIAL_EMPLOYER_REGISTRY,
  normalizeCompanyName,
  findRegistryEmployerByCompany,
  findRegistryEmployerByBoard,
  listOfficialEmployers,
};
