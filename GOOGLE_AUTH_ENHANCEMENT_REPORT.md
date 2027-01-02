# CareerForge AI — Google Authentication Enhancement Report (Phase 2)

- **Workspace:** `T:\Projects\careerforge-ai-main`
- **Branch / Baseline:** `main` (`db36c06dca7f646af3f9daaeb0e680e43d624613`)
- **Status:** Complete locally (uncommitted, unpushed, not deployed — awaiting review)

---

## 1. Files Modified & Created

### Modified Files
- `client/index.html` — Added `<link rel="preconnect" href="https://accounts.google.com" crossorigin />`, `<link rel="dns-prefetch" href="https://accounts.google.com" />`, and `<title>CareerForge AI</title>`.
- `client/src/services/api.js` — Added `DEFAULT_API_TIMEOUT_MS` (`35000 ms`), `AUTH_ENTRY_PATHS`, `shouldTriggerSessionLogout(error)` guard preventing spurious global logout redirects on `/auth/*` `401` responses, Node-safe `import.meta.env` fallback, and friendly `ECONNABORTED` timeout error handling in `getApiError`.
- `client/src/components/auth/GoogleAuthButton.jsx` — Replaced the hidden zero-sized GIS button + `identityApi.prompt()` fallback with Google's official visible `renderButton`, responsive `ResizeObserver` width clamping (`200–400px`), parallel initialization (`prepareGoogleAuth`), slow-server waking status after `2.5s`, callback refs preventing unnecessary teardown/re-init, duplicate-submission lock, retry button (`forceRefresh`), and concise first-time user disclosure text (`GOOGLE_DISCLOSURE_TEXT`).
- `client/src/pages/Login.jsx` — Removed stray `console.log("Clicked")` from the Forgot Password button while preserving all UI and form behavior.
- `server/server/controllers/authController.js` — Preserved `error.statusCode || error.status` in `login()` so missing credentials (`400`) and Google-only accounts attempting password login (`401`) return accurate HTTP status codes instead of `500`.
- `server/server/test/google-auth.test.js` — Added test coverage for expired Google ID token rejection without raw credential logging and `authController.login` `400`/`401` status mapping.

### Created Files
- `client/src/services/googleIdentity.js` — Reusable GIS initialization module implementing concurrent `Promise.all` config + script loading (`prepareGoogleAuth`), `5-minute` config caching & request deduplication (`getGoogleAuthConfig`), `10s` GIS script load timeout + failed-tag recovery (`loadGoogleIdentityServices`), single-initialize per `clientId`, credential owner routing, and `clampGisButtonWidth`.
- `client/test/google-auth.test.mjs` — Native Node ESM test suite verifying frontend `api.js` interceptor guards and `googleIdentity.js` parallel loading, caching, timeouts, error recovery, and credential routing.
- `GOOGLE_AUTH_ENHANCEMENT_REPORT.md` — This Phase 2 implementation report.

---

## 2. Architectural Changes

1. **Official Visible GIS `renderButton` & One Tap / FedCM Review:**
   - Removed the hidden `h-0 w-0 opacity-0 pointer-events-none` container and removed `identityApi.prompt(...)` -> asynchronous `innerButton?.click()` fallback.
   - Because Chrome FedCM suppression cooldowns and lost synchronous `userActivation` could block popups from asynchronous clicks, rendering Google's official interactive `renderButton` directly inside a visible responsive slot guarantees immediate user-initiated account chooser/confirmation popups.
   - Reviewed One Tap (`prompt()`) separately: kept `auto_select: false` and omitted unsolicited One Tap prompts so returning users retain manual control and multi-account switching works predictably on every click.
2. **Parallel Mount Initialization & Caching:**
   - Split mount work into concurrent `Promise.all` requests in `prepareGoogleAuth`: `GET /api/auth/google/config` (`25s` timeout) and `<script src="https://accounts.google.com/gsi/client">` (`10s` timeout) start simultaneously rather than waiting for Render wake-up before downloading Google's ~285.6 KB script.
   - Public config (`{ configured, clientId }`) is cached in memory (5 min TTL) and shared across `/login` and `/signup` navigations; failed or unconfigured responses are never cached and `Retry Google sign-in` clears the cache (`forceRefresh: true`).
3. **First-Time User Experience & Accessibility:**
   - Added exact disclosure copy below the button: *"Continue with Google. CareerForge AI receives your name, email address and profile picture to create or access your account."*
   - Zero extra OAuth scopes added (`openid email profile` only) and `prompt=consent` was not forced.
   - Added accessible loading skeleton (`role="status"`, `aria-live="polite"`), slow-connect notice (`> 2.5s`), alert states (`role="alert"`), and submitting overlay lock (`aria-busy="true"`).
4. **401 Interceptor Fix (`api.js`):**
   - `shouldTriggerSessionLogout(error)` skips `localStorage` wipe and `careerforge:logout` redirect for authentication-entry endpoints (`/auth/login`, `/auth/signup`, `/auth/google`, `/auth/google/config`, `/auth/forgot-password`, `/auth/reset-password`) so failed sign-in attempts on `/signup` stay on `/signup` with their inline error/toast, while genuine `401` errors on protected routes (including `/auth/change-password`) continue logging out cleanly.

---

## 3. Before / After Measured Latency

Live network component timings measured in audit (`T_config` warm `137.1–243.8 ms`, cold Render `~26,000 ms`, GIS script `2,383.9 ms`) and controlled microbenchmark (`100 ms` config + `150 ms` GIS script simulation via `client/src/services/googleIdentity.js`):

| Scenario | Before (Sequential Waterfall) | After (Parallel + Cached) | Observed Improvement |
| :--- | :--- | :--- | :--- |
| First visit (controlled `100ms` config + `150ms` GIS benchmark) | **`262.57 ms`** (`T_config + T_script`) | **`160.13 ms`** (`max(T_config, T_script)`) | **~39% faster** (`102.44 ms` saved) |
| Subsequent `/login <-> /signup` navigation | Repeated `GET /auth/google/config` (`T_config`) + effect re-init | **`0.07 ms`** (cached config + loaded GIS API) | Eliminates repeat network round-trip |
| First visit under cold Render (`~26s`) + GIS (`2.38s`) | `~28.38s` (`T_config` blocks `T_script` start) | `~max(T_config, T_script)` + DNS/TLS `preconnect` + `"Connecting to authentication server…"` status at `2.5s` | GIS download completes during backend wake-up |

---

## 4. Security Verification

- **Preserved Protections:**
  - `googleAuth.service.js`: RS256 signature & token expiry check via `OAuth2Client.verifyIdToken`, strict `aud === GOOGLE_CLIENT_ID`, `iss` (`https://accounts.google.com` or `accounts.google.com`), non-empty `sub`, and `email_verified === true`.
  - `auth.service.js`: Safe account linking by verified `sub` -> verified email lookup (`409` on conflicting `googleId`), local `password` preserved when linked, passwordless login protection (`401` on local password attempts).
  - `rateLimiters.js` & `authMiddleware.js`: `authLimiter` enforced on `POST /api/auth/google`; `protect` & `authController` log zero raw JWTs or Google credential tokens.

---

## 5. Test & Build Results

### Backend Suite (`server/server` with `$env:NODE_ENV="test"`)
- Command: `npm test` (`node --test test/**/*.test.js`)
- **Result:** **7 suites, 41/41 tests passed, 0 failed, 0 skipped** (`8.40s`), including the new expired-token / no-credential-logging / controller status regression test in `test/google-auth.test.js`.

### Frontend Auth Unit Suite (`client`)
- Command: `node --test test/google-auth.test.mjs`
- **Result:** **1 suite, 5/5 tests passed, 0 failed** (`748.03 ms`), verifying `api.js` `401` logout guards & timeout messages, `prepareGoogleAuth` parallel latency, config caching, GIS script error/timeout recovery, single-init & credential routing, and width clamping.

### Frontend Lint & Production Build (`client`)
- **`npm run lint` (`eslint .`):** **15 pre-existing legacy errors, 0 warnings, 0 new errors** across all modified/added Phase 2 files.
- **`npm run build` (`vite build`):** Exited with code **`0`** (`1047` modules transformed in `984 ms`).

---

## 6. Remaining Limitations

- **Client Component DOM Rendering:** `client` uses Vite without Jest/React Testing Library, so JSX rendering of `<GoogleAuthButton />` is verified via React hooks ESLint rules, Vite production build bundling, and native Node ESM unit tests on `googleIdentity.js` and `api.js`; live visual E2E sign-in should be smoke-tested in Chrome on `https://careerforge-ai-one.vercel.app/` after deployment is authorized.
- **Render Free-Tier Cold Start:** When the Render service spins down after inactivity (~26s cold start observed earlier), parallelization still hides the 2.4s Google script fetch and displays a clear `"Connecting to authentication server…"` notice, though actual backend `/api/auth/google/config` & `/api/auth/google` response time still depends on Render instance warmup.
