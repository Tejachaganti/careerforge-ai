# CareerForge AI V3 — Phase 1B: Staging Authentication Stabilization

**Status: READY FOR CONFIGURATION**  
The implementation and staging frontend origin are identified. The verified blocker is that the staging API reports Google sign-in as unconfigured. No Google Cloud, Render, Vercel, database, source, or environment settings were changed in this phase.

## 1. Existing authentication architecture

The existing implementation uses **Google Identity Services (GIS) ID-token credential flow**, alongside email/password authentication. It is not an OAuth authorization-code/redirect flow.

1. On `/login` and `/signup`, `GoogleAuthButton` requests `GET /api/auth/google/config` through the shared API client.
2. When the backend says Google is configured, the frontend loads `https://accounts.google.com/gsi/client` and initializes `google.accounts.id` with the returned client ID. GIS returns an ID-token credential to the frontend callback.
3. The frontend posts `{ credential }` to `POST /api/auth/google`.
4. The backend verifies the token with `google-auth-library` and checks it against `process.env.GOOGLE_CLIENT_ID` as the token audience. It accepts only a verified email, then finds/links or creates the user and issues the app JWT.
5. The frontend stores the JWT under `careerforge_token` and the user under `careerforge_user` in localStorage. The Axios client sends `Authorization: Bearer <token>`. Protected API middleware verifies the JWT and resolves the user from MongoDB.
6. Logout clears the client token/user and local push subscription state. There is no server-side session-revocation/logout endpoint in the inspected flow; a copied JWT remains valid until expiry (default `7d`, configurable through `JWT_EXPIRES_IN`).

Relevant source: [GoogleAuthButton.jsx](</T:/Projects/careerforge-ai/client/src/components/auth/GoogleAuthButton.jsx>), [AuthContext.jsx](</T:/Projects/careerforge-ai/client/src/context/AuthContext.jsx>), [api.js](</T:/Projects/careerforge-ai/client/src/services/api.js>), [authRoutes.js](</T:/Projects/careerforge-ai/server/server/routes/authRoutes.js>), [authController.js](</T:/Projects/careerforge-ai/server/server/controllers/authController.js>), [googleAuth.service.js](</T:/Projects/careerforge-ai/server/server/services/googleAuth.service.js>), and [authMiddleware.js](</T:/Projects/careerforge-ai/server/server/middleware/authMiddleware.js>).

### Endpoints and redirects

- Public config: `GET /api/auth/google/config`.
- Google sign-in: `POST /api/auth/google`.
- Email/password: `POST /api/auth/signup`, `POST /api/auth/login`.
- Protected change password: `POST /api/auth/change-password`.
- **OAuth callback endpoint: none.** GIS returns the credential through a JavaScript callback; the application then calls `/api/auth/google`.
- **Authorized redirect URI: none required by this flow.** Do not invent or enter an API callback URL for this GIS credential flow.

## 2. Exact configuration requirements

### Google Cloud Console — staging web client

Create or select a **Web application** OAuth client dedicated to staging. Use its **Client ID** as the value for the Render staging `GOOGLE_CLIENT_ID` below.

Authorized JavaScript origin for the supplied frontend:

```text
https://careerforge-gi20mf90u-teja-s-projects10.vercel.app
```

The origin is exact and has no trailing slash. The backend Render URL is not a JavaScript origin for this flow because GIS runs on the Vercel frontend. **Authorized redirect URIs: none.** If the OAuth consent screen is in Testing, add the dedicated staging QA Google account as a test user. Use `openid`, `profile`, and `email` identity scopes only.

Keep a separate OAuth web client for production. Configure only the confirmed production frontend origin on that production client; it was not supplied here and is not inferred in this guide. Never reuse a production client’s configuration to make staging work.

### Render — staging backend service only

Set the following on the Render service for `careerforge-ai-staging`:

```text
GOOGLE_CLIENT_ID=<staging Web application client ID from Google Cloud>
CLIENT_URL=https://careerforge-gi20mf90u-teja-s-projects10.vercel.app
```

- `GOOGLE_CLIENT_ID` is the **only Google-specific server variable required** by this implementation. `GOOGLE_CLIENT_SECRET` is not used or required.
- Keep `CLIENT_URL` set to the staging frontend origin so CORS and password-reset links use the staging site. The CORS code accepts comma-separated origins if the staging service intentionally serves more than one. Keep the staging origin first if multiple are configured because password-reset origin resolution uses the first valid entry.
- Do not copy production MongoDB, JWT, provider, or OAuth values into the staging service. Keep the staging service on its existing staging database and secrets.
- Save the Render environment update and allow the staging service to restart/redeploy before retesting. No Render setting was changed during this audit.

### Vercel — supplied Preview deployment

For the Vercel project/deployment serving the supplied preview, configure this **non-secret** build variable in the **Preview** environment (scoped to the staging branch/deployment as available):

```text
VITE_API_URL=https://careerforge-ai-staging.onrender.com/api
```

The current code fetches the GIS client ID from the API, so do **not** add `VITE_GOOGLE_CLIENT_ID` or any Google secret to Vercel. Vite embeds `VITE_*` values at build time; a changed Preview value requires a new preview build/deployment. Production Vercel environment values must continue to point to production and must not be changed for this staging setup.

### CORS check

The built-in preview regex is `^https://careerforge-ai.*\.vercel\.app$`, which does not match the supplied host because it begins `careerforge-gi...`. However, a read-only GET to the staging config endpoint with the supplied `Origin` header returned HTTP 200 and `Access-Control-Allow-Origin: https://careerforge-gi20mf90u-teja-s-projects10.vercel.app`. This proves that the supplied origin was allowed by the deployed backend at verification time, most likely through its configured `CLIENT_URL`. Keep that exact staging origin in Render `CLIENT_URL`; do not rely on the regex for this deployment.

## 3. Root cause of `configured:false`

The inspected `GoogleAuthService.isConfigured()` returns true only when `process.env.GOOGLE_CLIENT_ID` exists and contains non-whitespace text. `getGoogleConfig()` reports `configured:false` and a null client ID otherwise. The staging response was HTTP 200 with `data.configured:false`.

**Verified root cause:** the effective Render staging process has no non-empty `GOOGLE_CLIENT_ID` under the exact name consumed by the backend. The endpoint cannot distinguish an unset variable from an empty/whitespace value, and Render environment settings were not inspected, so that narrower distinction is not claimed.

- **Missing backend credentials/client secret:** not the cause; no client secret is used in this flow.
- **Incorrect variable name:** the source expects exactly `GOOGLE_CLIENT_ID`. A `VITE_GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` alone will not configure the backend.
- **Frontend/backend mismatch:** Vercel requires the backend `VITE_API_URL`; the client ID comes from the backend config response. The deployed Vercel build’s actual environment value was not independently inspected.
- **OAuth origin mismatch:** not the cause of `configured:false`, which is calculated solely from the backend environment variable. The supplied Vercel origin did pass the deployed CORS GET check. Google Cloud origin allowlisting has not yet been tested through a real GIS sign-in.
- **Redirect URI mismatch:** not applicable; this code has no redirect callback.

The local checkout’s environment files are not a source of staging configuration and were not used. The server environment example does not currently list `GOOGLE_CLIENT_ID`, while `GOOGLE_OAUTH_SETUP.md` documents it; this documentation inconsistency does not by itself establish Render’s value.

## 4. Required manual configuration steps

1. In Google Cloud, create/select a staging-only Web application OAuth client. Add the exact Vercel origin above under Authorized JavaScript origins. Leave Authorized redirect URIs empty for this flow. If consent is in Testing, add the staging QA Google identity as a test user.
2. In Render’s **staging service only**, set `GOOGLE_CLIENT_ID` to that staging client ID and `CLIENT_URL` to the exact Vercel origin. Confirm the staging service still references its staging-only database and secrets. Restart/redeploy the staging service.
3. In Vercel, set `VITE_API_URL` to the staging Render API URL in Preview scope for the staging deployment. Do not edit Production environment values. Rebuild/redeploy the preview.
4. Confirm `GET https://careerforge-ai-staging.onrender.com/api/auth/google/config` returns `configured:true`. Do not publish the returned client ID in the report or logs; it is public metadata but not needed in evidence.
5. Follow the verification checklist below with the dedicated account. Do not proceed to feature-level write tests until identity and target origin are confirmed.

## 5. Dedicated staging test-account procedure

No account was created or accessed for this report.

1. Have the staging owner designate a unique QA mailbox/alias controlled by the test team, reserved solely for staging. Do not use a personal, existing user, or production account.
2. For email/password verification, open only the supplied Vercel Preview URL and register that dedicated address through `/signup` with a unique test password stored in the approved team vault. Registration creates a staging record; do not delete it without a separate authorized cleanup plan.
3. For Google verification, use a dedicated Google identity for the same QA purpose and add it to the OAuth consent screen’s test-user list if the app is in Testing. Ensure its email does not already belong to another CareerForge account, because this backend links accounts by verified email. The first Google sign-in can create a user record in staging.
4. Record only the test account label and staging user ID in team test notes. Never place passwords, ID tokens, JWTs, OAuth client secrets, or mailbox recovery codes in this report, browser screenshots, or logs.
5. Keep the staging user and all test records in staging. Do not reuse the resulting JWT against production. Revoke/clean up the QA identity only through an explicitly approved staging cleanup process.

## 6. Verification checklist

Run after manual configuration and with the dedicated test identity:

| Step | Action | Expected evidence |
|---|---|---|
| Config endpoint | GET staging `/api/auth/google/config` | HTTP 200 and `data.configured:true`; response includes the staging client ID used by GIS. Keep it out of logs/report. |
| Frontend API target | In Preview browser DevTools Network, inspect config request | Request goes to `careerforge-ai-staging.onrender.com`, not localhost or production; response is not blocked by CORS. |
| Google sign-in | Use GIS button on the supplied Preview URL with QA identity | Real Google credential callback occurs; POST goes to staging `/api/auth/google`; backend returns HTTP 200 with app JWT and expected QA user. Do not paste/store the credential or JWT in notes. |
| JWT validation | Use the browser’s resulting authenticated session to request `GET /api/profile` | HTTP 200 for QA profile. A deliberately unauthenticated request remains 401. Never export the token. |
| Protected access | Load a representative protected endpoint/page, such as `/api/learning-agent/context` | Authenticated request succeeds for QA user; unauthenticated request returns 401; response belongs only to that staging user. |
| Logout | Use app logout, then inspect local auth keys and call a protected GET without credentials | `careerforge_token` and `careerforge_user` are removed; protected GET returns 401. Document that this is client-side logout and does not revoke a copied JWT. |
| Production isolation | Inspect request origins and browser storage during the staging test | Every auth/API request targets the staging frontend/backend. Do not sign into production or use a production JWT. Confirm no Production Vercel/Render settings were changed. |
| Email/password (optional) | Sign in with the dedicated staging account | `POST /api/auth/login` returns an app JWT; `/api/profile` accepts it. Keep this check separate from Google OAuth. |

After auth passes, proceed to Phase 1A’s protected feature smoke matrix using the same dedicated staging account and clearly isolated test records.

## 7. Regression tests and remaining blockers

Existing tests to retain/run when implementation testing is authorized:

- `client/src/test/google-auth.test.jsx` — config-unavailable behavior, GIS credential callback, and session persistence.
- `server/server/test/google-auth.test.js` and `server/server/test/stage2-9-google-oauth-mocked.test.js` — backend token verification, account resolution/linking, and configuration behavior.
- Add/retain a contract test that `GET /api/auth/google/config` is public and reflects only a non-empty `GOOGLE_CLIENT_ID`; add a CORS regression for the exact staging preview origin.

Remaining blockers before staging auth can be called verified:

- A staging owner must set the staging OAuth client ID in Render and trigger the staging restart/redeploy.
- The Vercel Preview build must target the staging API through `VITE_API_URL`.
- A unique staging QA identity must be designated; no credentials were supplied or used.
- A real GIS sign-in must confirm Google Cloud origin/consent settings. The preceding CORS GET proves API CORS only, not Google’s JavaScript-origin allowlist.
- Staging account creation and successful JWT/profile checks have not happened yet.

**Final status: READY FOR CONFIGURATION.** The source flow, exact required variable, supplied frontend origin, API endpoints, and absence of redirect URIs are established. Configuration and account creation remain manual owner actions; this phase made none of them.
