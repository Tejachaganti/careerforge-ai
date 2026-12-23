/**
 * CareerForge AI — Canonical Skill System (Client)
 *
 * Provides single-source-of-truth skill normalization, alias resolution,
 * and deduplication aligned with server/server/utils/canonicalSkill.js.
 * Prevents multiple representations of the same skill across Career Roadmap,
 * Learning Hub, Practice Arena, and Skill Progress.
 */

export const SKILL_MAP = {
  // Version Control
  git: { key: "git", display: "Git" },
  github: { key: "git", display: "Git" },
  "git/github": { key: "git", display: "Git" },
  "git & github": { key: "git", display: "Git" },

  // JavaScript & Frontend
  js: { key: "javascript", display: "JavaScript" },
  javascript: { key: "javascript", display: "JavaScript" },
  "vanilla js": { key: "javascript", display: "JavaScript" },
  es6: { key: "javascript", display: "JavaScript" },

  // React & Frameworks
  react: { key: "react", display: "React" },
  reactjs: { key: "react", display: "React" },
  "react.js": { key: "react", display: "React" },
  "react native": { key: "react", display: "React" },
  "next.js": { key: "next.js", display: "Next.js" },
  nextjs: { key: "next.js", display: "Next.js" },

  // Web Fundamentals
  html: { key: "html", display: "HTML" },
  html5: { key: "html", display: "HTML" },
  css: { key: "css", display: "CSS" },
  css3: { key: "css", display: "CSS" },
  tailwind: { key: "css", display: "CSS" },
  "tailwind css": { key: "css", display: "CSS" },

  // APIs & Networking
  api: { key: "apis", display: "APIs" },
  apis: { key: "apis", display: "APIs" },
  rest: { key: "apis", display: "APIs" },
  "rest apis": { key: "apis", display: "APIs" },
  "restful apis": { key: "apis", display: "APIs" },
  http: { key: "apis", display: "APIs" },
  graphql: { key: "apis", display: "APIs" },

  // Backend & Node.js
  node: { key: "node.js", display: "Node.js" },
  nodejs: { key: "node.js", display: "Node.js" },
  "node.js": { key: "node.js", display: "Node.js" },
  express: { key: "node.js", display: "Node.js" },
  "express.js": { key: "node.js", display: "Node.js" },
  backend: { key: "backend", display: "Backend Development" },

  // Databases & SQL
  sql: { key: "sql", display: "SQL" },
  mysql: { key: "sql", display: "SQL" },
  postgres: { key: "sql", display: "SQL" },
  postgresql: { key: "sql", display: "SQL" },
  dbms: { key: "sql", display: "SQL" },
  database: { key: "sql", display: "SQL" },
  databases: { key: "sql", display: "SQL" },
  mongodb: { key: "mongodb", display: "MongoDB" },
  mongo: { key: "mongodb", display: "MongoDB" },
  nosql: { key: "mongodb", display: "MongoDB" },

  // Languages
  python: { key: "python", display: "Python" },
  py: { key: "python", display: "Python" },
  python3: { key: "python", display: "Python" },
  java: { key: "java", display: "Java" },
  typescript: { key: "typescript", display: "TypeScript" },
  ts: { key: "typescript", display: "TypeScript" },
  "c++": { key: "c++", display: "C++" },
  cpp: { key: "c++", display: "C++" },
  "c#": { key: "c#", display: "C#" },
  csharp: { key: "c#", display: "C#" },
  go: { key: "go", display: "Go" },
  golang: { key: "go", display: "Go" },
  rust: { key: "rust", display: "Rust" },

  // Frameworks
  vue: { key: "vue", display: "Vue.js" },
  vuejs: { key: "vue", display: "Vue.js" },
  "vue.js": { key: "vue", display: "Vue.js" },
  angular: { key: "angular", display: "Angular" },
  angularjs: { key: "angular", display: "Angular" },

  // DevOps & Cloud
  docker: { key: "docker", display: "Docker" },
  containers: { key: "docker", display: "Docker" },
  containerization: { key: "docker", display: "Docker" },
  kubernetes: { key: "kubernetes", display: "Kubernetes" },
  k8s: { key: "kubernetes", display: "Kubernetes" },
  redis: { key: "redis", display: "Redis" },
  linux: { key: "linux", display: "Linux" },
  cloud: { key: "cloud", display: "Cloud & AWS" },
  aws: { key: "cloud", display: "Cloud & AWS" },
  "amazon web services": { key: "cloud", display: "Cloud & AWS" },
  terraform: { key: "terraform", display: "Terraform" },

  // CS Fundamentals
  "data structures": { key: "data structures", display: "Data Structures" },
  dsa: { key: "data structures", display: "Data Structures" },
  algorithms: { key: "algorithms", display: "Algorithms" },
  "system design": { key: "system design", display: "System Design" },
  "system architecture": { key: "system design", display: "System Architecture" },
  programming: { key: "programming", display: "Programming" },
  "software development": { key: "software development", display: "Software Development" },
  testing: { key: "testing", display: "Testing" },
  "unit testing": { key: "testing", display: "Testing" },
  microservices: { key: "microservices", display: "Microservices" },
  "ci/cd": { key: "ci/cd", display: "CI/CD & DevOps" },
  cicd: { key: "ci/cd", display: "CI/CD & DevOps" },
};

export function normalizeCanonicalSkill(rawSkill) {
  const clean = String(rawSkill || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");

  if (SKILL_MAP[clean]) {
    return SKILL_MAP[clean];
  }

  // Check substring match
  for (const [pattern, item] of Object.entries(SKILL_MAP)) {
    if (clean === pattern) {
      return item;
    }
    if (pattern.length <= 3) {
      const words = clean.split(/[^a-z0-9+#]/);
      if (words.includes(pattern)) {
        return item;
      }
    } else if (clean.includes(pattern) || pattern.includes(clean)) {
      return item;
    }
  }

  // Fallback to title case
  const display = clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "General";
  return {
    key: clean || "general",
    display,
  };
}

export function toCanonicalKey(rawSkill) {
  return normalizeCanonicalSkill(rawSkill).key;
}

export function isSameSkill(skillA, skillB) {
  return toCanonicalKey(skillA) === toCanonicalKey(skillB);
}

/**
 * Deduplicate a list of raw skill strings or objects, preserving order of first appearance.
 */
export function deduplicateSkills(skillList = []) {
  if (!Array.isArray(skillList)) return [];
  const seenKeys = new Set();
  const result = [];

  for (const raw of skillList) {
    const skillName = typeof raw === "string" ? raw.trim() : raw?.name || raw?.skill || "";
    if (!skillName) continue;
    const canonical = normalizeCanonicalSkill(skillName);
    if (!seenKeys.has(canonical.key)) {
      seenKeys.add(canonical.key);
      result.push(canonical.display);
    }
  }

  return result;
}

export default {
  SKILL_MAP,
  normalizeCanonicalSkill,
  toCanonicalKey,
  isSameSkill,
  deduplicateSkills,
};

