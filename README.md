# CareerForge AI â€” Version 2

CareerForge AI is a flagship career development workspace that connects a candidateâ€™s profile, resume, job search, learning plan, interview practice, and application pipeline. Its goal is to turn career preparation into one continuous, evidence-based workflow instead of a collection of disconnected tools.

## Product areas

- **Career profile:** verified evidence from a resume, GitHub, LinkedIn, and portfolio.
- **Resume intelligence:** PDF, DOCX, and text ingestion; ATS analysis; version history; resume-grounded Q&A with RAG.
- **Opportunities:** live and curated job discovery, role matching, saved searches, and application tracking.
- **Learning and practice:** skill plans, course material, YouTube transcript tutoring, quizzes, coding practice, interviews, and communication coaching.
- **Application workspace:** draft cover letters and application packages, export tailored resumes, and review each action before submission.
- **CareerForge Copilot:** one place to ask questions and navigate the workspace. Background workflows and notifications are available when Redis is configured.

The product is designed around tenant isolation, source-grounded advice, and human review for consequential application actions. Provider-dependent capabilities report their availability and use a documented fallback where one exists.

## Project structure

```text
client/                 React 19 + Vite application
  src/pages/            Route-level product workspaces
  src/components/       Shared UI and domain components
  src/services/         API clients and client-side domain helpers
server/server/          Express API and background worker
  routes/               HTTP routes and authentication boundaries
  controllers/          Request validation and response formatting
  services/             Product and domain logic
  repositories/          Persistence access
  models/               MongoDB schemas
  agent/, rag/, knowledge/, workflows/
                         Agent routing, retrieval, and durable workflows
```

## Run locally

Use Node.js 20.19 or later, or 22.12 or later (required by the current Vite toolchain). MongoDB is required for the API. OpenRouter is needed for live AI answers; optional integrations are listed in the environment examples.

1. Install the root, client, and server dependencies:

   ```bash
   npm install
   npm install --prefix client
   npm install --prefix server/server
   ```

2. Copy the environment examples and set local values:

   ```powershell
   Copy-Item server/server/.env.example server/server/.env
   Copy-Item client/.env.example client/.env.local
   ```

   Set `MONGO_URI`, `JWT_SECRET`, and `OPENROUTER_API_KEY` in `server/server/.env`. Set `VITE_API_URL=http://localhost:5000/api` in `client/.env.local`. Never commit real credentials.

3. Start the API and web app:

   ```bash
   npm run dev
   ```

   The client runs at `http://localhost:5173`; the API runs at `http://localhost:5000`. The API health endpoint is `GET /api/health`.

4. For background workflows, configure Redis and run the worker in a separate terminal:

   ```bash
   npm run worker
   ```

## Quality checks

```bash
npm test
npm --prefix client test -- --pool=threads --maxWorkers=1 --fileParallelism=false
npm run lint
npm run build
```

The coding runner requires a real configured provider (`docker` or `judge0`) before execution is enabled. Tests use an explicit fake capability and do not execute user code in the Node process.

## Integrations and honest limits

| Capability | Configuration or limit |
|---|---|
| AI responses and resume RAG | `OPENROUTER_API_KEY`; retrieval embeddings need a compatible embeddings provider. Lexical resume evidence remains available when vector embeddings are unavailable. |
| Persistent data and vector records | MongoDB. Atlas vector search is optional; the application has a persistent similarity fallback. |
| Durable autonomous workflows | Redis for BullMQ. Without Redis, queue-backed actions report that the queue is unavailable. |
| Live job search | Adzuna credentials; curated jobs are available as a fallback. |
| Sandboxed code execution | Docker or Judge0. Mock execution is not presented as a real evaluation in production. |
| Web research | A configured search provider. The app reports unavailable providers instead of inventing live results. |
| Email and push notifications | Resend and VAPID configuration, respectively. |
| Employer applications | Packages can be prepared, exported, and tracked. Portal submission is supported only by configured adapters; unsupported portals remain manual. |
| Speech coaching | Browser speech support or a configured transcription provider. Feedback is transcript-based; it is not acoustic phoneme scoring. |

See [server/server/.env.example](server/server/.env.example) and [client/.env.example](client/.env.example) for the complete variable list.

## Version 2 deployment outline

Deploy the client as a static Vite site and the API as a Node.js service. Build from `client` with `npm run build` and publish `client/dist`; `client/vercel.json` already supports SPA route fallback. Run the API from `server/server` with `npm start`. If workflows are enabled, run `npm run worker` as a separate process using the same database and Redis settings.

Before production traffic, configure the production origins in `CLIENT_URL`, set `VITE_API_URL` to the deployed APIâ€™s `/api` base, allow the API host in MongoDB network access, configure the required provider keys, and verify signup, login, resume upload, grounded resume Q&A, job matching, and the health endpoint in staging. Do not enable a code execution provider until its isolation and resource limits are configured.

For the module boundaries and request flows, see [ARCHITECTURE.md](ARCHITECTURE.md). Current audit findings and release checks are in [V2_READINESS.md](V2_READINESS.md).
