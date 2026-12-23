/**
 * CareerForge AI V2 - Professional Question Bank Data Registry
 * Aggregates all verified technical, foundational CS, and placement interview tracks.
 */

import { technicalRoles } from "./technicalRoles.js";
import { coreComputerScience } from "./coreComputerScience.js";
import { placementPrep } from "./placementPrep.js";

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
  description: "Generate or organize preparation questions for any user-entered role or specialized tech stack.",
  isCustom: true,
  topics: [],
};

// Combine standard roles
export const ALL_ROLES = [
  ...technicalRoles,
  ...coreComputerScience,
  ...placementPrep,
];

/**
 * Returns all roles for landing page display, including Custom Role at the start of Technical Roles.
 */
export function getAllDisplayRoles() {
  return [
    CUSTOM_ROLE_META,
    ...technicalRoles,
    ...coreComputerScience,
    ...placementPrep,
  ];
}

/**
 * Compute real, data-derived statistics across all curated tracks.
 */
export function getQuestionBankStats() {
  let totalTopics = 0;
  let totalQuestions = 0;
  let mcqCount = 0;
  let descriptiveCount = 0;

  ALL_ROLES.forEach((role) => {
    (role.topics || []).forEach((topic) => {
      totalTopics += 1;
      (topic.questions || []).forEach((q) => {
        totalQuestions += 1;
        if (q.type === "mcq") mcqCount += 1;
        if (q.type === "descriptive") descriptiveCount += 1;
      });
    });
  });

  return {
    totalRoles: ALL_ROLES.length,
    totalTopics,
    totalQuestions,
    mcqCount,
    descriptiveCount,
  };
}

/**
 * Find role by ID
 */
export function getRoleById(roleId) {
  if (roleId === "custom-role") {
    return CUSTOM_ROLE_META;
  }
  return ALL_ROLES.find((r) => r.id === roleId) || null;
}

/**
 * Retrieve all questions flattened with role and topic metadata
 */
export function getAllQuestionsFlat() {
  const list = [];
  ALL_ROLES.forEach((role) => {
    (role.topics || []).forEach((topic) => {
      (topic.questions || []).forEach((q) => {
        list.push({
          ...q,
          roleId: role.id,
          roleTitle: role.title,
          category: role.category,
          topicId: topic.id,
          topicTitle: topic.title,
        });
      });
    });
  });
  return list;
}
