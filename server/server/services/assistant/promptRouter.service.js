"use strict";

const { agentRouter } = require("../../agent");

function routePrompt(question) {
  const classification = agentRouter.classify(question);
  const intent = classification.intent;

  // Map canonical intents to legacy prompt types for backwards compatibility
  const legacyMap = {
    career_readiness: "career_agent",
    career_analysis: "career_agent",
    next_best_action: "career_agent",
    resume_analysis: "resume_analysis",
    interview_coaching: "interview_coaching",
    learning_resources: "skill_recommendations",
    job_search: "career_advice",
    job_matching: "career_advice",
    general_assistant: "general_assistant",
  };

  return legacyMap[intent] || intent || "general_assistant";
}

module.exports = { routePrompt, classifyPrompt: (q) => agentRouter.classify(q) };