# CareerForge AI V3 — Phase 1D: Preview Access and Authentication Readiness

**Verification date:** 2026-12-24 UTC  
**Final status: BLOCKED** — the Preview is protected by Vercel SSO and the dedicated staging Google test account/operator session is not available here. Backend Google configuration and API CORS are ready, but no real sign-in was attempted and no JWT/profile success is claimed.

No redirect was followed during the diagnostic request. No cookies, authorization headers, tokens, or redirect query values were recorded. No source, account, environment, Google Cloud, database, deployment, or production settings were changed.

## 1. HTTP 302 diagnosis

Request: `GET https://careerforge-gi20mf90u-teja-s-projects10.vercel.app/` with redirects disabled.

| Evidence | Observed |
|---|---|
| HTTP status | `HTTP/1.1 302 Found` |
| Sanitized Location | `https://vercel.com/sso-api` (query and fragment omitted) |
| `Server` | `Vercel` |
| `Content-Type` | `text/plain` |
| `Cache-Control` | `no-store, max-age=0` |
| Cookies/auth headers | Not printed or recorded |

**Root cause:** the redirect is from Vercel’s SSO/deployment-protection layer. The request is redirected to Vercel SSO before a frontend document or JavaScript runs. It is not a React route redirect and did not originate from CareerForge’s backend authentication. The backend `/api/auth/google` handler verifies credentials and returns JSON; it is not responsible for the Preview root redirect.

**Preview accessibility:** the Preview is **not publicly accessible** to an unauthenticated HTTP client. Access may work for an authorized Vercel team member/tester after Vercel SSO. No bypass or redirect follow-up was attempted. This report does not infer that protection should be disabled.

## 2. Frontend authentication readiness

### Verified from current source

- `GoogleAuthButton` requests `/auth/google/config` through the shared API client. When configured, it loads `https://accounts.google.com/gsi/client`, initializes `google.accounts.id` using the returned `clientId`, and receives a GIS credential in its JavaScript callback.
- It calls `loginWithGoogle(credential)`, which sends `{ credential }` through Axios to `/auth/google`.
- `client/src/services/api.js` uses `VITE_API_URL` (with a localhost development fallback) and attaches `Authorization: Bearer <JWT>` from localStorage to API calls.
- The backend exposes public `GET /api/auth/google/config` and `POST /api/auth/google`. Google token verification checks the token audience against backend `GOOGLE_CLIENT_ID` and requires a verified email before creating/linking the user and issuing the CareerForge JWT.
- `GET /api/profile` is protected by auth middleware and is the appropriate profile retrieval check after sign-in.

Source: [GoogleAuthButton.jsx](</T:/Projects/careerforge-ai/client/src/components/auth/GoogleAuthButton.jsx>), [AuthContext.jsx](</T:/Projects/careerforge-ai/client/src/context/AuthContext.jsx>), [api.js](</T:/Projects/careerforge-ai/client/src/services/api.js>), [authRoutes.js](</T:/Projects/careerforge-ai/server/server/routes/authRoutes.js>), [authController.js](</T:/Projects/careerforge-ai/server/server/controllers/authController.js>), [googleAuth.service.js](</T:/Projects/careerforge-ai/server/server/services/googleAuth.service.js>), [profileRoutes.js](</T:/Projects/careerforge-ai/server/server/routes/profileRoutes.js>), and [authMiddleware.js](</T:/Projects/careerforge-ai/server/server/middleware/authMiddleware.js>).

### Verified against staging API

- `GET https://careerforge-ai-staging.onrender.com/api/auth/google/config` returned HTTP 200, `configured:true`, and a client ID was present. Its value was intentionally not printed.
- The same GET with the supplied Preview `Origin` returned HTTP 200 and an exact `Access-Control-Allow-Origin` for the Preview domain.
- Four unauthenticated protected GETs (`/api/profile`, `/api/resumes/history`, `/api/coding/capability`, `/api/learning-agent/context`) returned 401.

### Not verified in the deployed frontend

Because Vercel SSO redirected the root request before serving an app shell, the deployed Vite bundle and its actual `VITE_API_URL` could not be inspected. The source is designed to fetch the staging client ID from whichever backend `VITE_API_URL` selects; however, this run did not prove that the protected Preview bundle targets the staging API or that GIS initialized in a browser. The backend config response alone does not prove the deployed frontend consumed it.

## 3. Test-account readiness

**Not ready for an end-to-end sign-in in this session.** No dedicated staging test account credentials or authorized Vercel Preview session were supplied. No account was created and no existing personal/production identity was used.

The owner/test operator should:

1. Use Vercel’s approved SSO access process to authorize the intended QA operator for this specific Preview deployment. Keep deployment protection enabled unless the owner separately chooses a supported access policy.
2. Designate a unique, team-controlled staging Google QA identity that is not already linked to a CareerForge user. If the Google consent screen is in Testing, add this identity under its test users.
3. Use only that identity on the staging Preview. The first Google sign-in may create a user in the staging MongoDB database. Do not use a personal or production account, and do not delete test records without a separately authorized cleanup plan.
4. Keep credentials in the approved team vault. Do not place the password, Google ID token, CareerForge JWT, cookies, or account recovery material in screenshots, logs, or this report.

## 4. Exact remaining owner actions

1. Grant the test operator approved Vercel SSO access to the supplied Preview (or provide the owner/operator with a working authorized session). Re-run a no-follow root check from that context if needed; do not bypass deployment protection.
2. Confirm the Preview’s Vercel Preview environment sets `VITE_API_URL=https://careerforge-ai-staging.onrender.com/api`. Confirm this from the authorized browser Network panel when the page loads. Do not alter Production Vercel variables.
3. Sign in with the dedicated staging Google QA identity. In Network, verify the config GET goes to the staging Render API and says `configured:true`; verify GIS receives a credential and the credential is posted to the staging `POST /api/auth/google` endpoint. Record only HTTP status and sanitized user ID, never token values.
4. Confirm the sign-in response contains a CareerForge JWT without copying it into notes. Verify the authenticated `GET /api/profile` returns HTTP 200 for the QA user and an authenticated protected endpoint succeeds.
5. Log out, confirm the client auth keys are cleared, and confirm a subsequent protected GET without a token returns 401. Logout is client-side in the current implementation; this does not revoke a previously copied JWT before expiry.
6. Keep all checks on the supplied staging Preview and staging API. No production endpoint needs to be accessed to establish that this test run is staging-only; production configuration isolation remains outside this read-only verification.

## 5. Test outcome summary

| Area | Result |
|---|---|
| Staging Google config | **PASS** — HTTP 200, `configured:true`; client ID present, value withheld. |
| Backend CORS for Preview origin | **PASS** — exact origin allowed. |
| Preview publicly accessible | **FAIL for public access** — Vercel SSO 302; **BLOCKED** for authorized operator access in this session. |
| Frontend uses staging Google Client ID | **BLOCKED** — source flow is correct and backend config is ready, but protected deployed bundle/browser runtime could not be inspected. |
| Google GIS initialization | **BLOCKED** — no frontend runtime reached. |
| Real staging Google sign-in/JWT | **BLOCKED** — no authorized Preview session or dedicated test-account access. |
| Authenticated profile/protected route | **BLOCKED** — no valid staging JWT. |
| Unauthenticated protected routes | **PASS** — four representative GETs returned 401. |
| Production non-interference | **PASS for this run** — no production URL, account, configuration, or data was touched. |

## Final status: BLOCKED

The redirect cause is identified as Vercel SSO/deployment protection. The backend OAuth configuration and CORS are ready, but a real sign-in cannot be tested until the owner provides approved Preview access and designates the dedicated staging Google QA identity. After those steps, repeat the frontend, GIS, JWT, and profile checks above before marking authentication PASS.
