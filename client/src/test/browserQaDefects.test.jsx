import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import api, { clearApiCache } from "../services/api";
import navigationService from "../services/navigation.service";
import notificationService from "../services/notification.service";
import learningService from "../services/learning.service";
import learningHubService from "../services/learningHub.service";
import { AuthProvider } from "../context/AuthContext";
import { NotificationDropdown } from "../components/common/NotificationDropdown";
import { MainLayout } from "../layouts/MainLayout";
import CodingPlatformPage from "../pages/CodingPlatformPage";
import LearningHubPage from "../pages/LearningHubPage";

describe("Browser QA Defect Regression Suite", () => {
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    clearApiCache();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    clearApiCache();
    vi.restoreAllMocks();
  });

  describe("Defect 1: Request deduplication, cache invalidation, and shared layout lifecycle", () => {
    it("deduplicates concurrent identical GET requests via api.get", async () => {
      let adapterCalls = 0;
      api.defaults.adapter = async (config) => {
        adapterCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return {
          data: { ok: true, url: config.url },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        };
      };

      const [r1, r2, r3] = await Promise.all([
        api.get("/workflows", { params: { limit: 30 } }),
        api.get("/workflows", { params: { limit: 30 } }),
        api.get("/workflows", { params: { limit: 30 } }),
      ]);

      expect(adapterCalls).toBe(1);
      expect(r1.data).toEqual(r2.data);
      expect(r2.data).toEqual(r3.data);
    });

    it("caches shared bootstrap reads, invalidates on mutation, and isolates across users", async () => {
      let adapterCalls = 0;
      let roleValue = "Backend Engineer";
      api.defaults.adapter = async (config) => {
        adapterCalls += 1;
        if (config.method === "put" && config.url === "/profile") {
          const parsed = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
          roleValue = parsed.targetRole;
        }
        return {
          data: { targetRole: roleValue },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        };
      };

      localStorage.setItem("careerforge_token", "token-user-a-1234567890");
      const first = await api.get("/profile", { useCache: true });
      const second = await api.get("/profile", { useCache: true });
      expect(adapterCalls).toBe(1);
      expect(first.data.targetRole).toBe("Backend Engineer");
      expect(second.data.targetRole).toBe("Backend Engineer");

      // Mutation invalidates /profile cache immediately
      await api.put("/profile", { targetRole: "Staff Architect" });
      const afterMutation = await api.get("/profile", { useCache: true });
      expect(adapterCalls).toBe(3); // GET + PUT + fresh GET
      expect(afterMutation.data.targetRole).toBe("Staff Architect");

      // Different token isolates cache key cleanly
      localStorage.setItem("careerforge_token", "token-user-b-0987654321");
      roleValue = "ML Engineer";
      const userB = await api.get("/profile", { useCache: true });
      expect(adapterCalls).toBe(4);
      expect(userB.data.targetRole).toBe("ML Engineer");
    });

    it("NotificationDropdown opening/filtering does not re-poll unread count", async () => {
      const unreadSpy = vi.spyOn(notificationService, "getUnreadCount").mockResolvedValue(3);
      vi.spyOn(notificationService, "listNotifications").mockResolvedValue({ notifications: [] });

      render(
        <MemoryRouter>
          <NotificationDropdown />
        </MemoryRouter>
      );

      await waitFor(() => expect(unreadSpy).toHaveBeenCalledTimes(1));

      const bell = screen.getByRole("button", { name: /notifications/i });
      fireEvent.click(bell);
      await waitFor(() => expect(notificationService.listNotifications).toHaveBeenCalledTimes(1));

      const unreadTab = screen.getByRole("button", { name: /^unread$/i });
      fireEvent.click(unreadTab);
      await waitFor(() => expect(notificationService.listNotifications).toHaveBeenCalledTimes(2));

      expect(unreadSpy).toHaveBeenCalledTimes(1);
    });

    it("MainLayout shares navigation preferences across desktop and mobile Sidebars", async () => {
      vi.spyOn(api, "get").mockResolvedValue({ data: { fullName: "Test User" } });
      const navSpy = vi.spyOn(navigationService, "getPreferences").mockResolvedValue({
        hiddenItems: [],
        orderedItems: [],
        version: 1,
        isCustomized: false,
      });
      vi.spyOn(notificationService, "getUnreadCount").mockResolvedValue(0);

      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <AuthProvider>
            <Routes>
              <Route element={<MainLayout />}>
                <Route path="/dashboard" element={<div>Dashboard Content</div>} />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => expect(navSpy).toHaveBeenCalledTimes(1));

      const openNavBtn = screen.getByRole("button", { name: /open navigation/i });
      fireEvent.click(openNavBtn);
      expect(screen.getByRole("dialog", { name: /mobile navigation/i })).toBeInTheDocument();
      expect(navSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("Defect 2 & 3: Responsive mobile layout classes", () => {
    it("CodingPlatformPage header actions and filter controls wrap safely without clipping", async () => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/coding/execution-status") return Promise.resolve({ data: { available: false, isReal: false } });
        if (url === "/coding/problems") return Promise.resolve({ data: { problems: [] } });
        return Promise.resolve({ data: {} });
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      const createBtn = await screen.findByTestId("create-custom-problem-btn");
      expect(createBtn.className).toContain("whitespace-nowrap");
      expect(createBtn.parentElement.className).toContain("flex-wrap");

      const searchInput = screen.getByLabelText("Search problems");
      expect(searchInput.closest("div.min-w-0")).toBeTruthy();

      const topicSelect = screen.getByLabelText("Topic filter");
      expect(topicSelect.className).toContain("w-full");
      expect(topicSelect.className).toContain("sm:w-auto");
      expect(topicSelect.parentElement.className).toContain("flex-wrap");

      const allDiffBtn = screen.getByRole("button", { name: "All Difficulties" });
      expect(allDiffBtn.parentElement.className).toContain("flex-wrap");
      expect(allDiffBtn.className).toContain("whitespace-nowrap");
    });

    it("LearningHubPage prompt input and navigation tabs wrap cleanly on mobile", async () => {
      vi.spyOn(learningHubService, "getOverview").mockResolvedValue({
        recentConversations: [],
        recentTopics: [],
        libraryStats: { totalSaved: 0, favoritesCount: 0, collectionsCount: 0, recentSaved: [] },
        intelligence: { openedCount: 0, studiedCount: 0, exercisesAttemptedCount: 0, demonstratedCount: 0 },
        suggestedTopics: [],
      });
      vi.spyOn(learningService, "getTutorConversations").mockResolvedValue([]);

      render(
        <MemoryRouter initialEntries={["/learning"]}>
          <Routes>
            <Route path="/learning" element={<LearningHubPage />} />
          </Routes>
        </MemoryRouter>
      );

      const promptInput = await screen.findByLabelText(/Ask AI Learning Studio anything/i);
      expect(promptInput.className).toContain("min-w-0");

      const nav = screen.getByRole("navigation", { name: /Learning Hub sections/i });
      expect(nav.className).toContain("flex-wrap");

      const newSessionBtn = screen.getByRole("button", { name: /New Studio Session/i });
      expect(newSessionBtn.className).toContain("w-full");
      expect(newSessionBtn.className).toContain("sm:w-auto");
    });
  });
});
