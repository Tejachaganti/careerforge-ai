"use strict";

const {
  agentRouter,
  AgentRouter,
  INTENT_RULES,
} = require("./agent.router");

const {
  agentRegistry,
  AgentRegistry,
  AGENTS,
  INTENTS,
  CANONICAL_AGENTS,
} = require("./agent.registry");

const {
  toolRegistry,
  ToolRegistry,
  TOOL_DEFINITIONS,
  TOOLS,
} = require("./agent.tools");

const {
  agentOrchestrator,
  AgentOrchestrator,
  MAX_EXECUTION_STEPS,
  MAX_TOTAL_TOOL_CALLS,
  buildDeterministicSummary,
} = require("./agent.orchestrator");

const {
  ARTIFACT_TYPES,
  HandoffError,
  createCareerContextSnapshot,
  createArtifactStore,
  compactArtifactForPersistence,
  resolveStepHandoff,
} = require("./agent.handoff");

const {
  TOOL_PERMISSION_MAP,
  sanitizeLogMessage,
  sanitizeLogMeta,
  stripClientPolicyOverrides,
  createAgentSettingsSnapshot,
  countUserApplicationsToday,
  evaluateToolPolicy,
  validateToolOutput,
  buildStepProvenance,
} = require("./agent.policy");

module.exports = {
  // Canonical Architecture (Phase 16)
  agentRouter,
  AgentRouter,
  INTENT_RULES,

  agentRegistry,
  AgentRegistry,
  AGENTS,
  INTENTS,
  CANONICAL_AGENTS,

  toolRegistry,
  ToolRegistry,
  TOOL_DEFINITIONS,
  TOOLS,

  agentOrchestrator,
  AgentOrchestrator,
  MAX_EXECUTION_STEPS,
  MAX_TOTAL_TOOL_CALLS,
  buildDeterministicSummary,

  ARTIFACT_TYPES,
  HandoffError,
  createCareerContextSnapshot,
  createArtifactStore,
  compactArtifactForPersistence,
  resolveStepHandoff,

  TOOL_PERMISSION_MAP,
  sanitizeLogMessage,
  sanitizeLogMeta,
  stripClientPolicyOverrides,
  createAgentSettingsSnapshot,
  countUserApplicationsToday,
  evaluateToolPolicy,
  validateToolOutput,
  buildStepProvenance,

  // Backwards-Compatible Intent Classification Adapter
  classifyIntent: (question) => {
    const canonical = agentRouter.classify(question);
    return {
      intent: canonical.intent,
      confidence: canonical.confidence,
      matched: [canonical.intent],
    };
  },
};
