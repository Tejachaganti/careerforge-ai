import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "../pages/SettingsPage";
import Login from "../pages/Login";
import Signup from "../pages/Signup";
import { initTheme, persistThemePreference } from "../utils/theme";
import api from "../services/api";

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../services/navigation.service", () => ({
  default: {
    getPreferences: vi.fn().mockResolvedValue({ hiddenItems: [], orderedItems: [] }),
    resetPreferences: vi.fn().mockResolvedValue({ hiddenItems: [], orderedItems: [] }),
  },
}));

const mockLogin = vi.fn();
const mockSignup = vi.fn();
const mockLogout = vi.fn();
const mockShowToast = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    user: { name: "Alex Candidate", email: "alex@example.com" },
    login: mockLogin,
    signup: mockSignup,
    logout: mockLogout,
  }),
}));

vi.mock("../context/ToastContext", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

vi.mock("../components/auth/GoogleAuthButton", () => ({
  default: () => <button type="button">Google Sign In Mock</button>,
}));

describe("UI/UX Enhancement — Themes, Settings & Auth Validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove("cf-light", "dark");
    api.get.mockResolvedValue({ data: {} });
  });

  it("defaults to dark theme and switches smoothly between dark and light themes in Settings", async () => {
    expect(initTheme()).toBe(true);
    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement).not.toHaveClass("cf-light");

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Account Settings/i)).toBeInTheDocument();
    expect(screen.getByText(/Security Settings/i)).toBeInTheDocument();
    expect(screen.getByText(/Privacy & Data Controls/i)).toBeInTheDocument();

    const lightRadio = screen.getByRole("radio", { name: /Light Mode/i });
    fireEvent.click(lightRadio);

    expect(document.documentElement).toHaveClass("cf-light");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(JSON.parse(localStorage.getItem("careerforge_settings")).darkMode).toBe(false);

    persistThemePreference(true);
    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement).not.toHaveClass("cf-light");
  });

  it("validates Login and Signup inputs inline and exposes password visibility state", async () => {
    const { unmount } = render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const pwInput = screen.getByLabelText("Password");
    const pwToggle = screen.getByRole("button", { name: /Show password/i });
    expect(pwInput).toHaveAttribute("type", "password");
    fireEvent.click(pwToggle);
    expect(pwInput).toHaveAttribute("type", "text");
    expect(pwToggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.submit(pwInput.closest("form"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/enter both your email/i);
    expect(mockLogin).not.toHaveBeenCalled();

    unmount();

    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Alex Chen" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "alex@test.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "mismatch" } });
    fireEvent.submit(screen.getByLabelText("Confirm password").closest("form"));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Passwords do not match/i);
    });
    expect(mockSignup).not.toHaveBeenCalled();
  });
});
