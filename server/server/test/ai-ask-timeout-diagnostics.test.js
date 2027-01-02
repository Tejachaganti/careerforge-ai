"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const EventEmitter = require("node:events");
const http = require("node:http");
const jwt = require("jsonwebtoken");

const aiController = require("../controllers/aiController");
const ChatMessage = require("../models/ChatMessage");
const User = require("../models/User");
const app = require("../index");

function createMockRes() {
  const emitter = new EventEmitter();
  return Object.assign(emitter, {
    statusCode: 200,
    headers: {},
    payload: null,
    writableEnded: false,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.payload = body;
      this.writableEnded = true;
      return this;
    },
  });
}

function httpJsonRequest(baseUrl, path, { method = "POST", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(path, baseUrl), { method, headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        let parsed = null;
        try {
          parsed = data ? JSON.parse(data) : null;
        } catch {
          parsed = data;
        }
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
      });
    });
    req.on("error", reject);
    if (body !== undefined) {
      req.write(typeof body === "string" ? body : JSON.stringify(body));
    }
    req.end();
  });
}

describe("/api/ai/ask Timeout, Provider Errors, Diagnostics & Recovery", () => {
  const origChatCreate = ChatMessage.create;
  const origUserFindById = User.findById;
  const origOpenRouterKey = process.env.OPENROUTER_API_KEY;
  const origModel = process.env.OPENROUTER_MODEL;
  const origFallbackModel = process.env.AI_FALLBACK_MODEL;
  const origJwtSecret = process.env.JWT_SECRET;
  const origAskTimeout = process.env.AI_ASK_TIMEOUT_MS;
  const servers = [];

  afterEach(async () => {
    aiController._internal.setOpenAIClientFactory(null);
    ChatMessage.create = origChatCreate;
    User.findById = origUserFindById;

    if (origOpenRouterKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouterKey;

    if (origModel === undefined) delete process.env.OPENROUTER_MODEL;
    else process.env.OPENROUTER_MODEL = origModel;

    if (origFallbackModel === undefined) delete process.env.AI_FALLBACK_MODEL;
    else process.env.AI_FALLBACK_MODEL = origFallbackModel;

    if (origJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origJwtSecret;

    if (origAskTimeout === undefined) delete process.env.AI_ASK_TIMEOUT_MS;
    else process.env.AI_ASK_TIMEOUT_MS = origAskTimeout;

    while (servers.length) {
      const server = servers.pop();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("initializes real OpenAI client with maxRetries=0 and bounded timeout (never 600s default)", () => {
    process.env.OPENROUTER_API_KEY = "test-openrouter-key";
    process.env.AI_ASK_TIMEOUT_MS = "24000";

    const sdkClient = aiController._internal.getOpenAIClient();
    assert.equal(sdkClient.maxRetries, 0);
    assert.equal(sdkClient.timeout, 24000);
  });

  it("returns 200 with stage timings, strips think tags, and skips ChatMessage persistence when saveHistory=false", async () => {
    let chatCreateCount = 0;
    let capturedPayload = null;
    let capturedRequestOptions = null;

    ChatMessage.create = async () => {
      chatCreateCount += 1;
      return { _id: "msg-1" };
    };

    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async (payload, requestOptions) => {
            capturedPayload = payload;
            capturedRequestOptions = requestOptions;
            return {
              model: "openai/gpt-4o-mini",
              choices: [
                {
                  message: { content: "<think>hidden chain</think>[{\"question\":\"What is REST?\"}]" },
                  finish_reason: "stop",
                },
              ],
              usage: { prompt_tokens: 120, completion_tokens: 45, total_tokens: 165 },
            };
          },
        },
      },
    }));

    const req = {
      id: "req-success-1",
      body: {
        prompt: "Generate 4 REST questions",
        purpose: "question_bank",
        maxTokens: 1200,
        timeoutMs: 25000,
        saveHistory: false,
      },
      files: [],
      user: { _id: "user-1" },
    };
    const res = createMockRes();

    await aiController.askAI(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.reply, "[{\"question\":\"What is REST?\"}]");
    assert.equal(res.payload.message, null);
    assert.equal(chatCreateCount, 0);
    assert.equal(capturedPayload.max_tokens, 1200);
    assert.equal(capturedRequestOptions.maxRetries, 0);
    assert.equal(res.payload.meta.requestId, "req-success-1");
    assert.equal(res.payload.meta.attemptCount, 1);
    assert.equal(typeof res.payload.meta.timings.providerMs, "number");
    assert.ok(res.headers["x-ai-timing-ms"]);

    // Default saveHistory still persists ChatMessage when saveHistory is omitted
    const reqChat = { id: "req-chat-2", body: { prompt: "Hi AI" }, files: [], user: { _id: "user-1" } };
    const resChat = createMockRes();
    await aiController.askAI(reqChat, resChat);
    assert.equal(resChat.statusCode, 200);
    assert.equal(chatCreateCount, 1);
    assert.deepEqual(resChat.payload.message, { _id: "msg-1" });
  });

  it("enforces bounded server timeout on hung OpenRouter calls and returns 408 AI_TIMEOUT without retrying forever", async () => {
    process.env.AI_ASK_TIMEOUT_MS = "5000";
    delete process.env.AI_FALLBACK_MODEL;

    let attempts = 0;
    let aborted = false;
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: (_payload, requestOptions) =>
            new Promise((_resolve, reject) => {
              attempts += 1;
              requestOptions?.signal?.addEventListener("abort", () => {
                aborted = true;
                const err = new Error("Request aborted");
                err.name = "AbortError";
                reject(err);
              });
            }),
        },
      },
    }));

    // Override clamp floor indirectly via resolveAskTimeoutMs by testing bounded 5000ms timeout
    // Race with an abortable hang in real timer (50ms timeout injected via executeAIReply helper AND askAI 5000ms path)
    await assert.rejects(
      () =>
        aiController._internal.executeAIReply([{ role: "user", content: "Generate Qs" }], {
          timeoutMs: 60,
          maxTokens: 900,
          purpose: "question_bank",
        }),
      (err) => {
        assert.equal(err.code, "AI_TIMEOUT");
        assert.equal(err.status, 408);
        assert.equal(err.attempts.length, 1);
        return true;
      }
    );
    assert.equal(attempts, 1);
    assert.equal(aborted, true);

    // Also verify HTTP mapping through askAI with an immediate ETIMEDOUT from OpenRouter
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async () => {
            const err = new Error("connect ETIMEDOUT");
            err.code = "ETIMEDOUT";
            throw err;
          },
        },
      },
    }));
    const req = { id: "req-timeout", body: { prompt: "Generate Qs" }, files: [], user: { _id: "u1" } };
    const res = createMockRes();
    await aiController.askAI(req, res);

    assert.equal(res.statusCode, 408);
    assert.equal(res.payload.code, "AI_TIMEOUT");
    assert.equal(res.payload.errorSource, "provider_timeout");
    assert.equal(res.payload.retryable, true);
    assert.equal(res.payload.diagnostics.attemptCount, 1);
  });

  it("handles OpenRouter 429 rate-limit/daily-quota and 5xx failures cleanly without exhausting timeout", async () => {
    // 1) Daily quota 429 -> non-retryable, returns immediately without retry loop
    let quotaCalls = 0;
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async () => {
            quotaCalls += 1;
            const err = new Error("free-models-per-day limit exceeded");
            err.status = 429;
            err.response = {
              status: 429,
              data: { error: { message: "free-models-per-day limit exceeded", metadata: { limit_source: "free_tier" } } },
            };
            throw err;
          },
        },
      },
    }));

    const reqQuota = { id: "req-429-daily", body: { prompt: "Generate" }, files: [], user: { _id: "u1" } };
    const resQuota = createMockRes();
    await aiController.askAI(reqQuota, resQuota);
    assert.equal(quotaCalls, 1);
    assert.equal(resQuota.statusCode, 429);
    assert.equal(resQuota.payload.code, "AI_DAILY_QUOTA_EXHAUSTED");
    assert.equal(resQuota.payload.errorSource, "provider_rate_limit");
    assert.equal(resQuota.payload.retryable, false);

    // 2) Transient 429 rate limit with short retry-after -> at most 1 controlled retry then surfaces 429 + Retry-After
    let rateCalls = 0;
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async () => {
            rateCalls += 1;
            const err = new Error("Too many requests");
            err.status = 429;
            err.headers = { "retry-after": "1" };
            err.response = {
              status: 429,
              headers: { "retry-after": "1" },
              data: { error: { code: "rate_limit_exceeded", message: "Rate limit exceeded" } },
            };
            throw err;
          },
        },
      },
    }));

    const reqRate = { id: "req-429-rate", body: { prompt: "Generate", timeoutMs: 12000 }, files: [], user: { _id: "u1" } };
    const resRate = createMockRes();
    await aiController.askAI(reqRate, resRate);
    assert.equal(rateCalls, 2);
    assert.equal(resRate.statusCode, 429);
    assert.equal(resRate.payload.code, "AI_RATE_LIMITED");
    assert.equal(resRate.headers["retry-after"], "1");
    assert.equal(resRate.payload.diagnostics.attemptCount, 2);

    // 3) 503 with fallback model recovery -> recovers in single request
    process.env.OPENROUTER_MODEL = "primary/model";
    process.env.AI_FALLBACK_MODEL = "fallback/model";
    const modelsTried = [];
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async (payload) => {
            modelsTried.push(payload.model);
            if (payload.model === "primary/model") {
              const err = new Error("Upstream overloaded");
              err.status = 503;
              throw err;
            }
            return {
              model: "fallback/model",
              choices: [{ message: { content: "[{\"question\":\"Fallback worked\"}]", finish_reason: "stop" } }],
            };
          },
        },
      },
    }));

    const reqFallback = { id: "req-5xx-fallback", body: { prompt: "Generate", saveHistory: false }, files: [], user: { _id: "u1" } };
    const resFallback = createMockRes();
    await aiController.askAI(reqFallback, resFallback);
    assert.equal(resFallback.statusCode, 200);
    assert.deepEqual(modelsTried, ["primary/model", "fallback/model"]);
    assert.equal(resFallback.payload.meta.fallbackUsed, true);
    assert.equal(resFallback.payload.meta.modelUsed, "fallback/model");
  });

  it("maps upstream 5xx / empty response / upstream 401 safely without triggering client session logout", async () => {
    delete process.env.AI_FALLBACK_MODEL;
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async () => ({
            choices: [{ message: { content: "   " } }],
          }),
        },
      },
    }));

    const reqEmpty = { id: "req-empty", body: { prompt: "Generate", saveHistory: false }, files: [], user: { _id: "u1" } };
    const resEmpty = createMockRes();
    await aiController.askAI(reqEmpty, resEmpty);
    assert.equal(resEmpty.statusCode, 502);
    assert.equal(resEmpty.payload.code, "AI_EMPTY_RESPONSE");

    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async () => {
            const err = new Error("Invalid OpenRouter key sk-or-v1-secret123456");
            err.status = 401;
            throw err;
          },
        },
      },
    }));

    const reqAuth = { id: "req-up-401", body: { prompt: "Generate", saveHistory: false }, files: [], user: { _id: "u1" } };
    const resAuth = createMockRes();
    await aiController.askAI(reqAuth, resAuth);
    assert.equal(resAuth.statusCode, 502);
    assert.equal(resAuth.payload.code, "AI_AUTH_FAILED");
    assert.equal(resAuth.payload.message.includes("sk-or-v1"), false);
  });

  it("handles Express /api/ai/ask route end-to-end with JWT auth, missing API key 503, and clean 5xx error payload", async () => {
    process.env.JWT_SECRET = "test-jwt-secret";
    const token = jwt.sign({ id: "u-route-1" }, process.env.JWT_SECRET, { expiresIn: "1h" });
    User.findById = () => ({
      select: async () => ({ _id: "u-route-1", name: "QA User", email: "qa@example.com" }),
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    servers.push(server);
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    delete process.env.OPENROUTER_API_KEY;
    const missingKeyRes = await httpJsonRequest(baseUrl, "/api/ai/ask", {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: { prompt: "Generate 4 questions", purpose: "question_bank", saveHistory: false },
    });
    assert.equal(missingKeyRes.status, 503);
    assert.equal(missingKeyRes.body.code, "AI_NOT_CONFIGURED");
    assert.equal(missingKeyRes.body.errorSource, "server_config");

    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async () => {
            const err = new Error("OpenRouter 502 bad gateway");
            err.status = 502;
            throw err;
          },
        },
      },
    }));
    const provider502Res = await httpJsonRequest(baseUrl, "/api/ai/ask", {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: { prompt: "Generate 4 questions", purpose: "question_bank", timeoutMs: 8000, saveHistory: false },
    });
    assert.equal(provider502Res.status, 503);
    assert.equal(provider502Res.body.code, "AI_PROVIDER_UNAVAILABLE");
    assert.equal(provider502Res.body.errorSource, "provider_error");
  });
});
