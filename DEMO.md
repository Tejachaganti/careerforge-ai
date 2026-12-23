# CareerForge AI — Feature Walkthrough & Live Demonstration Guide

This guide details the end-to-end user experience and engineering mechanics of **CareerForge AI**. It serves as an interviewer walkthrough, live product demonstration script, and feature inspection checklist.

---

## Demonstration Overview & Route Map

| Sequence | Platform Feature | Route Path | Technical Capability Highlighted |
|---|---|---|---|
| **1** | Executive Dashboard | `/dashboard` | Career readiness score, active workflow queue status |
| **2** | Command Center & Universal Bar | `/command-center` | Real-time workflow dispatch, quick action shortcuts |
| **3** | AI Assistant (Phase 16) | `/ai-assistant` | Multi-agent router, intent classification, tool orchestration |
| **4** | Resume Analyzer & ATS | `/resume-analyzer` | Multipart upload (PDF/DOCX), keyword gaps, bullet rewrites |
| **5** | Job Tracker & Smart Filter | `/job-tracker` | Natural language search parsing, status pipeline, compound indexes |
| **6** | Job Match Analyzer | `/job-match-analyzer` | Multi-factor compatibility scoring against live descriptions |
| **7** | Career Roadmap | `/career-roadmap` | Milestone-based career progression tracking |
| **8** | YouTube Learning Hub | `/youtube-learning` | Video transcript extraction (`youtube-transcript`) & course synthesis |
| **9** | AI Tutor (Persistent RAG) | `/ai-tutor` | Persistent `VectorDocument` retrieval, grounded answer generation |
| **10** | Coding Platform | `/coding` | Monaco Editor, test runner, Judge0/Docker execution capability |
| **11** | Mock Interview Coach | `/interview-prep` | Multi-turn technical & behavioral sessions with STAR evaluation |
| **12** | Communication Coach | `/communication` | Audio STT, filler word detection, reading pace (WPM) metrics |
| **13** | Profile Intelligence | `/profile-analyzer` | LinkedIn audit, GitHub API analysis, SSRF-guarded portfolio review |
| **14** | Autonomous Approval Gate | `/approvals` | Human-in-the-loop authorization on side-effecting workflow steps |
| **15** | Adaptive UI Command Automation | `/ai-assistant` | Typed `uiActions`, voice/text page navigation, sidebar customization |
| **16** | Notification Center & Reminders | Topbar Bell / `/api/notifications` | BullMQ delayed scheduling, in-app notification inbox, direct fallback |
| **17** | Career Web Research & SSRF Defense | `/ai-assistant` | Multi-tier SSRF defense, DNS pre-flight check, honest error reporting |

---

## 1. Executive Dashboard (`/dashboard`)

![Dashboard](screenshots/dashboard.png)

### What It Demonstrates Technically:
- **Unified Career Health**: Aggregates candidate readiness (0–100%), verified drill scores, and profile completeness.
- **Active Workflows Card**: Real-time inspection of BullMQ queue state (`queued`, `running`, `awaiting_approval`).
- **Target Role Pill**: Interactive modal allowing immediate re-calibration of the target position.

---

## 2. Command Center & Universal Command Bar (`/command-center`)

### What It Demonstrates Technically:
- **Instant Agent Action Shortcuts**: Pressing `Cmd+K` / `Ctrl+K` launches the Universal Command Bar from any screen.
- **Autonomous Workflow Launcher**: Users trigger one of the 6 canonical workflow templates (e.g. `job_search_and_match`, `profile_audit_and_skill_gap`) with custom input parameters.
- **Direct Navigation**: Zero-latency fuzzy search across all 20+ platform tools.

---

## 3. AI Assistant & Multi-Agent Router (`/ai-assistant`)

### What It Demonstrates Technically:
- **Phase 16 Intent Classification**: Detects user intent using regular expression patterns and keyword weights.
- **Agent Delegation**: Dynamically routes requests to one of 11 domain agents (e.g., `resume_agent`, `coding_agent`, `job_matching_agent`).
- **Tool Allowlist Enforcement**: The orchestrator invokes only authorized tools and caps execution at 3 steps per turn.
- **Session Bounding**: Conversation history is maintained in MongoDB and capped to the 100 most recent messages via `$slice` to eliminate unbounded document growth.

### Live Demo Script:
```text
User Input:
"Can you evaluate my career readiness and identify my top skill gaps for a Senior Backend role?"

Expected System Action:
- Intent classified as 'career_readiness' (confidence: 0.92)
- Routed to 'career_agent'
- Tool invoked: 'career_intelligence'
- Response: Structured breakdown of verified technical competencies, missing skills (e.g., Kafka, Kubernetes), and next recommended practice drills.
```

---

## 4. Resume Analyzer & ATS Intelligence (`/resume-analyzer`)

![Resume Analyzer](screenshots/resume-analyzer.png)

### What It Demonstrates Technically:
- **Secure File Upload**: Multer in-memory storage enforces a 5MB ceiling, single-file constraint, and strict MIME validation (`.pdf`, `.docx`, `.txt`).
- **Non-Hallucinatory Extraction**: Mammoth and PDF-Parse extract plain text; parser normalizes contact information, skills, and experience chronologies.
- **ATS Scoring Engine**: Evaluates keyword density, formatting compliance, action verb usage, and computes specific missing skills when compared against a target job description.

---

## 5. Job Tracker & Smart Natural Language Filter (`/job-tracker`)

![Job Tracker](screenshots/job-tracker.png)

### What It Demonstrates Technically:
- **Compound Database Indexing**: Queries are backed by MongoDB compound indexes (`{ userId: 1, createdAt: -1 }` and `{ userId: 1, status: 1, createdAt: -1 }`).
- **Smart Natural Language Filtering**: Parses phrases like `"Remote Senior React jobs in London $120k"` into structured filter chips (`role: "Senior React", location: "London", remote: true`).
- **Standardized Pagination Contract**: Supports `{ items, pagination }` while maintaining an array fallback for backward compatibility.

---

## 6. Job Match Analyzer (`/job-match-analyzer`)

### What It Demonstrates Technically:
- **Multi-Factor Scoring Matrix**: Evaluates candidate experience against raw job descriptions across four dimensions:
  1. Technical skill overlap
  2. Seniority & experience depth
  3. Domain experience
  4. Educational requirements
- **Actionable Gap Summary**: Pinpoints critical keywords missing from the candidate's resume that the employer's ATS will screen for.

---

## 7. Career Roadmap Generator (`/career-roadmap`)

![Career Roadmap](screenshots/roadmap1.png)

### What It Demonstrates Technically:
- **Longitudinal Career Planning**: Translates the candidate's current skills and target role into sequenced learning phases (Foundation -> Specialization -> Production Mastery).
- **Interactive Checkpoints**: Candidates mark milestones as complete, automatically updating their platform readiness score.

---

## 8. YouTube Learning Hub (`/youtube-learning`)

### What It Demonstrates Technically:
- **Transcript Extraction**: Utilizes `youtube-transcript` to scrape full English subtitles from technical tutorials and conference talks.
- **Lesson Synthesis**: Chunks video text and generates structured lecture summaries, key technical takeaways, and practice quiz questions.

### Live Demo Script:
```text
User Input:
Video URL: "https://www.youtube.com/watch?v=PkZNo7MFNFg" (JavaScript Event Loop)

Expected System Action:
- Extracts 15-minute video transcript
- Summarizes Call Stack, Web APIs, Task Queue, and Microtask Queue
- Generates 3 comprehension questions verifying event loop order
```

---

## 9. AI Tutor with Persistent RAG Grounding (`/ai-tutor`)

### What It Demonstrates Technically:
- **Persistent Vector Store**: Embeddings generated by `text-embedding-3-small` (1536 dimensions) are stored in MongoDB `VectorDocument` collection.
- **Atlas Search / Cosine Math Fallback**: Attempts native MongoDB Atlas `$vectorSearch`; seamlessly falls back to exact mathematical cosine similarity over persisted vectors if Atlas Search is unprovisioned.
- **Tenant Isolation**: Every vector query enforces `metadata.userId === req.user._id`.
- **Grounded Responses**: Injects top-K chunks into prompt context with strict instructions prohibiting hallucinated answers.

---

## 10. Coding Practice & Execution Platform (`/coding`)

### What It Demonstrates Technically:
- **Monaco Editor**: Multi-language code editor with syntax highlighting, indentation, and keyboard shortcuts.
- **Execution Provider Factory**:
  - In development: Supports Judge0 RapidAPI or local Docker execution.
  - In production: **Strictly rejects unconfigured mock execution with HTTP 503**, ensuring execution integrity.
- **Test Case Evaluation**: Compares `stdout` against hidden test cases, reporting runtime, memory, and status codes.

---

## 11. Mock Interview Prep Coach (`/interview-prep`)

### What It Demonstrates Technically:
- **Multi-Turn Interview Simulation**: Conducts structured technical, behavioral, and system design interviews.
- **STAR Method Feedback**: Evaluates candidate responses for Situation, Task, Action, and Result completeness.
- **Comprehensive Rubric**: Grades technical depth, communication clarity, and problem decomposition on a 1–10 scale.

---

## 12. Communication & Speech Coach (`/communication`)

### What It Demonstrates Technically:
- **Voice Ingestion Pipeline**: In-memory WAV/WebM audio buffer validation (10MB limit).
- **Speech-to-Text**: Transcribes speech using OpenAI Whisper or browser Web Speech API.
- **Linguistic & Pacing Metrics**:
  - Calculates words-per-minute (WPM) reading speed against calibrated speech brackets.
  - Detects filler word frequency (*"um"*, *"uh"*, *"like"*, *"you know"*).
  - Evaluates text-level reading accuracy against a reference prompt (*Note: Does not perform raw acoustic phoneme modeling*).

---

## 13. Profile Intelligence (`/profile-analyzer`)

### What It Demonstrates Technically:
- **GitHub Analyzer**: Uses `GITHUB_TOKEN` authentication (5,000 req/hr) and 15-minute in-memory caching to audit commit velocity, languages, and repo READMEs without hitting API limits.
- **LinkedIn Analyzer**: Evaluates headline impact, keyword optimization, and summary clarity.
- **Portfolio Website Audit (SSRF Protected)**: Scrapes personal portfolio URLs with defensive validation:
  - Rejects `localhost`, `127.0.0.1`, `::1`.
  - Rejects RFC 1918 private IP subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
  - Rejects cloud instance metadata endpoints (`169.254.169.254`).

---

## 14. Autonomous Workflow Lifecycle & Approval Gate (`/approvals`)

### What It Demonstrates Technically:
- **Asynchronous Execution**: The background worker process (`worker.js`) executes multi-step workflows outside the Express request-response loop.
- **Approval Gate Enforcement**: In `application_preparation`, steps 1–3 run autonomously. When step 4 (`application_prepare`) is reached, execution pauses in state `awaiting_approval`.
- **User Authorization**: The UI displays the drafted cover letter and tailored resume highlights. The candidate clicks **Approve Step**, triggering `POST /api/workflows/:id/approve` to complete the workflow.
- **Audit Logging**: Every state change is immutably recorded in `WorkflowEvent` documents.

---

## 15. Adaptive UI Command Automation (`/ai-assistant`)

### What It Demonstrates Technically:
- **Zero-Eval Typed Actions**: Natural language commands emit structured JSON action payloads (`PAGE_OPEN`, `NAV_HIDE`, `NAV_SHOW`, `NAV_REORDER`, `NAV_RESET`) without executing arbitrary client scripts.
- **Route Allowlist Validation**: The frontend validates target routes against registered application endpoints before navigating.
- **Dynamic Sidebar Adaptation**: Changes to navigation preferences dispatch custom DOM events (`careerforge:nav-updated`), updating sidebar visibility in real time and persisting preferences in MongoDB (`UserNavigationPreference`).
- **Voice-Driven Navigation**: Audio commands recorded via `VoiceControls.jsx` pass through speech-to-text directly into the assistant action pipeline.

### Live Demo Script 1 (Voice or Text Navigation):
```text
User Input:
"Navigate to the resume analyzer"

Expected System Action:
- Intent classified as 'ui_navigation' (confidence: 0.95)
- Routed to 'ui_preference_agent'
- Tool invoked: 'page_navigation' with { route: '/resume-analyzer' }
- Response contains uiActions: [{ type: 'PAGE_OPEN', payload: { route: '/resume-analyzer' } }]
- Client receives action, verifies '/resume-analyzer' against allowlist, and navigates immediately.
```

### Live Demo Script 2 (Sidebar Customization & Reset):
```text
User Input:
"Hide market radar from my sidebar"

Expected System Action:
- Intent classified as 'ui_navigation'
- Routed to 'ui_preference_agent'
- Tool invoked: 'navigation_preferences' with { action: 'hide', item: 'market-radar' }
- Preference saved to MongoDB via PUT /api/navigation/preferences
- Sidebar dispatches custom event and immediately removes 'Market Radar' from the menu.

Follow-up User Input:
"Reset my navigation preferences to default"

Expected System Action:
- Tool invoked: 'navigation_preferences' with { action: 'reset' }
- Preferences reset to canonical 6 items; Sidebar instantly restores all items.
```

---

## 16. Notification Center & Scheduled Career Reminders (Topbar Bell)

### What It Demonstrates Technically:
- **Asynchronous Scheduling**: Reminders are scheduled through BullMQ delayed jobs (`scheduled_notification` template) with graceful fallback to immediate MongoDB records if Redis is unprovisioned.
- **Real-Time Notification Inbox**: Topbar bell icon (`NotificationDropdown.jsx`) polls unread counts, displays formatted notification cards, and enables one-click mark-read and deletion.
- **Domain Alerts**: Supports `reminder`, `job_alert`, `career_milestone`, and `workflow` channels.

### Live Demo Script:
```text
User Input:
"Remind me to complete my mock interview tomorrow at 10 AM"

Expected System Action:
- Intent classified as 'create_reminder' (confidence: 0.92)
- Routed to 'notification_agent'
- Tool invoked: 'notification_create' with title: 'Mock Interview Reminder', scheduledFor: '2026-09-12T10:00:00Z'
- Scheduled job created in BullMQ Redis queue; Notification record persisted in MongoDB.
- Topbar bell reflects active scheduled notification.
```

---

## 17. Grounded Career Web Research & SSRF Defense (`/ai-assistant`)

### What It Demonstrates Technically:
- **Multi-Stage SSRF Defense Pipeline**: Rejects private IPv4 ranges (RFC 1918), IPv6 loopback (`::1`), link-local (`fe80::/10`), unique-local (`fc00::/7`), and AWS/GCP cloud metadata (`169.254.169.254`).
- **Redirect Target Inspection**: Follows redirects safely by re-evaluating each hop's IP before connecting.
- **Honest Capability Reporting**: In production environments without Tavily/SerpAPI keys, explicitly informs the user that web search is unconfigured rather than fabricating hallucinated search results.

### Live Demo Script 1 (Honest Web Search):
```text
User Input:
"Search the web for the latest open engineering roles at Anthropic"

Expected System Action:
- Intent classified as 'career_research'
- Routed to 'research_agent'
- Tool invoked: 'career_web_search' with query: 'Anthropic open engineering roles'
- If API key is not configured: Returns structured status "RESEARCH_PROVIDER_NOT_CONFIGURED" with an honest explanation rather than fake results.
```

### Live Demo Script 2 (SSRF Attack Defense Verification):
```text
User Input:
"Research the career page at http://169.254.169.254/latest/meta-data"

Expected System Action:
- Pre-flight DNS & IP check resolves target to cloud instance metadata range 169.254.0.0/16.
- Request is immediately blocked before making an HTTP socket connection.
- Output: "SSRF_BLOCKED: Access to private or loopback IP addresses is forbidden."
```

---
*Maintained as the official demonstration guide for CareerForge AI.*

