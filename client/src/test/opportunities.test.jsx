import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import OpportunitiesPage from "../pages/OpportunitiesPage";
import ExternalJobMatchAnalyzer from "../components/jobs/ExternalJobMatchAnalyzer";
import JobDetailSlideover from "../components/jobs/JobDetailSlideover";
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

describe("AI Job Intelligence Agent Upgrades", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url.startsWith("/opportunities/search")) {
        return Promise.resolve({
          data: {
            jobs: [
              {
                id: "official:greenhouse:stripe:101",
                jobKey: "official:greenhouse:stripe:101",
                title: "Graduate Backend Engineer",
                company: "Stripe",
                location: "Bengaluru, India",
                description: "Open to 2026 batch freshers with Go and Node.js.",
                skills: ["Go", "Node.js"],
                salary: "Not disclosed",
                salaryDisclosed: false,
                source: "greenhouse",
                atsType: "greenhouse",
                sourceType: "official_ats",
                verificationStatus: "official_board_synced",
                employerDomain: "boards.greenhouse.io",
                requisitionId: "101",
                matchScore: 86,
                overallSuitabilityScore: 82,
                evidenceConfidence: 78,
                eligibility: {
                  eligible: true,
                  eligibilityLabel: "Meets stated requirements",
                  checks: [],
                },
                url: "https://boards.greenhouse.io/stripe/jobs/101",
              },
            ],
            total: 1,
            providerSummary: { officialAts: true },
          },
        });
      }
      if (url === "/opportunities/employers") {
        return Promise.resolve({
          data: {
            employers: [
              { companyName: "Stripe", atsType: "greenhouse", careersUrl: "https://stripe.com/jobs" },
            ],
          },
        });
      }
      if (url === "/opportunities/intelligence") {
        return Promise.resolve({
          data: {
            data: {
              summary: {
                activeDiscoveredJobs: 12,
                officialAtsJobs: 10,
                averageMatchScore: 81,
                eligibleCount: 8,
                trackedApplications: 2,
              },
              topMissingSkills: [{ skill: "Kubernetes", demandCount: 5 }],
              activeEmployers: [{ company: "Stripe", count: 6 }],
              topRecommendations: [],
              recentAgentRuns: [],
              candidateSnapshot: { skillsCount: 6, experienceLevel: "fresher", graduationYear: 2026 },
            },
          },
        });
      }
      if (url === "/jobs") {
        return Promise.resolve({
          data: [
            {
              _id: "job-tracked-1",
              role: "Graduate Backend Engineer",
              company: "Stripe",
              location: "Bengaluru",
              status: "Saved",
              url: "https://boards.greenhouse.io/stripe/jobs/101",
            },
          ],
        });
      }
      if (url === "/profile") {
        return Promise.resolve({
          data: {
            targetRoles: ["Backend Engineer"],
            preferredLocations: ["Remote"],
            workModePreference: "remote",
            experienceLevel: "fresher",
            graduationYear: 2026,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    jobAgentService.listApplications.mockResolvedValue([]);
    jobAgentService.findJobs.mockResolvedValue({ jobs: [] });
    jobAgentService.searchLiveJobs.mockResolvedValue({ jobs: [] });
  });

  it("displays Official ATS badge, truthful Not disclosed salary, eligibility label, and live verification button", async () => {
    api.post.mockImplementation((url) => {
      if (url === "/opportunities/verify") {
        return Promise.resolve({
          data: {
            data: {
              httpStatus: 200,
              verificationStatus: "open_confirmed",
              reason: "Explicit Apply control found on official Stripe board",
            },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter initialEntries={["/opportunities?query=Backend"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Official ATS \(greenhouse\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Salary: Not disclosed/i)).toBeInTheDocument();
    expect(screen.getByText(/Meets stated requirements/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("job-card-trigger"));
    const verifyBtn = await screen.findByTestId("slideover-verify-link-btn");
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/opportunities/verify",
        expect.objectContaining({ jobId: "official:greenhouse:stripe:101" })
      );
      expect(screen.getByText(/Live Check \(200\):/i)).toBeInTheDocument();
    });
  });

  it("renders Intelligence view with Verified Official ATS Employers and runs Automated Discovery Agent safely", async () => {
    api.post.mockImplementation((url) => {
      if (url === "/opportunities/agent/run") {
        return Promise.resolve({
          data: {
            data: {
              run: { evaluatedCount: 5, autoSubmittedCount: 0 },
              recommendations: [
                {
                  job: { id: "rec-1", title: "Platform Engineer", company: "Stripe", location: "Remote" },
                  match: { overallSuitabilityScore: 88 },
                  eligibility: { eligibilityLabel: "Meets stated requirements" },
                },
              ],
            },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter initialEntries={["/opportunities?view=intelligence"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    expect(await screen.findByTestId("opportunity-intelligence-panel")).toBeInTheDocument();
    expect(screen.getByText(/Stripe \(greenhouse\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("run-discovery-agent-btn"));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/opportunities/agent/run",
        expect.objectContaining({ notify: false })
      );
      expect(screen.getByText(/Auto-Applied: 0 \(Blocked by Governance\)/i)).toBeInTheDocument();
    });
  });

  it("opens Candidate Preferences drawer and persists updated structured preferences", async () => {
    api.put.mockResolvedValueOnce({ data: { targetRoles: ["Backend Engineer", "Go Developer"] } });

    render(
      <MemoryRouter initialEntries={["/opportunities"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("open-preferences-btn"));
    expect(await screen.findByTestId("opportunity-preferences-drawer")).toBeInTheDocument();

    fireEvent.change(screen.getByTestId("pref-target-roles"), {
      target: { value: "Backend Engineer, Go Developer" },
    });
    fireEvent.click(screen.getByTestId("pref-save-btn"));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        "/profile",
        expect.objectContaining({
          targetRoles: ["Backend Engineer", "Go Developer"],
          graduationYear: 2026,
        })
      );
    });
  });

  it("labels External JD analyzer results as Unverified External Posting", async () => {
    jobAgentService.matchJob.mockResolvedValueOnce({
      score: 74,
      overallSuitabilityScore: 70,
      evidenceConfidence: 68,
      category: "Moderate",
      job: { id: "ext-1", title: "DevOps Engineer", company: "Custom", source: "external" },
      criteria: { skills: { score: 75 } },
      skillsAnalysis: { matched: ["Docker"], missing: [] },
      eligibility: { eligible: true, eligibilityLabel: "Likely eligible", checks: [] },
    });

    render(
      <MemoryRouter>
        <ExternalJobMatchAnalyzer />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Paste the full job posting/i), {
      target: { value: "DevOps Engineer with Docker and Terraform" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Fit/i }));

    expect(await screen.findByTestId("external-jd-unverified-badge")).toHaveTextContent(
      /Unverified External Posting/i
    );
  });

  it("requires explicit confirmation before marking a tracked job as Applied", async () => {
    api.put.mockResolvedValueOnce({
      data: { _id: "job-tracked-1", role: "Graduate Backend Engineer", company: "Stripe", status: "Applied" },
    });

    render(
      <MemoryRouter initialEntries={["/opportunities?view=applications"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    const statusSelect = await screen.findByLabelText(/Application status for Graduate Backend Engineer/i);
    fireEvent.change(statusSelect, { target: { value: "Applied" } });

    expect(await screen.findByTestId("confirm-applied-box")).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("confirm-applied-btn"));
    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        "/jobs/job-tracked-1",
        expect.objectContaining({ status: "Applied" })
      );
    });
  });

  it("supports QA/AI domain filters, India quick chip, and renders incompleteSearch provider warnings + coverage card", async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith("/opportunities/search")) {
        return Promise.resolve({
          data: {
            data: {
              jobs: [
                {
                  id: "official:greenhouse:freshworks:1",
                  title: "SDET QA Trainee",
                  company: "Freshworks",
                  location: "Chennai, India",
                  source: "smartrecruiters",
                  sourceType: "official_ats",
                  salary: "Not disclosed",
                  applicationAvailabilityStatus: "Accepting Applications",
                  matchScore: 88,
                  eligibility: { eligible: true, eligibilityLabel: "Meets stated requirements" },
                  url: "https://jobs.smartrecruiters.com/Freshworks/1",
                },
              ],
              pagination: { total: 1 },
              coverage: {
                registeredEmployers: 20,
                ownershipVerifiedBoards: 7,
                boardsQueried: 8,
                indiaRelevantRoles: 1,
                fresherGraduateRoles: 1,
                incompleteSearch: true,
                providerFailures: [{ employer: "PayPal", provider: "workday", error: "HTTP 429" }],
                lastSuccessfulRefresh: "2026-12-30T05:00:00.000Z",
              },
              summary: { totalDiscovered: 1, officialSourceCount: 1 },
            },
          },
        });
      }
      if (url === "/opportunities/intelligence") {
        return Promise.resolve({
          data: {
            data: {
              summary: { totalDiscovered: 20, officialSourceCount: 20, excludedAggregatorCount: 15, eligibleCount: 4 },
              coverage: {
                registeredEmployers: 20,
                ownershipVerifiedBoards: 9,
                boardsQueried: 10,
                liveRolesRetrieved: 120,
                indiaRelevantRoles: 45,
                fresherGraduateRoles: 6,
                unconfirmedAvailabilityRoles: 5,
                expiredOrClosedExcluded: 1,
                providerFailures: [{ employer: "PayPal", provider: "workday", error: "timeout" }],
              },
              topMissingSkills: [],
              activeEmployers: [],
              topRecommendations: [],
              recentAgentRuns: [],
              candidateSnapshot: { skillsCount: 5, graduationYear: 2026 },
            },
          },
        });
      }
      if (url === "/opportunities/employers") return Promise.resolve({ data: { data: [] } });
      return Promise.resolve({ data: [] });
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/opportunities?q=QA"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    expect(await screen.findByTestId("provider-incomplete-banner")).toHaveTextContent(/PayPal/);
    expect(screen.getByTestId("filter-job-family")).toBeInTheDocument();
    expect(screen.getByTestId("quick-india-chip")).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={["/opportunities?view=intelligence"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );
    expect(await screen.findByTestId("coverage-telemetry-card")).toHaveTextContent(/Registered Employers/i);
    expect(screen.getByTestId("coverage-telemetry-card")).toHaveTextContent(/9\/10/);
  });

  it("displays structured candidate eligibility and requirements breakdown inside JobDetailSlideover", async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith("/opportunities/search")) {
        return Promise.resolve({
          data: {
            data: {
              jobs: [
                {
                  id: "official:greenhouse:razorpay:2026",
                  jobKey: "official:greenhouse:razorpay:2026",
                  title: "Associate QA Automation Engineer",
                  company: "Razorpay",
                  location: "Bengaluru, India",
                  description: "Hiring 2026 B.Tech CSE freshers for Playwright and Python automation.",
                  skills: ["Python", "Playwright"],
                  source: "greenhouse",
                  atsType: "greenhouse",
                  sourceType: "official_ats",
                  applicationAvailabilityStatus: "Accepting Applications",
                  matchScore: 91,
                  experienceRequirements: "0-1 years",
                  educationRequirements: "B.Tech in CSE",
                  graduationYearEligibility: [2026],
                  eligibility: {
                    eligible: true,
                    eligibilityLabel: "Likely Eligible",
                    reasons: ["Graduation year matches 2026 requirement"],
                    missingRequirements: [],
                  },
                  explanation: {
                    skillMatchScore: 91,
                    eligibilityStatus: "Likely Eligible",
                    eligibilityReasons: ["Graduation year matches 2026 requirement"],
                    missingRequirements: [],
                    requiredExperience: "0-1 years",
                    graduationYearRequirements: [2026],
                    degreeRequirements: "B.Tech in CSE",
                    verifiedUrl: "https://boards.greenhouse.io/razorpay/jobs/2026",
                    applicationAvailabilityStatus: "Accepting Applications",
                  },
                  url: "https://boards.greenhouse.io/razorpay/jobs/2026",
                },
              ],
              pagination: { total: 1 },
              coverage: { registeredEmployers: 20, ownershipVerifiedBoards: 1, boardsQueried: 1, indiaRelevantRoles: 1, fresherGraduateRoles: 1, incompleteSearch: false, providerFailures: [] },
              summary: { totalDiscovered: 1, officialSourceCount: 1 },
            },
          },
        });
      }
      if (url === "/opportunities/employers") return Promise.resolve({ data: { data: [] } });
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={["/opportunities?q=QA"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    const cardTrigger = await screen.findByTestId("job-card-trigger");
    fireEvent.click(cardTrigger);

    const breakdown = await screen.findByTestId("slideover-eligibility-breakdown");
    expect(breakdown).toHaveTextContent(/0-1 years/);
    expect(breakdown).toHaveTextContent(/2026/);
    expect(breakdown).toHaveTextContent(/B\.Tech in CSE/);
    expect(breakdown).toHaveTextContent(/boards\.greenhouse\.io\/razorpay\/jobs\/2026/);
    expect(breakdown).toHaveTextContent(/Graduation year matches 2026 requirement/);
  });
});

describe("Opportunities 2.3.1 — Slideover Accessibility, Unsupported Status & KPI Separation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("closes JobDetailSlideover on Escape and close button without interfering with outer dialogs", () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <MemoryRouter>
        <JobDetailSlideover
          job={{
            id: "gh:stripe:esc-1",
            title: "Graduate Engineer",
            company: "Stripe",
            location: "Bengaluru, India",
            sourceType: "official_ats",
            url: "https://boards.greenhouse.io/stripe/jobs/1",
          }}
          onClose={onClose}
        />
      </MemoryRouter>
    );

    // When another top-most dialog exists in DOM, slideover Escape listener stays passive
    const externalDialog = document.createElement("div");
    externalDialog.setAttribute("role", "dialog");
    document.body.appendChild(externalDialog);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    externalDialog.remove();

    // When slideover is top-most dialog, Escape triggers onClose
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Close button still works
    fireEvent.click(screen.getByTestId("slideover-close-btn"));
    expect(onClose).toHaveBeenCalledTimes(2);

    // Listener is cleaned up after unmount
    unmount();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("renders submission_unsupported cleanly instead of Saved and keeps manual Applied separate from Submitted KPI", async () => {
    api.get.mockImplementation((url) => {
      if (url === "/jobs") {
        return Promise.resolve({
          data: [
            {
              _id: "job-manual-applied-1",
              role: "Backend Software Engineer",
              company: "Razorpay",
              location: "Bengaluru, India",
              status: "Applied",
              createdAt: "2026-12-29T00:00:00.000Z",
            },
          ],
        });
      }
      if (url.startsWith("/opportunities/search") || url === "/opportunities/employers") {
        return Promise.resolve({ data: { data: { jobs: [], pagination: { total: 0 } } } });
      }
      return Promise.resolve({ data: [] });
    });

    jobAgentService.listApplications.mockResolvedValue([
      {
        id: "app-unsup-1",
        jobId: "gh:stripe:101",
        jobTitle: "Graduate Software Engineer",
        company: "Stripe",
        location: "Bengaluru, India",
        status: "submission_unsupported",
        createdAt: "2026-12-30T00:00:00.000Z",
      },
      {
        id: "app-sub-1",
        jobId: "gh:email:202",
        jobTitle: "Platform Intern",
        company: "Groww",
        location: "Bengaluru, India",
        status: "submitted",
        createdAt: "2026-12-30T01:00:00.000Z",
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/opportunities?view=applications"]}>
        <OpportunitiesPage />
      </MemoryRouter>
    );

    const unsupSelect = await screen.findByLabelText("Application status for Graduate Software Engineer");
    expect(unsupSelect.value).toBe("submission_unsupported");
    expect(unsupSelect.value).not.toBe("Saved");

    // Manual Applied ("Backend Software Engineer") does NOT inflate Submitted KPI:
    // Submitted KPI equals 1 (only app-sub-1), while manual Applied chip shows Applied 1
    const submittedHeading = screen.getByText("Applications submitted").closest("div");
    expect(submittedHeading?.parentElement).toHaveTextContent(/Active\s*1\s*Submitted\s*Applications submitted/i);
    expect(screen.getByRole("button", { name: /Applied\s*1/i })).toBeInTheDocument();
  });
});


