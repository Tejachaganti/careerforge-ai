/**
 * CareerForge AI — Curriculum Index & Technology Registry
 *
 * Central registry of all complete, structured educational courses.
 * Powers the "Browse Technologies" catalog, technology course views,
 * deep search, and curriculum resolution.
 */

import { PYTHON_COURSE } from "./pythonCurriculum";
import { JAVASCRIPT_COURSE } from "./javascriptCurriculum";
import { REACT_COURSE } from "./reactCurriculum";
import { SQL_COURSE } from "./sqlCurriculum";
import { JAVA_COURSE } from "./javaCurriculum";
import { HTML_CSS_COURSE } from "./htmlCssCurriculum";
import { DSA_COURSE } from "./dsaCurriculum";
import { GIT_COURSE } from "./gitCurriculum";
import { RAG_COURSE } from "./ragCurriculum";
import { resolveDynamicTopic } from "./dynamicTopicEngine";
import { getVerifiedResources } from "./resourceRegistry";

export {
  PYTHON_COURSE,
  JAVASCRIPT_COURSE,
  REACT_COURSE,
  SQL_COURSE,
  JAVA_COURSE,
  HTML_CSS_COURSE,
  DSA_COURSE,
  GIT_COURSE,
  RAG_COURSE,
  resolveDynamicTopic,
  getVerifiedResources,
};

/**
 * All Flagship Complete Structured Courses
 */
export const ALL_FLAGSHIP_COURSES = [
  PYTHON_COURSE,
  JAVASCRIPT_COURSE,
  REACT_COURSE,
  SQL_COURSE,
  JAVA_COURSE,
  HTML_CSS_COURSE,
  DSA_COURSE,
  GIT_COURSE,
  RAG_COURSE,
];

/**
 * Technology Catalog for the "Browse Technologies" UI section on the Learning Hub
 */
export const BROWSE_TECHNOLOGIES = [
  {
    id: "python",
    slug: "python",
    name: "Python",
    badge: "Most Popular",
    category: "PROGRAMMING",
    level: "Beginner → Advanced",
    description: "Core syntax, data structures, OOP, decorators, generators, async, and REST microservices.",
    courseId: "python",
    color: "emerald",
    iconKey: "python",
    totalModules: PYTHON_COURSE.modules.length,
    totalTopics: PYTHON_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: PYTHON_COURSE.estimatedHours,
  },
  {
    id: "javascript",
    slug: "javascript",
    name: "JavaScript",
    badge: "Web Core",
    category: "WEB",
    level: "Beginner → Advanced",
    description: "Modern ES6+, V8 memory model, Event Loop concurrency, closures, and async programming.",
    courseId: "javascript",
    color: "amber",
    iconKey: "javascript",
    totalModules: JAVASCRIPT_COURSE.modules.length,
    totalTopics: JAVASCRIPT_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: JAVASCRIPT_COURSE.estimatedHours,
  },
  {
    id: "react",
    slug: "react",
    name: "React",
    badge: "Frontend Lead",
    category: "WEB",
    level: "Beginner → Advanced",
    description: "Declarative UI, Virtual DOM, deep-dive hooks (useState, useEffect, custom hooks), and architecture.",
    courseId: "react",
    color: "blue",
    iconKey: "react",
    totalModules: REACT_COURSE.modules.length,
    totalTopics: REACT_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: REACT_COURSE.estimatedHours,
  },
  {
    id: "sql",
    slug: "sql",
    name: "SQL & Databases",
    badge: "Backend Essential",
    category: "DATABASES",
    level: "Beginner → Advanced",
    description: "Relational modeling, query execution order, complex multi-table joins, subqueries, and ACID.",
    courseId: "sql",
    color: "purple",
    iconKey: "sql",
    totalModules: SQL_COURSE.modules.length,
    totalTopics: SQL_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: SQL_COURSE.estimatedHours,
  },
  {
    id: "java",
    slug: "java",
    name: "Java",
    badge: "Enterprise",
    category: "BACKEND",
    level: "Beginner → Advanced",
    description: "JVM memory model (Heap/Stack), OOP inheritance, Collections Framework (HashMap), and Streams.",
    courseId: "java",
    color: "rose",
    iconKey: "java",
    totalModules: JAVA_COURSE.modules.length,
    totalTopics: JAVA_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: JAVA_COURSE.estimatedHours,
  },
  {
    id: "html-css",
    slug: "html-css",
    name: "HTML5 & CSS",
    badge: "Foundational",
    category: "WEB",
    level: "Beginner → Advanced",
    description: "Semantic web architecture, accessible forms, Box Model resets, Flexbox, and CSS Grid layouts.",
    courseId: "html-css",
    color: "indigo",
    iconKey: "html-css",
    totalModules: HTML_CSS_COURSE.modules.length,
    totalTopics: HTML_CSS_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: HTML_CSS_COURSE.estimatedHours,
  },
  {
    id: "dsa",
    slug: "dsa",
    name: "DSA",
    badge: "Interview Prep",
    category: "PROGRAMMING",
    level: "Beginner → Advanced",
    description: "Asymptotic Big-O analysis, linear arrays, two-pointer techniques, trees, graphs, and dynamic programming.",
    courseId: "dsa",
    color: "blue",
    iconKey: "dsa",
    totalModules: DSA_COURSE.modules.length,
    totalTopics: DSA_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: DSA_COURSE.estimatedHours,
  },
  {
    id: "git",
    slug: "git",
    name: "Git & GitHub",
    badge: "DevOps Tooling",
    category: "DEVOPS",
    level: "Beginner → Advanced",
    description: "Three-tree architecture, DAG snapshots, branching, conflict resolution, rebasing, and Pull Requests.",
    courseId: "git",
    color: "slate",
    iconKey: "git",
    totalModules: GIT_COURSE.modules.length,
    totalTopics: GIT_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: GIT_COURSE.estimatedHours,
  },
  {
    id: "rag",
    slug: "rag",
    name: "RAG & GenAI",
    badge: "AI Frontier",
    category: "AI & ML",
    level: "Beginner → Advanced",
    description: "Enterprise Retrieval-Augmented Generation, chunking, vector embeddings, HNSW index vector databases, and LangChain pipelines.",
    courseId: "rag",
    color: "purple",
    iconKey: "rag",
    totalModules: RAG_COURSE.modules.length,
    totalTopics: RAG_COURSE.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0),
    estimatedHours: RAG_COURSE.estimatedHours,
  },
];
/**
 * Deep search across all technologies, modules, and topics.
 * Supports tokenized compound queries (e.g. "python functions", "react state"),
 * alias lookups (e.g. "useState", "decorators", "joins"), keyboard navigation,
 * and course-scoped filtering.
 *
 * @param {string} query Search input string
 * @param {Object} options Configuration options
 * @param {string} [options.courseId] Restrict search to a specific course
 * @param {number} [options.limit=25] Maximum number of results to return
 * @returns {Array<Object>} Sorted list of search results with relevance scores
 */
export function searchCurriculum(query = "", options = {}) {
  if (!query || typeof query !== "string") return [];
  const clean = query.trim().toLowerCase();
  if (!clean) return [];

  const tokens = clean.split(/\s+/).filter(Boolean);
  const results = [];
  const targetCourses = options.courseId
    ? ALL_FLAGSHIP_COURSES.filter((c) => c.id === options.courseId || c.slug === options.courseId)
    : ALL_FLAGSHIP_COURSES;

  // 1. Direct course matches (when searching globally)
  if (!options.courseId) {
    for (const course of ALL_FLAGSHIP_COURSES) {
      let courseScore = 0;
      const cTitle = (course.title || "").toLowerCase();
      const cSkill = (course.skill || "").toLowerCase();
      const cSlug = (course.slug || "").toLowerCase();
      const cDesc = (course.description || "").toLowerCase();

      if (cTitle === clean || cSkill === clean || cSlug === clean) {
        courseScore += 200;
      } else if (cTitle.includes(clean) || cSkill.includes(clean)) {
        courseScore += 120;
      } else {
        const matchingTokens = tokens.filter(
          (t) => cTitle.includes(t) || cSkill.includes(t) || cDesc.includes(t)
        );
        if (matchingTokens.length === tokens.length) {
          courseScore += 70;
        } else if (matchingTokens.length > 0) {
          courseScore += matchingTokens.length * 20;
        }
      }

      if (courseScore > 0) {
        const totalTopics = (course.modules || []).reduce(
          (sum, m) => sum + (m.lessons?.length || 0),
          0
        );
        results.push({
          type: "course",
          score: courseScore,
          courseId: course.id,
          courseTitle: course.title,
          courseSlug: course.slug,
          skill: course.skill,
          category: course.category,
          level: course.level,
          estimatedHours: course.estimatedHours,
          totalTopics,
          description: course.description,
          snippet: course.tagline || course.description?.slice(0, 140) + "...",
        });
      }
    }
  }

  // 2. Deep topic matches
  for (const course of targetCourses) {
    const cTitle = (course.title || "").toLowerCase();
    const cSkill = (course.skill || "").toLowerCase();

    for (const mod of course.modules || []) {
      const mTitle = (mod.title || "").toLowerCase();

      for (const topic of mod.lessons || []) {
        let topicScore = 0;
        const tTitle = (topic.title || "").toLowerCase();
        const tSlug = (topic.slug || "").toLowerCase();
        const tExplanation = (topic.explanation || "").toLowerCase();
        const tSyntax = (topic.syntax || "").toLowerCase();
        const tPractical = (topic.practicalUse || "").toLowerCase();
        const tIntuition = (topic.intuition || "").toLowerCase();
        const tPrereqs = Array.isArray(topic.prerequisites)
          ? topic.prerequisites.join(" ").toLowerCase()
          : "";
        const tPractice = (topic.practiceTopic || "").toLowerCase();
        const tCoding = (topic.codingTopic || "").toLowerCase();
        const aliases = Array.isArray(topic.aliases)
          ? topic.aliases.map((a) => String(a).toLowerCase())
          : [];
        const keywords = Array.isArray(topic.keywords)
          ? topic.keywords.map((k) => String(k).toLowerCase())
          : [];

        // Exact matches (highest priority)
        if (tTitle === clean || tSlug === clean) {
          topicScore += 180;
        } else if (aliases.some((a) => a === clean)) {
          topicScore += 160;
        } else if (tTitle.startsWith(clean)) {
          topicScore += 120;
        } else if (tTitle.includes(clean)) {
          topicScore += 90;
        } else if (aliases.some((a) => a.includes(clean))) {
          topicScore += 85;
        } else if (keywords.some((k) => k.includes(clean))) {
          topicScore += 70;
        }

        // Tokenized multi-word matching
        let tokensMatched = 0;
        for (const token of tokens) {
          let tokenHit = false;
          if (tTitle.includes(token)) {
            topicScore += 35;
            tokenHit = true;
          }
          if (aliases.some((a) => a.includes(token))) {
            topicScore += 30;
            tokenHit = true;
          }
          if (keywords.some((k) => k.includes(token))) {
            topicScore += 25;
            tokenHit = true;
          }
          if (cSkill.includes(token) || cTitle.includes(token)) {
            topicScore += 20;
            tokenHit = true;
          }
          if (mTitle.includes(token)) {
            topicScore += 15;
            tokenHit = true;
          }
          if (
            tExplanation.includes(token) ||
            tPractical.includes(token) ||
            tIntuition.includes(token) ||
            tSyntax.includes(token) ||
            tPrereqs.includes(token) ||
            tPractice.includes(token) ||
            tCoding.includes(token)
          ) {
            topicScore += 8;
            tokenHit = true;
          }
          if (tokenHit) tokensMatched++;
        }

        // Compound query bonus: if every token matched somewhere in course/module/topic
        if (tokens.length > 1 && tokensMatched === tokens.length) {
          topicScore += 60;
        }

        // Minimum score threshold
        if (topicScore > 0) {
          // Generate an informative snippet
          let snippet = topic.explanation || "";
          if (snippet.length > 140) {
            snippet = snippet.slice(0, 137) + "...";
          }

          results.push({
            type: "topic",
            score: topicScore,
            courseId: course.id,
            courseTitle: course.title,
            courseSlug: course.slug,
            skill: course.skill,
            category: course.category,
            moduleId: mod.id,
            moduleTitle: mod.title,
            moduleNumber: mod.number,
            topicId: topic.id,
            topicTitle: topic.title,
            topicSlug: topic.slug,
            duration: topic.duration || "15 min",
            level: topic.level || mod.level || course.level,
            difficulty: topic.difficulty || "Beginner",
            snippet,
            aliases: topic.aliases || [],
            hasPractice: Boolean(topic.hasPractice),
            hasCoding: Boolean(topic.hasCoding),
            practiceTopic: topic.practiceTopic || null,
            codingTopic: topic.codingTopic || null,
          });
        }
      }
    }
  }

  // Sort descending by score; if tied, topic title alphabetical
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aTitle = a.type === "course" ? a.courseTitle : a.topicTitle;
    const bTitle = b.type === "course" ? b.courseTitle : b.topicTitle;
    return aTitle.localeCompare(bTitle);
  });

  const limit = options.limit || 25;
  return results.slice(0, limit);
}

/**
 * Grouped search across all educational dimensions:
 * - Courses
 * - Topics & Lessons
 * - Capstone Projects
 * - Verified External Resources
 * - Suggested Dynamic Topic Engine synthesizer
 *
 * @param {string} query Search input string
 * @param {Object} options Configuration options
 * @returns {Object} Categorized results object
 */
export function searchCurriculumGrouped(query = "", options = {}) {
  if (!query || typeof query !== "string") {
    return {
      courses: [],
      topics: [],
      lessons: [],
      projects: [],
      resources: [],
      suggestedDynamicTopic: null,
      totalCount: 0,
    };
  }

  const clean = query.trim().toLowerCase();
  if (!clean) {
    return {
      courses: [],
      topics: [],
      lessons: [],
      projects: [],
      resources: [],
      suggestedDynamicTopic: null,
      totalCount: 0,
    };
  }

  // 1. Flat search results across flagship curricula
  const flatResults = searchCurriculum(query, { ...options, limit: 100 });

  const courses = flatResults.filter((r) => r.type === "course");
  const topicAndLessonResults = flatResults.filter((r) => r.type === "topic");

  const projects = topicAndLessonResults.filter(
    (t) =>
      t.topicId?.includes("project") ||
      t.topicSlug?.includes("project") ||
      t.topicTitle?.toLowerCase().includes("project") ||
      t.topicTitle?.toLowerCase().includes("capstone") ||
      t.difficulty === "Capstone" ||
      t.level === "Capstone"
  );

  const topics = topicAndLessonResults.filter(
    (t) => !projects.some((p) => p.topicId === t.topicId && p.courseId === t.courseId)
  );

  // 2. Verified external documentation
  const resources = getVerifiedResources(clean);

  // 3. Dynamic Topic synthesis
  let suggestedDynamicTopic = null;
  const dynamicLesson = resolveDynamicTopic(query);
  if (dynamicLesson) {
    suggestedDynamicTopic = dynamicLesson;
  }

  const totalCount = courses.length + topics.length + projects.length + resources.length;

  return {
    courses,
    topics,
    lessons: topics,
    projects,
    resources,
    suggestedDynamicTopic,
    totalCount,
  };
}

