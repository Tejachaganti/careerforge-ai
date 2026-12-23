"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  extractStructuredData,
  detectSections,
  extractCertifications,
  extractAchievements,
  extractSkills,
} = require("../services/resume/resumeParser.service");
const { analyzeATS, findMissingKeywords } = require("../services/resume/atsAnalyzer.service");
const { ResumeIntelligenceService } = require("../services/resume/resumeIntelligence.service");

// Realistic Fresher Resume
const FRESHER_RESUME = `
Jane Doe
jane.doe@university.edu | (555) 234-5678 | github.com/janedoe | linkedin.com/in/janedoe

EDUCATION
Bachelor of Science in Computer Science
State University, Graduated May 2024
GPA: 3.9/4.0 | Dean's List (All Semesters)

TECHNICAL SKILLS
Languages: Python, JavaScript, TypeScript, SQL, HTML, CSS
Frameworks & Libraries: React, Node.js, Express, FastAPI, Tailwind CSS
Databases & Tools: PostgreSQL, MongoDB, Git, Docker, Postman

PROJECTS
E-Commerce Full Stack Application | github.com/janedoe/ecommerce
- Developed a high-performance web store using React, Node.js, Express, and PostgreSQL.
- Implemented JWT authentication, role-based access control, and stripe payment integration.
- Designed REST APIs with 99.8% test coverage using Jest and Supertest.

Distributed Task Queue | github.com/janedoe/task-queue
- Built an asynchronous distributed job processor in Python and Redis supporting 1,500 jobs/sec.
- Optimized query latency by 45% using database indexing and caching strategies.

Machine Learning Sentiment Classifier
- Engineered a natural language processing model using Python and scikit-learn.
- Achieved 92% classification accuracy on a benchmark dataset of 50,000 product reviews.

HONORS & AWARDS
- 1st Place Winner at Hackathon 2023 out of 120 participating teams.
- Merit Scholarship recipient for academic excellence in computer science.

CERTIFICATIONS
- AWS Certified Cloud Practitioner
- Certified Kubernetes Application Developer (CKAD)
`;

// Realistic Senior Resume
const SENIOR_RESUME = `
John Smith
john.smith@techcorp.com | (555) 987-6543 | github.com/johnsmith | linkedin.com/in/johnsmith

PROFESSIONAL SUMMARY
Results-driven Lead Software Architect with 8+ years of experience designing cloud-native distributed microservices, scaling high-throughput transaction pipelines, and mentoring high-velocity engineering teams.

EXPERIENCE
Lead Software Architect | Global FinTech Inc. | 2020 - Present
- Spearheaded migration of monolithic core payments engine to event-driven Go and Java microservices.
- Scaled daily transaction volume by 350% while reducing p99 latency from 450ms to 65ms.
- Mentored a cross-functional squad of 14 backend and frontend engineers across 3 timezones.
- Orchestrated zero-downtime deployment pipelines using Kubernetes, Docker, and Terraform on AWS.

Senior Backend Engineer | DataCloud Systems | 2017 - 2020
- Built resilient streaming pipelines processing 10M+ events daily with Apache Kafka and PostgreSQL.
- Improved database query performance by 60% through partitioning, indexing, and Redis caching.
- Delivered 24 major features on schedule following Agile and Scrum best practices.

EDUCATION
Master of Science in Computer Science | Tech Institute | 2017
Bachelor of Science in Software Engineering | State University | 2015

LICENSES & CERTIFICATIONS
- AWS Certified Solutions Architect Professional
- Certified Kubernetes Administrator (CKA)
- HashiCorp Certified Terraform Associate

AWARDS & RECOGNITION
- Employee of the Year 2022 for outstanding leadership during peak trading events.
- Published research on distributed consensus algorithms in IEEE Cloud Computing.
`;

test("Flagship Resume Analyzer: Section Detection identifies standard headings accurately", () => {
  const sections = detectSections(FRESHER_RESUME);
  assert.ok(sections.education.includes("State University"));
  assert.ok(sections.skills.includes("Python"));
  assert.ok(sections.projects.includes("E-Commerce Full Stack Application"));
  assert.ok(sections.certifications.includes("AWS Certified Cloud Practitioner"));
  assert.ok(sections.achievements.includes("1st Place Winner"));
});

test("Flagship Resume Analyzer: Certifications & Achievements Extraction extracts verified credentials without hallucination", () => {
  const parsedFresher = extractStructuredData(FRESHER_RESUME);
  assert.equal(parsedFresher.certifications.hasCertifications, true);
  assert.ok(parsedFresher.certifications.items.some((c) => /aws certified/i.test(c)));
  assert.ok(parsedFresher.certifications.items.some((c) => /kubernetes/i.test(c)));

  assert.equal(parsedFresher.achievements.hasAchievements, true);
  assert.ok(parsedFresher.achievements.items.some((a) => /hackathon/i.test(a)));
  assert.ok(parsedFresher.achievements.items.some((a) => /scholarship/i.test(a)));

  const parsedSenior = extractStructuredData(SENIOR_RESUME);
  assert.equal(parsedSenior.certifications.hasCertifications, true);
  assert.ok(parsedSenior.certifications.items.some((c) => /solutions architect/i.test(c)));
  assert.ok(parsedSenior.certifications.items.some((c) => /terraform/i.test(c)));
  assert.ok(parsedSenior.achievements.items.some((a) => /employee of the year/i.test(a)));
});

test("Flagship Resume Analyzer: Fresher Resume is scored fairly based on projects without harsh 40-point experience penalty", () => {
  const parsed = extractStructuredData(FRESHER_RESUME);
  const ats = analyzeATS(FRESHER_RESUME, "", parsed);

  // Experience score for a fresher with 3 strong projects should be >= 70, not the legacy 45
  assert.ok(ats.categoryScores.experience >= 70, `Fresher experience score was ${ats.categoryScores.experience}, expected >= 70`);
  assert.ok(ats.overallScore >= 70, `Overall ATS score was ${ats.overallScore}, expected >= 70`);
  assert.ok(ats.strengths.some((s) => /project/i.test(s)), "Expected project portfolio recognized in strengths");
});

test("Flagship Resume Analyzer: Stop words are strictly excluded from missing keywords", () => {
  const jobDescription = `
  We are looking for a Software Engineer to join our team. The candidate will be responsible for
  working with cross-functional teams to build and maintain high quality web solutions.
  Requirements: Strong experience with React, TypeScript, GraphQL, Docker, and Kubernetes.
  The candidate must have ability to deliver results under tight deadlines.
  `;

  const missing = findMissingKeywords("javascript html css", jobDescription);
  // Common stop words must NOT be suggested
  const forbiddenStopWords = ["with", "work", "working", "team", "responsibilities", "requirements", "candidate", "ability", "deliver", "solutions"];
  for (const stopWord of forbiddenStopWords) {
    assert.ok(!missing.includes(stopWord), `Stop word "${stopWord}" was inappropriately suggested in missing keywords`);
  }

  // Real missing skills must be present
  assert.ok(missing.includes("react"));
  assert.ok(missing.includes("typescript"));
  assert.ok(missing.includes("docker"));
});

test("Flagship Resume Analyzer: Multi-stack technologies (Python, Django, PostgreSQL) are recognized from full catalog", () => {
  const pythonResume = `
  Jane Developer
  jane@example.com | (555) 123-4567 | github.com/janedev

  SKILLS
  Python, Django, FastAPI, PostgreSQL, Redis, Docker, Git, Linux, Celery

  EXPERIENCE
  Backend Engineer | WebSolutions | 2021 - Present
  - Developed backend microservices using Python, Django, and PostgreSQL.
  - Implemented Redis caching and Celery task queues reducing response times by 35%.
  - Orchestrated containerized deployments with Docker and Linux servers.

  EDUCATION
  Bachelor of Science in Computer Science | 2021
  `;

  const parsed = extractStructuredData(pythonResume);
  const ats = analyzeATS(pythonResume, "Looking for Python Django PostgreSQL backend engineer", parsed);

  assert.ok(ats.categoryScores.skills >= 75, `Expected skills score >= 75, got ${ats.categoryScores.skills}`);
  assert.ok(ats.matchRate >= 80, `Expected matchRate >= 80, got ${ats.matchRate}`);
});

test("Flagship Resume Analyzer: Re-analysis of identical resume text with new Job Description updates ATS & review instead of returning stale cached data", async () => {
  const mockRepo = {
    records: new Map(),
    async findByDocumentId(docId) { return this.records.get(docId) || null; },
    async create(data) {
      const doc = { _id: "res-1", ...data };
      this.records.set(data.documentId, doc);
      return doc;
    },
    async updateById(id, userId, updates) {
      const existing = this.records.get("doc-123");
      if (existing) {
        Object.assign(existing, updates);
        return existing;
      }
      return null;
    },
  };

  const mockKnowledge = {
    callCount: 0,
    async ingestDocument() {
      this.callCount += 1;
      return {
        status: this.callCount === 1 ? "ingested" : "unchanged",
        metadata: { documentId: "doc-123", hash: "hash123", version: 1 },
        chunks: 2,
      };
    },
  };

  const service = new ResumeIntelligenceService({
    repository: mockRepo,
    knowledge: mockKnowledge,
    ai: { generate: async () => JSON.stringify({ executiveSummary: "AI Review", targetRoles: [] }) },
  });

  // First analysis without job description
  const initial = await service.uploadAndAnalyze({
    userId: "user-1",
    resumeText: SENIOR_RESUME,
    title: "Senior Resume",
  });
  assert.equal(initial.analysis.matchRate, null);

  // Second analysis with React frontend JD
  const reanalyzed = await service.uploadAndAnalyze({
    userId: "user-1",
    resumeText: SENIOR_RESUME,
    title: "Senior Resume",
    jobDescription: "Staff Frontend Engineer specializing in React, Next.js, and CSS architecture",
  });

  // Must re-evaluate match rate against the specific target job
  assert.notEqual(reanalyzed.analysis.matchRate, null);
  assert.ok(reanalyzed.analysis.missingSkills.some((s) => ["react", "next.js", "css"].includes(s)));
});

test("Flagship Resume Analyzer: exportImprovedResume outputs rewritten PDF/DOCX without fabricating education", async () => {
  const pdf = require("pdf-parse");
  const mammoth = require("mammoth");

  const mockRepo = {
    async findById(id, userId) {
      if (userId !== "user-1") return null;
      return {
        _id: id,
        userId,
        title: "No_Degree_Developer_Resume.txt",
        text: "Sam Dev\nsam@example.com\n\nSKILLS\nPython, FastAPI, Docker\n\nEXPERIENCE\nBackend Developer | DataWorks | 2022 - Present\n- Built REST APIs in FastAPI handling 10k requests/day.",
        parsedData: {
          contact: { name: "Sam Dev", email: "sam@example.com" },
          skills: { languages: ["Python"], frameworks: ["FastAPI"], cloud_devops: ["Docker"], allSkills: ["Python", "FastAPI", "Docker"] },
          experience: { estimatedYears: 2, detectedRoles: ["Backend Developer"], highlights: ["Built REST APIs in FastAPI handling 10k requests/day."] },
          education: { degrees: [] },
        },
        ats: {
          overallScore: 76,
          improvementSuggestions: ["Highlight asynchronous FastAPI request throughput improvements."],
        },
        review: {
          executiveSummary: "Backend Developer specializing in Python and FastAPI.",
        },
      };
    },
  };

  const service = new ResumeIntelligenceService({
    repository: mockRepo,
    ai: {
      generate: async () => JSON.stringify({
        summary: "Results-driven Backend Developer specializing in Python, FastAPI, and Docker microservices.",
        highlights: ["Engineered high-availability FastAPI services supporting 10k+ daily requests with Docker."],
      }),
    },
  });

  const pdfDoc = await service.exportImprovedResume({
    userId: "user-1",
    resumeId: "res-1",
    format: "pdf",
    targetRole: "Senior Python Engineer",
    company: "Calpion Inc.",
    appliedSuggestions: ["Optimized FastAPI endpoints for low latency."],
  });

  assert.equal(pdfDoc.mimeType, "application/pdf");
  assert.match(pdfDoc.fileName, /_Improved_Resume\.pdf/);
  const parsedPdf = await pdf(new Uint8Array(pdfDoc.buffer));
  assert.ok(parsedPdf.text.includes("CALPION INC."));
  assert.ok(parsedPdf.text.includes("FastAPI"));
  // Crucial truthfulness check: must NOT invent Bachelor of Science degree when none existed
  assert.ok(!parsedPdf.text.includes("Bachelor of Science"));

  const docxDoc = await service.exportImprovedResume({
    userId: "user-1",
    resumeId: "res-1",
    format: "docx",
    targetRole: "Senior Python Engineer",
    company: "Calpion Inc.",
  });

  assert.match(docxDoc.fileName, /_Improved_Resume\.docx/);
  const extractedDocx = await mammoth.extractRawText({ buffer: docxDoc.buffer });
  assert.ok(extractedDocx.value.includes("CALPION INC."));
  assert.ok(!extractedDocx.value.includes("Bachelor of Science"));
});
