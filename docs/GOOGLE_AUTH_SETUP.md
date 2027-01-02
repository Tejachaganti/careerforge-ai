# Google Authentication Environment & OAuth Configuration

CareerForge AI uses **Google Identity Services (GIS)** on the frontend and **`google-auth-library`** ID token verification on the backend.

## 1. Required Backend Environment Variable

Set the following variable in your backend environment (`server/server/.env` for local development, or your hosting provider's environment variables for deployment):

```env
GOOGLE_CLIENT_ID=<your-google-oauth-web-client-id>.apps.googleusercontent.com
```

### Behavior Notes
- **No frontend secret or duplicate env required:** The frontend fetches the public `clientId` dynamically from `GET /api/auth/google/config`.
- **Safe fallback when unset:** If `GOOGLE_CLIENT_ID` is omitted or blank:
  - `GET /api/auth/google/config` returns `{ success: true, data: { configured: false, clientId: null } }`.
  - `POST /api/auth/google` returns HTTP `503`.
  - Email/password login, signup, and password reset continue operating normally.
- **No Client Secret required:** The GIS ID-token flow verifies cryptographically signed JWT ID tokens against Google's public JWKS keys using `GOOGLE_CLIENT_ID` as the expected audience (`aud`) and validates `iss` (`https://accounts.google.com` or `accounts.google.com`) and `email_verified === true`.

---

## 2. Google Cloud Console Configuration

In Google Cloud Console (**APIs & Services -> Credentials -> OAuth 2.0 Client IDs -> Web application**), add the following **Authorized JavaScript origins**:

### Local Development
- `http://localhost:5173`
- `http://127.0.0.1:5173`
- `http://localhost:3000` (if serving/testing on port 3000)

### Production
- `https://careerforge-ai-one.vercel.app`
- Any additional custom domain configured in `CLIENT_URL`

*(Note: GIS ID-token verification does not require Authorized Redirect URIs unless OAuth authorization-code redirect flows are added later.)*
