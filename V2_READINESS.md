# CareerForge AI V2 readiness

**Audit date:** 2026-10-21  
**Purpose:** Record what was checked locally, what was repaired, and what still needs attention before a V2 deployment.

CareerForge is being prepared as a flagship career workspace. This report distinguishes local verification from external integrations that require production credentials or infrastructure.

## Verification performed

| Check | Result |
|---|---|
| Backend automated suite | **714 passed, 0 failed, 4 skipped** (`npm test`, server package). Database integration skips because Atlas is not reachable from this environment; an optional live provider test is also skipped. |
| Client automated suite | **340 passed, 0 failed** (single-worker Vitest run). |
| Client production build | Passed. The Learning Hub page is now about **370 KB** minified (about 100 KB gzip), with its nine large curricula emitted as separate cached chunks. No output chunk exceeds 500 KB. |
| Client lint | **Clean:** `npm run lint` exits 0 with no errors or warnings. |
| Live service verification | Not performed. MongoDB Atlas was unavailable here, and live AI, email, job search, push, and code execution depend on external credentials/services. |

The backend tests exercise domain logic and route contracts. They do not prove a deployed database, provider account, queue, email sender, or sandbox is correctly configured.

## Repairs and cleanup in this pass

- Fixed YouTube tutor timestamp citation normalization. A citation such as `[07:07]` could build an invalid regular expression and turn a valid response into HTTP 500.
- Fixed follow-up questions that mention a prior concept title: historical summaries no longer trigger an unverified-concept response before transcript retrieval.
- Improved unsupported-evidence wording and made the multilingual tutor prompt explicit about natural language and preserving technical terms.
- Updated the resume matching workspace to read saved resumes from the canonical `/api/resumes/history` endpoint.
- Tightened resume chat input validation and restricted supplied conversation history to bounded user/assistant turns.
- Changed the Google OAuth and Notes/Tasks integration tests to skip quickly when a configured MongoDB URI is unreachable. They still run when a database is available.
- Made the Judge0 capability test supply a test key, so it checks provider selection without depending on machine credentials.
- Removed unused full-page Assistant and Command Center implementations. Their current entry points are the global Copilot and dashboard.
- Replaced the sidebar status badge and duplicate Settings link with neutral workspace identity.
- Removed unused Learning Hub imports, state, and resource filtering that had no rendered consumer.
- Split each flagship curriculum into its own production chunk, reducing the Learning Hub page chunk from about 1.01 MB to about 370 KB without changing the synchronous search contract.
- Removed unused client declarations across the resume, practice, dashboard, question-bank, coding, and Copilot workspaces. The client now has no unused-variable or undefined-name lint findings.
- Connected coding progress totals to the existing stats endpoint, showing the returned counts with history-derived fallbacks. Added a loading state to historical practice review and speech-language selection to Copilot settings.
- Passed detected source-language context into communication translation prompts, expanded curriculum search to prerequisites and practice/coding topics, and moved speech-text formatting into a standalone utility.
- Replaced the default browser title with CareerForge AI branding and added description and theme metadata.
- Corrected the mobile landing layout after testing with a 390px emulated device viewport; the page now fits the viewport, and the menu opens and closes from navigation actions. Added regression tests for menu behavior and the sample-dashboard disclosure.
- Removed unsubstantiated capability and outcome claims from public landing and signup copy; the dashboard figures are explicitly labeled as illustrative.
- Replaced the oversized, phase-heavy root README and architecture document with focused setup, product, and module-boundary guides.
- Made Opportunities tabs URL-derived, simplified Practice Center session timing and refresh behavior, tied question bank mounting to its topic, and removed redundant synchronized state from the application message workspace.
- Made JobTracker tab, stage-filter, and deep-linked selection state URL-derived; keyed Learning Hub quiz progress by lesson; and moved coding, notes, and sidebar data loads to response-driven state updates.
- Removed the exact duplicate dashboard screenshot and the root-level duplicate Monaco dependency; the client package remains the owner of its editor dependency.

## Release prerequisites

1. Review whether synchronous curriculum search can safely become on-demand without breaking course discovery and navigation.
2. Run a browser smoke pass on staging with a reachable MongoDB instance, a fresh JWT secret, and a working AI provider. Verify signup/login, resume upload and RAG chat, job matching, and an application draft.
3. If durable workflows are enabled, configure Redis and verify the separate worker. If code practice execution is enabled, configure and validate a real Docker or Judge0 sandbox.
4. Configure production `CLIENT_URL` and client `VITE_API_URL`, provider credentials, email and VAPID settings as needed, and MongoDB network access. Keep credentials out of the repository.

## Capabilities that remain provider-dependent

- OpenRouter powers live AI generation. Without usable credentials/credits, grounded deterministic fallbacks are available for some features, but live generated responses are not.
- MongoDB is required for persistent accounts and user data. Atlas vector search is optional; the knowledge layer has persistent similarity and lexical fallbacks.
- Redis is required for durable BullMQ workflows. Queue-backed work should be treated as unavailable if Redis is not configured.
- Adzuna enables live job search; otherwise the app can use its curated fallback data.
- Docker or Judge0 is required for genuine sandboxed code execution. Mock execution is not a production substitute.
- Web search, transactional email, push notifications, and speech transcription require their respective provider configuration.
- The product prepares and tracks applications. External job portals are only supported where an explicit adapter is configured; unsupported portals require manual submission.

## Deployment shape

- **Client:** static Vite build from `client`, publish `client/dist`; SPA fallback is configured in `client/vercel.json`.
- **API:** Node service from `server/server` using `npm start`.
- **Worker:** separate process using `npm run worker` when Redis workflows are enabled.
- **Database:** MongoDB Atlas or an appropriately secured MongoDB deployment.

Do not describe V2 as deployment-ready until the release prerequisites above are verified in staging. No production deployment was performed as part of this audit.
