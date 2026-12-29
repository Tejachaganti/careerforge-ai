# CareerForge AI V3 — Phase 1E: Staging Preview Access Verification

**Verification date:** 2026-12-24 UTC  
**Final status: BLOCKED** — the backend OAuth configuration and API CORS pass, but the exact Vercel Preview still redirects unauthenticated requests to Vercel SSO. No frontend bundle/browser runtime or dedicated test account was available for sign-in verification.

No redirect was followed. No cookies, authorization headers, client ID values, tokens, secrets, accounts, or production endpoints were accessed. No source, environment, database, Google Cloud, Vercel, Render, or deployment settings were changed.

## Evidence and results

| Check | Evidence | Result |
|---|---|---|
| Exact Preview URL | GET `https://careerforge-gi20mf90u-teja-s-projects10.vercel.app/` with redirects disabled returned `HTTP/1.1 302 Found`. Sanitized `Location`: `https://vercel.com/sso-api` (query/fragment withheld). `Server: Vercel`, `Content-Type: text/plain`, `Cache-Control: no-store, max-age=0`. | **BLOCKED** — Preview is not publicly accessible to this unauthenticated HTTP client; Vercel SSO/deployment protection is the redirect source. |
| Frontend shell/assets | The 302 occurs before an app shell is served. No app entry HTML/asset was available for inspection. | **BLOCKED** — asset loading cannot be checked without approved Preview access. |
| Browser JavaScript errors | No browser/computer inspection tool or authorized Preview browser session was available. | **BLOCKED** — no console/runtime error claim. |
| Google config | GET `https://careerforge-ai-staging.onrender.com/api/auth/google/config` returned HTTP 200 with `configured:true`; `clientId` was present. The client ID was not printed or recorded. One initial request timed out; a corrected standalone retry returned HTTP 200 and `configured:true`. | **PASS** |
| Preview-origin CORS | GET to the staging config endpoint with `Origin: https://careerforge-gi20mf90u-teja-s-projects10.vercel.app` returned HTTP 200 and an exact `Access-Control-Allow-Origin` match. Response body was discarded. | **PASS** |
| Frontend Google Client ID source | Source shows `GoogleAuthButton` fetches `/auth/google/config` and initializes GIS using the returned `clientId`. | **PASS (source only)**; actual deployed bundle/runtime use cannot be confirmed while the Preview is behind SSO. |
| Frontend API target | Source reads `VITE_API_URL` and defaults to localhost when missing. The deployed Preview bundle could not be inspected because of the 302. | **BLOCKED** — this run cannot confirm the deployed build’s API base. |
| GIS initialization / credential posting | Source loads `https://accounts.google.com/gsi/client`, receives a credential in its JS callback, and posts it to `/api/auth/google`. No runtime was reached. | **PASS (source flow only)**; runtime not verified. |
| Backend verification/JWT | Backend source verifies the GIS ID token against `GOOGLE_CLIENT_ID`, requires a verified email, and creates/links the user before issuing the CareerForge JWT. No credential was submitted. | **PASS (source flow only)**; no real sign-in/JWT issuance verified. |
| Authenticated profile endpoint | `/api/profile` is protected and uses the Bearer JWT from the shared API client. Earlier unauthenticated checks returned 401; no valid staging JWT was available. | **BLOCKED** for authenticated retrieval. |
| Test account | No dedicated staging Google account credentials or authorized operator browser session were provided. | **BLOCKED** — no sign-in attempted and no account created. |
| Production isolation | All HTTP requests in this verification targeted the staging API and staging Preview only. No production configuration or endpoint was touched. | **PASS** for this run. |

## Readiness assessment

The staging backend is configured for Google sign-in and permits the supplied Preview origin through CORS. The source flow is wired to fetch that backend’s public config, initialize GIS, post the resulting ID token to the staging API when `VITE_API_URL` targets staging, and then use the resulting app JWT for protected requests.

The deployment itself is **not observable to an unauthenticated client**. The redirect is from Vercel (`Server: Vercel`, sanitized Location points to Vercel SSO), before React routing, application API calls, or Google Identity Services can execute. This does not prove that the authenticated Preview bundle is misconfigured; it means the built bundle could not be inspected here.

## Remaining owner actions

1. Use the approved Vercel SSO process to grant the designated QA operator access to this Preview. Do not disable or bypass Deployment Protection for this verification.
2. In that authorized browser session, confirm the page loads and inspect the Network panel for the config GET to `careerforge-ai-staging.onrender.com/api/auth/google/config`. Confirm its status is 200 and `configured:true`; do not copy the client ID into notes.
3. Confirm the same Preview build uses `VITE_API_URL=https://careerforge-ai-staging.onrender.com/api` by inspecting the API request destination in DevTools. Confirm GIS initializes with the client ID returned by that staging config request.
4. Designate a unique, team-controlled staging Google QA identity and add it as a Google OAuth test user if the consent screen is in Testing. Do not use a personal or production account; do not create or clean up an account without the owner’s normal approval process.
5. Perform the real sign-in, verify the staging POST to `/api/auth/google` returns a CareerForge JWT without recording it, and confirm authenticated `GET /api/profile` returns HTTP 200 for the QA user. Then verify logout and an unauthenticated protected request returning 401.
6. Record sanitized route/status/user-ID evidence only. Do not capture cookies, Google credentials, client secret, ID token, JWT, or recovery details.

**Final status: BLOCKED.** Backend OAuth readiness and CORS are verified, but Preview access remains gated by Vercel SSO and no dedicated staging test identity/session was available. Frontend asset/runtime checks and real Google sign-in must wait for the owner actions above.
