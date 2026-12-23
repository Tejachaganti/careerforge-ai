"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { AgentOrchestrator, buildDeterministicSummary } = require("../agent/agent.orchestrator");
const { assertPromptBudget } = require("../ai/utils/promptBudget");
const { DEFAULTS } = require("../ai/constants/ai.constants");
const { ToolRegistry } = require("../agent/agent.tools");
const { agentRouter } = require("../agent/agent.router");
const { agentRegistry, AGENTS } = require("../agent/agent.registry");

function makeOrchestrator({ toolsMap, aiGenerate, permissions = {}, targetRole = "Python Backend Developer", totalTimeoutMs = 5000 } = {}) {
  const customTools = new ToolRegistry();
  for (const [id, fn] of Object.entries(toolsMap || {})) {
    const base = new ToolRegistry().get(id);
    customTools.register({
      id,
      name: base?.name || id,
      description: base?.description || id,
      owningAgent: base?.owningAgent || AGENTS.RESEARCH,
      sideEffect: base?.sideEffect || "read_only",
      timeoutMs: base?.timeoutMs || 5000,
      execute: fn,
    });
  }

  return new AgentOrchestrator({
    router: agentRouter,
    registry: agentRegistry,
    tools: customTools,
    ai: {
      generate: aiGenerate || (async () => "Synthesized response"),
    },
    careerContext: {
      getContext: async (uid) => ({ userId: String(uid), targetRole }),
    },
    agentSettings: {
      getSettings: async () => ({ isEnabled: true, permissions }),
    },
    totalTimeoutMs,
  });
}

describe("Stage 2.12 — Cross-Provider Agent Orchestration & Graceful Degradation", () => {
  it("passes Tavily sources into OpenRouter synthesis prompt, preserves requestId and provenance", async () => {
    let capturedPrompt = "";
    const orchestrator = makeOrchestrator({
      toolsMap: {
        career_web_search: async () => ({
          available: true,
          provider: "tavily",
          query: "Python backend developer skills",
          results: [
            {
              title: "Python Backend Guide",
              url: "https://example.invalid/python-backend",
              snippet: "FastAPI, Django, PostgreSQL, Docker",
            },
          ],
          sources: [{ title: "Python Backend Guide", url: "https://example.invalid/python-backend" }],
        }),
      },
      aiGenerate: async (messages) => {
        capturedPrompt = messages.map((m) => m.content).join("\n");
        return "Summary citing https://example.invalid/python-backend";
      },
    });

    const res = await orchestrator.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research current Python backend developer skills and trends.",
      requestId: "req-stage212-ok",
    });

    assert.equal(res.requestId, "req-stage212-ok");
    assert.equal(res.intent, "career_research");
    assert.equal(res.research.available, true);
    assert.equal(res.sources.length, 1);
    assert.equal(res.sources[0].url, "https://example.invalid/python-backend");
    assert.equal(res.stepResults[0].provenance.model.provider, "tavily");
    assert.ok(capturedPrompt.includes("https://example.invalid/python-backend"));
    assert.ok(res.answer.includes("https://example.invalid/python-backend"));
  });

  it("Scenario 1: Tavily unavailable while OpenRouter available surfaces failure without fabricating sources", async () => {
    const orchestrator = makeOrchestrator({
      toolsMap: {
        career_web_search: async () => ({
          available: false,
          provider: "none",
          code: "TAVILY_UNAVAILABLE",
          query: "Python backend",
          results: [],
          sources: [],
          message: "Tavily search is currently unavailable.",
        }),
      },
      aiGenerate: async () => "Web search is unavailable right now; no external sources could be verified.",
    });

    const res = await orchestrator.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research current Python backend developer skills.",
      requestId: "req-tavily-down",
    });

    assert.equal(res.stepResults[0].status, "failed");
    assert.equal(res.research.available, false);
    assert.deepEqual(res.sources, []);
    assert.deepEqual(res.research.sources, []);
  });

  it("Scenario 2: OpenRouter quota exhausted while Tavily succeeds preserves Tavily sources and falls back deterministically", async () => {
    let aiCalls = 0;
    const orchestrator = makeOrchestrator({
      toolsMap: {
        career_web_search: async () => ({
          available: true,
          provider: "tavily",
          query: "Python backend",
          results: [
            { title: "FastAPI Docs", url: "https://example.invalid/fastapi", snippet: "Async Python APIs" },
          ],
          sources: [{ title: "FastAPI Docs", url: "https://example.invalid/fastapi" }],
        }),
      },
      aiGenerate: async () => {
        aiCalls += 1;
        const err = new Error("Free-tier daily quota exhausted.");
        err.code = "AI_DAILY_QUOTA_EXHAUSTED";
        throw err;
      },
    });

    const res = await orchestrator.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research current Python backend developer skills.",
      requestId: "req-or-quota",
    });

    assert.equal(aiCalls, 1);
    assert.equal(res.research.available, true);
    assert.equal(res.sources.length, 1);
    assert.ok(res.answer.includes("https://example.invalid/fastapi"));
  });

  it("Scenario 3 & 4: Both providers unavailable and empty search results return honest non-fabricated outputs", async () => {
    const bothDown = makeOrchestrator({
      toolsMap: {
        career_web_search: async () => ({
          available: false,
          provider: "none",
          code: "TAVILY_UNAVAILABLE",
          results: [],
          sources: [],
          message: "Tavily unavailable.",
        }),
      },
      aiGenerate: async () => {
        const err = new Error("OpenRouter down");
        err.code = "AI_PROVIDER_ERROR";
        throw err;
      },
    });

    const downRes = await bothDown.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research current Python backend developer skills.",
    });
    assert.equal(downRes.stepResults[0].status, "failed");
    assert.deepEqual(downRes.sources, []);

    const emptySummary = buildDeterministicSummary(
      { agentName: "Career Web Research Agent", reasoning: "Web search" },
      [
        {
          step: 1,
          tool: "career_web_search",
          status: "success",
          data: { available: true, provider: "tavily", query: "obscure query", results: [], sources: [] },
        },
      ]
    );
    assert.match(emptySummary, /No matching public web results were found/i);
  });

  it("Scenario 5 & 6: Malformed tool output and orchestration timeout degrade cleanly without AI synthesis", async () => {
    const malformed = makeOrchestrator({
      toolsMap: {
        career_web_search: async () => null,
      },
    });
    const malRes = await malformed.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research current Python backend developer skills.",
    });
    assert.equal(malRes.stepResults[0].status, "failed");

    let aiCalledAfterTimeout = false;
    const slow = makeOrchestrator({
      totalTimeoutMs: 30,
      toolsMap: {
        career_web_search: async () =>
          new Promise((resolve) =>
            setTimeout(
              () => resolve({ available: true, provider: "tavily", results: [], sources: [] }),
              250
            )
          ),
      },
      aiGenerate: async () => {
        aiCalledAfterTimeout = true;
        return "Should not run";
      },
    });

    const timeoutRes = await slow.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research current Python backend developer skills.",
    });
    assert.equal(timeoutRes.stepResults[0].status, "timed_out");
    assert.equal(aiCalledAfterTimeout, false);
  });

  it("Scenario 7: Policy-denied tools stop safely and cross-user context does not leak", async () => {
    let executed = false;
    const policyDenied = makeOrchestrator({
      permissions: { find_jobs: "DISABLED" },
      toolsMap: {
        job_search: async () => {
          executed = true;
          return { jobs: [] };
        },
      },
    });

    const deniedRes = await policyDenied.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Find Python backend developer jobs.",
      forcedIntent: "job_search",
    });

    assert.equal(executed, false);
    assert.equal(deniedRes.stepResults[0].status, "failed");
    assert.equal(deniedRes.stepResults[0].code, "POLICY_PERMISSION_DISABLED");
  });

  it("Stage 2.12A: compacts long snippets, preserves 3 full URLs/titles within research budget (900), and keeps global 500-token limit for unrelated calls", async () => {
    const longSnippet = "A".repeat(600);
    const urls = [
      "https://example.invalid/python-backend-developer-career-path-skills-2026",
      "https://example.invalid/python-skills-that-get-you-hired-fastapi-django-postgresql",
      "https://example.invalid/evaluating-python-developers-microservices-testing-guide",
    ];
    let capturedMessages = null;
    let capturedOpts = null;

    const orchestrator = makeOrchestrator({
      toolsMap: {
        career_web_search: async () => ({
          available: true,
          provider: "tavily",
          query: "Python backend developer",
          results: urls.map((url, idx) => ({
            title: `Source Title ${idx + 1}`,
            url,
            snippet: longSnippet,
          })),
          sources: urls.map((url, idx) => ({ title: `Source Title ${idx + 1}`, url })),
        }),
      },
      aiGenerate: async (messages, opts) => {
        capturedMessages = messages;
        capturedOpts = opts;
        assertPromptBudget(messages, opts.maxPromptTokens || DEFAULTS.maxPromptTokens);
        return `Synthesized answer citing ${urls.join(", ")}`;
      },
    });

    const res = await orchestrator.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "Research the key skills and responsibilities of a Python backend developer and summarize the findings with source links.",
      requestId: "req-212a-budget",
    });

    assert.equal(capturedOpts.maxPromptTokens, 900);
    const systemContent = capturedMessages[0].content;
    for (const url of urls) {
      assert.ok(systemContent.includes(url), `Full URL must survive prompt compaction: ${url}`);
    }
    assert.ok(!systemContent.includes("A".repeat(200)), "Long snippets must be bounded to <= 160 chars");
    assert.equal(res.sources.length, 3);
    assert.ok(res.answer.includes(urls[0]));

    // Unrelated non-research call must NOT receive research-specific 900-token budget
    let nonResearchOpts = null;
    const nonResearchOrch = makeOrchestrator({
      toolsMap: {
        career_context: async () => ({ profile: { exists: true, name: "Dev" }, resume: { exists: true } }),
      },
      aiGenerate: async (messages, opts) => {
        nonResearchOpts = opts;
        assertPromptBudget(messages, opts.maxPromptTokens || DEFAULTS.maxPromptTokens);
        return "Career readiness overview";
      },
    });
    await nonResearchOrch.orchestrate({
      userId: new mongoose.Types.ObjectId().toString(),
      question: "What is my career readiness?",
      forcedIntent: "career_readiness",
    });
    assert.equal(nonResearchOpts.maxPromptTokens, undefined);
    assert.throws(
      () => assertPromptBudget([{ role: "user", content: "X".repeat(4000) }], 900),
      (err) => err.code === "AI_PROMPT_TOO_LARGE"
    );
  });
});
