"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

// Phase 19 Models
const UserNavigationPreference = require("../models/UserNavigationPreference");
const Notification = require("../models/Notification");

// Phase 19 Services
const {
  navigationPreferenceService,
  CANONICAL_NAV_ITEMS,
} = require("../services/navigation/navigationPreference.service");
const { notificationService } = require("../services/notification/notification.service");
const {
  isPrivateIPv4,
  isPrivateIPv6,
  validateUrlForSSRF,
  SSRFSecurityError,
  careerResearchService,
} = require("../services/research/careerResearch.service");

// Agent Registry, Tools, Router, Orchestrator
const { agentRegistry, AGENTS, INTENTS, CANONICAL_AGENTS, PHASE19_AGENTS } = require("../agent/agent.registry");
const { toolRegistry, TOOLS, TOOL_DEFINITIONS, PHASE19_TOOLS } = require("../agent/agent.tools");
const { agentRouter } = require("../agent/agent.router");
const { agentOrchestrator } = require("../agent/agent.orchestrator");

// Workflows
const {
  getTemplate,
  listTemplates,
  isTemplate,
  instantiateSteps,
} = require("../workflows/workflow.registry");

// Controllers
const navigationController = require("../controllers/navigationController");
const notificationController = require("../controllers/notificationController");

// In-memory test store for offline unit test runs
const inMemoryPrefs = new Map();
const inMemoryNotifs = new Map();

if (mongoose.connection.readyState !== 1) {
  UserNavigationPreference.findOne = async function (filter) {
    const key = filter.userId?.toString();
    const found = inMemoryPrefs.get(key);
    return found ? { ...found } : null;
  };
  UserNavigationPreference.findOneAndUpdate = async function (filter, update) {
    const key = filter.userId?.toString();
    const current = inMemoryPrefs.get(key) || {
      userId: filter.userId,
      hiddenItems: [],
      orderedItems: [...CANONICAL_NAV_ITEMS],
      version: 1,
    };
    if (update.$set?.hiddenItems) current.hiddenItems = update.$set.hiddenItems;
    if (update.$set?.orderedItems) current.orderedItems = update.$set.orderedItems;
    if (update.$inc?.version) current.version = (current.version || 1) + update.$inc.version;
    inMemoryPrefs.set(key, current);
    return { ...current };
  };
  UserNavigationPreference.deleteOne = async function (filter) {
    const key = filter.userId?.toString();
    return { deletedCount: inMemoryPrefs.delete(key) ? 1 : 0 };
  };

  Notification.prototype.save = async function () {
    this._id = this._id || new mongoose.Types.ObjectId();
    const obj = this.toObject ? this.toObject() : { ...this._doc };
    inMemoryNotifs.set(this._id.toString(), obj);
    return this;
  };
  Notification.find = function (query) {
    const userNotifs = Array.from(inMemoryNotifs.values()).filter(
      (n) => n.userId?.toString() === query.userId?.toString()
    );
    return {
      sort: () => ({
        skip: () => ({
          limit: () => ({
            lean: async () => userNotifs,
          }),
        }),
      }),
    };
  };
  Notification.countDocuments = async function (query) {
    return Array.from(inMemoryNotifs.values()).filter(
      (n) => n.userId?.toString() === query.userId?.toString()
    ).length;
  };
  Notification.findOneAndUpdate = async function (filter, update) {
    const notif = inMemoryNotifs.get(filter._id?.toString());
    if (notif) {
      if (update.$set?.status) notif.status = update.$set.status;
      if (update.$set?.readAt) notif.readAt = update.$set.readAt;
      return { toObject: () => notif };
    }
    return null;
  };
  Notification.updateMany = async function (filter, update) {
    let count = 0;
    for (const notif of inMemoryNotifs.values()) {
      if (notif.userId?.toString() === filter.userId?.toString()) {
        notif.status = "read";
        notif.readAt = update.$set?.readAt || new Date();
        count++;
      }
    }
    return { modifiedCount: count };
  };
  Notification.findOneAndDelete = async function (filter) {
    const key = filter._id?.toString();
    const found = inMemoryNotifs.get(key);
    inMemoryNotifs.delete(key);
    return found || null;
  };
}

// =============================================================================
// 1. NAVIGATION PREFERENCES & ALLOWLIST VALIDATION
// =============================================================================

test("Navigation Preferences: returns all 19 canonical items as default for new user", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();
  const prefs = await navigationPreferenceService.getPreferences(fakeUserId);

  assert.equal(prefs.userId, fakeUserId.toString());
  assert.equal(prefs.hiddenItems.length, 0);
  assert.equal(prefs.orderedItems.length, CANONICAL_NAV_ITEMS.length);
  assert.equal(prefs.version, 1);
  assert.equal(prefs.isCustomized, false);

  for (const item of CANONICAL_NAV_ITEMS) {
    assert.ok(prefs.orderedItems.includes(item), `Must include canonical item '${item}'`);
  }
});

test("Navigation Preferences: allowlist validation rejects invalid items", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();

  await assert.rejects(
    async () => {
      await navigationPreferenceService.updatePreferences(fakeUserId, {
        hiddenItems: ["malicious_script_tag", "dashboard"],
      });
    },
    /Invalid navigation item/
  );

  await assert.rejects(
    async () => {
      await navigationPreferenceService.updatePreferences(fakeUserId, {
        orderedItems: ["invalid_item_key"],
      });
    },
    /Invalid navigation item/
  );
});

test("Navigation Preferences: rejects hiding all navigation items", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();

  await assert.rejects(
    async () => {
      await navigationPreferenceService.updatePreferences(fakeUserId, {
        hiddenItems: [...CANONICAL_NAV_ITEMS],
      });
    },
    /Cannot hide all navigation items/
  );
});

test("Navigation Preferences: updates and resets preferences cleanly", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();

  const updated = await navigationPreferenceService.updatePreferences(fakeUserId, {
    hiddenItems: ["job-tracker", "learning"],
    orderedItems: ["settings", "dashboard"],
  });

  assert.equal(updated.hiddenItems.length, 2);
  assert.ok(updated.hiddenItems.includes("job-tracker"));
  assert.equal(updated.orderedItems[0], "settings");
  assert.equal(updated.orderedItems[1], "dashboard");
  assert.equal(updated.isCustomized, true);

  const reset = await navigationPreferenceService.resetPreferences(fakeUserId);
  assert.equal(reset.hiddenItems.length, 0);
  assert.equal(reset.isCustomized, false);
});

// =============================================================================
// 2. NOTIFICATIONS & SCHEDULING
// =============================================================================

test("Notification Service: creates in-app notification with valid fields", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();

  // Test validation
  await assert.rejects(async () => {
    await notificationService.createNotification(fakeUserId, { title: "", message: "msg" });
  }, /title is required/);

  await assert.rejects(async () => {
    await notificationService.createNotification(fakeUserId, { title: "title", message: "" });
  }, /message is required/);

  await assert.rejects(async () => {
    await notificationService.createNotification(null, { title: "title", message: "msg" });
  }, /userId is required/);

  const notif = await notificationService.createNotification(fakeUserId, {
    title: "Interview Reminder",
    message: "Prepare for system design round",
  });

  assert.ok(notif._id);
  assert.equal(notif.title, "Interview Reminder");
  assert.equal(notif.status, "sent");

  const list = await notificationService.listNotifications(fakeUserId);
  assert.equal(list.notifications.length, 1);

  const count = await notificationService.getUnreadCount(fakeUserId);
  assert.equal(count, 1);

  const read = await notificationService.markAsRead(fakeUserId, notif._id.toString());
  assert.equal(read.status, "read");
  assert.ok(read.readAt);

  const deleted = await notificationService.deleteNotification(fakeUserId, notif._id.toString());
  assert.equal(deleted, true);
});

// =============================================================================
// 3. SSRF DEFENSE & SECURITY HARDENING
// =============================================================================

test("SSRF Defense: detects and blocks all IPv4 private and metadata ranges", () => {
  // Loopback (127.0.0.0/8)
  assert.equal(isPrivateIPv4("127.0.0.1"), true);
  assert.equal(isPrivateIPv4("127.100.0.1"), true);

  // Private Class A (10.0.0.0/8)
  assert.equal(isPrivateIPv4("10.0.0.1"), true);
  assert.equal(isPrivateIPv4("10.255.255.255"), true);

  // Private Class B (172.16.0.0/12)
  assert.equal(isPrivateIPv4("172.16.0.1"), true);
  assert.equal(isPrivateIPv4("172.31.255.255"), true);
  assert.equal(isPrivateIPv4("172.32.0.1"), false); // Public

  // Private Class C (192.168.0.0/16)
  assert.equal(isPrivateIPv4("192.168.1.1"), true);
  assert.equal(isPrivateIPv4("192.168.254.254"), true);

  // Cloud Metadata & Link-Local (169.254.0.0/16)
  assert.equal(isPrivateIPv4("169.254.169.254"), true); // AWS/GCP/Azure IMDS
  assert.equal(isPrivateIPv4("169.254.170.2"), true); // AWS ECS task metadata
  assert.equal(isPrivateIPv4("169.254.1.1"), true);

  // Current network & Broadcast
  assert.equal(isPrivateIPv4("0.0.0.0"), true);
  assert.equal(isPrivateIPv4("255.255.255.255"), true);

  // Public valid IPv4 addresses
  assert.equal(isPrivateIPv4("8.8.8.8"), false);
  assert.equal(isPrivateIPv4("1.1.1.1"), false);
  assert.equal(isPrivateIPv4("142.250.190.46"), false);
});

test("SSRF Defense: detects and blocks IPv6 loopback, link-local, and unique-local", () => {
  assert.equal(isPrivateIPv6("::1"), true);
  assert.equal(isPrivateIPv6("::"), true);
  assert.equal(isPrivateIPv6("0:0:0:0:0:0:0:1"), true);

  // Unique local (fc00::/7)
  assert.equal(isPrivateIPv6("fc00::1"), true);
  assert.equal(isPrivateIPv6("fd12:3456:789a::1"), true);

  // Link local (fe80::/10)
  assert.equal(isPrivateIPv6("fe80::1"), true);

  // Multicast (ff00::/8)
  assert.equal(isPrivateIPv6("ff02::1"), true);

  // IPv4-mapped IPv6 loopback
  assert.equal(isPrivateIPv6("::ffff:127.0.0.1"), true);
});

test("SSRF Defense: validateUrlForSSRF blocks prohibited hostnames and schemas", async () => {
  // Prohibited hostnames
  await assert.rejects(async () => {
    await validateUrlForSSRF("http://localhost/admin");
  }, /Prohibited hostname/);

  await assert.rejects(async () => {
    await validateUrlForSSRF("http://metadata.google.internal/computeMetadata/v1/");
  }, /Prohibited hostname/);

  await assert.rejects(async () => {
    await validateUrlForSSRF("http://169.254.169.254/latest/meta-data/");
  }, /Prohibited/);

  // Prohibited protocols
  await assert.rejects(async () => {
    await validateUrlForSSRF("file:///etc/passwd");
  }, /Prohibited protocol/);

  await assert.rejects(async () => {
    await validateUrlForSSRF("gopher://127.0.0.1:6379/_flushall");
  }, /Prohibited protocol/);

  await assert.rejects(async () => {
    await validateUrlForSSRF("ftp://example.com/file");
  }, /Prohibited protocol/);

  // Credentials in URL
  await assert.rejects(async () => {
    await validateUrlForSSRF("http://admin:secret@example.com");
  }, /user credentials/);
});

// =============================================================================
// 4. WEB RESEARCH HONEST CAPABILITY FALLBACK (ZERO FAKE DATA)
// =============================================================================

test("Career Research Service: honestly reports unavailable when no provider configured", async () => {
  const originalTavily = process.env.TAVILY_API_KEY;
  const originalSerp = process.env.SERPAPI_API_KEY;
  const originalBing = process.env.BING_SEARCH_API_KEY;

  delete process.env.TAVILY_API_KEY;
  delete process.env.SERPAPI_API_KEY;
  delete process.env.BING_SEARCH_API_KEY;

  try {
    const result = await careerResearchService.searchWeb("senior rust developer salaries");
    assert.equal(result.available, false);
    assert.equal(result.code, "RESEARCH_PROVIDER_NOT_CONFIGURED");
    assert.ok(result.message.includes("requires an external provider key"));
    assert.equal(result.results.length, 0, "Must NEVER generate fake web results");
    assert.equal(result.sources.length, 0);
  } finally {
    if (originalTavily) process.env.TAVILY_API_KEY = originalTavily;
    if (originalSerp) process.env.SERPAPI_API_KEY = originalSerp;
    if (originalBing) process.env.BING_SEARCH_API_KEY = originalBing;
  }
});

// =============================================================================
// 5. CANONICAL AGENT REGISTRY & BACKWARD COMPATIBILITY
// =============================================================================

test("Agent Registry: list() preserves canonical 11 agents by default", () => {
  const canonicalList = agentRegistry.list();
  assert.equal(canonicalList.length, 11, "Must return exactly 11 canonical agents for Phase 16 compatibility");

  const expectedCanonical = [
    "career_agent",
    "resume_agent",
    "jobs_agent",
    "job_matching_agent",
    "application_agent",
    "learning_agent",
    "coding_agent",
    "interview_agent",
    "communication_agent",
    "profile_intelligence_agent",
    "general_assistant_agent",
  ];

  for (const id of expectedCanonical) {
    assert.ok(canonicalList.some((a) => a.id === id), `Must include ${id}`);
  }
});

test("Agent Registry: list({ all: true }) returns all 14 agents including Phase 19", () => {
  const allAgents = agentRegistry.list({ all: true });
  assert.equal(allAgents.length, 14, "Must register 14 total agents in Phase 19");

  const expectedPhase19 = [
    "ui_preference_agent",
    "notification_agent",
    "research_agent",
  ];

  for (const id of expectedPhase19) {
    const agent = agentRegistry.get(id);
    assert.ok(agent, `Phase 19 agent '${id}' must exist`);
    assert.equal(agent.id, id);
    assert.ok(agent.name);
    assert.ok(agent.role);
    assert.ok(agent.allowedTools.length > 0);
  }
});

test("Agent Registry: getForIntent resolves Phase 19 intents correctly", () => {
  const uiAgent = agentRegistry.getForIntent("ui_navigation");
  assert.equal(uiAgent.id, "ui_preference_agent");

  const notifAgent = agentRegistry.getForIntent("create_reminder");
  assert.equal(notifAgent.id, "notification_agent");

  const researchAgent = agentRegistry.getForIntent("career_research");
  assert.equal(researchAgent.id, "research_agent");
});

// =============================================================================
// 6. CANONICAL TOOL REGISTRY & BACKWARD COMPATIBILITY
// =============================================================================

test("Tool Registry: list() preserves canonical 18 tools by default", () => {
  const canonicalTools = toolRegistry.list();
  assert.equal(canonicalTools.length, 18, "Must return exactly 18 canonical tools for Phase 16 compatibility");
});

test("Tool Registry: list({ all: true }) returns all tools including Phase 19/19.4", () => {
  const allTools = toolRegistry.list({ all: true });
  assert.ok(allTools.length >= 26, "Must register at least 26 total tools in Phase 19/19.4");

  const expectedPhase19Tools = [
    "navigation_preferences",
    "page_navigation",
    "notification_create",
    "notification_list",
    "notification_cancel",
    "career_web_search",
    "company_research",
    "career_page_research",
  ];

  for (const toolId of expectedPhase19Tools) {
    const tool = toolRegistry.get(toolId);
    assert.ok(tool, `Phase 19 tool '${toolId}' must be registered`);
    assert.equal(tool.id, toolId);
    assert.ok(typeof tool.execute === "function");
    assert.ok(tool.timeoutMs <= 10000);
  }
});

test("Tool: page_navigation generates typed PAGE_OPEN uiAction for allowlisted routes", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();

  const resumeNav = await toolRegistry.executeTool("page_navigation", {
    userId: fakeUserId,
    args: { page: "resume analyzer" },
  });

  assert.equal(resumeNav.navigated, true);
  assert.equal(resumeNav.path, "/resume-analyzer");
  assert.equal(resumeNav.uiAction.type, "PAGE_OPEN");
  assert.equal(resumeNav.uiAction.payload.path, "/resume-analyzer");

  const interviewNav = await toolRegistry.executeTool("page_navigation", {
    userId: fakeUserId,
    args: { page: "interview prep" },
  });

  assert.equal(interviewNav.path, "/interview-prep");
  assert.equal(interviewNav.uiAction.type, "PAGE_OPEN");
});

// =============================================================================
// 7. AGENT ROUTER: INTENT CLASSIFICATION FOR PHASE 19
// =============================================================================

test("Router: classifies navigation requests to ui_preference_agent", () => {
  const r1 = agentRouter.classify("Navigate to resume analyzer");
  assert.equal(r1.intent, "ui_navigation");
  assert.equal(r1.agent, "ui_preference_agent");
  assert.ok(r1.confidence >= 0.9);
  assert.ok(r1.tools.includes("page_navigation"));

  const r2 = agentRouter.classify("Open interview prep");
  assert.equal(r2.intent, "ui_navigation");
  assert.equal(r2.agent, "ui_preference_agent");

  const r3 = agentRouter.classify("Take me to the dashboard");
  assert.equal(r3.intent, "ui_navigation");
  assert.equal(r3.agent, "ui_preference_agent");

  const r4 = agentRouter.classify("Reset the sidebar navigation");
  assert.equal(r4.intent, "ui_navigation");
  assert.equal(r4.agent, "ui_preference_agent");
});

test("Router: classifies reminder requests to notification_agent", () => {
  const r1 = agentRouter.classify("Remind me to update my resume tomorrow at 9am");
  assert.equal(r1.intent, "create_reminder");
  assert.equal(r1.agent, "notification_agent");
  assert.ok(r1.confidence >= 0.9);
  assert.ok(r1.tools.includes("notification_create"));

  const r2 = agentRouter.classify("Set a reminder for mock interview practice");
  assert.equal(r2.intent, "create_reminder");
  assert.equal(r2.agent, "notification_agent");

  const r3 = agentRouter.classify("Show my active reminders");
  assert.equal(r3.intent, "list_notifications");
  assert.equal(r3.agent, "notification_agent");

  const r4 = agentRouter.classify("Cancel my reminder");
  assert.equal(r4.intent, "cancel_notification");
  assert.equal(r4.agent, "notification_agent");
});

test("Router: classifies web research requests to research_agent", () => {
  const r1 = agentRouter.classify("Research company Google tech stack and culture");
  assert.equal(r1.intent, "career_research");
  assert.equal(r1.agent, "research_agent");
  assert.ok(r1.confidence >= 0.9);
  assert.ok(r1.tools.includes("career_web_search"));

  const r2 = agentRouter.classify("Web search for remote Go backend roles");
  assert.equal(r2.intent, "career_research");
  assert.equal(r2.agent, "research_agent");
});

// =============================================================================
// 8. WORKFLOW REGISTRY EXTENSIONS & BACKWARD COMPATIBILITY
// =============================================================================

test("Workflow Registry: listTemplates() preserves 6 canonical templates by default", () => {
  const canonical = listTemplates();
  assert.equal(canonical.length, 6, "Must return exactly 6 canonical templates for Phase 17 compatibility");

  const expectedTypes = [
    "job_search_and_match",
    "resume_to_job_match",
    "profile_audit_and_skill_gap",
    "learning_plan",
    "youtube_learning_workflow",
    "application_preparation",
  ];

  for (const type of expectedTypes) {
    assert.ok(canonical.some((t) => t.type === type));
  }
});

test("Workflow Registry: listTemplates({ all: true }) returns all 11 templates", () => {
  const all = listTemplates({ all: true });
  assert.equal(all.length, 11, "Must return 11 total templates in Phase 19");

  const expectedPhase19Workflows = [
    "scheduled_notification",
    "job_match_alert",
    "daily_job_digest",
    "weekly_job_search",
    "career_research",
  ];

  for (const type of expectedPhase19Workflows) {
    const tmpl = getTemplate(type);
    assert.ok(tmpl, `Workflow template '${type}' must be defined`);
    assert.ok(tmpl.title);
    assert.ok(tmpl.description);
    assert.ok(tmpl.steps.length >= 2, `Workflow '${type}' must have at least 2 steps`);
    assert.ok(isTemplate(type));

    const instantiated = instantiateSteps(type);
    assert.equal(instantiated.length, tmpl.steps.length);
  }
});

// =============================================================================
// 9. ORCHESTRATOR & UI ACTIONS ENRICHMENT
// =============================================================================

test("Agent Orchestrator: surfaces uiActions when executing navigation tools", async () => {
  const fakeUserId = new mongoose.Types.ObjectId();

  const orchestrated = await agentOrchestrator.orchestrate({
    userId: fakeUserId,
    question: "Navigate to interview prep",
  });

  assert.equal(orchestrated.intent, "ui_navigation");
  assert.equal(orchestrated.agent, "ui_preference_agent");
  assert.ok(orchestrated.uiActions, "Must surface uiActions array in response");
  assert.equal(orchestrated.uiActions.length, 1);
  assert.equal(orchestrated.uiActions[0].type, "PAGE_OPEN");
  assert.equal(orchestrated.uiActions[0].payload.path, "/interview-prep");
  assert.ok(orchestrated.answer.includes("Interview Prep") || orchestrated.answer.includes("/interview-prep"));
});

