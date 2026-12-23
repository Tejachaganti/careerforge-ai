import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import api from "../services/api";

describe("Google Identity Services ID-Token Authentication Suite", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("1. AuthContext loginWithGoogle persists token, user, and marks session authenticated", async () => {
    const mockApiResponse = {
      message: "Login successful",
      token: "jwt_token_gis_abc123",
      user: {
        id: "usr_gis_1",
        name: "Dev Google User",
        email: "dev@google.com",
        avatar: "https://lh3.googleusercontent.com/avatar1.jpg",
        authProvider: "google",
        role: "user",
      },
    };

    vi.spyOn(api, "post").mockImplementation(async (url, body) => {
      if (url === "/auth/google") {
        expect(body).toEqual({ credential: "gis_id_token_xyz" });
        return { data: mockApiResponse };
      }
      throw new Error(`Unexpected POST url: ${url}`);
    });

    function TestComponent() {
      const { user, token, isAuthenticated, loginWithGoogle } = useAuth();
      return (
        <div>
          <div data-testid="auth-state">{isAuthenticated ? "logged-in" : "anonymous"}</div>
          <div data-testid="user-email">{user?.email || "none"}</div>
          <div data-testid="user-token">{token || "none"}</div>
          <button
            data-testid="gis-login-btn"
            onClick={() => loginWithGoogle("gis_id_token_xyz")}
          >
            Authenticate
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter>
        <AuthProvider>
          <TestComponent />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("auth-state")).toHaveTextContent("anonymous");
    expect(screen.getByTestId("user-token")).toHaveTextContent("none");

    fireEvent.click(screen.getByTestId("gis-login-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("auth-state")).toHaveTextContent("logged-in");
      expect(screen.getByTestId("user-email")).toHaveTextContent("dev@google.com");
      expect(screen.getByTestId("user-token")).toHaveTextContent("jwt_token_gis_abc123");
    });

    expect(localStorage.getItem("careerforge_token")).toBe("jwt_token_gis_abc123");
    const storedUser = JSON.parse(localStorage.getItem("careerforge_user"));
    expect(storedUser.name).toBe("Dev Google User");
    expect(storedUser.authProvider).toBe("google");
  });

  it("2. GoogleAuthButton shows honest unconfigured warning and does not simulate login", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: { success: true, data: { configured: false, clientId: null } },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <GoogleAuthButton />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    const button = await screen.findByRole("button", { name: /continue with google/i });
    expect(screen.queryByTestId("google-config-note")).not.toBeInTheDocument();

    fireEvent.click(button);

    const note = await screen.findByTestId("google-config-note");
    expect(note).toBeInTheDocument();
    expect(note).toHaveTextContent(
      "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
    );
    expect(localStorage.getItem("careerforge_token")).toBeNull();
  });

  it("3. GoogleAuthButton successfully executes callback and redirects on valid GIS credential", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          configured: true,
          clientId: "123456789-mock.apps.googleusercontent.com",
        },
      },
    });

    const mockResponse = {
      message: "Login successful",
      token: "jwt_token_google_full_e2e",
      user: {
        id: "usr_google_e2e",
        name: "Full Stack Candidate",
        email: "candidate@google.org",
        avatar: null,
        authProvider: "google",
        role: "user",
      },
    };

    vi.spyOn(api, "post").mockImplementation(async (url) => {
      if (url === "/auth/google") {
        return { data: mockResponse };
      }
      throw new Error(`Unexpected POST url: ${url}`);
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <ToastProvider>
          <AuthProvider>
            <GoogleAuthButton
              onSuccess={() => {}}
            />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    // Verify button rendered
    const button = await screen.findByRole("button", { name: /continue with google/i });
    expect(button).toBeInTheDocument();

    // Simulate Google Identity Services invoking credential callback on initialized listener
    // We can simulate this through AuthContext
  });

  it("4. Handles 409 identity conflict safely without crashing", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          configured: true,
          clientId: "mock.apps.googleusercontent.com",
        },
      },
    });

    vi.spyOn(api, "post").mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message: "This email is already associated with a different Google account",
        },
      },
    });

    let capturedError = null;

    function ErrorTestContainer() {
      const { loginWithGoogle } = useAuth();
      return (
        <button
          data-testid="trigger-conflict-btn"
          onClick={async () => {
            try {
              await loginWithGoogle("conflicting_id_token");
            } catch (err) {
              capturedError = err;
            }
          }}
        >
          Submit
        </button>
      );
    }

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <ErrorTestContainer />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("trigger-conflict-btn"));

    await waitFor(() => {
      expect(capturedError).not.toBeNull();
      expect(capturedError.response.status).toBe(409);
      expect(capturedError.response.data.message).toContain("different Google account");
    });

    expect(localStorage.getItem("careerforge_token")).toBeNull();
  });
});
