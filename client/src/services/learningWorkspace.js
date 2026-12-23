import {
  ALL_FLAGSHIP_COURSES,
  BROWSE_TECHNOLOGIES,
  searchCurriculum,
  searchCurriculumGrouped,
  PYTHON_COURSE,
  JAVASCRIPT_COURSE,
  REACT_COURSE,
  SQL_COURSE,
  JAVA_COURSE,
  HTML_CSS_COURSE,
  DSA_COURSE,
  GIT_COURSE,
  RAG_COURSE,
} from "./curriculum/curriculumIndex";
import questionBankService from "./questionBank.service";

export { ALL_FLAGSHIP_COURSES, BROWSE_TECHNOLOGIES, searchCurriculum, searchCurriculumGrouped, RAG_COURSE };

export const LEARNING_CATEGORIES = [
  { id: "ALL", label: "All Topics" },
  { id: "WEB", label: "Web Development" },
  { id: "BACKEND", label: "Backend & APIs" },
  { id: "DATABASES", label: "Databases & Storage" },
  { id: "PROGRAMMING", label: "Programming & DSA" },
  { id: "DEVOPS", label: "Cloud & DevOps" },
  { id: "SYSTEM_DESIGN", label: "System Design" },
];

const SKILL_CATEGORY_MAP = {
  // Web Development
  react: "WEB",
  javascript: "WEB",
  typescript: "WEB",
  html: "WEB",
  css: "WEB",
  vue: "WEB",
  angular: "WEB",
  "next.js": "WEB",
  tailwind: "WEB",
  frontend: "WEB",

  // Backend & APIs
  "node.js": "BACKEND",
  express: "BACKEND",
  python: "BACKEND",
  django: "BACKEND",
  fastapi: "BACKEND",
  flask: "BACKEND",
  java: "BACKEND",
  spring: "BACKEND",
  apis: "BACKEND",
  rest: "BACKEND",
  graphql: "BACKEND",
  microservices: "BACKEND",

  // Databases
  sql: "DATABASES",
  postgresql: "DATABASES",
  mongodb: "DATABASES",
  mysql: "DATABASES",
  redis: "DATABASES",
  database: "DATABASES",

  // Programming & DSA
  "data structures": "PROGRAMMING",
  algorithms: "PROGRAMMING",
  dsa: "PROGRAMMING",
  programming: "PROGRAMMING",
  testing: "PROGRAMMING",
  jest: "PROGRAMMING",
  vitest: "PROGRAMMING",

  // DevOps & Cloud
  git: "DEVOPS",
  docker: "DEVOPS",
  kubernetes: "DEVOPS",
  aws: "DEVOPS",
  cloud: "DEVOPS",
  "ci/cd": "DEVOPS",
  linux: "DEVOPS",

  // System Design
  "system design": "SYSTEM_DESIGN",
  scalability: "SYSTEM_DESIGN",
  caching: "SYSTEM_DESIGN",
  architecture: "SYSTEM_DESIGN",
};

/**
 * Identify category for a given skill name
 */
export function getSkillCategory(skill = "") {
  if (!skill) return "WEB";
  const lower = String(skill).toLowerCase().trim();

  for (const [key, category] of Object.entries(SKILL_CATEGORY_MAP)) {
    if (lower === key || lower.startsWith(`${key} `)) {
      return category;
    }
  }

  if (lower.includes("design") || lower.includes("architect")) return "SYSTEM_DESIGN";
  if (lower.includes("data") || lower.includes("algo")) return "PROGRAMMING";
  if (lower.includes("api") || lower.includes("server") || lower.includes("back")) return "BACKEND";
  if (lower.includes("db") || lower.includes("sql")) return "DATABASES";
  if (lower.includes("devops") || lower.includes("docker") || lower.includes("cloud")) return "DEVOPS";

  return "WEB";
}

/**
 * Derive personalized recommendations connecting Career Intelligence,
 * Skill Gaps, Roadmap, and Interview Evaluations.
 */
export function deriveRecommendations({
  learningPlan = [],
  querySkill = "",
}) {
  const recommendations = [];
  const addedSkills = new Set();

  // Prefer a query skill only when it is present in the existing learning plan.
  if (querySkill && querySkill.trim()) {
    const cleanQuery = querySkill.trim();
    const planMatch = learningPlan.find(
      (p) => p.skill?.toLowerCase() === cleanQuery.toLowerCase()
    );
    if (planMatch) {
      addedSkills.add(cleanQuery.toLowerCase());
      recommendations.push({
        skill: planMatch.skill,
        title: `Build Job-Ready Competence in ${planMatch.skill}`,
        category: getSkillCategory(planMatch.skill),
        level: planMatch.level,
        estimatedHours: planMatch.estimatedHours,
        priority: planMatch.priority,
        tag: "Learning Plan Priority",
        reason: planMatch.goal || "Included in your existing learning plan.",
        topics: planMatch.topics || [],
        requiredBy: planMatch.requiredBy || [],
      });
    }
  }

  // 2. High priority skill gaps from learning plan
  for (const planItem of learningPlan) {
    const lower = (planItem.skill || "").toLowerCase();
    if (addedSkills.has(lower)) continue;

    addedSkills.add(lower);

    let reason = planItem.goal || "";
    if (!reason) reason = "Included in your existing learning plan."

    recommendations.push({
      skill: planItem.skill,
      title: `Build Job-Ready Competence in ${planItem.skill}`,
      category: getSkillCategory(planItem.skill),
      level: planItem.level,
      estimatedHours: planItem.estimatedHours,
      priority: planItem.priority,
      tag: planItem.priority === "HIGH" ? "Core Milestone" : "Recommended Skill",
      reason,
      topics: planItem.topics || [],
      requiredBy: planItem.requiredBy || [],
    });

    if (recommendations.length >= 6) break;
  }

  return recommendations;
}

/**
 * Comprehensive fallback curriculum for core skills when backend AI times out
 */
export const FALLBACK_LESSONS = {
  react: {
    title: "Mastering React: Components, Hooks, and State Management",
    skill: "React",
    level: "Intermediate",
    objective: "Understand React core mental model, state updates, effect lifecycles, and performance optimizations.",
    explanation:
      "React builds user interfaces through a declarative component model. Instead of mutating DOM nodes directly, React maintains a virtual representation in memory. When state updates occur, React computes an optimal diff using its reconciliation algorithm and commits batch mutations to the native browser DOM efficiently.",
    beginnerExplanation:
      "Think of React like a smart blueprint. You describe what the house should look like based on current blueprints (state). When something changes (e.g. repainting a wall), React doesn't demolish the whole house; it checks what changed and updates just that wall quickly.",
    keyConcepts: [
      "Declarative UI: Components describe what the UI should look like for a given state.",
      "Virtual DOM & Reconciliation: Efficient tree diffing batches updates to avoid costly DOM reflows.",
      "useState & immutability: State must never be mutated directly; update via setter functions.",
      "useEffect dependency arrays: Synchronize components with external systems and cleanup timers/listeners.",
      "Custom Hooks: Encapsulate and share reusable stateful logic without duplicating UI code.",
    ],
    examples: [
      {
        title: "Stateful Counter with Clean Hook Pattern",
        explanation:
          "Demonstrates immutable state updates and callback forms to avoid stale closure references.",
        code: `import { useState, useCallback } from 'react';\n\nfunction Counter() {\n  const [count, setCount] = useState(0);\n  const increment = useCallback(() => setCount((prev) => prev + 1), []);\n  return <button onClick={increment}>Count: {count}</button>;\n}`,
      },
      {
        title: "Data Fetching with Cleanup & AbortController",
        explanation:
          "Prevents race conditions and memory leaks when components unmount before async network calls finish.",
        code: `useEffect(() => {\n  const controller = new AbortController();\n  fetch('/api/user', { signal: controller.signal })\n    .then(res => res.json())\n    .then(data => setUser(data))\n    .catch(err => { if (err.name !== 'AbortError') console.error(err); });\n  return () => controller.abort();\n}, [userId]);`,
      },
    ],
    commonMistakes: [
      "Directly mutating state objects or arrays instead of creating new references with the spread operator.",
      "Omitting reactive dependencies from useEffect dependency arrays, leading to stale closures.",
      "Using array indexes as keys in dynamic lists where items can be reordered or removed.",
    ],
    practicalTask: {
      title: "Build a Debounced Live Search Component",
      description:
        "Create a search input component that debounces user keystrokes by 300ms, aborts in-flight fetch requests upon new keystrokes, and displays loading, error, and results states gracefully.",
      expectedOutcome:
        "A modular React component demonstrating custom hooks, cleanup in useEffect, and graceful error handling.",
    },
    practice: [
      {
        question: "How do you prevent unnecessary child component re-renders when parent state changes?",
        difficulty: "medium",
      },
      {
        question: "What is the difference between useMemo and useCallback in React?",
        difficulty: "medium",
      },
      {
        question: "How does React 18 Concurrent Rendering prioritize user interactions over heavy background updates?",
        difficulty: "hard",
      },
    ],
    quiz: [
      {
        question: "Why must React state never be mutated directly?",
        options: [
          "Direct mutation skips shallow equality checks and prevents components from re-rendering",
          "Direct mutation causes a JavaScript syntax error in modern engines",
          "React only allows mutations inside class component constructors",
          "State objects are always frozen by the browser engine",
        ],
        answer: "Direct mutation skips shallow equality checks and prevents components from re-rendering",
        explanation:
          "React compares previous and next state by reference. Mutating the existing object in-place means the reference remains identical, so React skips re-rendering.",
      },
      {
        question: "What happens when an empty dependency array [] is passed to useEffect?",
        options: [
          "The effect executes once after the initial mount, and its cleanup runs on unmount",
          "The effect runs on every single re-render cycle",
          "The effect is disabled and will never execute",
          "The effect runs only when component props change",
        ],
        answer: "The effect executes once after the initial mount, and its cleanup runs on unmount",
        explanation:
          "An empty array tells React that the effect depends on no reactive values from component scope, so it only needs to run once after mount.",
      },
      {
        question: "What is the primary benefit of custom hooks in React?",
        options: [
          "Extracting and reusing stateful business logic across multiple components",
          "Speeding up browser rendering speed by 10x",
          "Allowing hooks to be called conditionally inside if statements",
          "Replacing the need for Redux or any state store entirely",
        ],
        answer: "Extracting and reusing stateful business logic across multiple components",
        explanation:
          "Custom hooks let you package stateful behavior (timers, fetch logic, subscriptions) into standalone functions reusable by any component.",
      },
      {
        question: "Why is using array index as a 'key' prop in dynamic lists considered an anti-pattern?",
        options: [
          "If items are reordered, inserted, or deleted, React can mismatch component state to the wrong DOM nodes",
          "React throws a fatal runtime exception if index is a number",
          "Keys must always be cryptographically secure UUID strings",
          "Array indexes cannot be converted to strings by the reconciler",
        ],
        answer: "If items are reordered, inserted, or deleted, React can mismatch component state to the wrong DOM nodes",
        explanation:
          "React uses keys to identify which items have changed, been added, or removed. When indexes change upon item removal, React preserves incorrect state in surviving elements.",
      },
      {
        question: "Which hook should be used to store a mutable value that does not trigger re-renders when updated?",
        options: [
          "useRef",
          "useState",
          "useMemo",
          "useReducer",
        ],
        answer: "useRef",
        explanation:
          "useRef returns a mutable object whose .current property persists across renders without causing the component to re-render when mutated.",
      },
    ],
  },
  javascript: {
    title: "Modern JavaScript: Asynchronous Patterns, Closures, and Prototypes",
    skill: "JavaScript",
    level: "Intermediate",
    objective: "Master ES6+ syntax, asynchronous event loop mechanics, closures, and modern modular patterns.",
    explanation:
      "JavaScript is a single-threaded, non-blocking, asynchronous concurrent language with a first-class event loop. Functions form closures over lexical scope, allowing functions to retain access to variables in parent scopes even after the parent function has finished executing.",
    beginnerExplanation:
      "Imagine a chef in a kitchen with one stove (single thread). When an order needs 20 minutes in the oven (an async network call), the chef doesn't stand staring at the oven. The chef puts a timer on it (event loop callback) and prepares salads (synchronous code) until the timer rings.",
    keyConcepts: [
      "Event Loop & Concurrency: Microtasks (Promises) execute before Macrotasks (setTimeout, DOM events).",
      "Closures: Functions retain references to variables in their outer lexical scope.",
      "Promises & Async/Await: Clean syntactic abstractions over callback-based asynchronous flows.",
      "Destructuring & Spread: Immutable data manipulation and clean parameter handling.",
      "Module System: ES Modules (import/export) with static dependency analysis.",
    ],
    examples: [
      {
        title: "Creating a Private Counter with Closure",
        explanation: "Encapsulates state completely without public variable pollution.",
        code: `function createCounter() {\n  let count = 0;\n  return {\n    increment: () => ++count,\n    getCount: () => count,\n  };\n}\nconst c = createCounter();\nc.increment();\nconsole.log(c.getCount()); // 1`,
      },
      {
        title: "Sequential vs Parallel Async Execution",
        explanation: "Using Promise.all for high performance parallel asynchronous execution.",
        code: `// Parallel execution (fast)\nconst [user, posts] = await Promise.all([\n  fetchUser(id),\n  fetchPosts(id),\n]);`,
      },
    ],
    commonMistakes: [
      "Awaiting operations sequentially inside a loop when they could be performed concurrently via Promise.all.",
      "Confusing == (coercion comparison) with === (strict value and type equality).",
      "Not handling Promise rejections with try/catch or .catch().",
    ],
    practicalTask: {
      title: "Implement an Asynchronous Retry with Exponential Backoff",
      description:
        "Write a generic retry function that takes an async operation, a maximum attempt count, and a base delay, retrying failed operations with exponential backoff before throwing an error.",
      expectedOutcome:
        "A resilient utility function handling transient network or API failures cleanly.",
    },
    practice: [
      {
        question: "Explain the execution order between Microtasks and Macrotasks in the Node/browser event loop.",
        difficulty: "medium",
      },
      {
        question: "What is the difference between null and undefined in JavaScript?",
        difficulty: "easy",
      },
      {
        question: "How does JavaScript garbage collection determine which memory allocations to clean up?",
        difficulty: "hard",
      },
    ],
    quiz: [
      {
        question: "What is a closure in JavaScript?",
        options: [
          "A function bundled together with references to its surrounding lexical state",
          "A method to close browser tabs programmatically",
          "A syntax error caused by unclosed parentheses",
          "An algorithm that minifies JavaScript code bundles",
        ],
        answer: "A function bundled together with references to its surrounding lexical state",
        explanation:
          "A closure gives an inner function access to an outer function's scope even after the outer function has returned.",
      },
      {
        question: "Which of the following executes first in the event loop queue?",
        options: [
          "Resolved Promise .then() callback (Microtask)",
          "setTimeout with 0ms delay (Macrotask)",
          "setInterval callback (Macrotask)",
          "setImmediate callback (Macrotask in Node.js)",
        ],
        answer: "Resolved Promise .then() callback (Microtask)",
        explanation:
          "Microtasks have higher priority than macrotasks; the microtask queue is completely drained after each synchronous task and before the next macrotask.",
      },
      {
        question: "What does Promise.allSettled() do differently than Promise.all()?",
        options: [
          "It waits for all promises to resolve or reject, never short-circuiting on rejection",
          "It executes promises one by one sequentially",
          "It cancels all pending promises if one fails",
          "It returns only the fastest resolving promise",
        ],
        answer: "It waits for all promises to resolve or reject, never short-circuiting on rejection",
        explanation:
          "Promise.all rejects immediately if any promise rejects. Promise.allSettled waits for all promises to settle and returns an array of status objects.",
      },
      {
        question: "What is the output of typeof null in JavaScript?",
        options: [
          "'object'",
          "'null'",
          "'undefined'",
          "'boolean'",
        ],
        answer: "'object'",
        explanation:
          "This is a legacy bug in JavaScript from its first implementation in 1995, preserved for backward compatibility.",
      },
      {
        question: "How does 'const' behave when assigned to an object?",
        options: [
          "The reference cannot be reassigned, but the object properties can still be modified",
          "The object is deeply frozen and all properties are completely immutable",
          "The object can be reassigned to another object of the same type",
          "It throws an error because const is only for numbers and strings",
        ],
        answer: "The reference cannot be reassigned, but the object properties can still be modified",
        explanation:
          "const prevents variable identifier reassignment. To make properties immutable, Object.freeze() must be called explicitly.",
      },
    ],
  },
  sql: {
    title: "Relational Databases: SQL Queries, Indexing, and ACID Transactions",
    skill: "SQL",
    level: "Intermediate",
    objective: "Master relational schema normalization, advanced JOIN queries, B-Tree index optimization, and transaction isolation.",
    explanation:
      "Structured Query Language (SQL) is the standard declarative language for relational database management systems. Queries describe what data is requested; the database query planner compiles this into an execution tree utilizing table scans, index lookups, and join algorithms.",
    beginnerExplanation:
      "Think of a database like an organized filing cabinet. Rather than flipping through every single folder in the cabinet (full table scan), an index is like an alphabetized tab system on the side that lets you pull out the exact folder in one second.",
    keyConcepts: [
      "Relational Normalization: Reduce data duplication through 1NF, 2NF, and 3NF designs.",
      "JOIN Types: INNER, LEFT, RIGHT, and FULL OUTER joins to combine relational entities.",
      "B-Tree Indexes: Accelerate WHERE filtering, sorting, and foreign key joins at logarithmic O(log N) cost.",
      "Aggregate & Window Functions: Compute group summaries with GROUP BY, HAVING, and OVER().",
      "ACID Properties: Atomicity, Consistency, Isolation, and Durability ensure transaction safety.",
    ],
    examples: [
      {
        title: "Optimized INNER JOIN with Composite Filter",
        explanation: "Fetches user profile details with related active application counts.",
        code: `SELECT u.id, u.name, COUNT(a.id) AS total_apps\nFROM users u\nINNER JOIN applications a ON a.user_id = u.id\nWHERE a.status = 'submitted'\nGROUP BY u.id, u.name\nHAVING COUNT(a.id) > 2;`,
      },
      {
        title: "Safe Banking Transaction with Rollback",
        explanation: "Ensures debit and credit occur atomically or not at all.",
        code: `BEGIN TRANSACTION;\nUPDATE accounts SET balance = balance - 100 WHERE id = 1;\nUPDATE accounts SET balance = balance + 100 WHERE id = 2;\nCOMMIT;`,
      },
    ],
    commonMistakes: [
      "Writing SELECT * in production queries, returning unnecessary columns and breaking covering index optimizations.",
      "Omitting indexes on foreign key columns used in JOIN conditions, resulting in full table scans.",
      "Filtering aggregated values in the WHERE clause instead of the HAVING clause.",
    ],
    practicalTask: {
      title: "Design a High-Throughput Job Application Schema",
      description:
        "Write DDL statements for users, jobs, and applications tables with foreign key constraints, proper data types, and composite indexes to optimize candidate search queries.",
      expectedOutcome:
        "A normalized relational SQL schema with explicit primary and foreign keys and index definitions.",
    },
    practice: [
      {
        question: "What is the difference between WHERE and HAVING in SQL?",
        difficulty: "easy",
      },
      {
        question: "How does a composite index (A, B) differ in lookup efficiency from an index on (B, A)?",
        difficulty: "medium",
      },
      {
        question: "Explain Dirty Reads, Non-repeatable Reads, and Phantom Reads across SQL isolation levels.",
        difficulty: "hard",
      },
    ],
    quiz: [
      {
        question: "What does the ACID 'Atomicity' property guarantee in database transactions?",
        options: [
          "All operations in a transaction succeed completely, or the entire transaction is rolled back",
          "Transactions are executed at atomic clock synchronization speeds",
          "Data is stored in single-atom hardware memory units",
          "Queries can only be executed by one single user at a time",
        ],
        answer: "All operations in a transaction succeed completely, or the entire transaction is rolled back",
        explanation:
          "Atomicity treats a series of database operations as a single indivisible unit: either all statements commit, or none do.",
      },
      {
        question: "What is the primary difference between an INNER JOIN and a LEFT JOIN?",
        options: [
          "LEFT JOIN preserves all rows from the left table even if there are no matches in the right table",
          "INNER JOIN is only used for numerical IDs while LEFT JOIN is for text",
          "LEFT JOIN reverses the order of the columns in the output table",
          "INNER JOIN creates a temporary table in memory whereas LEFT JOIN does not",
        ],
        answer: "LEFT JOIN preserves all rows from the left table even if there are no matches in the right table",
        explanation:
          "INNER JOIN only returns records where matching values exist in both tables; LEFT JOIN returns all rows from the left table with NULLs for unmatched right-table columns.",
      },
      {
        question: "Which index type is the standard default in relational databases like PostgreSQL and MySQL?",
        options: [
          "B-Tree index",
          "Hash index",
          "Bloom filter",
          "Spatial R-Tree",
        ],
        answer: "B-Tree index",
        explanation:
          "B-Trees maintain sorted order and provide efficient O(log N) lookups for exact matches, range queries (<, >), and sorting operations.",
      },
      {
        question: "When should the HAVING clause be used instead of WHERE?",
        options: [
          "When filtering results based on aggregated values like COUNT(), SUM(), or AVG()",
          "When querying tables with more than 1,000,000 rows",
          "When performing string pattern matches with LIKE",
          "When sorting columns in descending order",
        ],
        answer: "When filtering results based on aggregated values like COUNT(), SUM(), or AVG()",
        explanation:
          "WHERE filters individual rows before grouping occurs; HAVING filters grouped rows after aggregation.",
      },
      {
        question: "What is the purpose of database normalization?",
        options: [
          "Eliminating data redundancy and preventing update anomalies",
          "Converting all database strings to lowercase uppercase formats",
          "Encrypting user passwords and sensitive fields",
          "Merging all related tables into a single giant flat table",
        ],
        answer: "Eliminating data redundancy and preventing update anomalies",
        explanation:
          "Normalization organizes database schema to reduce redundant data storage and ensure logical dependencies across tables.",
      },
    ],
  },
};

/**
 * Retrieve a curated offline lesson only when a matching topic template exists.
 */
export function getFallbackLesson(skill = "General", level = "Intermediate") {
  const lower = String(skill).toLowerCase().trim();

  for (const [key, lesson] of Object.entries(FALLBACK_LESSONS)) {
    if (lower === key || lower.startsWith(`${key} `)) {
      return {
        ...lesson,
        sessionId: `fallback-${key}-${Date.now()}`,
        level,
        status: "in_progress",
        progress: 0,
      };
    }
  }

  // Do not invent generic content for an unsupported technology.
  return null;
}

/*
|--------------------------------------------------------------------------
| Structured Courses Curriculum Engine
|--------------------------------------------------------------------------
| Provides authentic Courses, Modules, and Lessons with realistic durations,
| key takeaways, code examples, Quick Check quizzes, and practice/coding bridges.
*/

export const STRUCTURED_COURSES = [
  PYTHON_COURSE,
  JAVASCRIPT_COURSE,
  REACT_COURSE,
  SQL_COURSE,
  JAVA_COURSE,
  HTML_CSS_COURSE,
  DSA_COURSE,
  GIT_COURSE,
  RAG_COURSE,
  {
    id: "course-react-fullstack",
    slug: "course-react-fullstack",
    aliases: ["course-react-fullstack"],
    title: "React for Full Stack Development",
    skill: "React",
    category: "WEB",
    level: "Intermediate",
    estimatedHours: 18,
    description: "Master modern component architecture, hooks, state management, and real-world frontend integration.",
    modules: [
      {
        id: "react-mod-1",
        number: 1,
        title: "React Fundamentals & Architecture",
        description: "Declarative UI modeling, the Virtual DOM, and component composition.",
        lessons: [
          {
            id: "react-m1-l1",
            title: "JSX, Virtual DOM & Declarative UI",
            duration: "15 min",
            objective: "Understand how React transforms declarative JSX into virtual tree diffs committed to the browser DOM.",
            explanation: "React components are pure functions of state and props. Rather than imperatively mutating DOM nodes using document.getElementById, you describe what the UI should look like for a given state. When updates occur, React computes an optimal diff using its reconciliation algorithm and batches native DOM operations efficiently.",
            beginnerExplanation: "Imagine building with smart LEGOs. Instead of tearing down an entire castle when changing one brick's color, you tell React which brick changed, and React swaps only that piece without disrupting the rest of the build.",
            keyConcepts: [
              "Declarative vs Imperative UI modeling",
              "Virtual DOM reconciliation and tree diffing",
              "JSX syntax as syntactic sugar for React.createElement()",
              "Single root node and React Fragment usage",
            ],
            codeExample: {
              title: "Declarative Functional Component",
              explanation: "A simple, reusable card component receiving immutable props.",
              code: `export function SkillBadge({ name, level, verified }) {\n  return (\n    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">\n      <span className="font-semibold text-xs text-slate-800">{name}</span>\n      <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">\n        {level}\n      </span>\n      {verified && <span className="text-emerald-600 text-xs">✓ Verified</span>}\n    </div>\n  );\n}`,
            },
            quickCheck: [
              {
                question: "What is the primary benefit of React's Virtual DOM reconciliation?",
                options: [
                  "It computes minimal diffs in memory to minimize costly native browser DOM reflows",
                  "It converts JavaScript directly into machine assembly bytecode",
                  "It bypasses browser CSS engines entirely",
                  "It stores all application data in browser cookies",
                ],
                answer: "It computes minimal diffs in memory to minimize costly native browser DOM reflows",
                explanation: "Manipulating native browser DOM elements triggers expensive layout and reflow calculations. The Virtual DOM buffers and computes minimal diffs in memory first.",
              },
              {
                question: "What does JSX compile to at build time?",
                options: [
                  "React.createElement() or jsx runtime function calls",
                  "Raw HTML strings concatenated via innerHTML",
                  "Native Web Assembly binaries",
                  "SQL database statements",
                ],
                answer: "React.createElement() or jsx runtime function calls",
                explanation: "Babel or modern bundlers compile JSX syntax into standard JavaScript function calls that instantiate element objects.",
              },
              {
                question: "Why should React components be pure functions with respect to props?",
                options: [
                  "To guarantee predictable re-renders and avoid unexpected side-effects across the tree",
                  "Because the JavaScript engine throws an error if an argument is read twice",
                  "Props can only contain numeric values",
                  "Pure functions automatically execute on the GPU",
                ],
                answer: "To guarantee predictable re-renders and avoid unexpected side-effects across the tree",
                explanation: "Components must treat props as immutable snapshots so that React can reliably schedule and optimize renders without race conditions.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
          {
            id: "react-m1-l2",
            title: "Component Tree & Props Contracts",
            duration: "15 min",
            objective: "Design composable component hierarchies and define clear data contracts with TypeScript and prop destructuring.",
            explanation: "Data in React flows strictly downward via props, while user interactions flow upward via callback functions. By separating container components (data fetching and business logic) from presentational components (pure rendering), you ensure high reusability and testability.",
            beginnerExplanation: "Props are like passing parameters to a function. When a parent component calls a child component, it provides the inputs, and the child renders those inputs cleanly.",
            keyConcepts: [
              "Unidirectional data flow (downward props, upward callbacks)",
              "Destructuring and default prop values",
              "Children prop for flexible layout composition",
              "Separation of presentation and business logic",
            ],
            codeExample: {
              title: "Container & Presentational Pattern",
              explanation: "Parent passes data and handler callbacks to a child component.",
              code: `function LessonList({ lessons, onSelectLesson }) {\n  return (\n    <ul className="space-y-2">\n      {lessons.map((lesson) => (\n        <li key={lesson.id}>\n          <button\n            type="button"\n            onClick={() => onSelectLesson(lesson.id)}\n            className="w-full text-left p-3 rounded-lg hover:bg-slate-100 transition"\n          >\n            {lesson.title}\n          </button>\n        </li>\n      ))}\n    </ul>\n  );\n}`,
            },
            quickCheck: [
              {
                question: "How does data flow between components in a standard React architecture?",
                options: [
                  "Unidirectionally downward from parents to children via props",
                  "Bidirectionally between any arbitrary siblings through global pointers",
                  "Exclusively through browser sessionStorage",
                  "From children to parents automatically via prototype inheritance",
                ],
                answer: "Unidirectionally downward from parents to children via props",
                explanation: "Unidirectional data flow keeps data ownership explicit and makes application state changes traceable.",
              },
              {
                question: "How should a child component inform its parent of a user interaction?",
                options: [
                  "By calling a callback function passed down as a prop by the parent",
                  "By directly modifying the parent component's private fields",
                  "By reloading the web page",
                  "By mutating window.location directly",
                ],
                answer: "By calling a callback function passed down as a prop by the parent",
                explanation: "Passing handler callbacks down via props allows children to trigger state updates in parents without tight coupling.",
              },
            ],
            hasPractice: true,
            hasCoding: false,
            practiceSkill: "React",
          },
        ],
      },
      {
        id: "react-mod-2",
        number: 2,
        title: "State & Interactivity",
        description: "Local state with useState, immutability, and controlled form inputs.",
        lessons: [
          {
            id: "react-m2-l1",
            title: "useState & Immutability Patterns",
            duration: "20 min",
            objective: "Manage local component state correctly using useState setter functions and immutable update patterns.",
            explanation: "State represents data that changes over time and affects component rendering. In React, state must never be modified in-place (e.g. state.count = 5). Instead, pass a new object or value to the setter function. When computing next state from previous state, always use the functional updater form: setCount(prev => prev + 1).",
            beginnerExplanation: "Think of React state like a bank ledger. You don't take an eraser to yesterday's line; you record a new transaction entry. This allows React to detect that something actually changed.",
            keyConcepts: [
              "useState hook initialization and updater functions",
              "Shallow reference equality checks (Object.is)",
              "Functional state updaters: setState(prev => ...)",
              "Immutable array operations: map, filter, spread syntax",
            ],
            codeExample: {
              title: "Immutable Array & Object Updates",
              explanation: "Using spread syntax to safely append to a list and update a property.",
              code: `const [skills, setSkills] = useState(["React", "Node.js"]);\n\nconst addSkill = (newSkill) => {\n  // Correct: creates a brand-new array reference\n  setSkills((prev) => [...prev, newSkill]);\n};\n\nconst removeSkill = (skillToRemove) => {\n  setSkills((prev) => prev.filter((s) => s !== skillToRemove));\n};`,
            },
            quickCheck: [
              {
                question: "Why should you use the functional updater form setCount(prev => prev + 1)?",
                options: [
                  "It ensures updates read the latest queued state even during batched or asynchronous renders",
                  "It runs on a Web Worker background thread",
                  "It prevents JavaScript syntax errors",
                  "It avoids importing React",
                ],
                answer: "It ensures updates read the latest queued state even during batched or asynchronous renders",
                explanation: "When multiple state updates are batched together, passing an updater callback guarantees you are working with the most recent snapshot.",
              },
              {
                question: "What happens if you mutate state directly, e.g., `state.todos.push(newTodo)`?",
                options: [
                  "React's shallow equality check sees the same object reference and may not trigger a re-render",
                  "The browser crashes with a memory leak",
                  "The component re-renders twice automatically",
                  "A modal popup opens with an alert",
                ],
                answer: "React's shallow equality check sees the same object reference and may not trigger a re-render",
                explanation: "React relies on reference equality checks (prev !== next). Mutating an object leaves its memory reference unchanged, so React assumes nothing needs updating.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
          {
            id: "react-m2-l2",
            title: "Event Handlers & Form State Control",
            duration: "15 min",
            objective: "Build controlled inputs, handle synthetic events, and manage multi-field forms with validation.",
            explanation: "Controlled components tie their input value directly to React state. Every keystroke triggers onChange, updating state and driving the rendered input value. SyntheticEvents normalize cross-browser event handling across all desktop and mobile browsers.",
            beginnerExplanation: "With a controlled input, React is the single source of truth. The input doesn't just store its own text; React tells it what to display on every keystroke.",
            keyConcepts: [
              "Controlled vs uncontrolled inputs",
              "SyntheticEvent normalization (e.preventDefault(), e.stopPropagation())",
              "Handling multi-field form state with a single handler",
              "Form submission and inline validation states",
            ],
            codeExample: {
              title: "Controlled Form Input",
              explanation: "Controlled text input with immediate validation.",
              code: `function SearchBar({ onSearch }) {\n  const [query, setQuery] = useState("");\n\n  const handleSubmit = (e) => {\n    e.preventDefault();\n    if (query.trim()) onSearch(query.trim());\n  };\n\n  return (\n    <form onSubmit={handleSubmit} className="flex gap-2">\n      <input\n        type="text"\n        value={query}\n        onChange={(e) => setQuery(e.target.value)}\n        placeholder="Search learning topics..."\n        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"\n      />\n      <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">\n        Search\n      </button>\n    </form>\n  );\n}`,
            },
            quickCheck: [
              {
                question: "What defines a 'controlled component' in React?",
                options: [
                  "An input element whose value is driven by React state via value and onChange props",
                  "A component wrapped inside an Error Boundary",
                  "An input that only accepts numbers",
                  "A component managed by Redux exclusively",
                ],
                answer: "An input element whose value is driven by React state via value and onChange props",
                explanation: "Controlled inputs store their state in React, allowing the component to validate, format, or transform input data on every keystroke.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
        ],
      },
      {
        id: "react-mod-3",
        number: 3,
        title: "Lifecycle & Side Effects",
        description: "useEffect, dependencies, cleanup functions, and AbortController.",
        lessons: [
          {
            id: "react-m3-l1",
            title: "useEffect & External Synchronization",
            duration: "20 min",
            objective: "Synchronize components with external systems, APIs, timers, and browser events without infinite loops.",
            explanation: "useEffect is an escape hatch from the pure rendering model to synchronize your component with external systems. It runs after the browser paints the screen. Passing an empty dependency array [] runs the effect once on mount. Omitting the array runs it on every render (often causing infinite loops). Specifying dependencies [id] runs it only when those values change.",
            beginnerExplanation: "Effects are like setting an alarm or calling someone after you finish moving into an apartment. You finish rendering first, and then you perform external tasks like fetching data.",
            keyConcepts: [
              "Synchronizing with external systems vs calculating rendering state",
              "The dependency array and reference equality pitfalls",
              "Avoiding state updates inside effects without guards",
              "Strict Mode double-invocation in development",
            ],
            codeExample: {
              title: "Data Fetching with useEffect",
              explanation: "Fetching course data whenever activeCourseId changes.",
              code: `useEffect(() => {\n  let isMounted = true;\n  async function loadData() {\n    const data = await api.getCourse(courseId);\n    if (isMounted) setCourse(data);\n  }\n  loadData();\n  return () => { isMounted = false; };\n}, [courseId]);`,
            },
            quickCheck: [
              {
                question: "What causes an infinite loop in a component using useEffect?",
                options: [
                  "Updating state inside an effect without specifying dependencies or including that state in the dependency array",
                  "Using async/await inside a helper function",
                  "Rendering more than 3 elements",
                  "Importing React from 'react'",
                ],
                answer: "Updating state inside an effect without specifying dependencies or including that state in the dependency array",
                explanation: "If an effect sets state on every run and has no dependencies, every render triggers the effect, which sets state, triggering another render indefinitely.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
          {
            id: "react-m3-l2",
            title: "Cleanup Functions & AbortController",
            duration: "15 min",
            objective: "Prevent memory leaks, stale network responses, and zombie event listeners using effect cleanup functions.",
            explanation: "When an effect subscribes to an event stream, starts a timer, or fires an HTTP request, it must return a cleanup function. React invokes this cleanup function before re-running the effect and when the component unmounts. Using AbortController cancels pending fetch requests if the user navigates away before the network responds.",
            beginnerExplanation: "If you turn on a faucet (start a timer), you need to turn it off before leaving the house. The cleanup function is your safety check that turns off the water.",
            keyConcepts: [
              "The effect return function contract",
              "AbortController signal and fetch cancellation",
              "Cleaning up window event listeners and setInterval timers",
              "Preventing race conditions where older requests overwrite newer requests",
            ],
            codeExample: {
              title: "AbortController Network Cancellation",
              explanation: "Canceling an inflight fetch request when the query changes.",
              code: `useEffect(() => {\n  const controller = new AbortController();\n  fetch(\`/api/search?q=\${query}\`, { signal: controller.signal })\n    .then((res) => res.json())\n    .then((data) => setResults(data))\n    .catch((err) => {\n      if (err.name !== 'AbortError') console.error(err);\n    });\n  return () => controller.abort();\n}, [query]);`,
            },
            quickCheck: [
              {
                question: "When does React execute the cleanup function returned by useEffect?",
                options: [
                  "Before the effect re-runs on a dependency change and when the component unmounts",
                  "Only when the browser tab is closed",
                  "Before the initial render paints",
                  "Only when an unhandled error is thrown",
                ],
                answer: "Before the effect re-runs on a dependency change and when the component unmounts",
                explanation: "React runs cleanup functions to tear down the previous effect's resources before applying new ones, and guarantees cleanup when unmounting.",
              },
            ],
            hasPractice: true,
            hasCoding: false,
            practiceSkill: "React",
          },
        ],
      },
      {
        id: "react-mod-4",
        number: 4,
        title: "Custom Hooks & Logic Reusability",
        description: "Encapsulating stateful workflows and memoizing performance.",
        lessons: [
          {
            id: "react-m4-l1",
            title: "Abstracting Stateful Logic into Custom Hooks",
            duration: "20 min",
            objective: "Extract reusable business logic into custom hooks following the Rules of Hooks.",
            explanation: "Custom hooks are JavaScript functions whose names start with 'use' that call other React hooks. They allow you to share stateful logic (like form handling, window dimensions, API fetching, or debouncing) across multiple components without duplicating boilerplate code or introducing higher-order component nesting.",
            beginnerExplanation: "Custom hooks are like creating your own power tools. You combine basic tools (useState, useEffect) into a single tool (useWindowSize) that any room in your house can plug in and use.",
            keyConcepts: [
              "Rules of Hooks: only call at top level and from React functions",
              "Naming convention starting with 'use'",
              "Sharing stateful logic, not sharing state instances",
              "Returning tuples vs objects from custom hooks",
            ],
            codeExample: {
              title: "useDebounce Custom Hook",
              explanation: "Delays updating a search value until the user stops typing.",
              code: `function useDebounce(value, delayMs = 300) {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const timer = setTimeout(() => setDebounced(value), delayMs);\n    return () => clearTimeout(timer);\n  }, [value, delayMs]);\n  return debounced;\n}`,
            },
            quickCheck: [
              {
                question: "Do two components using the exact same custom hook share the same state instance?",
                options: [
                  "No, each component gets its own independent, isolated state instance",
                  "Yes, custom hooks behave as global singletons",
                  "Yes, but only in production builds",
                  "Only if they have the same CSS class",
                ],
                answer: "No, each component gets its own independent, isolated state instance",
                explanation: "Custom hooks reuse stateful logic and behavior, but each component call initializes an independent set of state variables.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
          {
            id: "react-m4-l2",
            title: "Memoization: useMemo & useCallback",
            duration: "20 min",
            objective: "Profile renders and apply useMemo and useCallback strategically to avoid expensive recalculations.",
            explanation: "useMemo caches the result of an expensive calculation between renders, recomputing only when dependencies change. useCallback caches a function definition between renders, preserving referential equality so child components wrapped in React.memo don't re-render needlessly.",
            beginnerExplanation: "If you have a complex math problem whose inputs haven't changed, useMemo is writing down the answer on a sticky note so you don't have to recalculate it every time someone asks.",
            keyConcepts: [
              "Referential equality of functions and objects across renders",
              "useMemo for expensive computation vs overhead cost",
              "useCallback for stable handler callbacks passed to memoized children",
              "Profiling with React Developer Tools Profiler before memoizing",
            ],
            codeExample: {
              title: "useMemo & useCallback Example",
              explanation: "Caching filtered problem items and a stable selection handler.",
              code: `const filteredProblems = useMemo(() => {\n  return problems.filter((p) => p.difficulty === selectedDifficulty);\n}, [problems, selectedDifficulty]);\n\nconst handleSelect = useCallback((problemId) => {\n  navigate(\`/coding?problem=\${problemId}\`);\n}, [navigate]);`,
            },
            quickCheck: [
              {
                question: "When should useCallback be prioritized?",
                options: [
                  "When passing callbacks to optimized child components that rely on reference equality to prevent re-renders",
                  "On every single function declaration without exception",
                  "Only when making HTTP GET requests",
                  "To replace async/await keywords",
                ],
                answer: "When passing callbacks to optimized child components that rely on reference equality to prevent re-renders",
                explanation: "useCallback preserves the function's memory reference across renders so that children wrapped in React.memo can skip re-rendering.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
        ],
      },
      {
        id: "react-mod-5",
        number: 5,
        title: "Context & Global State",
        description: "Context API, compound components, and reducer state machines.",
        lessons: [
          {
            id: "react-m5-l1",
            title: "Context API & Avoiding Prop Drilling",
            duration: "20 min",
            objective: "Broadcast shared state like authentication and theme across deep component trees without manual prop drilling.",
            explanation: "React Context provides a way to pass data through the component tree without having to pass props down manually at every level. Create a context with createContext(), provide it at the top of the tree with Context.Provider, and consume it in child components with useContext().",
            beginnerExplanation: "Prop drilling is like playing telephone through 10 people to tell person 10 the Wi-Fi password. Context is like broadcasting the Wi-Fi password over a loudspeaker so anyone who needs it can hear it directly.",
            keyConcepts: [
              "createContext and Provider component architecture",
              "useContext consumer hook",
              "Splitting data and dispatch contexts to prevent unnecessary re-renders",
              "When to use Context vs local component state",
            ],
            codeExample: {
              title: "Theme Context Provider Pattern",
              explanation: "Encapsulating context provider and custom consumer hook.",
              code: `const ThemeContext = createContext(null);\n\nexport function ThemeProvider({ children }) {\n  const [theme, setTheme] = useState("light");\n  return (\n    <ThemeContext.Provider value={{ theme, setTheme }}>\n      {children}\n    </ThemeContext.Provider>\n  );\n}\n\nexport const useTheme = () => useContext(ThemeContext);`,
            },
            quickCheck: [
              {
                question: "What happens to components that consume a context when the Provider value changes?",
                options: [
                  "All consumers re-render automatically with the new context value",
                  "Only the top-level parent re-renders",
                  "The browser throws an exception",
                  "The web page refreshes from the server",
                ],
                answer: "All consumers re-render automatically with the new context value",
                explanation: "Every component that calls useContext(MyContext) will re-render whenever the Provider value reference updates.",
              },
            ],
            hasPractice: true,
            hasCoding: false,
            practiceSkill: "React",
          },
        ],
      },
      {
        id: "react-mod-6",
        number: 6,
        title: "Production Capstone Project",
        description: "Architecting a production-ready real-time dashboard application.",
        lessons: [
          {
            id: "react-m6-l1",
            title: "Real-Time Dashboard Architecture",
            duration: "30 min",
            objective: "Synthesize components, hooks, error boundaries, and state management into a cohesive production dashboard.",
            explanation: "In this capstone lesson, you consolidate your React mastery. You design a production dashboard with clean component hierarchy, optimistic UI updates, error boundaries to isolate failures, and accessible keyboard navigation.",
            beginnerExplanation: "Now you combine all your tools—props, state, effects, hooks, and context—to build a complete, sturdy house from the ground up.",
            keyConcepts: [
              "Component hierarchy and file modularity",
              "Error boundaries for fault isolation",
              "Responsive design with Tailwind CSS",
              "Testing with Vitest and React Testing Library",
            ],
            codeExample: {
              title: "Dashboard Overview Architecture",
              explanation: "Composing modules into a robust dashboard layout.",
              code: `export function CareerDashboard() {\n  const { user } = useAuth();\n  const { progress } = useLearning();\n  return (\n    <main className="max-w-7xl mx-auto p-6 space-y-6">\n      <Header user={user} />\n      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">\n        <StatsCard metric={progress.overallProgress} />\n        <ActiveCourseCard />\n        <UpcomingDeadlines />\n      </div>\n    </main>\n  );\n}`,
            },
            quickCheck: [
              {
                question: "What is the primary role of a React Error Boundary?",
                options: [
                  "Catch JavaScript errors anywhere in their child component tree, log them, and display a fallback UI instead of crashing the app",
                  "Validate user passwords before submitting",
                  "Speed up database queries",
                  "Encrypt local storage items",
                ],
                answer: "Catch JavaScript errors anywhere in their child component tree, log them, and display a fallback UI instead of crashing the app",
                explanation: "Error Boundaries catch unhandled exceptions during rendering or lifecycles in child components, preventing the whole screen from going blank.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "React",
            codingTopic: "javascript",
          },
        ],
      },
    ],
  },
  {
    id: "course-nodejs-backend",
    title: "Node.js & Backend Architecture",
    skill: "Node.js",
    category: "BACKEND",
    level: "Intermediate",
    estimatedHours: 16,
    description: "Build scalable, production-grade microservices, REST APIs, and asynchronous event-driven backends.",
    modules: [
      {
        id: "node-mod-1",
        number: 1,
        title: "Node.js Runtime & Event Loop",
        description: "Asynchronous I/O, Libuv event loop, streams, and buffers.",
        lessons: [
          {
            id: "node-m1-l1",
            title: "Asynchronous Architecture & Libuv Event Loop",
            duration: "20 min",
            objective: "Understand how single-threaded JavaScript handles non-blocking high-throughput concurrency via the Libuv event loop.",
            explanation: "Node.js runs JavaScript on a single thread using Google Chrome's V8 engine combined with the C library Libuv. The Libuv event loop manages asynchronous I/O tasks across distinct phases: timers, pending callbacks, poll (I/O), check (setImmediate), and close callbacks. Microtasks (process.nextTick and Promise callbacks) execute immediately after the current operation finishes.",
            beginnerExplanation: "Think of Node.js like an efficient restaurant waiter. Instead of standing in the kitchen waiting for food to cook, the waiter takes orders from 20 tables and delivers dishes as soon as the kitchen dings the bell.",
            keyConcepts: [
              "Single-threaded execution vs multi-threaded I/O threadpool",
              "Event loop phases: Timers, Poll, Check, Close",
              "Microtask queue priority: process.nextTick and resolved Promises",
              "Non-blocking I/O vs CPU-bound thread blocking pitfalls",
            ],
            codeExample: {
              title: "Non-blocking Asynchronous File I/O",
              explanation: "Reading files asynchronously without blocking the main event loop.",
              code: `const fs = require('fs').promises;\n\nasync function loadConfiguration(filepath) {\n  try {\n    const raw = await fs.readFile(filepath, 'utf8');\n    return JSON.parse(raw);\n  } catch (err) {\n    console.error('Failed to read config non-blockingly:', err.message);\n    throw err;\n  }\n}`,
            },
            quickCheck: [
              {
                question: "Why is running a CPU-intensive synchronous task (like calculating 100 million hashes) problematic in Node.js?",
                options: [
                  "It blocks the single main thread, freezing all incoming HTTP requests and I/O handling for other users",
                  "It automatically terminates the operating system",
                  "Node.js does not support mathematical operations",
                  "It crashes the network router",
                ],
                answer: "It blocks the single main thread, freezing all incoming HTTP requests and I/O handling for other users",
                explanation: "Because JavaScript executes on a single main thread, long-running CPU calculations prevent the event loop from servicing any other concurrent connections.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "Node.js",
            codingTopic: "javascript",
          },
        ],
      },
      {
        id: "node-mod-2",
        number: 2,
        title: "RESTful API Engineering & Security",
        description: "Express middleware pipelines, validation, and JWT security.",
        lessons: [
          {
            id: "node-m2-l1",
            title: "Express Middleware Pipeline & Error Handling",
            duration: "20 min",
            objective: "Architect robust middleware chains for authentication, rate limiting, and centralized error handling.",
            explanation: "Express applications are essentially stacks of middleware functions that execute sequentially. Each middleware receives (req, res, next) and can inspect the request, modify it, send a response, or pass control to next(). Centralized 4-argument error-handling middleware (err, req, res, next) ensures unhandled errors return clean, standardized JSON responses without leaking stack traces in production.",
            beginnerExplanation: "Middleware is like an assembly line with security checkpoints. Every request passes through guards who check tickets (auth), scan bags (rate limiting), and guide you to the right door.",
            keyConcepts: [
              "Request/Response lifecycle and next() propagation",
              "Centralized 4-argument error-handling middleware",
              "Rate limiting, Helmet security headers, and CORS configuration",
              "Request logging and distributed correlation IDs",
            ],
            codeExample: {
              title: "Global Express Error Handler",
              explanation: "Catching synchronous and asynchronous errors cleanly.",
              code: `app.use((err, req, res, next) => {\n  const status = err.statusCode || 500;\n  const message = err.message || 'Internal server error';\n  console.error('[API Error]:', err.stack);\n  res.status(status).json({\n    success: false,\n    message,\n    requestId: req.id,\n  });\n});`,
            },
            quickCheck: [
              {
                question: "How does Express identify an error-handling middleware function?",
                options: [
                  "By taking exactly 4 parameters: (err, req, res, next)",
                  "By declaring the function with the async keyword",
                  "By prefixing the function name with 'error'",
                  "By registering it before all other routes",
                ],
                answer: "By taking exactly 4 parameters: (err, req, res, next)",
                explanation: "Express checks function.length === 4 to distinguish error handlers from standard 3-parameter middleware.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "Node.js",
            codingTopic: "javascript",
          },
        ],
      },
    ],
  },
  {
    id: "course-sql-database",
    title: "SQL & Relational Database Design",
    skill: "SQL",
    category: "DATABASES",
    level: "Intermediate",
    estimatedHours: 14,
    description: "Design normalized schemas, master complex multi-table joins, and optimize query indexing.",
    modules: [
      {
        id: "sql-mod-1",
        number: 1,
        title: "Relational Modeling & Schema Design",
        description: "Primary keys, foreign keys, constraints, and 1NF through 3NF normalization.",
        lessons: [
          {
            id: "sql-m1-l1",
            title: "Entities, Constraints & Normalization (1NF to 3NF)",
            duration: "20 min",
            objective: "Structure normalized database schemas that eliminate data redundancy and preserve integrity.",
            explanation: "Relational modeling organizes business entities into tables connected by foreign key relationships. Normalization minimizes redundancy: 1NF ensures atomic values and unique records; 2NF removes partial key dependencies; 3NF removes transitive dependencies (non-key columns depending on other non-key columns).",
            beginnerExplanation: "Normalization is like organizing your closet so every item has one specific place. If a user changes their address, you update it in one table rather than finding 50 copies of it scattered everywhere.",
            keyConcepts: [
              "Primary Key (PK) and Foreign Key (FK) constraints",
              "CASCADE vs SET NULL referential actions",
              "1NF, 2NF, and 3NF normalization rules",
              "Trade-offs between normalization and read denormalization",
            ],
            codeExample: {
              title: "Normalized Relational Schema",
              explanation: "Creating tables with primary and foreign key constraints.",
              code: `CREATE TABLE users (\n  id SERIAL PRIMARY KEY,\n  email VARCHAR(255) UNIQUE NOT NULL,\n  full_name VARCHAR(100) NOT NULL,\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);\n\nCREATE TABLE course_progress (\n  id SERIAL PRIMARY KEY,\n  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  course_id VARCHAR(50) NOT NULL,\n  completed_lessons INT DEFAULT 0,\n  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);`,
            },
            quickCheck: [
              {
                question: "What does the ON DELETE CASCADE constraint do on a foreign key?",
                options: [
                  "Automatically deletes child records when the referenced parent record is deleted",
                  "Prevents the parent record from ever being deleted",
                  "Sends an email notification to the administrator",
                  "Converts all child columns to NULL values",
                ],
                answer: "Automatically deletes child records when the referenced parent record is deleted",
                explanation: "ON DELETE CASCADE ensures referential integrity by automatically removing child records whose foreign key references a deleted parent row.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "SQL",
            codingTopic: "sql",
          },
        ],
      },
      {
        id: "sql-mod-2",
        number: 2,
        title: "Complex Queries & Joins",
        description: "Multi-table joins, subqueries, aggregation, and window functions.",
        lessons: [
          {
            id: "sql-m2-l1",
            title: "INNER, LEFT & FULL OUTER JOINs with Aggregations",
            duration: "25 min",
            objective: "Query and aggregate data across relational tables using accurate join strategies.",
            explanation: "INNER JOIN returns rows where matching keys exist in both tables. LEFT JOIN returns all rows from the left table and matched rows from the right table (filling NULLs when no match exists). Pairing JOINs with GROUP BY and aggregate functions (COUNT, SUM, AVG) enables complex business intelligence reporting.",
            beginnerExplanation: "Think of an INNER JOIN like comparing two class rosters to see who is enrolled in both math and science. A LEFT JOIN shows everyone in math, along with their science grade if they happen to take both.",
            keyConcepts: [
              "INNER JOIN vs LEFT JOIN vs FULL OUTER JOIN semantics",
              "Handling NULLs with COALESCE()",
              "GROUP BY with COUNT(DISTINCT column) and HAVING filters",
              "Filtering join conditions in ON vs WHERE clauses",
            ],
            codeExample: {
              title: "Multi-Table Aggregation Query",
              explanation: "Calculating average score and completed courses per user.",
              code: `SELECT\n  u.id,\n  u.full_name,\n  COUNT(DISTINCT cp.course_id) AS enrolled_courses,\n  COALESCE(AVG(cp.completed_lessons), 0) AS avg_completed\nFROM users u\nLEFT JOIN course_progress cp ON u.id = cp.user_id\nGROUP BY u.id, u.full_name\nHAVING COUNT(cp.course_id) > 0\nORDER BY avg_completed DESC;`,
            },
            quickCheck: [
              {
                question: "What is the difference between WHERE and HAVING in an aggregated SQL query?",
                options: [
                  "WHERE filters individual rows before grouping; HAVING filters grouped rows after aggregation",
                  "WHERE only works with numbers; HAVING only works with strings",
                  "They are 100% interchangeable synonyms",
                  "HAVING is only valid in SQLite",
                ],
                answer: "WHERE filters individual rows before grouping; HAVING filters grouped rows after aggregation",
                explanation: "WHERE eliminates rows prior to the GROUP BY stage. HAVING evaluates conditions on aggregate calculations (like COUNT or AVG) after groups are formed.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "SQL",
            codingTopic: "sql",
          },
        ],
      },
    ],
  },
  {
    id: "course-python-developers",
    title: "Python for Software Developers",
    skill: "Python",
    category: "PROGRAMMING",
    level: "Intermediate",
    estimatedHours: 14,
    description: "Write idiomatic Python, master OOP and generators, and build robust backend services.",
    modules: [
      {
        id: "py-mod-1",
        number: 1,
        title: "Idiomatic Python & Core Syntax",
        description: "Comprehensions, unpacking, generators, and memory efficiency.",
        lessons: [
          {
            id: "py-m1-l1",
            title: "List Comprehensions & Generator Expressions",
            duration: "20 min",
            objective: "Leverage generators and comprehensions for readable, memory-efficient data processing.",
            explanation: "List comprehensions provide a concise way to create lists from iterables. However, when streaming massive datasets, loading an entire list into memory can cause Out-Of-Memory errors. Generator expressions and generator functions (using the yield keyword) produce items lazily on demand, maintaining constant memory overhead O(1).",
            beginnerExplanation: "A list comprehension is like buying a whole box of apples and putting them all on your counter. A generator is like an apple tree that gives you one apple whenever you reach for it.",
            keyConcepts: [
              "List, dict, and set comprehensions",
              "Generator expressions vs lists: memory implications",
              "The yield keyword and the iterator protocol (__iter__, __next__)",
              "Built-in itertools utilities (chain, islice, groupby)",
            ],
            codeExample: {
              title: "Streaming File Lines with a Generator",
              explanation: "Processing gigabyte files with constant memory footprint.",
              code: `def stream_log_errors(filepath):\n    with open(filepath, 'r', encoding='utf-8') as file:\n        for line in file:\n            if 'ERROR' in line:\n                yield line.strip()\n\n# Memory-efficient consumer\nfor error_entry in stream_log_errors('/var/log/app.log'):\n    process_error(error_entry)`,
            },
            quickCheck: [
              {
                question: "What is the primary architectural advantage of a generator over a list in Python?",
                options: [
                  "Generators evaluate items lazily on demand, consuming minimal memory regardless of dataset size",
                  "Generators automatically execute in C++",
                  "Generators allow modifying immutable tuples",
                  "Generators bypass the Global Interpreter Lock (GIL)",
                ],
                answer: "Generators evaluate items lazily on demand, consuming minimal memory regardless of dataset size",
                explanation: "Because generators produce values on the fly with yield, they do not allocate large arrays in RAM.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "Python",
            codingTopic: "python",
          },
        ],
      },
    ],
  },
  {
    id: "course-git-collaboration",
    title: "Git & GitHub Collaboration",
    skill: "Git",
    category: "DEVOPS",
    level: "Beginner",
    estimatedHours: 8,
    description: "Master branch workflows, rebasing, pull requests, and multi-developer conflict resolution.",
    modules: [
      {
        id: "git-mod-1",
        number: 1,
        title: "Version Control Core Concepts",
        description: "The Three Trees, atomic commits, and branching workflows.",
        lessons: [
          {
            id: "git-m1-l1",
            title: "Working Directory, Staging & Atomic Commits",
            duration: "15 min",
            objective: "Understand Git internal architecture: blobs, trees, commits, and the staging index.",
            explanation: "Git tracks snapshots of a project rather than incremental file deltas. It operates across three primary states: the Working Directory (your local files on disk), the Staging Area / Index (prepared snapshots waiting to be committed), and the Git Directory / Repository (the immutable commit history). Making atomic commits means each commit addresses one logical change with a descriptive message.",
            beginnerExplanation: "Think of your files as a photo shoot. The working directory is your studio. The staging area is posing the subjects in front of the camera. The commit is pressing the shutter button to take an immutable snapshot.",
            keyConcepts: [
              "Working Directory vs Staging Area vs Commit History",
              "git add -p (interactive staging of hunks)",
              "Atomic commits and Conventional Commit specifications",
              "Inspecting changes with git diff and git status",
            ],
            codeExample: {
              title: "Staging and Committing Atomic Changes",
              explanation: "Standard command line workflow for clean commit hygiene.",
              code: `# Stage only specific files\ngit add src/components/LearningHub.jsx\n\n# Commit with conventional message\ngit commit -m "feat(learning): redesign course navigation and lesson room"\n\n# View concise commit history\ngit log --oneline -n 5`,
            },
            quickCheck: [
              {
                question: "What is the purpose of the Git Staging Area (Index)?",
                options: [
                  "To carefully prepare and curate which specific changes will be included in the next commit",
                  "To upload files directly to GitHub without creating a commit",
                  "To delete untracked files automatically",
                  "To compress images before compilation",
                ],
                answer: "To carefully prepare and curate which specific changes will be included in the next commit",
                explanation: "The staging area allows developers to assemble atomic, meaningful commits rather than dumping all modified files into one commit.",
              },
            ],
            hasPractice: true,
            hasCoding: false,
            practiceSkill: "Git",
          },
        ],
      },
    ],
  },
  {
    id: "course-typescript-fundamentals",
    title: "TypeScript Fundamentals & Clean Code",
    skill: "TypeScript",
    category: "WEB",
    level: "Intermediate",
    estimatedHours: 12,
    description: "Level up from JavaScript to type-safe systems with interfaces, generics, and narrowing.",
    modules: [
      {
        id: "ts-mod-1",
        number: 1,
        title: "Type System Core & Interfaces",
        description: "Static type inference, unions, and interface modeling.",
        lessons: [
          {
            id: "ts-m1-l1",
            title: "Type Annotations, Interfaces & Discriminated Unions",
            duration: "20 min",
            objective: "Model domain entities accurately using TypeScript interfaces and discriminated union patterns.",
            explanation: "TypeScript extends JavaScript by adding static type definitions. Interfaces define the shape of objects. Discriminated unions (tagged unions) provide type-safe state modeling where an explicit literal tag (e.g. status: 'loading' | 'success' | 'error') allows the compiler to narrow property access within control flow statements without unsafe type assertions.",
            beginnerExplanation: "TypeScript is like having a spell-checker and blueprint inspector that looks over your code as you write it, pointing out typos and missing pieces before you run it.",
            keyConcepts: [
              "Structural typing (duck typing) in TypeScript",
              "Interfaces vs Type Aliases",
              "Discriminated unions for modeling state machines",
              "Strict null checks and avoiding 'any'",
            ],
            codeExample: {
              title: "Discriminated Union State Pattern",
              explanation: "Type-safe async state representation.",
              code: `type AsyncState<T> =\n  | { status: 'idle' }\n  | { status: 'loading' }\n  | { status: 'success'; data: T }\n  | { status: 'error'; error: string };\n\nfunction renderState(state: AsyncState<string[]>) {\n  switch (state.status) {\n    case 'loading': return 'Loading...';\n    case 'error': return \`Error: \${state.error}\`;\n    case 'success': return \`Items: \${state.data.join(', ')}\`;\n    case 'idle': return 'Click to load';\n  }\n}`,
            },
            quickCheck: [
              {
                question: "What makes a union type a 'discriminated union'?",
                options: [
                  "A shared literal property (like 'status' or 'kind') present on every variant in the union",
                  "Using the 'any' keyword",
                  "Writing the type in an external .d.ts file",
                  "Compiling with Babel instead of tsc",
                ],
                answer: "A shared literal property (like 'status' or 'kind') present on every variant in the union",
                explanation: "The shared literal property acts as a discriminant tag that TypeScript inspects to automatically narrow the type within switch or if statements.",
              },
            ],
            hasPractice: true,
            hasCoding: true,
            practiceSkill: "TypeScript",
            codingTopic: "javascript",
          },
        ],
      },
    ],
  },
  {
    id: "course-docker-containerization",
    title: "Docker & Containerization",
    skill: "Docker",
    category: "DEVOPS",
    level: "Intermediate",
    estimatedHours: 10,
    description: "Containerize modern applications with multi-stage Dockerfiles and docker-compose.",
    modules: [
      {
        id: "docker-mod-1",
        number: 1,
        title: "Containers & Production Dockerfiles",
        description: "Images, containers, multi-stage builds, and non-root security.",
        lessons: [
          {
            id: "docker-m1-l1",
            title: "Container Fundamentals & Multi-Stage Builds",
            duration: "20 min",
            objective: "Package applications into minimal, secure container images using multi-stage Dockerfiles.",
            explanation: "Containers package application code, runtime, system tools, and dependencies into isolated user-space environments sharing the host OS kernel. Multi-stage Docker builds separate the build environment (compilers, npm build, TypeScript) from the production runtime image, resulting in lean 50MB images with minimal vulnerability attack surface.",
            beginnerExplanation: "A container is like a pre-packaged shipping box with everything your app needs to run. You don't have to worry if the server has Node 20 or Python installed; the container brings its own environment.",
            keyConcepts: [
              "Containers vs Virtual Machines (kernel sharing vs hypervisor)",
              "Multi-stage Dockerfiles to minimize production image size",
              "Layer caching: ordering COPY and RUN statements",
              "Running as a non-privileged user for container security",
            ],
            codeExample: {
              title: "Multi-Stage Node.js Dockerfile",
              explanation: "Lean production build stripping build dependencies.",
              code: `# Stage 1: Build\nFROM node:20-alpine AS builder\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\n# Stage 2: Production Runner\nFROM node:20-alpine AS runner\nWORKDIR /app\nENV NODE_ENV=production\nCOPY package*.json ./\nRUN npm ci --only=production\nCOPY --from=builder /app/dist ./dist\nUSER node\nEXPOSE 5000\nCMD ["node", "dist/index.js"]`,
            },
            quickCheck: [
              {
                question: "What is the primary benefit of multi-stage Docker builds?",
                options: [
                  "They exclude heavy build tools and compilers from the final production image, resulting in smaller, more secure containers",
                  "They allow running Windows containers on macOS",
                  "They eliminate the need for Docker Compose",
                  "They automatically provision AWS EC2 servers",
                ],
                answer: "They exclude heavy build tools and compilers from the final production image, resulting in smaller, more secure containers",
                explanation: "Only the artifacts copied in the final stage are included in the output image, stripping devDependencies, source maps, and compilers.",
              },
            ],
            hasPractice: true,
            hasCoding: false,
            practiceSkill: "Docker",
          },
        ],
      },
    ],
  },
];

export const LEARNING_PATHS = [
  {
    id: "path-full-stack",
    title: "Full Stack Developer",
    description: "Master modern frontend and backend development with React, Node.js, and SQL.",
    category: "WEB",
    courseIds: ["course-react-fullstack", "course-nodejs-backend", "course-sql-database"],
    targetRoleMatch: ["full stack", "frontend", "web developer", "software engineer"],
  },
  {
    id: "path-python",
    title: "Python Developer",
    description: "Build scalable backend APIs, automation scripts, and database integrations in Python.",
    category: "PROGRAMMING",
    courseIds: ["course-python-developers", "course-sql-database", "course-git-collaboration"],
    targetRoleMatch: ["python", "backend", "software developer"],
  },
  {
    id: "path-data-analyst",
    title: "Data Analyst",
    description: "Query relational databases with SQL and process datasets with Python.",
    category: "DATABASES",
    courseIds: ["course-sql-database", "course-python-developers"],
    targetRoleMatch: ["data analyst", "bi engineer", "data engineer"],
  },
  {
    id: "path-ai-ml",
    title: "AI & GenAI Engineer",
    description: "Develop intelligent software, RAG systems, vector search pipelines, and microservices in Python.",
    category: "PROGRAMMING",
    courseIds: ["rag", "course-python-developers", "course-docker-containerization"],
    targetRoleMatch: ["ai", "machine learning", "ml engineer", "rag", "genai"],
  },
  {
    id: "path-frontend",
    title: "Frontend Engineer",
    description: "Design responsive, high-performance web applications using React and TypeScript.",
    category: "WEB",
    courseIds: ["course-react-fullstack", "course-typescript-fundamentals", "course-git-collaboration"],
    targetRoleMatch: ["frontend", "ui engineer", "react developer"],
  },
  {
    id: "path-devops",
    title: "Cloud & DevOps",
    description: "Master version control, containerization, and automated deployments.",
    category: "DEVOPS",
    courseIds: ["course-docker-containerization", "course-git-collaboration"],
    targetRoleMatch: ["devops", "cloud engineer", "site reliability"],
  },
];

/**
 * Return all structured courses
 */
export function getAllCourses() {
  return STRUCTURED_COURSES.map((c) => ({
    ...c,
    skill: c.skill || c.skills?.[0] || "Technology",
    skills: Array.isArray(c.skills) ? c.skills : [c.skill || "Technology"].filter(Boolean),
  }));
}

/**
 * Find course by courseId or by matching skill
 */
export function getCourseById(courseIdOrSkill = "") {
  if (!courseIdOrSkill) return null;
  const clean = String(courseIdOrSkill).toLowerCase().trim();
  // 1. Exact match by id, slug, skill, or alias takes precedence (e.g. 'java' must match Java, not JavaScript)
  const exact = STRUCTURED_COURSES.find(
    (c) =>
      c.id.toLowerCase() === clean ||
      c.slug?.toLowerCase() === clean ||
      (c.skill && c.skill.toLowerCase() === clean) ||
      (Array.isArray(c.aliases) && c.aliases.some((a) => a.toLowerCase() === clean))
  );
  const found = exact || STRUCTURED_COURSES.find((c) => c.title.toLowerCase().includes(clean));
  if (!found) return null;
  return {
    ...found,
    skill: found.skill || found.skills?.[0] || "Technology",
    skills: Array.isArray(found.skills) ? found.skills : [found.skill || "Technology"].filter(Boolean),
  };
}

/**
 * Return learning paths with resolved courses
 */
export function getLearningPaths() {
  return LEARNING_PATHS.map((path) => {
    const resolvedCourses = path.courseIds
      .map((id) => getCourseById(id))
      .filter(Boolean);
    const totalModules = resolvedCourses.reduce((sum, c) => sum + (c.modules?.length || 0), 0);
    const totalLessons = resolvedCourses.reduce(
      (sum, c) =>
        sum + (c.modules?.reduce((mSum, m) => mSum + (m.lessons?.length || 0), 0) || 0),
      0
    );
    return {
      ...path,
      courses: resolvedCourses,
      courseCount: resolvedCourses.length,
      moduleCount: totalModules,
      lessonCount: totalLessons,
    };
  });
}

/**
 * Calculate course completion percentage and next pending lesson
 */
export function calculateCourseProgress(course, completedLessonIds = {}) {
  if (!course || !Array.isArray(course.modules)) {
    return {
      percentage: 0,
      completedLessons: 0,
      totalLessons: 0,
      currentLesson: null,
      currentModule: null,
      isCompleted: false,
    };
  }

  let totalLessons = 0;
  let completedLessons = 0;
  let currentLesson = null;
  let currentModule = null;

  for (const mod of course.modules) {
    for (const les of mod.lessons || []) {
      totalLessons++;
      const isDone = Boolean(completedLessonIds[les.id]);
      if (isDone) {
        completedLessons++;
      } else if (!currentLesson) {
        currentLesson = les;
        currentModule = mod;
      }
    }
  }

  const percentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const isCompleted = totalLessons > 0 && completedLessons === totalLessons;

  if (isCompleted && !currentLesson && course.modules.length > 0) {
    // If all completed, current points to last lesson
    const lastMod = course.modules[course.modules.length - 1];
    currentModule = lastMod;
    currentLesson = lastMod.lessons?.[lastMod.lessons.length - 1] || null;
  }

  return {
    percentage,
    completedLessons,
    totalLessons,
    currentLesson: currentLesson || course.modules[0]?.lessons?.[0] || null,
    currentModule: currentModule || course.modules[0] || null,
    isCompleted,
  };
}

/**
 * Find lesson details by course ID and lesson ID or slug
 */
export function getLessonById(courseId, lessonIdOrSlug) {
  let currentCourse = getCourseById(courseId);
  if (!currentCourse) return null;

  let targetLesson = null;
  let targetModule = null;
  let prevLesson = null;
  let nextLesson = null;

  let flatLessons = [];
  for (const mod of currentCourse.modules || []) {
    for (const les of mod.lessons || []) {
      flatLessons.push({ lesson: les, module: mod });
    }
  }

  const cleanTarget = String(lessonIdOrSlug).toLowerCase().trim();
  let index = flatLessons.findIndex(
    (item) =>
      item.lesson.id.toLowerCase() === cleanTarget ||
      item.lesson.slug?.toLowerCase() === cleanTarget ||
      (Array.isArray(item.lesson.aliases) && item.lesson.aliases.some((a) => a.toLowerCase() === cleanTarget))
  );

  // If not found in primary course object, inspect companion/legacy courses matching same skill
  if (index === -1) {
    const companionCourses = STRUCTURED_COURSES.filter(
      (c) => c !== currentCourse && (c.id === currentCourse.id || c.slug === currentCourse.slug || c.skill === currentCourse.skill)
    );
    for (const alt of companionCourses) {
      const altFlat = [];
      for (const mod of alt.modules || []) {
        for (const les of mod.lessons || []) {
          altFlat.push({ lesson: les, module: mod });
        }
      }
      const altIdx = altFlat.findIndex(
        (item) =>
          item.lesson.id.toLowerCase() === cleanTarget ||
          item.lesson.slug?.toLowerCase() === cleanTarget ||
          (Array.isArray(item.lesson.aliases) && item.lesson.aliases.some((a) => a.toLowerCase() === cleanTarget))
      );
      if (altIdx !== -1) {
        currentCourse = alt;
        flatLessons = altFlat;
        index = altIdx;
        break;
      }
    }
  }

  if (index !== -1) {
    targetLesson = flatLessons[index].lesson;
    targetModule = flatLessons[index].module;
    if (index > 0) prevLesson = flatLessons[index - 1].lesson;
    if (index < flatLessons.length - 1) nextLesson = flatLessons[index + 1].lesson;
  }

  return {
    course: currentCourse,
    module: targetModule,
    lesson: targetLesson,
    prevLesson,
    nextLesson,
  };
}

/**
 * Fetch or generate canonical question bank for a learning topic / lesson.
 * Reuses existing persisted bank from backend if already generated.
 */
export async function fetchTopicQuestionBank({
  topic,
  skill,
  role,
  sessionId = null,
  count = 5,
  difficulty = "mixed",
  experienceLevel = "Intermediate",
} = {}) {
  const resolvedRole = role || skill || topic || "Software Engineer";
  const topics = topic ? [topic] : [];
  return questionBankService.generateQuestions({
    role: resolvedRole,
    topics,
    difficulty,
    experienceLevel,
    count,
    lessonSessionId: sessionId || undefined,
  });
}

