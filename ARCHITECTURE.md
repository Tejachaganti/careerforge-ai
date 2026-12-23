# CareerForge AI architecture

This document records the current Version 2 architecture and the boundaries that keep the product understandable and safe to extend.

## Runtime shape

```mermaid
flowchart LR
  Browser[React SPA] -->|HTTPS JSON + JWT| API[Express API]
  API --> Services[Domain services]
  Services --> Repos[Repositories]
  Repos --> Mongo[(MongoDB)]
  Services --> AI[AI and integration providers]
  Services --> Knowledge[Knowledge ingestion and retrieval]
  Knowledge --> Vectors[(Persistent vector records)]
  API --> Queue[BullMQ producer]
  Queue --> Redis[(Redis)]
  Worker[Background worker] --> Redis
  Worker --> Services
  Worker --> Mongo
```

The client is a React single page application built with Vite. The API is an Express service. A separate worker process consumes durable workflows when Redis is configured. MongoDB stores user, resume, application, learning, and workflow records. AI and external service integrations are isolated behind domain services.

## Source ownership

### Client

- `src/App.jsx` owns public routes, protected routes, and compatibility redirects.
- `src/layouts/MainLayout.jsx` owns the authenticated shell and global CareerForge Copilot entry point.
- `src/pages/` contains route-level workspaces. Keep domain UI in `src/components/<domain>/` rather than duplicating complete pages.
- `src/services/api.js` owns the shared Axios client, authentication header, and 401 handling. Domain service modules own endpoint-specific payloads.
- `src/context/` owns app-wide authentication and notification state.

The Opportunities workspace is the canonical UI for job discovery, matching, and tracked applications. Old `/jobs`, `/job-tracker`, and `/job-match*` paths redirect into it. `/ai-assistant` and `/command-center` redirect to the dashboard and its global Copilot. Resume analysis is canonical under `/api/resumes`; the singular resume API is a compatibility adapter for older clients.

### Server

The server follows a request-to-domain flow:

```text
route -> authentication / rate limit -> controller -> service -> repository / provider
```

- `routes/` defines HTTP methods, paths, and middleware.
- `controllers/` validates transport input and shapes responses.
- `services/` owns business rules and orchestrates integrations.
- `repositories/` owns database queries and user scoping.
- `models/` defines persisted records and indexes.
- `agent/` classifies requests and executes allowlisted tools.
- `knowledge/` ingests, chunks, indexes, and retrieves user-owned documents.
- `rag/` assembles bounded evidence and generates grounded responses.
- `workflows/` persists workflow state and exposes it to the worker.

Controllers should not contain domain policy or direct database queries. Services should not accept ownership from client-supplied user IDs; controllers pass the authenticated user ID from `req.user`.

## Key request flows

### Resume analysis and RAG

1. The authenticated user uploads or pastes a resume through `POST /api/resumes/upload`.
2. The resume parser extracts text and structured fields. The knowledge service stores document metadata and chunks and indexes vectors when embeddings are available.
3. ATS analysis uses text extracted from that resume. The review uses retrieved evidence or the exact stored resume text as a bounded fallback.
4. `POST /api/resumes/:id/chat` loads the resume by both resume ID and authenticated owner, retrieves matching chunks constrained to that resume, and supplies those passages to the RAG chain.
5. Responses include safe source descriptors. Contact details are omitted from evidence unless explicitly requested.

### CareerForge Copilot

The assistant stores conversations under the authenticated user. A deterministic router can send specialized requests to allowlisted domain tools. Retrieval and provider context are bounded before model calls. Tool execution is constrained by ownership checks and per-tool safety rules. Approval-gated operations return a reviewable result before any supported external action.

### Durable workflows

The API persists a workflow before enqueueing its ID. The worker loads current state, executes bounded steps, appends events, and saves each transition. Approval-required steps pause for the authenticated user. If Redis is unavailable, queue-backed actions report that condition instead of claiming to have run.

## Tenant and action boundaries

- Protected routes authenticate before service calls.
- Database reads and writes are scoped by the authenticated `userId`.
- Vector retrieval filters by owner, document type, and document ID when provided.
- Retrieved content is treated as untrusted evidence, not executable instructions.
- Web research validates public destinations to block private and metadata addresses.
- Application drafts and exports do not imply submission. External submission requires an approved state and a supported adapter.
- Arbitrary user code is never evaluated in the API process. Real execution requires Docker or Judge0.

## Persistence notes

MongoDB is the system of record. Resume text is stored privately and excluded from normal response DTOs. Knowledge metadata and vectors are stored separately so documents can be reindexed. Learning transcript chunks preserve timestamps for citations. Workflow state and events are persisted independently from queue jobs so they remain inspectable after worker restarts.

MongoDB Atlas `$vectorSearch` may be used when provisioned. The knowledge layer also supports persistent similarity search and lexical retrieval when embeddings are unavailable. User-facing answers should report missing evidence rather than inventing facts.

## Local processes

From the repository root:

- `npm run dev` starts the client and API.
- `npm run worker` starts the optional durable workflow worker.
- `npm test` runs backend tests.
- `npm --prefix client test -- --pool=threads --maxWorkers=1 --fileParallelism=false` runs client tests with bounded worker usage.
- `npm run lint` checks client source.
- `npm run build` creates the production client bundle.

See [README.md](README.md) for setup and [V2_READINESS.md](V2_READINESS.md) for verified results and release prerequisites.
