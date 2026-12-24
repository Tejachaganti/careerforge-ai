import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import api from "../services/api";
import navigationService from "../services/navigation.service";

vi.mock("../components/common/NotificationDropdown", () => ({
  NotificationDropdown: () => <button type="button" aria-label="Notifications">Notifications</button>,
}));
vi.mock("../components/ai/CareerForgeCopilot", () => ({
  CareerForgeCopilot: () => <div data-testid="career-copilot" />,
}));

describe("premium workspace navigation", () => {
  afterEach(() => vi.restoreAllMocks());

  it("opens the accessible mobile navigation and closes it after route selection", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { fullName: "Alex Rivers" } });
    vi.spyOn(navigationService, "getPreferences").mockResolvedValue({
      hiddenItems: [], orderedItems: [], version: 1, isCustomized: false,
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<h1>Dashboard content</h1>} />
            <Route path="/learning" element={<h1>Learning content</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const openButton = screen.getByRole("button", { name: "Open navigation" });
    expect(openButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(openButton);

    const dialog = screen.getByRole("dialog", { name: "Mobile Navigation" });
    expect(openButton).toHaveAttribute("aria-expanded", "true");
    expect(openButton).toHaveAttribute("aria-controls", "careerforge-mobile-navigation");
    fireEvent.click(within(dialog).getByRole("link", { name: "Learning Hub" }));

    expect(await screen.findByRole("heading", { name: "Learning content" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Mobile Navigation" })).not.toBeInTheDocument());
  });

  it("marks the active sidebar destination with aria-current", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: {} });
    vi.spyOn(navigationService, "getPreferences").mockResolvedValue({
      hiddenItems: [], orderedItems: [], version: 1, isCustomized: false,
    });

    render(
      <MemoryRouter initialEntries={["/learning"]}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/learning" element={<h1>Learning content</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const links = await screen.findAllByRole("link", { name: "Learning Hub" });
    expect(links.some((link) => link.getAttribute("aria-current") === "page")).toBe(true);
  });
});
