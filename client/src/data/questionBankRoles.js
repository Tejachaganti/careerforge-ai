/**
 * CareerForge AI V2 - Role Definitions for Dynamic Question Bank
 * Provides metadata and suggested competencies used to guide on-demand AI question generation.
 */

export const CATEGORIES = [
  { id: "all", label: "All Categories" },
  { id: "technical", label: "Technical Roles", categoryName: "Technical Roles" },
  { id: "core-cs", label: "Core Computer Science", categoryName: "Core Computer Science" },
  { id: "placement", label: "Placement Preparation", categoryName: "Placement Preparation" },
];

export const CUSTOM_ROLE_META = {
  id: "custom-role",
  title: "Custom Role",
  category: "Technical Roles",
  icon: "FiZap",
  description: "Generate personalized interview questions for any specialized role, framework, or custom job description.",
  isCustom: true,
  suggestedTopics: ["System Architecture", "Best Practices", "Core Concepts", "Problem Solving"],
};

export const QUESTION_BANK_ROLES = [
  // ---------------------------------------------------------------------------
  // Technical Roles (16 Curated + Custom Role)
  // ---------------------------------------------------------------------------
  CUSTOM_ROLE_META,
  {
    id: "software-engineer",
    title: "Software Engineer",
    category: "Technical Roles",
    icon: "FiCode",
    description: "System design, core data structures, algorithms, concurrency, and architecture trade-offs.",
    suggestedTopics: ["DSA & Algorithms", "System Design", "Concurrency & Threading", "Clean Code"],
  },
  {
    id: "full-stack-developer",
    title: "Full Stack Developer",
    category: "Technical Roles",
    icon: "FiLayers",
    description: "Frontend UI state, backend REST/GraphQL APIs, relational and NoSQL databases, and DevOps fundamentals.",
    suggestedTopics: ["React & Node.js", "API Security", "Database Optimization", "State Management"],
  },
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    category: "Technical Roles",
    icon: "FiLayout",
    description: "Modern JavaScript, HTML5/CSS3, responsive UI, web vitals, and browser rendering pipelines.",
    suggestedTopics: ["Browser Rendering & DOM", "CSS Architecture", "TypeScript", "Web Performance"],
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    category: "Technical Roles",
    icon: "FiServer",
    description: "API design, database modeling, authentication, security, message queues, and caching.",
    suggestedTopics: ["REST & GraphQL", "Distributed Caching", "Database Indexing", "Microservices"],
  },
  {
    id: "java-developer",
    title: "Java Developer",
    category: "Technical Roles",
    icon: "FiCpu",
    description: "Core Java, JVM internals, Collections Framework, Spring Boot, multithreading, and enterprise patterns.",
    suggestedTopics: ["JVM Memory & GC", "Spring Boot", "Multithreading", "Hibernate & JPA"],
  },
  {
    id: "python-developer",
    title: "Python Developer",
    category: "Technical Roles",
    icon: "FiTerminal",
    description: "Pythonic idioms, GIL, generators, decorators, memory management, and asynchronous I/O.",
    suggestedTopics: ["GIL & Concurrency", "AsyncIO", "Django / FastAPI", "Generators & Decorators"],
  },
  {
    id: "react-developer",
    title: "React Developer",
    category: "Technical Roles",
    icon: "FiLayers",
    description: "Hooks, reconciliation, fiber architecture, custom hooks, and state management patterns.",
    suggestedTopics: ["Hooks & Lifecycle", "Virtual DOM & Fiber", "Redux / Zustand", "SSR & Next.js"],
  },
  {
    id: "nodejs-developer",
    title: "Node.js Developer",
    category: "Technical Roles",
    icon: "FiCpu",
    description: "Event loop phases, libuv, Streams, Cluster mode, worker threads, and memory profiling.",
    suggestedTopics: ["Event Loop Phases", "Streams & Buffers", "Worker Threads", "Express & NestJS"],
  },
  {
    id: "ai-ml-engineer",
    title: "AI / ML Engineer",
    category: "Technical Roles",
    icon: "FiActivity",
    description: "Deep learning, LLMs, embeddings, model optimization, prompt engineering, and MLOps pipelines.",
    suggestedTopics: ["LLMs & RAG", "Model Fine-Tuning", "Vector Databases", "Model Evaluation"],
  },
  {
    id: "data-scientist",
    title: "Data Scientist",
    category: "Technical Roles",
    icon: "FiTrendingUp",
    description: "Statistical modeling, hypothesis testing, predictive analytics, exploratory data analysis, and Python data stack.",
    suggestedTopics: ["Statistical Inference", "Feature Engineering", "A/B Testing", "Scikit-Learn & Pandas"],
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    category: "Technical Roles",
    icon: "FiDatabase",
    description: "Advanced SQL queries, window functions, data visualization, business metrics, and dashboard reporting.",
    suggestedTopics: ["SQL Window Functions", "Data Wrangling", "BI Dashboards", "Cohort Analysis"],
  },
  {
    id: "devops-engineer",
    title: "DevOps Engineer",
    category: "Technical Roles",
    icon: "FiSliders",
    description: "CI/CD pipelines, Docker, Kubernetes orchestration, infrastructure as code, and site reliability.",
    suggestedTopics: ["Docker & Containers", "Kubernetes Architecture", "CI/CD Pipelines", "Terraform & IaC"],
  },
  {
    id: "cloud-engineer",
    title: "Cloud Engineer",
    category: "Technical Roles",
    icon: "FiGlobe",
    description: "Cloud architecture (AWS, Azure, GCP), IAM policies, serverless computing, VPC networking, and cost optimization.",
    suggestedTopics: ["AWS / Cloud Architecture", "Serverless & Lambda", "VPC & Networking", "Cloud Security"],
  },
  {
    id: "qa-engineer",
    title: "QA / Software Testing Engineer",
    category: "Technical Roles",
    icon: "FiCheckSquare",
    description: "Manual testing methodologies, automated regression (Selenium/Cypress/Playwright), API testing, and test strategy.",
    suggestedTopics: ["Test Automation Frameworks", "API Testing (Postman)", "Regression & Smoke Testing", "Performance Testing"],
  },
  {
    id: "cybersecurity-engineer",
    title: "Cybersecurity Engineer",
    category: "Technical Roles",
    icon: "FiShield",
    description: "OWASP Top 10 vulnerabilities, penetration testing, network defense, cryptography, and zero-trust security.",
    suggestedTopics: ["OWASP Top 10", "Network Security", "Auth (OAuth/JWT)", "Penetration Testing"],
  },
  {
    id: "android-developer",
    title: "Android Developer",
    category: "Technical Roles",
    icon: "FiLayout",
    description: "Kotlin, Jetpack Compose, Android lifecycle, Coroutines, MVVM architecture, and Room database.",
    suggestedTopics: ["Jetpack Compose", "Coroutines & Flow", "Android Lifecycle", "MVVM & Clean Architecture"],
  },

  // ---------------------------------------------------------------------------
  // Core Computer Science (7 Tracks)
  // ---------------------------------------------------------------------------
  {
    id: "programming-fundamentals",
    title: "Programming Fundamentals",
    category: "Core Computer Science",
    icon: "FiTerminal",
    description: "Variables, pointers, references, memory allocation, recursion, bitwise operations, and call stack mechanics.",
    suggestedTopics: ["Stack vs Heap Memory", "Recursion & Call Stack", "Pointers & References", "Bitwise Operations"],
  },
  {
    id: "dsa",
    title: "Data Structures & Algorithms",
    category: "Core Computer Science",
    icon: "FiCode",
    description: "Arrays, trees, graphs, sorting algorithms, dynamic programming, and Big-O computational complexity.",
    suggestedTopics: ["Arrays & HashMaps", "Trees & Graphs", "Dynamic Programming", "Sorting & Searching"],
  },
  {
    id: "oop",
    title: "Object-Oriented Programming",
    category: "Core Computer Science",
    icon: "FiGrid",
    description: "Encapsulation, inheritance, polymorphism, abstraction, SOLID design principles, and design patterns.",
    suggestedTopics: ["SOLID Principles", "Design Patterns", "Polymorphism & Abstraction", "Composition vs Inheritance"],
  },
  {
    id: "dbms-sql",
    title: "DBMS & SQL",
    category: "Core Computer Science",
    icon: "FiDatabase",
    description: "Relational modeling, ACID transactions, normalization (1NF-BCNF), B-tree indexes, and query plans.",
    suggestedTopics: ["ACID Properties", "Indexing & B+ Trees", "Joins & Subqueries", "Normalization"],
  },
  {
    id: "operating-systems",
    title: "Operating Systems",
    category: "Core Computer Science",
    icon: "FiCpu",
    description: "Process scheduling, CPU threads, virtual memory, paging, deadlocks, and synchronization primitives.",
    suggestedTopics: ["Processes vs Threads", "Deadlock Prevention", "Virtual Memory & Paging", "Mutexes & Semaphores"],
  },
  {
    id: "computer-networks",
    title: "Computer Networks",
    category: "Core Computer Science",
    icon: "FiGlobe",
    description: "OSI and TCP/IP models, DNS resolution, TCP three-way handshake, HTTP/1.1 vs HTTP/2/3, and TLS encryption.",
    suggestedTopics: ["TCP 3-Way Handshake", "DNS & HTTP/HTTPS", "OSI Model Layers", "Sockets & WebSockets"],
  },
  {
    id: "software-engineering",
    title: "Software Engineering",
    category: "Core Computer Science",
    icon: "FiCheckCircle",
    description: "SDLC methodologies (Agile, Scrum, Kanban), CI/CD practices, code review standards, and technical debt management.",
    suggestedTopics: ["Agile & Scrum", "CI/CD & DevOps", "Design Reviews", "Refactoring & Technical Debt"],
  },

  // ---------------------------------------------------------------------------
  // Placement Preparation (5 Tracks)
  // ---------------------------------------------------------------------------
  {
    id: "aptitude",
    title: "Aptitude (Quantitative Ability)",
    category: "Placement Preparation",
    icon: "FiTrendingUp",
    description: "Time & work, speed & distance, percentages, ratios, profit & loss, and number system calculations.",
    suggestedTopics: ["Time & Work", "Percentages & Ratios", "Speed, Time & Distance", "Permutations & Probability"],
  },
  {
    id: "logical-reasoning",
    title: "Logical Reasoning",
    category: "Placement Preparation",
    icon: "FiCompass",
    description: "Coding-decoding, blood relations, syllogisms, seating arrangements, and data sufficiency puzzles.",
    suggestedTopics: ["Syllogisms", "Seating Arrangements", "Blood Relations", "Direction & Ranking"],
  },
  {
    id: "verbal-ability",
    title: "Verbal Ability",
    category: "Placement Preparation",
    icon: "FiBookOpen",
    description: "Sentence correction, reading comprehension, idioms & phrases, analogies, and verbal grammar.",
    suggestedTopics: ["Reading Comprehension", "Sentence Correction", "Vocabulary & Synonyms", "Para Jumbles"],
  },
  {
    id: "hr-interview",
    title: "HR Interview",
    category: "Placement Preparation",
    icon: "FiUserCheck",
    description: "Behavioral STAR technique questions, conflict resolution, career aspirations, and cultural alignment.",
    suggestedTopics: ["Tell Me About Yourself", "STAR Behavioral Questions", "Conflict Resolution", "Career Goals in 5 Years"],
  },
  {
    id: "technical-interview",
    title: "Technical Interview",
    category: "Placement Preparation",
    icon: "FiCheckCircle",
    description: "Live coding communication, trade-off defense, whiteboard problem-solving, and resume project grilling.",
    suggestedTopics: ["Live Coding Communication", "Project Architecture Defense", "Boundary Cases & Testing", "Trade-Off Analysis"],
  },
];

export function getRolesByCategory(category = "all") {
  if (!category || category === "all") return QUESTION_BANK_ROLES;
  const config = CATEGORIES.find((c) => c.id === category);
  const targetCategory = config?.categoryName || category;
  return QUESTION_BANK_ROLES.filter(
    (r) => r.category === targetCategory || (r.isCustom && category === "technical")
  );
}

export function searchRoles(query = "", category = "all") {
  let list = getRolesByCategory(category);
  if (!query || !query.trim()) return list;

  const q = query.trim().toLowerCase();
  return list.filter(
    (r) =>
      r.title.toLowerCase().includes(q) ||
      (r.description && r.description.toLowerCase().includes(q)) ||
      (r.suggestedTopics && r.suggestedTopics.some((t) => t.toLowerCase().includes(q)))
  );
}

export function getRoleMetaById(roleId) {
  if (!roleId) return null;
  return QUESTION_BANK_ROLES.find((r) => r.id === roleId) || null;
}

