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

  // ==========================================
  // CODING & PROBLEM SOLVING
  // ==========================================
  coding: [
    {
      questionId: "int_code_easy_1",
      question: "Given an array of integers where every element except one appears twice, how would you find the unique element in O(n) time and O(1) auxiliary space? Explain why your approach works.",
      category: "coding",
      difficulty: "easy",
      expectedTopics: ["XOR properties", "hash map trade-offs", "O(n) time complexity", "O(1) space complexity", "edge cases"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_code_easy_2",
      question: "How would you detect whether a singly linked list contains a cycle without allocating extra memory, and how would you locate the exact starting node of that cycle?",
      category: "coding",
      difficulty: "easy",
      expectedTopics: ["Floyd cycle detection", "slow and fast pointers", "proof intuition", "O(1) space", "null checks"],
      timeLimitSeconds: 180,
    },
    {
      questionId: "int_code_med_1",
      question: "Design and analyze an LRU Cache supporting O(1) average time complexity for both get and put operations. What underlying data structures work together and why?",
      category: "coding",
      difficulty: "medium",
      expectedTopics: ["hash map", "doubly linked list", "O(1) eviction", "cache capacity bounds", "concurrent thread safety"],
      timeLimitSeconds: 210,
    },
    {
      questionId: "int_code_med_2",
      question: "Given a stream of API timestamps per user, how would you implement a sliding-window rate limiter algorithm cleanly in memory or Redis, and what are its time/space costs?",
      category: "coding",
      difficulty: "medium",
      expectedTopics: ["sliding window log", "token bucket", "sorted set or deque", "amortized O(1)", "clock skew"],
      timeLimitSeconds: 210,
    },
    {
      questionId: "int_code_med_3",
      question: "Walk through how you would merge k sorted arrays or linked streams efficiently. Compare min-heap merging vs divide-and-conquer pairwise merging.",
      category: "coding",
      difficulty: "medium",
      expectedTopics: ["priority queue / min-heap", "O(N log k) complexity", "divide and conquer", "memory overhead", "empty input handling"],
      timeLimitSeconds: 210,
    },
    {
      questionId: "int_code_hard_1",
      question: "How would you implement an autocomplete / top-K search suggestion engine using a Trie or compressed prefix tree while keeping memory footprint and update latency bounded under heavy write traffic?",
      category: "coding",
      difficulty: "hard",
      expectedTopics: ["Trie / radix tree", "top-K caching per node", "frequency decay", "memory compression", "read/write trade-offs"],
      timeLimitSeconds: 240,
    },
    {
      questionId: "int_code_hard_2",
      question: "Design a thread-safe asynchronous task scheduler with priority queues, dependency DAG resolution, and cycle detection. Explain deadlock prevention and starvation avoidance.",
      category: "coding",
      difficulty: "hard",
      expectedTopics: ["topological sort", "Kahn algorithm cycle check", "priority heap", "aging / fairness", "cancellation semantics"],
      timeLimitSeconds: 240,
    },
  ],
};

const {
  computeInterviewQuestionHash,
  detectDuplicateQuestion,
} = require("./interviewQuestionUniqueness.service");

function normalizeRoleKey(role) {
  const clean = String(role || "").trim().toLowerCase();
  if (clean.includes("data") || clean.includes("analyst") || clean.includes("analytics") || clean.includes("ml") || clean.includes("ai")) {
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
 * 1. Role specialization (Frontend, Backend, Full Stack, Data Analyst, Software Engineer)
 * 2. Mode specialization (Technical, Behavioral, HR, Coding, Role-Specific, Mixed full simulation)
 * 3. Difficulty calibration (easy, medium, hard)
 * 4. Weak-skill & specialization prioritization + mastered-skill down-weighting
 * 5. Persistent anti-repetition using IDs and normalized/lexical duplicate checks
 */
function getCuratedInterviewQuestions({
  type = "technical",
  targetRole = "Frontend Developer",
  difficulty = "medium",
  count = 4,
  excludedIds = [],
  excludedQuestions = [],
  weakSkills = [],
  strongSkills = [],
  masteredSkills = [],
  specialization = "",
} = {}) {
  const excludedSet = new Set((excludedIds || []).map(String));
  const priorList = [
    ...(excludedQuestions || []),
    ...Array.from(excludedSet).map((id) => ({ questionId: id })),
  ];
  const roleKey = normalizeRoleKey(targetRole);

  const weakSkillsLower = (weakSkills || []).map((s) => String(s).toLowerCase().trim()).filter(Boolean);
  const masteredLower = new Set(
    [...(strongSkills || []), ...(masteredSkills || [])]
      .map((s) => String(s).toLowerCase().trim())
      .filter(Boolean)
  );
  const specLower = String(specialization || "").trim().toLowerCase();

  function scoreQuestionRelevance(q) {
    let score = 0;
    // Prefer matching difficulty
    if (q.difficulty === difficulty) {
      score += 6;
    } else if (
      (difficulty === "medium" && (q.difficulty === "easy" || q.difficulty === "hard")) ||
      (difficulty === "hard" && q.difficulty === "medium") ||
      (difficulty === "easy" && q.difficulty === "medium")
    ) {
      score += 2;
    }

    const qTextLower = q.question.toLowerCase();
    const topicsLower = (q.expectedTopics || []).map((t) => String(t).toLowerCase());

    if (specLower && (qTextLower.includes(specLower) || topicsLower.some((t) => t.includes(specLower)))) {
      score += 8;
    }

    // Boost if question addresses a detected weak skill
    if (weakSkillsLower.length > 0) {
      for (const skill of weakSkillsLower) {
        if (qTextLower.includes(skill) || topicsLower.some((t) => t.includes(skill))) {
          score += 10;
          break;
        }
      }
    }

    // Down-weight basic questions covering already mastered topics unless difficulty is hard
    if (masteredLower.size > 0 && q.difficulty === "easy") {
      for (const mastered of masteredLower) {
        if (qTextLower.includes(mastered) || topicsLower.some((t) => t.includes(mastered))) {
          score -= 5;
          break;
        }
      }
    }

    return score;
  }

  function enrichQuestion(q, isReview) {
    const firstTopic = (q.expectedTopics && q.expectedTopics[0]) || q.category || "fundamentals";
    return {
      ...q,
      skillTags: Array.isArray(q.expectedTopics) ? q.expectedTopics.slice(0, 3) : [],
      conceptTag: String(firstTopic),
      learningObjective: `${q.category || "technical"}:${String(firstTopic).toLowerCase()}`,
      questionHash: computeInterviewQuestionHash(q.question),
      generationSource: "curated_fallback",
      isReview,
    };
  }

  function pickFromPool(candidatePool, targetCount) {
    const unattempted = [];
    const attempted = [];

    for (const q of candidatePool) {
      const dup = detectDuplicateQuestion(q, priorList);
      if (dup.isDuplicate) {
        attempted.push(q);
      } else {
        unattempted.push(q);
      }
    }

    unattempted.sort((a, b) => scoreQuestionRelevance(b) - scoreQuestionRelevance(a));

    if (unattempted.length >= targetCount) {
      return unattempted.slice(0, targetCount).map((q) => enrichQuestion(q, false));
    }

    const needed = targetCount - unattempted.length;
    attempted.sort((a, b) => scoreQuestionRelevance(b) - scoreQuestionRelevance(a));

    const selectedUnattempted = unattempted.map((q) => enrichQuestion(q, false));
    const selectedRecycled = attempted.slice(0, needed).map((q) => enrichQuestion(q, true));

    return [...selectedUnattempted, ...selectedRecycled].slice(0, targetCount);
  }

  let selected = [];

  if (type === "technical" || type === "role_specific") {
    const basePool = INTERVIEW_QUESTION_BANK[roleKey] || INTERVIEW_QUESTION_BANK.software_engineer;
    const expandedPool =
      type === "role_specific"
        ? [...basePool, ...(INTERVIEW_QUESTION_BANK.software_engineer || [])]
        : basePool;
    const pool = expandedPool.map((q) => ({
      ...q,
      category: type === "role_specific" ? "role_specific" : "technical",
      role: targetRole,
    }));
    selected = pickFromPool(pool, count);
  } else if (type === "coding") {
    const pool = [
      ...(INTERVIEW_QUESTION_BANK.coding || []),
      ...(INTERVIEW_QUESTION_BANK.software_engineer || []).filter((q) => q.difficulty !== "easy"),
    ].map((q) => ({
      ...q,
      category: "coding",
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
    const techPool = (INTERVIEW_QUESTION_BANK[roleKey] || INTERVIEW_QUESTION_BANK.software_engineer).map((q) => ({
      ...q,
      category: "technical",
      role: targetRole,
    }));
    const codingPool = (INTERVIEW_QUESTION_BANK.coding || []).map((q) => ({
      ...q,
      category: "coding",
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

    const hrCount = Math.max(1, Math.floor(count * 0.25));
    const behCount = Math.max(1, Math.floor(count * 0.25));
    const techCount = Math.max(1, count - hrCount - behCount);

    const pickedHr = pickFromPool(hrPool, hrCount);
    const pickedTech = pickFromPool([...techPool, ...codingPool], techCount);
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
