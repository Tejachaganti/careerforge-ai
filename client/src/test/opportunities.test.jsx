import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import OpportunitiesPage from "../pages/OpportunitiesPage";
import ExternalJobMatchAnalyzer from "../components/jobs/ExternalJobMatchAnalyzer";
import api from "../services/api";
import jobAgentService from "../services/jobAgent.service";

// Mock API and jobAgentService
vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../services/jobAgent.service", () => ({
  default: {
    findJobs: vi.fn(),
    searchLiveJobs: vi.fn(),
    matchJob: vi.fn(),
    prepareApplication: vi.fn(),
    listApplications: vi.fn(),
    getApplication: vi.fn(),
    getApplicationPackage: vi.fn(),
    approveApplication: vi.fn(),
    submitApplication: vi.fn(),
  },
}));

import Sidebar from "../components/common/Sidebar";

// Mock navigationService
vi.mock("../services/navigation.service", () => ({
  default: {
    getPreferences: vi.fn().mockResolvedValue({ hiddenItems: [], orderedItems: [] }),
    resetPreferences: vi.fn().mockResolvedValue({ hiddenItems: [], orderedItems: [] }),
  },
}));

// Mock useCareerAgent
vi.mock("../hooks/useCareerAgent", () => ({
  useCareerAgent: () => ({
    career: {
      targetRole: "Frontend Engineer",
      skills: ["React", "JavaScript", "TypeScript"],
      experienceLevel: "Mid",
    },
    loading: false,
  }),
}));

describe("Unified Opportunities Workspace (/opportunities)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === "/jobs") return Promise.resolve({ data: [] });
      if (url === "/resume/history") return Promise.resolve({ data: [] });
      if (url === "/profile") return Promise.resolve({ data: { targetRole: "Frontend Engineer" } });
      if (url === "/job-search/alerts") return Promise.resolve({ data: [] });
      return Promise.resolve({ data: {} });
    });
    jobAgentService.listApplications.mockResolvedValue([]);
    jobAgentService.searchLiveJobs.mockResolvedValue({ jobs: [], total: 0 });
  });

  it("renders canonical header and top 3 workspace tabs", () => {
    render(
      <MemoryRouter initialEntries={["/opportunities"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Discover Roles & Market Opportunities")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Discover$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Matches/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Applications$/i })).toBeInTheDocument();
  });

  it("navigates to Matches view and displays mode switcher", async () => {
    render(
      <MemoryRouter initialEntries={["/opportunities?view=matches"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Multidimensional Job Match Analyzer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Discovered & Saved Jobs/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /External Job Match Analyzer/i })).toBeInTheDocument();
  });

  it("switches to External Job Match Analyzer sub-view when clicked", async () => {
    render(
      <MemoryRouter initialEntries={["/opportunities?view=matches"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    const extBtn = screen.getByRole("button", { name: /External Job Match Analyzer/i });
    fireEvent.click(extBtn);

    expect(screen.getByText("EXTERNAL JOB MATCH ANALYZER")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Paste the full job posting/i)).toBeInTheDocument();
  });

  it("navigates to Applications view and displays pipeline", async () => {
    render(
      <MemoryRouter initialEntries={["/opportunities?view=applications"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Tracked Applications & Human Sign-off")).toBeInTheDocument();
  });
});

describe("External Job Match Analyzer Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === "/resumes/history") {
        return Promise.resolve({
          data: [
            { id: "res-1", title: "FullStack_Resume_v2.pdf", atsScore: 88 },
          ],
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  it("loads saved resumes into the selector dropdown", async () => {
    render(
      <MemoryRouter>
        <ExternalJobMatchAnalyzer />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/FullStack_Resume_v2\.pdf/i)).toBeInTheDocument();
    });
  });

  it("requires job description text before analyzing", async () => {
    render(
      <MemoryRouter>
        <ExternalJobMatchAnalyzer />
      </MemoryRouter>
    );

    const analyzeBtn = screen.getByRole("button", { name: /Analyze Fit/i });
    expect(analyzeBtn).toBeDisabled();
  });

  it("executes matchJob with external payload and renders grounded results", async () => {
    const mockMatchResult = {
      score: 85,
      category: "Strong",
      job: {
        id: "ext-123",
        title: "Senior Full Stack Engineer",
        company: "NextGen Cloud",
        location: "Remote",
        description: "Looking for React and Node developer",
        source: "external",
      },
      criteria: {
        skills: { score: 90, weight: "50%" },
        experience: { score: 80, weight: "10%" },
        title: { score: 85, weight: "15%" },
        location: { score: 90, weight: "25%" },
      },
      skillsAnalysis: {
        required: ["React", "Node.js", "Docker"],
        matched: ["react", "node.js"],
        missing: ["docker"],
      },
      experienceAnalysis: {
        required: "Senior",
        candidate: "3 years estimated",
        compatibility: "Strong",
      },
      educationAnalysis: {
        required: "Degree in CS",
        candidate: "B.Tech Computer Science",
        compatibility: "Compatible",
      },
      responsibilitiesAnalysis: {
        alignment: [
          { responsibility: "Develop React frontends", aligned: true, matchedKeywords: ["react"] },
        ],
      },
      keywordsAnalysis: {
        technologies: ["React", "Node.js", "Docker"],
        matched: ["React", "Node.js"],
        missing: ["Docker"],
      },
      strengths: ["Direct alignment on core skills: react, node.js"],
      gaps: ["Missing requirement: docker"],
      recommendations: ["Close the gap in docker through targeted practice."],
    };

    jobAgentService.matchJob.mockResolvedValueOnce(mockMatchResult);

    render(
      <MemoryRouter>
        <ExternalJobMatchAnalyzer />
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/Paste the full job posting/i);
    fireEvent.change(textarea, { target: { value: "Senior Full Stack Engineer at NextGen Cloud with React and Node." } });

    const analyzeBtn = screen.getByRole("button", { name: /Analyze Fit/i });
    expect(analyzeBtn).not.toBeDisabled();
    fireEvent.click(analyzeBtn);

    await waitFor(() => {
      expect(jobAgentService.matchJob).toHaveBeenCalledWith(
        expect.objectContaining({
          external: true,
          description: "Senior Full Stack Engineer at NextGen Cloud with React and Node.",
        })
      );
    });

    // Check rendered results
    await waitFor(() => {
      expect(screen.getByText(/Strong Match \(85%\)/i)).toBeInTheDocument();
      expect(screen.getByText("Core Skills Match")).toBeInTheDocument();
      expect(screen.getByText("Senior Full Stack Engineer")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Save to Pipeline/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Prepare Application/i })).toBeInTheDocument();
    });
  });

  it("saves external analyzed job to pipeline via POST /jobs", async () => {
    const mockMatchResult = {
      score: 78,
      category: "Moderate",
      job: {
        id: "ext-456",
        title: "Platform Engineer",
        company: "Stripe",
        location: "Bengaluru",
        description: "Kubernetes & Go platform engineer",
        source: "external",
      },
      criteria: { skills: { score: 75 } },
      skillsAnalysis: { matched: ["kubernetes"], missing: [] },
    };

    jobAgentService.matchJob.mockResolvedValueOnce(mockMatchResult);
    api.post.mockResolvedValueOnce({ data: { id: "job-new-1", status: "Saved" } });

    render(
      <MemoryRouter>
        <ExternalJobMatchAnalyzer />
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/Paste the full job posting/i);
    fireEvent.change(textarea, { target: { value: "Platform Engineer at Stripe with Kubernetes" } });

    fireEvent.click(screen.getByRole("button", { name: /Analyze Fit/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Save to Pipeline/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Save to Pipeline/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/jobs",
        expect.objectContaining({
          role: "Platform Engineer",
          company: "Stripe",
          status: "Saved",
          source: "external",
        })
      );
      expect(screen.getByText(/Saved to Pipeline/i)).toBeInTheDocument();
    });
  });
});

describe("Sidebar Navigation — Opportunities Consolidation", () => {
  it("renders Opportunities as the ONLY entry under the OPPORTUNITIES section", async () => {
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>
    );

    expect(screen.getByText("OPPORTUNITIES")).toBeInTheDocument();

    // Opportunities link must be present and point to /opportunities
    const oppLink = screen.getByRole("link", { name: /^Opportunities$/i });
    expect(oppLink).toBeInTheDocument();
    expect(oppLink).toHaveAttribute("href", "/opportunities");

    // Must NOT contain separate sidebar entries for Discover, Matches, or Applications
    expect(screen.queryByRole("link", { name: /^Discover$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Matches$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Applications$/i })).not.toBeInTheDocument();
  });
});

describe("Discover Job Card Keyboard Accessibility (Stage 2.4C)", () => {
  const sampleLiveJob = {
    id: "adzuna-a11y-1",
    title: "Senior Platform Engineer",
    company: "CloudScale India",
    location: "Bengaluru, Karnataka",
    description: "Build scalable distributed systems.",
    url: "https://www.adzuna.in/details/999111",
    source: "adzuna",
    matchScore: 84,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === "/jobs") return Promise.resolve({ data: [] });
      if (url === "/resume/history") return Promise.resolve({ data: [] });
      if (url === "/profile") return Promise.resolve({ data: { targetRole: "Platform Engineer" } });
      if (url === "/job-search/alerts") return Promise.resolve({ data: [] });
      return Promise.resolve({ data: {} });
    });
    jobAgentService.listApplications.mockResolvedValue([]);
    jobAgentService.findJobs.mockResolvedValue({ jobs: [] });
    jobAgentService.searchLiveJobs.mockResolvedValue({
      jobs: [sampleLiveJob],
      total: 1,
      isLive: true,
    });
  });

  async function renderLoadedCard() {
    render(
      <MemoryRouter initialEntries={["/opportunities?query=Platform"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );
    return screen.findByTestId("job-card-trigger");
  }

  it("renders a focusable semantic button trigger with visible focus styling and zero nested interactive elements", async () => {
    const trigger = await renderLoadedCard();
    expect(trigger.tagName).toBe("BUTTON");
    expect(trigger).toHaveAttribute("type", "button");
    expect(trigger).toHaveAttribute("aria-label", "View details for Senior Platform Engineer at CloudScale India");
    expect(trigger.className).toContain("focus-visible:ring-2");
    expect(trigger.className).toContain("focus-visible:ring-indigo-500");
    expect(trigger.querySelector("button, a, input, select")).toBeNull();

    trigger.focus();
    expect(document.activeElement).toBe(trigger);
  });

  it("opens detail slideover on Enter key activation", async () => {
    const trigger = await renderLoadedCard();
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Enter" });

    expect(await screen.findByText(/View Original Listing on adzuna/i)).toBeInTheDocument();
  });

  it("opens detail slideover on Space key activation and prevents page scroll", async () => {
    const trigger = await renderLoadedCard();
    trigger.focus();
    const eventAllowed = fireEvent.keyDown(trigger, { key: " " });

    expect(eventAllowed).toBe(false); // preventDefault() called
    expect(await screen.findByText(/View Original Listing on adzuna/i)).toBeInTheDocument();
  });

  it("preserves nested Save and Match button actions without triggering the parent card slideover", async () => {
    api.post.mockResolvedValueOnce({ data: { _id: "saved-1", ...sampleLiveJob } });
    await renderLoadedCard();

    const saveBtn = screen.getByTestId("job-card-save");
    fireEvent.click(saveBtn);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/jobs", expect.objectContaining({ role: "Senior Platform Engineer" })));
    expect(screen.queryByText(/View Original Listing on/i)).not.toBeInTheDocument();

    const matchBtn = screen.getByTestId("job-card-analyze");
    fireEvent.click(matchBtn);
    expect(screen.queryByText(/View Original Listing on/i)).not.toBeInTheDocument();
  });

  it("preserves existing mouse-click behavior on the job card", async () => {
    await renderLoadedCard();
    const card = screen.getByTestId("job-card");
    fireEvent.click(card);
    expect(await screen.findByText(/View Original Listing on adzuna/i)).toBeInTheDocument();
  });
});


