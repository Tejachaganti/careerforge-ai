"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { extractOpenRouterCompletion } = require("../ai/utils/responseExtractor");
const aiController = require("../controllers/aiController");

function createMockRes() {
  return {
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
  };
}

describe("OpenRouter Response Extraction, Empty-Response Conditions & Diagnostics", () => {
  const origOpenRouterModel = process.env.OPENROUTER_MODEL;
  const origFallbackModel = process.env.AI_FALLBACK_MODEL;
  const origBaseUrl = process.env.OPENROUTER_BASE_URL;

  afterEach(() => {
    aiController._internal.setOpenAIClientFactory(null);
    if (origOpenRouterModel === undefined) delete process.env.OPENROUTER_MODEL;
    else process.env.OPENROUTER_MODEL = origOpenRouterModel;
    if (origFallbackModel === undefined) delete process.env.AI_FALLBACK_MODEL;
    else process.env.AI_FALLBACK_MODEL = origFallbackModel;
    if (origBaseUrl === undefined) delete process.env.OPENROUTER_BASE_URL;
    else process.env.OPENROUTER_BASE_URL = origBaseUrl;
  });

  it("1. Extracts normal content response (string and structured content-part arrays)", () => {
    const stringCompletion = {
      id: "gen-normal-1",
      model: "openai/gpt-4o-mini",
      choices: [
        {
          finish_reason: "stop",
          message: { role: "assistant", content: "[{\"question\":\"What is RAG?\"}]" },
        },
      ],
      usage: { prompt_tokens: 90, completion_tokens: 20, total_tokens: 110 },
    };

    const res1 = extractOpenRouterCompletion(stringCompletion, { expectedFormat: "json" });
    assert.equal(res1.text, "[{\"question\":\"What is RAG?\"}]");
    assert.equal(res1.source, "content");
    assert.equal(res1.fallbackExtracted, false);
    assert.equal(res1.diagnostics.responseId, "gen-normal-1");
    assert.equal(res1.diagnostics.choiceCount, 1);
    assert.equal(res1.diagnostics.finishReason, "stop");
    assert.equal(res1.diagnostics.contentLength, 29);
    assert.equal(res1.diagnostics.reasoningLength, 0);

    const arrayPartsCompletion = {
      id: "gen-normal-2",
      model: "openai/gpt-4o-mini",
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: [
              { type: "reasoning", text: "internal check" },
              { type: "output_text", text: "Structured output" },
            ],
          },
        },
      ],
    };

    const res2 = extractOpenRouterCompletion(arrayPartsCompletion);
    assert.equal(res2.text, "Structured output");
    assert.equal(res2.diagnostics.contentLength, 17);
    assert.equal(res2.diagnostics.reasoningLength, 14);
  });

  it("2. Handles reasoning-only response without mistaking chain-of-thought for valid JSON output", () => {
    const reasoningOnlyJson = {
      id: "gen-reason-only",
      model: "deepseek/deepseek-r1",
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: "",
            reasoning: "Here's a thinking process: First let me consider RAG architecture trade-offs in detail...",
          },
        },
      ],
    };

    assert.throws(
      () => extractOpenRouterCompletion(reasoningOnlyJson, { expectedFormat: "json" }),
      (err) => {
        assert.equal(err.code, "AI_EMPTY_RESPONSE");
        assert.equal(err.responseDiagnostics.responseId, "gen-reason-only");
        assert.equal(err.responseDiagnostics.choiceCount, 1);
        assert.equal(err.responseDiagnostics.finishReason, "stop");
        assert.equal(err.responseDiagnostics.contentLength, 0);
        assert.ok(err.responseDiagnostics.reasoningLength > 50);
        return true;
      }
    );
  });

  it("3. Handles empty choices array cleanly with choiceCount=0 diagnostic", () => {
    const emptyChoices = {
      id: "gen-no-choices",
      model: "openai/gpt-4o-mini",
      choices: [],
    };

    assert.throws(
      () => extractOpenRouterCompletion(emptyChoices),
      (err) => {
        assert.equal(err.code, "AI_EMPTY_RESPONSE");
        assert.equal(err.providerCode, "empty_choices");
        assert.equal(err.responseDiagnostics.choiceCount, 0);
        assert.equal(err.responseDiagnostics.responseId, "gen-no-choices");
        return true;
      }
    );
  });

  it("4. Handles missing or null message.content cleanly", () => {
    const missingContent = {
      id: "gen-missing-content",
      model: "openai/gpt-4o-mini",
      choices: [
        {
          finish_reason: "stop",
          message: { role: "assistant", content: null },
        },
      ],
    };

    assert.throws(
      () => extractOpenRouterCompletion(missingContent),
      (err) => {
        assert.equal(err.code, "AI_EMPTY_RESPONSE");
        assert.equal(err.responseDiagnostics.contentLength, 0);
        assert.equal(err.responseDiagnostics.reasoningLength, 0);
        assert.equal(err.responseDiagnostics.choiceCount, 1);
        return true;
      }
    );
  });

  it("5. Distinguishes length-truncated reasoning output as AI_TRUNCATED_RESPONSE instead of generic empty response", () => {
    const truncated = {
      id: "gen-truncated-len",
      model: "reasoning/test-model",
      choices: [
        {
          finish_reason: "length",
          message: {
            content: "",
            reasoning_details: [{ type: "reasoning.text", text: "Let me analyze RAG chunks step by step..." }],
          },
        },
      ],
      usage: { prompt_tokens: 180, completion_tokens: 1200, total_tokens: 1380 },
    };

    assert.throws(
      () => extractOpenRouterCompletion(truncated, { expectedFormat: "json" }),
      (err) => {
        assert.equal(err.code, "AI_TRUNCATED_RESPONSE");
        assert.equal(err.status, 502);
        assert.equal(err.retryable, true);
        assert.equal(err.responseDiagnostics.finishReason, "length");
        assert.equal(err.responseDiagnostics.contentLength, 0);
        assert.ok(err.responseDiagnostics.reasoningLength > 20);
        return true;
      }
    );
  });

  it("6. Classifies content_filter and refusal responses cleanly with non-retryable 422 status", () => {
    const contentFiltered = {
      id: "gen-filtered",
      model: "openai/gpt-4o-mini",
      choices: [
        {
          finish_reason: "content_filter",
          message: { role: "assistant", content: "" },
        },
      ],
    };

    assert.throws(
      () => extractOpenRouterCompletion(contentFiltered),
      (err) => {
        assert.equal(err.code, "AI_CONTENT_FILTERED");
        assert.equal(err.status, 422);
        assert.equal(err.retryable, false);
        assert.equal(err.responseDiagnostics.finishReason, "content_filter");
        return true;
      }
    );

    const refused = {
      id: "gen-refused",
      model: "openai/gpt-4o-mini",
      choices: [
        {
          finish_reason: "stop",
          message: { role: "assistant", content: null, refusal: "Unable to comply with request." },
        },
      ],
    };

    assert.throws(
      () => extractOpenRouterCompletion(refused),
      (err) => {
        assert.equal(err.code, "AI_CONTENT_REFUSED");
        assert.equal(err.status, 422);
        assert.equal(err.retryable, false);
        assert.ok(err.responseDiagnostics.refusalLength > 0);
        return true;
      }
    );
  });

  it("7. Extracts embedded OpenRouter error objects inside completion payloads without masking them as empty", () => {
    const embeddedErrorCompletion = {
      id: "gen-err-200",
      model: "some/provider",
      error: {
        code: 429,
        message: "Upstream rate limit exceeded for sk-or-v1-secretkey999",
      },
      choices: [],
    };

    assert.throws(
      () => extractOpenRouterCompletion(embeddedErrorCompletion),
      (err) => {
        assert.equal(err.code, "AI_RATE_LIMITED");
        assert.equal(err.status, 429);
        assert.equal(err.responseDiagnostics.providerErrorCode, "429");
        assert.equal(err.responseDiagnostics.providerErrorMessage.includes("sk-or-v1"), false);
        return true;
      }
    );
  });

  it("8. Recovers usable output via fallback extraction from reasoning / reasoning_details and output_text, and asks with reasoning effort low safely", async () => {
    const jsonInReasoning = {
      id: "gen-fallback-json",
      model: "reasoning/model",
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: "",
            reasoning:
              "Thinking first...\n```json\n[{\"question\":\"What is RAG?\",\"difficulty\":\"Intermediate\",\"answer\":\"Retrieval-Augmented Generation combines vector retrieval with LLM generation.\"}]\n```",
          },
        },
      ],
    };

    const recoveredJson = extractOpenRouterCompletion(jsonInReasoning, { expectedFormat: "json" });
    assert.equal(recoveredJson.source, "reasoning_json");
    assert.equal(recoveredJson.fallbackExtracted, true);
    assert.match(recoveredJson.text, /Retrieval-Augmented Generation/);

    const outputTextFallback = {
      id: "gen-output-text",
      model: "openai/gpt-4o-mini",
      choices: [],
      output_text: "Fallback answer text",
    };
    const recoveredTop = extractOpenRouterCompletion(outputTextFallback);
    assert.equal(recoveredTop.source, "output_text");
    assert.equal(recoveredTop.fallbackExtracted, true);
    assert.equal(recoveredTop.text, "Fallback answer text");

    // End-to-end controller check: passes reasoning: { effort: "low" }, omits safely if 400 rejects reasoning, and logs safe diagnostics
    delete process.env.AI_FALLBACK_MODEL;
    const seenPayloads = [];
    aiController._internal.setOpenAIClientFactory(() => ({
      chat: {
        completions: {
          create: async (payload) => {
            seenPayloads.push(payload);
            if (payload.reasoning) {
              const err = new Error("Unknown parameter: reasoning");
              err.status = 400;
              throw err;
            }
            return {
              id: "gen-e2e-1",
              model: "openai/gpt-4o-mini",
              choices: [
                {
                  finish_reason: "stop",
                  message: {
                    content: "",
                    reasoning_content: "[{\"question\":\"How does RAG handle stale chunks?\"}]",
                  },
                },
              ],
              usage: { prompt_tokens: 80, completion_tokens: 40, total_tokens: 120 },
            };
          },
        },
      },
    }));

    const req = {
      id: "req-rag-fallback",
      body: {
        prompt: "Generate RAG questions",
        purpose: "question_bank",
        expectedFormat: "json",
        maxTokens: 1800,
        saveHistory: false,
      },
      files: [],
      user: { _id: "u-rag" },
    };
    const res = createMockRes();
    await aiController.askAI(req, res);

    assert.equal(seenPayloads.length, 2);
    assert.deepEqual(seenPayloads[0].reasoning, { effort: "low" });
    assert.equal(seenPayloads[1].reasoning, undefined);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.meta.fallbackExtracted, true);
    assert.equal(res.payload.meta.responseDiagnostics.responseId, "gen-e2e-1");
    assert.equal(res.payload.meta.responseDiagnostics.contentLength, 0);
    assert.ok(res.payload.meta.responseDiagnostics.reasoningLength > 20);
  });
});
