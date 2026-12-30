import { fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import LandingPage from "../pages/LandingPage"

describe("landing page navigation", () => {
  it("opens the mobile navigation and closes it when a route is chosen", () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>)

    const menuButton = screen.getByRole("button", { name: "Toggle navigation menu" })
    const navigationLinks = document.querySelector(".cf-landing-links")
    expect(navigationLinks).not.toHaveClass("is-open")

    fireEvent.click(menuButton)
    expect(navigationLinks).toHaveClass("is-open")
    expect(within(navigationLinks).getAllByRole("link", { name: "Get Started" })).toHaveLength(1)

    fireEvent.click(within(navigationLinks).getByRole("link", { name: "Capabilities" }))
    expect(navigationLinks).not.toHaveClass("is-open")

    fireEvent.click(menuButton)
    fireEvent.click(within(navigationLinks).getByRole("link", { name: "Log in" }))
    expect(navigationLinks).not.toHaveClass("is-open")
  })

  it("labels the dashboard figures as illustrative sample content", () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>)
    expect(screen.getByText(/Sample dashboard · illustrative metrics/i)).toBeInTheDocument()
  })

  it("highlights all core platform capabilities without unimplemented promises", () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>)
    for (const label of [
      "Resume Analyzer",
      "ATS Score Checker",
      "Job Match Analyzer",
      "Skill Gap Analysis",
      "AI Career Roadmap",
      "Interview Preparation",
      "Job Tracking and Analytics",
      "Learning Hub",
    ]) {
      expect(screen.getByRole("heading", { name: label })).toBeInTheDocument()
    }
  })
})
