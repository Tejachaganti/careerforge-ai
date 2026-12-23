"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const dns = require("dns");
const https = require("https");
const http = require("http");

const {
  careerResearchService,
  validateUrlForSSRF,
  ssrfSafeFetch,
  SSRFSecurityError,
  isPrivateIPv4,
  isPrivateIPv6,
  clearResearchCache,
} = require("../services/research/careerResearch.service");
const { agentRouter } = require("../agent/agent.router");
const { toolRegistry } = require("../agent/agent.tools");

test("Phase 19.4: Provider Missing — Honest Report Without Mock Hallucination", async () => {
  const origTavily = process.env.TAVILY_API_KEY;
  const origSerpApi = process.env.SERPAPI_API_KEY;
  try {
    delete process.env.TAVILY_API_KEY;
    delete process.env.SERPAPI_API_KEY;
    clearResearchCache();

    const res = await careerResearchService.searchWeb("AI Engineer fresher openings");
    assert.equal(res.available, false);
    assert.equal(res.code, "RESEARCH_PROVIDER_NOT_CONFIGURED");
    assert.equal(res.results.length, 0);
    assert.ok(res.message.includes("requires an external provider key"));
  } finally {
    if (origTavily) process.env.TAVILY_API_KEY = origTavily;
    if (origSerpApi) process.env.SERPAPI_API_KEY = origSerpApi;
  }
});

test("Phase 19.4: Primary Provider (Tavily) — Success & Normalization", async () => {
  const origRequest = https.request;
  const origTavily = process.env.TAVILY_API_KEY;
  const origSerpApi = process.env.SERPAPI_API_KEY;

  try {
    process.env.TAVILY_API_KEY = "tvly-test-mock-key";
    delete process.env.SERPAPI_API_KEY;
    clearResearchCache();

    // Mock Tavily HTTP response
    https.request = (url, options, callback) => {
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      req.write = () => {};
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200;
        process.nextTick(() => {
          callback(res);
          res.emit(
            "data",
            JSON.stringify({
              results: [
                {
                  title: "AI Engineer Roadmap 2026",
                  url: "https://example.com/ai-engineer-roadmap",
                  content: "Key skills include Python, PyTorch, LangChain, and RAG architectures.",
                  score: 0.96,
                  published_date: "2026-01-15",
                },
              ],
            })
          );
          res.emit("end");
        });
      };
      return req;
    };

    const res = await careerResearchService.searchWeb("AI Engineer skills 2026");
    assert.equal(res.available, true);
    assert.equal(res.provider, "tavily");
    assert.equal(res.results.length, 1);

    const first = res.results[0];
    assert.equal(first.title, "AI Engineer Roadmap 2026");
    assert.equal(first.url, "https://example.com/ai-engineer-roadmap");
    assert.ok(first.snippet.includes("PyTorch"));
    assert.equal(first.source, "example.com");
    assert.equal(first.publishedAt, "2026-01-15");
    assert.equal(first.relevanceScore, 0.96);
  } finally {
    https.request = origRequest;
    if (origTavily) process.env.TAVILY_API_KEY = origTavily;
    else delete process.env.TAVILY_API_KEY;
    if (origSerpApi) process.env.SERPAPI_API_KEY = origSerpApi;
    else delete process.env.SERPAPI_API_KEY;
  }
});

test("Phase 19.4: Fallback Provider (SerpApi) — Invoked When Tavily Fails or Unset", async () => {
  const origGet = https.get;
  const origTavily = process.env.TAVILY_API_KEY;
  const origSerpApi = process.env.SERPAPI_API_KEY;

  try {
    delete process.env.TAVILY_API_KEY;
    process.env.SERPAPI_API_KEY = "serp-test-mock-key";
    clearResearchCache();

    // Mock SerpApi GET response
    https.get = (url, options, callback) => {
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      const res = new EventEmitter();
      res.statusCode = 200;
      process.nextTick(() => {
        callback(res);
        res.emit(
          "data",
          JSON.stringify({
            organic_results: [
              {
                position: 1,
                title: "Top Companies Hiring AI Engineers in India",
                link: "https://careers.techcorp.com/ai-jobs",
                snippet: "TechCorp is looking for Senior AI Engineers in Bengaluru.",
                displayed_link: "careers.techcorp.com",
                date: "Jan 28, 2026",
              },
            ],
          })
        );
        res.emit("end");
      });
      return req;
    };

    const res = await careerResearchService.searchWeb("Companies hiring AI Engineers India");
    assert.equal(res.available, true);
    assert.equal(res.provider, "serpapi");
    assert.equal(res.results.length, 1);

    const first = res.results[0];
    assert.equal(first.title, "Top Companies Hiring AI Engineers in India");
    assert.equal(first.url, "https://careers.techcorp.com/ai-jobs");
    assert.ok(first.snippet.includes("TechCorp"));
    assert.equal(first.source, "careers.techcorp.com");
    assert.equal(first.publishedAt, "Jan 28, 2026");
    assert.ok(first.relevanceScore >= 0.9);
  } finally {
    https.get = origGet;
    if (origTavily) process.env.TAVILY_API_KEY = origTavily;
    else delete process.env.TAVILY_API_KEY;
    if (origSerpApi) process.env.SERPAPI_API_KEY = origSerpApi;
    else delete process.env.SERPAPI_API_KEY;
  }
});

test("Phase 19.4: Provider Error & Timeout Handling", async () => {
  const origRequest = https.request;
  const origTavily = process.env.TAVILY_API_KEY;
  const origSerpApi = process.env.SERPAPI_API_KEY;

  try {
    process.env.TAVILY_API_KEY = "tvly-error-key";
    delete process.env.SERPAPI_API_KEY;
    clearResearchCache();

    // 1. HTTP 500 error from provider
    https.request = (url, options, callback) => {
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      req.write = () => {};
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 500;
        process.nextTick(() => {
          callback(res);
          res.emit("data", "Internal Server Error");
          res.emit("end");
        });
      };
      return req;
    };

    const errRes = await careerResearchService.searchWeb("Python backend trends", { bypassCache: true });
    assert.equal(errRes.available, false);
    assert.equal(errRes.code, "RESEARCH_PROVIDER_ERROR");
    assert.ok(errRes.message.includes("HTTP 500"));

    // 2. Malformed JSON from provider
    https.request = (url, options, callback) => {
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      req.write = () => {};
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200;
        process.nextTick(() => {
          callback(res);
          res.emit("data", "<<INVALID XML OR HTML>>");
          res.emit("end");
        });
      };
      return req;
    };

    const malformedRes = await careerResearchService.searchWeb("Cloud architect skills", { bypassCache: true });
    assert.equal(malformedRes.available, false);
    assert.equal(malformedRes.code, "RESEARCH_PROVIDER_ERROR");
    assert.ok(malformedRes.message.includes("Malformed JSON"));
  } finally {
    https.request = origRequest;
    if (origTavily) process.env.TAVILY_API_KEY = origTavily;
    else delete process.env.TAVILY_API_KEY;
    if (origSerpApi) process.env.SERPAPI_API_KEY = origSerpApi;
    else delete process.env.SERPAPI_API_KEY;
  }
});

test("Phase 19.4: SSRF Security — Prohibited Destinations & Hostnames Blocked", async () => {
  // 1. Localhost blocked
  await assert.rejects(
    async () => validateUrlForSSRF("http://localhost:5000/api"),
    (err) => err instanceof SSRFSecurityError && err.code === "SSRF_PROHIBITED"
  );

  // 2. Private IPv4 addresses blocked
  await assert.rejects(
    async () => validateUrlForSSRF("http://127.0.0.1:8080/admin"),
    (err) => err instanceof SSRFSecurityError
  );
  await assert.rejects(
    async () => validateUrlForSSRF("http://192.168.1.1/router"),
    (err) => err instanceof SSRFSecurityError
  );
  await assert.rejects(
    async () => validateUrlForSSRF("http://10.0.0.1/private"),
    (err) => err instanceof SSRFSecurityError
  );
  await assert.rejects(
    async () => validateUrlForSSRF("http://172.20.0.1/internal"),
    (err) => err instanceof SSRFSecurityError
  );

  // 3. Cloud metadata endpoint blocked
  await assert.rejects(
    async () => validateUrlForSSRF("http://169.254.169.254/latest/meta-data/"),
    (err) => err instanceof SSRFSecurityError
  );

  // 4. IPv6 loopback blocked
  await assert.rejects(
    async () => validateUrlForSSRF("http://[::1]:8000/test"),
    (err) => err instanceof SSRFSecurityError
  );

  // 5. Single-label hostnames blocked (e.g. http://metadata/, http://intranet/)
  await assert.rejects(
    async () => validateUrlForSSRF("http://metadata/computeMetadata/v1/"),
    (err) => err instanceof SSRFSecurityError
  );
  await assert.rejects(
    async () => validateUrlForSSRF("http://intranet/secrets"),
    (err) => err instanceof SSRFSecurityError
  );

  // 6. Prohibited schemes blocked
  await assert.rejects(
    async () => validateUrlForSSRF("file:///etc/passwd"),
    (err) => err instanceof SSRFSecurityError
  );
  await assert.rejects(
    async () => validateUrlForSSRF("javascript:alert(1)"),
    (err) => err instanceof SSRFSecurityError
  );
  await assert.rejects(
    async () => validateUrlForSSRF("ftp://example.com/file.txt"),
    (err) => err instanceof SSRFSecurityError
  );

  // 7. Numeric IP format blocked
  await assert.rejects(
    async () => validateUrlForSSRF("http://2130706433/"),
    (err) => err instanceof SSRFSecurityError
  );
});

test("Phase 19.4: SSRF Redirect Defense — Prohibited Hops Blocked", async () => {
  // Test redirect to private address blocked
  const origGet = https.get;
  try {
    https.get = (url, options, callback) => {
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      const res = new EventEmitter();
      res.statusCode = 302;
      res.headers = { location: "http://127.0.0.1/admin" };
      res.resume = () => {};
      process.nextTick(() => {
        callback(res);
      });
      return req;
    };

    await assert.rejects(
      async () => ssrfSafeFetch("https://example.com/redirect-to-local"),
      (err) => err instanceof SSRFSecurityError
    );
  } finally {
    https.get = origGet;
  }
});

test("Phase 19.4: Router Intent Classification — Single & Compound Intents", () => {
  // 1. Single career research
  const r1 = agentRouter.classify("What skills are companies currently asking for in AI Engineer jobs?");
  assert.equal(r1.intent, "career_research");
  assert.equal(r1.agent, "research_agent");

  // 2. Company hiring research
  const r2 = agentRouter.classify("Which companies are hiring AI Engineers?");
  assert.equal(r2.intent, "career_research");

  // 3. Company careers page research
  const r3 = agentRouter.classify("Research Microsoft AI Engineer careers");
  assert.equal(r3.intent, "career_research");

  // 4. Fresher requirements research
  const r4 = agentRouter.classify("Research AI Engineer requirements for freshers");
  assert.equal(r4.intent, "career_research");

  // 5. External page open
  const r5 = agentRouter.classify("Open the first result");
  assert.equal(r5.intent, "external_page_open");
  assert.ok(r5.tools.includes("external_page_open"));

  const r6 = agentRouter.classify("Open the company careers page");
  assert.equal(r6.intent, "external_page_open");

  const r7 = agentRouter.classify("Open the source");
  assert.equal(r7.intent, "external_page_open");

  // 6. Compound: Job search + missing skills
  const r8 = agentRouter.classify("Find AI Engineer internships in India and tell me which skills I'm missing");
  assert.equal(r8.intent, "compound_search_and_skill_gap");
  assert.deepEqual(r8.tools, ["job_search", "career_context", "job_matching"]);

  // 7. Compound: Job search + live research
  const r9 = agentRouter.classify("Find AI Engineer jobs and research what companies are asking for");
  assert.equal(r9.intent, "compound_search_and_research");
  assert.deepEqual(r9.tools, ["job_search", "career_web_search"]);

  // 8. Profile-aware research
  const r10 = agentRouter.classify("Research AI Engineer requirements and compare them with my profile");
  assert.equal(r10.intent, "profile_aware_research");
  assert.deepEqual(r10.tools, ["career_web_search", "career_context"]);
});

test("Phase 19.4: Tool Execution — external_page_open Tool With SSRF Defense", async () => {
  const tool = toolRegistry.get("external_page_open");
  assert.ok(tool, "external_page_open tool must be registered");

  const origLookup = dns.promises.lookup;
  dns.promises.lookup = async (hostname) => {
    if (hostname === "rebind-internal.example.com") {
      return [{ address: "127.0.0.1", family: 4 }];
    }
    return [{ address: "142.250.180.14", family: 4 }];
  };

  try {
    // 1. Resolves URL from prior steps
    const output = await tool.execute({
      userId: "test-user-123",
      args: {},
      context: {
        priorSteps: [
          {
            tool: "career_web_search",
            data: {
              results: [
                {
                  title: "Google Careers AI",
                  url: "https://careers.google.com/jobs/results/",
                  source: "careers.google.com",
                },
              ],
            },
          },
        ],
      },
    });

    assert.equal(output.validated, true);
    assert.equal(output.uiAction.type, "EXTERNAL_PAGE_OPEN");
    assert.equal(output.uiAction.payload.url, "https://careers.google.com/jobs/results/");
    assert.equal(output.uiAction.payload.title, "Google Careers AI");

    // 2. Rejects malicious private target
    await assert.rejects(
      async () => {
        await tool.execute({
          userId: "test-user-123",
          args: { url: "http://169.254.169.254/latest/meta-data" },
          context: {},
        });
      },
      (err) => err instanceof SSRFSecurityError
    );

    // 3. Rejects hostname resolving to private/loopback IP (DNS rebinding defense)
    await assert.rejects(
      async () => {
        await validateUrlForSSRF("https://rebind-internal.example.com/admin");
      },
      (err) => err instanceof SSRFSecurityError
    );
  } finally {
    dns.promises.lookup = origLookup;
  }
});

test("Phase 19.4: In-Memory Caching Prevents Duplicate Provider Hits", async () => {
  const origRequest = https.request;
  const origTavily = process.env.TAVILY_API_KEY;
  let callCount = 0;

  try {
    process.env.TAVILY_API_KEY = "tvly-cache-test";
    clearResearchCache();

    https.request = (url, options, callback) => {
      callCount += 1;
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      req.write = () => {};
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200;
        process.nextTick(() => {
          callback(res);
          res.emit(
            "data",
            JSON.stringify({
              results: [
                {
                  title: "Cached Tech Result",
                  url: "https://example.com/cached",
                  content: "Cached snippet content.",
                  score: 0.95,
                },
              ],
            })
          );
          res.emit("end");
        });
      };
      return req;
    };

    // First call -> hits provider
    const res1 = await careerResearchService.searchWeb("System design interview tips 2026");
    assert.equal(res1.available, true);
    assert.equal(callCount, 1);

    // Second call with identical query -> hits cache
    const res2 = await careerResearchService.searchWeb("System design interview tips 2026");
    assert.equal(res2.available, true);
    assert.equal(callCount, 1); // callCount unchanged!
  } finally {
    https.request = origRequest;
    if (origTavily) process.env.TAVILY_API_KEY = origTavily;
    else delete process.env.TAVILY_API_KEY;
    clearResearchCache();
  }
});

test("Phase 19.4: Company Careers & Tech Stack Research", async () => {
  const origRequest = https.request;
  const origTavily = process.env.TAVILY_API_KEY;
  let requestedQuery = "";

  try {
    process.env.TAVILY_API_KEY = "tvly-company-test";
    clearResearchCache();

    https.request = (url, options, callback) => {
      const { EventEmitter } = require("events");
      const req = new EventEmitter();
      req.write = (data) => {
        try {
          const parsed = JSON.parse(data);
          requestedQuery = parsed.query;
        } catch (_) {}
      };
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200;
        process.nextTick(() => {
          callback(res);
          res.emit(
            "data",
            JSON.stringify({
              results: [
                {
                  title: "Microsoft AI Careers",
                  url: "https://careers.microsoft.com",
                  content: "Explore AI Engineer careers at Microsoft.",
                  score: 0.99,
                },
              ],
            })
          );
          res.emit("end");
        });
      };
      return req;
    };

    const compRes = await careerResearchService.researchCompany("Microsoft");
    assert.equal(compRes.available, true);
    assert.ok(requestedQuery.includes("Microsoft"));
    assert.ok(requestedQuery.includes("engineering") || requestedQuery.includes("careers"));

    const careerRes = await careerResearchService.researchCompanyCareers("Google", "AI Engineer");
    assert.equal(careerRes.available, true);
    assert.ok(requestedQuery.includes("Google"));
    assert.ok(requestedQuery.includes("AI Engineer"));
  } finally {
    https.request = origRequest;
    if (origTavily) process.env.TAVILY_API_KEY = origTavily;
    else delete process.env.TAVILY_API_KEY;
    clearResearchCache();
  }
});

