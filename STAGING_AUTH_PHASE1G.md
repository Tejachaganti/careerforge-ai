# CareerForge AI — Phase 1G: Shareable Preview Authentication Readiness

**Verification date:** 2026-12-24 UTC  
**Final status: BLOCKED** — staging Google configuration is ready, and the owner reports that the exact URL opens in their browser. However, an unauthenticated HTTP GET to that exact URL still returns Vercel SSO, so this session could not inspect the frontend HTML/assets or verify its deployed API/client-ID wiring.

No redirect was followed. No cookies, authorization headers, credentials, IDs, tokens, secrets, or production URLs were captured or used. No configuration, source, account, database, or deployment was changed.

## Evidence and results

| Check | Evidence | Result |
|---|---|---|
| Exact URL requested | `GET https://careerforge-6762905f4-teja-s-projects10.vercel.app/`, with redirects disabled. This is the exact URL supplied for Phase 1G, not either older deployment URL. | Request performed. |
| HTTP status and redirect | `HTTP/1.1 302 Found`; sanitized Location `https://vercel.com/sso-api`; `Server: Vercel`; `Content-Type: text/plain`. No query/fragment or cookie data was recorded. | **BLOCKED** for unauthenticated HTTP access; response indicates Vercel SSO. |
| Manual browser access | The owner states that this URL opens successfully in their browser. | **OWNER-REPORTED PASS**; not independently observed in this session. |
| Frontend HTML | The no-follow request returned a redirect, not an app document. | **BLOCKED** — no app shell or root element inspected. |
| JavaScript/CSS assets | No app shell was served, so no frontend assets could be discovered or fetched. | **BLOCKED**. |
| Browser JavaScript errors | No browser session or console access was available. | **BLOCKED** — no runtime error result. |
| Google config | GET `https://careerforge-ai-staging.onrender.com/api/auth/google/config`: HTTP 200; `configured:true`; `clientId` present. Client ID value withheld. | **PASS** for backend configuration. |
| Frontend Google Client ID | Source fetches `/auth/google/config` and passes its returned client ID to GIS initialization. The exact deployment bundle could not be reached. | **BLOCKED** for deployed runtime; source design verified only. |
| Frontend API target | Source uses `VITE_API_URL`; no deployed bundle/API request from this Preview was observable. The direct config request made by this audit targeted the staging API, but that does not prove the Preview does. | **BLOCKED** for deployed frontend wiring. |
| Real Google authentication | No browser GIS flow or dedicated test account was available. | **BLOCKED**; no sign-in success is claimed. |
| Production isolation | Only the supplied Preview and staging API were contacted. | **PASS** for this audit’s actions. |

## Manual browser vs automated HTTP access

There is no contradiction in the observations: the owner reports manual browser access, while this session’s unauthenticated HTTP client receives a redirect to Vercel SSO. This confirms that the supplied URL is not anonymously accessible through the tested HTTP path. It does **not** establish whether an authorized automation session would pass SSO; no cookies or access tokens were supplied, and no bypass was attempted.

Because the redirect happens before frontend delivery, this run cannot verify script loading, GIS initialization, the actual Vercel Preview `VITE_API_URL`, or browser console errors. The source implementation does fetch the Google client ID from its configured backend and posts a GIS credential to `/api/auth/google`, but source behavior is not evidence of this deployed bundle’s runtime configuration.

## Remaining checks and owner action

1. The owner or QA operator should open the exact URL through the approved Vercel SSO flow and verify the app loads. Keep Deployment Protection enabled; do not share SSO cookies or bypass tokens.
2. In that authorized browser, use DevTools Network to verify the app’s request to `https://careerforge-ai-staging.onrender.com/api/auth/google/config` returns 200 with `configured:true`, and confirm the client ID returned there is the one supplied to GIS. Do not record the ID value.
3. Confirm the Preview’s API calls target only `careerforge-ai-staging.onrender.com/api`; do not rely on local/source defaults.
4. If real sign-in is in scope, continue only with the dedicated staging Google QA account and explicit owner authorization. Verify the actual GIS flow, JWT acceptance by `/api/profile`, session persistence, and logout. No such account or sign-in test was supplied/performed in Phase 1G.

**Final status: BLOCKED.** Owner-reported manual access and the staging config endpoint are positive evidence, but this session remains unable to fetch the frontend shell/assets without Vercel SSO access. The deployed frontend’s client ID/API wiring and real authentication are therefore still unverified.
