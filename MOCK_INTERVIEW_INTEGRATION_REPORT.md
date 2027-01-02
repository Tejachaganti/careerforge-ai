# Mock Interview Separation & Learning Hub Navigation Report

**Workspace:** `T:\Projects\careerforge-ai-main`  
**Branch:** `main`  
**Baseline Commit:** `92beff96a5a4e78f91ed00b2a4e26a097d1e7530`  
**Source Staging Workspace (Read-Only):** `T:\Projects\careerforge-ai`  
**Status:** Local implementation & automated regression checks complete (uncommitted for review)

---

## 1. Main vs. Staging Architecture Comparison

| Area | Original Main (`92beff9`) | Staging (`T:\Projects\careerforge-ai`) | Integrated Result in Main |
|---|---|---|---|
| **Routing & Navigation** | Single `/interview-prep` route (`InterviewPrepPage.jsx`) mixing inline Mock Interview + Question Bank + Tips + Quick Prep | `/interview-prep` dedicated solely to Mock Interview Studio (`DesignSystem.jsx` + `useCareerAgent`) | **Separated**: `/mock-interview` (`Mock Interview`) + `/learning-hub` (`Learning Hub`) with `/interview-prep` kept as a backward-compatible alias to `LearningHubPage` |
| **Backend API** | None (`/api/ai/ask` ad-hoc prompt in frontend) | Full `/api/interview/*` API backed by `InterviewAttempt`, `InterviewQuestionAttempt`, `InterviewSkillMastery`, `Resume`, `careerContextService`, `interviewCareerBridgeService` | Integrated `/api/interview/*` with `aiLimiter`, `protect`, credential redaction (`getProviderDiagnostics`/`redactDiagnostic`), and lightweight `careerContextAdapter.js` using Main's `Profile`, `ResumeAnalysis`, `PracticeAttempt`, and `Job` |
| **AI Generation & Evaluation** | Single unvalidated prompt/regex parse in JSX | Multi-layer question uniqueness (`interviewQuestionUniqueness.service`), curated role-specific bank (`interviewQuestionBank`), single-turn & full-session 6-criteria AI + deterministic evaluation (`interviewEvaluation.service`), adaptive follow-ups & difficulty scaling (`interviewEngine.service`) | Integrated using Main's Phase A `aiEngine` / `llm` + existing `communicationScenarios.analyzeFillerWords` + `practiceQuestionUniqueness` |
| **Frontend UI Primitives** | Standard Main light-slate Tailwind cards (`bg-white`, `border-slate-200`, `text-slate-950`, `PageHeader`) | `DesignSystem.jsx` (`Button`, `Badge`, `ProgressBar`, `Alert`) & `useCareerAgent` hook | Adapted all 4 interview components + `MockInterviewPage.jsx` to Main light-slate design with local `InterviewPrimitives.jsx`, `PageHeader`, `api.get("/profile")`, and `ToastContext` — without importing Staging global CSS or `DesignSystem.jsx` |

---

## 2. Files Added, Modified, and Reused

### Backend Files Added (`server/server/`)
- `models/InterviewAttempt.js` — Session, questions, answers, follow-ups, and 6-criteria evaluation schema (`interview_attempts` collection).
- `models/InterviewQuestionAttempt.js` — Per-question exposure, uniqueness hash/text, score, and feedback schema (`interview_question_attempts` collection).
- `models/InterviewSkillMastery.js` — Longitudinal skill exposure vs. mastery tracker (`interview_skill_mastery` collection).
- `services/interview/careerContextAdapter.js` — Lightweight Main adapter reading `Profile`, `ResumeAnalysis`, and `PracticeAttempt` safely when MongoDB is connected.
- `services/interview/interviewQuestionUniqueness.service.js` — Hash, objective signature, and lexical paraphrase deduplication (reusing `../practice/practiceQuestionUniqueness`).
- `services/interview/interviewQuestionBank.js` — Curated technical, coding, behavioral, HR, and role-specific question pools.
- `services/interview/interviewEngine.service.js` — Context gathering (`ResumeAnalysis`), dynamic AI question generation, curated fallback supplementation, and mid-session adaptive next-question selection.
- `services/interview/interviewEvaluation.service.js` — Single-turn and full-session 6-criteria evaluation with deterministic fallback (reusing `../communication/communicationScenarios`).
- `services/interview/interviewPerformance.service.js` — Score trends, category breakdown, criteria averages, and skill mastery aggregation.
- `services/interview/interview.service.js` — Session lifecycle (`created` → `in_progress` → `completed` / `abandoned`), active session recovery, follow-up persistence, and mastery updates.
- `controllers/interviewController.js` — Request handlers for context, sessions, turn submission, follow-ups, completion, history, and performance with `getProviderDiagnostics`/`redactDiagnostic` sanitization.
- `routes/interviewRoutes.js` — Protected routes with `protect` and `aiLimiter` on AI-invoking endpoints.
- `test/mock-interview.test.js` — Unit & HTTP integration suite for `/api/interview/*`, adapters, uniqueness, deterministic fallback, and user isolation.

### Backend Files Modified & Reused
- `server/server/index.js` — Mounted `app.use('/api/interview', interviewRoutes)`.
- **Reused unchanged from Phases A, D, E:** `ai/llm/llm.js`, `ai/services/aiEngine.js`, `ai/utils/providerError.js`, `middleware/authMiddleware.js`, `middleware/rateLimiters.js`, `models/Profile.js`, `models/ResumeAnalysis.js`, `models/Job.js`, `models/PracticeAttempt.js`, `services/communication/communicationScenarios.js`, `services/practice/practiceQuestionUniqueness.js`.

### Frontend Files Added (`client/`)
- `src/pages/LearningHubPage.jsx` — Renamed/separated Learning Hub page preserving Question Bank, AI topic question generation, PDF export, Interview Success Hub, and Quick Preparation Hub.
- `src/pages/MockInterviewPage.jsx` — Independent Mock Interview Studio page using Main's light-slate styling, `PageHeader`, `ToastContext`, `api.get("/profile")`, and `interviewService`.
- `src/services/interview.service.js` — Axios API client for `/api/interview/*`.
- `src/services/interviewStrategy.js` — Conversational acknowledgement, topic extraction, and question contextualization helpers.
- `src/components/interview/InterviewPrimitives.jsx` — Light-theme `Button`, `Badge`, `ProgressBar`, and `Alert` primitives replacing Staging `DesignSystem.jsx`.
- `src/components/interview/InterviewStudioDashboard.jsx` — Readiness overview, 6-criteria cards, score progression, and weak/mastered topic tracker.
- `src/components/interview/InterviewConfigurator.jsx` — Track selector, role/experience/specialization inputs, difficulty & count controls, and resume-context toggle.
- `src/components/interview/ActiveInterviewWorkspace.jsx` — Live conversational Q&A workspace, countdown timer, browser dictation/TTS, follow-up probes, and adaptive turn feedback.
- `src/components/interview/InterviewReportView.jsx` — Comprehensive post-interview report, PDF export integration, sample improved answers, and links to `/learning-hub` and `/practice`.
- `test/learning-hub-mock-interview.test.mjs` — Static verification of routing, sidebar navigation, Learning Hub preservation, and Mock Interview separation.

### Frontend Files Modified & Reused
- `client/src/pages/InterviewPrepPage.jsx` — Converted to clean re-export of `./LearningHubPage` for import compatibility.
- `client/src/App.jsx` — Added protected routes `/learning-hub`, `/mock-interview`, and preserved `/interview-prep` alias to `LearningHubPage`.
- `client/src/components/common/Sidebar.jsx` — Replaced `Interview Prep` in `careerMenu` with dedicated `Mock Interview` (`/mock-interview`) and `Learning Hub` (`/learning-hub`) links.
- **Reused unchanged:** `client/src/data/questionBankData.js`, `client/src/components/ui/PageHeader.jsx`, `client/src/context/ToastContext.jsx`, `client/src/services/api.js`.

---

## 3. Features Moved vs. Preserved

### Moved to Independent Mock Interview (`/mock-interview`)
- Inline mock role/difficulty generator and static answer evaluation replaced by full Staging Mock Interview Studio:
  - 6 interview tracks (`technical`, `coding`, `behavioral`, `hr`, `role_specific`, `mixed`)
  - Context-aware session setup (`Profile`, `ResumeAnalysis`, `Job`, weak skills, experience level, specialization, company focus)
  - Active interview workspace with session recovery banner, countdown timer, follow-up probes, optional Web Speech dictation/read-aloud, and live adaptive question calibration
  - Multi-criteria evaluation report (Technical Correctness, Relevance, Conceptual Understanding, Communication Clarity, Explanation Quality, Problem Solving) + PDF export
  - Persistent history modal & Skill Mastery analytics

### Preserved in Learning Hub (`/learning-hub` and `/interview-prep`)
- Full **Question Bank** (`questionBankData`), category search, topic selection, company filter, difficulty selector (`Beginner` / `Intermediate` / `Advanced`), AI topic question generation (`/api/ai/ask`), and jsPDF **Export PDF**
- **Interview Success Hub** (`tips` tab: preparation checklist, communication excellence, STAR method, virtual/interview day checklists)
- **Quick Preparation Hub** (`recommended` tab), with `"Mock Interview Challenge"` and `"Performance Insights"` cards updated to navigate directly to `/mock-interview`

---

## 4. API & Database Changes

### New Backend Endpoints (`/api/interview/*`, all protected by `protect`)
- `GET /api/interview/context` — Candidate role, skills, resume summary, weak/mastered topics, and next recommendation
- `POST /api/interview/session` *(rate-limited via `aiLimiter`)* — Create session with unique AI/curated questions
- `GET /api/interview/session/active` — Recover unfinished `created` or `in_progress` session
- `GET /api/interview/session/:id` — Fetch session details/evaluation (owner-isolated)
- `POST /api/interview/session/:id/start` — Mark session `in_progress`
- `POST /api/interview/session/:id/submit` — Persist intermediate answers
- `POST /api/interview/session/:id/answer` *(rate-limited via `aiLimiter`)* — Submit single answer, update mastery, and adapt next question
- `POST /api/interview/session/:id/follow-up` *(rate-limited via `aiLimiter`)* — Generate contextual follow-up probe
- `POST /api/interview/session/:id/complete` *(rate-limited via `aiLimiter`)* — Run final 6-criteria evaluation & persist completion
- `GET /api/interview/history` — Paginated or list session history for authenticated user
- `GET /api/interview/performance` — Longitudinal analytics across completed sessions & skill mastery

### New MongoDB Collections (Additive Only; No Schema Changes to Existing Collections)
- `interview_attempts` (`InterviewAttempt`) — Indexed on `{ userId, createdAt: -1 }`, `{ userId, type, createdAt: -1 }`, `{ userId, targetRole, createdAt: -1 }`
- `interview_question_attempts` (`InterviewQuestionAttempt`) — Indexed on `{ userId, questionId }`, `{ userId, attemptedAt: -1 }`
- `interview_skill_mastery` (`InterviewSkillMastery`) — Unique compound index `{ userId: 1, normalizedSkill: 1 }`, plus `{ userId: 1, status: 1, lastTestedAt: -1 }`

---

## 5. Quality Audit Results

### A. ESLint Audit & Error Classification (`client`: `npm run lint`)
- **Current Result:** `13 errors, 0 warnings` (down from the `15`-error pre-integration baseline on commit `92beff9`).
- **Pre-Existing Errors (Unchanged / Inherited from `HEAD` — NOT Modified per Audit Scope):**
  1. `client/src/components/ai/AIAssistant.jsx` — 2 errors (`react-hooks/set-state-in-effect` at line 59; unused `token` at line 204).
  2. `client/src/components/common/Sidebar.jsx` — 1 error (unused `FiAward` at line 19, verified present in `HEAD`).
  3. `client/src/components/resume/ResumeAnalyzer.jsx` — 1 error (unused `token` at line 21).
  4. `client/src/pages/LearningHubPage.jsx` — 4 errors preserved from `HEAD` `InterviewPrepPage.jsx` (`openAnswer` unused at line 23, `difficultyFilter`/`setDifficultyFilter` unused at line 38, unused `token` inside `generateTopicQuestions` at line 163). Removing the legacy mock interview block eliminated `voiceMode`, `answeredCount`, and duplicate mock `token` variables, reducing total lint errors by 2. During the audit, a temporary missing `setDifficulty` setter in `LearningHubPage.jsx` was caught and restored (`useState("Intermediate")`), keeping all Question Bank controls working cleanly.
  5. `client/src/pages/ProfilePage.jsx` — 1 error (unused `user` at line 19).
  6. `client/src/pages/SettingsPage.jsx` — 1 error (`react-hooks/set-state-in-effect` at line 81).
  7. `client/src/pages/Signup.jsx` — 3 errors (`showPassword`, `setShowPassword`, `setShowConfirmPassword` unused at lines 21 and 26).
- **Integration Files Error Count:** **0 errors, 0 warnings** across `MockInterviewPage.jsx`, `InterviewPrimitives.jsx`, `InterviewStudioDashboard.jsx`, `InterviewConfigurator.jsx`, `ActiveInterviewWorkspace.jsx`, `InterviewReportView.jsx`, `interview.service.js`, `interviewStrategy.js`, `App.jsx`, and `InterviewPrepPage.jsx`.

### B. Automated Test & Build Results
- **Backend Test Suite (`server/server`: `npm test`)**: **PASS — 46/46 tests across 8 suites**
  - `mock-interview.test.js`: 5/5 passed (auth 401 enforcement, `CareerContextAdapter`, AI question generation + uniqueness deduplication + start + turn adaptation + follow-up + completion + paginated history + performance analytics + per-user 404 isolation, deterministic curated/evaluation fallback on AI outage, duplicate detection).
  - Regression suites: `auth-middleware-contract.test.js` (3/3), `google-auth.test.js` (10/10), `notes-tasks.test.js` (5/5), `communication-english.test.js` (5/5), `practice-centre.test.js` (7/7), `security-cors-ratelimit.test.js` (4/4), `shared-ai-infrastructure.test.js` (7/7).
- **Frontend Unit Tests (`client`: `node --test test/google-auth.test.mjs test/learning-hub-mock-interview.test.mjs`)**: **PASS — 8/8 tests passed**
  - Verifies `/learning-hub`, `/interview-prep` alias, `/mock-interview` routing, absence of `/coding` route, zero duplicate paths in `Sidebar.jsx`, Learning Hub Question Bank/Success Hub/Quick Prep/PDF export preservation, and runtime `interviewStrategy.js` topic extraction/acknowledgement/contextualization logic.
- **Frontend Production Build (`client`: `npm run build`)**: **PASS — built cleanly in 795ms (`1055` modules transformed)**.

### C. Live Interactive Local Smoke Test Results (Unmocked)

An interactive local smoke test was attempted against the existing workspace configuration without creating or modifying `.env` files, production configuration, or staging files:

1. **Local Environment Check (`T:\Projects\careerforge-ai-main`)**:
   - No `.env` file exists under `server/server/`, `server/`, `client/`, or repo root; `MONGO_URI` and `OPENROUTER_API_KEY` are unset in process environment.
2. **Backend Startup (`server/server`: `npm start`) — BLOCKED**:
   - Express bound to port `5000`, then exited immediately with **exit code 1** inside `server/server/config/db.js:10`:
     `MongooseError: The uri parameter to openUri() must be a string, got "undefined".`
   - No local MongoDB service (`port 27017` not listening) or AI API key (`OPENROUTER_API_KEY`) is configured locally.
3. **Frontend Dev Server (`client`: `npm run dev -- --port 5173`) — STARTED**:
   - Vite v8.0.14 started cleanly in `442 ms` on `http://localhost:5173/` (stopped cleanly after check).
4. **Interactive Chrome Browser Smoke Test (`chrome_devtools` / Edge CDP) — BLOCKED / NOT VERIFIED**:
   - The `chrome_devtools` browser subagent could not attach to an interactive Chrome instance:
     `Could not find DevToolsActivePort for chrome at C:\Users\chaga\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` (`chrome://inspect/#remote-debugging` not running / Chrome DevTools unavailable).
   - Consequently, interactive browser login, navigation, Learning Hub Question Bank/PDF click-through, Mock Interview session creation/submission/evaluation/history/performance click-through, live console/network errors, and rendered `390px` mobile viewport measurements are **NOT VERIFIED** in a live browser and are **not** substituted with mocked claims.

### D. Real vs. Mocked Coverage Matrix

| Component / Layer | Verification Mode | Status & Details |
|---|---|---|
| Express Routing, `protect` Auth, `aiLimiter`, Controller Validation, Error Redaction | **Real HTTP over `node:http` against `app`** | **PASS** — Verified `401` unauthenticated blocks, `400` input validation, `404` cross-user isolation, and `redactDiagnostic` error sanitization. |
| Interview Engine, Evaluation, Performance, Uniqueness, `CareerContextAdapter` | **Real service code with mocked `aiEngine.generate` & in-memory Mongoose stubs** | **PASS (Mocked)** — Verified AI JSON handling and simulated outage deterministic fallback. Real MongoDB persistence and live AI provider responses are blocked (`MONGO_URI` & `OPENROUTER_API_KEY` missing). |
| Vite Production Bundle, Route/Sidebar Wiring & `interviewStrategy.js` | **Real `vite build`, `vite` dev startup & Node ESM unit tests** | **PASS** — 0 bundler errors (`1055` modules); all 13 `Sidebar.jsx` navigation items unique; all `/learning-hub`, `/interview-prep`, and `/mock-interview` references consistent. |
| Interactive Live Browser Flow, Console/Network & `390px` Mobile Render | **Live Chrome DevTools attempt** | **NOT VERIFIED (Blocked)** — Blocked by backend `MONGO_URI` startup crash + unavailable Chrome `DevToolsActivePort`. Responsive Tailwind classes (`MainLayout`, `Sidebar`, `LearningHubPage`, `MockInterviewPage`) inspected statically. |

### E. Remaining Issues & Blockers
- **Code/Build Blockers:** None identified in integrated source code, ESLint (0 new integration errors), unit/integration tests, or Vite production build.
- **Environment Blockers for Live E2E Verification:**
  1. Missing local development `MONGO_URI` (`server/server/.env`) prevents the backend server from staying alive (`connectDB()` calls `process.exit(1)`).
  2. Missing development AI credentials (`OPENROUTER_API_KEY`) prevents testing live AI question generation & evaluation (deterministic fallback paths remain verified via mocks).
  3. Chrome remote debugging (`DevToolsActivePort` via `chrome://inspect/#remote-debugging`) is not enabled/available for the browser QA agent to drive `http://localhost:5173`.

### F. Final Readiness Assessment
**CONDITIONALLY READY for local commit.** All automated backend tests (46/46 mocked/in-memory), frontend unit tests (8/8), ESLint (13 pre-existing errors / 0 new errors), and Vite production build (`dist/`) pass cleanly, and the Vite dev server boots cleanly. Live end-to-end interactive browser, MongoDB persistence, AI evaluation, and rendered `390px` mobile checks remain **NOT VERIFIED** pending local/staging `MONGO_URI`, `OPENROUTER_API_KEY`, and an active browser session. Working tree remains uncommitted and `T:\Projects\careerforge-ai` is untouched.

