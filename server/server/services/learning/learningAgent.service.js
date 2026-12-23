"use strict";

const {
  careerContextService,
} = require("../career/careerContext.service");

const {
  skillGapService,
} = require("../career/skillGap.service");


const {
  learningResourceService,
} = require("./learningResource.service");

const {
  learningProgressService,
} = require("./learningProgress.service");

const {
  learningPracticeService,
} = require("./learningPractice.service");

const {
  normalizeCanonicalSkill,
} = require("../../utils/canonicalSkill");

/*
 * ----------------------------------------------------------
 * Learning plan configuration
 * ----------------------------------------------------------
 *
 * These relationships provide ordering only.
 * The actual skill gaps still come from SkillGapService.
 */

const LEARNING_CONFIG = {
  git: {
    estimatedHours: 8,
    level: "beginner",
    topics: [
      "Git initialization & config",
      "Branching & Merging",
      "Rebasing vs Merging",
      "Resolving merge conflicts",
      "GitHub Pull Requests",
    ],
    project: "Build and publish an open-source project with feature branches.",
  },

  javascript: {
    estimatedHours: 16,
    level: "intermediate",
    topics: [
      "ES6+ Syntax",
      "Closures & Scope",
      "Promises & Async/Await",
      "Event Loop & Microtasks",
      "DOM Manipulation",
    ],
    project: "Build an interactive Single Page Application with asynchronous state.",
  },

  react: {
    estimatedHours: 18,
    level: "intermediate",
    topics: [
      "Components & Props",
      "State & Effects (useState, useEffect)",
      "Custom Hooks",
      "Context API",
      "Performance Memoization",
    ],
    project: "Build a real-time analytics dashboard in React.",
  },

  sql: {
    estimatedHours: 12,
    level: "intermediate",
    topics: [
      "Relational Schema Design",
      "Complex SQL JOINs",
      "Aggregation & Grouping",
      "Indexing & Optimization",
      "ACID Transactions",
    ],
    project: "Design and optimize a normalized relational database schema.",
  },

  python: {
    estimatedHours: 14,
    level: "intermediate",
    topics: [
      "Python Syntax & OOP",
      "List Comprehensions & Generators",
      "File I/O & Modules",
      "Error Handling",
      "REST Integration",
    ],
    project: "Build an automated data extraction CLI tool in Python.",
  },

  "node.js": {
    estimatedHours: 14,
    level: "intermediate",
    topics: [
      "Node.js Architecture",
      "Express Routing & Middleware",
      "Async I/O & Streams",
      "Database Integration",
      "Error Handling",
    ],
    project: "Build an authenticated multi-tenant backend API in Express.",
  },

  programming: {
    estimatedHours: 12,
    level: "foundation",
    topics: [
      "Programming fundamentals",
      "Functions and modules",
      "Error handling",
      "Clean code",
    ],
    project:
      "Build a small command-line application.",
  },

  "data structures": {
    estimatedHours: 20,
    level: "intermediate",
    topics: [
      "Arrays",
      "Strings",
      "Linked lists",
      "Stacks",
      "Queues",
      "Hash maps",
      "Trees",
    ],
    project:
      "Build a data-structure based problem-solving project.",
  },

  algorithms: {
    estimatedHours: 24,
    level: "intermediate",
    topics: [
      "Searching",
      "Sorting",
      "Recursion",
      "Greedy algorithms",
      "Two pointers",
      "Sliding window",
      "Complexity analysis",
    ],
    project:
      "Solve and document a set of algorithmic problems.",
  },

  apis: {
    estimatedHours: 12,
    level: "intermediate",
    topics: [
      "HTTP fundamentals",
      "REST APIs",
      "CRUD operations",
      "Request validation",
      "Authentication",
      "Error handling",
      "API documentation",
    ],
    project:
      "Build and document a production-style REST API.",
  },

  testing: {
    estimatedHours: 10,
    level: "intermediate",
    topics: [
      "Unit testing",
      "Integration testing",
      "Test cases",
      "Mocking",
      "API testing",
      "Test coverage",
    ],
    project:
      "Add automated tests to an existing CareerForge module.",
  },

  docker: {
    estimatedHours: 10,
    level: "intermediate",
    topics: [
      "Images",
      "Containers",
      "Dockerfiles",
      "Volumes",
      "Networking",
      "Docker Compose",
    ],
    project:
      "Containerize an existing full-stack application.",
  },

  cloud: {
    estimatedHours: 14,
    level: "intermediate",
    topics: [
      "Cloud fundamentals",
      "Compute",
      "Storage",
      "Databases",
      "Deployment",
      "Monitoring",
    ],
    project:
      "Deploy an existing project to a cloud platform.",
  },

  "system design": {
    estimatedHours: 18,
    level: "advanced",
    topics: [
      "System requirements",
      "API design",
      "Database design",
      "Caching",
      "Scalability",
      "Load balancing",
      "Reliability",
    ],
    project:
      "Design a scalable architecture for a real application.",
  },

  html: {
    estimatedHours: 6,
    level: "foundation",
    topics: [
      "Semantic HTML",
      "Forms",
      "Accessibility",
      "Document structure",
    ],
    project:
      "Build an accessible responsive web page.",
  },

  css: {
    estimatedHours: 8,
    level: "foundation",
    topics: [
      "Responsive design",
      "Flexbox",
      "CSS Grid",
      "Modern CSS",
    ],
    project:
      "Build a responsive dashboard interface.",
  },

  typescript: {
    estimatedHours: 10,
    level: "intermediate",
    topics: [
      "Types",
      "Interfaces",
      "Generics",
      "Type narrowing",
      "Type-safe APIs",
    ],
    project:
      "Convert a JavaScript project to TypeScript.",
  },

  accessibility: {
    estimatedHours: 8,
    level: "intermediate",
    topics: [
      "Semantic HTML",
      "Keyboard navigation",
      "ARIA",
      "Accessible forms",
      "Screen-reader basics",
    ],
    project:
      "Audit and improve accessibility in a web application.",
  },

  "next.js": {
    estimatedHours: 12,
    level: "intermediate",
    topics: [
      "Routing",
      "Server components",
      "Data fetching",
      "API routes",
      "Deployment",
    ],
    project:
      "Build a production-style Next.js application.",
  },

  fastapi: {
    estimatedHours: 10,
    level: "intermediate",
    topics: [
      "FastAPI fundamentals",
      "Routes",
      "Validation",
      "Authentication",
      "Database integration",
    ],
    project:
      "Build a FastAPI CRUD service.",
  },

  django: {
    estimatedHours: 16,
    level: "intermediate",
    topics: [
      "Django architecture",
      "Models",
      "Views",
      "URLs",
      "Forms",
      "REST APIs",
    ],
    project:
      "Build a Django CRUD application.",
  },

  flask: {
    estimatedHours: 10,
    level: "intermediate",
    topics: [
      "Flask fundamentals",
      "Routing",
      "REST APIs",
      "Validation",
      "Database integration",
    ],
    project:
      "Build a Flask REST service.",
  },
};


/*
 * ----------------------------------------------------------
 * Default configuration
 * ----------------------------------------------------------
 */

function defaultLearningConfig(skill) {
  return {
    estimatedHours: 8,

    level: "beginner",

    topics: [
      `Understand ${skill} fundamentals`,
      `Practice ${skill}`,
      `Build a small project using ${skill}`,
    ],

    project:
      `Build a practical project using ${skill}.`,
  };
}


/*
 * ----------------------------------------------------------
 * Normalize skill names
 * ----------------------------------------------------------
 */

function normalizeSkill(skill) {
  return String(skill || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}


/*
 * ----------------------------------------------------------
 * Learning order
 * ----------------------------------------------------------
 *
 * Lower number = earlier in the learning path.
 */

const LEARNING_ORDER = {
  programming: 5,
  html: 10,
  css: 15,
  javascript: 20,
  git: 25,
  react: 30,
  sql: 35,
  python: 40,
  "node.js": 45,
  "data structures": 50,
  algorithms: 55,
  apis: 60,
  testing: 65,
  typescript: 70,
  fastapi: 75,
  flask: 76,
  django: 77,
  "next.js": 80,
  docker: 90,
  cloud: 100,
  accessibility: 110,
  "system design": 120,
};

/*
 * ----------------------------------------------------------
 * Calculate learning order
 * ----------------------------------------------------------
 */

function learningOrder(skill) {
  const { key } = normalizeCanonicalSkill(skill);
  return LEARNING_ORDER[key] || 999;
}

/*
 * ----------------------------------------------------------
 * Build learning plan item
 * ----------------------------------------------------------
 */

function buildPlanItem({
  gap,
  rank,
}) {
  const { key, display } = normalizeCanonicalSkill(gap.skill);

  const config =
    LEARNING_CONFIG[key] ||
    defaultLearningConfig(display);

  return {
    rank,

    skill: display,

    canonicalKey: key,

    priority:
      gap.priority,

    impact:
      gap.impact,

    level:
      config.level,

    estimatedHours:
      config.estimatedHours,

    goal:
      gap.reason,

    topics:
      config.topics,

    project:
      config.project,

    requiredBy:
      gap.requiredBy || [],

    preferredBy:
      gap.preferredBy || [],

    recommendedAction:
      gap.recommendedAction,

    status:
      "not_started",

    progress: 0,

    evidence: {
      source:
        "skill_gap_learning_plan",

      requiredCount:
        gap.requiredCount,

      preferredCount:
        gap.preferredCount,
    },
  };
}


/*
 * ----------------------------------------------------------
 * Build personalized learning plan
 * ----------------------------------------------------------
 */

function buildLearningPlan(gaps = []) {
  const sorted =
    [...gaps].sort(
      (a, b) => {

        /*
         * HIGH priority first.
         */

        const priorityWeight = {
          HIGH: 3,
          MEDIUM: 2,
          LOW: 1,
        };

        const priorityDifference =
          (priorityWeight[b.priority] || 0) -
          (priorityWeight[a.priority] || 0);

        if (priorityDifference !== 0) {
          return priorityDifference;
        }

        /*
         * Higher impact next.
         */

        const impactDifference =
          (b.impact || 0) -
          (a.impact || 0);

        if (impactDifference !== 0) {
          return impactDifference;
        }

        /*
         * Finally use learning prerequisites.
         */

        return (
          learningOrder(a.skill) -
          learningOrder(b.skill)
        );
      }
    );

  return sorted.map(
    (gap, index) =>
      buildPlanItem({
        gap,
        rank: index + 1,
      })
  );
}
function determineNextAction({
  priorities = [],
  progress,
}) {
  const rawSkills =
    progress?.skills || [];
  const skills = rawSkills.map((s) => (s?.toObject ? s.toObject() : s));

  /*
   * Merge persistent progress with
   * current career priority.
   */
  const priorityMap = new Map(
    priorities.map((item) => [
      normalizeSkill(item.skill),
      item,
    ])
  );

  const activeSkills =
    skills
      .filter(
        (item) =>
          item.status !== "mastered" &&
          Number(item.progress || 0) < 100
      )
      .map((item) => {
        const priority =
          priorityMap.get(
            normalizeSkill(item.skill)
          );

        return {
          ...item,

          priority:
            priority?.priority || "LOW",

          impact:
            priority?.impact || 0,

          rank:
            priority?.rank || 999,

          reason:
            priority?.reason || "",
        };
      });

  /*
   * Highest career priority first.
   * Then highest impact.
   * Then learning rank.
   */
  const priorityOrder = {
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
  };

  const orderedSkills =
    [...activeSkills].sort((a, b) => {
      const priorityDifference =
        (priorityOrder[b.priority] || 0) -
        (priorityOrder[a.priority] || 0);

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      const impactDifference =
        Number(b.impact || 0) -
        Number(a.impact || 0);

      if (impactDifference !== 0) {
        return impactDifference;
      }

      return (
        Number(a.rank || 999) -
        Number(b.rank || 999)
      );
    });

  const current =
    orderedSkills[0];

  /*
   * No active skills.
   */
  if (!current) {
    return {
      type: "review",

      reason:
        "All current learning skills are completed or mastered. Continue reviewing and validating your readiness.",
    };
  }

  const skill =
    current.skill;

  const progressValue =
    Number(current.progress || 0);

  const quizScore =
    current.quizScore === null ||
    current.quizScore === undefined
      ? null
      : Number(current.quizScore);

  const masteryScore =
    Number(current.masteryScore || 0);

  /*
   * 1. Weak quiz → review.
   */
  if (
    quizScore !== null &&
    quizScore < 70
  ) {
    return {
      type: "review",

      skill,

      priority:
        current.priority,

      reason:
        `${skill} needs review because the latest quiz score was ${quizScore}%.`,

      action:
        `Review ${skill} fundamentals and retake the quiz.`,
    };
  }

  /*
   * 2. Project validation (high progress and solid mastery evidence).
   */
  if (
    progressValue >= 80 &&
    masteryScore >= 70 &&
    !current.projectCompleted
  ) {
    return {
      type: "project",

      skill,

      priority:
        current.priority,

      reason:
        `${skill} has strong learning evidence and should now be validated through a practical project.`,

      action:
        `Build a small real-world project using ${skill}.`,
    };
  }

  /*
   * 3. Practice evidence needed.
   */
  if (
    progressValue >= 70 &&
    masteryScore < 80
  ) {
    return {
      type: "practice",

      skill,

      priority:
        current.priority,

      reason:
        `${skill} is progressing well, but mastery evidence is still incomplete.`,

      action:
        `Practice ${skill} through hands-on exercises and a practical task.`,
    };
  }

  /*
   * 4. Default learning action.
   */
  return {
    type: "learn_skill",

    skill,

    priority:
      current.priority,

    reason:
      current.reason ||
      `${skill} is a current learning priority.`,

    action:
      `Learn ${skill} and apply it in a practical project.`,
  };
}
class LearningAgentService {

  constructor({
    careerContext = careerContextService,
    skillGap = skillGapService,
    learningProgress = learningProgressService,
    learningResource = learningResourceService,
  } = {}) {

    this.careerContext =
      careerContext;

    this.skillGap =
      skillGap;

    this.learningProgress =
      learningProgress;

    this.learningResource =
      learningResource;
  }


  async buildLearningContext({
    userId,
    roleFit = [],
  } = {}) {

    if (!userId) {
      throw new Error(
        "userId is required."
      );
    }


    /*
     * ------------------------------------------------------
     * 1. Candidate career context
     * ------------------------------------------------------
     */

    const context =
      await this.careerContext.getContext(
        userId
      );


    /*
     * ------------------------------------------------------
     * 2. Existing CareerForge skill-gap engine
     * ------------------------------------------------------
     */

    const skillGap =
      this.skillGap.analyze({
        skills:
          context.skills,

        careerGoal:
          context.careerGoal,

        roleFit,
      });


    /*
     * ------------------------------------------------------
     * 3. Learning priorities
     * ------------------------------------------------------
     */

    const priorities =
      skillGap.gaps.map(
        (gap, index) => ({
          rank:
            index + 1,

          skill:
            gap.skill,

          priority:
            gap.priority,

          impact:
            gap.impact,

          reason:
            gap.reason,

          recommendedAction:
            gap.recommendedAction,

          requiredBy:
            gap.requiredBy,

          preferredBy:
            gap.preferredBy,
        })
      );


    /*
     * ------------------------------------------------------
     * 4. Personalized learning plan
     * ------------------------------------------------------
     */

    const learningPlan =
      buildLearningPlan(
        skillGap.gaps
      );
    

      const progress =
  await (this.learningProgress || learningProgressService).getProgress({
    userId,
    targetRole: context.careerGoal,
    learningPlan,
    priorities, 
  });


    /*
     * ------------------------------------------------------
     * 5. Next learning action
     * ------------------------------------------------------
     */

   const nextAction =
  determineNextAction({
    priorities,
    progress,
  });


    /*
     * ------------------------------------------------------

     * 6. Return Learning Agent state
     * ------------------------------------------------------
     */

    return {
      agent:
        "learning",

      version:
        "1.1",

      userId:
        String(userId),

      targetRole:
        context.careerGoal || null,

      candidate: {

        skills:
          context.skills,

        resume:
          context.resume,

        profileCompleteness:
          context.completeness,
      },

      skillGap,

      priorities,

      learningPlan,

      resources:
  (this.learningResource || learningResourceService).getResourcesForPlan(
    learningPlan
  ),

     progress,

      nextAction,

      generatedAt:
        new Date().toISOString(),
    };
  }

  buildPlanFromGaps(skillGaps = []) {
    return buildLearningPlan(skillGaps);
  }

  determineNextActionFromProgress(options = {}) {
    if (options && options.skills && !options.progress) {
      return determineNextAction({ priorities: options.priorities || [], progress: options });
    }
    return determineNextAction(options || {});
  }
}



module.exports = {
  LearningAgentService,

  learningAgentService:
    new LearningAgentService(),
};