"use strict";

const mongoose = require("mongoose");
const Profile = require("../../models/Profile");
const Resume = require("../../models/Resume");
const LinkedInAnalysis = require("../../models/LinkedInAnalysis");
const GitHubAnalysis = require("../../models/GitHubAnalysis");
const PortfolioAnalysis = require("../../models/PortfolioAnalysis");

// Strict technology taxonomy mapping with unambiguous boundaries
const TECH_TAXONOMY = {
  languages: [
    "javascript", "typescript", "python", "java", "c++", "c#", "c", "go", "golang",
    "rust", "ruby", "php", "swift", "kotlin", "scala", "dart", "r", "sql", "html", "css",
    "shell", "bash", "powershell"
  ],
  frameworks: [
    "react", "react native", "next.js", "nextjs", "vue", "vue.js", "angular", "svelte",
    "node.js", "nodejs", "express", "express.js", "nest.js", "nestjs", "django", "fastapi",
    "flask", "spring", "spring boot", "asp.net", "laravel", "rails", "ruby on rails",
    "tailwind", "bootstrap", "graphql"
  ],
  databases: [
    "mongodb", "postgresql", "postgres", "mysql", "redis", "dynamodb", "cassandra",
    "sqlite", "mariadb", "elasticsearch", "neo4j", "supabase", "firebase"
  ],
  cloud: [
    "aws", "amazon web services", "google cloud", "gcp", "azure", "microsoft azure",
    "cloudflare", "vercel", "netlify", "heroku", "digitalocean"
  ],
  aiMl: [
    "tensorflow", "pytorch", "keras", "scikit-learn", "langchain", "hugging face",
    "openai", "llms", "large language models", "nlp", "computer vision", "pandas",
    "numpy", "rag", "transformers"
  ],
  devOps: [
    "docker", "kubernetes", "k8s", "github actions", "ci/cd", "terraform", "ansible",
    "jenkins", "nginx", "linux", "prometheus", "grafana", "helm"
  ],
  tools: [
    "git", "github", "gitlab", "jira", "postman", "figma", "vite", "webpack",
    "eslint", "prettier", "jest", "vitest", "cypress", "puppeteer"
  ]
};

// Strict, explicit skill aliases that NEVER cross distinct technologies
// Java != JavaScript, React != React Native, Python != PyTorch, C != C++ != C#
const SAFE_SKILL_ALIASES = {
  js: "javascript",
  "vanilla js": "javascript",
  es6: "javascript",
  ecmascript: "javascript",
  ts: "typescript",
  py: "python",
  python3: "python",
  golang: "go",
  reactjs: "react",
  "react.js": "react",
  "next.js": "nextjs",
  next: "nextjs",
  nodejs: "node.js",
  node: "node.js",
  "node.js": "node.js",
  "node js": "node.js",
  "express.js": "express",
  "nest.js": "nestjs",
  postgres: "postgresql",
  psql: "postgresql",
  mongo: "mongodb",
  k8s: "kubernetes",
  aws: "aws",
  "amazon web services": "aws",
  gcp: "gcp",
  "google cloud platform": "gcp",
  "google cloud": "gcp",
  "microsoft azure": "azure",
  "tailwind css": "tailwind",
  "react-native": "react native",
  "vue.js": "vue",
  "vuejs": "vue",
  "vue js": "vue",
  tf: "tensorflow",
  "huggingface": "hugging face",
  "ruby-on-rails": "ruby on rails",
  "spring-boot": "spring boot",
  "ci-cd": "ci/cd",
  "github-actions": "github actions",
};


// Distinct technologies that must NEVER be conflated
const STRICT_DISTINCTIONS = [
  ["java", "javascript"],
  ["react", "react native"],
  ["python", "pytorch"],
  ["c", "c++"],
  ["c", "c#"],
  ["c++", "c#"],
  ["sql", "nosql"],
];

function normalizeSkill(name) {
  if (!name || typeof name !== "string") return "";
  const cleaned = name.trim().toLowerCase().replace(/[._-]/g, " ").replace(/\s+/g, " ");
  // Check exact safe aliases
  const rawCleaned = name.trim().toLowerCase();
  if (SAFE_SKILL_ALIASES[rawCleaned]) {
    return SAFE_SKILL_ALIASES[rawCleaned];
  }
  if (SAFE_SKILL_ALIASES[cleaned]) {
    return SAFE_SKILL_ALIASES[cleaned];
  }
  return cleaned;
}

function skillsMatch(skillA, skillB) {
  const normA = normalizeSkill(skillA);
  const normB = normalizeSkill(skillB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  // Verify no prohibited cross-conflation
  for (const [t1, t2] of STRICT_DISTINCTIONS) {
    if ((normA === t1 && normB === t2) || (normA === t2 && normB === t1)) {
      return false;
    }
  }

  // Exact substring check only if boundary is safe and length >= 4
  if (normA.length >= 4 && normB.length >= 4) {
    if (normA === normB) return true;
  }
  return false;
}

function categorizeSkill(normalizedName) {
  for (const [category, items] of Object.entries(TECH_TAXONOMY)) {
    if (items.some((item) => normalizeSkill(item) === normalizedName)) {
      return category;
    }
  }
  return "general";
}

function determineStrength(sources, evidenceList) {
  const sourceCount = sources.length;
  const hasProjectOrCode = evidenceList.some(
    (e) => e.source === "github" || (e.source === "portfolio" && e.hasArtifact)
  );

  if (sourceCount >= 3 || (sourceCount >= 2 && hasProjectOrCode)) {
    return "STRONGLY_SUPPORTED";
  }
  if (sourceCount === 2 || (sourceCount === 1 && hasProjectOrCode)) {
    return "SUPPORTED";
  }
  if (sourceCount === 1) {
    return "MENTIONED";
  }
  return "NOT_FOUND";
}

function calculateConfidence(strength, sourceCount, evidenceList) {
  let base = 0.3;
  if (strength === "STRONGLY_SUPPORTED") base = 0.95;
  else if (strength === "SUPPORTED") base = 0.8;
  else if (strength === "MENTIONED") base = 0.5;
  else base = 0.1;

  const bonus = Math.min(0.05 * sourceCount, 0.1);
  return Math.min(1.0, Math.round((base + bonus) * 100) / 100);
}

class CareerEvidenceService {
  constructor({
    profileModel = Profile,
    resumeModel = Resume,
    linkedinModel = LinkedInAnalysis,
    githubModel = GitHubAnalysis,
    portfolioModel = PortfolioAnalysis,
  } = {}) {
    this.profileModel = profileModel;
    this.resumeModel = resumeModel;
    this.linkedinModel = linkedinModel;
    this.githubModel = githubModel;
    this.portfolioModel = portfolioModel;
  }

  /**
   * Build unified evidence graph for a user across Resume, LinkedIn, GitHub, and Portfolio.
   */
  async getEvidenceGraph(userId) {
    if (!userId) throw new Error("userId is required for career evidence graph.");

    const uid = new mongoose.Types.ObjectId(String(userId));

    // Parallel fetch with lean projection
    const [profile, latestResume, linkedin, github, portfolio] = await Promise.all([
      this.profileModel.findOne({ userId: uid }).lean(),
      this.resumeModel.findOne({ userId: uid }).sort({ createdAt: -1 }).lean(),
      this.linkedinModel.findOne({ userId: uid }).lean(),
      this.githubModel.findOne({ userId: uid }).sort({ analyzedAt: -1 }).lean(),
      this.portfolioModel.findOne({ userId: uid }).lean(),
    ]);

    // Track data sources state
    const sources = {
      resume: {
        connected: Boolean(latestResume),
        analyzedAt: latestResume?.createdAt || null,
        fileName: latestResume?.fileName || latestResume?.title || null,
        atsScore: typeof latestResume?.ats?.score === "number" ? latestResume.ats.score : null,
        skillsCount: 0,
        projectsCount: 0,
      },
      linkedin: {
        connected: Boolean(linkedin),
        analyzedAt: linkedin?.analyzedAt || null,
        score: typeof linkedin?.score === "number" ? linkedin.score : null,
        headline: linkedin?.profile?.headline || null,
        skillsCount: Array.isArray(linkedin?.skills) ? linkedin.skills.length : 0,
      },
      github: {
        connected: Boolean(github),
        analyzedAt: github?.analyzedAt || null,
        score: typeof github?.score === "number" ? github.score : null,
        username: github?.username || null,
        repoCount: github?.repositoryStats?.total || (Array.isArray(github?.repositories) ? github.repositories.length : 0),
        languagesCount: Array.isArray(github?.languages) ? github.languages.length : 0,
      },
      portfolio: {
        connected: Boolean(portfolio),
        analyzedAt: portfolio?.analyzedAt || null,
        score: typeof portfolio?.score === "number" ? portfolio.score : null,
        url: portfolio?.portfolioUrl || null,
        projectsCount: Array.isArray(portfolio?.projects) ? portfolio.projects.length : 0,
      },
    };

    // 1. SKILLS AGGREGATION
    const skillMap = new Map(); // normalizedSkill -> { skill, rawNames, sources: Set, evidence: [] }

    const registerSkill = (rawName, source, detail, confidence = 0.8, hasArtifact = false) => {
      if (!rawName || typeof rawName !== "string") return;
      const normalized = normalizeSkill(rawName);
      if (!normalized || normalized.length < 2) return;

      if (!skillMap.has(normalized)) {
        skillMap.set(normalized, {
          skill: rawName.trim(),
          normalizedSkill: normalized,
          category: categorizeSkill(normalized),
          sources: new Set(),
          evidence: [],
        });
      }

      const entry = skillMap.get(normalized);
      entry.sources.add(source);
      // Avoid duplicate evidence details from same source
      if (!entry.evidence.some((e) => e.source === source && e.detail === detail)) {
        entry.evidence.push({
          source,
          detail,
          confidence,
          hasArtifact,
        });
      }
    };

    // A. Extract from Profile
    if (profile) {
      const rawProfileSkills = Array.isArray(profile.skills)
        ? profile.skills
        : typeof profile.skills === "string"
        ? profile.skills.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      rawProfileSkills.forEach((s) => registerSkill(s, "profile", "Declared in candidate user profile", 0.6));
    }

    // B. Extract from Resume
    if (latestResume) {
      let resumeSkillCount = 0;
      // 1) ATS skills & matched keywords
      const atsSkills = [
        ...(Array.isArray(latestResume.ats?.skills) ? latestResume.ats.skills : []),
        ...(Array.isArray(latestResume.ats?.matchedKeywords) ? latestResume.ats.matchedKeywords : []),
        ...(Array.isArray(latestResume.parsedData?.skills) ? latestResume.parsedData.skills : []),
      ];
      for (const s of atsSkills) {
        if (typeof s === "string") {
          registerSkill(s, "resume", "Verified in Resume ATS skills & parsed credentials", 0.85);
          resumeSkillCount++;
        } else if (s && typeof s.name === "string") {
          registerSkill(s.name, "resume", "Verified in Resume ATS skills & parsed credentials", 0.85);
          resumeSkillCount++;
        }
      }

      // 2) Resume projects
      const resumeProjects = Array.isArray(latestResume.parsedData?.projects)
        ? latestResume.parsedData.projects
        : Array.isArray(latestResume.ats?.projects)
        ? latestResume.ats.projects
        : [];
      sources.resume.projectsCount = resumeProjects.length;

      for (const p of resumeProjects) {
        const pTechs = Array.isArray(p.technologies)
          ? p.technologies
          : Array.isArray(p.techStack)
          ? p.techStack
          : typeof p.technologies === "string"
          ? p.technologies.split(",").map((t) => t.trim())
          : [];
        for (const t of pTechs) {
          registerSkill(t, "resume", `Demonstrated in Resume project: ${p.name || p.title || "Project"}`, 0.88, true);
        }
      }
      sources.resume.skillsCount = resumeSkillCount;
    }

    // C. Extract from LinkedIn
    if (linkedin && Array.isArray(linkedin.skills)) {
      for (const s of linkedin.skills) {
        registerSkill(s, "linkedin", "Listed in verified LinkedIn profile skills", 0.82);
      }
    }

    // D. Extract from GitHub
    if (github) {
      // Languages
      if (Array.isArray(github.languages)) {
        for (const lang of github.languages) {
          if (lang?.name) {
            const bytesDetail = lang.bytes ? ` (${lang.bytes.toLocaleString()} bytes)` : "";
            const repoDetail = lang.repositories ? ` across ${lang.repositories} repos` : "";
            registerSkill(
              lang.name,
              "github",
              `Demonstrated in GitHub repositories${repoDetail}${bytesDetail}`,
              0.95,
              true
            );
          }
        }
      }
      // Technologies
      if (Array.isArray(github.technologies)) {
        for (const tech of github.technologies) {
          registerSkill(tech, "github", "Detected in GitHub repository topics and manifests", 0.92, true);
        }
      }
      // Repositories topics and languages
      if (Array.isArray(github.repositories)) {
        for (const repo of github.repositories) {
          if (repo.language) {
            registerSkill(repo.language, "github", `Primary language in repository: ${repo.name}`, 0.94, true);
          }
          if (Array.isArray(repo.topics)) {
            for (const topic of repo.topics) {
              registerSkill(topic, "github", `Repository topic in: ${repo.name}`, 0.88, true);
            }
          }
        }
      }
    }

    // E. Extract from Portfolio
    if (portfolio) {
      // Technologies
      if (Array.isArray(portfolio.technologies)) {
        for (const tech of portfolio.technologies) {
          registerSkill(tech, "portfolio", "Showcased in portfolio website technical stack", 0.9, true);
        }
      }
      // Projects
      if (Array.isArray(portfolio.projects)) {
        for (const proj of portfolio.projects) {
          if (Array.isArray(proj.technologies)) {
            for (const tech of proj.technologies) {
              const demoDetail = proj.hasLiveDemo ? " (live demo verified)" : "";
              registerSkill(
                tech,
                "portfolio",
                `Showcased in portfolio project: ${proj.name || "Portfolio Project"}${demoDetail}`,
                0.92,
                true
              );
            }
          }
        }
      }
    }

    // Build finalized skills array with strength & confidence
    const skills = Array.from(skillMap.values()).map((entry) => {
      const srcList = Array.from(entry.sources);
      const strength = determineStrength(srcList, entry.evidence);
      const confidence = calculateConfidence(strength, srcList.length, entry.evidence);
      return {
        skill: entry.skill,
        normalizedSkill: entry.normalizedSkill,
        category: entry.category,
        sources: srcList,
        evidence: entry.evidence,
        strength,
        confidence,
        count: srcList.length,
      };
    }).sort((a, b) => {
      const weight = { STRONGLY_SUPPORTED: 4, SUPPORTED: 3, MENTIONED: 2, NOT_FOUND: 1 };
      return (weight[b.strength] || 0) - (weight[a.strength] || 0) || b.count - a.count;
    });

    // 2. PROJECT EVIDENCE AGGREGATION & DEDUPLICATION (Part 7)
    const projectMap = new Map(); // normalizedName -> project

    const normalizeProjectName = (name) => {
      if (!name) return "";
      return name.toLowerCase().replace(/[^a-z0-9]/g, "");
    };

    // A. GitHub Repositories
    if (github && Array.isArray(github.repositories)) {
      for (const repo of github.repositories) {
        if (!repo?.name) continue;
        const norm = normalizeProjectName(repo.name);
        const techs = [
          repo.language,
          ...(Array.isArray(repo.topics) ? repo.topics : []),
        ].filter(Boolean);

        projectMap.set(norm, {
          id: `gh-${norm}`,
          name: repo.name,
          normalizedName: norm,
          description: repo.description || "GitHub repository",
          technologies: Array.from(new Set(techs.map(normalizeSkill))),
          sources: ["github"],
          repositoryUrl: repo.url || null,
          liveUrl: null,
          stars: repo.stars || 0,
          hasReadme: Boolean(repo.hasReadme),
          evidenceStrength: "SUPPORTED",
        });
      }
    }

    // B. Portfolio Projects
    if (portfolio && Array.isArray(portfolio.projects)) {
      for (const proj of portfolio.projects) {
        if (!proj?.name) continue;
        const norm = normalizeProjectName(proj.name);
        const techs = Array.isArray(proj.technologies) ? proj.technologies.map(normalizeSkill) : [];

        if (projectMap.has(norm)) {
          // Merge with existing GitHub repo
          const existing = projectMap.get(norm);
          if (!existing.sources.includes("portfolio")) existing.sources.push("portfolio");
          existing.technologies = Array.from(new Set([...existing.technologies, ...techs]));
          if (proj.liveUrl) existing.liveUrl = proj.liveUrl;
          if (proj.githubUrl && !existing.repositoryUrl) existing.repositoryUrl = proj.githubUrl;
          if (proj.description && existing.description === "GitHub repository") {
            existing.description = proj.description;
          }
          existing.evidenceStrength = "STRONGLY_SUPPORTED";
        } else {
          projectMap.set(norm, {
            id: `pf-${norm}`,
            name: proj.name,
            normalizedName: norm,
            description: proj.description || "Portfolio project",
            technologies: techs,
            sources: ["portfolio"],
            repositoryUrl: proj.githubUrl || null,
            liveUrl: proj.liveUrl || null,
            stars: 0,
            hasReadme: false,
            evidenceStrength: proj.hasLiveDemo || proj.hasGithub ? "SUPPORTED" : "MENTIONED",
          });
        }
      }
    }

    // C. Resume Projects
    if (latestResume) {
      const resumeProjects = Array.isArray(latestResume.parsedData?.projects)
        ? latestResume.parsedData.projects
        : Array.isArray(latestResume.ats?.projects)
        ? latestResume.ats.projects
        : [];

      for (const rp of resumeProjects) {
        const rpName = rp.name || rp.title;
        if (!rpName) continue;
        const norm = normalizeProjectName(rpName);
        const rpTechs = [
          ...(Array.isArray(rp.technologies) ? rp.technologies : []),
          ...(Array.isArray(rp.techStack) ? rp.techStack : []),
        ].map(normalizeSkill);

        if (projectMap.has(norm)) {
          const existing = projectMap.get(norm);
          if (!existing.sources.includes("resume")) existing.sources.push("resume");
          existing.technologies = Array.from(new Set([...existing.technologies, ...rpTechs]));
          if (rp.url && !existing.repositoryUrl && !existing.liveUrl) existing.liveUrl = rp.url;
          existing.evidenceStrength = "STRONGLY_SUPPORTED";
        } else {
          projectMap.set(norm, {
            id: `res-${norm}`,
            name: rpName,
            normalizedName: norm,
            description: rp.description || "Resume project",
            technologies: rpTechs,
            sources: ["resume"],
            repositoryUrl: rp.url && rp.url.includes("github.com") ? rp.url : null,
            liveUrl: rp.url && !rp.url.includes("github.com") ? rp.url : null,
            stars: 0,
            hasReadme: false,
            evidenceStrength: "MENTIONED",
          });
        }
      }
    }

    const projects = Array.from(projectMap.values()).sort((a, b) => {
      const weight = { STRONGLY_SUPPORTED: 3, SUPPORTED: 2, MENTIONED: 1 };
      return (weight[b.evidenceStrength] || 0) - (weight[a.evidenceStrength] || 0) || b.sources.length - a.sources.length;
    });

    // 3. TECHNOLOGY BREAKDOWN BY CATEGORY (Part 8)
    const technologies = {
      languages: [],
      frameworks: [],
      databases: [],
      cloud: [],
      aiMl: [],
      devOps: [],
      tools: [],
    };

    for (const s of skills) {
      if (technologies[s.category]) {
        technologies[s.category].push({
          name: s.skill,
          strength: s.strength,
          sources: s.sources,
        });
      }
    }

    // 4. CROSS-SOURCE CONSISTENCY & CONTRADICTIONS (Part 6)
    const contradictions = [];
    // A. Check for skills self-declared in resume/profile but completely absent from GitHub/Portfolio
    const mentionedOnlySkills = skills.filter(
      (s) => s.strength === "MENTIONED" && (s.sources.includes("resume") || s.sources.includes("profile"))
    );
    for (const s of mentionedOnlySkills.slice(0, 4)) {
      contradictions.push({
        type: "unverified_claim",
        severity: "low",
        subject: s.skill,
        message: `Limited supporting project evidence found for ${s.skill}. Consider adding code repositories or portfolio showcases.`,
        recommendation: `Add a practical project or GitHub repository demonstrating ${s.skill}.`,
      });
    }

    // B. Check GitHub connection without public repositories
    if (sources.github.connected && sources.github.repoCount === 0) {
      contradictions.push({
        type: "profile_inconsistency",
        severity: "medium",
        subject: "github",
        message: "GitHub account connected with 0 public repositories detected.",
        recommendation: "Publish or pin relevant project repositories on your GitHub profile.",
      });
    }

    // C. Check Portfolio connection without live demos
    if (sources.portfolio.connected && portfolio?.projects?.length > 0) {
      const liveDemos = portfolio.projects.filter((p) => p.hasLiveDemo);
      if (liveDemos.length === 0) {
        contradictions.push({
          type: "portfolio_enhancement",
          severity: "low",
          subject: "portfolio",
          message: "Portfolio projects lack verified live demo links.",
          recommendation: "Add hosted live application URLs to your portfolio projects for recruiters.",
        });
      }
    }

    // 5. PROFILE HEALTH
    const connectedCount = Object.values(sources).filter((s) => s.connected).length;
    let healthScore = Math.round((connectedCount / 4) * 50); // 0-50 from sources connected
    if (skills.some((s) => s.strength === "STRONGLY_SUPPORTED")) healthScore += 25;
    if (projects.length >= 2) healthScore += 15;
    if (sources.resume.atsScore && sources.resume.atsScore >= 70) healthScore += 10;
    healthScore = Math.min(100, healthScore);

    const profileHealth = {
      score: healthScore,
      sourcesConnected: connectedCount,
      totalSources: 4,
      status: healthScore >= 80 ? "OPTIMAL" : healthScore >= 50 ? "MODERATE" : "NEEDS_ATTENTION",
    };

    // 6. GAPS & RECOMMENDATIONS (Parts 12 - 15)
    const gaps = [];
    const recommendations = [];

    // Gaps from weak or unverified skills
    for (const s of mentionedOnlySkills.slice(0, 5)) {
      gaps.push({
        skill: s.skill,
        status: "MENTIONED_ONLY",
        reason: `Claimed in ${s.sources.join(", ")} but lacks practical repository or portfolio evidence`,
        recommendation: `Complete a practical project or coding challenge in ${s.skill}`,
        actionLink: `/learning?skill=${encodeURIComponent(s.skill)}`,
      });
    }

    // Recommendations for GitHub
    if (sources.github.connected) {
      if (github?.strengths && github.strengths.length) {
        recommendations.push(...github.strengths.map((st) => ({ type: "strength", source: "github", text: st })));
      }
      if (github?.recommendations && github.recommendations.length) {
        recommendations.push(...github.recommendations.map((rec) => ({ type: "improvement", source: "github", text: rec })));
      }
    }

    // Recommendations for Portfolio
    if (sources.portfolio.connected && Array.isArray(portfolio?.recommendations)) {
      recommendations.push(...portfolio.recommendations.map((rec) => ({ type: "improvement", source: "portfolio", text: rec })));
    }

    // Recommendations for LinkedIn
    if (sources.linkedin.connected && Array.isArray(linkedin?.recommendations)) {
      recommendations.push(...linkedin.recommendations.map((rec) => ({ type: "improvement", source: "linkedin", text: rec })));
    }

    return {
      userId: String(userId),
      generatedAt: new Date(),
      profileHealth,
      sources,
      skills,
      projects,
      technologies,
      contradictions,
      gaps,
      recommendations,
      summary: {
        totalSkills: skills.length,
        stronglySupportedSkills: skills.filter((s) => s.strength === "STRONGLY_SUPPORTED").length,
        supportedSkills: skills.filter((s) => s.strength === "SUPPORTED").length,
        mentionedSkills: skills.filter((s) => s.strength === "MENTIONED").length,
        totalProjects: projects.length,
        multiSourceProjects: projects.filter((p) => p.sources.length > 1).length,
      },
    };
  }

  /**
   * Compare candidate evidence graph against target job requirements (Parts 10, 11, 29).
   */
  async compareWithJob(userId, jobRequirements = {}) {
    const evidenceGraph = await this.getEvidenceGraph(userId);
    const requiredSkills = Array.isArray(jobRequirements.requiredSkills)
      ? jobRequirements.requiredSkills
      : Array.isArray(jobRequirements.skills)
      ? jobRequirements.skills
      : [];
    const preferredSkills = Array.isArray(jobRequirements.preferredSkills)
      ? jobRequirements.preferredSkills
      : [];

    const allJobSkills = [
      ...requiredSkills.map((s) => ({ name: String(s), required: true })),
      ...preferredSkills.map((s) => ({ name: String(s), required: false })),
    ];

    const comparison = [];
    const verifiedStrengths = [];
    const missingGaps = [];
    const weakEvidence = [];

    for (const jobSkill of allJobSkills) {
      const match = evidenceGraph.skills.find((s) => skillsMatch(s.skill, jobSkill.name));
      if (match) {
        const item = {
          skill: jobSkill.name,
          required: jobSkill.required,
          candidateSkill: match.skill,
          evidenceSources: match.sources,
          evidenceStrength: match.strength,
          confidence: match.confidence,
          gapStatus: match.strength === "STRONGLY_SUPPORTED" || match.strength === "SUPPORTED"
            ? "COVERED"
            : "PARTIAL_EVIDENCE",
          recommendation: match.strength === "MENTIONED"
            ? `Demonstrate ${jobSkill.name} with a practical GitHub repository or portfolio demo.`
            : `Evidence validated across ${match.sources.join(", ")}.`,
        };
        comparison.push(item);

        if (match.strength === "STRONGLY_SUPPORTED" || match.strength === "SUPPORTED") {
          verifiedStrengths.push(item);
        } else {
          weakEvidence.push(item);
        }
      } else {
        const item = {
          skill: jobSkill.name,
          required: jobSkill.required,
          candidateSkill: null,
          evidenceSources: [],
          evidenceStrength: "NOT_FOUND",
          confidence: 0,
          gapStatus: "MISSING",
          recommendation: `Acquire and build practical experience in ${jobSkill.name}.`,
        };
        comparison.push(item);
        missingGaps.push(item);
      }
    }

    const totalReq = requiredSkills.length;
    const coveredReq = comparison.filter((c) => c.required && (c.evidenceStrength === "STRONGLY_SUPPORTED" || c.evidenceStrength === "SUPPORTED")).length;
    const partialReq = comparison.filter((c) => c.required && c.evidenceStrength === "MENTIONED").length;
    const coverageScore = totalReq > 0
      ? Math.round(((coveredReq * 1.0 + partialReq * 0.5) / totalReq) * 100)
      : 100;

    return {
      userId: String(userId),
      jobRole: jobRequirements.title || jobRequirements.role || "Target Role",
      company: jobRequirements.company || "Prospective Employer",
      coverageScore,
      totalJobSkills: allJobSkills.length,
      coveredSkillsCount: coveredReq,
      partialSkillsCount: partialReq,
      missingSkillsCount: missingGaps.length,
      comparison,
      verifiedStrengths,
      weakEvidence,
      missingGaps,
      evidenceSummary: evidenceGraph.summary,
      learningRoadmapRecommendations: missingGaps.map((gap) => ({
        skill: gap.skill,
        priority: gap.required ? "HIGH" : "MEDIUM",
        action: `Enroll in practical learning track for ${gap.skill} and create a code artifact.`,
        learningUrl: `/learning?skill=${encodeURIComponent(gap.skill)}`,
        practiceUrl: `/practice?topic=${encodeURIComponent(gap.skill)}`,
      })),
    };
  }
}

module.exports = {
  CareerEvidenceService,
  careerEvidenceService: new CareerEvidenceService(),
  normalizeSkill,
  skillsMatch,
  TECH_TAXONOMY,
};
