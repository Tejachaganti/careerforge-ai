import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import api from "../services/api";

describe("Google Identity Services ID-Token Authentication Suite", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    delete window.google;
    document.getElementById("google-identity-services-client")?.remove();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    delete window.google;
    document.getElementById("google-identity-services-client")?.remove();
  });

  function renderGoogleButton(props = {}) {
    return render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <GoogleAuthButton {...props} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );
  }

  async function waitForGoogleScript() {
    let script;
    await waitFor(() => {
      script = document.getElementById("google-identity-services-client");
      expect(script).toBeInTheDocument();
    });
    return script;
  }

  function provideGoogleIdentityServices() {
    let initializedOptions;
    const identityApi = {
      initialize: vi.fn((options) => { initializedOptions = options; }),
      renderButton: vi.fn((container) => {
        const innerButton = document.createElement("div");
        innerButton.setAttribute("role", "button");
        container.appendChild(innerButton);
      }),
      prompt: vi.fn(),
    };
    window.google = { accounts: { id: identityApi } };
    return { identityApi, getInitializedOptions: () => initializedOptions };
  }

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

  it("shows the unconfigured warning and keeps Google sign-in disabled", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: { success: true, data: { configured: false, clientId: null } },
    });

    renderGoogleButton();

    const note = await screen.findByTestId("google-config-note");
    expect(note).toBeInTheDocument();
    expect(note).toHaveTextContent(
      "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
    );
    expect(screen.getByRole("button", { name: /continue with google/i })).toBeDisabled();
    expect(api.get).toHaveBeenCalledWith("/auth/google/config");
    expect(localStorage.getItem("careerforge_token")).toBeNull();
  });

  it("keeps clicks disabled during configuration and Google script loading", async () => {
    let resolveConfiguration;
    vi.spyOn(api, "get").mockReturnValueOnce(new Promise((resolve) => {
      resolveConfiguration = resolve;
    }));

    renderGoogleButton();
    const button = screen.getByRole("button", { name: /continue with google/i });
    expect(button).toBeDisabled();
    expect(screen.getByTestId("google-auth-status")).toHaveTextContent(/checking google sign-in/i);
    fireEvent.click(button);
    expect(screen.queryByTestId("google-config-note")).not.toBeInTheDocument();

    resolveConfiguration({
      data: { success: true, data: { configured: true, clientId: "pending.apps.googleusercontent.com" } },
    });
    const script = await waitForGoogleScript();
    expect(button).toBeDisabled();
    expect(screen.getByTestId("google-auth-status")).toHaveTextContent(/loading google sign-in/i);
    fireEvent.click(button);
    expect(screen.queryByTestId("google-script-note")).not.toBeInTheDocument();

    provideGoogleIdentityServices();
    fireEvent.load(script);
    await waitFor(() => expect(button).toBeEnabled());
  });

  it("does not inject the Google script after unmount during config loading", async () => {
    let resolveConfiguration;
    vi.spyOn(api, "get").mockReturnValueOnce(new Promise((resolve) => {
      resolveConfiguration = resolve;
    }));

    const view = renderGoogleButton();
    view.unmount();
    await act(async () => {
      resolveConfiguration({
        data: { success: true, data: { configured: true, clientId: "unmounted.apps.googleusercontent.com" } },
      });
    });
    expect(document.getElementById("google-identity-services-client")).not.toBeInTheDocument();
  });

  it("reports a config request failure and retries configuration", async () => {
    vi.spyOn(api, "get")
      .mockRejectedValueOnce(new Error("network unavailable"))
      .mockResolvedValueOnce({
        data: { success: true, data: { configured: false, clientId: null } },
      });

    renderGoogleButton();
    expect(await screen.findByTestId("google-config-note")).toHaveTextContent(/configuration could not be reached/i);
    fireEvent.click(screen.getByTestId("google-auth-retry"));
    expect(await screen.findByTestId("google-config-note")).toHaveTextContent(/not configured for this environment/i);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("rejects configuration without a non-empty client ID", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: { success: true, data: { configured: true, clientId: "   " } },
    });

    renderGoogleButton();
    expect(await screen.findByTestId("google-config-note")).toHaveTextContent(/not configured for this environment/i);
    expect(document.getElementById("google-identity-services-client")).not.toBeInTheDocument();
  });

  it("reports Google script failure and retries initialization", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { success: true, data: { configured: true, clientId: "retry.apps.googleusercontent.com" } },
    });

    renderGoogleButton();
    const failedScript = await waitForGoogleScript();
    fireEvent.error(failedScript);
    expect(await screen.findByTestId("google-script-note")).toHaveTextContent(/could not load/i);
    expect(failedScript).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("google-auth-retry"));
    const retryScript = await waitForGoogleScript();
    expect(retryScript).not.toBe(failedScript);
    const google = provideGoogleIdentityServices();
    fireEvent.load(retryScript);
    await waitFor(() => expect(screen.getByRole("button", { name: /continue with google/i })).toBeEnabled());
    expect(google.identityApi.initialize).toHaveBeenCalledTimes(1);
  });

  it("initializes only once and preserves the Google credential callback", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { success: true, data: { configured: true, clientId: "success.apps.googleusercontent.com" } },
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
      if (url === "/auth/google") return { data: mockResponse };
      throw new Error(`Unexpected POST url: ${url}`);
    });

    const onSuccess = vi.fn();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <ToastProvider>
          <AuthProvider>
            <GoogleAuthButton onSuccess={onSuccess} />
            <GoogleAuthButton onSuccess={onSuccess} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    const script = await waitForGoogleScript();
    expect(document.querySelectorAll("#google-identity-services-client")).toHaveLength(1);
    const google = provideGoogleIdentityServices();
    fireEvent.load(script);
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /continue with google/i }).every((item) => !item.disabled)).toBe(true);
    });

    expect(google.identityApi.initialize).toHaveBeenCalledTimes(1);
    expect(google.identityApi.renderButton).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getAllByRole("button", { name: /continue with google/i })[0]);
    await act(async () => {
      google.getInitializedOptions().callback({ credential: "gis_id_token_xyz" });
    });
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/auth/google", { credential: "gis_id_token_xyz" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(mockResponse));
    expect(localStorage.getItem("careerforge_token")).toBe("jwt_token_google_full_e2e");
  });

  it("routes each serialized credential attempt only to the instance that started it", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { success: true, data: { configured: true, clientId: "multi.apps.googleusercontent.com" } },
    });
    vi.spyOn(api, "post").mockResolvedValue({
      data: { token: "multi-instance-token", user: { id: "multi-user", email: "multi@example.com" } },
    });
    const firstSuccess = vi.fn();
    const secondSuccess = vi.fn();

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <GoogleAuthButton onSuccess={firstSuccess} />
            <GoogleAuthButton onSuccess={secondSuccess} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    const script = await waitForGoogleScript();
    const google = provideGoogleIdentityServices();
    fireEvent.load(script);
    const buttons = await screen.findAllByRole("button", { name: /continue with google/i });
    await waitFor(() => buttons.forEach((button) => expect(button).toBeEnabled()));

    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(screen.getByTestId("google-error-note")).toHaveTextContent(/another google sign-in attempt/i);
    await act(async () => {
      google.getInitializedOptions().callback({ credential: "first-instance-credential" });
    });
    await waitFor(() => expect(firstSuccess).toHaveBeenCalledTimes(1));
    expect(secondSuccess).not.toHaveBeenCalled();

    fireEvent.click(buttons[1]);
    await act(async () => {
      google.getInitializedOptions().callback({ credential: "second-instance-credential" });
    });
    await waitFor(() => expect(secondSuccess).toHaveBeenCalledTimes(1));
    expect(firstSuccess).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenNthCalledWith(1, "/auth/google", { credential: "first-instance-credential" });
    expect(api.post).toHaveBeenNthCalledWith(2, "/auth/google", { credential: "second-instance-credential" });
  });

  it("keeps the remaining instance functional when another instance unmounts", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { success: true, data: { configured: true, clientId: "unmount.apps.googleusercontent.com" } },
    });
    vi.spyOn(api, "post").mockResolvedValue({
      data: { token: "remaining-token", user: { id: "remaining-user", email: "remaining@example.com" } },
    });
    const removedSuccess = vi.fn();
    const remainingSuccess = vi.fn();
    const removed = renderGoogleButton({ onSuccess: removedSuccess });
    renderGoogleButton({ onSuccess: remainingSuccess });

    const script = await waitForGoogleScript();
    const google = provideGoogleIdentityServices();
    fireEvent.load(script);
    const buttons = await screen.findAllByRole("button", { name: /continue with google/i });
    await waitFor(() => buttons.forEach((button) => expect(button).toBeEnabled()));
    fireEvent.click(buttons[0]);
    removed.unmount();

    fireEvent.click(buttons[1]);
    await act(async () => {
      google.getInitializedOptions().callback({ credential: "late-unmounted-credential" });
    });
    expect(removedSuccess).not.toHaveBeenCalled();
    expect(remainingSuccess).not.toHaveBeenCalled();

    fireEvent.click(buttons[1]);
    await act(async () => {
      google.getInitializedOptions().callback({ credential: "remaining-instance-credential" });
    });
    await waitFor(() => expect(remainingSuccess).toHaveBeenCalledTimes(1));
    expect(removedSuccess).not.toHaveBeenCalled();
  });

  it("keeps retrying instances isolated after a shared script failure", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { success: true, data: { configured: true, clientId: "retry-multi.apps.googleusercontent.com" } },
    });
    vi.spyOn(api, "post").mockResolvedValue({
      data: { token: "retry-token", user: { id: "retry-user", email: "retry@example.com" } },
    });
    const firstSuccess = vi.fn();
    const secondSuccess = vi.fn();
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <GoogleAuthButton onSuccess={firstSuccess} />
            <GoogleAuthButton onSuccess={secondSuccess} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    const failedScript = await waitForGoogleScript();
    fireEvent.error(failedScript);
    const retryButtons = await screen.findAllByTestId("google-auth-retry");
    retryButtons.forEach((button) => fireEvent.click(button));
    const retryScript = await waitForGoogleScript();
    const google = provideGoogleIdentityServices();
    fireEvent.load(retryScript);
    const authButtons = await screen.findAllByRole("button", { name: /continue with google/i });
    await waitFor(() => authButtons.forEach((button) => expect(button).toBeEnabled()));
    expect(google.identityApi.initialize).toHaveBeenCalledTimes(1);

    fireEvent.click(authButtons[1]);
    await act(async () => {
      google.getInitializedOptions().callback({ credential: "retry-second-credential" });
    });
    await waitFor(() => expect(secondSuccess).toHaveBeenCalledTimes(1));
    expect(firstSuccess).not.toHaveBeenCalled();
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
