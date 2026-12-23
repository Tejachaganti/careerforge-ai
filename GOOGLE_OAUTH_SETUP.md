# Google Authentication Setup for CareerForge AI V2

CareerForge AI V2 implements **Google Identity Services (GIS) ID-Token Credential Flow** for authentication alongside the existing email/password system.

---

## 1. Architecture & Security Overview

- **ID-Token Credential Flow**: The frontend loads Google Identity Services (`https://accounts.google.com/gsi/client`) and receives a cryptographically signed Google ID-token credential.
- **Server-Side Verification**: The backend verifies the ID token using `google-auth-library` and the configured `GOOGLE_CLIENT_ID`. Profile attributes (email, name, picture) are extracted **exclusively** from the cryptographically verified JWT payload. Client-supplied identity data is never trusted.
- **Account Linking & Resolution**:
  - If a user with a matching verified email (`email_verified === true`) exists and is not linked to another Google identity, the account is safely linked with `googleId` without overwriting the existing password.
  - If the email is already linked to a different Google account, an HTTP 409 conflict is returned safely.
  - If no account exists, a new user is created with `authProvider: 'google'`, `googleId`, and `isEmailVerified: true`.
- **Google-Only Account Protection**: Google-only users (who do not have a local password) cannot be logged into via password login. Password attempts are rejected cleanly with HTTP 401 without crashing `bcrypt` or the server.
- **Honest Unconfigured Fallback**: If `GOOGLE_CLIENT_ID` is not set in `server/server/.env`, the public config endpoint `GET /api/auth/google/config` reports `{ configured: false, clientId: null }`. Clicking "Continue with Google" shows an honest status note:
  > *"Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."*
  `POST /api/auth/google` returns HTTP 503 if attempted. It never simulates a successful login.

---

## 2. Google Cloud Console Setup

To enable Google Sign-In in your deployment or local development:

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Select your project (or create a new one: e.g., `careerforge-ai`).
3. Navigate to **APIs & Services** > **OAuth consent screen**:
   - User Type: **External**.
   - App name: `CareerForge AI`.
   - User support email: your developer email.
   - Developer contact email: your developer email.
   - Scopes: `openid`, `profile`, `email`.
4. Navigate to **APIs & Services** > **Credentials**:
   - Click **+ CREATE CREDENTIALS** > **OAuth client ID**.
   - Application type: **Web application**.
   - Name: `CareerForge AI Web Client`.
   - **Authorized JavaScript origins**:
     - `http://localhost:5173` (for local development)
     - `https://your-production-domain.com` (for production)
   - *Note: Authorized redirect URIs are NOT required for the GIS ID-token credential flow.*
5. Copy your **Client ID** (e.g., `1234567890-abcdef.apps.googleusercontent.com`).

---

## 3. Environment Configuration

Add your Client ID to `server/server/.env`:

```env
# Google OAuth Configuration (Google Identity Services)
GOOGLE_CLIENT_ID=1234567890-abcdef.apps.googleusercontent.com
```

*Note: `GOOGLE_CLIENT_SECRET` is not required for the Google Identity Services frontend ID-token flow. The public Client ID is exposed safely through `GET /api/auth/google/config` to initialize the client widget.*

Restart the backend server after editing `.env`:
```powershell
# In server/server
npm run dev
```

---

## 4. Endpoints Reference

### `GET /api/auth/google/config`
Public endpoint returning configuration status.
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "configured": true,
      "clientId": "1234567890-abcdef.apps.googleusercontent.com"
    }
  }
  ```

### `POST /api/auth/google`
Authenticates a user using their Google Identity Services ID-token credential.
- **Request Body**:
  ```json
  {
    "credential": "ey..."
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "message": "Login successful",
    "token": "<careerforge_jwt_token>",
    "user": {
      "id": "67...a1",
      "name": "Alex Candidate",
      "email": "alex@gmail.com",
      "role": "user",
      "avatar": "https://lh3.googleusercontent.com/...",
      "authProvider": "google"
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Token missing, unverified email in Google payload, or malformed request.
  - `401 Unauthorized`: Token invalid or expired according to Google's public certs.
  - `409 Conflict`: Account email collision with another Google identity or concurrent creation race.
  - `503 Service Unavailable`: Google sign-in is not configured on the server.
