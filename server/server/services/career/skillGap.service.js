"use strict";

const {
  ROLE_CATALOG,
  SKILL_ALIASES,
} = require("./roleFit.service");


function normalizeSkill(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}


function expandSkill(skill) {
  const normalized = normalizeSkill(skill);

  if (!normalized) {
    return [];
  }

  return [
    normalized,
    ...(SKILL_ALIASES[normalized] || []),
  ].map(normalizeSkill);
}


function buildCapabilities(skills = []) {
  const capabilities = new Set();

  for (const skill of skills) {
    for (const capability of expandSkill(skill)) {
      capabilities.add(capability);
    }
  }

  return capabilities;
}


function goalMatchesRole(roleName, careerGoal) {
  if (!careerGoal) {
    return false;
  }

  const role = normalizeSkill(roleName);
  const goal = normalizeSkill(careerGoal);

  if (!role || !goal) {
    return false;
  }

  if (role === goal) {
    return true;
  }

  if (role.includes(goal) || goal.includes(role)) {
    return true;
  }

  const aliases = {
    "software engineer": [
      "software engineer",
      "software developer",
      "full stack developer",
      "backend developer",
      "python developer",
    ],

    "software developer": [
      "software engineer",
      "software developer",
      "full stack developer",
      "backend developer",
      "python developer",
    ],

    "full stack developer": [
      "full stack developer",
      "software engineer",
      "backend developer",
      "frontend developer",
    ],

    "python developer": [
      "python developer",
      "backend developer",
      "software engineer",
    ],

    "frontend developer": [
      "frontend developer",
      "full stack developer",
      "software engineer",
    ],

    "backend developer": [
      "backend developer",
      "python developer",
      "software engineer",
    ],

    "data analyst": [
      "data analyst",
    ],

    "ai/ml engineer": [
      "ai/ml engineer",
      "machine learning engineer",
    ],

    "devops engineer": [
      "devops engineer",
    ],
  };

  return (
    aliases[goal] || []
  ).includes(role);
}


function roleWeight(roleName, careerGoal) {
  if (!careerGoal) {
    return 1;
  }

  const role = normalizeSkill(roleName);
  const goal = normalizeSkill(careerGoal);

  if (role === goal) {
    return 1.5;
  }

  if (goalMatchesRole(role, goal)) {
    return 1.2;
  }

  return 0.5;
}


function priorityFromScore(score) {
  if (score >= 4) {
    return "HIGH";
  }

  if (score >= 2) {
    return "MEDIUM";
  }

  return "LOW";
}


function actionForSkill(skill) {
  const actions = {
    programming:
      "Strengthen programming fundamentals through structured coding practice.",

    "data structures":
      "Practice arrays, strings, linked lists, stacks, queues, trees and hash maps.",

    algorithms:
      "Practice searching, sorting, recursion, greedy and common algorithmic patterns.",

    apis:
      "Build and document a REST API with authentication and validation.",

    testing:
      "Add unit and integration tests to one existing project.",

    docker:
      "Containerize one existing application and run it locally with Docker.",

    cloud:
      "Deploy one project and learn the fundamentals of cloud hosting.",

    "system design":
      "Study APIs, databases, caching, scalability and basic system architecture.",

    html:
      "Strengthen semantic HTML and accessible page structure.",

    css:
      "Practice responsive layouts, Flexbox, Grid and modern CSS.",

    typescript:
      "Convert a small JavaScript project to TypeScript.",

    accessibility:
      "Learn semantic accessibility, keyboard navigation and ARIA fundamentals.",

    "next.js":
      "Build a small React application using Next.js.",

    fastapi:
      "Build a Python REST API using FastAPI.",

    django:
      "Build a small CRUD application using Django.",

    flask:
      "Build a small REST service using Flask.",
  };

  return (
    actions[skill] ||
    `Learn ${skill} and apply it in a practical project.`
  );
}

function evidenceForSkill(skill, performance = {}, careerEvidence = null) {
  const normalized = normalizeSkill(skill);
  const matches = (items = [], key = "area") => items.filter((item) => normalizeSkill(item?.[key]) === normalized);
  const coding = matches(performance.coding?.topics, "topic");
  const learning = matches(performance.learning?.skills, "skill");

  // Check career evidence graph if available
  const graph = careerEvidence || performance?.evidenceGraph;
  const graphSkills = Array.isArray(graph?.skills) ? graph.skills : [];
  const matchedGraphSkill = graphSkills.find(
    (s) => normalizeSkill(s.skill) === normalized || normalizeSkill(s.normalizedSkill) === normalized
  );

  const graphScores = [];
  if (matchedGraphSkill) {
    if (matchedGraphSkill.strength === "STRONGLY_SUPPORTED") graphScores.push(90);
    else if (matchedGraphSkill.strength === "SUPPORTED") graphScores.push(75);
    else if (matchedGraphSkill.strength === "MENTIONED") graphScores.push(50);
  }

  const scores = [
    ...coding.map((item) => item.score),
    ...learning.map((item) => item.masteryScore),
    ...graphScores,
  ].filter(Number.isFinite);

  const sources = [
    ...coding.map((item) => ({ source: "coding", score: item.score, attempts: item.attempts })),
    ...learning.map((item) => ({ source: "learning", score: item.masteryScore, progress: item.progress })),
  ];
  if (matchedGraphSkill && Array.isArray(matchedGraphSkill.sources)) {
    for (const src of matchedGraphSkill.sources) {
      sources.push({ source: src, strength: matchedGraphSkill.strength, confidence: matchedGraphSkill.confidence });
    }
  }

  return {
    sources,
    score: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
    evidenceStrength: matchedGraphSkill?.strength || null,
  };
}

function candidateStatus({ declared, evidence }) {
  if (!declared) return "MISSING";
  if (evidence.score == null) return "INSUFFICIENT_EVIDENCE";
  if (evidence.score >= 80) return "STRONG";
  if (evidence.score >= 50) return "DEVELOPING";
  return "WEAK";
}


class SkillGapService {

  analyze({
    skills = [],
    careerGoal = null,
    roleFit = [],
    performance = {},
    careerEvidence = null,
  } = {}) {

    const capabilities =
      buildCapabilities(skills);

    const goalRoles =
      Object.keys(ROLE_CATALOG)
        .filter((role) =>
          goalMatchesRole(
            role,
            careerGoal
          )
        );


    /*
     * If a career goal exists,
     * focus the skill-gap engine on
     * roles relevant to that goal.
     *
     * Otherwise use the ranked role-fit
     * results.
     */
    let selectedRoles;

    if (careerGoal && goalRoles.length) {

      selectedRoles =
        goalRoles.map((role) => ({
          role,
          score:
            roleFit.find(
              (item) =>
                item.role === role
            )?.score || 0,
        }));

    } else {

      selectedRoles =
        roleFit.length
          ? roleFit
          : Object.keys(ROLE_CATALOG)
              .map((role) => ({
                role,
                score: 0,
              }));
    }


    const gaps = new Map();


    for (const roleResult of selectedRoles) {

      const role =
        ROLE_CATALOG[roleResult.role];

      if (!role) {
        continue;
      }


      const weight =
        roleWeight(
          roleResult.role,
          careerGoal
        );


      for (const skill of role.required || []) {

        const normalized =
          normalizeSkill(skill);

        const existing =
          gaps.get(normalized) || {
            skill: normalized,
            declared: capabilities.has(normalized),
            requiredBy: new Set(),
            preferredBy: new Set(),
            impact: 0,
            requiredCount: 0,
            preferredCount: 0,
          };


        existing.requiredBy.add(
          roleResult.role
        );

        existing.requiredCount += 1;

        existing.impact +=
          2 * weight;


        gaps.set(
          normalized,
          existing
        );
      }


      for (const skill of role.preferred || []) {

        const normalized =
          normalizeSkill(skill);

        const existing =
          gaps.get(normalized) || {
            skill: normalized,
            declared: capabilities.has(normalized),
            requiredBy: new Set(),
            preferredBy: new Set(),
            impact: 0,
            requiredCount: 0,
            preferredCount: 0,
          };


        existing.preferredBy.add(
          roleResult.role
        );

        existing.preferredCount += 1;

        existing.impact +=
          1 * weight;


        gaps.set(
          normalized,
          existing
        );
      }
    }


    const result =
      [...gaps.values()]
        .map((gap) => {

          const skillEvidence = evidenceForSkill(gap.skill, performance);
          const status = candidateStatus({ declared: gap.declared, evidence: skillEvidence });
          let priority = priorityFromScore(gap.impact);
          if (status === "STRONG") priority = "LOW";
          if (status === "WEAK" && gap.requiredCount) priority = "HIGH";


          let reason;

if (careerGoal) {
  if (gap.requiredCount >= 1) {
    reason =
      `${gap.skill} is a required skill for your target role, ${careerGoal}.`;
  } else {
    reason =
      `${gap.skill} is a preferred skill for your target role, ${careerGoal}.`;
  }
} else if (gap.requiredCount >= 2) {
  reason =
    `This skill is required by ${gap.requiredCount} relevant target roles.`;
} else if (gap.requiredCount === 1) {
  reason =
    "This skill is a core requirement for a relevant target role.";
} else {
  reason =
    `This skill is a preferred capability for ${gap.preferredCount} relevant target role(s).`;
}


          const reasonPrefix = status === "MISSING"
            ? "You have not declared this skill."
            : status === "INSUFFICIENT_EVIDENCE"
              ? "You declare this skill, but CareerForge has no verified performance evidence yet."
              : status === "WEAK"
                ? "Available performance evidence is currently weak."
                : status === "DEVELOPING"
                  ? "Available performance evidence is developing."
                  : "Available performance evidence is strong.";

          return {
            skill:
              gap.skill,

            priority,

            status,

            currentScore: skillEvidence.score,

            targetScore: 70,

            impact:
              Math.round(
                gap.impact * 10
              ) / 10,

            requiredBy:
              [...gap.requiredBy],

            preferredBy:
              [...gap.preferredBy],

            requiredCount:
              gap.requiredCount,

            preferredCount:
              gap.preferredCount,

            reason: `${reasonPrefix} ${reason}`,

            recommendedAction:
              actionForSkill(
                gap.skill
              ),

            evidence: {
              source: "goal_aware_role_requirements",

              performance: skillEvidence.sources,

              careerGoal:
                careerGoal || null,

              rolesAnalyzed:
                selectedRoles.map(
                  (item) =>
                    item.role
                ),
            },
          };
        });


    result.sort(
      (a, b) =>
        b.impact -
        a.impact
    );


    return {
      careerGoal:
        careerGoal || null,

      rolesAnalyzed:
        selectedRoles.map(
          (item) => item.role
        ),

      total:
        result.length,

      high:
        result.filter(
          (item) =>
            item.priority === "HIGH"
        ).length,

      medium:
        result.filter(
          (item) =>
            item.priority === "MEDIUM"
        ).length,

      low:
        result.filter(
          (item) =>
            item.priority === "LOW"
        ).length,

      gaps:
        result,
    };
  }
}


module.exports = {
  SkillGapService,

  skillGapService:
    new SkillGapService(),
};
