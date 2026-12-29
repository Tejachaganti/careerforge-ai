# CareerForge AI — Phase 1H: Diagnose Google Sign-in Configuration Mismatch

**Verification date:** 2026-12-24 UTC  
**Finding:** The staging Google config is enabled, but the staging API rejects the exact new Preview origin with CORS 403. This explains the UI’s “not configured” state when the Preview is calling the staging API. The deployed Preview’s actual compiled API base could not be inspected because unauthenticated requests to the protected deployment redirect to Vercel SSO, so that final runtime condition remains owner-verifiable.

No source, environment, Google Cloud, account, database, or deployment settings were changed. No client ID value or secret was printed.

## Root cause and source evidence

`GoogleAuthButton` does not read a Google client ID from a Vite variable. On mount it calls `api.get("/auth/google/config")`. It sets its local state with:

```js
setConfigured(Boolean(configData.configured && configData.clientId));
setClientId(configData.clientId || null);
```

If that request throws, its catch handler sets `configured` false and clears the ID. On click, the button displays the administrator warning when `effectiveConfigured` is false. Therefore a CORS/network/404 error is presented by this UI as “Google sign-in is not configured,” even when the backend config itself is enabled.

The staging backend’s public config response without an Origin header was HTTP 200 with `configured:true` and a client ID present. The same request with the exact new Preview Origin returned:

```text
HTTP 403
message: Not allowed by CORS
Access-Control-Allow-Origin: absent
```

This is direct evidence that browser JavaScript from this origin cannot read the config response. The backend’s CORS code allows exact entries from `CLIENT_URL` and a Vercel regex. The regex is `^https://careerforge-ai.*\.vercel\.app$`; it does not match the new host `careerforge-6762905f4-teja-s-projects10.vercel.app`. The observed 403 shows this new origin is not otherwise allowed by the active staging CORS configuration. The exact Render environment value was not inspected.

**Root cause:** the new Preview origin is absent from the active staging CORS allowlist (most directly, the Render staging `CLIENT_URL` comma-separated origin list). If the Preview is using `https://careerforge-ai-staging.onrender.com/api`, its config GET is rejected before the Google client ID reaches the frontend. `GoogleAuthButton` catches the rejection and treats it as unconfigured.

Source: [GoogleAuthButton.jsx](</T:/Projects/careerforge-ai/client/src/components/auth/GoogleAuthButton.jsx>), [api.js](</T:/Projects/careerforge-ai/client/src/services/api.js>), [cors.js](</T:/Projects/careerforge-ai/server/server/config/cors.js>), [index.js](</T:/Projects/careerforge-ai/server/server/index.js>), [authRoutes.js](</T:/Projects/careerforge-ai/server/server/routes/authRoutes.js>), and [googleAuth.service.js](</T:/Projects/careerforge-ai/server/server/services/googleAuth.service.js>).

## Configuration findings

### Frontend

- The only relevant Vite variable in the inspected source is `VITE_API_URL`, used as the shared Axios `baseURL` (fallback: `http://localhost:5000/api`). It must be the API base including `/api`.
- There is no `VITE_GOOGLE_CLIENT_ID` read in this Google button implementation. The button takes `clientId` from the backend response.
- The backend response has shape `{ success: true, data: { configured, clientId } }`; the client reads `response.data.data`.
- Once it receives the client ID, GIS initializes with that exact returned value and posts the credential to `/auth/google` on the same Axios base URL.
- The exact Vercel deployment is not inspectable by unauthenticated HTTP: the supplied Preview returns a Vercel SSO 302. Thus the live compiled `VITE_API_URL` and deployed asset age are not independently verified. The owner-reported UI message is consistent with the observed CORS rejection if its API base is staging.

### Backend

- `GET /api/auth/google/config` currently returns HTTP 200, `configured:true`, and a non-empty client ID when called without the Preview Origin.
- Backend reads `GOOGLE_CLIENT_ID`; Google token verification uses the same environment value as its expected audience.
- Backend uses `CLIENT_URL` for exact CORS origins (comma-separated) and password-reset frontend origin selection. Preserve existing intended staging origins when adding the new one.
- Current CORS result for `Origin: https://careerforge-6762905f4-teja-s-projects10.vercel.app` is HTTP 403 `Not allowed by CORS`.

### Client ID mismatch assessment

The frontend does not own a separate client ID in Vite. For the intended API base, the frontend obtains the ID from the same backend whose Google verifier uses `GOOGLE_CLIENT_ID`, so the source architecture avoids two independently configured IDs. Because CORS prevents the new Preview origin from reading the response, its runtime ID cannot be compared in a browser. If `VITE_API_URL` points to a different backend, that backend could return a different ID or `configured:false`; the protected deployed bundle could not be inspected to rule that out.

## Stale build/cache assessment

The current, reproducible 403 is sufficient to explain the warning and does not require a stale Vercel build. A change to Render `CLIENT_URL` is read by the backend at runtime; it should require the normal Render environment update/restart but **does not by itself require a new Preview build**. A new Vercel Preview build/deployment is required if `VITE_API_URL` is missing or wrong, because Vite embeds that variable at build time, or if the deployed source itself must be refreshed. Browser cache can also retain prior assets, but it is not needed to explain the observed CORS failure.

## Exact owner actions

1. In the **Render staging service only**, append the exact origin below to its existing `CLIENT_URL` list, preserving other staging origins:

   ```text
   https://careerforge-6762905f4-teja-s-projects10.vercel.app
   ```

2. Restart/redeploy the staging backend through the normal owner process. Do not edit production CORS settings.
3. Recheck `GET https://careerforge-ai-staging.onrender.com/api/auth/google/config` with the exact Preview `Origin`. Expected: HTTP 200, `Access-Control-Allow-Origin` exactly matches that origin, and JSON reports `configured:true`. Do not print/store the client ID.
4. Through the owner-authorized Preview session, open DevTools Network and verify `/api/auth/google/config` goes to `careerforge-ai-staging.onrender.com/api`, returns 200, and contains `configured:true` plus a non-empty client ID. Verify only the response/request status and booleans in notes.
5. If the Preview’s request targets any other host, set Vercel Preview `VITE_API_URL=https://careerforge-ai-staging.onrender.com/api` and create a new Preview build. Do not change Production Vercel variables.
6. Reload with cache disabled once, confirm the warning no longer appears, and confirm GIS initializes from the returned backend client ID. Do not claim successful authentication until the dedicated staging Google account completes a real sign-in.

**Status:** the mismatch is source-explained and the CORS rejection is live-verified. The smallest safe fix is an owner-managed staging `CLIENT_URL` allowlist update, followed by a Render restart and the checks above. No configuration was changed in this report phase.
