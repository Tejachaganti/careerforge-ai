# CareerForge AI V3 — Phase 1A Staging Functional Verification

**Verification date:** 2026-12-24 UTC  
**Target:** `https://careerforge-ai-staging.onrender.com` API only  
**Scope:** Non-destructive public GET requests and source/configuration inspection. No source, environment, database, or deployment changes were made.

## Status key and evidence limits

- **PASS** — the specific check returned the expected observable evidence. This does not imply the entire feature works.
- **FAIL** — a verified result contradicts the expected staging configuration or behavior.
- **BLOCKED** — the check requires a staging test account/token, preview URL, or an authenticated/provider-backed operation that was not available. A blocked check is not a verified product failure.
- **Priority** is the recommended stabilization priority, not a claim that a blocked workflow is broken.

Only two public health endpoints and the Google configuration endpoint were exercised. Four protected GET endpoints were called without credentials to check the authentication boundary. No signup, upload, AI generation, application mutation, or other data-changing operation was sent. Consequently, there is no database persistence evidence for product records.

## Environment inspection (values withheld)

Local repository configuration files were inspected without displaying secret values. These are **local checkout settings**, not proof of Vercel or Render staging settings:

- `client/.env` has `VITE_API_URL` set to host `localhost` with path `/api`; it does not target staging.
- `server/server/.env` contains non-empty local values for several provider/configuration keys, including MongoDB, JWT, OpenRouter, Google, email, and job search. Values were not printed or used.
- The local server file has no configured `REDIS_URL` or Judge0 API key; `CODE_EXECUTION_PROVIDER` is `docker`. Staging may differ.
- The repository root `.env.local` contains a Vercel OIDC token. Its value was not printed or used.
- A staging Vercel preview URL and dedicated staging test account/token were not supplied. No local credential was used against staging.

## Observed staging checks

| Check | Request | Status and response | Persistence/provider evidence | Result |
|---|---|---|---|---|
| API process health | `GET /api/health` | HTTP 200, `{"status":"ok"}` | No database operation | **PASS** (Low) |
| Dependency readiness | `GET /api/ready` | HTTP 200, `ready:true`; MongoDB `ready`, `readyState:1`; Redis `ready` | Server readiness implementation performs Mongo ping and Redis queue connection/ping checks. No application record created. | **PASS** for Mongo/Redis readiness at check time (High) |
| Google OAuth configuration | `GET /api/auth/google/config` | HTTP 200, `data.configured:false` | Public configuration response only; no Google token exchange | **FAIL** (High) |
| Protected API boundary | `GET /api/profile`, `/api/resumes/history`, `/api/coding/capability`, `/api/learning-agent/context` without JWT | Each returned HTTP 401 | No data returned or modified | **PASS** for unauthenticated rejection only (Medium) |

The readiness result establishes MongoDB and Redis reachability at one point in time. It does **not** establish BullMQ enqueue/consume behavior, worker liveness, or application-level persistence. `/api/health` is a process health response, not an AI/provider test.

## Feature-by-feature smoke-test matrix

### 1. Authentication — overall **FAIL / BLOCKED**, Priority High

| Workflow | Frontend | API | Result/evidence | Persistence and dependency | Root cause / smallest safe fix / regression |
|---|---|---|---|---|---|
| Registration | `/signup` | `POST /api/auth/signup` | **BLOCKED** — not called; creates a user record and no dedicated test identity was supplied. | MongoDB write; no record evidence. | Provide an approved staging-only test account or isolated disposable tenant. Regression: signup validation, duplicate email, and tenant ownership tests. |
| Login and JWT | `/login` | `POST /api/auth/login` | **BLOCKED** — no staging credentials. | MongoDB read; JWT signing requires staging `JWT_SECRET`. | After test credentials are supplied, verify response token, use it only against staging, and verify `/api/profile`. Regression: auth service and protected-route tests. |
| Google configuration/sign-in | Login Google button | `GET /api/auth/google/config`; `POST /api/auth/google` | **FAIL** — public config endpoint returned 200 with `configured:false`; token exchange not attempted. | Requires Render `GOOGLE_CLIENT_ID`, matching browser OAuth client/origin, and a valid Google ID token. | Verified root cause is staging reports Google unconfigured; the precise Render variable state is not directly visible. Configure the correct staging client ID in Render, then verify config and token exchange. Regression: Google config and mocked OAuth verification/linking tests plus staging sign-in. |
| Profile retrieval/logout | Authenticated shell | `GET /api/profile`; logout is client-side token/user removal | **BLOCKED** — profile returned 401 without JWT. Logout was not exercised in an authenticated browser. | Profile persistence is MongoDB-backed; logout has no server revocation endpoint in the inspected client flow. | Requires test token and Vercel preview URL. Regression: profile ownership and client logout/cache clearing tests. |

### 2. Resume Intelligence — **BLOCKED**, Priority High

Frontend: `/resume-analyzer`, `/resume-history`. Routes: `POST /api/resumes/upload`, `GET /api/resumes/history`, `GET /api/resumes/compare`, `POST /api/resumes/:id/chat`, plus export/delete. No authenticated request was made. Upload validation, parsing, ATS results, history persistence, and resume Q&A are all unverified. Dependencies include staging MongoDB, OpenRouter, and embedding/vector capability for retrieval (with documented lexical/text fallbacks). Smallest safe verification: use an approved test account and a synthetic non-personal resume; retain the resulting test record for inspection rather than deleting data. Regression: upload validation, parser/ATS, owner-scoped history/chat, and provider-unavailable tests.

### 3. Job Intelligence — **BLOCKED**, Priority High

Frontend: `/opportunities`. Routes include `GET /api/job-search/search`, `/search/ranked`, `GET/POST /api/jobs`, `POST /api/job-agent/match`, and `/api/job-agent/applications*`. Search, filtering, eligibility, matching, recommendations, and application persistence were not called. Live job search may require Adzuna; recommendations/matching and application preparation may require AI and MongoDB. No application record was created. Smallest safe verification: run search and matching read paths with a test profile, then create one clearly labelled test application only after an isolated test account is available. Regression: search provider fallback, matching contract, application owner scoping and persistence.

### 4. Career Intelligence — **BLOCKED**, Priority High

Frontend: `/profile`, `/skill-gap`, `/career-roadmap`, `/skill-progress`, dashboard. Routes include `/api/profile`, `/api/profile/evidence`, `/api/career-agent`, `/api/skills/progress`, and learning/practice performance endpoints. Only the unauthenticated profile guard was observed (401). Skill-gap, roadmap, shared career context, and progress writes were not tested. MongoDB and source evidence (profile/resume/activity) are required; AI may be required for generated recommendations. Smallest safe verification: read context for a test user with synthetic profile/resume evidence, run one analysis, and verify progress through a subsequent GET. Regression: context aggregation, user scoping, and progress read-after-write tests.

### 5. Coding Platform — **BLOCKED**, Priority High

Frontend: `/coding`. Routes: `GET /api/coding/capability`, `/problems`, `/problems/adaptive`, `POST /api/coding/submissions`, and `POST /api/coding/submissions/:submissionId/execute`. `GET /api/coding/capability` without JWT returned 401, which verifies protection only; no capability payload or Judge0 call was observed. Problem retrieval, adaptive selection, submission persistence, Judge0 connectivity, and execution result handling remain unverified. Required dependencies: staging MongoDB and configured Judge0 settings. Smallest safe verification: authenticated capability and problem reads first; then run a harmless bounded sample problem with test code. Regression: provider selection, timeout/output limits, persistence, and provider failure tests.

### 6. Adaptive Practice — **BLOCKED**, Priority Medium

Frontend: `/practice`. Routes: `POST /api/practice/session`, submit, history, performance; learning practice also uses `/api/learning-agent/practice/*`. No authenticated calls were made. Question generation, validation, duplicate detection in the deployed process, session persistence, answer submission, and performance aggregation are unverified in staging. OpenRouter may be required for generated questions; MongoDB is required for stored sessions/attempts. Smallest safe verification: create a short session with a test user and inspect returned question IDs and history. Regression: semantic duplicate, user history isolation, evaluation, and persistence tests.

### 7. Learning Hub — **BLOCKED**, Priority Medium

Frontend: `/learning`, `/ai-tutor`, `/youtube-learning`. Routes: `/api/learning-agent/topic/generate`, `/session/start`, `/session/evaluate`, `/context`, `/content/youtube`, `/content`, `/content/:contentId/question`. The representative context endpoint returned 401 without JWT; no AI or transcript workflow was called. Dynamic topic generation, explanation/follow-up quality, session persistence, learning progress, YouTube transcript retrieval, and grounded Q&A are unverified. Dependencies: MongoDB, OpenRouter, transcript availability, and optionally embeddings. Smallest safe verification: test a synthetic topic, then a public video known to have captions, checking returned evidence/citations and saved progress. Regression: grounding, transcript failure, session ownership, and progress tests.

### 8. Email and Cover Letter Agent — **BLOCKED**, Priority Medium

Frontend: `/cover-letter`, `/email-letter`, application workspace. Routes: `POST /api/job-agent/application/generate-message`, `/improve-message`, `/prepare`, plus application approval routes. No authenticated generation or write was performed. Personalization, draft persistence, and approval flow are unverified. Requires test profile/job data, MongoDB, and AI for generation. Resend may be used for transactional email, but generated application drafts do not by themselves prove email delivery. Smallest safe verification: generate and improve a draft against synthetic job/profile data, then verify persistence and approval state. Regression: evidence grounding, no unsupported claims, approval gating, and draft ownership tests.

### 9. Interview Preparation and Analytics — **BLOCKED**, Priority Medium

Frontend: `/interview-prep`, `/analytics`. Routes: `/api/interview/session`, start/submit/follow-up/complete, history/performance. Analytics currently aggregates `/api/jobs`, `/api/profile`, `/api/resumes/history`, and `/api/career-agent` in the client; no dedicated analytics route was found. Interview lifecycle, AI question generation/evaluation, performance history, and chart accuracy were not tested. Dependencies: MongoDB and AI for generated/evaluated interview turns. Smallest safe verification: complete one synthetic interview and compare its history/performance response with analytics source values. Regression: interview scoring and aggregation consistency tests.

### 10. Infrastructure — mixed; see observed checks above

| Capability | Result | Notes |
|---|---|---|
| MongoDB readiness | **PASS** | `/api/ready` reported state 1 and ready. This is not proof of feature-specific persistence. |
| Redis connectivity | **PASS** | `/api/ready` reported ready; readiness code pings Redis when the queue is available. |
| BullMQ enqueue/consume | **BLOCKED** | Readiness does not enqueue a workflow or prove worker consumption. |
| Background worker health | **BLOCKED** | No public worker health endpoint was identified in the inspected API. Worker process status was not available from Render. |
| OpenRouter connectivity | **BLOCKED** | `/api/ai/test` is behind auth and its source describes configuration/initialization health only; no authenticated staging token or paid/live AI request was available. |
| Google authentication | **FAIL** | `/api/auth/google/config` says not configured. |
| Judge0 capability/connectivity | **BLOCKED** | Coding capability is protected and no token was supplied. No execution request was sent. |
| Vercel preview/browser integration | **BLOCKED** | Preview URL was not supplied; frontend-origin, CORS, OAuth-origin, and browser flow were not exercised. |

## Verified failures vs untested capabilities

**Verified failure:** staging Google auth configuration endpoint reports `configured:false`. Configure/confirm the Render staging Google client ID, then repeat the public config check and authenticated OAuth flow.

**Untested, not failures:** all authenticated product workflows; AI generation and OpenRouter connectivity; Judge0; worker liveness and BullMQ consumption; transcript retrieval; application draft persistence; Vercel preview behavior; and feature-level database writes. The ready check only demonstrates MongoDB and Redis readiness at the time of the request.

## Recommended order and regression coverage

1. **Stabilize authentication first.** Supply a dedicated staging test account and preview URL, configure Google for the staging origin, and verify email/password login, JWT-protected profile, Google sign-in, and client logout. This unlocks the rest of the matrix without using local or production credentials.
2. Verify resume upload/RAG and job matching/application draft with synthetic user data; these are the core input-to-opportunity workflows.
3. Verify coding capability and bounded Judge0 execution, then practice/learning persistence.
4. Verify interview and analytics consistency.
5. Add explicit worker liveness and workflow enqueue/consume evidence to staging operations checks.

For each verified workflow, add or retain regression coverage for endpoint contract, user ownership, provider-unavailable behavior, and persistence/read-after-write. Keep live-provider smoke checks separately gated from deterministic unit tests.

**Highest-priority feature to stabilize:** authentication, specifically staging identity/configuration and protected-session verification. The only direct application configuration failure found is Google OAuth disabled; the lack of a staging test account/token currently blocks verification of every protected workflow.
