# CareerForge AI — Phase 1F: Real Staging Authentication Verification

**Verification date:** 2026-12-24 UTC  
**Final status: BLOCKED** — no dedicated staging test-account credentials were available, and the previously supplied Preview URL still redirects unauthenticated requests to Vercel SSO. A real Google sign-in, JWT, authenticated profile, refresh, and logout sequence were not performed.

No credentials or tokens were used. No redirect was followed. No production endpoints were contacted. No source, environment, account, database, or deployment settings were changed.

## Individual test results

| # | Test | Evidence | Result |
|---|---|---|---|
| 1 | Staging Preview access | GET to the previously supplied `https://careerforge-gi20mf90u-teja-s-projects10.vercel.app/`, redirects disabled: HTTP 302, `Server: Vercel`, sanitized Location `https://vercel.com/sso-api`. | **BLOCKED** — no frontend document or runtime was served to this unauthenticated request. No different shareable URL was included in the request, so only the known URL was checked. |
| 2 | Google sign-in initialization | Source inspection only: `GoogleAuthButton` fetches `/auth/google/config`, loads Google Identity Services, and initializes `google.accounts.id` with the returned `clientId` when configured. | **BLOCKED** for actual Preview runtime; source flow is present, but no browser runtime was reached. |
| 3 | Dedicated-account Google sign-in | No dedicated staging Google test account or authorized browser session was supplied. | **BLOCKED** — not attempted; no personal or production account was used. |
| 4 | Frontend sends Google ID token to staging backend | Source inspection shows GIS credential callback calls `loginWithGoogle`, which posts `{credential}` to `/auth/google` through the configured API client. | **BLOCKED** for live network evidence; no GIS callback occurred in a browser. |
| 5 | Backend token validation and CareerForge JWT issuance | Source inspection shows backend `verifyIdToken` uses `GOOGLE_CLIENT_ID` as audience and the auth flow issues an app JWT after verified identity resolution. | **BLOCKED** for live evidence; no ID token was submitted and no JWT was issued in this test. |
| 6 | Staging Google config | GET `https://careerforge-ai-staging.onrender.com/api/auth/google/config`: HTTP 200, `configured:true`; client ID present. Client ID value withheld. | **PASS** |
| 7 | Authenticated profile retrieval | No valid staging JWT available. | **BLOCKED** — no authenticated `GET /api/profile` was performed. |
| 8 | Protected endpoint with valid session | No valid staging JWT available. | **BLOCKED** — valid-session acceptance was not tested. |
| 9 | Unauthenticated access | GET `/api/profile` and `/api/learning-agent/context` without credentials both returned HTTP 401. | **PASS** — unauthenticated requests remain rejected. |
| 10 | Persistence after refresh | Source initializes AuthContext from localStorage key `careerforge_token`; no authenticated Preview session was available. | **BLOCKED** for runtime. Source-level persistence behavior is present; refresh persistence was not observed. |
| 11 | Logout and subsequent access | Source logout clears `careerforge_token` and `careerforge_user`; no authenticated session existed to log out. | **BLOCKED** for runtime. No post-logout request was part of an authenticated session. |
| 12 | Production isolation | All HTTP requests were limited to the known staging Preview/API. No production URL, credentials, or configuration was used. | **PASS** for this verification run. |

## Sanitized flow findings

The staging backend config endpoint is ready and confirms that a Google client ID is present, but the value is not reproduced here. The source flow is:

1. Frontend GETs `/api/auth/google/config` from its configured `VITE_API_URL`.
2. Google Identity Services receives the returned client ID and calls the frontend with a Google ID-token credential.
3. Frontend POSTs that credential to `/api/auth/google`.
4. Backend validates its signature/audience and verified email, resolves the user, and returns a CareerForge JWT.
5. Frontend stores the JWT and user in localStorage; API requests attach the JWT as a Bearer token.

Source references: [GoogleAuthButton.jsx](</T:/Projects/careerforge-ai/client/src/components/auth/GoogleAuthButton.jsx>), [AuthContext.jsx](</T:/Projects/careerforge-ai/client/src/context/AuthContext.jsx>), [api.js](</T:/Projects/careerforge-ai/client/src/services/api.js>), [googleAuth.service.js](</T:/Projects/careerforge-ai/server/server/services/googleAuth.service.js>), and [authController.js](</T:/Projects/careerforge-ai/server/server/controllers/authController.js>).

These source findings are not proof that the deployed Preview bundle loaded, that its `VITE_API_URL` targets staging, or that GIS initialized in the browser. No JavaScript console was available. The backend’s public config and unauthenticated 401 behavior are the only current live auth observations beyond the Vercel redirect.

## Required to complete real sign-in verification

1. Provide the exact owner-approved shareable Preview URL if it differs from the previously supplied URL, or have the QA operator access the known Preview through the approved Vercel SSO flow. No protection bypass should be used.
2. Provide an authorized browser session for a designated, team-controlled staging Google test account. No account should be created or substituted with a personal/production identity for this verification.
3. In DevTools, confirm config and auth requests target `careerforge-ai-staging.onrender.com`; verify the GIS credential POST returns success without copying the credential or JWT.
4. Verify `GET /api/profile` and one protected endpoint return success for that session; refresh and confirm the app remains signed in; log out and confirm local auth keys are cleared and a protected request returns 401.
5. Record only endpoint, status, and sanitized staging user ID. Do not record cookies, ID tokens, JWTs, passwords, or secrets.

**Final status: BLOCKED.** Staging OAuth config is live and correctly reports configured, but the known Preview remains behind Vercel SSO for this unauthenticated check and no dedicated staging account/session was available. Real GIS authentication and authenticated-session behavior remain unverified.
