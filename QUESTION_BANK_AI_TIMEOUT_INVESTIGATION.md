# Question Bank AI Timeout Investigation & Remediation Report

- **Date:** 2027-01-02
- **Repository:** `T:\Projects\careerforge-ai-main` (`main` baseline `cfbddfe`)
- **Production Frontend:** `https://careerforge-ai-one.vercel.app`
- **Production Backend:** `https://careerforge-ai-kb00.onrender.com`
- **Endpoint:** `POST /api/ai/ask`
- **Status:** Root causes identified, local backend & frontend fixes implemented and verified via automated tests (`52/52` backend, `10/10` frontend) and production build (`770 ms`). **Not yet committed, pushed, or deployed.**

---

## 1. Executive Summary & Root Causes

Production Question Bank AI generation consistently hit the frontend's **90,000 ms Axios timeout** (`ECONNABORTED`) and fell back to curated offline questions because **four interacting bottlenecks** in the request pipeline inverted timeout ownership and forced multi-minute OpenRouter waits inside a single HTTP call:

1. **Hidden OpenAI SDK Retry Loop & 10-Minute Default Timeout in [`aiController.js`](file:///T:/Projects/careerforge-ai-main/server/server/controllers/aiController.js):**
   - Unlike the shared AI infrastructure ([`llm.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/llm/llm.js) and [`aiEngine.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/services/aiEngine.js), which configure `maxRetries: 0` and bounded `timeoutMs`), `aiController.js` instantiated `new OpenAI(...)` directly with **neither `timeout` nor `maxRetries`**.
   - Direct inspection of the installed `openai@6.39.0` client runtime confirmed its defaults are **`timeout: 600000` (10 minutes)** and **`maxRetries: 2` (up to 3 full sequential attempts)** with exponential backoff on HTTP `408`, `409`, `429`, `5xx`, or socket stalls.
   - Because `600,000 ms` ≫ `90,000 ms`, whenever OpenRouter returned transient `429`/`5xx`, queued a free/shared model, or stalled mid-stream, **Axios always aborted on the browser at 90,000 ms first**—masking the true OpenRouter status (`429`, `503`, `408`, etc.) behind a generic client timeout.
2. **Oversized Single-Request Output & Unbounded `max_tokens`:**
   - The original Question Bank prompt requested 10 detailed multi-paragraph items (250–400 words each; ~3,500–5,000 words / ~4,500–7,000 output tokens), and even the reduced 8-item prompt still demanded ~2,000–3,500 output tokens inside one non-streaming JSON completion.
   - On `aiController.js`, `chat.completions.create()` specified **no `max_tokens`** limit and ignored `AI_FALLBACK_MODEL`. If OpenRouter routes `OPENROUTER_MODEL` to a slower provider, free tier, or reasoning/thinking model (generating chain-of-thought tokens in addition to long JSON), single-shot completion easily exceeds 90–100 seconds.
3. **Zero Server-Side Request Abort, Timing Telemetry, or Model Fallback in `askAI`:**
   - `askAI` logged nothing until failure, never timed individual stages (file parse, OpenRouter call, MongoDB `ChatMessage.create`), never aborted OpenRouter on client disconnect (`res.close`), and never fell back to `AI_FALLBACK_MODEL`.
   - `askAI` also always persisted the large JSON Question Bank prompt and payload into MongoDB (`ChatMessage.create`), adding DB write latency and polluting AI Assistant history.
4. **Upstream `401` Risk & Missing Frontend Failure Classification:**
   - `aiController.js` passed through OpenRouter `401` errors cleanly without checking `api.js`'s 401 interceptor (`shouldTriggerSessionLogout`), and `LearningHubPage.jsx` had no `AbortController` to cancel superseded clicks/navigation, nor a clear label distinguishing browser timeouts, OpenRouter timeouts, `429` rate limits, and malformed JSON.

---

## 2. Complete Request Chain & Timeout Inventory

| Hop / Layer | File / Service | Previous Timeout / Retry Behavior | Identified Gap | Updated Local Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **1. UI Trigger & Cancellation** | [`LearningHubPage.jsx`](file:///T:/Projects/careerforge-ai-main/client/src/pages/LearningHubPage.jsx) | No `AbortController`, clicked topic omitted `difficulty` arg, generated 8–10 Q&As in one call | Rapid clicks/Back navigation left orphaned requests running; oversized batch latency | Single-flight `AbortController` (`activeQuestionRequestRef`) cancels stale requests; **4-question initial batch** + **Load 4 More** incremental append; distinguishes error types |
| **2. Frontend HTTP Client** | [`api.js`](file:///T:/Projects/careerforge-ai-main/client/src/services/api.js) | `DEFAULT_API_TIMEOUT_MS = 35000`; Question Bank override `90000 ms`; `getApiError` generic | `35s`/`90s` Axios timeouts fired while server waited indefinitely; no `classifyApiFailure` | Axios Question Bank timeout set to **`45000 ms`** (> server `32000 ms`); added `classifyApiFailure(error)` distinguishing `frontend_timeout`, `provider_timeout`, `provider_rate_limit`, `provider_credits`, `provider_error`, `cancelled` |
| **3. Edge Proxy (Cloudflare / Render)** | `https://careerforge-ai-kb00.onrender.com` | Cloudflare reverse proxy (`server: cloudflare`) enforces ~100s origin response limit; Render free tier cold start ~26s when asleep | Waiting >90–100s risks Cloudflare `524` or blind browser cutoff | Server finishes/fails deterministically inside `32s`, comfortably under Cloudflare ~100s and Axios `45s` even with cold start |
| **4. Auth & Rate Limiting** | [`rateLimiters.js`](file:///T:/Projects/careerforge-ai-main/server/server/middleware/rateLimiters.js), [`authMiddleware.js`](file:///T:/Projects/careerforge-ai-main/server/server/middleware/authMiddleware.js) | `aiLimiter` (30 req/min/IP), `generalLimiter` (120 write req/min/IP), `protect` JWT + `User.findById` | None (fast when DB warm) | Preserved intact |
| **5. AI Controller & OpenAI SDK** | [`aiController.js`](file:///T:/Projects/careerforge-ai-main/server/server/controllers/aiController.js) | `new OpenAI(...)` default `timeout: 600000` (10m), `maxRetries: 2` (3 tries), unbounded `max_tokens`, no server abort, no `AI_FALLBACK_MODEL` | Hidden 2x retries + 10m socket timeout guaranteed Axios 90s expiry before provider errors returned | `maxRetries: 0`; server deadline (`AI_ASK_TIMEOUT_MS` default `28000 ms`, Question Bank `32000 ms`, max `50000 ms`) with `AbortController`; bounded `max_tokens` (`1200` QB, `2048` default); 1 controlled fallback (`AI_FALLBACK_MODEL`) or <=1s transient retry within budget; upstream `401` mapped to `502`; optional `saveHistory: false` |
| **6. Shared AI Engine (Reference)** | [`llm.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/llm/llm.js), [`aiEngine.js`](file:///T:/Projects/careerforge-ai-main/server/server/ai/services/aiEngine.js) | `maxRetries: 0`, explicit `timeoutMs` (45s), `AI_FALLBACK_MODEL`, `<think>` stripping, `maxTokens: 256` default (`ai.constants.js`) | Not used by `/api/ai/ask` (its strict `500`-token prompt budget would reject resumes/roadmaps without explicit overrides) | Reused `toAIProviderError`, `getProviderDiagnostics`, `redactDiagnostic`, and `responseText` directly inside `aiController.js` |

---

## 3. Render & OpenRouter Diagnostic Findings

### Directly Observed (Safe Unauthenticated Production Probes & Local Verification)
- **Request Reachability to Render (`POST /api/ai/ask`):** Probed `https://careerforge-ai-kb00.onrender.com/api/health` (`200 {"status":"ok"}` in `371 ms` initial, `73 ms` warm) and unauthenticated `POST /api/ai/ask` with `Origin: https://careerforge-ai-one.vercel.app` (`401 {"message":"Authentication required"}` in `179 ms`, CORS header present, `x-request-id` generated, `server: cloudflare`). Render routing and CORS work normally.
- **OpenRouter Model Catalog Check:** Queried public `https://openrouter.ai/api/v1/models`: default `openai/gpt-4o-mini` is active (`128,000` context, `16,384` max completion), whereas legacy fallback `arcee-ai/trinity-large-preview:free` documented in pre-release reports is not in the current active OpenRouter model listing.
- **OpenAI SDK Runtime Inspection:** Verified `new (require('openai'))` (`v6.39.0`) defaults to `timeout: 600000` and `maxRetries: 2`.

### Requires Render Dashboard Logs / Authenticated Runtime Inspection
- **Production `askAI` -> OpenRouter Wire Behavior & Configured `OPENROUTER_MODEL`:** Direct Render runtime logs, Render's configured `OPENROUTER_MODEL` / `AI_FALLBACK_MODEL` env values, and OpenRouter's live per-request HTTP status/latency cannot be inspected from this workspace (no Render dashboard credentials, Chrome `DevToolsActivePort` unavailable, and no production user account created).
- **Render Cold Start Contribution:** Prior live probe recorded ~26s cold start when dormant; current warm checks responded in `73–371 ms`. Because users already authenticated before opening `/learning-hub`, Render is typically warm (~26s cold start alone would not consistently cause `90,000 ms` timeouts), confirming slow OpenRouter generation + `openai@6` retry/10m-timeout behavior inside `askAI` is the primary driver.
- **Production Recommendation (No Silent Changes Made):** Confirm on Render Dashboard that `OPENROUTER_MODEL` points to a fast, non-throttled active model (e.g., `openai/gpt-4o-mini`) and optionally set `AI_FALLBACK_MODEL` to a second active fast model. Because `askAI` now emits structured `[AI_ASK] completed` / `[AI_ASK] failed` logs with `requestId`, `modelUsed`, `attempts[]`, `providerStatus`, and `providerMs`, the very next production call after deployment will pinpoint exact OpenRouter latency/status in Render logs.

---

## 4. Generation Efficiency Evaluation & Changes

- **Why the Previous Prompt Timed Out:** Requesting 8–10 multi-part Q&A objects with ~175–400 words each produced **~2,200–4,500+ output tokens** in a single non-streaming JSON response (plus unconstrained `max_tokens` and potential reasoning tokens).
- **Prompt & Batch Optimization Implemented:**
  - Introduced `buildQuestionBankPrompt` in [`questionBankHelpers.js`](file:///T:/Projects/careerforge-ai-main/client/src/utils/questionBankHelpers.js) with **`QUESTION_BANK_BATCH_SIZE = 4`** and **`QUESTION_BANK_MAX_TOKENS = 1200`**.
  - Compact per-item guidance (45–70 word answer, 25–40 word explanation, 20–35 word example, 15–25 word tip) cuts output tokens by **~55–65%** per request while keeping the exact `{ question, difficulty, answer, explanation, example, tip }` JSON structure needed for UI cards and PDF export.
  - Added **Load 4 More** (`append: true`) in [`LearningHubPage.jsx`](file:///T:/Projects/careerforge-ai-main/client/src/pages/LearningHubPage.jsx) passing recent question titles in `excludeQuestions` and deduplicating via `mergeUniqueQuestions`—so users get fast initial answers and can expand incrementally without resetting existing AI questions if a subsequent batch fails.
  - Passed `saveHistory: false` on Question Bank requests so structured JSON generations do not incur unnecessary `ChatMessage.create()` writes or pollute AI Assistant chat history.

---

## 5. Observability, Reliability & Files Modified

### Modified / Added Files (Local Only)
1. [`server/server/controllers/aiController.js`](file:///T:/Projects/careerforge-ai-main/server/server/controllers/aiController.js)
   - Configured `OpenAI` client with explicit bounded `timeout` and `maxRetries: 0`.
   - Added `executeAIReply` with server deadline (`AbortController`), client-disconnect cancellation (`res.on("close")`), `<think>` / `reasoning_content` extraction via `responseText`, explicit `max_tokens`, and single-shot `AI_FALLBACK_MODEL` / short-delay (`<=1.5s`) transient retry within remaining deadline.
   - Added safe stage-timing telemetry (`[AI_ASK] completed` / `[AI_ASK] failed` with `fileParseMs`, `providerMs`, `dbSaveMs`, `totalMs`, `attemptCount`, `attempts[]`, redacted errors, and `X-AI-Timing-Ms` response header).
   - Mapped upstream OpenRouter `401` (`AI_AUTH_FAILED`) to HTTP `502` so OpenRouter key issues never log out CareerForge users via the frontend 401 interceptor.
2. [`client/src/services/api.js`](file:///T:/Projects/careerforge-ai-main/client/src/services/api.js)
   - Added `classifyApiFailure(error)` and updated `getApiError` to clearly distinguish `frontend_timeout`, `provider_timeout`, `provider_rate_limit`, `provider_credits`, `provider_error`, `network_error`, and `cancelled`.
3. [`client/src/utils/questionBankHelpers.js`](file:///T:/Projects/careerforge-ai-main/client/src/utils/questionBankHelpers.js)
   - Added `QUESTION_BANK_BATCH_SIZE`, `QUESTION_BANK_MAX_TOKENS`, `buildQuestionBankPrompt`, `mergeUniqueQuestions`, and `isInvalidAiFormat` error tagging inside `parseTopicQuestionsReply`.
4. [`client/src/pages/LearningHubPage.jsx`](file:///T:/Projects/careerforge-ai-main/client/src/pages/LearningHubPage.jsx)
   - Added `AbortController` single-flight request deduplication & cleanup on Back navigation / unmount.
   - Configured Question Bank requests with server `timeoutMs: 32000`, Axios `timeout: 45000`, `purpose: "question_bank"`, `maxTokens: 1200`, `saveHistory: false`.
   - Added **Load 4 More** incremental batch button alongside **Refresh AI**, **Retry AI Generation**, and preserved **curated offline fallback** (`buildCuratedTopicFallback`).
5. Tests added/updated:
   - [`server/server/test/ai-ask-timeout-diagnostics.test.js`](file:///T:/Projects/careerforge-ai-main/server/server/test/ai-ask-timeout-diagnostics.test.js) *(new)*
   - [`client/test/learning-hub-mock-interview.test.mjs`](file:///T:/Projects/careerforge-ai-main/client/test/learning-hub-mock-interview.test.mjs)

---

## 6. Verification Results

- **Backend Test Suite (`server/server`: `$env:NODE_ENV="test"; npm test`):**
  - **PASS — 52 / 52 passing across 9 suites** (`0` failed, `0` skipped, `5855.68 ms`), including mocked `/api/ai/ask` tests for:
    - Real SDK initialization check (`maxRetries: 0`, explicit bounded `timeout`)
    - Successful AI response with `<think>` stripping, stage timings, and `saveHistory` toggle
    - OpenRouter / deadline timeout returning HTTP `408` (`AI_TIMEOUT`, `errorSource: "provider_timeout"`) in a single aborted attempt
    - OpenRouter `429` daily quota (`429 AI_DAILY_QUOTA_EXHAUSTED`, non-retryable) and short rate limit (`429 AI_RATE_LIMITED` + `Retry-After`)
    - OpenRouter `503` + `AI_FALLBACK_MODEL` recovery, upstream `502`, empty `AI_EMPTY_RESPONSE`, missing `OPENROUTER_API_KEY` (`503 AI_NOT_CONFIGURED`), and upstream `401` (`502 AI_AUTH_FAILED`)
- **Frontend Unit Tests (`client`: `node --test test/google-auth.test.mjs test/learning-hub-mock-interview.test.mjs`):**
  - **PASS — 10 / 10 passing** (`0` failed, `0` skipped, `534.83 ms`), covering `buildQuestionBankPrompt`, `mergeUniqueQuestions`, `classifyApiFailure`, `parseTopicQuestionsReply` (`isInvalidAiFormat`), curated fallback, retry wiring, and `AbortController` guards.
- **Frontend ESLint (`client`: `npm run lint`):**
  - **9 pre-existing errors, 0 warnings** across unrelated legacy files (`AIAssistant.jsx`, `Sidebar.jsx`, `ResumeAnalyzer.jsx`, `ProfilePage.jsx`, `SettingsPage.jsx`, `Signup.jsx`); **0 errors** in all modified files (`LearningHubPage.jsx`, `questionBankHelpers.js`, `api.js`).
- **Frontend Production Build (`client`: `npm run build`):**
  - **PASS — built in `770 ms`** (`1056` modules transformed).

---

## 7. Next Steps (Awaiting Approval)

1. Review the local changes above. No commits, pushes, deployments, or production environment changes have been made.
2. After commit/push/deploy (when authorized), inspect Render logs for `[AI_ASK]` timing entries and verify in Render Dashboard that `OPENROUTER_MODEL` is set to an active fast model (and optionally set a valid active `AI_FALLBACK_MODEL`).
