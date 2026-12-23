"use strict";

/*
const ROLE_CATALOG = {
  "Software Engineer": {
    required: [
      "programming",
      "data structures",
      "algorithms",
      "git",
      "sql",
      "software development",
    ],

    preferred: [
      "testing",
      "apis",
      "cloud",
      "system design",
    ],
  },

  "Python Developer": {
    required: [
      "python",
      "git",
      "sql",
      "apis",
    ],

    preferred: [
      "fastapi",
      "django",
      "flask",
      "docker",
      "testing",
    ],
  },

  "Full Stack Developer": {
    required: [
      "javascript",
      "react",
      "html",
      "css",
      "node.js",
      "sql",
      "git",
    ],

    preferred: [
      "mongodb",
      "typescript",
      "docker",
      "apis",
    ],
  },

  "Backend Developer": {
    required: [
      "programming",
      "apis",
      "sql",
      "git",
      "backend",
    ],

    preferred: [
      "node.js",
      "python",
      "java",
      "docker",
      "cloud",
    ],
  },

  "Frontend Developer": {
    required: [
      "html",
      "css",
      "javascript",
      "react",
      "git",
    ],

    preferred: [
      "typescript",
      "accessibility",
      "testing",
      "next.js",
    ],
  },

  "Data Analyst": {
    required: [
      "sql",
      "excel",
      "data analysis",
      "statistics",
    ],

    preferred: [
      "python",
      "pandas",
      "numpy",
      "power bi",
      "tableau",
    ],
  },

  "AI/ML Engineer": {
    required: [
      "python",
      "machine learning",
      "statistics",
      "data structures",
    ],

    preferred: [
      "pandas",
      "numpy",
      "pytorch",
      "tensorflow",
      "llm",
    ],
  },

  "DevOps Engineer": {
    required: [
      "linux",
      "git",
      "docker",
      "ci/cd",
      "cloud",
    ],

    preferred: [
      "kubernetes",
      "terraform",
      "aws",
      "azure",
      "monitoring",
    ],
  },
};


function normalizeSkill(skill) {
  return String(skill || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}


function skillMatches(userSkill, targetSkill) {
  const user =
    normalizeSkill(userSkill);

  const target =
    normalizeSkill(targetSkill);

  if (!user || !target) {
    return false;
  }

  if (user === target) {
    return true;
  }

  const aliases = {
    js: "javascript",
    reactjs: "react",
    "node": "node.js",
    nodejs: "node.js",
    mongo: "mongodb",
    postgres: "postgresql",
    ml: "machine learning",
    "data science": "data analysis",
    api: "apis",
    rest: "apis",
  };

  const normalizedUser =
    aliases[user] || user;

  const normalizedTarget =
    aliases[target] || target;

  return (
    normalizedUser ===
    normalizedTarget
  );
}


function calculateRoleFit(
  userSkills,
  role
) {
  const skills =
    Array.isArray(userSkills)
      ? userSkills
      : [];

  const required =
    role.required || [];

  const preferred =
    role.preferred || [];

  const matchedRequired =
    required.filter(
      (requiredSkill) =>
        skills.some(
          (userSkill) =>
            skillMatches(
              userSkill,
              requiredSkill
            )
        )
    );

  const matchedPreferred =
    preferred.filter(
      (preferredSkill) =>
        skills.some(
          (userSkill) =>
            skillMatches(
              userSkill,
              preferredSkill
            )
        )
    );

  const missingRequired =
    required.filter(
      (requiredSkill) =>
        !matchedRequired.includes(
          requiredSkill
        )
    );

  const missingPreferred =
    preferred.filter(
      (preferredSkill) =>
        !matchedPreferred.includes(
          preferredSkill
        )
    );


  const requiredScore =
    required.length
      ? (
          matchedRequired.length /
          required.length
        ) * 70
      : 0;


  const preferredScore =
    preferred.length
      ? (
          matchedPreferred.length /
          preferred.length
        ) * 30
      : 0;


  const score =
    Math.round(
      requiredScore +
      preferredScore
    );


  let level = "Low";

  if (score >= 80) {
    level = "Strong";
  } else if (score >= 60) {
    level = "Good";
  } else if (score >= 40) {
    level = "Developing";
  }


  return {
    score,

    level,

    matchedRequired,

    missingRequired,

    matchedPreferred,

    missingPreferred,
  };
}


class RoleFitService {
  analyze({
    skills = [],
    careerGoal = null,
    jobs = [],
  } = {}) {

    const results =
      Object.entries(
        ROLE_CATALOG
      ).map(
        ([roleName, role]) => {

          const fit =
            calculateRoleFit(
              skills,
              role
            );


          let goalBoost = 0;

          if (
            careerGoal &&
            roleName
              .toLowerCase()
              .includes(
                String(
                  careerGoal
                ).toLowerCase()
              )
          ) {
            goalBoost = 10;
          }


          const score =
            Math.min(
              100,
              fit.score +
              goalBoost
            );


          return {
            role:
              roleName,

            score,

            level:
              score >= 80
                ? "Strong"
                : score >= 60
                  ? "Good"
                  : score >= 40
                    ? "Developing"
                    : "Low",

            matchedSkills:
              [
                ...fit.matchedRequired,
                ...fit.matchedPreferred,
              ],

            missingSkills:
              [
                ...fit.missingRequired,
                ...fit.missingPreferred,
              ],

            goalAligned:
              goalBoost > 0,

            evidence: {
              source:
                "career_profile",
            },
          };
        }
      );


    return results.sort(
      (a, b) =>
        b.score -
        a.score
    );
  }
}


module.exports = {
  ROLE_CATALOG,

  RoleFitService,

  roleFitService:
    new RoleFitService(),
};

*/

"use strict";

/*
 * CareerForge AI
 * Role Fit Engine
 *
 * Purpose:
 * Compare a user's actual skills against
 * role requirements without using an LLM.
 *
 * This is deterministic career evidence.
 */

const ROLE_CATALOG = {
  "Software Engineer": {
    required: [
      "programming",
      "data structures",
      "algorithms",
      "git",
      "sql",
      "software development",
    ],

    preferred: [
      "testing",
      "apis",
      "cloud",
      "system design",
    ],
  },

  "Python Developer": {
    required: [
      "python",
      "programming",
      "git",
      "sql",
      "apis",
    ],

    preferred: [
      "fastapi",
      "django",
      "flask",
      "docker",
      "testing",
    ],
  },

  "Full Stack Developer": {
    required: [
      "javascript",
      "react",
      "html",
      "css",
      "node.js",
      "sql",
      "git",
    ],

    preferred: [
      "mongodb",
      "typescript",
      "docker",
      "apis",
    ],
  },

  "Backend Developer": {
    required: [
      "programming",
      "apis",
      "sql",
      "git",
      "backend",
    ],

    preferred: [
      "node.js",
      "python",
      "java",
      "docker",
      "cloud",
    ],
  },

  "Frontend Developer": {
    required: [
      "html",
      "css",
      "javascript",
      "react",
      "git",
    ],

    preferred: [
      "typescript",
      "accessibility",
      "testing",
      "next.js",
    ],
  },

  "Data Analyst": {
    required: [
      "sql",
      "excel",
      "data analysis",
      "statistics",
    ],

    preferred: [
      "python",
      "pandas",
      "numpy",
      "power bi",
      "tableau",
    ],
  },

  "AI/ML Engineer": {
    required: [
      "python",
      "machine learning",
      "statistics",
      "data structures",
    ],

    preferred: [
      "pandas",
      "numpy",
      "pytorch",
      "tensorflow",
      "llm",
    ],
  },

  "DevOps Engineer": {
    required: [
      "linux",
      "git",
      "docker",
      "ci/cd",
      "cloud",
    ],

    preferred: [
      "kubernetes",
      "terraform",
      "aws",
      "azure",
      "monitoring",
    ],
  },
};


/*
 * ---------------------------------------------------------
 * Skill aliases / capability mapping
 * ---------------------------------------------------------
 */

const SKILL_ALIASES = {
  js: [
    "javascript",
  ],

  reactjs: [
    "react",
  ],

  "react.js": [
    "react",
  ],

  node: [
    "node.js",
    "backend",
    "apis",
  ],

  nodejs: [
    "node.js",
    "backend",
    "apis",
  ],

  express: [
    "node.js",
    "backend",
    "apis",
  ],

  expressjs: [
    "node.js",
    "backend",
    "apis",
  ],

  python: [
    "python",
    "programming",
  ],

  java: [
    "java",
    "programming",
  ],

  c: [
    "c",
    "programming",
  ],

  "c++": [
    "c++",
    "programming",
  ],

  javascript: [
    "javascript",
    "programming",
  ],

  typescript: [
    "typescript",
    "javascript",
    "programming",
  ],

  mongodb: [
    "mongodb",
    "database",
  ],

  mongo: [
    "mongodb",
    "database",
  ],

  mysql: [
    "mysql",
    "sql",
    "database",
  ],

  postgresql: [
    "postgresql",
    "sql",
    "database",
  ],

  postgres: [
    "postgresql",
    "sql",
    "database",
  ],

  sql: [
    "sql",
    "database",
  ],

  rest: [
    "apis",
  ],

  "rest api": [
    "apis",
  ],

  "rest apis": [
    "apis",
  ],

  api: [
    "apis",
  ],

  apis: [
    "apis",
  ],

  html5: [
    "html",
  ],

  css3: [
    "css",
  ],

  git: [
    "git",
  ],

  github: [
    "git",
  ],

  docker: [
    "docker",
  ],

  linux: [
    "linux",
  ],

  pandas: [
    "pandas",
    "python",
    "data analysis",
  ],

  numpy: [
    "numpy",
    "python",
    "data analysis",
  ],

  sklearn: [
    "machine learning",
    "python",
  ],

  "scikit-learn": [
    "machine learning",
    "python",
  ],

  tensorflow: [
    "tensorflow",
    "machine learning",
  ],

  pytorch: [
    "pytorch",
    "machine learning",
  ],

  llm: [
    "llm",
    "machine learning",
  ],

  "machine learning": [
    "machine learning",
  ],

  dsa: [
    "data structures",
    "algorithms",
  ],

  "data structures and algorithms": [
    "data structures",
    "algorithms",
  ],
};


/*
 * ---------------------------------------------------------
 * Normalization
 * ---------------------------------------------------------
 */

function normalizeSkill(skill) {
  return String(skill || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}


/*
 * Convert user skill into capabilities.
 */

function expandSkill(skill) {
  const normalized =
    normalizeSkill(skill);

  if (!normalized) {
    return [];
  }

  const aliases =
    SKILL_ALIASES[normalized];

  if (aliases) {
    return [
      normalized,
      ...aliases,
    ];
  }

  return [
    normalized,
  ];
}


/*
 * Build a complete capability set.
 */

function buildCapabilitySet(skills) {
  const capabilities =
    new Set();

  for (const skill of skills || []) {
    for (const capability of expandSkill(skill)) {
      capabilities.add(
        normalizeSkill(capability)
      );
    }
  }

  return capabilities;
}


/*
 * ---------------------------------------------------------
 * Role matching
 * ---------------------------------------------------------
 */

function calculateRoleFit(
  userSkills,
  role
) {
  const capabilities =
    buildCapabilitySet(
      userSkills
    );

  const required =
    role.required || [];

  const preferred =
    role.preferred || [];


  const matchedRequired =
    required.filter(
      (skill) =>
        capabilities.has(
          normalizeSkill(skill)
        )
    );


  const matchedPreferred =
    preferred.filter(
      (skill) =>
        capabilities.has(
          normalizeSkill(skill)
        )
    );


  const missingRequired =
    required.filter(
      (skill) =>
        !capabilities.has(
          normalizeSkill(skill)
        )
    );


  const missingPreferred =
    preferred.filter(
      (skill) =>
        !capabilities.has(
          normalizeSkill(skill)
        )
    );


  /*
   * Required skills have much higher weight.
   */

  const requiredScore =
    required.length > 0
      ? (
          matchedRequired.length /
          required.length
        ) * 75
      : 0;


  const preferredScore =
    preferred.length > 0
      ? (
          matchedPreferred.length /
          preferred.length
        ) * 25
      : 0;


  const score =
    Math.round(
      requiredScore +
      preferredScore
    );


  let level = "Low";

  if (score >= 80) {
    level = "Strong";
  } else if (score >= 65) {
    level = "Good";
  } else if (score >= 45) {
    level = "Developing";
  }


  return {
    score,

    level,

    matchedRequired,

    missingRequired,

    matchedPreferred,

    missingPreferred,
  };
}


/*
 * ---------------------------------------------------------
 * Career goal matching
 * ---------------------------------------------------------
 */

function goalMatchesRole(
  careerGoal,
  roleName
) {
  if (!careerGoal) {
    return false;
  }

  const goal =
    normalizeSkill(
      careerGoal
    );

  const role =
    normalizeSkill(
      roleName
    );


  if (
    goal === role
  ) {
    return true;
  }


  /*
   * Common equivalent role names.
   */

  const equivalents = {
    "software developer":
      "software engineer",

    "software engineer":
      "software developer",

    "full stack developer":
      "fullstack developer",

    "fullstack developer":
      "full stack developer",

    "python software developer":
      "python developer",

    "backend engineer":
      "backend developer",

    "frontend engineer":
      "frontend developer",
  };


  if (
    equivalents[goal] === role
  ) {
    return true;
  }


  if (
    equivalents[role] === goal
  ) {
    return true;
  }


  return (
    role.includes(goal) ||
    goal.includes(role)
  );
}


/*
 * ---------------------------------------------------------
 * Main Role Fit Service
 * ---------------------------------------------------------
 */

class RoleFitService {

  analyze({
    skills = [],
    careerGoal = null,
    jobs = [],
  } = {}) {

    const results =
      Object.entries(
        ROLE_CATALOG
      ).map(
        ([roleName, role]) => {

          const fit =
            calculateRoleFit(
              skills,
              role
            );


          const goalAligned =
            goalMatchesRole(
              careerGoal,
              roleName
            );


          /*
           * Career goal is important,
           * but cannot completely override
           * skill evidence.
           */

          const goalBoost =
            goalAligned
              ? 10
              : 0;


          const score =
            Math.min(
              100,
              fit.score +
              goalBoost
            );


          let level =
            "Low";


          if (score >= 80) {
            level = "Strong";
          } else if (score >= 65) {
            level = "Good";
          } else if (score >= 45) {
            level = "Developing";
          }


          return {
            role:
              roleName,

            score,

            level,

            matchedSkills: [
              ...fit.matchedRequired,
              ...fit.matchedPreferred,
            ],

            missingSkills: [
              ...fit.missingRequired,
              ...fit.missingPreferred,
            ],

            goalAligned,

            goalBoost,

            evidence: {
              source:
                "career_profile",

              skillsAnalyzed:
                skills.length,

              jobsAnalyzed:
                Array.isArray(jobs)
                  ? jobs.length
                  : 0,
            },
          };
        }
      );


    return results.sort(
      (a, b) =>
        b.score -
        a.score
    );
  }
}


module.exports = {
  ROLE_CATALOG,

  SKILL_ALIASES,

  RoleFitService,

  roleFitService:
    new RoleFitService(),
};