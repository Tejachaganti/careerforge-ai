"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  CareerEvidenceService,
  normalizeSkill,
  skillsMatch,
  TECH_TAXONOMY,
} = require("../services/career/careerEvidence.service");

// Mock Models Helper
function createMockModel(data) {
  return {
    findOne: (query) => ({
      lean: async () => {
        if (typeof data === "function") return data(query);
        return data;
      },
      sort: () => ({
        lean: async () => {
          if (typeof data === "function") return data(query);
          return data;
        },
      }),
    }),
  };
}

// -----------------------------------------------------------------------------
// 1. STRICT TECHNOLOGY NORMALIZATION & BOUNDARY TESTS (Part 8)
// -----------------------------------------------------------------------------
test("Normalization: Strict boundaries prevent conflation of distinct technologies", () => {
  // Java != JavaScript
  assert.equal(skillsMatch("Java", "JavaScript"), false, "Java and JavaScript must NOT match");
  assert.equal(skillsMatch("java", "js"), false, "java and js must NOT match");

  // React != React Native
  assert.equal(skillsMatch("React", "React Native"), false, "React and React Native must NOT match");
  assert.equal(skillsMatch("React.js", "React Native"), false, "React.js and React Native must NOT match");

  // Python != PyTorch
  assert.equal(skillsMatch("Python", "PyTorch"), false, "Python and PyTorch must NOT match");
  assert.equal(skillsMatch("python3", "pytorch"), false, "python3 and pytorch must NOT match");

  // C != C++ != C#
  assert.equal(skillsMatch("C", "C++"), false, "C and C++ must NOT match");
  assert.equal(skillsMatch("C++", "C#"), false, "C++ and C# must NOT match");

  // Safe valid aliases DO match
  assert.equal(skillsMatch("React.js", "React"), true, "React.js and React must match");
  assert.equal(skillsMatch("reactjs", "React"), true, "reactjs and React must match");
  assert.equal(skillsMatch("Node.js", "Node"), true, "Node.js and Node must match");
  assert.equal(skillsMatch("postgres", "PostgreSQL"), true, "postgres and PostgreSQL must match");
  assert.equal(skillsMatch("ts", "TypeScript"), true, "ts and TypeScript must match");
  assert.equal(skillsMatch("py", "Python"), true, "py and Python must match");
  assert.equal(skillsMatch("k8s", "Kubernetes"), true, "k8s and Kubernetes must match");
});

// -----------------------------------------------------------------------------
// 2. MULTI-SOURCE EVIDENCE AGGREGATION & STRENGTH TIERS (Parts 3, 4, 5)
// -----------------------------------------------------------------------------
test("Evidence Graph: Correctly tiers skill evidence into STRONGLY_SUPPORTED, SUPPORTED, MENTIONED", async () => {
  const userId = new mongoose.Types.ObjectId();

  const mockProfile = {
    userId,
    skills: "React, Docker, Python, SQL",
  };

  const mockResume = {
    userId,
    ats: {
      score: 85,
      skills: ["React", "Python"],
    },
    parsedData: {
      projects: [
        {
          name: "E-Commerce App",
          technologies: ["React", "Node.js", "MongoDB"],
        },
      ],
    },
  };

  const mockGithub = {
    userId,
    score: 88,
    username: "testdev",
    languages: [
      { name: "Python", bytes: 120000, repositories: 3 },
      { name: "TypeScript", bytes: 40000, repositories: 1 },
    ],
    technologies: ["React", "FastAPI"],
    repositories: [
      {
        name: "e-commerce-backend",
        language: "Python",
        topics: ["fastapi", "react"],
        stars: 12,
        hasReadme: true,
      },
    ],
  };

  const mockPortfolio = {
    userId,
    score: 90,
    portfolioUrl: "https://testdev.dev",
    technologies: ["React", "Next.js"],
    projects: [
      {
        name: "E-Commerce App",
        technologies: ["React", "Next.js", "MongoDB"],
        hasLiveDemo: true,
        githubUrl: "https://github.com/testdev/ecommerce",
      },
    ],
  };

  const mockLinkedin = {
    userId,
    score: 80,
    skills: ["React", "Python", "Leadership"],
  };

  const service = new CareerEvidenceService({
    profileModel: createMockModel(mockProfile),
    resumeModel: createMockModel(mockResume),
    linkedinModel: createMockModel(mockLinkedin),
    githubModel: createMockModel(mockGithub),
    portfolioModel: createMockModel(mockPortfolio),
  });

  const graph = await service.getEvidenceGraph(userId);

  assert.ok(graph, "Evidence graph should be generated");
  assert.equal(graph.userId, String(userId));
  assert.equal(graph.profileHealth.sourcesConnected, 4);

  // Check React: Present in Resume, LinkedIn, GitHub, Portfolio (4 sources with code)
  const reactSkill = graph.skills.find((s) => s.normalizedSkill === "react");
  assert.ok(reactSkill, "React must be found");
  assert.equal(reactSkill.strength, "STRONGLY_SUPPORTED", "React must be STRONGLY_SUPPORTED");
  assert.ok(reactSkill.sources.length >= 3, "React should have >= 3 sources");
  assert.ok(reactSkill.confidence >= 0.9, "React confidence should be >= 0.9");

  // Check Python: Present in Resume, LinkedIn, GitHub (3 sources with language bytes)
  const pythonSkill = graph.skills.find((s) => s.normalizedSkill === "python");
  assert.ok(pythonSkill, "Python must be found");
  assert.equal(pythonSkill.strength, "STRONGLY_SUPPORTED", "Python must be STRONGLY_SUPPORTED");

  // Check Docker: Only in Profile declared (1 source, self-reported)
  const dockerSkill = graph.skills.find((s) => s.normalizedSkill === "docker");
  assert.ok(dockerSkill, "Docker must be found");
  assert.equal(dockerSkill.strength, "MENTIONED", "Docker without code proof must be MENTIONED");
  assert.equal(dockerSkill.sources.length, 1);

  // Check SQL: Only in Profile
  const sqlSkill = graph.skills.find((s) => s.normalizedSkill === "sql");
  assert.ok(sqlSkill, "SQL must be found");
  assert.equal(sqlSkill.strength, "MENTIONED");
});

// -----------------------------------------------------------------------------
// 3. PROJECT EVIDENCE DEDUPLICATION (Part 7)
// -----------------------------------------------------------------------------
test("Project Evidence: Deduplicates projects across Resume, GitHub, and Portfolio", async () => {
  const userId = new mongoose.Types.ObjectId();

  const mockResume = {
    userId,
    parsedData: {
      projects: [
        {
          name: "CareerForge AI",
          description: "AI Career Assistant",
          technologies: ["React", "Node.js"],
          url: "https://github.com/user/careerforge-ai",
        },
      ],
    },
  };

  const mockGithub = {
    userId,
    repositories: [
      {
        name: "careerforge-ai",
        description: "AI Career Platform backend and client",
        language: "JavaScript",
        topics: ["react", "nodejs", "mongodb"],
        url: "https://github.com/user/careerforge-ai",
        stars: 25,
        hasReadme: true,
      },
    ],
  };

  const mockPortfolio = {
    userId,
    projects: [
      {
        name: "CareerForge AI",
        description: "Autonomous career optimization platform",
        technologies: ["React", "Node.js", "Tailwind"],
        githubUrl: "https://github.com/user/careerforge-ai",
        liveUrl: "https://careerforge.example.com",
        hasLiveDemo: true,
      },
    ],
  };

  const service = new CareerEvidenceService({
    profileModel: createMockModel(null),
    resumeModel: createMockModel(mockResume),
    linkedinModel: createMockModel(null),
    githubModel: createMockModel(mockGithub),
    portfolioModel: createMockModel(mockPortfolio),
  });

  const graph = await service.getEvidenceGraph(userId);

  assert.ok(graph.projects, "Projects array must exist");
  assert.equal(graph.projects.length, 1, "Should deduplicate to exactly 1 unified project");

  const project = graph.projects[0];
  assert.equal(project.evidenceStrength, "STRONGLY_SUPPORTED");
  assert.ok(project.sources.includes("github"), "Should include github source");
  assert.ok(project.sources.includes("portfolio"), "Should include portfolio source");
  assert.ok(project.sources.includes("resume"), "Should include resume source");
  assert.equal(project.liveUrl, "https://careerforge.example.com");
  assert.ok(project.technologies.includes("react"));
  assert.ok(project.technologies.includes("nodejs") || project.technologies.includes("node.js"));
});

// -----------------------------------------------------------------------------
// 4. CROSS-SOURCE CONSISTENCY & CONTRADICTIONS (Part 6)
// -----------------------------------------------------------------------------
test("Cross-Source Consistency: Generates neutral observations for unverified claims", async () => {
  const userId = new mongoose.Types.ObjectId();

  const mockProfile = {
    userId,
    skills: "Kubernetes, Rust, React",
  };

  const mockResume = {
    userId,
    ats: { score: 70, skills: ["Kubernetes", "Rust"] },
  };

  const mockGithub = {
    userId,
    repositoryStats: { total: 0 },
    repositories: [],
  };

  const mockPortfolio = {
    userId,
    portfolioUrl: "https://myportfolio.dev",
    projects: [
      { name: "Website", hasLiveDemo: false, technologies: ["HTML", "CSS"] },
    ],
  };

  const service = new CareerEvidenceService({
    profileModel: createMockModel(mockProfile),
    resumeModel: createMockModel(mockResume),
    linkedinModel: createMockModel(null),
    githubModel: createMockModel(mockGithub),
    portfolioModel: createMockModel(mockPortfolio),
  });

  const graph = await service.getEvidenceGraph(userId);

  assert.ok(Array.isArray(graph.contradictions));
  assert.ok(graph.contradictions.length > 0, "Should generate consistency observations");

  // Verify non-accusatory language
  for (const c of graph.contradictions) {
    assert.doesNotMatch(c.message, /lie|fraud|dishonest|fake|false claim/i, "Must use neutral phrasing");
    assert.ok(c.message.includes("Limited supporting") || c.message.includes("detected") || c.message.includes("lack"), "Must be objective");
  }
});

// -----------------------------------------------------------------------------
// 5. JOB COMPARISON AGAINST TARGET REQUIREMENTS (Parts 10, 11, 29)
// -----------------------------------------------------------------------------
test("Job Comparison: Accurately maps target requirements into evidence tiers", async () => {
  const userId = new mongoose.Types.ObjectId();

  const mockProfile = {
    userId,
    skills: "Python, SQL",
  };

  const mockResume = {
    userId,
    ats: { skills: ["Python", "SQL", "React"] },
  };

  const mockGithub = {
    userId,
    languages: [{ name: "Python", bytes: 80000, repositories: 2 }],
    repositories: [{ name: "py-api", language: "Python" }],
  };

  const service = new CareerEvidenceService({
    profileModel: createMockModel(mockProfile),
    resumeModel: createMockModel(mockResume),
    linkedinModel: createMockModel(null),
    githubModel: createMockModel(mockGithub),
    portfolioModel: createMockModel(null),
  });

  const targetJob = {
    title: "AI Engineer",
    company: "Anthropic",
    requiredSkills: ["Python", "Docker", "AWS"],
    preferredSkills: ["React", "PyTorch"],
  };

  const result = await service.compareWithJob(userId, targetJob);

  assert.ok(result);
  assert.equal(result.jobRole, "AI Engineer");
  assert.equal(result.totalJobSkills, 5);

  // Python: Supported (GitHub code + Resume)
  const pythonComp = result.comparison.find((c) => c.skill === "Python");
  assert.ok(pythonComp);
  assert.ok(pythonComp.evidenceStrength === "STRONGLY_SUPPORTED" || pythonComp.evidenceStrength === "SUPPORTED");
  assert.equal(pythonComp.gapStatus, "COVERED");

  // Docker: Missing (Not in any source)
  const dockerComp = result.comparison.find((c) => c.skill === "Docker");
  assert.ok(dockerComp);
  assert.equal(dockerComp.evidenceStrength, "NOT_FOUND");
  assert.equal(dockerComp.gapStatus, "MISSING");

  // Learning recommendations generated for missing skills
  assert.ok(result.learningRoadmapRecommendations.length >= 1);
  assert.ok(result.learningRoadmapRecommendations.some((r) => r.skill === "Docker"));
  assert.ok(result.learningRoadmapRecommendations.some((r) => r.skill === "AWS"));
});

// -----------------------------------------------------------------------------
// 6. MULTI-TENANT BOUNDARY ISOLATION (Part 21)
// -----------------------------------------------------------------------------
test("Security: Enforces tenant isolation so users cannot access other users' evidence", async () => {
  const user1 = new mongoose.Types.ObjectId();
  const user2 = new mongoose.Types.ObjectId();

  const store = new Map();
  store.set(String(user1), { userId: user1, skills: "Go, Kubernetes" });
  store.set(String(user2), { userId: user2, skills: "PHP, Laravel" });

  const service = new CareerEvidenceService({
    profileModel: {
      findOne: (query) => ({
        lean: async () => store.get(String(query.userId)) || null,
      }),
    },
    resumeModel: createMockModel(null),
    linkedinModel: createMockModel(null),
    githubModel: createMockModel(null),
    portfolioModel: createMockModel(null),
  });

  const graph1 = await service.getEvidenceGraph(user1);
  const graph2 = await service.getEvidenceGraph(user2);

  assert.ok(graph1.skills.some((s) => s.skill === "Go"));
  assert.ok(!graph1.skills.some((s) => s.skill === "PHP"), "User 1 must not see User 2 skills");

  assert.ok(graph2.skills.some((s) => s.skill === "PHP"));
  assert.ok(!graph2.skills.some((s) => s.skill === "Go"), "User 2 must not see User 1 skills");
});

