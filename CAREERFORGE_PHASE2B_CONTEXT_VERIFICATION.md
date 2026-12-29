# CareerForge AI Phase 2B — Career Intelligence Context Verification

**Overall status: BLOCKED for live QA-user verification; source-level architecture is PARTIALLY VERIFIED.**

This was a read-only source inspection. No staging user data was accessed and no test suite or live context endpoint was invoked. The staging browser/authentication blocker recorded in Phase 1J remains; no explicitly authorized QA account session or token was supplied. In addition, the shared context path calls `learningProgressService.getProgress()`, which synchronizes and persists a normalized progress document. Calling that path would violate this phase’s no-database-write rule. Thus all per-user data checks below are BLOCKED, not failed.

## 1. Architecture and data flow

`CareerContextService.getContext(userId)` is the aggregation entry point. It requires a user ID, loads profile, up to 10 resumes, up to 50 `Job` records, performance summaries, up to 100 non-`run` coding submissions, and GitHub/LinkedIn/portfolio analyses in parallel. It resolves the target role in priority order: profile target role, profile career goal, latest resume ATS target role. It then calls learning progress, builds coding/learning evidence, and asks `CareerEvidenceService` for a skill/project evidence graph. The returned object combines declared profile facts, latest resume analysis, job summary, verified external profile summaries, performance, and a completeness score.

Profile, resume, job repository, direct performance model/service calls, and evidence-graph lookups are parameterized with the supplied user ID. Protected profile/career-agent routes derive that ID from `req.user`. This is useful source-level isolation evidence, but it does not prove runtime isolation or the behavior of every downstream repository/query.

**Read-side-effect finding (High):** `getContext()` invokes `learningProgressService.getProgress()`. That method calls `repository.findOrCreate()` and ends by calling `repository.updateByUserId()` with recalculated skill state. Therefore the nominal context read may create/update a LearningProgress record. Do not use the live endpoint for a no-write verification until an explicitly approved read-only path is provided or the owner authorizes this existing normalization write in staging.

## 2. Source-by-source inventory

| Source | Contribution to shared context | Scoping / attribution observed | Result |
|---|---|---|---|
| Profile and education/experience | Name/contact/location/links, declared skills, career goal/target role. Profile schema supports education and experience, but the context return projection does not include those fields. | `findByUserId(userId)`; `CareerEvidenceService` profile query also filters `userId`. Skills are labeled as profile evidence in the graph. | PARTIAL: education and experience are not carried into the shared context output. |
| Resume intelligence | Latest resume metadata, ATS analysis/review and target-role fallback; evidence graph extracts ATS/parsed skills and project technologies. Raw resume text is not included in the returned resume object. | Resume list query filters `userId`; graph selects latest resume by `userId`. Resume evidence is source-labeled. | IMPLEMENTED in source; no QA record verified. |
| Jobs/application history | Up to 50 `Job` records are returned as id/company/role/location/status/applied date. | `JobRepository.listByUser()` filters `userId`. | PARTIAL: canonical context does not query `JobApplication`; job-agent/application flows persist/read a separate `JobApplication` model, so that history may not appear here. |
| Coding | Up to 100 non-`run` `CodingSubmission`s, populated with restricted problem fields; adapter summarizes attempts, accepted rate, topics and languages. | Query filters `userId`; evidence labels `CodingSubmission + CodingProblem`. | IMPLEMENTED in source; source limit is explicit. |
| Adaptive practice | Service summary of sessions, score, strengths/weak areas and trend. | Service receives `userId`; service internals were not fully audited in this pass. | PARTIAL source evidence; runtime/underlying record scoping not independently confirmed here. |
| Learning progress | Canonical skill state, progress, mastery, quiz/practice scores, projects, hours and last-study timestamps. Progress sync can supplement persisted entries from profile skills, completed practice attempts and learning sessions. | Progress repository and evidence queries are called with `userId`. Profile, PracticeAttempt and LearningSession source queries include `userId`. | IMPLEMENTED with a material read-side effect; per-user values unverified. |
| Interview performance | Aggregated sessions, score, dimensions, strengths/weak areas and trend. Interview controller also obtains shared career context for interview setup. | Performance service receives `userId`; full internal query trace not independently validated in this pass. | PARTIAL source evidence; no live session verified. |
| Communication performance | Summary of sessions, clarity/fluency, corrections and weak/strong areas. | Service receives `userId`; `communicationController` also uses shared context. | PARTIAL source evidence; no live session verified. |
| GitHub / LinkedIn / portfolio | Scores/strengths/weaknesses plus evidence graph skills/projects; GitHub is sorted by analysis time. | Model queries are user-filtered. Evidence graph records source and timestamps for several sources. | IMPLEMENTED when connected; provider ingestion/freshness not live-verified. |
| External profile evidence | Evidence graph unifies profile, resume, LinkedIn, GitHub and portfolio, canonicalizes recognized aliases, and merges project evidence. | Skill entries include source lists and per-source evidence details/confidence. | IMPLEMENTED in source; no user-specific evidence examined. |

## 3. QA user verification results

No dedicated staging QA session was available. No substitute user, local account, personal data, production credential or database record was used.

| Check | Status | Evidence / reason |
|---|---|---|
| Profile and education | BLOCKED | No authorized user session. Education is not present in the aggregate context return projection. |
| Skills and experience | BLOCKED | No authorized user data. Profile skills are included; experience is not included in the aggregate projection. |
| Resume-derived skills/evidence | BLOCKED | Source path is present, but no QA resume was read. |
| Job/application history | BLOCKED | No QA data. Source-level gap: `JobApplication` history is not queried by this aggregator. |
| Coding and practice performance | BLOCKED | No QA data; service/model results were not invoked. |
| Learning progress | BLOCKED | No QA data. Live call is additionally disallowed because `getProgress()` persists recalculated state. |
| Interview performance | BLOCKED | No QA data. |
| External profile evidence | BLOCKED | No QA profile data or configured provider record inspected. |
| Duplicate/missing/conflicting skills and stale progress | BLOCKED | Requires an authorized user snapshot. Static implementation risks are recorded below. |
| User ownership / cross-user leakage | BLOCKED for runtime; PARTIAL source review | Direct aggregator and evidence graph queries shown in source are user-scoped. No adversarial multi-user runtime check was performed. |
| Serialization / intended AI context size | PARTIAL | Object projections and limits exist, but no end-to-end serialized prompt budget was proven. |

## 4. Consistency, attribution, isolation and limits

### Source-level strengths

- The evidence graph has a skill alias taxonomy with explicit distinctions (for example Java vs JavaScript and React vs React Native), consolidates evidence by normalized key, and attaches source labels, details, confidence, and strength.
- Coding retrieval is capped at 100; resume and job retrieval are capped at 10 and 50 respectively.
- Evidence graph model reads use `userId` filters, and profile routes are protected. No cross-user query was observed in the inspected aggregation path.

### Risks and unverified behavior

- `CareerContextService`’s top-level `skills` list comes only from raw profile skills and trims whitespace; it does not canonicalize/deduplicate. The evidence graph independently canonicalizes skills, so consumers can receive different skill sets from `context.skills` and `context.evidenceGraph.skills`.
- Conflicting role facts are resolved by fixed precedence, but profile/resume conflicts are not surfaced as conflicts. The chosen role has a `targetRoleSource`; individual job items omit source/provenance.
- Application records use a separate `JobApplication` model and are absent from the aggregate’s `Job` query. This may make application history incomplete or inconsistent across modules.
- The LearningProgress synchronizer aggregates evidence and then persists recalculated totals. During initial persisted-skill loading, duplicate canonical keys merge progress/mastery by maximum but add `learningHours`; this can double-count hours if duplicate canonical entries already exist. This is a source-level risk, not an observed QA data defect.
- `Promise.all` means a rejecting source may fail the full context request. By contrast, evidence graph errors are swallowed and represented as `null`, which makes “no evidence” and “provider/read failure” hard to distinguish. Source status/freshness is inconsistent across returned sections.
- Profile personal fields (name, email, phone, location) and profile URLs are included in the aggregate. The inspected caller projections need a dedicated audit to prove these fields are excluded from every AI prompt. The aggregator itself has no single global token/serialized-size cap; per-query item limits do not establish a prompt budget.
- Performance adapters use limits/summary functions, but practice and interview service query internals were not fully traced here. Runtime ownership testing remains outstanding.

## 5. Cross-module readiness

| Capability | Shared-context use found | Status |
|---|---|---|
| Career roadmap / dashboard | Career agent state consumes context; frontend roadmap loads profile, career-agent state and `/api/skills/progress`. | PARTIAL: shared context feeds career-agent state, while progress is also fetched independently. |
| Skill-gap analysis | Learning agent reads `context.skills` and `context.careerGoal` before invoking skill-gap analysis. | IMPLEMENTED in source; relies on profile-declared skills, not the richer evidence graph as the main input. |
| Job matching / ranking | Job agent and job ranking/search controller paths call shared context and career intelligence. | IMPLEMENTED in source; application-history omission can limit personalization. |
| Personalized job recommendations | Job agent/recommendation paths use shared skills and target role. | PARTIAL: source use exists, but no live recommendation or complete history verified. |
| Learning recommendations | Learning agent uses shared context for skill gaps; dynamic learning reads target role and learning progress. | IMPLEMENTED in source, with duplicated progress reads and the normalization write behavior. |
| Interview preparation | Interview controller calls shared context during preparation; interview performance is also fed back into context. | IMPLEMENTED in source; no live session or prompt privacy/budget verification. |
| Coding/adaptive practice selection | Coding and practice performance feed the aggregate. The inspected selection paths were not shown to consume the canonical aggregate. | PARTIAL / independent paths; verify whether selection uses the same normalized evidence before claiming full integration. |

## 6. Existing automated test coverage (not run)

Repository test files include `career-agent.test.js`, `career-evidence-security.test.js`, `career-learning-contract.test.js`, `profile-intelligence-e2e.test.js`, `skill-progress-e2e.test.js`, `job-agent.test.js`, `application-agent-e2e.test.js`, `practice-question-uniqueness.test.js`, `coding-e2e-reliability.test.js`, and `interview-e2e-reliability.test.js`. These names indicate relevant contract/security/flow coverage, but are not evidence of current passing tests or staging behavior. No tests were executed in this read-only verification.

## 7. Prioritized recommendations

1. **High — Provide a safe QA verification path.** Make an explicitly authorized staging QA session available, then expose/use a read-only context snapshot that does not call the progress write-back path. Verify only aggregate counts and redacted field-presence/source summaries; keep user values out of the report.
2. **High — Define a canonical cross-source skill view.** Canonicalize and deduplicate `context.skills` consistently with the evidence graph, while retaining per-source evidence and surfacing conflicts instead of silently choosing a value.
3. **High — Reconcile application history.** Decide whether `Job` or `JobApplication` is canonical, then include the correct user-scoped application status/history or document the intentional distinction. Add ownership and consistency tests.
4. **High — Minimize and bound AI context.** Create consumer-specific allowlisted projections that exclude unnecessary contact data and enforce a measured serialized/token budget. Add tests proving no unrelated user data enters prompts.
5. **Medium — Make source health explicit.** Return per-source status, freshness, record counts and failure reason without private payloads; avoid treating provider errors as empty evidence.
6. **Medium — Validate progress aggregation.** Add tests for duplicate canonical skills, learning-hour idempotence, stale activity, and repeated `getProgress()` calls; clarify whether recalculation may write during reads.
7. **Medium — Close integration tests.** Verify job recommendations, learning recommendations and interview setup against the same QA snapshot; test independent coding/practice selection paths for consistent skill aliases.

## 8. Final status and next phase

**BLOCKED** for live QA-user context, consistency, and runtime isolation verification. Source inspection confirms a substantial shared aggregation architecture and several user-scoped query patterns, but it cannot establish actual QA data correctness or runtime non-leakage. The normal context path also writes LearningProgress state, so it cannot be invoked under the current read-only rule.

**Recommended next phase:** Phase 2C should first provide an owner-authorized, read-only staging context snapshot (or explicitly authorize the existing progress normalization write in staging), then verify one dedicated QA user's redacted context and ownership boundaries before exercising roadmap, skill-gap, job, learning and interview consumers.

## API surface inspected

- `GET /api/profile/` and `GET /api/profile/evidence` are protected and derive ownership from the authenticated user. `POST /api/profile/evidence/compare` is also protected.
- `GET /api/career-agent/` and `GET /api/career-agent/command-center` are behind `router.use(protect)` and pass `req.user` identity to the career agent/context services. Career agent action endpoints are protected by the same router middleware.
- `GET /api/skills/progress` is protected and returns persisted learning progress plus practice/profile-derived summary data.
- Interview routes are protected: `POST /api/interview/session`, `GET /api/interview/session/active`, `GET /api/interview/session/:id`, session start/submit/follow-up/complete actions, `GET /api/interview/history`, and `GET /api/interview/performance`. The interview controller calls shared context during session creation/preparation.
- Related consumers mount under `/api/job-agent`, `/api/job-search`, `/api/learning-agent`, `/api/practice`, and `/api/coding`; these include shared-context callers identified in the service/controller search above.

These are source-derived paths, not live staging endpoint results.
