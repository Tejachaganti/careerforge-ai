"use strict";

const { normalizeCanonicalSkill } = require("../../utils/canonicalSkill");

/**
 * Comprehensive CareerForge Learning Resource Catalog
 * Real, curated, high-yield learning materials across all primary skills.
 */
const RESOURCE_CATALOG = {
  // ==========================================
  // GIT & VERSION CONTROL
  // ==========================================
  git: [
    {
      type: "documentation",
      title: "Official Git Documentation & Reference Manual",
      url: "https://git-scm.com/doc",
      provider: "Git SCM",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Official reference manual, cheat sheets, and the complete Pro Git online book.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "Atlassian Git Branching & Workflow Guide",
      url: "https://www.atlassian.com/git/tutorials",
      provider: "Atlassian",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "In-depth guide covering feature branching, rebasing vs merging, and pull request workflows.",
    },
    {
      type: "youtube",
      title: "Git & GitHub Complete Crash Course",
      url: "https://www.youtube.com/results?search_query=git+and+github+crash+course",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~1.5 hours",
      description: "Hands-on video walkthrough from repository initialization to remote branch collaboration.",
      recommended: true,
    },
    {
      type: "practice",
      title: "Interactive Git Branching Sandbox",
      url: "https://learngitbranching.js.org/",
      provider: "LearnGitBranching",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "Visual, interactive terminal challenges for mastering branching, rebasing, and cherry-picking.",
      recommended: true,
    },
    {
      type: "project",
      title: "Open-Source Team Git Workflow Simulation",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~4 hours",
      description: "Simulate a multi-developer team workflow: resolve merge conflicts, squash commits, and publish releases.",
    },
  ],

  // ==========================================
  // JAVASCRIPT
  // ==========================================
  javascript: [
    {
      type: "documentation",
      title: "MDN Web Docs — JavaScript Language Guide",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
      provider: "MDN",
      level: "beginner",
      free: true,
      duration: "~5 hours",
      description: "The definitive reference guide to JavaScript syntax, objects, closures, and modern ES6+ features.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "The Modern JavaScript Tutorial",
      url: "https://javascript.info/",
      provider: "JavaScript.info",
      level: "intermediate",
      free: true,
      duration: "~6 hours",
      description: "From fundamentals to advanced topics including closures, prototypes, async/await, and event loops.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Modern JavaScript Deep Dive & Asynchronous Programming",
      url: "https://www.youtube.com/results?search_query=javascript+course+for+beginners",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Comprehensive visual tutorial covering event loops, promises, DOM manipulation, and modules.",
    },
    {
      type: "practice",
      title: "JavaScript Coding Katas & Exercises",
      url: "https://exercism.org/tracks/javascript",
      provider: "Exercism",
      level: "intermediate",
      free: true,
      duration: "~3 hours",
      description: "Structured test-driven exercises in JavaScript with automated feedback.",
      recommended: true,
    },
    {
      type: "project",
      title: "Build a Dynamic Task Management Web App",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Create an interactive SPA with local state management, async fetch requests, and modular architecture.",
    },
  ],

  // ==========================================
  // REACT
  // ==========================================
  react: [
    {
      type: "documentation",
      title: "Official React Documentation & Interactive Tutorials",
      url: "https://react.dev/learn",
      provider: "React Team",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Modern React docs emphasizing function components, hooks, state design, and reconciliation.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "React Hooks API Reference",
      url: "https://react.dev/reference/react",
      provider: "React Team",
      level: "intermediate",
      free: true,
      duration: "~3 hours",
      description: "Detailed breakdown of useState, useEffect, useCallback, useMemo, useRef, and custom hooks.",
    },
    {
      type: "youtube",
      title: "React.js Full Course for Beginners",
      url: "https://www.youtube.com/results?search_query=react+tutorial+for+beginners",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Step-by-step video building real React applications with props, state, and modern component patterns.",
    },
    {
      type: "practice",
      title: "React Component Labs & State Challenges",
      url: "https://react.dev/learn/describing-the-ui",
      provider: "React Team",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "Interactive coding challenges reinforcing component composition and conditional rendering.",
      recommended: true,
    },
    {
      type: "project",
      title: "Build a Real-Time Analytics Dashboard in React",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~6 hours",
      description: "Develop a dashboard with custom hooks, chart visualizations, theme context, and API integration.",
    },
  ],

  // ==========================================
  // HTML & CSS
  // ==========================================
  html: [
    {
      type: "documentation",
      title: "MDN Web Docs — HTML: Structuring the Web",
      url: "https://developer.mozilla.org/en-US/docs/Learn/HTML",
      provider: "MDN",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Semantic elements, forms, accessibility standards (ARIA), and SEO metadata.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "HTML5 Crash Course for Beginners",
      url: "https://www.youtube.com/results?search_query=html5+crash+course",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~1 hour",
      description: "Complete guide to semantic HTML tags and responsive document structures.",
    },
    {
      type: "practice",
      title: "Semantic HTML & Accessibility Challenges",
      url: "https://developer.mozilla.org/en-US/docs/Learn/HTML/Introduction_to_HTML",
      provider: "MDN",
      level: "beginner",
      free: true,
      duration: "~1.5 hours",
      description: "Hands-on exercises writing accessible and compliant markup.",
    },
    {
      type: "project",
      title: "Build an Accessible Portfolio Landing Page",
      url: null,
      provider: "CareerForge",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Structure a high-converting, fully accessible developer portfolio page.",
    },
  ],

  css: [
    {
      type: "documentation",
      title: "MDN Web Docs — CSS Reference & Modules",
      url: "https://developer.mozilla.org/en-US/docs/Web/CSS",
      provider: "MDN",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Comprehensive CSS properties, box model rules, specificity, and cascading algorithms.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "A Complete Guide to CSS Flexbox & Grid",
      url: "https://css-tricks.com/snippets/css/a-guide-to-flexbox/",
      provider: "CSS-Tricks",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "Visual reference for flex direction, alignment, grid areas, and responsive layout patterns.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Modern CSS & Responsive Design Masterclass",
      url: "https://www.youtube.com/results?search_query=modern+css+responsive+design",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Build clean, mobile-first responsive layouts using Flexbox, CSS Grid, and custom properties.",
    },
    {
      type: "practice",
      title: "Flexbox Froggy & CSS Grid Garden",
      url: "https://flexboxfroggy.com/",
      provider: "CodePip",
      level: "beginner",
      free: true,
      duration: "~1.5 hours",
      description: "Interactive games for mastering CSS layout alignment and positioning.",
    },
    {
      type: "project",
      title: "Build a Responsive SaaS Pricing & Feature Grid",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~4 hours",
      description: "Design and implement a responsive multi-device pricing table with smooth hover transitions.",
    },
  ],

  // ==========================================
  // APIS & HTTP
  // ==========================================
  apis: [
    {
      type: "documentation",
      title: "MDN Web Docs — HTTP Fundamentals & Headers",
      url: "https://developer.mozilla.org/en-US/docs/Web/HTTP",
      provider: "MDN",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "HTTP request/response lifecycle, status codes, REST design principles, CORS, and caching.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "RESTful API Architectural Constraints & Guidelines",
      url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods",
      provider: "MDN",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "Idempotent methods, resource URIs, query parameters, error responses, and payload formatting.",
    },
    {
      type: "youtube",
      title: "REST API Architecture & Design Best Practices",
      url: "https://www.youtube.com/results?search_query=rest+api+design+tutorial",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Visual breakdown of API endpoints, status codes, JWT authentication, and pagination.",
    },
    {
      type: "practice",
      title: "Postman & HTTP Request Sandbox",
      url: "https://www.postman.com/api-platform/api-testing/",
      provider: "Postman",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "Test API endpoints, assert headers, inspect payloads, and chain authenticated requests.",
    },
    {
      type: "project",
      title: "Build and Document a Production-Ready REST API",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Implement CRUD endpoints, input validation, JWT authentication, rate limiting, and OpenAPI specs.",
    },
  ],

  // ==========================================
  // NODE.JS & BACKEND
  // ==========================================
  "node.js": [
    {
      type: "documentation",
      title: "Node.js Official Documentation & API Reference",
      url: "https://nodejs.org/docs/latest/api/",
      provider: "Node.js",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Core modules: fs, http, path, events, streams, buffer, and async I/O architecture.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "Express.js Routing and Middleware Guide",
      url: "https://expressjs.com/en/guide/routing.html",
      provider: "Express",
      level: "intermediate",
      free: true,
      duration: "~2.5 hours",
      description: "Express application structure, router middleware, error handlers, and security headers.",
    },
    {
      type: "youtube",
      title: "Node.js & Express Backend Development Masterclass",
      url: "https://www.youtube.com/results?search_query=Node.js+backend+tutorial",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~3.5 hours",
      description: "Complete backend walkthrough building secure REST services with Express and MongoDB.",
    },
    {
      type: "practice",
      title: "Node.js Asynchronous I/O & Event Loop Exercises",
      url: "https://nodeschool.io/",
      provider: "NodeSchool",
      level: "intermediate",
      free: true,
      duration: "~2.5 hours",
      description: "Terminal-based interactive workshops covering stream processing and server construction.",
    },
    {
      type: "project",
      title: "Build an Authenticated Multi-Tenant Backend API",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~6 hours",
      description: "Create an Express API with bcrypt password hashing, JWT authorization middleware, and MongoDB.",
    },
  ],

  backend: [
    {
      type: "documentation",
      title: "Express.js Documentation",
      url: "https://expressjs.com/",
      provider: "Express",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Fast, unopinionated, minimalist web framework for Node.js.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Backend Engineering Principles & Architecture",
      url: "https://www.youtube.com/results?search_query=backend+engineering+tutorial",
      provider: "YouTube",
      level: "intermediate",
      free: true,
      duration: "~3 hours",
      description: "Core backend architecture: database connections, connection pools, and caching strategies.",
    },
    {
      type: "project",
      title: "Build a Scalable API Gateway & Service Cluster",
      url: null,
      provider: "CareerForge",
      level: "advanced",
      free: true,
      duration: "~6 hours",
      description: "Develop a backend service with reverse proxy routing, rate limiting, and request logging.",
    },
  ],

  // ==========================================
  // SQL & DATABASES
  // ==========================================
  sql: [
    {
      type: "documentation",
      title: "PostgreSQL Official Documentation & SQL Tutorial",
      url: "https://www.postgresql.org/docs/current/tutorial.html",
      provider: "PostgreSQL",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Comprehensive relational database guide: DDL, DML, JOINs, indexing, and transactions.",
      recommended: true,
    },
    {
      type: "documentation",
      title: "W3Schools SQL Reference & Interactive Editor",
      url: "https://www.w3schools.com/sql/",
      provider: "W3Schools",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Quick reference and interactive queries for SELECT, WHERE, GROUP BY, and HAVING.",
    },
    {
      type: "youtube",
      title: "SQL & Relational Database Design for Beginners",
      url: "https://www.youtube.com/results?search_query=sql+database+tutorial+for+beginners",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Hands-on SQL tutorial covering schema design, primary/foreign keys, and query optimization.",
    },
    {
      type: "practice",
      title: "SQLZoo Interactive Query Challenges",
      url: "https://sqlzoo.net/",
      provider: "SQLZoo",
      level: "intermediate",
      free: true,
      duration: "~3 hours",
      description: "Step-by-step SQL exercises with real tables testing nested queries, aggregate functions, and JOINs.",
      recommended: true,
    },
    {
      type: "project",
      title: "Design an E-Commerce Relational Database Schema",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Design normalized tables, define foreign key constraints, create indexes, and write complex reporting queries.",
    },
  ],

  mongodb: [
    {
      type: "documentation",
      title: "MongoDB Official Manual & CRUD Operations",
      url: "https://www.mongodb.com/docs/manual/",
      provider: "MongoDB",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Document model, aggregation pipelines, schema validation, and indexing strategies.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "MongoDB & Mongoose Crash Course",
      url: "https://www.youtube.com/results?search_query=mongodb+mongoose+tutorial",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Connecting Node.js to MongoDB with Mongoose schemas, queries, and middleware hooks.",
    },
  ],

  // ==========================================
  // PYTHON
  // ==========================================
  python: [
    {
      type: "documentation",
      title: "Python 3 Official Tutorial & Library Documentation",
      url: "https://docs.python.org/3/tutorial/",
      provider: "Python Software Foundation",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Official guide to Python syntax, data structures, OOP classes, generators, and standard library.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Python Programming Full Course",
      url: "https://www.youtube.com/results?search_query=python+tutorial+for+beginners",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Visual introduction to Python variables, functions, list comprehensions, and file operations.",
    },
    {
      type: "practice",
      title: "Python Exercism Track & Problem Sets",
      url: "https://exercism.org/tracks/python",
      provider: "Exercism",
      level: "intermediate",
      free: true,
      duration: "~3 hours",
      description: "Test-driven Python problem solving with community mentor reviews.",
      recommended: true,
    },
    {
      type: "project",
      title: "Build a Data Extraction & ETL Pipeline in Python",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Extract data from external APIs, transform schemas with pandas, and persist cleaned results.",
    },
  ],

  // ==========================================
  // DOCKER & CLOUD
  // ==========================================
  docker: [
    {
      type: "documentation",
      title: "Docker Get Started & Containerization Guide",
      url: "https://docs.docker.com/get-started/",
      provider: "Docker",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Containerization concepts, Dockerfiles, image building, multi-stage builds, and Docker Compose.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Docker Tutorial for Beginners",
      url: "https://www.youtube.com/results?search_query=Docker+tutorial+for+beginners",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Hands-on video containerizing Node.js and Python applications with volume mounts.",
    },
    {
      type: "project",
      title: "Containerize a Full-Stack Application with Docker Compose",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~4 hours",
      description: "Write Dockerfiles for frontend, backend, and database with automated container networking.",
    },
  ],

  cloud: [
    {
      type: "documentation",
      title: "AWS Getting Started & Cloud Architecture Essentials",
      url: "https://aws.amazon.com/getting-started/",
      provider: "AWS",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Core cloud concepts: compute (EC2/Lambda), storage (S3), networking (VPC), and IAM security.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "AWS Cloud Practitioner Full Course",
      url: "https://www.youtube.com/results?search_query=cloud+computing+fundamentals",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Comprehensive introduction to cloud infrastructure, scaling, and serverless architectures.",
    },
    {
      type: "project",
      title: "Deploy a Serverless Web Application to Cloud",
      url: null,
      provider: "CareerForge",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Deploy a frontend to static cloud storage and backend logic to serverless cloud functions.",
    },
  ],

  // ==========================================
  // COMPUTER SCIENCE & DSA
  // ==========================================
  "data structures": [
    {
      type: "documentation",
      title: "GeeksforGeeks Data Structures Handbook",
      url: "https://www.geeksforgeeks.org/data-structures/",
      provider: "GeeksforGeeks",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Arrays, Linked Lists, Stacks, Queues, Hash Tables, Trees, and Heaps with time complexity analysis.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Data Structures Easy to Advanced Course",
      url: "https://www.youtube.com/results?search_query=data+structures+tutorial",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~4 hours",
      description: "Visual animations of pointers, memory allocation, and tree traversals.",
    },
    {
      type: "practice",
      title: "LeetCode Data Structures Problem Set",
      url: "https://leetcode.com/problemset/",
      provider: "LeetCode",
      level: "intermediate",
      free: true,
      duration: "~4 hours",
      description: "Interactive coding challenges covering arrays, hash maps, and binary search trees.",
      recommended: true,
    },
  ],

  algorithms: [
    {
      type: "documentation",
      title: "Algorithm Visualizer & Complexity Analysis",
      url: "https://algorithm-visualizer.org/",
      provider: "Algorithm Visualizer",
      level: "intermediate",
      free: true,
      duration: "~3 hours",
      description: "Interactive step-by-step visualizations of sorting, graph search, and dynamic programming.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Algorithms & Big-O Notation Masterclass",
      url: "https://www.youtube.com/results?search_query=algorithms+tutorial+for+beginners",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~3 hours",
      description: "Time & space complexity, divide and conquer, greedy algorithms, and binary search.",
    },
    {
      type: "practice",
      title: "Top Interview Algorithm Practice Problems",
      url: "https://leetcode.com/problemset/",
      provider: "LeetCode",
      level: "intermediate",
      free: true,
      duration: "~5 hours",
      description: "Curated collection of frequently tested technical interview algorithm problems.",
    },
  ],

  testing: [
    {
      type: "documentation",
      title: "Node.js Built-in Test Runner & Assertion Guide",
      url: "https://nodejs.org/api/test.html",
      provider: "Node.js",
      level: "intermediate",
      free: true,
      duration: "~2 hours",
      description: "Writing unit tests, subtests, mocks, and code coverage with native Node.js test runner.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "Automated Software Testing & TDD Principles",
      url: "https://www.youtube.com/results?search_query=software+testing+tutorial",
      provider: "YouTube",
      level: "beginner",
      free: true,
      duration: "~2 hours",
      description: "Unit testing, integration testing, mocking external APIs, and test-driven development.",
    },
  ],

  "system design": [
    {
      type: "documentation",
      title: "The System Design Primer",
      url: "https://github.com/donnemartin/system-design-primer",
      provider: "GitHub",
      level: "advanced",
      free: true,
      duration: "~6 hours",
      description: "Comprehensive guide to scalability, load balancing, caching, sharding, and CAP theorem.",
      recommended: true,
    },
    {
      type: "youtube",
      title: "System Design Interview Fundamentals",
      url: "https://www.youtube.com/results?search_query=system+design+tutorial",
      provider: "YouTube",
      level: "advanced",
      free: true,
      duration: "~3 hours",
      description: "Architecting large-scale distributed systems and evaluating architectural trade-offs.",
    },
  ],
};

class LearningResourceService {
  /**
   * Retrieve curated learning resources for a specific skill.
   */
  getResources({ skill, level, limit = 8 } = {}) {
    if (!skill) {
      throw new Error("skill is required.");
    }

    const { key, display } = normalizeCanonicalSkill(skill);
    let resources = RESOURCE_CATALOG[key] || [];

    // Fallback: If not directly found, check if key is in catalog
    if (resources.length === 0) {
      for (const [catKey, list] of Object.entries(RESOURCE_CATALOG)) {
        if (key.includes(catKey) || catKey.includes(key)) {
          resources = list;
          break;
        }
      }
    }

    // Default fallback if unknown skill
    if (resources.length === 0) {
      resources = [
        {
          type: "documentation",
          title: `${display} Documentation & Learning Guide`,
          url: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(display)}`,
          provider: "Web Reference",
          level: "beginner",
          free: true,
          duration: "~2 hours",
          description: `Core concepts and documentation guide for ${display}.`,
          recommended: true,
        },
        {
          type: "youtube",
          title: `${display} Tutorial for Developers`,
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(display)}+tutorial`,
          provider: "YouTube",
          level: "beginner",
          free: true,
          duration: "~2 hours",
          description: `Curated video tutorial covering ${display} fundamentals and practical applications.`,
        },
        {
          type: "practice",
          title: `${display} Hands-On Exercises`,
          url: null,
          provider: "CareerForge",
          level: "intermediate",
          free: true,
          duration: "~2 hours",
          description: `Interactive practice challenges calibrated for ${display}.`,
        },
      ];
    }

    let filtered = resources;

    if (level) {
      const levelResources = resources.filter(
        (resource) => resource.level?.toLowerCase() === String(level).toLowerCase()
      );
      if (levelResources.length) {
        filtered = levelResources;
      }
    }

    return filtered.slice(0, limit).map((resource, index) => ({
      id: `${key}-${index + 1}`,
      skill: skill,
      canonicalSkill: display,
      canonicalKey: key,
      rank: index + 1,
      ...resource,
      source: "careerforge_learning_resource_catalog",
    }));
  }

  /**
   * Retrieve resource clusters for every milestone in a learning plan.
   */
  getResourcesForPlan(learningPlan = [], options = {}) {
    return learningPlan.map((item) => {
      const { display, key } = normalizeCanonicalSkill(item.skill);
      return {
        skill: item.skill,
        canonicalSkill: display,
        canonicalKey: key,
        priority: item.priority || "HIGH",
        resources: this.getResources({
          skill: item.skill,
          level: item.level,
          limit: options.limitPerSkill || 8,
        }),
      };
    });
  }
}

module.exports = {
  RESOURCE_CATALOG,
  LearningResourceService,
  learningResourceService: new LearningResourceService(),
};