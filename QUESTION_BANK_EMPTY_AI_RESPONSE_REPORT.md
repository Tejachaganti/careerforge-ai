# Question Bank Empty AI Response Investigation Report

- **Date:** 2027-01-02
- **Repository:** `T:\Projects\careerforge-ai-main`
- **Production Commit Investigated:** `47ea8bcd84b2855071939642912c1c8e132be817` (`47ea8bc`)
- **Production Backend:** `https://careerforge-ai-kb00.onrender.com`
- **Observed Error:** `AI Provider Unavailable: The AI provider returned an empty response. Showing curated offline study questions for RAG.`
- **Status:** Root causes traced, response extractor & safe diagnostics implemented locally, all 8 test cases verified (`60/60` backend, `10/10` frontend, Vite build `1.28 s`). **Not committed, pushed, or deployed.**

---

## 1. Exact Request-to-Parser Extraction Trace

1. **`OpenAI` SDK → OpenRouter Chat Completions Response:** `sdk.chat.completions.create(...)` resolves with a raw OpenRouter JSON payload (`completion = { id, model, choices, usage, error }`).
2. **Backend Controller ([`aiController.js`](file:///T:/Projects/careerforge-ai-main/server/server/controllers/aiController.js)):**
   - Previously (`47ea8bc`) sent `{ model, messages, temperature: 0.5, max_tokens: 1200 }` **without** `reasoning: { effort: "low" }` (unlike [`interviewEngine.service.js`](file:///T:/Projects/careerforge-ai-main/server/server/services/interview/interviewEngine.service.js), [`interviewController.js`](file:///T:/Projects/careerforge-ai-main/server/server/controllers/interviewController.js), and [`communication.service.js`](file:///T:/Projects/careerforge-ai-main/server/server/services/communication/communication.service.js), which all pass `reasoning: { effort: "low" }`).
   - Extracted `completion?.choices?.[0]` and passed ONLY `{ content: choice?.message?.content ?? "", additional_kwargs: choice?.message?.reasoning_content ? { reasoning_content } : undefined }` into `responseText()`.
   - Threw generic HTTP `502` `AI_EMPTY_RESPONSE` (`"The AI provider returned an empty response."`) whenever `extracted.trim()` was empty—before recording `responseId`, `choiceCount`, `finish_reason`, `contentLength`, `reasoningLength`, `refusal`, or `completion.error`.
3. **Shared AI Modules ([`llm.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/llm/llm.js), [`aiEngine.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/services/aiEngine.js)):**
   - `llm.js` (`OpenAICompatibleChatAdapter.invoke`) previously forwarded only `choice?.message?.reasoning_content` and ignored OpenRouter's normalized `message.reasoning`, `message.reasoning_details`, `message.refusal`, `completion.error`, `completion.id`, and `choices.length`.
   - `aiEngine.js` (`responseText`) checked only `additional_kwargs?.reasoning_content` and did not strip unclosed `<think>` / `<thought>` / `<reasoning>` tags left behind by `finish_reason: "length"` truncation.
4. **Frontend ([`api.js`](file:///T:/Projects/careerforge-ai-main/client/src/services/api.js), [`questionBankHelpers.js`](file:///T:/Projects/careerforge-ai-main/client/src/utils/questionBankHelpers.js), [`LearningHubPage.jsx`](file:///T:/Projects/careerforge-ai-main/client/src/pages/LearningHubPage.jsx)):**
   - On HTTP `502` (`message: "The AI provider returned an empty response."`), `classifyApiFailure` mapped `status >= 500` to `AI Provider Unavailable`, and `LearningHubPage.jsx` displayed `AI Provider Unavailable: The AI provider returned an empty response. Showing curated offline study questions for RAG.` with curated offline fallback.

---

## 2. Root Causes of the Production Empty-Response Error

Because Render runtime logs and Render's live `OPENROUTER_MODEL` value are not directly accessible from this workspace without Render credentials, the exact OpenRouter wire payload for that specific RAG run cannot be observed directly; however, inspecting `47ea8bc` identifies **five concrete code & parameter defects** that produce that exact error:

1. **Missing `reasoning: { effort: "low" }` + Tight `max_tokens: 1200` Budget:**
   - In OpenRouter, `max_tokens` caps `reasoning_tokens + content_tokens` combined. Because `aiController.js` capped `max_tokens` at `1200` in `47ea8bc` **without** `reasoning: { effort: "low" }`, any reasoning-enabled model spends completion tokens in `message.reasoning` / `message.reasoning_details` first—often hitting `finish_reason: "length"` with `message.content: ""` before emitting JSON.
2. **OpenRouter `message.reasoning` & `message.reasoning_details` Ignored:**
   - `aiController.js` and `llm.js` checked only `choice?.message?.reasoning_content` (ignoring OpenRouter's standard `choice?.message?.reasoning` and `choice?.message?.reasoning_details`), discarding usable output or misclassifying truncated reasoning runs.
3. **Truncated Outputs Misclassified as Generic Empty Responses:**
   - When `finish_reason === "length"` left `content` empty (or truncated mid-`<think>` block), `aiController.js` threw `AI_EMPTY_RESPONSE` (`"The AI provider returned an empty response."`) instead of distinguishing `AI_TRUNCATED_RESPONSE`.
4. **Embedded Provider Errors (`completion.error` / `choice.error`), Empty `choices`, Refusals & `content_filter` Unchecked:**
   - HTTP `200` OpenRouter payloads containing `{ error: {...}, choices: [] }`, `finish_reason: "content_filter"`, or `message.refusal` produced empty `choice?.message?.content` and were all collapsed into `AI_EMPTY_RESPONSE`.
5. **No Response-Shape Diagnostics:**
   - Neither `responseId`, `choiceCount`, `finishReason`, `contentLength`, `reasoningLength`, nor `completion.error` were logged, making it impossible to distinguish true zero-token outputs, reasoning-only outputs, token truncation, or content filtering from Render logs.

---

## 3. Changes Implemented Locally

### 1. Shared Response Extractor & Classifier — [`responseExtractor.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/utils/responseExtractor.js) *(new)*
- Added `extractOpenRouterCompletion(completion, { expectedFormat, fallbackModelName, httpStatus })`:
  - **Embedded provider errors (`completion.error` / `choice.error` / `finish_reason: "error"`):** Maps directly via `toAIProviderError` with sanitized `providerErrorCode` and `providerErrorMessage`.
  - **Empty/missing `choices`:** Checks top-level `output_text`; otherwise raises `AI_EMPTY_RESPONSE` (`providerCode: "empty_choices"`, `choiceCount: 0`).
  - **Refusal / `content_filter`:** Maps cleanly to non-retryable HTTP `422` (`AI_CONTENT_REFUSED` / `AI_CONTENT_FILTERED`).
  - **Multi-format content extraction:** Handles strings, multi-part arrays (`output_text` / `text` / inline `reasoning` parts), legacy `choice.text`, and unclosed `<think>`/`<thought>`/`<reasoning>` truncation tags.
  - **Fallback extraction:** When `content` is empty/whitespace, inspects `reasoning_content`, `reasoning`, and `reasoning_details`—extracting valid JSON objects/arrays (`source: "reasoning_json"`) for JSON requests or clean non-truncated text (`source: "reasoning_text"`) for standard chat—while rejecting pure internal chain-of-thought without valid JSON.
  - **Truncation classification:** Maps `finish_reason: "length"` without usable output to `AI_TRUNCATED_RESPONSE` (`502`, `retryable: true`).

### 2. Backend Controller & Shared AI Adapters
- **[`aiController.js`](file:///T:/Projects/careerforge-ai-main/server/server/controllers/aiController.js):**
  - Sends `reasoning: { effort: "low" }` (configurable via `AI_REASONING_EFFORT`, default `"low"`) on OpenRouter requests matching `interviewEngine` / `communication.service`, automatically retrying without `reasoning` if a strict upstream model returns HTTP `400` rejecting unknown parameter `reasoning`.
  - Uses `extractOpenRouterCompletion` with `expectedFormat: "json"` for Question Bank calls, adds `AI_TRUNCATED_RESPONSE` to `RETRYABLE_PROVIDER_CODES` / `FALLBACK_ELIGIBLE_CODES`, and logs safe diagnostics (without keys, auth headers, full prompts, user data, or full AI responses): `model`, `httpStatus`, `responseId`, `choiceCount`, `finishReason`, `contentLength`, `reasoningLength`, `providerErrorCode`, `providerErrorMessage`, and `durationMs`.
- **[`llm.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/llm/llm.js) & [`aiEngine.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/services/aiEngine.js):**
  - Preserved `reasoning`, `reasoning_details`, `refusal`, `response_id`, `choice_count`, embedded `completion.error` checks, and unclosed `<think>` cleanup consistently across the shared AI engine.

### 3. Generation Parameters & Frontend Error Classification
- **[`questionBankHelpers.js`](file:///T:/Projects/careerforge-ai-main/client/src/utils/questionBankHelpers.js) & [`LearningHubPage.jsx`](file:///T:/Projects/careerforge-ai-main/client/src/pages/LearningHubPage.jsx):**
  - Kept 4-question compact batching (`QUESTION_BANK_BATCH_SIZE = 4`), raised `QUESTION_BANK_MAX_TOKENS` from `1200` to `1800` for reasoning-model headroom alongside `reasoning: { effort: "low" }`, and sent `expectedFormat: "json"`.
- **[`api.js`](file:///T:/Projects/careerforge-ai-main/client/src/services/api.js):**
  - Updated `classifyApiFailure` to recognize `AI_TRUNCATED_RESPONSE` (`AI Response Truncated`) and `AI_CONTENT_REFUSED` / `AI_CONTENT_FILTERED` (`AI Content Policy`).

---

## 4. Test & Build Verification Results

- **New Backend Extraction Test Suite — [`ai-response-extraction.test.js`](file:///T:/Projects/careerforge-ai-main/server/server/test/ai-response-extraction.test.js):** **8 / 8 passed** covering:
  1. Normal content response (string & structured part arrays)
  2. Reasoning-only response (`content: ""` + chain-of-thought without valid JSON -> rejected safely with `reasoningLength` logged)
  3. Empty choices (`choices: []`, `choiceCount: 0`)
  4. Missing / `null` `message.content`
  5. Truncated output (`finish_reason: "length"` -> `AI_TRUNCATED_RESPONSE`)
  6. Content-filter (`AI_CONTENT_FILTERED`) and refusal (`AI_CONTENT_REFUSED`) `422` responses
  7. Embedded provider error in HTTP `200` payload (`completion.error`, redacted diagnostics)
  8. Successful fallback extraction (`reasoning` JSON, `reasoning_content` JSON, `output_text`, plus HTTP `400` `reasoning`-param fallback & safe diagnostic response)
- **Full Backend Test Suite (`server/server`: `$env:NODE_ENV="test"; npm test`):** **PASS — 60 / 60 passing across 10 suites** (`0` failed, `0` skipped, `7113.57 ms`).
- **Frontend Unit Tests (`client`: `node --test test/google-auth.test.mjs test/learning-hub-mock-interview.test.mjs`):** **PASS — 10 / 10 passing** (`0` failed, `0` skipped, `679.66 ms`).
- **Frontend ESLint (`client`: `npm run lint`):** **9 pre-existing errors, 0 warnings** (`0` errors across all modified files).
- **Frontend Production Build (`client`: `npm run build`):** **PASS — built in `1.28 s`** (`1056` modules transformed).

---

## 5. Next Actions (Uncommitted Locally)

1. Once approved for release, commit and deploy these changes so `[AI_ASK]` logs the exact `responseId`, `choiceCount`, `finishReason`, `contentLength`, and `reasoningLength` on live OpenRouter responses.
2. Live production model classification (whether the configured Render `OPENROUTER_MODEL` is returning zero choices vs reasoning-only truncation vs embedded error) remains **unverified until checked in live Render logs after deploy**.
