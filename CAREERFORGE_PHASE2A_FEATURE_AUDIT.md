# CareerForge AI V3 — Phase 2A: Complete Feature Verification Readiness Audit

**Date:** 2026-12-24  
**Scope:** Read-only source, route, model, configuration-name, and test-inventory audit. No staging feature workflows or tests were executed in this phase. No database or production data was accessed or changed.

## 1. Executive summary

CareerForge has source implementations for the requested modules: job discovery and matching, career evidence/context, coding, practice, structured and video learning, application preparation/approval, and dashboard/analytics. The backend uses authenticated Express route groups, services, and user-scoped MongoDB records. AI and infrastructure capabilities depend on provider configuration.

**Staging status is unverified for authenticated feature workflows.** The latest staging checks found the Google config endpoint and CORS working for the supplied Preview origin, but automated access to the Preview still receives Vercel SSO and no dedicated QA account/session is available. Do not classify protected modules as failed on that basis.

This audit identifies two product-integrity items for staging verification:

- Verify `source`/capability metadata and visible wording whenever AI falls back to curated, deterministic, or unavailable behavior. A successful response alone does not prove a live AI result.
- Legacy saved jobs (`Job`, `/api/jobs`) and agent applications (`JobApplication`, `/api/job-agent/applications`) are separate records/status models. Dashboard/Analytics currently fetch `/api/jobs`, so compare their counts with the newer application flow rather than assuming they are identical.

## 2. Complete module inventory

Status terms: **Implemented** means source paths exist; **Partially implemented** means the requested product behavior is split, conditional, or not fully unified; **Unverified** means staging runtime behavior has not been established. These are source/readiness labels, not live pass/fail results.

### 2.1 Job Intelligence

| Area | Inventory |
|---|---|
| Status | **Implemented; staging unverified.** Search, matching, eligibility, recommendations, saved jobs, alerts, and applications have separate paths. Live search and AI work depend on providers. |
| Frontend | `/opportunities` is canonical. Legacy `/jobs`, `/job-tracker`, `/job-match`, `/job-match-analyzer`, and `/applications` redirect into it. Main components include `SmartJobFilter`, `JobDetailSlideover`, `ExternalJobMatchAnalyzer`, `JobTracker`, `SavedJobAlertsPanel`, and `ApplicationDetailDrawer`. |
| API | `GET /api/job-search/search`; `GET /api/job-search/search/ranked`; `GET /api/job-agent/jobs`; `POST /api/job-agent/match`; `GET/POST /api/jobs`; `PUT/DELETE /api/jobs/:id`; `GET/POST/PUT/PATCH/DELETE /api/job-alerts*`; `GET /api/job-agent/applications*`. |
| Services/models | Search, normalization, filters, match scoring, job analysis, ranking, eligibility, recommendation, job-agent, tracking, and alert services. `Job`, `JobApplication`, `SavedJobAlert`; shared `careerContext.service` feeds personalized flows. |
| External/config | MongoDB. Live Adzuna discovery uses `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, optional `ADZUNA_COUNTRY`. OpenRouter is needed for provider-backed analysis/message generation; source also contains curated/fallback search behavior. |
| Expected success | Search returns correctly filtered jobs with source metadata; ranked results use the authenticated profile/context; match output includes evidence, missing skills, eligibility checks and clear insufficiency states; saved/application records are scoped to the QA user and readable after save. |
| Observable failure | 401 without auth; provider-unavailable status or clearly identified curated fallback; no silently invented live jobs or unsupported match evidence; validation errors for invalid filter/status; persistence/read-after-write mismatch. |
| Safe staging case | First do read-only search and ranking with a populated QA profile. Check response source and provider capability. If persistence is later authorized, save one clearly identifiable test job/application and verify owner-scoped readback; do not delete records or submit an application. |
| Existing tests | Client `opportunities.test.jsx`; server `job-search-e2e.test.js`, `job-match-e2e.test.js`, `job-agent.test.js`, `autonomous-job-agent-e2e.test.js`, `application-agent-e2e.test.js`, `application-agent-gap-completion.test.js`, `job-normalization-regression.test.js`. |

### 2.2 Career Intelligence

| Area | Inventory |
|---|---|
| Status | **Implemented; staging unverified.** Career context is a service aggregation, not a separate `CareerContext` model. |
| Frontend | `/dashboard`, `/profile`, `/career-roadmap`, `/skill-gap`, `/skill-progress`. `CareerRoadmap` combines profile, career-agent, and skill-progress data; `SkillGapAnalyzer` uses `useCareerAgent`. |
| API | `GET /api/career-agent`; `GET /api/career-agent/command-center`; settings/actions under `/api/career-agent/*`; `GET/PUT /api/profile`; `GET /api/profile/evidence`; `POST /api/profile/evidence/compare`; `GET /api/skills/progress`; `POST /api/skills/extract-skills`. |
| Services/models | `careerContext`, `careerAgent`, career evidence/intelligence/readiness/role-fit/skill-gap/next-best-action services; performance bridges/adapters. Aggregates `Profile`, resumes, `Job`, coding submissions, `LearningProgress`, practice/interview/communication results and optional GitHub/LinkedIn/portfolio analyses. |
| External/config | MongoDB. OpenRouter may be used by AI-assisted actions. `GITHUB_TOKEN` and relevant provider access are optional for some external profile analysis; user-supplied profile links/evidence are still needed. |
| Expected success | Profile fields and target role remain consistent across profile/career context; gaps cite available evidence or state that evidence is insufficient; roadmap shows real gaps/progress; learning progress remains scoped to the QA user and is visible on repeat read. |
| Observable failure | Missing profile/evidence is represented as incomplete/insufficient rather than a fabricated score; API errors surfaced in UI; any mismatch between roadmap, skill progress, and career-agent response recorded as a contract/data-consistency issue. |
| Safe staging case | Read `/profile`, `/career-agent`, and `/skills/progress` first. Compare target role/skills and returned evidence. If progress mutation is authorized, complete one synthetic learning/practice item and verify the changed skill through a subsequent GET. |
| Existing tests | `career-agent.test.js`, `career-evidence.test.js`, `career-evidence-security.test.js`, `career-learning-contract.test.js`, `profile-intelligence-e2e.test.js`, `profile-analyzers.test.js`, `skill-progress-e2e.test.js`; frontend coverage also appears in `frontend.test.jsx` and `browserQaDefects.test.jsx`. |

### 2.3 Coding Platform

| Area | Inventory |
|---|---|
| Status | **Implemented; execution-provider dependent and staging unverified.** |
| Frontend | `/coding`; `CodingPlatformPage`, Monaco `CodeEditor`, problem catalogue, submission/history and stats views. UI language choices are Python, JavaScript, Java, and C++. |
| API | `GET /api/coding/capability`; `GET /api/coding/problems`, `/problems/:id`, `/problems/adaptive`, `/problems/random`, `/problems/interview`, `/problems/stats`; `POST /api/coding/submissions`; `POST /api/coding/submissions/:submissionId/execute`; `GET /api/coding/submissions` and `/:submissionId`. |
| Services/models | Problem catalogue/selection, submission, execution and review services; `CodingProblem`, `CodingSubmission`. Docker and Judge0 adapters normalize results. |
| External/config | MongoDB. `CODE_EXECUTION_PROVIDER` selects execution. Judge0 requires `JUDGE0_RAPID_API_KEY` (aliases `JUDGE0_RAPIDAPI_KEY`/`RAPIDAPI_KEY`); optional base/host variables include `JUDGE0_BASE_URL`, `JUDGE0_API_URL`, `JUDGE0_HOST`. Docker requires a working, safely configured host. |
| Expected success | Capability says `available:true`, `isReal:true` for actual execution; problems match advertised languages; a bounded sample submission persists under the QA user; run/submit result correctly distinguishes accepted, wrong answer, compile/runtime error and time limit. |
| Observable failure | Capability reports unavailable; submission is rejected with a clear 503 before execution; unsupported language is explicit; provider timeout/error is not shown as accepted. Mock execution is not proof and is disabled for production. |
| Safe staging case | Read capability/catalogue first. Execute only a harmless bounded sample problem if capability confirms a real provider. Use no secrets or personal code; inspect submission and history. Do not run arbitrary stress/resource-exhaustion code. |
| Existing tests | `coding-e2e-reliability.test.js`; coding-selection/e2e test files and `verify-live-coding.js` also exist outside the normal `test/**/*.test.js` pattern, so treat those separately and inspect their write behavior before any run. |

### 2.4 Adaptive Practice

| Area | Inventory |
|---|---|
| Status | **Partially implemented; staging unverified.** Generation, validation, history-aware duplicate filtering, evaluation, performance, and recommended next difficulty exist. The code returns `recommendedDifficulty`; verify whether the UI carries that recommendation into the next session rather than assuming automatic adaptation. |
| Frontend | `/practice`; `PracticeCenterPage`, history review, performance charts, configurable topic/type/difficulty. |
| API | `POST /api/practice/session`; `POST /api/practice/session/:sessionId/submit`; `GET /api/practice/session/:sessionId`; `GET /api/practice/history`; `GET /api/practice/performance`. Question-bank generation also exists at `POST /api/ai/question-bank/generate` and saved-bank reads. |
| Services/models | Practice question generation, validator, uniqueness/history, scoring/session and performance services; `PracticeAttempt`. Learning-specific practice uses `/api/learning-agent/practice/start` and `/submit`, with `LearningSession`/progress services. |
| External/config | MongoDB for history and attempts. `PRACTICE_AI_MODE=ai|hybrid` enables live generation through configured AI; default source behavior is curated. OpenRouter is required for real AI candidates. |
| Expected success | Session question IDs/text are valid and unique against the user’s prior history and within the current batch; answers are scored; history/performance reads reflect the session; `recommendedDifficulty` follows result/difficulty rules. Response/source distinguishes AI, hybrid, or curated content. |
| Observable failure | Provider failure falls back to curated questions—must be labelled honestly, never presented as live AI; insufficient unique questions is explicit; cross-user history must not leak or suppress another user’s content; invalid answer/session gets a clear error. |
| Safe staging case | Read current history/performance, create one short QA session, verify question source and duplicates, submit synthetic answers, then read result/history/performance. Keep the created test record; do not delete it. |
| Existing tests | `practice-engine-v2.test.js`, `practice-question-uniqueness.test.js`, `practice-communication-interview-contract.test.js`, plus question-bank generator/reliability/malformed tests. |

### 2.5 Learning Hub

| Area | Inventory |
|---|---|
| Status | **Partially implemented; staging unverified.** Structured courses/path content is substantially bundled in the frontend, while generated topic/session/progress data is server-backed. Conversational tutoring is available for YouTube content, but is not a single durable course-scoped chat system. |
| Frontend | `/learning` and topic/path/course variants; `/ai-tutor`; `/youtube-learning`. `LearningHubPage`, `QuestionBankHub`, `AITutorPage`, `YouTubeLearningPage`. |
| API | `/api/learning-agent/context`; `/topic/generate`, `/topic/progress`; `/session/start`, `/session/evaluate`; `/practice/start`, `/practice/submit`; `/next-action/execute`; `/content/youtube`, `/content`, `/content/:contentId`, `/content/:contentId/question`, `/content/:contentId/reindex`. Question bank via `/api/ai/question-bank/*`. |
| Services/models | Dynamic learning, session/evaluation/practice/progress, resource, transcript, summary, chunking, RAG index/retriever; `LearningSession`, `LearningProgress`, `LearningContent`, `LearningChunk`, `VectorDocument`. Course and path catalogs/curricula are in client curriculum modules; no general persisted course/path catalog model was found. Course lesson completion also uses localStorage and syncs some completion to server skill progress. |
| External/config | MongoDB. OpenRouter or OpenAI-compatible configuration for real generation; learning summaries accept `OPENROUTER_API_KEY` or `OPENAI_API_KEY`. `LEARNING_AI_MODE` and `LEARNING_BATCH_AI` affect behavior. Transcript workflow depends on a video having an accessible transcript; embeddings/vector store configuration is needed for semantic retrieval, with documented non-vector fallbacks. |
| Expected success | Static course material is presented as structured curriculum, not claimed as newly generated AI. Dynamic topic/quiz and tutor explanations cite real generated or transcript evidence. Session/progress persists for the same QA user; video answers remain grounded in retrieved transcript/chunks. |
| Observable failure | AI disabled/mock mode is disclosed; generation errors are not disguised as AI output; missing transcript returns a clear unsupported/unavailable result; retrieval with no relevant evidence says so rather than inventing content; local completion and server progress divergence is reported. |
| Safe staging case | First read learning context/progress. Test one topic generation and follow-up. Separately test a public video with known captions, verify saved content and grounded question answer/source timestamps. Avoid reindexing unless a QA content record is intentionally created. |
| Existing tests | `dynamic-learning.test.js`, `learning-ecosystem-e2e.test.js`, `learning-resource-engine-v2.test.js`, `learning-question-bank-canonical.test.js`, `youtube-ai-tutor-flagship.test.js`, `youtube-tutor-grounding.test.js`, `youtube-tutor-qa-fix.test.js`, embedding/indexing/status tests; frontend `learningQuestionBankE2E.test.jsx`, `dynamicQuestionBank.test.jsx`, `youtubeTranscriptComponent.test.jsx`. |

### 2.6 Application Agent

| Area | Inventory |
|---|---|
| Status | **Implemented; provider-dependent and staging unverified.** Preparation, generated messages, edits, package retrieval, approval, status, export, and provider-aware submission paths exist. |
| Frontend | `/cover-letter`, `/email-letter`, and Opportunities application view. `ApplicationMessageWorkspace`, `CoverLetterGenerator`, `ApplicationDetailDrawer`. |
| API | `POST /api/job-agent/application/generate-message`; `/improve-message`; `/prepare`; `GET /api/job-agent/applications`, `/:id`, `/:id/package`, `/:id/resume`; `POST /:id/approve`; `POST /:id/submit`; `PATCH /:id/status`. |
| Services/models | Application messaging, job application preparation/tracking, tailored resume export and submission adapters; `JobApplication`, optionally `Resume` and `Profile`. Statuses include draft/review/approved/submission outcomes. Submission service checks approval before external submission. |
| External/config | MongoDB and OpenRouter for generated/personalized writing. Real email delivery requires `RESEND_API_KEY` and `EMAIL_FROM` plus employer recipient. Greenhouse/Lever require partner credentials (`GREENHOUSE_API_TOKEN`, `LEVER_API_KEY`); Workday is explicitly unsupported for automated CAPTCHA/interactive submission. |
| Expected success | Draft reflects supplied job and verified candidate evidence; improvement preserves facts; prepared application persists as reviewable; approval changes status; no external action occurs before approval; unsupported providers remain manual/unsupported. |
| Observable failure | AI/provider unavailable is surfaced; missing recipient or API key does not pretend email was sent; duplicate submission is prevented; unapproved submission is rejected; unsupported portal offers package/manual path. |
| Safe staging case | Use synthetic job/profile data, generate and improve a draft, prepare one QA application, read package/status, then test approval state if write testing is authorized. **Do not call submit or send email** in the initial smoke pass. No cleanup/delete unless separately approved. |
| Existing tests | `application-agent-e2e.test.js`, `application-agent-gap-completion.test.js`, `cover-letter-flagship.test.js`, `cover-letter-email-messaging.test.js`, `autonomous-workflows.test.js`. |

### 2.7 Dashboard and Analytics

| Area | Inventory |
|---|---|
| Status | Dashboard is **implemented**; analytics is **partially implemented**; staging/data consistency is **unverified**. |
| Frontend | `/dashboard` with career snapshot, readiness, next actions, activity, job/application, learning/practice and agent cards; `/analytics` with charts and derived profile/pipeline metrics. |
| API | Dashboard/Analytics aggregate `GET /api/jobs`, `/api/profile`, `/api/career-agent`, `/api/resumes/history`; cards additionally query domain endpoints (workflows, notifications, practice/interview/performance as mounted). There is no dedicated analytics endpoint/model. |
| Services/models | Dashboard is a client aggregation. Source data comes from Profile, Job, Resume/ATS, career context and domain activity. |
| External/config | Inherits MongoDB/auth dependencies of queried APIs; some cards reflect provider-backed domain results. No analytics-only provider. |
| Expected success | Loading and partial failure are visibly handled; each chart is traceable to API data; metrics reconcile with source records and labels distinguish unavailable/empty data from zero. |
| Observable failure | One failed request silently produces an incomplete aggregate; stale local resume score or illustrative data appears as current; application totals diverge because dashboard uses `Job` while agent flow uses `JobApplication`. |
| Safe staging case | Read each source endpoint and record a small QA snapshot, then compare dashboard/analytics counts and score against source responses. Do not create/delete records merely to force chart data. |
| Existing tests | `phase19-dashboard-voice-navigation-e2e.test.js`; client `frontend.test.jsx`, `browserQaDefects.test.jsx`. No dedicated AnalyticsPage contract test was identified by filename. |

## 3. Frontend/backend endpoint map

All module routes listed below are protected and require the staging JWT unless noted otherwise.

| Module | Canonical frontend | Main API surface |
|---|---|---|
| Jobs | `/opportunities` | `/api/job-search/search*`, `/api/job-agent/jobs`, `/api/job-agent/match`, `/api/jobs*`, `/api/job-alerts*`, `/api/job-agent/applications*` |
| Career | `/dashboard`, `/profile`, `/career-roadmap`, `/skill-gap`, `/skill-progress` | `/api/profile*`, `/api/career-agent*`, `/api/skills/progress`, `/api/profile/evidence*` |
| Coding | `/coding` | `/api/coding/capability`, `/problems*`, `/submissions*` |
| Practice | `/practice` | `/api/practice/session*`, `/history`, `/performance`; `/api/ai/question-bank*` |
| Learning | `/learning*`, `/ai-tutor`, `/youtube-learning` | `/api/learning-agent/context`, `topic/*`, `session/*`, `practice/*`, `content*`; `/api/ai/question-bank*` |
| Application | `/cover-letter`, `/email-letter`, `/opportunities?view=applications` | `/api/job-agent/application/*`, `/api/job-agent/applications*` |
| Dashboard/Analytics | `/dashboard`, `/analytics` | Aggregated `/api/jobs`, `/profile`, `/career-agent`, `/resumes/history`, plus card-specific protected endpoints |

## 4. Dependency matrix

| Dependency | Used by | Config names / readiness requirement | Verification note |
|---|---|---|---|
| MongoDB | All persisted user/profile/job/resume/coding/practice/learning/application data | `MONGO_URI`; server startup/readiness | `/api/ready` was previously observed ready, but it does not prove module read/write contracts. |
| JWT/auth | All protected module endpoints | `JWT_SECRET`, optional `JWT_EXPIRES_IN`; user account | Current Phase 2A blocker is Preview SSO/test account, not evidence that modules fail. |
| OpenRouter/OpenAI-compatible | Job match/analysis, dynamic practice, dynamic learning, interview/application writing | `OPENROUTER_API_KEY`, optional `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`; some learning summaries support `OPENAI_API_KEY` | Use actual provider-backed outputs and provenance; do not treat deterministic/curated fallback as live AI. |
| Embeddings/vector retrieval | Resume and YouTube RAG | `AI_EMBEDDINGS_PROVIDER`, `AI_EMBEDDINGS_API_KEY`, `AI_EMBEDDINGS_BASE_URL`, `AI_EMBEDDINGS_MODEL`, `AI_VECTOR_STORE_PROVIDER`, optional `ATLAS_VECTOR_INDEX_NAME` | Atlas vector search is optional in source; verify retrieval evidence/source IDs and documented fallback behavior. |
| Adzuna | Live job search | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, optional `ADZUNA_COUNTRY` | Curated fallback must be labelled and must not be counted as live discovery. |
| Judge0 or Docker | Real code execution | `CODE_EXECUTION_PROVIDER`; Judge0 key aliases `JUDGE0_RAPID_API_KEY`, `JUDGE0_RAPIDAPI_KEY`, `RAPIDAPI_KEY`; optional Judge0 URL/host names | Test capability before any code execution; no mock result counts as provider verification. |
| Redis/BullMQ/worker | Durable/scheduled workflow background work, alerts and sweeps | `REDIS_URL` or `REDIS_HOST`/`REDIS_PORT`/`REDIS_PASSWORD`; optional `BULLMQ_PREFIX`, `WORKFLOW_CONCURRENCY` | Not required for each synchronous module API. Queue readiness alone does not prove worker consumption. |
| Resend | Application email delivery and transactional email | `RESEND_API_KEY`, `EMAIL_FROM` | Avoid sending a real employer email during smoke testing. |
| Partner portals | Select employer submission adapters | `GREENHOUSE_API_TOKEN`, `LEVER_API_KEY`; Workday interactive path is unsupported | Do not test real submit in baseline; approval boundary and unsupported result can be verified without external delivery. |
| YouTube transcript | Video ingestion/tutoring | No app-specific YouTube API key is evident in the inspected transcript route; transcript availability is video-dependent | Use a known public video with captions and verify transcript evidence. |
| GitHub/profile integrations | Career evidence | Optional `GITHUB_TOKEN` and user-provided profile URLs; LinkedIn/portfolio analyzers may have their own provider limits | Missing external evidence should be disclosed, not replaced by assumed profile facts. |

Mode controls requiring special attention: `PRACTICE_AI_MODE` defaults to curated and only `ai`/`hybrid` attempts provider generation; `LEARNING_AI_MODE` can be set to `mock`; `LEARNING_BATCH_AI` affects summary batching. Inspect effective staging capability through safe status/response metadata, never secret values.

## 5. Existing automated test coverage

The repository contains unit, controller/route contract, and mocked end-to-end tests named in the module inventory. They provide useful regression coverage for source logic but do not establish deployed staging credentials, providers, CORS, worker operation, or real persistence.

Normal scripts are `npm test` (server Node tests matching `test/**/*.test.js`) and `npm --prefix client test`. The `verify-live-*.js` files are separate scripts rather than the normal `.test.js` suite; inspect their DB write/cleanup behavior and target URI before considering them. No tests were run as part of this read-only readiness audit.

Test coverage gaps to close or explicitly cover in the staging plan:

- Actual authenticated Preview-to-API flow and deployed Vite `VITE_API_URL`.
- Live provider provenance and fallback UI for Adzuna/OpenRouter/Judge0/Resend.
- Dashboard/Analytics reconciliation between legacy `Job` and agent `JobApplication` records.
- Multi-device/server persistence versus localStorage course completion.
- Cross-module career-context consistency using one QA user with known evidence.
- Worker enqueue/consume evidence, separate from `/api/ready` connectivity.

## 6. Feature-verification checklist

### Access and data safety prerequisites

- [ ] Use only the owner-approved staging Preview and a dedicated staging QA user; never a personal or production identity.
- [ ] Confirm Preview `VITE_API_URL` targets the staging API and the staging CORS origin is allowed.
- [ ] Confirm `/api/auth/google/config` reports configured and perform sign-in only with the dedicated test account.
- [ ] Confirm `/api/profile` succeeds with the resulting session and the same route returns 401 without it.
- [ ] Use synthetic/non-sensitive data and uniquely identifiable QA records. Do not delete or clean up records without separate approval.
- [ ] Capture only route, status, safe provider/source label, and sanitized QA record IDs. Never log tokens, credentials, resume text, or secrets.

### Job Intelligence

- [ ] Search with a known query/location and record source/provider, count, filters and pagination.
- [ ] Compare filtered and ranked responses with the authenticated target role and skills.
- [ ] Test match/eligibility with adequate and intentionally incomplete synthetic evidence; incomplete evidence must be explicit.
- [ ] If allowed, save one QA job/application and verify owner-scoped readback/status; do not submit.
- [ ] Verify provider-down behavior and identify curated results as fallback.

### Career Intelligence

- [ ] Compare profile target role/skills with `/api/career-agent` context and `/api/skills/progress`.
- [ ] Inspect roadmap and gap UI against those exact API responses.
- [ ] Verify missing evidence is labelled insufficient, not scored from invented facts.
- [ ] Complete one QA progress action only if test writes are approved; verify read-after-write.

### Coding Platform

- [ ] Read capability first and require a real provider.
- [ ] Confirm catalogue and supported language list agree (UI currently exposes Python, JavaScript, Java and C++).
- [ ] Run/submit one harmless bounded sample and verify result category, history and ownership.
- [ ] Stop if capability is mock/unavailable; do not infer Judge0 health from environment-variable presence alone.

### Adaptive Practice

- [ ] Read existing QA history and create one short session.
- [ ] Confirm question source (`AI`, `hybrid`, or `curated`) is accurate and questions validate.
- [ ] Check duplicate exclusion against prior and same-session questions.
- [ ] Submit deterministic synthetic answers; verify score, performance history, and recommended next difficulty.
- [ ] Confirm the next-session UI uses the recommended difficulty or record that the user must select it manually.

### Learning Hub

- [ ] Verify bundled course/path route and distinguish static curriculum from generated content.
- [ ] Generate one dynamic topic and test explanation plus follow-up; inspect provider/source metadata.
- [ ] Verify session evaluation and server progress read-after-write; separately refresh/check local lesson completion.
- [ ] Ingest a known captioned video and ask a transcript-grounded question; inspect source/timestamp evidence and unsupported-answer behavior.
- [ ] Verify mock mode is not presented as real AI.

### Application Agent

- [ ] Generate/improve a cover letter and email from synthetic job/profile facts; verify unsupported claims are absent.
- [ ] Prepare one QA application and verify draft/package persistence.
- [ ] Test the approval transition and confirm `approvedAt`/status.
- [ ] Do not call submission, send email, or use employer portals in the baseline. Verify unsupported provider capability is reported honestly.

### Dashboard and Analytics

- [ ] Record source API values for profile, jobs, resumes, career context and activity.
- [ ] Compare dashboard/analytics values against those responses and distinguish zero, missing, loading and failed data.
- [ ] Compare legacy `/api/jobs` counts with `/api/job-agent/applications`; record any divergence rather than merging counts by assumption.
- [ ] Verify reload does not present stale client-local scores as current backend results.

## 7. Known blockers and risks

- Authenticated staging verification remains blocked by Preview access/session availability and missing dedicated QA identity. Protected module workflows are therefore **unverified**, not failed.
- No module-level live provider test is established by source inspection or unit-test filenames alone.
- Job/Application data has two models and status vocabularies; charts may not reflect agent-managed applications.
- Learning content is divided among local course/path data, localStorage lesson completion, server skill progress/session data, and video-grounded tutor content. Preserve all sources before any future unification.
- Practice has history-aware uniqueness and recommended difficulty, but source provenance and the transition to the next difficulty require UI verification.
- Coding is safe only when capability confirms Docker/Judge0 real execution; provider credential presence alone is insufficient.
- Email/portal submission can cause external side effects. Keep initial tests at draft/approval, not submit.
- Redis ready does not prove worker health or consumption; no authenticated/product worker workflow was exercised here.

## 8. Prioritized implementation and verification recommendations

1. **Unblock the QA identity and Preview session** through approved Vercel access; retain staging-only credentials and records.
2. **Verify the shared Career Intelligence context read path** (profile, career-agent, skill progress) with one known QA profile. This is the evidence base for personalized jobs, roadmaps, practice and dashboard metrics.
3. Verify read-only Job Intelligence discovery/ranking and matching; then test a saved QA record if authorized.
4. Verify Coding capability before any bounded execution; do not proceed on mock/unavailable capability.
5. Verify practice source/uniqueness/evaluation and learning server-vs-local progress separately.
6. Verify application draft and approval while avoiding email/portal submission.
7. Reconcile dashboard metrics and legacy/new application models; then test workflow worker behavior separately.

## Recommended first feature after authentication is available

Start with the **Career Intelligence read-only snapshot and shared career context**: compare `/api/profile`, `/api/career-agent`, and `/api/skills/progress` for the dedicated QA user. It is low-risk (no record creation) and provides the baseline evidence needed to judge Job Intelligence personalization, roadmap/skill-gap output, and cross-module dashboard consistency.
