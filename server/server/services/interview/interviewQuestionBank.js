"use strict";

/**
 * High-quality, role-specific interview question bank
 * Each question has a unique ID, role calibration, expected topics, difficulty, and time limit.
 */
const INTERVIEW_QUESTION_BANK = {
  // ==========================================
  // TECHNICAL: FRONTEND DEVELOPER
  // ==========================================
  frontend_developer: [
    {
      questionId: "int_fe_easy_1",
      question: "Can you explain the difference between HTML semantic elements and generic tags like <div> or <span>? Why does semantic markup matter for accessibility and SEO?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "easy",
      expectedTopics: ["semantic HTML", "accessibility (a11y)", "screen readers", "SEO", "DOM structure"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_easy_2",
      question: "How does the CSS box model work, and what is the difference between box-sizing: content-box and border-box?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "easy",
      expectedTopics: ["content-box", "border-box", "padding", "margin", "border", "layout calculation"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_1",
      question: "Can you explain the browser rendering pipeline from HTML parsing to compositing, and how reflows and repaints impact performance?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "medium",
      expectedTopics: ["DOM construction", "CSSOM", "render tree", "reflow/layout", "repaint", "compositing"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_2",
      question: "How does React's virtual DOM reconciliation algorithm work (Fiber), and why are key props crucial when rendering dynamic arrays?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "medium",
      expectedTopics: ["virtual DOM", "reconciliation", "Fiber architecture", "key stability", "component identity"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_3",
      question: "Describe your strategy for managing complex client-side state in a single-page application (e.g. Redux, Zustand, React Context). What trade-offs guide your architecture?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "medium",
      expectedTopics: ["state management", "immutability", "Context vs store", "unnecessary re-renders", "server vs client state"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_5",
      question: "What security concerns must a frontend developer mitigate (e.g., XSS, CSRF, Clickjacking), and what browser defenses do you implement?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "medium",
      expectedTopics: ["XSS sanitization", "Content Security Policy (CSP)", "SameSite cookies", "CORS", "token storage"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_6",
      question: "Walk through how you would architect an accessible, keyboard-navigable UI component such as an accessible modal dialog or combobox dropdown.",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "medium",
      expectedTopics: ["ARIA attributes", "focus trapping", "keyboard navigation", "Esc key handling", "semantic roles"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_4",
      question: "How do you systematically measure, monitor, and optimize Core Web Vitals (LCP, INP, and CLS) in a large production web application?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "hard",
      expectedTopics: ["Core Web Vitals", "LCP optimization", "INP main thread scheduling", "CLS layout stability", "image formats & CDN"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fe_hard_1",
      question: "How do you detect, profile, and fix memory leaks caused by closures, detached DOM nodes, or uncleaned event listeners/timers in complex React SPAs?",
      category: "technical",
      role: "Frontend Developer",
      difficulty: "hard",
      expectedTopics: ["Chrome DevTools heap snapshot", "detached DOM tree", "closure retention", "useEffect cleanup", "weak references"],
      timeLimitSeconds: 180,
    },
  ],

  // ==========================================
  // TECHNICAL: BACKEND DEVELOPER
  // ==========================================
  backend_developer: [
    {
      questionId: "int_be_easy_1",
      question: "Explain the core HTTP methods (GET, POST, PUT, PATCH, DELETE) and standard HTTP status codes (2xx, 3xx, 4xx, 5xx) in API development.",
      category: "technical",
      role: "Backend Developer",
      difficulty: "easy",
      expectedTopics: ["idempotency", "HTTP verbs", "PUT vs PATCH", "client vs server errors", "status codes"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_easy_2",
      question: "What are the key trade-offs between relational databases (PostgreSQL/MySQL) and document databases (MongoDB) when modeling application data?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "easy",
      expectedTopics: ["ACID vs BASE", "schemas vs schema-less", "JOINs vs embedding", "scaling characteristics"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_1",
      question: "How do you design a high-throughput, resilient RESTful API architecture that handles token authentication, rate limiting, and structured error propagation?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "medium",
      expectedTopics: ["REST best practices", "JWT/token verification", "token bucket rate limiting", "centralized error middleware"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_3",
      question: "Explain the differences between synchronous HTTP request-response cycles and asynchronous event-driven messaging (e.g. RabbitMQ, Kafka, Redis Pub/Sub). When would you use each?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "medium",
      expectedTopics: ["event-driven architecture", "message queues", "idempotent consumers", "dead letter queues", "backpressure"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_med_1",
      question: "How do you structure database connection pooling in a Node.js or backend service to prevent connection starvation under peak concurrency?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "medium",
      expectedTopics: ["connection pool sizing", "timeouts", "leak prevention", "event loop non-blocking behavior"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_2",
      question: "What strategies do you use for database indexing and query optimization when dealing with tables containing millions of rows in SQL vs NoSQL?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "hard",
      expectedTopics: ["B-tree indexes", "compound index column order", "EXPLAIN execution plan", "table scan elimination", "sharding"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_4",
      question: "How do you implement distributed caching with Redis to prevent cache stampedes, cache penetration, and ensure invalidation consistency?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "hard",
      expectedTopics: ["caching patterns", "cache stampede / probabilistic early expiration", "bloom filters", "cache invalidation", "TTL"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_be_5",
      question: "How do you ensure transaction integrity across multiple services or database entities (e.g. 2-phase commit vs the Saga pattern with compensating transactions)?",
      category: "technical",
      role: "Backend Developer",
      difficulty: "hard",
      expectedTopics: ["ACID guarantees", "Saga pattern", "choreography vs orchestration", "compensating transactions", "eventual consistency"],
      timeLimitSeconds: 180,
    },
  ],

  // ==========================================
  // TECHNICAL: DATA ANALYST
  // ==========================================
  data_analyst: [
    {
      questionId: "int_da_easy_1",
      question: "Explain the difference between WHERE and HAVING clauses in SQL, and walk through when each should be applied in an aggregation query.",
      category: "technical",
      role: "Data Analyst",
      difficulty: "easy",
      expectedTopics: ["WHERE row filtering", "HAVING aggregate filtering", "GROUP BY execution order", "SQL syntax"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_da_easy_2",
      question: "How do you identify and handle missing, duplicate, or corrupted values in a raw dataset before performing business analysis?",
      category: "technical",
      role: "Data Analyst",
      difficulty: "easy",
      expectedTopics: ["data cleaning", "imputation vs deletion", "duplicate deduplication", "data integrity checks"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_da_med_1",
      question: "How do you utilize SQL window functions (e.g. ROW_NUMBER, RANK, DENSE_RANK, LEAD/LAG) to perform running totals, cohort comparisons, and top-N analyses?",
      category: "technical",
      role: "Data Analyst",
      difficulty: "medium",
      expectedTopics: ["window functions", "PARTITION BY", "ORDER BY", "LEAD/LAG period comparisons", "dense rank"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_da_med_2",
      question: "Walk through how you design an executive dashboard: how do you determine which leading and lagging KPIs to include, and how do you ensure actionable interpretation?",
      category: "technical",
      role: "Data Analyst",
      difficulty: "medium",
      expectedTopics: ["KPI definition", "leading vs lagging indicators", "dashboard information hierarchy", "stakeholder alignment"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_da_med_3",
      question: "Explain the concept of statistical significance and p-values in the context of analyzing an A/B test for a product feature release.",
      category: "technical",
      role: "Data Analyst",
      difficulty: "medium",
      expectedTopics: ["A/B testing", "hypothesis testing", "p-value", "type I / type II errors", "sample size calculation"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_da_hard_1",
      question: "A company observes that user conversion dropped by 15% last week across web and mobile. Walk through your step-by-step diagnostic framework to isolate the root cause.",
      category: "technical",
      role: "Data Analyst",
      difficulty: "hard",
      expectedTopics: ["funnel breakdown", "segmentation by device/geography/source", "Simpson's paradox", "data pipeline validation", "business attribution"],
      timeLimitSeconds: 180,
    },
  ],

  // ==========================================
  // TECHNICAL: FULL STACK DEVELOPER
  // ==========================================
  full_stack_developer: [
    {
      questionId: "int_fs_easy_1",
      question: "What is CORS (Cross-Origin Resource Sharing), why do browsers enforce it, and how do frontend and backend headers cooperate to resolve CORS issues?",
      category: "technical",
      role: "Full Stack Developer",
      difficulty: "easy",
      expectedTopics: ["same-origin policy", "preflight OPTIONS requests", "Access-Control-Allow-Origin", "credentials"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fs_1",
      question: "Walk through an end-to-end user request in a full-stack web application: from client action in the browser, through DNS/CDN, reverse proxy, API layer, to database query and response rendering.",
      category: "technical",
      role: "Full Stack Developer",
      difficulty: "medium",
      expectedTopics: ["end-to-end request flow", "CDN/DNS resolution", "load balancers", "API middleware", "database persistence"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fs_2",
      question: "How do you establish and maintain strict contract synchronization and type safety between your frontend client and backend API services?",
      category: "technical",
      role: "Full Stack Developer",
      difficulty: "medium",
      expectedTopics: ["TypeScript interfaces", "OpenAPI/Swagger", "schema validation (Zod/Joi)", "API versioning"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fs_3",
      question: "Explain your testing hierarchy across a full stack stack: unit testing, API integration testing, and end-to-end browser testing.",
      category: "technical",
      role: "Full Stack Developer",
      difficulty: "medium",
      expectedTopics: ["testing pyramid", "integration tests", "mocking boundaries", "E2E testing"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_fs_hard_1",
      question: "How do you architect server-side rendering (SSR) or incremental static regeneration (ISR) alongside client hydration while preventing hydration mismatches and memory leaks?",
      category: "technical",
      role: "Full Stack Developer",
      difficulty: "hard",
      expectedTopics: ["SSR vs CSR vs ISR", "client hydration", "server state synchronization", "bundle footprint"],
      timeLimitSeconds: 180,
    },
  ],

  // ==========================================
  // TECHNICAL: SOFTWARE ENGINEER
  // ==========================================
  software_engineer: [
    {
      questionId: "int_se_easy_1",
      question: "What is the importance of version control branching strategies (e.g. Git flow or trunk-based development) in team software engineering?",
      category: "technical",
      role: "Software Engineer",
      difficulty: "easy",
      expectedTopics: ["trunk-based development", "pull requests", "merge conflict resolution", "code review"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_se_1",
      question: "How do you apply SOLID design principles when refactoring a monolithic or tightly coupled module in an evolving codebase?",
      category: "technical",
      role: "Software Engineer",
      difficulty: "medium",
      expectedTopics: ["SOLID principles", "loose coupling", "single responsibility", "dependency inversion", "interfaces"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_se_2",
      question: "Can you describe how you analyze time and space complexity (Big-O) when selecting data structures for algorithmic problem solving?",
      category: "technical",
      role: "Software Engineer",
      difficulty: "medium",
      expectedTopics: ["Big-O notation", "hash tables", "binary search trees", "space-time trade-offs"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_se_3",
      question: "What CI/CD practices, automated linting, containerization, and deployment strategies do you use to ensure zero-downtime releases?",
      category: "technical",
      role: "Software Engineer",
      difficulty: "hard",
      expectedTopics: ["CI/CD pipelines", "Docker containerization", "blue-green / rolling deployments", "automated rollback mechanisms"],
      timeLimitSeconds: 180,
    },
  ],

  // ==========================================
  // BEHAVIORAL (STAR FORMAT)
  // ==========================================
  behavioral: [
    {
      questionId: "int_beh_1",
      question: "Tell me about a challenging technical deadline you faced. How did you prioritize tasks, communicate trade-offs with stakeholders, and deliver the outcome? (Use the STAR approach)",
      category: "behavioral",
      difficulty: "medium",
      expectedTopics: ["Situation", "Task", "Action", "Result", "Prioritization", "Stakeholder communication"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_beh_2",
      question: "Describe a situation where you had a significant technical disagreement with a team member or lead. How did you navigate the discussion constructively to reach consensus?",
      category: "behavioral",
      difficulty: "medium",
      expectedTopics: ["Conflict resolution", "Data-driven arguments", "Empathy", "Collaboration", "Consensus"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_beh_3",
      question: "Tell me about a production incident, bug, or failed project you took personal ownership of. What was the root cause, how did you resolve it, and what safeguards did you put in place?",
      category: "behavioral",
      difficulty: "medium",
      expectedTopics: ["Ownership", "Root cause analysis", "Blameless post-mortem", "Continuous improvement"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_beh_4",
      question: "Give an example of a time when you had to quickly learn an unfamiliar technology, library, or codebase to solve an urgent problem.",
      category: "behavioral",
      difficulty: "medium",
      expectedTopics: ["Adaptability", "Self-directed learning", "Problem solving", "Rapid execution"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_beh_5",
      question: "Describe a scenario where you mentored a teammate or championed a process improvement that elevated the team's engineering velocity or code quality.",
      category: "behavioral",
      difficulty: "medium",
      expectedTopics: ["Leadership", "Knowledge sharing", "Process improvement", "Team impact"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_beh_hard_1",
      question: "Tell me about a time when you realized mid-implementation that your initial architectural or design direction was fundamentally flawed. How did you pivot without compromising project delivery?",
      category: "behavioral",
      difficulty: "hard",
      expectedTopics: ["Intellectual humility", "Risk mitigation", "Agile pivot", "Clear communication", "Outcome"],
      timeLimitSeconds: 180,
    },
  ],

  // ==========================================
  // HR & MOTIVATION
  // ==========================================
  hr: [
    {
      questionId: "int_hr_1",
      question: "Walk me through your professional background, your primary career trajectory, and what uniquely excites you about this target role.",
      category: "hr",
      difficulty: "easy",
      expectedTopics: ["Self-introduction", "Career milestones", "Role motivation", "Value proposition"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_hr_2",
      question: "What do you consider your greatest technical strengths, and what specific competencies or skills are you actively working to develop right now?",
      category: "hr",
      difficulty: "easy",
      expectedTopics: ["Self-awareness", "Continuous learning", "Strengths", "Development areas"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_hr_3",
      question: "Where do you envision your career progressing over the next two to three years in terms of technical leadership, impact, and engineering contributions?",
      category: "hr",
      difficulty: "easy",
      expectedTopics: ["Long-term ambition", "Career alignment", "Growth mindset"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_hr_4",
      question: "What kind of team culture, working environment, and management style brings out your best engineering work?",
      category: "hr",
      difficulty: "easy",
      expectedTopics: ["Culture fit", "Work preferences", "Collaboration style"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_hr_med_1",
      question: "How do you maintain continuous learning and avoid technical burnout while managing fast-paced project delivery expectations?",
      category: "hr",
      difficulty: "medium",
      expectedTopics: ["Work-life integration", "Continuous learning habits", "Pacing and resilience"],
      timeLimitSeconds: 180,
    },
  ],
};

function normalizeRoleKey(role) {
  const clean = String(role || "").trim().toLowerCase();
  if (clean.includes("data") || clean.includes("analyst") || clean.includes("analytics")) {
    return "data_analyst";
  }
  if (clean.includes("front") || clean.includes("ui") || clean.includes("react") || clean.includes("web")) {
    return "frontend_developer";
  }
  if (clean.includes("back") || clean.includes("api") || clean.includes("node") || clean.includes("server")) {
    return "backend_developer";
  }
  if (clean.includes("full") || clean.includes("stack")) {
    return "full_stack_developer";
  }
  return "software_engineer";
}

/**
 * High-yield, role & mode-calibrated question selector with:
 * 1. Role specialization (Frontend, Backend, Data Analyst, Software Engineer)
 * 2. Mode specialization (Technical, Behavioral, HR, Mixed full simulation)
 * 3. Difficulty calibration (easy, medium, hard)
 * 4. Weak-skill prioritization from Career Intelligence
 * 5. Persistent anti-repetition: unseen questions preferred, exhaustion reuse marked as isReview: true
 */
function getCuratedInterviewQuestions({
  type = "technical",
  targetRole = "Frontend Developer",
  difficulty = "medium",
  count = 4,
  excludedIds = [],
  weakSkills = [],
  strongSkills = [],
} = {}) {
  const excludedSet = new Set((excludedIds || []).map(String));
  const roleKey = normalizeRoleKey(targetRole);

  const weakSkillsLower = (weakSkills || []).map((s) => String(s).toLowerCase().trim()).filter(Boolean);

  function scoreQuestionRelevance(q) {
    let score = 0;
    // Prefer matching difficulty
    if (q.difficulty === difficulty) {
      score += 5;
    } else if (
      (difficulty === "medium" && (q.difficulty === "easy" || q.difficulty === "hard")) ||
      (difficulty === "hard" && q.difficulty === "medium") ||
      (difficulty === "easy" && q.difficulty === "medium")
    ) {
      score += 2;
    }

    // Boost if question addresses a detected weak skill from Career Intelligence
    if (weakSkillsLower.length > 0) {
      const qTextLower = q.question.toLowerCase();
      const topicsLower = (q.expectedTopics || []).map((t) => t.toLowerCase());
      for (const skill of weakSkillsLower) {
        if (qTextLower.includes(skill) || topicsLower.some((t) => t.includes(skill))) {
          score += 10;
          break;
        }
      }
    }

    return score;
  }

  function pickFromPool(candidatePool, targetCount) {
    // Separate unattempted vs already attempted questions
    const unattempted = candidatePool.filter((q) => !excludedSet.has(q.questionId));
    const attempted = candidatePool.filter((q) => excludedSet.has(q.questionId));

    // Sort unattempted by relevance score
    unattempted.sort((a, b) => scoreQuestionRelevance(b) - scoreQuestionRelevance(a));

    if (unattempted.length >= targetCount) {
      return unattempted.slice(0, targetCount).map((q) => ({
        ...q,
        isReview: false,
      }));
    }

    // If unattempted pool is exhausted, recycle oldest attempted questions and mark them as deliberate review
    const needed = targetCount - unattempted.length;
    attempted.sort((a, b) => scoreQuestionRelevance(b) - scoreQuestionRelevance(a));

    const selectedUnattempted = unattempted.map((q) => ({ ...q, isReview: false }));
    const selectedRecycled = attempted.slice(0, needed).map((q) => ({ ...q, isReview: true }));

    return [...selectedUnattempted, ...selectedRecycled].slice(0, targetCount);
  }

  let selected = [];

  if (type === "technical") {
    const pool = (INTERVIEW_QUESTION_BANK[roleKey] || INTERVIEW_QUESTION_BANK.software_engineer).map((q) => ({
      ...q,
      category: "technical",
      role: targetRole,
    }));
    selected = pickFromPool(pool, count);
  } else if (type === "behavioral") {
    const pool = INTERVIEW_QUESTION_BANK.behavioral.map((q) => ({
      ...q,
      category: "behavioral",
      role: targetRole,
    }));
    selected = pickFromPool(pool, count);
  } else if (type === "hr") {
    const pool = INTERVIEW_QUESTION_BANK.hr.map((q) => ({
      ...q,
      category: "hr",
      role: targetRole,
    }));
    selected = pickFromPool(pool, count);
  } else if (type === "mixed") {
    // Full mock assessment simulation: balanced sequence across HR, Technical, Behavioral
    const techPool = (INTERVIEW_QUESTION_BANK[roleKey] || INTERVIEW_QUESTION_BANK.software_engineer).map((q) => ({
      ...q,
      category: "technical",
      role: targetRole,
    }));
    const behPool = INTERVIEW_QUESTION_BANK.behavioral.map((q) => ({
      ...q,
      category: "behavioral",
      role: targetRole,
    }));
    const hrPool = INTERVIEW_QUESTION_BANK.hr.map((q) => ({
      ...q,
      category: "hr",
      role: targetRole,
    }));

    // Target breakdown for 4-question session: 1 HR intro, 2 Technical, 1 Behavioral
    const hrCount = Math.max(1, Math.floor(count * 0.25));
    const behCount = Math.max(1, Math.floor(count * 0.25));
    const techCount = Math.max(1, count - hrCount - behCount);

    const pickedHr = pickFromPool(hrPool, hrCount);
    const pickedTech = pickFromPool(techPool, techCount);
    const pickedBeh = pickFromPool(behPool, behCount);

    selected = [...pickedHr, ...pickedTech, ...pickedBeh].slice(0, count);
  } else {
    const pool = (INTERVIEW_QUESTION_BANK[roleKey] || INTERVIEW_QUESTION_BANK.software_engineer).map((q) => ({
      ...q,
      category: "technical",
      role: targetRole,
    }));
    selected = pickFromPool(pool, count);
  }

  return selected;
}

module.exports = {
  INTERVIEW_QUESTION_BANK,
  getCuratedInterviewQuestions,
  normalizeRoleKey,
};
