"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeATS } = require("../services/resume/atsAnalyzer.service");
const { cleanText, extractStructuredData } = require("../services/resume/resumeParser.service");
const { ResumeIntelligenceService } = require("../services/resume/resumeIntelligence.service");

test("ResumeParser: cleanText cleans null bytes, carriage returns, and excessive whitespace", () => {
  const dirty = "Hello\u0000 World!\r\n\r\n\r\n\r\nTest line.";
  const cleaned = cleanText(dirty);
  assert.doesNotMatch(cleaned, /\u0000/);
  assert.doesNotMatch(cleaned, /\r/);
  assert.doesNotMatch(cleaned, /\n{3,}/);
  assert.equal(cleaned, "Hello World!\n\nTest line.");
});

test("ATSAnalyzer: analyzes resume text and produces objective scores and keyword gaps", () => {
  const sampleResume = `
    Experienced Full Stack Software Engineer with 4 years of experience.
    Developed scalable REST APIs using Node.js, Express, and MongoDB serving 100000 daily active users.
    Implemented responsive frontend interfaces using React and TypeScript.
    Optimized database queries, reducing latency by 35%.
    Built automated CI/CD deployment pipelines using Docker and GitHub Actions, achieving 99% uptime.
    Spearheaded team migration to AWS cloud infrastructure across 12 services.
    Education: Bachelor of Science in Computer Science from State University.
  `;

  const jobDescription = "Looking for a React and Python developer with AWS and Docker experience.";

  const result = analyzeATS(sampleResume, jobDescription);
  assert.ok(typeof result.overallScore === "number");
  assert.ok(result.overallScore >= 0 && result.overallScore <= 100);
  assert.ok(result.categoryScores.skills > 50);
  assert.ok(result.categoryScores.actionVerbs > 50);
  assert.ok(result.categoryScores.achievements > 50);
  assert.ok(Array.isArray(result.strengths));
  assert.ok(Array.isArray(result.improvementSuggestions));
  assert.ok(result.missingKeywords.includes("python"));
});

test("ATSAnalyzer: rejects text that is too short", () => {
  assert.throws(
    () => analyzeATS("Short resume"),
    /too short for ATS analysis/
  );
});

test("ResumeParser: extractStructuredData extracts skills, experience, education, and contact without hallucination", () => {
  const sampleResume = `
    Jane Doe | Software Engineer
    Email: jane.doe@example.com | Phone: (555) 123-4567 | github.com/janedoe | linkedin.com/in/janedoe
    
    Summary:
    Passionate Full Stack Developer with 4 years of experience building modern web applications.
    
    Technical Skills:
    - Languages: JavaScript, TypeScript, Python, SQL, HTML5, CSS3
    - Frameworks: React, Node.js, Express, Next.js, Tailwind CSS
    - Databases: MongoDB, PostgreSQL, Redis
    - Cloud & DevOps: AWS, Docker, Kubernetes, CI/CD, Git
    
    Work Experience:
    Senior Software Engineer | Tech Corp | 2021 - Present
    - Built responsive frontend interfaces using React and TypeScript.
    - Engineered microservices in Node.js and Express serving 50000 daily users.
    - Optimized MongoDB queries, reducing query response times by 40%.
    
    Software Developer | Web Agency | 2019 - 2021
    - Developed full-stack features using Python, React, and PostgreSQL.
    
    Education:
    Bachelor of Science in Computer Science | State University | Graduated 2019
    
    Projects:
    - E-Commerce Platform: Developed high-concurrency store using Next.js, Stripe, and Redis.
  `;

  const data = extractStructuredData(sampleResume);

  // 1. Contact Extraction
  assert.equal(data.contact.email, "jane.doe@example.com");
  assert.equal(data.contact.phone, "(555) 123-4567");
  assert.equal(data.contact.github, "https://github.com/janedoe");
  assert.equal(data.contact.linkedin, "https://linkedin.com/in/janedoe");

  // 2. Skill Extraction
  assert.ok(data.skills.languages.includes("javascript"));
  assert.ok(data.skills.languages.includes("typescript"));
  assert.ok(data.skills.frameworks.includes("react"));
  assert.ok(data.skills.frameworks.includes("node.js"));
  assert.ok(data.skills.databases.includes("mongodb"));
  assert.ok(data.skills.databases.includes("postgresql"));
  assert.ok(data.skills.cloud_devops.includes("docker"));
  assert.ok(data.skills.cloud_devops.includes("aws"));

  // 3. Experience Extraction
  assert.ok(data.experience.estimatedYears >= 4);
  assert.ok(data.experience.detectedRoles.includes("software engineer"));
  assert.ok(data.experience.highlights.length > 0);

  // 4. Education Extraction
  assert.ok(data.education.degrees.includes("Bachelor's Degree"));
  assert.equal(data.education.fieldOfStudy?.toLowerCase(), "computer science");

  // 5. Projects Extraction
  assert.ok(data.projects.hasProjects);
});

test("ATSAnalyzer: computes matchRate and specific missing skills when job description is supplied", () => {
  const resume = `
    Full Stack Developer with 4 years of professional experience building web applications with React, JavaScript, Node.js, Express, MongoDB, and HTML/CSS.
    Built responsive web apps and created scalable RESTful APIs serving 20000 active users.
    Graduated with a Bachelor of Science in Computer Science from State University.
    Spearheaded modern testing using Jest and Git version control workflows.
  `;
  const jobDesc = "We need a senior developer experienced in React, TypeScript, Python, Docker, and AWS cloud environments.";

  const result = analyzeATS(resume, jobDesc);
  assert.ok(typeof result.matchRate === "number");
  assert.ok(result.matchRate < 100);
  assert.ok(result.missingKeywords.includes("python"));
  assert.ok(result.missingKeywords.includes("docker"));
  assert.ok(result.missingKeywords.includes("aws"));
});

test("ResumeIntelligence: uploadAndAnalyze generates structured parsedData, ATS, and career review", async () => {
  let createdResume = null;
  const mockRepository = {
    findByDocumentId: async () => null,
    create: async (data) => {
      createdResume = { _id: "res-123", ...data, createdAt: new Date(), updatedAt: new Date() };
      return createdResume;
    },
  };

  const mockKnowledge = {
    ingestDocument: async ({ documentId, text }) => ({
      status: "indexed",
      metadata: { documentId: documentId || "doc-123", hash: "mockhash123", version: 1 },
      chunks: 2,
    }),
  };

  const mockAI = {
    generate: async () => JSON.stringify({
      executiveSummary: "Skilled engineer with React and Node experience.",
      seniorityLevel: "Mid-Level",
      targetRoles: [
        { title: "Full Stack Developer", fitScore: 90, matchLevel: "Strong", reason: "React & Node stack" },
        { title: "Frontend Developer", fitScore: 85, matchLevel: "Strong", reason: "React proficiency" },
      ],
      technicalStrengths: ["React", "Node.js", "Express"],
      missingSkills: ["Docker", "AWS"],
      actionableRecommendations: ["Deploy to AWS", "Add Docker containerization"],
      jobMatchingReadiness: { score: 80, status: "Ready to Apply", summary: "Competitive for mid-level roles" },
      overallVerdict: "Strong Candidate",
    }),
  };

  const service = new ResumeIntelligenceService({
    repository: mockRepository,
    knowledge: mockKnowledge,
    rag: { answer: async () => ({ answer: await mockAI.generate() }) },
    ai: mockAI,
  });

  const resumeText = `
    Experienced Full Stack Developer with 4 years of experience building scalable applications.
    Proficient in JavaScript, React, Node.js, Express, MongoDB, and Git version control.
    Built high-performance dashboard that improved team productivity by 25% across 10000 daily active users.
    Engineered backend REST APIs and implemented modern authentication systems.
    Education: Bachelor of Science in Computer Science from State University.
  `;

  const result = await service.uploadAndAnalyze({
    userId: "user-456",
    resumeText,
    title: "My Tech Resume",
  });

  assert.equal(result.id, "res-123");
  assert.equal(result.title, "My Tech Resume");
  assert.ok(typeof result.atsScore === "number");
  assert.ok(result.extractedData.skills.allSkills.includes("react"));
  assert.ok(result.extractedData.skills.allSkills.includes("node.js"));
  assert.equal(result.review.seniorityLevel, "Mid-Level");
  assert.equal(result.review.targetRoles.length, 2);
  assert.equal(result.review.targetRoles[0].title, "Full Stack Developer");
  assert.equal(result.text, undefined, "Raw text must not be exposed in formatted output");
});

test("ResumeIntelligence: deterministic fallback review works when AI is offline or returns error", async () => {
  let createdResume = null;
  const mockRepository = {
    findByDocumentId: async () => null,
    create: async (data) => {
      createdResume = { _id: "res-789", ...data, createdAt: new Date(), updatedAt: new Date() };
      return createdResume;
    },
  };

  const mockKnowledge = {
    ingestDocument: async () => { throw new Error("Knowledge service offline"); },
  };

  const mockAI = {
    generate: async () => { throw new Error("AI provider credit exhausted"); },
  };

  const service = new ResumeIntelligenceService({
    repository: mockRepository,
    knowledge: mockKnowledge,
    rag: {},
    ai: mockAI,
  });

  const resumeText = `
    Full Stack Developer with 4 years of experience building modern web systems and scalable services.
    Skills: React, Node.js, TypeScript, PostgreSQL, Docker, Git, REST APIs, and microservices architecture.
    Engineered high-throughput data processing workflows serving 45000 users and reduced latency by 30%.
    Education: Bachelor of Science in Computer Science from State University.
  `;

  const result = await service.uploadAndAnalyze({
    userId: "user-456",
    resumeText,
    title: "Offline Test Resume",
  });

  assert.ok(result.id);
  assert.ok(result.review.executiveSummary);
  assert.ok(Array.isArray(result.review.targetRoles));
  assert.ok(result.review.targetRoles.length > 0);
  assert.ok(result.review.jobMatchingReadiness.status);
});

test("ResumeIntelligence: enforces user tenant isolation on compare and remove", async () => {
  const mockRepository = {
    findById: async (id, userId) => {
      if (id === "res-alice" && userId === "alice") return { _id: "res-alice", ats: { overallScore: 80, categoryScores: {} } };
      return null; // Bob cannot access Alice's resume
    },
    deleteById: async (id, userId) => {
      if (id === "res-alice" && userId === "alice") return { documentId: "doc-alice" };
      return null;
    },
  };

  const service = new ResumeIntelligenceService({
    repository: mockRepository,
    knowledge: { deleteDocument: async () => {} },
    rag: {},
  });

  await assert.rejects(
    async () => service.compare({ userId: "bob", leftId: "res-alice", rightId: "res-bob" }),
    /Both resume versions must belong to the current user/
  );

  const deleted = await service.remove({ userId: "bob", resumeId: "res-alice" });
  assert.equal(deleted, false, "Unauthorized delete must return false");
});


