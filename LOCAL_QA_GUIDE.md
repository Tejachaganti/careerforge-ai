# CareerForge AI — Local Interactive QA Setup Guide

This guide configures `T:\Projects\careerforge-ai-main` for local interactive browser QA without touching production infrastructure, production databases, or `T:\Projects\careerforge-ai`.

---

## 1. Environment Variable Reference & Minimum Local Configuration

Template files (placeholders only, zero credentials):
- [Root template](file:///T:/Projects/careerforge-ai-main/.env.example)
- [Backend template](file:///T:/Projects/careerforge-ai-main/server/server/.env.example) → copy to `server/server/.env`
- [Frontend template](file:///T:/Projects/careerforge-ai-main/client/.env.example) → copy to `client/.env`

### `.gitignore` Verification
- Root [`.gitignore`](file:///T:/Projects/careerforge-ai-main/.gitignore) ignores `.env`, `.env.*`, and `.env*`, while explicitly allowing `!.env.example`, `!server/server/.env.example`, and `!client/.env.example`.
- Frontend [`client/.gitignore`](file:///T:/Projects/careerforge-ai-main/client/.gitignore) ignores `.env` and `.env.*`, while explicitly allowing `!.env.example`.
- Local `server/server/.env` and `client/.env` files remain excluded from Git tracking automatically.

### Minimum Configuration Required

1. **MongoDB Development Connection (`server/server/.env`) — Required for backend startup**
   - `MONGO_URI=mongodb://127.0.0.1:27017/careerforge_ai_dev`
   - Must point to a local or isolated development MongoDB instance (`config/db.js` exits with code `1` if `MONGO_URI` is missing). Never use the production MongoDB URI.
2. **JWT Authentication (`server/server/.env`) — Required for signup/login/protected routes**
   - `JWT_SECRET=<random-local-dev-secret-at-least-32-chars>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_URL=http://localhost:5173`
   - `PORT=5000`
3. **OpenRouter AI Integration (`server/server/.env`) — Optional for initial UI & fallback QA**
   - `OPENROUTER_API_KEY=<development-key>` (optional for `/mock-interview` UI navigation and deterministic curated-bank/rubric fallback; required for live AI interview question generation, live AI evaluation, and Learning Hub `/api/ai/ask` topic generation).
   - `OPENROUTER_MODEL=openai/gpt-4o-mini`
4. **Frontend API URL (`client/.env`)**
   - `VITE_API_URL=http://localhost:5000/api` (also the default fallback in `client/src/services/api.js` and `client/src/services/auth.service.js`).

---

## 2. Starting Backend and Frontend Locally

Ensure a local MongoDB development instance is running on `127.0.0.1:27017`, create `server/server/.env` from `server/server/.env.example`, and create `client/.env` from `client/.env.example`.

### Terminal 1 — Backend (`http://localhost:5000`)
```powershell
cd T:\Projects\careerforge-ai-main\server\server
npm start
```
Expected output: `Server running on port 5000` followed by `MongoDB Connected`.

### Terminal 2 — Frontend (`http://localhost:5173`)
```powershell
cd T:\Projects\careerforge-ai-main\client
npm run dev
```
Expected output: Vite local server listening at `http://localhost:5173/`.

---

## 3. Enabling Chrome Remote Debugging Safely (Separate QA Profile)

Never enable remote debugging on your personal signed-in Chrome profile (`AppData\Local\Google\Chrome\User Data\Default`), because local processes on your machine can inspect tabs, cookies, and storage on that debug port.

Use an isolated, temporary QA profile instead:

### Option A — Launch Chrome with a Separate QA Profile & Debug Port (Recommended for Manual QA)
Close any prior QA-only Chrome window, then launch Chrome with a dedicated `--user-data-dir`:

```powershell
$qaProfile = Join-Path $env:TEMP "careerforge-chrome-qa"
& "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  --remote-debugging-port=9222 `
  --user-data-dir="$qaProfile" `
  --no-first-run `
  "http://localhost:5173"
```

### Option B — Connecting via `chrome://inspect/#remote-debugging` (for `chrome_devtools` MCP)
The `chrome_devtools` MCP integration checks for `DevToolsActivePort` inside Chrome's user data directory:
1. Open Chrome using a **separate browser profile** created exclusively for QA (via the Profile switcher → **Add** → name it `QA-Profile`, without signing into personal Google accounts).
2. In that QA profile window, navigate to `chrome://inspect/#remote-debugging`.
3. Enable remote debugging when prompted and confirm localhost debugging is active.
4. Close the QA profile window once interactive QA finishes so the debugging port is closed.

### Post-QA Cleanup
When done testing:
```powershell
Remove-Item -Path (Join-Path $env:TEMP "careerforge-chrome-qa") -Recurse -Force -ErrorAction SilentlyContinue
```
