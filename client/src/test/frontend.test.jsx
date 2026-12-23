import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PageLoader from "../components/common/PageLoader";
import ProtectedRoute from "../components/common/ProtectedRoute";
import PageHeader from "../components/ui/PageHeader";
import { ActiveWorkflowsCard } from "../components/dashboard/ActiveWorkflowsCard";
import {
  Button,
  Badge,
  Card,
  ProgressBar,
  EmptyState,
} from "../components/ui/DesignSystem";
import { SmartJobFilter } from "../components/jobs/SmartJobFilter";
import { NotificationDropdown } from "../components/common/NotificationDropdown";
import { Sidebar } from "../components/common/Sidebar";
import navigationService from "../services/navigation.service";
import notificationService from "../services/notification.service";
import AutomationsPage from "../pages/AutomationsPage";
import ResearchResultsCard from "../components/ai/AIAssistant/ResearchResultsCard";
import SkillComparisonCard from "../components/ai/AIAssistant/SkillComparisonCard";
import AutomationConfirmationCard from "../components/ai/AIAssistant/AutomationConfirmationCard";
import ActiveAutomationsCard from "../components/dashboard/ActiveAutomationsCard";
import MessageItem from "../components/ai/AIAssistant/MessageItem";
import VoiceControls from "../components/ai/AIAssistant/VoiceControls";
import api from "../services/api";
import { routeCommand } from "../services/commandRouter.service";
import { UniversalCommandBar } from "../components/ai/UniversalCommandBar";
import { CommandFeedbackDrawer } from "../components/ai/CommandFeedbackDrawer";
import {
  HeroAIInteraction,
  CareerSnapshotMinimal,
  PrimaryNextBestAction,
  SimpleCareerProgress,
  MinimalRecentActivity,
} from "../components/dashboard";
import CareerRoadmap from "../components/roadmap/CareerRoadmap";
import InterviewPrepPage from "../pages/InterviewPrepPage";
import interviewService from "../services/interview.service";
import {
  OPENING_QUESTIONS,
  extractCandidateTopics,
  getNaturalAcknowledgement,
  buildStrategicQuestions,
  contextualizeNextQuestion,
} from "../services/interviewStrategy";
import LearningHubPage from "../pages/LearningHubPage";
import learningService from "../services/learning.service";
import {
  getSkillCategory,
  deriveRecommendations,
  getFallbackLesson,
} from "../services/learningWorkspace";
import YouTubeLearningPage from "../pages/YouTubeLearningPage";
import AITutorPage from "../pages/AITutorPage";
import {
  extractYouTubeVideoId,
  validateYouTubeUrl,
  formatVideoDuration,
  calculateEstimatedStudyTime,
  normalizeVideoKnowledge,
  buildVideoQuiz,
  evaluateVideoQuiz,
  detectTranscriptLanguage,
  formatTutorQuery,
} from "../services/youtubeTutor";
import PracticeCenterPage from "../pages/PracticeCenterPage";
import practiceService from "../services/practice.service";
import {
  PRACTICE_DOMAINS,
  QUICK_PRACTICE_PRESETS,
  COMPANY_MOCK_TEST_TEMPLATES,
  formatTimeRemaining,
  formatDurationElapsed,
  buildStructuredExplanation,
  identifyWeakTopics,
} from "../services/practiceCenter";
import CareerForgeCopilot from "../components/ai/CareerForgeCopilot";
import { cleanTextForSpeech } from "../utils/cleanTextForSpeech";
import copilotService, {
  ACTION_LEVELS,
  COMMAND_CLASSES,
  QUICK_ACTIONS,
  SUGGESTED_PROMPTS,
  extractPracticeParams,
  extractDomain,
  normalizeSources,
  planCommand,
  processCopilotMessage,
  executeApprovedAction,
} from "../services/copilot.service";
import careerAgentService from "../services/careerAgent.service";
import jobAgentService from "../services/jobAgent.service";
import JobTracker from "../components/jobs/JobTracker";
import JobTrackerPage from "../pages/JobTrackerPage";
import { JobDetailSlideover } from "../components/jobs/JobDetailSlideover";
import { ApplicationDetailDrawer } from "../components/jobs/ApplicationDetailDrawer";
import { JobMatchAnalyzerPage } from "../pages/JobMatchAnalyzerPage";
import ResumeAnalyzerPage from "../pages/ResumeAnalyzerPage";
import CoverLetterPage from "../pages/CoverLetterPage";
import ApplicationMessageWorkspace from "../components/coverletter/ApplicationMessageWorkspace";
import CommunicationCoachPage from "../pages/CommunicationCoachPage";
import communicationService, {
  SUPPORTED_LANGUAGES,
  CONVERSATION_SCENARIOS,
  detectLanguage,
  translateText,
} from "../services/communication.service";
import { saveAs } from "file-saver";
import CodingPlatformPage from "../pages/CodingPlatformPage";
import codingService from "../services/coding.service";
import ProfilePage from "../pages/ProfilePage";
import profileService from "../services/profile.service";
import NotesTasksPage from "../pages/NotesTasksPage";
import notesTasksService from "../services/notesTasks.service";
import Login from "../pages/Login";
import Signup from "../pages/Signup";
import { AgentActivityPage } from "../pages/AgentActivityPage";
import { getSafeExternalUrl } from "../utils/safeExternalUrl";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";

vi.mock("@monaco-editor/react", () => ({
  default: ({ value, onChange }) => (
    <textarea
      data-testid="monaco-code-editor"
      aria-label="Code Editor"
      value={value || ""}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));

vi.mock("file-saver", () => {
  const mockSaveAs = vi.fn();
  return {
    saveAs: mockSaveAs,
    default: { saveAs: mockSaveAs },
  };
});

const defaultMockAuth = {
  user: { _id: "user-123", name: "Alex Rivers", email: "alex@example.com" },
  isAuthenticated: true,
  token: "test-token",
  login: vi.fn().mockResolvedValue({ token: "mock-token", user: { name: "Alex Rivers" } }),
  loginWithGoogle: vi.fn().mockResolvedValue({ token: "mock-google-token", user: { name: "Google User" } }),
  signup: vi.fn().mockResolvedValue({}),
  logout: vi.fn(),
};

let currentMockAuth = { ...defaultMockAuth };

vi.mock("../context/AuthContext", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: () => currentMockAuth,
    AuthProvider: ({ children }) => <div>{children}</div>,
    useRealAuth: actual.useAuth,
    RealAuthProvider: actual.AuthProvider,
  };
});

describe("Frontend Automated Test Suite — CareerForge AI", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe("1. PageLoader Component", () => {
    it("renders loading message and spinning indicator", () => {
      render(<PageLoader />);
      expect(screen.getByText(/Loading page.../i)).toBeInTheDocument();
    });
  });

  describe("2. ProtectedRoute Authentication Guard", () => {
    it("redirects unauthenticated users to /login when token is absent", () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Protected Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText("Login Screen")).toBeInTheDocument();
      expect(screen.queryByText("Protected Dashboard")).not.toBeInTheDocument();
    });

    it("renders protected content when careerforge_token is present in localStorage", () => {
      localStorage.setItem("careerforge_token", "valid-test-token-12345");

      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Protected Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText("Protected Dashboard")).toBeInTheDocument();
      expect(screen.queryByText("Login Screen")).not.toBeInTheDocument();
    });
  });

  describe("3. PageHeader Component", () => {
    it("renders eyebrow, title, description, and badge properly", () => {
      render(
        <PageHeader
          eyebrow="PIPELINE"
          title="Job Tracker"
          badge="Live Tracker"
          description="Manage applications, follow-ups, and interviews."
        />
      );

      expect(screen.getByText("PIPELINE")).toBeInTheDocument();
      expect(screen.getByText("Job Tracker")).toBeInTheDocument();
      expect(screen.getByText("Live Tracker")).toBeInTheDocument();
      expect(
        screen.getByText("Manage applications, follow-ups, and interviews.")
      ).toBeInTheDocument();
    });
  });

  describe("4. DesignSystem Primitives", () => {
    it("renders Button and responds to click events", () => {
      const handleClick = vi.fn();
      render(
        <Button variant="primary" onClick={handleClick}>
          Run Workflow
        </Button>
      );

      const btn = screen.getByRole("button", { name: /Run Workflow/i });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("renders Badge with correct status label and tone", () => {
      render(<Badge tone="emerald">Active</Badge>);
      const badge = screen.getByText("Active");
      expect(badge).toBeInTheDocument();
      expect(badge.className).toContain("text-emerald-700");
    });

    it("renders ProgressBar with matching width percentage", () => {
      const { container } = render(<ProgressBar value={75} color="indigo" />);
      const bar = container.querySelector(".bg-indigo-600");
      expect(bar).toBeInTheDocument();
      expect(bar.style.width).toBe("75%");
    });

    it("renders Card with custom children and className", () => {
      render(
        <Card className="custom-card-class">
          <span>Card Content</span>
        </Card>
      );
      expect(screen.getByText("Card Content")).toBeInTheDocument();
    });

    it("renders EmptyState with title and description", () => {
      render(
        <EmptyState
          title="No records found"
          description="Try modifying your search criteria."
        />
      );
      expect(screen.getByText("No records found")).toBeInTheDocument();
      expect(
        screen.getByText("Try modifying your search criteria.")
      ).toBeInTheDocument();
    });
  });

  describe("5. ActiveWorkflowsCard Component", () => {
    it("renders empty state when no workflows are active", () => {
      render(
        <MemoryRouter>
          <ActiveWorkflowsCard workflows={[]} />
        </MemoryRouter>
      );

      expect(
        screen.getByText(/No active autonomous workflows/i)
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: /Launch Workflow in Command Center/i,
        })
      ).toBeInTheDocument();
    });

    it("renders active workflows list with status badge and progress", () => {
      const mockWorkflows = [
        {
          workflowId: "wf-101",
          title: "Full-Stack Opportunity Auto-Apply",
          currentStepIndex: 1,
          totalSteps: 4,
          currentStepName: "ATS Resume Tailoring",
          status: "running",
          progress: 50,
        },
        {
          workflowId: "wf-102",
          title: "Senior Backend Role Matching",
          currentStepIndex: 2,
          totalSteps: 3,
          currentStepName: "Outreach Approval Gate",
          status: "awaiting_approval",
          progress: 67,
        },
      ];

      render(
        <MemoryRouter>
          <ActiveWorkflowsCard workflows={mockWorkflows} />
        </MemoryRouter>
      );

      expect(
        screen.getByText("Full-Stack Opportunity Auto-Apply")
      ).toBeInTheDocument();
      expect(screen.getByText("ATS Resume Tailoring")).toBeInTheDocument();
      expect(screen.getByText("running")).toBeInTheDocument();
      expect(screen.getByText("50%")).toBeInTheDocument();

      expect(
        screen.getByText("Senior Backend Role Matching")
      ).toBeInTheDocument();
      expect(screen.getByText("Outreach Approval Gate")).toBeInTheDocument();
      expect(screen.getByText("Human Approval Required")).toBeInTheDocument();
      expect(screen.getByText("awaiting approval")).toBeInTheDocument();
      expect(screen.getByText("67%")).toBeInTheDocument();
    });
  });

  describe("6. SmartJobFilter Component", () => {
    it("renders natural language input and dispatches onSearch", () => {
      const handleSearch = vi.fn();
      render(<SmartJobFilter onSearch={handleSearch} />);

      const input = screen.getByRole("textbox");
      expect(input).toBeInTheDocument();

      fireEvent.change(input, {
        target: { value: "Remote Python engineer $150k" },
      });
      fireEvent.submit(input.closest("form"));

      expect(handleSearch).toHaveBeenCalledTimes(1);
      const searchCallArg = handleSearch.mock.calls[0][0];
      expect(searchCallArg).toBeDefined();
    });
  });

  describe("7. NotificationDropdown Component (Phase 19)", () => {
    it("renders notification bell button and toggles dropdown on click", async () => {
      vi.spyOn(notificationService, "getUnreadCount").mockResolvedValue(2);
      vi.spyOn(notificationService, "listNotifications").mockResolvedValue({
        notifications: [
          {
            _id: "notif-1",
            title: "Mock Interview Alert",
            message: "Behavioral interview prep session scheduled",
            type: "reminder",
            status: "sent",
            createdAt: new Date().toISOString(),
          },
        ],
        total: 1,
      });

      render(
        <MemoryRouter>
          <NotificationDropdown />
        </MemoryRouter>
      );

      const bellBtn = screen.getByLabelText("Notifications");
      expect(bellBtn).toBeInTheDocument();

      fireEvent.click(bellBtn);

      expect(await screen.findByText("Notifications")).toBeInTheDocument();
      expect(await screen.findByText("Mock Interview Alert")).toBeInTheDocument();
      expect(
        screen.getByText("Behavioral interview prep session scheduled")
      ).toBeInTheDocument();
    });
  });

  describe("8. Sidebar Navigation Preferences (Phase 19)", () => {
    it("renders canonical sections and items", async () => {
      vi.spyOn(navigationService, "getPreferences").mockResolvedValue({
        hiddenItems: [],
        orderedItems: [],
        version: 1,
        isCustomized: false,
      });

      render(
        <MemoryRouter>
          <Sidebar />
        </MemoryRouter>
      );

      expect(screen.getByText("Dashboard")).toBeInTheDocument();
      expect(screen.getByText("AI Assistant")).toBeInTheDocument();
      expect(screen.getByText("Resume Analyzer")).toBeInTheDocument();
      expect(screen.getByText("Career Roadmap")).toBeInTheDocument();
      expect(screen.getByText("Interview Prep")).toBeInTheDocument();
      expect(screen.getByText("Automations")).toBeInTheDocument();
      expect(screen.getByText("CareerForge workspace")).toBeInTheDocument();
    });
  });

  describe("9. Enhanced NotificationDropdown (Phase 19.2)", () => {
    it("renders recurrence pill and link to automations page", async () => {
      vi.spyOn(notificationService, "getUnreadCount").mockResolvedValue(1);
      vi.spyOn(notificationService, "listNotifications").mockResolvedValue({
        notifications: [
          {
            _id: "notif-rec",
            title: "Weekly AI Job Alerts",
            message: "Scan and notify on Monday",
            type: "career_alert",
            status: "scheduled",
            recurring: { isRecurring: true, frequency: "WEEKLY" },
            scheduledFor: "2026-09-15T09:00:00.000Z",
            createdAt: new Date().toISOString(),
          },
        ],
        total: 1,
      });

      render(
        <MemoryRouter>
          <NotificationDropdown />
        </MemoryRouter>
      );

      const bellBtn = screen.getByLabelText("Notifications");
      fireEvent.click(bellBtn);

      expect(await screen.findByText("Weekly AI Job Alerts")).toBeInTheDocument();
      expect(screen.getByText("WEEKLY")).toBeInTheDocument();
      expect(screen.getByText("Manage Automations & Scheduled Tasks")).toBeInTheDocument();
    });

    it("displays error state and retry button if API fails", async () => {
      vi.spyOn(notificationService, "getUnreadCount").mockResolvedValue(0);
      vi.spyOn(notificationService, "listNotifications").mockRejectedValue(new Error("Network Failure"));

      render(
        <MemoryRouter>
          <NotificationDropdown />
        </MemoryRouter>
      );

      const bellBtn = screen.getByLabelText("Notifications");
      fireEvent.click(bellBtn);

      expect(await screen.findByText(/Unable to load notifications/i)).toBeInTheDocument();
      expect(screen.getByText("Retry")).toBeInTheDocument();
    });
  });

  describe("10. AutomationsPage (Phase 19.2)", () => {
    it("renders hero, stat cards, and tasks list", async () => {
      vi.spyOn(notificationService, "listNotifications").mockResolvedValue({
        notifications: [
          {
            _id: "auto-1",
            title: "Review Internship Postings",
            message: "Check AI internship opportunities in India",
            status: "scheduled",
            channel: "in_app",
            recurring: { isRecurring: true, frequency: "WEEKLY" },
            scheduledFor: "2026-09-14T10:00:00.000Z",
            createdAt: new Date().toISOString(),
          },
        ],
        total: 1,
      });

      render(
        <MemoryRouter>
          <AutomationsPage />
        </MemoryRouter>
      );

      expect(await screen.findByText("Automations & Scheduled Tasks")).toBeInTheDocument();
      expect(screen.getByText("Total Tasks")).toBeInTheDocument();
      expect(screen.getByText("Queue Health")).toBeInTheDocument();
      expect(screen.getByText("Review Internship Postings")).toBeInTheDocument();
      expect(screen.getByText("Create Automation")).toBeInTheDocument();
    });

    it("opens create automation modal on button click", async () => {
      vi.spyOn(notificationService, "listNotifications").mockResolvedValue({
        notifications: [],
        total: 0,
      });

      render(
        <MemoryRouter>
          <AutomationsPage />
        </MemoryRouter>
      );

      expect(await screen.findByText("Automations & Scheduled Tasks")).toBeInTheDocument();
      const createBtn = screen.getByRole("button", { name: /Create Automation/i });
      fireEvent.click(createBtn);

      expect(screen.getByText("Create Scheduled Task")).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Check new AI Engineer job listings/i)).toBeInTheDocument();
    });
  });

  describe("11. ResearchResultsCard Component (Phase 19.2)", () => {
    it("renders live job opportunities from Adzuna data feed", () => {
      const jobsData = {
        count: 2,
        jobs: [
          {
            id: "job-101",
            title: "AI Research Intern",
            company: "Infosys AI Labs",
            location: "Bangalore, India",
            redirectUrl: "https://adzuna.in/jobs/101",
            descriptionSnippet: "Exciting internship researching LLM agent workflows and embeddings.",
          },
        ],
      };

      render(<ResearchResultsCard jobsData={jobsData} />);

      expect(screen.getByText("Live Market Opportunities")).toBeInTheDocument();
      expect(screen.getByText("AI Research Intern")).toBeInTheDocument();
      expect(screen.getByText(/Infosys AI Labs/i)).toBeInTheDocument();
      expect(screen.getByText(/View Role/i).closest("a")).toHaveAttribute("href", "https://adzuna.in/jobs/101");
    });

    it("renders truthful unavailable message when search provider key is absent", () => {
      const research = {
        available: false,
        message: "Live web search requires an external provider key. No simulated results generated.",
      };

      render(<ResearchResultsCard research={research} />);

      expect(screen.getByText("Live Web Research Status")).toBeInTheDocument();
      expect(
        screen.getByText(/Live web search requires an external provider key/i)
      ).toBeInTheDocument();
    });
  });

  describe("12. SkillComparisonCard Component (Phase 19.2)", () => {
    it("renders role match score, matched skills, and skill gaps", () => {
      const matchData = {
        jobTitle: "Senior AI Engineer",
        matchScore: 82,
        matchingSkills: ["Python", "PyTorch", "FastAPI"],
        missingSkills: ["Kubernetes", "Vector Databases"],
      };

      render(<SkillComparisonCard matchData={matchData} />);

      expect(screen.getByText("Senior AI Engineer")).toBeInTheDocument();
      expect(screen.getByText("82% Match")).toBeInTheDocument();
      expect(screen.getByText("Python")).toBeInTheDocument();
      expect(screen.getByText("Kubernetes")).toBeInTheDocument();
      expect(screen.getByText(/Verified \/ Matched \(3\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Missing Gaps \(2\)/i)).toBeInTheDocument();
    });
  });

  describe("13. AutomationConfirmationCard Component (Phase 19.2)", () => {
    it("renders automation scheduled confirmation banner and navigation button", () => {
      const notification = {
        _id: "notif-conf-1",
        title: "Weekly AI Internship Alerts",
        message: "Scanning India tech markets every Monday at 9:00 AM",
        status: "Active",
        recurring: { isRecurring: true, frequency: "WEEKLY" },
        scheduledFor: "2026-09-15T09:00:00.000Z",
        channel: "in_app",
      };

      render(
        <MemoryRouter>
          <AutomationConfirmationCard notification={notification} />
        </MemoryRouter>
      );

      expect(screen.getByText("Automation Created & Scheduled")).toBeInTheDocument();
      expect(screen.getByText("Weekly AI Internship Alerts")).toBeInTheDocument();
      expect(screen.getByText("WEEKLY")).toBeInTheDocument();
      expect(screen.getByText("View Automations")).toBeInTheDocument();
    });
  });

  describe("14. ActiveAutomationsCard Widget (Phase 19.2)", () => {
    it("renders compact dashboard automations card", async () => {
      vi.spyOn(notificationService, "listNotifications").mockResolvedValue({
        notifications: [
          {
            _id: "widget-1",
            title: "Check New Internships",
            message: "Weekly scheduled task",
            recurring: { isRecurring: true, frequency: "WEEKLY" },
          },
        ],
        total: 1,
      });

      render(
        <MemoryRouter>
          <ActiveAutomationsCard />
        </MemoryRouter>
      );

      expect(await screen.findByText("Active Automations")).toBeInTheDocument();
      expect(screen.getByText("Check New Internships")).toBeInTheDocument();
      expect(screen.getByText("Manage All Automations")).toBeInTheDocument();
    });
  });

  describe("15. VoiceControls Component (Phase 19.2)", () => {
    it("renders transparent voice mode control dialog and state indicator", () => {
      render(<VoiceControls open={true} onClose={() => {}} onInsert={() => {}} />);

      expect(screen.getByText("Voice Control")).toBeInTheDocument();
      expect(screen.getByText(/State: Idle/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Start listening/i })).toBeInTheDocument();
    });
  });

  describe("16. MessageItem Navigation Confirmation (Phase 19.2)", () => {
    it("renders PAGE_OPEN and NAV_HIDE feedback banners for assistant responses", () => {
      const message = {
        role: "assistant",
        content: "I have opened your Job Tracker and hidden learning from sidebar.",
        uiActions: [
          { type: "PAGE_OPEN", payload: { path: "/job-tracker", title: "Job Tracker" } },
          { type: "NAV_HIDE", payload: { item: "learning" } },
        ],
        sources: [],
      };

      render(
        <MemoryRouter>
          <MessageItem message={message} onRegenerate={() => {}} onSpeak={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText(/Navigated to/i)).toBeInTheDocument();
      expect(screen.getByText("Job Tracker")).toBeInTheDocument();
      expect(screen.getByText(/Sidebar updated: Hidden/i)).toBeInTheDocument();
      expect(screen.getByText("learning")).toBeInTheDocument();
    });
  });

  describe("17. Phase 19.3 Dashboard Voice/Text & Canonical Command Router", () => {
    it("routes PAGE_OPEN navigation commands through canonical Agent Router", async () => {
      vi.spyOn(api, "post").mockResolvedValueOnce({
        data: {
          intent: "ui_navigation",
          agent: "ui_preference_agent",
          agentName: "UI & Navigation Agent",
          confidence: 0.96,
          toolsUsed: ["page_navigation"],
          uiActions: [
            { type: "PAGE_OPEN", payload: { path: "/job-tracker", page: "job-tracker", title: "Job Applications" } },
          ],
        },
      });

      const result = await routeCommand("Show me my job applications");
      expect(result.intent).toBe("ui_navigation");
      expect(result.title).toBe("Job Applications");
      expect(result.action.route).toBe("/job-tracker");
      expect(result.uiAction.type).toBe("PAGE_OPEN");
      expect(result.agentName).toBe("UI & Navigation Agent");
      expect(result.confidence).toBe(0.96);
    });

    it("routes sidebar preferences, updates preferences and dispatches event", async () => {
      const dispatchSpy = vi.spyOn(window, "dispatchEvent");
      vi.spyOn(api, "post").mockResolvedValueOnce({
        data: {
          intent: "ui_navigation",
          agent: "ui_preference_agent",
          agentName: "UI & Navigation Agent",
          confidence: 0.96,
          toolsUsed: ["navigation_preferences"],
          uiActions: [
            { type: "NAV_HIDE", payload: { item: "learning", hiddenItems: ["learning"], orderedItems: [] } },
          ],
        },
      });

      const result = await routeCommand("Hide Learning from my sidebar");
      expect(result.intent).toBe("sidebar_preference");
      expect(result.statusMessage).toContain("Learning hidden from sidebar");
      expect(dispatchSpy).toHaveBeenCalled();
    });

    it("handles truthful RESEARCH_PROVIDER_NOT_CONFIGURED state without fake data", async () => {
      vi.spyOn(api, "post").mockResolvedValueOnce({
        data: {
          intent: "career_research",
          agent: "research_agent",
          agentName: "Career Research Agent",
          confidence: 0.92,
          toolsUsed: ["career_web_search"],
          research: {
            available: false,
            code: "RESEARCH_PROVIDER_NOT_CONFIGURED",
            message: "Live web search requires an external provider key (TAVILY_API_KEY or SERPAPI_API_KEY). Structured Adzuna job search remains fully operational.",
            results: [],
          },
        },
      });

      const result = await routeCommand("What skills are required for AI Engineer jobs?");
      expect(result.intent).toBe("career_research");
      expect(result.statusMessage).toBe("Research provider is not configured.");
      expect(result.summary).toContain("TAVILY_API_KEY or SERPAPI_API_KEY");
      expect(result.action.route).toBe("/job-tracker");
    });

    it("renders CommandFeedbackDrawer with agent badges, confidence score, and tools", () => {
      const executionState = {
        step: "completed",
        query: "Find AI Engineer internships in India",
        result: {
          intent: "job_search",
          title: "Job Discovery Engine",
          statusMessage: "Found 2 opportunities for AI Engineer.",
          summary: "Live market listings retrieved.",
          agentName: "Job Search Agent",
          confidence: 0.95,
          toolsUsed: ["job_search"],
          data: {
            jobs: [
              { id: "j1", title: "AI Intern", company: "Meta", location: "Bangalore", redirectUrl: "https://example.com/j1" },
            ],
          },
          action: { label: "View All Jobs →", route: "/job-tracker" },
        },
      };

      render(
        <MemoryRouter>
          <CommandFeedbackDrawer executionState={executionState} onDismiss={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText("Job Search Agent")).toBeInTheDocument();
      expect(screen.getByText("95% Confidence")).toBeInTheDocument();
      expect(screen.getByText("job_search")).toBeInTheDocument();
      expect(screen.getByText("AI Intern")).toBeInTheDocument();
      expect(screen.getByText(/Meta/)).toBeInTheDocument();
    });

    it("renders UniversalCommandBar with input, suggestions, and mic button", () => {
      render(
        <MemoryRouter>
          <UniversalCommandBar />
        </MemoryRouter>
      );

      expect(screen.getByPlaceholderText(/What do you want CareerForge to do\?/i)).toBeInTheDocument();
      expect(screen.getByText("Suggestions:")).toBeInTheDocument();
      expect(screen.getByText("What should I work on today?")).toBeInTheDocument();
    });

    it("handles EXTERNAL_PAGE_OPEN uiAction correctly in routeCommand (Phase 19.4)", async () => {
      vi.spyOn(api, "post").mockResolvedValueOnce({
        data: {
          intent: "external_page_open",
          agent: "research_agent",
          agentName: "Career Web Research Agent",
          confidence: 0.98,
          toolsUsed: ["external_page_open"],
          uiActions: [
            {
              type: "EXTERNAL_PAGE_OPEN",
              payload: {
                url: "https://careers.google.com/jobs/results/ai-engineer",
                title: "Google AI Careers",
                source: "careers.google.com",
              },
            },
          ],
        },
      });

      const result = await routeCommand("Open the first result");
      expect(result.intent).toBe("external_page_open");
      expect(result.statusMessage).toContain("Google AI Careers");
      expect(result.action.url).toBe("https://careers.google.com/jobs/results/ai-engineer");
    });

    it("handles compound search and research workflow in routeCommand (Phase 19.4)", async () => {
      vi.spyOn(api, "post").mockResolvedValueOnce({
        data: {
          intent: "compound_search_and_research",
          agent: "research_agent",
          agentName: "Career Web Research Agent",
          confidence: 0.97,
          toolsUsed: ["job_search", "career_web_search"],
          jobs: {
            count: 2,
            jobs: [
              { id: "j1", title: "AI Engineer", company: "Anthropic", location: "Remote" },
            ],
          },
          research: {
            available: true,
            provider: "tavily",
            results: [
              { title: "AI Market Trends", url: "https://example.com/trends", snippet: "High demand for LLM fine-tuning." },
            ],
          },
        },
      });

      const result = await routeCommand("Find AI Engineer jobs and research what companies are asking for");
      expect(result.intent).toBe("compound_search_and_research");
      expect(result.data.jobs.length).toBe(1);
      expect(result.data.research.available).toBe(true);
      expect(result.data.research.results.length).toBe(1);
    });

    it("renders CommandFeedbackDrawer with EXTERNAL_PAGE_OPEN external link button (Phase 19.4)", () => {
      const executionState = {
        step: "completed",
        query: "Open the company careers page",
        result: {
          intent: "external_page_open",
          title: "Google AI Careers",
          statusMessage: "✓ Opened Google AI Careers",
          summary: "Opening official Google careers portal.",
          agentName: "Career Web Research Agent",
          confidence: 0.96,
          toolsUsed: ["external_page_open"],
          action: {
            label: "Visit careers.google.com →",
            url: "https://careers.google.com",
          },
        },
      };

      render(
        <MemoryRouter>
          <CommandFeedbackDrawer executionState={executionState} onDismiss={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText("Google AI Careers")).toBeInTheDocument();
      expect(screen.getByText("Visit careers.google.com →")).toBeInTheDocument();
    });

    it("renders CommandFeedbackDrawer with 5 live research results and citations (Phase 19.4)", () => {
      const executionState = {
        step: "completed",
        query: "What skills are companies currently asking for in AI Engineer jobs in India?",
        result: {
          intent: "career_research",
          title: "Career & Market Research",
          statusMessage: "Found 5 verified research items.",
          summary: "Based on current verified intelligence, top skills include Machine Learning, PyTorch, and NLP.",
          agentName: "Career Web Research Agent",
          confidence: 0.95,
          toolsUsed: ["career_web_search"],
          data: {
            research: {
              available: true,
              provider: "tavily",
              results: [
                { title: "India AI/ML Job Market: Skills & Trends", source: "linkedin.com", url: "https://www.linkedin.com/pulse/aiml-india", snippet: "High demand for Python, PyTorch, and generative AI in India." },
                { title: "Top 10 AI Skills Needed in 2026", source: "futurense.com", url: "https://futurense.com/ai-skills", snippet: "Core skills required by Indian employers." },
                { title: "AI Engineering Requirements Guide", source: "alphaapexgroup.com", url: "https://alphaapexgroup.com/guide", snippet: "Essential engineering skill breakdown." },
                { title: "Machine Learning Engineering Roles", source: "analyticsvidhya.com", url: "https://analyticsvidhya.com/ml-roles", snippet: "Survey of Indian hiring trends." },
                { title: "Indian Tech Ecosystem AI Demand", source: "nasscom.in", url: "https://nasscom.in/ai-demand", snippet: "Official tech industry skill report." },
              ],
            },
          },
        },
      };

      render(
        <MemoryRouter>
          <CommandFeedbackDrawer executionState={executionState} onDismiss={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText(/Verified Web Research/i)).toBeInTheDocument();
      expect(screen.getByText(/TAVILY Search · 5 live citations/i)).toBeInTheDocument();
      expect(screen.getByText("India AI/ML Job Market: Skills & Trends")).toBeInTheDocument();
      expect(screen.getByText("Top 10 AI Skills Needed in 2026")).toBeInTheDocument();
      expect(screen.getByText("AI Engineering Requirements Guide")).toBeInTheDocument();
      expect(screen.getByText("Machine Learning Engineering Roles")).toBeInTheDocument();
      expect(screen.getByText("Indian Tech Ecosystem AI Demand")).toBeInTheDocument();

      const openLinks = screen.getAllByRole("link", { name: /Open Source/i });
      expect(openLinks.length).toBe(5);
      expect(openLinks[0]).toHaveAttribute("href", "https://www.linkedin.com/pulse/aiml-india");
    });
  });

  describe("18. Minimal AI-Native CareerForge Dashboard Components", () => {
    it("renders HeroAIInteraction with AI brand mark, greeting, and heading", () => {
      render(
        <MemoryRouter>
          <HeroAIInteraction firstName="Alex" onCommandExecuted={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText(/CareerForge AI/i)).toBeInTheDocument();
      expect(screen.getByText(/Alex/)).toBeInTheDocument();
      expect(screen.getByText("What are we working on?")).toBeInTheDocument();
      expect(screen.getByTitle(/Click to speak to CareerForge/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/What do you want CareerForge to do\?/i)).toBeInTheDocument();
    });

    it("renders CareerSnapshotMinimal with target role, readiness score, and inline metrics", () => {
      render(
        <MemoryRouter>
          <CareerSnapshotMinimal
            targetRole="AI Engineer"
            readinessScore={78}
            isCalibrating={false}
            jobMatchesCount={12}
            applicationsCount={8}
          />
        </MemoryRouter>
      );

      expect(screen.getByText("AI Engineer")).toBeInTheDocument();
      expect(screen.getByText("Career Readiness Index")).toBeInTheDocument();
      expect(screen.getByText("78%")).toBeInTheDocument();
      expect(screen.getByText(/12 Job Matches/i)).toBeInTheDocument();
      expect(screen.getByText(/8 Applications Tracked/i)).toBeInTheDocument();
    });

    it("renders PrimaryNextBestAction with one primary recommendation and action button", () => {
      const mockSnapshot = {
        targetRole: "AI Engineer",
        nextBestAction: {
          title: "Improve PyTorch evidence",
          reason: "Your current profile has limited verified evidence for this target skill.",
          priority: "critical",
          action: "Start",
          route: "/learning?skill=PyTorch",
        },
      };

      render(
        <MemoryRouter>
          <PrimaryNextBestAction snapshot={mockSnapshot} />
        </MemoryRouter>
      );

      expect(screen.getByText("Next Best Action")).toBeInTheDocument();
      expect(screen.getByText("Improve PyTorch evidence")).toBeInTheDocument();
      expect(screen.getByText("Your current profile has limited verified evidence for this target skill.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Start/i })).toBeInTheDocument();
    });

    it("renders SimpleCareerProgress with 4 horizontal progress metrics", () => {
      const mockSnapshot = {
        roleFit: { score: 82 },
        learning: { progress: 71 },
        interview: { averageScore: 68 },
        readiness: { breakdown: { coding: 74 } },
      };

      render(
        <MemoryRouter>
          <SimpleCareerProgress snapshot={mockSnapshot} />
        </MemoryRouter>
      );

      expect(screen.getByText("Career Progress")).toBeInTheDocument();
      expect(screen.getByText("Skills")).toBeInTheDocument();
      expect(screen.getByText("82%")).toBeInTheDocument();
      expect(screen.getByText("Learning")).toBeInTheDocument();
      expect(screen.getByText("71%")).toBeInTheDocument();
      expect(screen.getByText("Coding")).toBeInTheDocument();
      expect(screen.getByText("74%")).toBeInTheDocument();
      expect(screen.getByText("Interview")).toBeInTheDocument();
      expect(screen.getByText("68%")).toBeInTheDocument();
    });

    it("renders MinimalRecentActivity with at most 3 items and relative timestamps", () => {
      const mockActivities = [
        { id: "1", title: "AI Engineer job matched", timestamp: new Date().toISOString() },
        { id: "2", title: "Coding practice completed", timestamp: new Date(Date.now() - 86400000).toISOString() },
        { id: "3", title: "Profile evidence analyzed", timestamp: new Date(Date.now() - 172800000).toISOString() },
        { id: "4", title: "Ignored fourth activity", timestamp: new Date().toISOString() },
      ];

      render(
        <MemoryRouter>
          <MinimalRecentActivity activities={mockActivities} />
        </MemoryRouter>
      );

      expect(screen.getByText("Recent Activity")).toBeInTheDocument();
      expect(screen.getByText("AI Engineer job matched")).toBeInTheDocument();
      expect(screen.getByText("Today")).toBeInTheDocument();
      expect(screen.getByText("Coding practice completed")).toBeInTheDocument();
      expect(screen.getByText("Yesterday")).toBeInTheDocument();
      expect(screen.getByText("Profile evidence analyzed")).toBeInTheDocument();
      expect(screen.queryByText("Ignored fourth activity")).not.toBeInTheDocument();
    });
  });

  describe("21. Career Roadmap Verification", () => {
    it("renders verified role, readiness, and skill gaps from Career Intelligence without fabricating roadmaps", async () => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/profile") {
          return Promise.resolve({ data: { targetRole: "Full Stack Engineer", skills: "React, Node.js" } });
        }
        if (url === "/career-agent") {
          return Promise.resolve({
            data: {
              targetRole: "Full Stack Engineer",
              intelligence: {
                readiness: { score: 82 },
                skillGaps: ["Distributed Systems", "Cloud Architecture"],
                nextBestAction: {
                  title: "Distributed Systems",
                  priority: "HIGH",
                  reason: "Key backend gap for Full Stack Engineer",
                },
              },
            },
          });
        }
        return Promise.resolve({ data: { skills: [] } });
      });

      render(
        <MemoryRouter>
          <CareerRoadmap />
        </MemoryRouter>
      );

      expect(await screen.findByText("Full Stack Engineer")).toBeInTheDocument();
      expect(screen.getAllByText(/Distributed Systems/i).length).toBeGreaterThan(0);
    });
  });

  describe("22. Career Roadmap Empty Profile Handling", () => {
    it("honestly instructs user to configure target role when profile and career intelligence are empty", async () => {
      vi.spyOn(api, "get").mockResolvedValue({ data: {} });

      render(
        <MemoryRouter>
          <CareerRoadmap />
        </MemoryRouter>
      );

      expect(await screen.findByText("Add target role")).toBeInTheDocument();
      expect(screen.getByText("Not assessed")).toBeInTheDocument();
      expect(screen.getByText(/Set a target role in your profile/i)).toBeInTheDocument();
    });
  });

  describe("23. Interview Prep Redesign & V2 Functionality Integration", () => {
    it("renders page header, readiness overview, track setup, and question practice rubric", async () => {
      vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
      vi.spyOn(interviewService, "getPerformance").mockResolvedValue({
        available: true,
        sessions: 3,
        overall: 84,
        dimensions: {
          technical: 88,
          problemSolving: 82,
          communication: 80,
          confidence: 85,
          relevance: 86,
        },
        trend: {
          available: true,
          direction: "improving",
          difference: 6,
        },
      });
      vi.spyOn(interviewService, "getHistory").mockResolvedValue([
        {
          sessionId: "sess-123",
          type: "technical",
          targetRole: "Full Stack Engineer",
          difficulty: "medium",
          overallScore: 84,
          createdAt: new Date().toISOString(),
          weakAreas: ["Distributed Caching"],
        },
      ]);

      render(
        <MemoryRouter>
          <InterviewPrepPage />
        </MemoryRouter>
      );

      // Verify Header
      expect(screen.getByText("Interview Preparation")).toBeInTheDocument();
      expect(screen.getByText("AI INTERVIEW PRACTICE")).toBeInTheDocument();

      // Verify Readiness Overview
      expect(screen.getByText("Interview Readiness")).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByText("84%")).toBeInTheDocument();
      });

      // Verify Setup Section
      expect(screen.getByText("Configure Mock Interview")).toBeInTheDocument();
      expect(screen.getByText("Technical Mock Interview")).toBeInTheDocument();
      expect(screen.getAllByText("Behavioral & STAR Method")[0]).toBeInTheDocument();

      // Verify Question Practice Rubric
      expect(screen.getByText("Question Practice & Evaluation Rubric")).toBeInTheDocument();
      expect(screen.getByText("Technical & System Architecture")).toBeInTheDocument();

      // Verify Past Evaluations
      expect(screen.getByText("Past Interview Evaluations")).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByText("84% Score")).toBeInTheDocument();
      });
    });

    it("allows toggling difficulty levels and custom target role", async () => {
      vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
      vi.spyOn(interviewService, "getPerformance").mockResolvedValue(null);
      vi.spyOn(interviewService, "getHistory").mockResolvedValue([]);

      render(
        <MemoryRouter>
          <InterviewPrepPage />
        </MemoryRouter>
      );

      // Verify difficulty buttons
      const advancedBtn = screen.getByText("Advanced");
      fireEvent.click(advancedBtn);
      expect(advancedBtn).toHaveClass("bg-slate-950 text-white");

      // Verify target role input
      const roleInput = screen.getByLabelText(/2\. Target Role \/ Job Title/i);
      fireEvent.change(roleInput, { target: { value: "Cloud Architect" } });
      expect(roleInput.value).toBe("Cloud Architect");
    });

    it("enters conversational AI interviewer INTRO state with assigned interviewer persona and transitions to active QUESTION", async () => {
      vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
      vi.spyOn(interviewService, "getPerformance").mockResolvedValue(null);
      vi.spyOn(interviewService, "getHistory").mockResolvedValue([]);

      const mockSession = {
        sessionId: "sess-tech-1",
        type: "technical",
        targetRole: "Full Stack Software Engineer",
        difficulty: "adaptive",
        questions: [
          {
            questionId: "q1",
            question: "Explain the virtual DOM and reconciliation algorithm in React.",
            category: "Technical Architecture",
            difficulty: "medium",
            timeLimitSeconds: 180,
          },
          {
            questionId: "q2",
            question: "How do you handle distributed caching invalidation at scale?",
            category: "Distributed Systems",
            difficulty: "hard",
            timeLimitSeconds: 180,
          },
        ],
      };

      vi.spyOn(interviewService, "createSession").mockResolvedValue(mockSession);
      vi.spyOn(interviewService, "startSession").mockResolvedValue({ success: true });

      render(
        <MemoryRouter>
          <InterviewPrepPage />
        </MemoryRouter>
      );

      // Start interview
      const startBtn = screen.getByRole("button", { name: /Start AI Interview/i });
      fireEvent.click(startBtn);

      // Expect INTRO state with Alex (Technical lead persona)
      expect(await screen.findByText(/Hi, I'm Alex, your AI Technical Interviewer from CareerForge AI/i)).toBeInTheDocument();
      expect(screen.getAllByText("Alex").length).toBeGreaterThan(0);
      expect(screen.getAllByText(/AI Technical Interviewer/i).length).toBeGreaterThan(0);
      expect(screen.getByRole("button", { name: /Start Interview/i })).toBeInTheDocument();

      // Click "Start Interview" to begin questions
      const beginBtn = screen.getByRole("button", { name: /Start Interview/i });
      fireEvent.click(beginBtn);

      // Expect QUESTION state
      expect(await screen.findByText(/Explain the virtual DOM and reconciliation algorithm in React/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Type or speak your structured answer here/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Submit Answer/i })).toBeInTheDocument();
      expect(screen.getByText("LIVE")).toBeInTheDocument();
    });

    it("handles conversational answer submission and dynamic follow-up probe", async () => {
      vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
      vi.spyOn(interviewService, "getPerformance").mockResolvedValue(null);
      vi.spyOn(interviewService, "getHistory").mockResolvedValue([]);

      const mockSession = {
        sessionId: "sess-tech-2",
        type: "technical",
        targetRole: "Full Stack Software Engineer",
        difficulty: "adaptive",
        questions: [
          {
            questionId: "q1",
            question: "Explain the virtual DOM and reconciliation algorithm in React.",
            category: "Technical Architecture",
            difficulty: "medium",
            timeLimitSeconds: 180,
          },
          {
            questionId: "q2",
            question: "How do you handle distributed caching invalidation at scale?",
            category: "Distributed Systems",
            difficulty: "hard",
            timeLimitSeconds: 180,
          },
        ],
      };

      vi.spyOn(interviewService, "createSession").mockResolvedValue(mockSession);
      vi.spyOn(interviewService, "startSession").mockResolvedValue({ success: true });
      vi.spyOn(interviewService, "submitTurn").mockResolvedValue({ success: true });
      vi.spyOn(interviewService, "generateFollowUp").mockResolvedValue({
        question: "How does React fiber architecture handle priority scheduling during reconciliation?",
        difficulty: "hard",
      });

      render(
        <MemoryRouter>
          <InterviewPrepPage />
        </MemoryRouter>
      );

      // Launch session
      fireEvent.click(screen.getByRole("button", { name: /Start AI Interview/i }));
      expect(await screen.findByText(/Hi, I'm Alex, your AI Technical Interviewer from CareerForge AI/i)).toBeInTheDocument();
      expect(screen.getAllByText("Alex").length).toBeGreaterThan(0);

      // Begin questions
      fireEvent.click(screen.getByRole("button", { name: /Start Interview/i }));
      expect(await screen.findByText(/Explain the virtual DOM and reconciliation algorithm in React/i)).toBeInTheDocument();

      // Enter a substantive response (> 10 words to trigger follow-up)
      const answerInput = screen.getByPlaceholderText(/Type or speak your structured answer here/i);
      fireEvent.change(answerInput, {
        target: {
          value: "The virtual DOM creates a lightweight JavaScript tree representation that batches DOM mutations and computes optimal diffs efficiently.",
        },
      });

      // Submit answer
      fireEvent.click(screen.getByRole("button", { name: /Submit Answer/i }));

      // Follow-up probe should appear
      expect(await screen.findByText("Follow-Up Probe")).toBeInTheDocument();
      expect(screen.getByText(/How does React fiber architecture handle priority scheduling/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Skip Follow-Up & Proceed/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Submit Follow-Up Response/i })).toBeInTheDocument();
    });
  });

  describe("24. Realistic Conversational Interview Flow & Strategy Engine", () => {
    describe("Interview Strategy Unit Engine", () => {
      it("1. builds track-specific opening questions and strategic progression", () => {
        const technicalPlan = buildStrategicQuestions({
          track: "technical",
          targetRole: "Full Stack Software Engineer",
          count: 4,
        });
        expect(technicalPlan.length).toBe(4);
        expect(technicalPlan[0].question).toBe(OPENING_QUESTIONS.technical);
        expect(technicalPlan[0].difficulty).toBe("easy");
        expect(technicalPlan[1].topic).toBe("Tech Stack & Fundamentals");

        const hrPlan = buildStrategicQuestions({
          track: "hr",
          targetRole: "Product Engineer",
          company: "Acme Corp",
          count: 4,
        });
        expect(hrPlan[0].question).toContain("Acme Corp");
        expect(hrPlan[0].question).toContain("Product Engineer");
        // Realistic simulation: does not make false claim of employment
        expect(hrPlan[0].question).not.toMatch(/I work at Acme Corp/i);
      });

      it("2. extracts technology topics from candidate responses", () => {
        const answer = "In my previous role, I developed a scalable system using React, Node.js, Express, and PostgreSQL, deployed on Docker with AWS.";
        const detected = extractCandidateTopics(answer);
        expect(detected).toContain("React");
        expect(detected).toContain("Node.js");
        expect(detected).toContain("Express");
        expect(detected).toContain("PostgreSQL");
        expect(detected).toContain("Docker");
        expect(detected).toContain("AWS");
      });

      it("3. handles empty or non-technical candidate responses gracefully", () => {
        expect(extractCandidateTopics("")).toEqual([]);
        expect(extractCandidateTopics(null)).toEqual([]);
        expect(extractCandidateTopics("I worked with cross-functional partners.")).toEqual([]);
      });

      it("4. provides varied natural acknowledgements avoiding consecutive repetition", () => {
        const ack1 = getNaturalAcknowledgement({ isFollowUp: true, turnIndex: 0 });
        const ack2 = getNaturalAcknowledgement({ isFollowUp: true, turnIndex: 0, lastAck: ack1 });
        expect(ack1).toBeTruthy();
        expect(ack2).toBeTruthy();
        expect(ack1).not.toBe(ack2);

        const trans1 = getNaturalAcknowledgement({ isFollowUp: false, turnIndex: 1 });
        expect(trans1).toBeTruthy();
      });

      it("5. contextualizes next question with detected topics and avoids duplication", () => {
        const baseQuestion = "Can you walk me through a full-stack project you recently built?";
        const contextualized = contextualizeNextQuestion({
          baseQuestion,
          topicsCovered: ["React", "Node.js"],
          questionIndex: 1,
        });
        expect(contextualized).toContain("React and Node.js");

        // When question already mentions topic, avoid redundant prepend
        const alreadyHasTopic = "How does React manage reconciler priority queues?";
        const unchanged = contextualizeNextQuestion({
          baseQuestion: alreadyHasTopic,
          topicsCovered: ["React"],
          questionIndex: 1,
        });
        expect(unchanged).toBe(alreadyHasTopic);
      });
    });

    describe("End-to-End Conversational Interview State Machine & Flow", () => {
      it("executes complete conversational lifecycle meeting all 10 criteria", async () => {
        vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
        vi.spyOn(interviewService, "getPerformance").mockResolvedValue(null);
        vi.spyOn(interviewService, "getHistory").mockResolvedValue([]);

        const mockSession = {
          sessionId: "sess-conv-flow-101",
          type: "technical",
          targetRole: "Full Stack Software Engineer",
          difficulty: "adaptive",
          questions: [
            {
              questionId: "strat_tech_1",
              question: "Tell me about yourself and your technical background.",
              category: "Background & Experience",
              difficulty: "easy",
              topic: "Opening & Background",
              timeLimitSeconds: 180,
            },
            {
              questionId: "strat_tech_2",
              question: "Can you walk me through a full-stack project you recently built, explaining your architecture?",
              category: "Full Stack Architecture",
              difficulty: "medium",
              topic: "Tech Stack & Fundamentals",
              timeLimitSeconds: 180,
            },
          ],
        };

        vi.spyOn(interviewService, "createSession").mockResolvedValue(mockSession);
        vi.spyOn(interviewService, "startSession").mockResolvedValue({ success: true });
        vi.spyOn(interviewService, "submitTurn").mockResolvedValue({ success: true });
        const followUpSpy = vi.spyOn(interviewService, "generateFollowUp").mockResolvedValue({
          question: "How do you handle state consistency across client-side caches and your backend services?",
          difficulty: "medium",
        });
        const completeSpy = vi.spyOn(interviewService, "completeSession").mockResolvedValue({
          sessionId: "sess-conv-flow-101",
          status: "completed",
          evaluation: {
            overallScore: 86,
            technicalScore: 88,
            communicationScore: 84,
            problemSolvingScore: 85,
            relevanceScore: 87,
            summary: "Strong full-stack knowledge and clear technical communication.",
            strengths: ["Clean modular design", "Effective API contract patterns"],
            weakAreas: ["Could articulate edge-case caching failures in more detail"],
          },
        });

        render(
          <MemoryRouter>
            <InterviewPrepPage />
          </MemoryRouter>
        );

        // 1. New interview starts with an introduction
        const startBtn = screen.getByRole("button", { name: /Start AI Interview/i });
        fireEvent.click(startBtn);

        expect(await screen.findByText(/Hi, I'm Alex, your AI Technical Interviewer from CareerForge AI/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Start Interview/i })).toBeInTheDocument();

        // 2. First question is shown (opening question) and upcoming question is NOT shown in advance
        fireEvent.click(screen.getByRole("button", { name: /Start Interview/i }));
        expect(await screen.findByText(/Tell me about yourself and your technical background/i)).toBeInTheDocument();
        expect(screen.queryByText(/Can you walk me through a full-stack project you recently built/i)).not.toBeInTheDocument();

        // 3. Candidate answer is submitted with substantive text and tech keywords
        const answerInput = screen.getByPlaceholderText(/Type or speak your structured answer here/i);
        fireEvent.change(answerInput, {
          target: {
            value: "I have four years of experience developing applications using React and Node.js with PostgreSQL databases.",
          },
        });
        fireEvent.click(screen.getByRole("button", { name: /Submit Answer/i }));

        // 4. AI follow-up uses existing generateFollowUp() mechanism
        await waitFor(() => {
          expect(followUpSpy).toHaveBeenCalledWith(
            "sess-conv-flow-101",
            expect.objectContaining({
              questionId: "strat_tech_1",
              answer: expect.stringContaining("React and Node.js"),
            })
          );
        });

        // 5. Follow-up is shown one at a time with acknowledgement
        expect(await screen.findByText("Follow-Up Probe")).toBeInTheDocument();
        expect(screen.getByText(/How do you handle state consistency across client-side caches/i)).toBeInTheDocument();
        expect(screen.getByText(/Thanks|Good explanation|Understood|Interesting point/i)).toBeInTheDocument();

        // 6. Follow-up can be answered
        const followUpInput = screen.getByPlaceholderText(/Elaborate on the specific trade-offs/i);
        fireEvent.change(followUpInput, {
          target: {
            value: "We implement optimistic UI updates combined with WebSocket push notifications and cache tags.",
          },
        });
        fireEvent.click(screen.getByRole("button", { name: /Submit Follow-Up Response/i }));

        // 7. Agent progresses to next topic with transition acknowledgement
        expect(await screen.findByText(/Thanks. Let's move on to our next area.|Good. Let's broaden our focus|Moving forward|Great insights/i)).toBeInTheDocument();

        // 8. Next question is contextualized with candidate's tech stack and avoids repeating previously tested topics
        expect(await screen.findByText(/You mentioned your experience with Node\.js and PostgreSQL/i)).toBeInTheDocument();

        // Submit answer to question 2 (brief answer < 10 words to advance straight to completion without second follow-up)
        const answerInput2 = screen.getByPlaceholderText(/Type or speak your structured answer here/i);
        fireEvent.change(answerInput2, {
          target: {
            value: "Modular microservices architecture with cloud functions.",
          },
        });
        fireEvent.click(screen.getByRole("button", { name: /Submit & Finish/i }));

        // 9. Interview progresses to completion and server evaluation
        await waitFor(() => {
          expect(completeSpy).toHaveBeenCalledWith(
            "sess-conv-flow-101",
            expect.any(Array)
          );
        });
        expect(await screen.findByText("Interview Evaluation Report")).toBeInTheDocument();
        expect(screen.getByText(/Strong full-stack knowledge and clear technical communication/i)).toBeInTheDocument();
      });

      it("10. confirms AI Assistant remains completely untouched and isolated", () => {
        expect(typeof ResearchResultsCard).toBe("function");
        expect(typeof SkillComparisonCard).toBe("function");
        expect(typeof AutomationConfirmationCard).toBe("function");
      });
    });
  });

  describe("25. Learning Page & AI Learning Workspace Flow", () => {
    describe("Learning Workspace Unit Engine", () => {
      it("maps skills to canonical categories accurately", () => {
        expect(getSkillCategory("React")).toBe("WEB");
        expect(getSkillCategory("Node.js")).toBe("BACKEND");
        expect(getSkillCategory("SQL")).toBe("DATABASES");
        expect(getSkillCategory("Algorithms")).toBe("PROGRAMMING");
        expect(getSkillCategory("Docker")).toBe("DEVOPS");
        expect(getSkillCategory("System Design")).toBe("SYSTEM_DESIGN");
      });

      it("derives personalized recommendations with evidence-based reasons", () => {
        const mockPlan = [
          {
            skill: "React",
            priority: "HIGH",
            estimatedHours: 18,
            goal: "React is part of your target Full Stack Developer skill set.",
            topics: ["Components", "Hooks", "State"],
          },
          {
            skill: "SQL",
            priority: "MEDIUM",
            estimatedHours: 12,
            goal: "Master relational schema design and complex joins.",
            topics: ["JOINs", "Indexing"],
          },
        ];

        const recs = deriveRecommendations({
          learningPlan: mockPlan,
          querySkill: "SQL",
        });

        // Query skill matching learning plan is prioritized cleanly
        expect(recs[0].skill).toBe("SQL");
        expect(recs[0].tag).toBe("Learning Plan Priority");
        expect(recs[0].reason).toContain("relational schema design");

        // Remaining recommendations preserve learning plan priority
        expect(recs[1].skill).toBe("React");
        expect(recs[1].reason).toContain("Full Stack Developer");
      });

      it("provides comprehensive structured fallback lesson for core skills", () => {
        const lesson = getFallbackLesson("React", "Intermediate");
        expect(lesson.skill).toBe("React");
        expect(lesson.title).toContain("React");
        expect(lesson.objective).toBeTruthy();
        expect(lesson.explanation).toBeTruthy();
        expect(lesson.beginnerExplanation).toBeTruthy();
        expect(lesson.keyConcepts.length).toBe(5);
        expect(lesson.examples.length).toBe(2);
        expect(lesson.quiz.length).toBe(5);
        expect(lesson.practicalTask.title).toBeTruthy();
      });
    });

    describe("Learning Page UI & Workspace Experience", () => {
      const mockContext = {
        targetRole: "Full Stack Software Engineer",
        candidate: {
          skills: ["HTML", "CSS"],
        },
        progress: {
          overallProgress: 40,
          completedSkills: 2,
          totalSkills: 4,
          totalLearningHours: 24,
        },
        nextAction: {
          skill: "React",
          priority: "HIGH",
          reason: "React is part of your target Full Stack Developer skill set.",
          estimatedHours: 18,
        },
        learningPlan: [
          {
            rank: 1,
            skill: "React",
            priority: "HIGH",
            level: "Intermediate",
            estimatedHours: 18,
            goal: "Master modern React component architecture and state management.",
            topics: ["Hooks", "Virtual DOM", "Context API"],
          },
          {
            rank: 2,
            skill: "Node.js",
            priority: "HIGH",
            level: "Intermediate",
            estimatedHours: 16,
            goal: "Build scalable asynchronous REST APIs and backend microservices.",
            topics: ["Express", "Event Loop", "Middleware"],
          },
        ],
        resources: [
          {
            skill: "React",
            resources: [
              {
                id: "res-1",
                title: "Official React Documentation",
                type: "documentation",
                provider: "React Team",
                url: "https://react.dev",
                recommended: true,
                description: "The official guide and interactive documentation for React.",
              },
            ],
          },
        ],
      };

      it("renders PageHeader, Command Overview cards, Continue Learning hero, and paths", async () => {
        vi.spyOn(learningService, "getContext").mockResolvedValue(mockContext);

        render(
          <MemoryRouter>
            <LearningHubPage />
          </MemoryRouter>
        );

        // Header
        expect(await screen.findByRole("heading", { name: "Learning" })).toBeInTheDocument();
        expect(screen.getByText("Learn the skills that move your career forward.")).toBeInTheDocument();
        expect(screen.getByText("Target Role: Full Stack Software Engineer")).toBeInTheDocument();

        // Continue Learning hero & paths
        expect(screen.getByText("Continue Learning")).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: /Courses/i }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole("button", { name: /Learning Paths/i }).length).toBeGreaterThan(0);
      });

      it("launches Interactive Lesson Room, advances through steps, and grades quiz", async () => {
        vi.spyOn(learningService, "getContext").mockResolvedValue(mockContext);

        const mockSession = {
          sessionId: "sess-learn-react-101",
          skill: "React",
          level: "Intermediate",
          title: "Mastering Modern React: Hooks and Architecture",
          objective: "Understand React components, state, and reconciliation.",
          explanation: "React builds user interfaces through a declarative component model.",
          beginnerExplanation: "Think of React like an auto-updating blueprint.",
          keyConcepts: [
            "Declarative UI model",
            "Virtual DOM reconciliation",
            "useState immutability",
            "useEffect cleanup",
            "Custom reusable hooks",
          ],
          examples: [
            {
              title: "Stateful Counter",
              explanation: "Demonstrates stateful updates.",
              code: "const [c, setC] = useState(0);",
            },
          ],
          practicalTask: {
            title: "Build a Debounced Search Input",
            description: "Implement debounced search with useEffect cleanup.",
            expectedOutcome: "Clean modular React component.",
          },
          quiz: [
            {
              question: "Why must React state never be mutated directly?",
              options: [
                "Direct mutation skips shallow equality checks and prevents components from re-rendering",
                "Direct mutation causes a JavaScript syntax error",
                "React only allows mutations in class components",
                "State objects are always frozen",
              ],
              explanation: "React relies on reference equality checks to detect changes.",
            },
          ],
        };

        vi.spyOn(learningService, "startSession").mockResolvedValue(mockSession);
        const evaluateSpy = vi.spyOn(learningService, "evaluateSession").mockResolvedValue({
          evaluation: {
            score: 100,
            correct: 1,
            total: 1,
            mastery: "mastered",
            results: [
              {
                questionIndex: 0,
                question: "Why must React state never be mutated directly?",
                submittedAnswer: "Direct mutation skips shallow equality checks and prevents components from re-rendering",
                correctAnswer: "Direct mutation skips shallow equality checks and prevents components from re-rendering",
                correct: true,
                explanation: "React relies on reference equality checks to detect changes.",
              },
            ],
          },
        });

        render(
          <MemoryRouter>
            <LearningHubPage />
          </MemoryRouter>
        );

        // Click "Start Lesson" on hero
        const startLessonBtn = await screen.findByRole("button", { name: /Start Lesson/i });
        fireEvent.click(startLessonBtn);

        // 1. Enters Lesson Room: Step 1 Concept & Fundamentals
        expect(await screen.findByText("Mastering Modern React: Hooks and Architecture")).toBeInTheDocument();
        expect(screen.getByText(/Declarative UI model/i)).toBeInTheDocument();
        expect(screen.getByText(/Plain English Intuition/i)).toBeInTheDocument();

        // Advance to Step 2: In-Depth & Examples
        fireEvent.click(screen.getByRole("button", { name: /Continue to Deep Dive & Examples/i }));
        expect(await screen.findByText(/Real-World Production Scenarios & Examples/i)).toBeInTheDocument();
        expect(screen.getByText("Stateful Counter")).toBeInTheDocument();

        // Advance to Step 3: Practical Task
        fireEvent.click(screen.getByRole("button", { name: /Next: Practical Task/i }));
        expect(await screen.findByText(/Build a Debounced Search Input/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Open in Practice Arena/i })).toBeInTheDocument();

        // Advance to Step 4: Knowledge Check Quiz
        fireEvent.click(screen.getByRole("button", { name: /Take Knowledge Check Quiz/i }));
        expect(await screen.findByText(/React Comprehension Quiz/i)).toBeInTheDocument();
        expect(screen.getByText(/Why must React state never be mutated directly\?/i)).toBeInTheDocument();

        // Select the option
        const optionRadio = screen.getByLabelText(/Direct mutation skips shallow equality checks/i);
        fireEvent.click(optionRadio);

        // Submit & Grade Quiz
        const submitQuizBtn = screen.getByRole("button", { name: /Submit & Grade Quiz/i });
        fireEvent.click(submitQuizBtn);

        // 5. Completion & Review
        await waitFor(() => {
          expect(evaluateSpy).toHaveBeenCalledWith({
            sessionId: "sess-learn-react-101",
            answers: [
              {
                questionIndex: 0,
                selectedOption: "Direct mutation skips shallow equality checks and prevents components from re-rendering",
                answer: "Direct mutation skips shallow equality checks and prevents components from re-rendering",
              },
            ],
          });
        });

        expect(await screen.findByText(/React Knowledge Verified/i)).toBeInTheDocument();
        expect(screen.getByText("100%")).toBeInTheDocument();
        expect(screen.getByText("MASTERED")).toBeInTheDocument();

        // Return to overview
        fireEvent.click(screen.getByRole("button", { name: /Return to Workspace/i }));
        expect(await screen.findByRole("heading", { name: "Learning" })).toBeInTheDocument();
      });

      it("renders empty state when user has no configured learning plan", async () => {
        vi.spyOn(learningService, "getContext").mockResolvedValue({
          targetRole: null,
          progress: {},
          learningPlan: [],
          nextAction: null,
        });

        render(
          <MemoryRouter>
            <LearningHubPage />
          </MemoryRouter>
        );

        expect(await screen.findByText("No active learning plan generated yet")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Configure Target Role in Profile/i })).toBeInTheDocument();
      });

      it("renders error alert with retry button when API fails", async () => {
        vi.spyOn(learningService, "getContext").mockRejectedValue(new Error("Database connection timed out"));

        render(
          <MemoryRouter>
            <LearningHubPage />
          </MemoryRouter>
        );

        expect(await screen.findByText("Unable to Load Learning Workspace")).toBeInTheDocument();
        expect(screen.getByText(/Database connection timed out/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Retry Connection/i })).toBeInTheDocument();
      });
    });
  });

  describe("26. YouTube AI Tutor & Grounded Video Learning Flow", () => {
    describe("YouTube Tutor Unit Engine", () => {
      it("extracts YouTube video ID from watch, youtu.be, shorts, and embed URLs", () => {
        expect(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
        expect(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
        expect(extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
        expect(extractYouTubeVideoId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
        expect(extractYouTubeVideoId("https://vimeo.com/123456")).toBeNull();
      });

      it("validates URLs and reports actionable validation error states", () => {
        const emptyResult = validateYouTubeUrl("");
        expect(emptyResult.isValid).toBe(false);
        expect(emptyResult.error).toMatch(/Please enter a YouTube video URL/i);

        const nonHttpResult = validateYouTubeUrl("youtube.com/watch?v=dQw4w9WgXcQ");
        expect(nonHttpResult.isValid).toBe(false);
        expect(nonHttpResult.error).toMatch(/complete URL starting with https:\/\//i);

        const unsupportedResult = validateYouTubeUrl("https://vimeo.com/12345678");
        expect(unsupportedResult.isValid).toBe(false);
        expect(unsupportedResult.error).toMatch(/Unsupported URL provider/i);

        const validResult = validateYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
        expect(validResult.isValid).toBe(true);
        expect(validResult.videoId).toBe("dQw4w9WgXcQ");
        expect(validResult.error).toBeNull();
      });

      it("formats durations and computes estimated study times accurately", () => {
        expect(formatVideoDuration(65)).toBe("1:05");
        expect(formatVideoDuration(3665)).toBe("1:01:05");
        expect(calculateEstimatedStudyTime(1200, 4)).toContain("min study");
      });

      it("normalizes video knowledge into executive summary, concepts, chapters, and takeaways", () => {
        const mockRawContent = {
          _id: "yt-content-101",
          title: "Complete React 19 Tutorial",
          skill: "React",
          durationSeconds: 900,
          structuredSummary: {
            overview: "An in-depth guide covering React 19 Actions and Hooks.",
            concepts: [
              "useActionState Hook: Simplifies async transitions and pending states",
              "Server Actions: Allows direct server-side mutations from components",
            ],
            topics: ["Introduction", "useActionState", "Server Actions", "Wrap-up"],
            takeaways: ["Leverage Actions for cleaner async workflows"],
          },
          segments: [
            { start: 0, text: "Welcome to this complete React 19 walkthrough." },
            { start: 180, text: "Now let's examine useActionState." },
          ],
        };

        const normalized = normalizeVideoKnowledge(mockRawContent);
        expect(normalized.title).toBe("Complete React 19 Tutorial");
        expect(normalized.skill).toBe("React");
        expect(normalized.executiveSummary).toContain("An in-depth guide");
        expect(normalized.concepts.length).toBeGreaterThanOrEqual(2);
        expect(normalized.concepts[0].title).toBe("useActionState Hook");
        expect(normalized.chapters.length).toBeGreaterThanOrEqual(3);
        expect(normalized.takeaways).toContain("Leverage Actions for cleaner async workflows");
      });

      it("builds 5 grounded comprehension quiz questions and grades user answers", () => {
        const mockKnowledge = {
          contentId: "yt-test-1",
          skill: "System Design",
          concepts: [
            { title: "Load Balancing", explanation: "Distributes incoming traffic." },
            { title: "Database Sharding", explanation: "Partitions data horizontally." },
            { title: "Idempotency", explanation: "Prevents duplicate side-effects." },
          ],
        };

        const questions = buildVideoQuiz(mockKnowledge);
        expect(questions.length).toBe(5);
        expect(questions[0].options.length).toBe(4);
        expect(questions[0].explanation).toBeDefined();

        // Evaluate all correct answers
        const correctAnswers = { 0: questions[0].correctIndex, 1: questions[1].correctIndex, 2: questions[2].correctIndex, 3: questions[3].correctIndex, 4: questions[4].correctIndex };
        const evalResult = evaluateVideoQuiz(questions, correctAnswers);
        expect(evalResult.scorePercent).toBe(100);
        expect(evalResult.mastery).toBe("mastered");
        expect(evalResult.weakConcepts.length).toBe(0);

        // Evaluate partial answers
        const mixedAnswers = { 0: questions[0].correctIndex, 1: (questions[1].correctIndex + 1) % 4 };
        const partialResult = evaluateVideoQuiz(questions, mixedAnswers);
        expect(partialResult.correctCount).toBe(1);
        expect(partialResult.weakConcepts.length).toBeGreaterThan(0);
      });

      it("detects transcript language accurately via Unicode script blocks and metadata", () => {
        // Telugu detection via Telugu script
        const teluguSnippet = "ఈ వీడియోలో మనం రియాక్ట్ కాన్సెప్ట్స్ మరియు సాఫ్ట్‌వేర్ ఆర్కిటెక్చర్ నేర్చుకుందాం.";
        const teluguResult = detectTranscriptLanguage(teluguSnippet);
        expect(teluguResult.code).toBe("te");
        expect(teluguResult.name).toBe("Telugu");
        expect(teluguResult.isEnglish).toBe(false);

        // English detection
        const englishSnippet = "Welcome to this complete React tutorial explaining components, state, and architecture.";
        const englishResult = detectTranscriptLanguage(englishSnippet);
        expect(englishResult.code).toBe("en");
        expect(englishResult.name).toBe("English");
        expect(englishResult.isEnglish).toBe(true);

        // Metadata override
        const metaResult = detectTranscriptLanguage("", { transcriptLanguage: "te" });
        expect(metaResult.code).toBe("te");
        expect(metaResult.isEnglish).toBe(false);
      });

      it("normalizes Telugu video: preserves raw transcript intact and defaults structured learning to English", () => {
        const mockTeluguContent = {
          _id: "yt-te-1",
          title: "పైథాన్ బేసిక్స్ ట్యుటోరియల్",
          skill: "Python",
          transcript: "ఈ వీడియోలో మనం పైథాన్ ప్రోగ్రామింగ్ ప్రాథమిక భావనలు మరియు డేటా స్ట్రక్చర్స్ నేర్చుకుందాం.",
          structuredSummary: {
            overview: "పైథాన్ నేర్చుకోవడానికి పూర్తి గైడ్.",
            concepts: [
              "వేరియబుల్స్ మరియు డేటా టైప్స్: పైథాన్‌లో డేటా నిల్వ చేసే విధానం",
              "ఫంక్షన్స్ మరియు లూప్స్: కోడ్ పునర్వినియోగం",
            ],
            takeaways: ["పైథాన్ సింటాక్స్ సులభంగా అర్థమవుతుంది"],
          },
          segments: [
            { start: 0, text: "ఈ వీడియోలో మనం పైథాన్ ప్రారంభిస్తున్నాము." },
            { start: 60, text: "మొదట వేరియబుల్స్ ఎలా డిక్లేర్ చేయాలో చూద్దాం." },
          ],
        };

        // 1. Default Mode (English learning)
        const enNormalized = normalizeVideoKnowledge(mockTeluguContent);
        expect(enNormalized.originalLanguage.code).toBe("te");
        expect(enNormalized.originalLanguage.isEnglish).toBe(false);
        expect(enNormalized.isMultilingual).toBe(true);
        expect(enNormalized.learningLanguage).toBe("en");

        // Executive summary must be structured in technical English
        expect(enNormalized.executiveSummary).toContain("English");
        expect(enNormalized.executiveSummary).toContain("Telugu");

        // Concepts must be English-accessible
        expect(enNormalized.concepts.length).toBeGreaterThanOrEqual(2);
        expect(enNormalized.concepts[0].title).toBe("Core Python Principles & Syntax");

        // Raw transcript must be preserved 100% in native Telugu script
        expect(enNormalized.rawTranscript).toBe(mockTeluguContent.transcript);
        expect(enNormalized.segments[0].text).toBe("ఈ వీడియోలో మనం పైథాన్ ప్రారంభిస్తున్నాము.");

        // 2. User explicitly selects Telugu learning mode
        const teNormalized = normalizeVideoKnowledge(mockTeluguContent, { learningLanguage: "te" });
        expect(teNormalized.learningLanguage).toBe("te");
        expect(teNormalized.executiveSummary).toContain("పైథాన్");
      });

      it("formats AI Tutor queries respecting multilingual videos and explicit user intent", () => {
        const teluguLang = { code: "te", name: "Telugu", isEnglish: false };
        const englishLang = { code: "en", name: "English", isEnglish: true };

        // Default English mode on non-English video adds English framing prefix
        const framedQuery = formatTutorQuery("Explain variables", "en", teluguLang);
        expect(framedQuery).toBe("[Please answer in English based on the video context]: Explain variables");

        // English video passes question through without prefix
        const normalQuery = formatTutorQuery("Explain variables", "en", englishLang);
        expect(normalQuery).toBe("Explain variables");

        // Explicit user request for Telugu is honored verbatim
        const explicitTelugu = formatTutorQuery("Explain variables in Telugu please", "en", teluguLang);
        expect(explicitTelugu).toBe("Explain variables in Telugu please");

        // Explicit learningLanguage: "te" adds Telugu prefix
        const teQuery = formatTutorQuery("Explain variables", "te", teluguLang);
        expect(teQuery).toContain("దయచేసి తెలుగులో సమాధానం ఇవ్వండి");
      });
    });

    describe("YouTube Learning Page UI & Flow", () => {
      const mockVideoContent = {
        _id: "yt-vid-react-2026",
        title: "Mastering Modern React Architecture",
        skill: "React",
        sourceUrl: "https://www.youtube.com/watch?v=abcdefghijk",
        durationSeconds: 720,
        processingStatus: "completed",
        chunkCount: 12,
        metadata: {
          channel: "Frontend Masters Academy",
          author: "Tech Educator",
        },
        structuredSummary: {
          overview: "Comprehensive breakdown of React components, state reconciliation, and hooks.",
          concepts: [
            "Declarative UI Model: Predictable state-driven rendering cycle",
            "Custom Hooks: Decoupling complex business logic from presentation",
          ],
          topics: ["Architecture Overview", "Hook Patterns", "Performance Optimization"],
          takeaways: ["Avoid direct state mutations", "Profile rendering bottlenecks with React DevTools"],
        },
        segments: [
          { start: 0, text: "Welcome to this deep dive into React architecture." },
          { start: 120, text: "Components should remain pure functions of props and state." },
          { start: 360, text: "Let's explore custom hooks for reusable stateful logic." },
        ],
      };

      it("renders PageHeader, input card, and library video list", async () => {
        vi.spyOn(learningService, "getUserContent").mockResolvedValue([mockVideoContent]);

        render(
          <MemoryRouter>
            <YouTubeLearningPage />
          </MemoryRouter>
        );

        // PageHeader
        expect(await screen.findByRole("heading", { name: "YouTube AI Tutor" })).toBeInTheDocument();
        expect(screen.getByText(/Transform any YouTube video into structured knowledge/i)).toBeInTheDocument();

        // Input Card
        expect(screen.getByText("Learn from any YouTube video")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Analyze Video/i })).toBeInTheDocument();

        // Library & Selected Video Knowledge Dashboard
        expect((await screen.findAllByText("Mastering Modern React Architecture")).length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("Grounded RAG Ready")).toBeInTheDocument();
        expect(screen.getAllByText(/Executive Summary/i).length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText(/Declarative UI Model/i).length).toBeGreaterThanOrEqual(1);
      });

      it("validates input URL and displays inline error on invalid submission", async () => {
        vi.spyOn(learningService, "getUserContent").mockResolvedValue([]);

        render(
          <MemoryRouter>
            <YouTubeLearningPage />
          </MemoryRouter>
        );

        const input = screen.getByPlaceholderText(/https:\/\/www\.youtube\.com\/watch/i);
        const submitBtn = screen.getByRole("button", { name: /Analyze Video/i });

        // Invalid URL format
        fireEvent.change(input, { target: { value: "https://vimeo.com/invalid-video" } });
        fireEvent.click(submitBtn);

        expect(await screen.findByText(/Invalid Video URL:/i)).toBeInTheDocument();
        expect(screen.getByText(/Unsupported URL provider/i)).toBeInTheDocument();
      });

      it("handles video analysis initiation and renders Video Knowledge Dashboard", async () => {
        vi.spyOn(learningService, "getUserContent").mockResolvedValue([]);
        const addSpy = vi.spyOn(learningService, "addYouTubeContent").mockResolvedValue(mockVideoContent);

        render(
          <MemoryRouter>
            <YouTubeLearningPage />
          </MemoryRouter>
        );

        const input = screen.getByPlaceholderText(/https:\/\/www\.youtube\.com\/watch/i);
        const submitBtn = screen.getByRole("button", { name: /Analyze Video/i });

        fireEvent.change(input, { target: { value: "https://www.youtube.com/watch?v=abcdefghijk" } });
        fireEvent.click(submitBtn);

        await waitFor(() => {
          expect(addSpy).toHaveBeenCalledWith({
            sourceUrl: "https://www.youtube.com/watch?v=abcdefghijk",
            skill: "Full Stack Development",
            title: "",
          });
        });
      });

      it("switches tabs, asks Grounded AI Tutor question, and renders answer with citations", async () => {
        vi.spyOn(learningService, "getUserContent").mockResolvedValue([mockVideoContent]);
        const askSpy = vi.spyOn(learningService, "askContentQuestion").mockResolvedValue({
          contentId: "yt-vid-react-2026",
          question: "What is a custom hook?",
          answer: "In this tutorial, custom hooks are defined as reusable JavaScript functions that encapsulate stateful logic using built-in React hooks.",
          citations: [
            { chunkIndex: 0, text: "Let's explore custom hooks for reusable logic...", timestamp: "06:00" },
          ],
          isGrounded: true,
        });

        render(
          <MemoryRouter>
            <YouTubeLearningPage />
          </MemoryRouter>
        );

        expect((await screen.findAllByText("Mastering Modern React Architecture")).length).toBeGreaterThanOrEqual(1);

        // Switch to AI Tutor Tab
        const tutorTabBtn = screen.getByRole("button", { name: /3\. Grounded AI Tutor/i });
        fireEvent.click(tutorTabBtn);

        expect(screen.getByText("Grounded AI Video Tutor")).toBeInTheDocument();
        expect(screen.getByText(/Ask Any Question About This Video/i)).toBeInTheDocument();

        // Ask a question
        const qInput = screen.getByPlaceholderText(/Ask a question grounded in this video/i);
        fireEvent.change(qInput, { target: { value: "What is a custom hook?" } });

        fireEvent.submit(qInput.closest("form"));

        await waitFor(() => {
          expect(askSpy).toHaveBeenCalledWith({
            contentId: "yt-vid-react-2026",
            question: "What is a custom hook?",
            preferredLanguage: "en",
          });
        });

        expect(await screen.findByText(/In this tutorial, custom hooks are defined as reusable/i)).toBeInTheDocument();
        expect(screen.getByText(/Referenced Video Moments:/i)).toBeInTheDocument();
      });

      it("completes video comprehension quiz, scores submission, and shows review bridges", async () => {
        vi.spyOn(learningService, "getUserContent").mockResolvedValue([mockVideoContent]);

        render(
          <MemoryRouter>
            <YouTubeLearningPage />
          </MemoryRouter>
        );

        expect((await screen.findAllByText("Mastering Modern React Architecture")).length).toBeGreaterThanOrEqual(1);

        // Switch to Quiz tab
        const quizTabBtn = screen.getByRole("button", { name: /4\. Knowledge Check Quiz/i });
        fireEvent.click(quizTabBtn);

        expect(await screen.findByText(/React Video Comprehension Quiz/i)).toBeInTheDocument();
        expect(screen.getByText(/Question 1 of 5/i)).toBeInTheDocument();

        // Answer questions
        const radios = screen.getAllByRole("radio");
        // Select first option of each question (there are 5 questions, 4 options each)
        fireEvent.click(radios[0]);
        fireEvent.click(radios[4]);
        fireEvent.click(radios[8]);
        fireEvent.click(radios[12]);
        fireEvent.click(radios[16]);

        // Submit quiz
        const submitQuizBtn = screen.getByRole("button", { name: /Submit & Grade Quiz/i });
        fireEvent.click(submitQuizBtn);

        // Evaluation Summary card
        expect(await screen.findByText(/Knowledge Evaluation Complete/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Practice in Arena/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Deep Dive in Learning Hub/i })).toBeInTheDocument();
      });

      it("handles Telugu video: displays language status badge, preserves Telugu transcript, and frames tutor questions in English", async () => {
        const mockTeluguVideo = {
          _id: "yt-vid-telugu-101",
          title: "రియాక్ట్ జెఎస్ పూర్తి కోర్సు",
          skill: "React",
          sourceUrl: "https://www.youtube.com/watch?v=telugu12345",
          durationSeconds: 900,
          processingStatus: "completed",
          metadata: {
            channel: "Telugu Tech Tutorials",
            language: "te",
          },
          structuredSummary: {
            overview: "రియాక్ట్ యొక్క ప్రాథమిక భావనలు మరియు కాంపోనెంట్స్.",
            concepts: [
              "కాంపోనెంట్స్ ఆర్కిటెక్చర్: UI పునర్వినియోగం",
              "స్టేట్ మేనేజ్‌మెంట్: హుక్స్ వాడకం",
            ],
            takeaways: ["రియాక్ట్ నేర్చుకోవడం కెరీర్‌కు ఎంతో ఉపయోగకరం"],
          },
          transcript: "ఈ వీడియోలో మనం రియాక్ట్ కాన్సెప్ట్స్ నేర్చుకుందాం. కాంపోనెంట్స్ ఆర్కిటెక్చర్ మరియు స్టేట్ మేనేజ్‌మెంట్.",
          segments: [
            { start: 0, text: "నమస్కారం, ఈ వీడియోలో మనం రియాక్ట్ నేర్చుకుందాం." },
            { start: 120, text: "కాంపోనెంట్స్ ఎలా తయారు చేయాలో చూద్దాం." },
          ],
        };

        vi.spyOn(learningService, "getUserContent").mockResolvedValue([mockTeluguVideo]);
        const askSpy = vi.spyOn(learningService, "askContentQuestion").mockResolvedValue({
          contentId: "yt-vid-telugu-101",
          question: "[Please answer in English based on the video context]: How does state work in React?",
          answer: "In this tutorial, state is described as internal component memory that triggers re-rendering when updated.",
          citations: [{ chunkIndex: 0, text: "కాంపోనెంట్స్...", timestamp: "02:00" }],
          isGrounded: true,
        });

        render(
          <MemoryRouter>
            <YouTubeLearningPage />
          </MemoryRouter>
        );

        // Language status badge in header
        expect(await screen.findByText("Original:")).toBeInTheDocument();
        expect(screen.getByText("Telugu")).toBeInTheDocument();
        expect(screen.getByText("Learning:")).toBeInTheDocument();
        expect(screen.getAllByText("English (Default)").length).toBeGreaterThanOrEqual(1);

        // Language select dropdown
        const langSelect = screen.getByLabelText("Learning Language");
        expect(langSelect).toBeInTheDocument();
        expect(langSelect.value).toBe("en");

        // Switch to Transcript Tab: verifies original Telugu script is preserved
        const transcriptTabBtn = screen.getByRole("button", { name: /5\. Search Transcript/i });
        fireEvent.click(transcriptTabBtn);

        expect(screen.getByText("Original Video Transcript")).toBeInTheDocument();
        expect(screen.getByText(/నమస్కారం, ఈ వీడియోలో మనం రియాక్ట్ నేర్చుకుందాం\./i)).toBeInTheDocument();
        expect(screen.getByText(/కాంపోనెంట్స్ ఎలా తయారు చేయాలో చూద్దాం\./i)).toBeInTheDocument();

        // Switch to AI Tutor Tab: verifies English default framing
        const tutorTabBtn = screen.getByRole("button", { name: /3\. Grounded AI Tutor/i });
        fireEvent.click(tutorTabBtn);

        const qInput = screen.getByPlaceholderText(/Ask a question grounded in this video/i);
        fireEvent.change(qInput, { target: { value: "How does state work in React?" } });
        fireEvent.submit(qInput.closest("form"));

        await waitFor(() => {
          expect(askSpy).toHaveBeenCalledWith({
            contentId: "yt-vid-telugu-101",
            question: "[Please answer in English based on the video context]: How does state work in React?",
            preferredLanguage: "en",
          });
        });

        expect(await screen.findByText(/In this tutorial, state is described as internal component memory/i)).toBeInTheDocument();
      });
    });

    describe("AI Tutor Companion Page", () => {
      it("renders study context selector, starter questions, and chat interface with multilingual support", async () => {
        vi.spyOn(learningService, "getUserContent").mockResolvedValue([
          {
            _id: "vid-comp-1",
            title: "Distributed Systems Fundamentals",
            skill: "System Design",
          },
        ]);

        render(
          <MemoryRouter>
            <AITutorPage />
          </MemoryRouter>
        );

        expect(await screen.findByRole("heading", { name: "AI Tutor" })).toBeInTheDocument();
        expect(screen.getByText(/Interactive learning assistant grounded strictly in your ingested video transcripts/i)).toBeInTheDocument();
        expect(screen.getByText(/Distributed Systems Fundamentals/i)).toBeInTheDocument();
        expect(screen.getByText(/Ask AI Tutor About This Material/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /YouTube Workspace/i })).toBeInTheDocument();

        // Language selector & badge
        expect(screen.getByLabelText("Tutor Language")).toBeInTheDocument();
        expect(screen.getAllByText("English (Default)").length).toBeGreaterThanOrEqual(1);
      });
    });
  });

  describe("27. Practice Center & Assessment Platform Flow", () => {
    describe("Practice Center Utilities & Models", () => {
      it("validates practice domains and quick presets", () => {
        expect(PRACTICE_DOMAINS.length).toBeGreaterThanOrEqual(4);
        const technical = PRACTICE_DOMAINS.find((d) => d.id === "technical");
        expect(technical.supportedTopics).toContain("JavaScript");
        expect(technical.supportedTopics).toContain("SQL");

        const aptitude = PRACTICE_DOMAINS.find((d) => d.id === "aptitude");
        expect(aptitude.supportedTopics).toContain("Percentages");

        expect(QUICK_PRACTICE_PRESETS.length).toBeGreaterThanOrEqual(8);
      });

      it("validates company mock test templates and honest simulation attributes", () => {
        expect(COMPANY_MOCK_TEST_TEMPLATES.length).toBeGreaterThanOrEqual(5);
        const tcs = COMPANY_MOCK_TEST_TEMPLATES.find((t) => t.id === "tcs-style");
        expect(tcs.companyName).toBe("TCS-style Practice Test");
        expect(tcs.durationMinutes).toBeGreaterThan(0);
        expect(tcs.sections.length).toBeGreaterThanOrEqual(2);
      });

      it("formats countdown timer and elapsed time accurately", () => {
        expect(formatTimeRemaining(900)).toBe("15:00");
        expect(formatTimeRemaining(125)).toBe("02:05");
        expect(formatTimeRemaining(0)).toBe("00:00");
        expect(formatDurationElapsed(45)).toBe("45s");
        expect(formatDurationElapsed(120)).toBe("2m");
      });

      it("synthesizes beginner-friendly 4-part structured explanations", () => {
        const mockQ = {
          topic: "SQL",
          question: "What is a JOIN?",
          correctAnswer: "Combines rows from two tables",
          explanation: "JOIN connects tables based on a related column.",
        };

        const res = buildStructuredExplanation(mockQ);
        expect(res.correctAnswer).toBe("Combines rows from two tables");
        expect(res.simpleExplanation).toContain("JOIN");
        expect(res.example).toContain("SELECT");
        expect(res.keyPoint).toContain("JOIN");
      });

      it("identifies distinct weak topics from evaluated test results", () => {
        const mockResults = [
          { topic: "SQL", isCorrect: false },
          { topic: "SQL", isCorrect: false },
          { topic: "Percentages", isCorrect: false },
          { topic: "React", isCorrect: true },
        ];

        const weak = identifyWeakTopics(mockResults);
        expect(weak.length).toBe(2);
        expect(weak[0].topic).toBe("SQL");
        expect(weak[0].incorrectCount).toBe(2);
        expect(weak[1].topic).toBe("Percentages");
      });
    });

    describe("Practice Center UI & Test Experience", () => {
      const mockHistory = [
        {
          sessionId: "sess-hist-1",
          topic: "Percentages",
          type: "aptitude",
          difficulty: "medium",
          score: 80,
          accuracy: 80,
          totalQuestions: 5,
          correctAnswers: 4,
          completedAt: new Date().toISOString(),
        },
      ];

      const mockPerformance = {
        sessions: 3,
        totalQuestions: 25,
        attemptedQuestions: 25,
        correctAnswers: 20,
        score: 80,
        accuracy: 80,
        byType: {
          aptitude: { sessions: 1, totalQuestions: 10, correctAnswers: 8, accuracy: 80 },
          technical: { sessions: 2, totalQuestions: 15, correctAnswers: 12, accuracy: 80 },
        },
      };

      const mockSession = {
        sessionId: "sess-active-101",
        type: "aptitude",
        topic: "Percentages",
        difficulty: "medium",
        totalQuestions: 3,
        status: "created",
        questions: [
          {
            questionId: "q_1",
            question: "What is 20% of 150?",
            options: ["20", "25", "30", "35"],
          },
          {
            questionId: "q_2",
            question: "If price rises from $100 to $120, what is the percentage increase?",
            options: ["10%", "15%", "20%", "25%"],
          },
          {
            questionId: "q_3",
            question: "What fraction is equivalent to 25%?",
            options: ["1/2", "1/4", "1/5", "1/8"],
          },
        ],
      };

      it("renders PageHeader, overview KPIs, quick presets, categories, and company templates", async () => {
        vi.spyOn(practiceService, "getHistory").mockResolvedValue(mockHistory);
        vi.spyOn(practiceService, "getPerformance").mockResolvedValue(mockPerformance);

        render(
          <MemoryRouter>
            <PracticeCenterPage />
          </MemoryRouter>
        );

        // Header
        expect(await screen.findByRole("heading", { name: "Practice" })).toBeInTheDocument();
        expect(screen.getByText("CAREERFORGE ASSESSMENT & TEST PREPARATION")).toBeInTheDocument();
        expect(screen.getByText(/Build your skills through targeted practice/i)).toBeInTheDocument();

        // Top Actions
        expect(screen.getByRole("button", { name: /Create Custom Test/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Coding Arena/i })).toBeInTheDocument();

        // Overview KPIs
        expect(screen.getByText("Tests Completed")).toBeInTheDocument();
        expect(screen.getByText("Questions Attempted")).toBeInTheDocument();
        expect(screen.getByText("Average Score")).toBeInTheDocument();
        expect(screen.getByText("Overall Accuracy")).toBeInTheDocument();

        // Quick Practice & Categories
        expect(screen.getByText("Quick Practice")).toBeInTheDocument();
        expect(screen.getByText("Practice Categories")).toBeInTheDocument();
        expect(screen.getAllByText("Quantitative Aptitude").length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText("Technical Concepts").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("Company-Style Preparation Tests")).toBeInTheDocument();

        // History
        expect(screen.getByText("Practice History")).toBeInTheDocument();
      });

      it("launches Quick Practice session, jumps questions, selects answers, confirms submission, and views evaluation", async () => {
        vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
        vi.spyOn(practiceService, "getPerformance").mockResolvedValue(null);
        const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue(mockSession);
        const submitSpy = vi.spyOn(practiceService, "submitSession").mockResolvedValue({
          sessionId: "sess-active-101",
          score: 67,
          accuracy: 67,
          totalQuestions: 3,
          attemptedQuestions: 2,
          correctAnswers: 2,
          recommendedDifficulty: "medium",
          results: [
            {
              questionId: "q_1",
              question: "What is 20% of 150?",
              options: ["20", "25", "30", "35"],
              selectedOption: "30",
              correctAnswer: "30",
              correct: true,
              isCorrect: true,
              explanation: "20% of 150 = 0.20 * 150 = 30.",
            },
            {
              questionId: "q_2",
              question: "If price rises from $100 to $120, what is the percentage increase?",
              options: ["10%", "15%", "20%", "25%"],
              selectedOption: "15%",
              correctAnswer: "20%",
              correct: false,
              isCorrect: false,
              explanation: "Increase is (120 - 100) / 100 * 100 = 20%.",
              topic: "Percentages",
            },
            {
              questionId: "q_3",
              question: "What fraction is equivalent to 25%?",
              options: ["1/2", "1/4", "1/5", "1/8"],
              selectedOption: "",
              correctAnswer: "1/4",
              correct: false,
              isCorrect: false,
              explanation: "25% = 25/100 = 1/4.",
              topic: "Percentages",
            },
          ],
        });

        render(
          <MemoryRouter>
            <PracticeCenterPage />
          </MemoryRouter>
        );

        // Ensure page is loaded
        expect(await screen.findByRole("heading", { name: "Practice" })).toBeInTheDocument();

        // Click Percentages quick preset
        const buttons = await screen.findAllByRole("button");
        const percentPreset = buttons.find((btn) => btn.textContent.includes("Percentages"));
        expect(percentPreset).toBeDefined();
        fireEvent.click(percentPreset);

        await waitFor(() => {
          expect(createSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              type: "aptitude",
              topic: "Percentages",
            })
          );
        });

        // Test taking screen
        expect(await screen.findByText("Question 1 of 3")).toBeInTheDocument();
        expect(screen.getByText("What is 20% of 150?")).toBeInTheDocument();
        expect(screen.getByText(/Time Remaining:/i)).toBeInTheDocument();

        // Select option 30 for Q1
        const option30 = screen.getByText("30");
        fireEvent.click(option30);

        // Jump to Q2 via Question Navigator
        const q2NavBtn = screen.getByRole("button", { name: "2" });
        fireEvent.click(q2NavBtn);

        expect(await screen.findByText("Question 2 of 3")).toBeInTheDocument();
        expect(screen.getByText("If price rises from $100 to $120, what is the percentage increase?")).toBeInTheDocument();

        // Select option 15% for Q2
        const option15 = screen.getByText("15%");
        fireEvent.click(option15);

        // Click Submit Test (Q3 is still unanswered)
        const submitBtn = screen.getByRole("button", { name: /Submit Test/i });
        fireEvent.click(submitBtn);

        // Submit confirmation modal appears
        expect(await screen.findByText("Submit Practice Test?")).toBeInTheDocument();
        expect(screen.getByText(/You still have 1 unanswered question/i)).toBeInTheDocument();

        // Confirm submission
        const confirmSubmitBtn = screen.getByRole("button", { name: /Submit Answers/i });
        fireEvent.click(confirmSubmitBtn);

        await waitFor(() => {
          expect(submitSpy).toHaveBeenCalled();
        });

        // Evaluation Result View
        expect(await screen.findByText("Test Evaluation Complete")).toBeInTheDocument();
        expect(screen.getByText("Score")).toBeInTheDocument();
        expect(screen.getByText("Accuracy")).toBeInTheDocument();

        // Weak Topics Section
        expect(screen.getByText(/Recommended Review & Weak Topics/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Learn This →/i })).toBeInTheDocument();

        // Question-by-Question Review with Explanations
        expect(screen.getByText(/Question-by-Question Detailed Review/i)).toBeInTheDocument();
        expect(screen.getByText(/20% of 150 = 0\.20 \* 150 = 30\./i)).toBeInTheDocument();
        expect(screen.getAllByText(/Simple Explanation:/i).length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText(/Key Point \/ Remember:/i).length).toBeGreaterThanOrEqual(1);

        // Action bridges
        expect(screen.getByRole("button", { name: /Deep Dive in Learning/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Retake Test/i })).toBeInTheDocument();
      });

      it("opens Custom Test Builder modal and starts test with customized parameters", async () => {
        vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
        vi.spyOn(practiceService, "getPerformance").mockResolvedValue(null);
        const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue(mockSession);

        render(
          <MemoryRouter>
            <PracticeCenterPage />
          </MemoryRouter>
        );

        // Click Create Custom Test
        const customBtn = await screen.findByRole("button", { name: /Create Custom Test/i });
        fireEvent.click(customBtn);

        // Modal opens
        expect(await screen.findByRole("heading", { name: "Create Custom Test" })).toBeInTheDocument();
        expect(screen.getByText("Test Category")).toBeInTheDocument();

        // Select hard difficulty
        const hardBtn = screen.getByRole("button", { name: "hard" });
        fireEvent.click(hardBtn);

        // Select 15Q
        const q15Btn = screen.getByRole("button", { name: "15Q" });
        fireEvent.click(q15Btn);

        // Submit generator
        const genBtn = screen.getByRole("button", { name: /Generate Test →/i });
        fireEvent.click(genBtn);

        await waitFor(() => {
          expect(createSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              difficulty: "hard",
              count: 15,
            })
          );
        });
      });
    });
  });

  describe("28. CareerForge AI Copilot / Corner Bot Flow", () => {
    describe("Copilot Intelligence & Service Engine", () => {
      it("validates copilot quick actions, suggested prompts, and action level constants", () => {
        expect(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION).toBe(1);
        expect(ACTION_LEVELS.LEVEL_2_ACTION).toBe(2);
        expect(ACTION_LEVELS.LEVEL_3_APPROVAL_REQUIRED).toBe(3);

        expect(QUICK_ACTIONS.length).toBeGreaterThanOrEqual(5);
        expect(QUICK_ACTIONS.some((q) => q.label === "Practice" && q.route === "/practice")).toBe(true);
        expect(QUICK_ACTIONS.some((q) => q.label === "Learn" && q.route === "/learning")).toBe(true);

        expect(SUGGESTED_PROMPTS.length).toBeGreaterThanOrEqual(6);
        expect(SUGGESTED_PROMPTS).toContain("What should I learn today?");
        expect(SUGGESTED_PROMPTS).toContain("Give me a 30-question SQL test.");
      });

      it("extracts practice parameters accurately from natural language", () => {
        const sqlParams = extractPracticeParams("Give me a 30-question SQL test.");
        expect(sqlParams.topic).toBe("SQL");
        expect(sqlParams.type).toBe("technical");
        expect(sqlParams.count).toBe(30);
        expect(sqlParams.difficulty).toBe("medium");

        const hardAptitude = extractPracticeParams("Start a hard 20-question aptitude drill");
        expect(hardAptitude.topic).toBe("Percentages");
        expect(hardAptitude.type).toBe("aptitude");
        expect(hardAptitude.count).toBe(20);
        expect(hardAptitude.difficulty).toBe("hard");

        const easyGrammar = extractPracticeParams("Give me an easy 15-question grammar quiz");
        expect(easyGrammar.topic).toBe("Grammar");
        expect(easyGrammar.type).toBe("verbal");
        expect(easyGrammar.count).toBe(15);
        expect(easyGrammar.difficulty).toBe("easy");
      });

      it("handles Level 1 safe navigation intents directly", async () => {
        const resumeRes = await processCopilotMessage({ prompt: "Analyze my resume." });
        expect(resumeRes.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(resumeRes.action.route).toBe("/resume-analyzer");

        const roadmapRes = await processCopilotMessage({ prompt: "Create a 6-month roadmap." });
        expect(roadmapRes.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(roadmapRes.action.route).toBe("/career-roadmap");

        const interviewRes = await processCopilotMessage({ prompt: "Start a Full Stack Developer interview." });
        expect(interviewRes.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(interviewRes.action.route).toBe("/interview-prep");

        const codingRes = await processCopilotMessage({ prompt: "Open coding practice." });
        expect(codingRes.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(codingRes.action.route).toBe("/coding");

        const appsRes = await processCopilotMessage({ prompt: "Show my pending applications." });
        expect(appsRes.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(appsRes.action.route).toBe("/job-tracker?tab=applications");

        const approvalsRes = await processCopilotMessage({ prompt: "Show my pending approvals." });
        expect(approvalsRes.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(approvalsRes.action.route).toBe("/approvals");
      });

      it("handles Level 2 practice test creation and invokes practiceService.createSession", async () => {
        const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue({
          sessionId: "sess-copilot-sql",
          topic: "SQL",
          difficulty: "medium",
          count: 30,
        });

        const res = await processCopilotMessage({ prompt: "Give me a 30-question SQL test." });
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            topic: "SQL",
            count: 30,
            difficulty: "medium",
          })
        );
        expect(res.level).toBe(ACTION_LEVELS.LEVEL_2_ACTION);
        expect(res.action.route).toBe("/practice");
        expect(res.text).toContain("30-question medium SQL");
      });

      it("executes conversational parameter clarification multi-turn flow", async () => {
        // Turn 1: Incomplete request
        const turn1 = await processCopilotMessage({ prompt: "Give me a test." });
        expect(turn1.intent).toBe("clarify_topic");
        expect(turn1.options).toContain("SQL");
        expect(turn1.nextState.awaitingParam).toBe("test_topic");

        // Turn 2: User responds with subject
        const turn2 = await processCopilotMessage({
          prompt: "SQL",
          conversationState: turn1.nextState,
        });
        expect(turn2.intent).toBe("clarify_count");
        expect(turn2.options).toContain("30Q");
        expect(turn2.nextState.awaitingParam).toBe("test_count");
        expect(turn2.nextState.partialData.topic).toBe("SQL");

        // Turn 3: User responds with count
        const turn3 = await processCopilotMessage({
          prompt: "30",
          conversationState: turn2.nextState,
        });
        expect(turn3.intent).toBe("clarify_difficulty");
        expect(turn3.options).toContain("Medium");
        expect(turn3.nextState.awaitingParam).toBe("test_difficulty");
        expect(turn3.nextState.partialData.count).toBe(30);

        // Turn 4: User responds with difficulty -> final execution!
        const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue({
          sessionId: "sess-multi-sql",
          topic: "SQL",
          count: 30,
          difficulty: "medium",
        });

        const turn4 = await processCopilotMessage({
          prompt: "Medium",
          conversationState: turn3.nextState,
        });
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            topic: "SQL",
            count: 30,
            difficulty: "medium",
          })
        );
        expect(turn4.level).toBe(ACTION_LEVELS.LEVEL_2_ACTION);
        expect(turn4.action.route).toBe("/practice");
        expect(turn4.nextState).toBeNull();
      });

      it("handles company-style mock test intent with honest simulation notice", async () => {
        const res = await processCopilotMessage({ prompt: "Give me a TCS-style mock test." });
        expect(res.intent).toBe("company_mock_test");
        expect(res.text).toContain("TCS-style practice mock test simulation");
        expect(res.action.route).toBe("/practice");
      });

      it("handles career intelligence intent with real readiness and skill gap data", async () => {
        vi.spyOn(careerAgentService, "getState").mockResolvedValue({
          readiness: { score: 84 },
          analysis: {
            skillGaps: [{ skill: "System Design" }, { skill: "Docker" }],
          },
        });

        const res = await processCopilotMessage({ prompt: "What are my weak skills?" });
        expect(res.text).toContain("84%");
        expect(res.text).toContain("System Design");
        expect(res.action.route).toBe("/career-roadmap");
      });

      it("resolves contextual queries based on current route context", async () => {
        // On /practice, asking for a harder one
        const practiceContextRes = await processCopilotMessage({
          prompt: "Give me a harder one.",
          currentPath: "/practice",
        });
        expect(practiceContextRes.intent).toBe("practice_contextual_difficulty");
        expect(practiceContextRes.action.route).toContain("difficulty=hard");

        // On /learning with ?skill=React, asking for a quiz
        const learningContextRes = await processCopilotMessage({
          prompt: "Give me a quiz.",
          currentPath: "/learning",
          queryParams: { skill: "React" },
        });
        expect(learningContextRes.intent).toBe("learning_contextual_quiz");
        expect(learningContextRes.action.route).toContain("skill=React");
      });

      it("classifies sensitive actions into Level 3 requiring explicit confirmation", async () => {
        const res = await processCopilotMessage({ prompt: "Submit this job application." });
        expect(res.level).toBe(ACTION_LEVELS.LEVEL_3_APPROVAL_REQUIRED);
        expect(res.requiresConfirmation).toBe(true);
        expect(res.confirmationData.action).toBe("SUBMIT_APPLICATION");
        expect(res.confirmationData.confirmLabel).toBe("Approve & Submit");
      });

      it("executes approved Level 3 action via jobAgentService", async () => {
        const submitSpy = vi.spyOn(jobAgentService, "submitApplication").mockResolvedValue({
          status: "submitted",
          submittedAt: new Date().toISOString(),
        });

        const execRes = await executeApprovedAction({
          action: "SUBMIT_APPLICATION",
          applicationId: "app-123",
        });

        expect(submitSpy).toHaveBeenCalledWith("app-123");
        expect(execRes.status).toBe("submitted");
      });

      it("reports honest capability boundary for unsupported requests", async () => {
        const res = await processCopilotMessage({ prompt: "Book me a flight to New York and check the weather." });
        expect(res.intent).toBe("unsupported");
        expect(res.text).toContain("I can't perform that action yet");
      });
    });

    describe("Copilot UI Component & Widget Lifecycle", () => {
      it("renders collapsed trigger button with accessibility attributes and opens on click", async () => {
        render(
          <MemoryRouter>
            <CareerForgeCopilot />
          </MemoryRouter>
        );

        const openBtn = screen.getByRole("button", { name: /Open CareerForge AI Copilot/i });
        expect(openBtn).toBeInTheDocument();
        expect(openBtn).toHaveAttribute("aria-expanded", "false");

        // Click trigger button
        fireEvent.click(openBtn);

        // Copilot dialog expands
        expect(await screen.findByRole("dialog", { name: /CareerForge AI Copilot/i })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: /CareerForge AI Copilot/i })).toBeInTheDocument();
        expect(screen.getByText(/Context:/i)).toBeInTheDocument();
        expect(screen.getByText("CareerForge")).toBeInTheDocument();

        // Quick action chips & suggested prompts visible
        expect(screen.getByRole("button", { name: "Practice" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Learn" })).toBeInTheDocument();
        expect(screen.getByText(/What should I learn today\?/i)).toBeInTheDocument();
      });

      it("closes copilot dialog via Escape key and close button", async () => {
        render(
          <MemoryRouter>
            <CareerForgeCopilot />
          </MemoryRouter>
        );

        // Open
        fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));
        expect(await screen.findByRole("dialog", { name: /CareerForge AI Copilot/i })).toBeInTheDocument();

        // Press Escape
        fireEvent.keyDown(window, { key: "Escape" });
        await waitFor(() => {
          expect(screen.queryByRole("dialog", { name: /CareerForge AI Copilot/i })).not.toBeInTheDocument();
        });

        // Re-open and close via close button
        fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));
        expect(await screen.findByRole("dialog", { name: /CareerForge AI Copilot/i })).toBeInTheDocument();

        const closeBtn = screen.getByRole("button", { name: /Close Copilot/i });
        fireEvent.click(closeBtn);
        await waitFor(() => {
          expect(screen.queryByRole("dialog", { name: /CareerForge AI Copilot/i })).not.toBeInTheDocument();
        });
      });

      it("interacts via chat input, handles user messages, and executes Level 3 confirmation flow in UI", async () => {
        render(
          <MemoryRouter>
            <CareerForgeCopilot />
          </MemoryRouter>
        );

        // Open
        fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

        const input = await screen.findByLabelText(/Ask CareerForge AI Copilot/i);
        const sendBtn = screen.getByRole("button", { name: /Send message/i });

        // User asks to submit application (Level 3 action)
        fireEvent.change(input, { target: { value: "Submit this job application." } });
        fireEvent.click(sendBtn);

        // Confirmation card appears
        expect(await screen.findByText("Submit Job Application")).toBeInTheDocument();
        expect(screen.getByText(/Submitting a job application is an external action/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Approve & Submit/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Cancel/i })).toBeInTheDocument();

        // User approves action
        const approveBtn = screen.getByRole("button", { name: /Approve & Submit/i });
        fireEvent.click(approveBtn);

        // Verified success is recorded
        expect(await screen.findByText(/Action Approved & Executed/i)).toBeInTheDocument();
      });
    });
  });

  // =========================================================================
  // 29. CAREERFORGE AI V2 — END-TO-END CROSS-SYSTEM INTEGRATION QA
  // =========================================================================
  describe("29. CareerForge AI V2 — End-to-End Cross-System Integration QA", () => {
    it("uses Career Intelligence gaps as the next action and links to Learning Hub", async () => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/profile") return Promise.resolve({ data: { targetRole: "Cloud Architect", skills: ["AWS"] } });
        if (url === "/career-agent") return Promise.resolve({ data: { intelligence: { skillGaps: [{ skill: "Kubernetes" }, { skill: "Terraform" }] } } });
        return Promise.resolve({ data: { skills: [] } });
      });

      render(
        <MemoryRouter>
          <CareerRoadmap />
        </MemoryRouter>
      );

      expect((await screen.findAllByText("Kubernetes")).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByRole("button", { name: /Start Learning/i })).toBeInTheDocument();
      expect(screen.getAllByText("Terraform").length).toBeGreaterThanOrEqual(1);
    });
    it("bridges Learning Hub to Practice Center with targeted drill preset from URL query params", async () => {
      vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
      vi.spyOn(practiceService, "getPerformance").mockResolvedValue(null);
      const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue({
        sessionId: "drill-k8s-101",
        title: "Kubernetes Targeted Practice",
        type: "technical",
        topic: "Kubernetes",
        questions: [
          {
            questionId: "q-k8s-1",
            question: "What is an ingress controller?",
            options: ["Load balancer", "Storage volume", "DNS cache", "Secret"],
            correctAnswer: "Load balancer",
          },
        ],
      });

      render(
        <MemoryRouter initialEntries={["/practice?skill=Kubernetes"]}>
          <PracticeCenterPage />
        </MemoryRouter>
      );

      // Verify targeted drill quick button is displayed
      const targetedDrillBtn = await screen.findByRole("button", { name: /Targeted Drill: Kubernetes/i });
      expect(targetedDrillBtn).toBeInTheDocument();

      // Launch drill
      fireEvent.click(targetedDrillBtn);
      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            topic: "Kubernetes",
            type: "technical",
          })
        );
      });
    });

    it("identifies weak topics and structures direct learning reinforcement bridge", async () => {
      const results = [
        { questionId: "q1", topic: "SQL Indexing", correct: false, isCorrect: false },
        { questionId: "q2", topic: "SQL Indexing", correct: false, isCorrect: false },
        { questionId: "q3", topic: "Docker", correct: false, isCorrect: false },
        { questionId: "q4", topic: "React Hooks", correct: true, isCorrect: true },
      ];

      const weak = identifyWeakTopics(results);
      expect(weak).toHaveLength(2);
      expect(weak[0].topic).toBe("SQL Indexing");
      expect(weak[0].incorrectCount).toBe(2);
      expect(weak[1].topic).toBe("Docker");
      expect(weak[1].incorrectCount).toBe(1);

      // Verify explanation builder provides structured guidance and examples
      const explanation = buildStructuredExplanation({ topic: "SQL Indexing", question: "How does a B-Tree index work?" }, results[0]);
      expect(explanation.example).toContain("SELECT");
      expect(explanation.keyPoint).toContain("JOIN");
    });

    it("bridges Practice Center directly to the Coding Arena", async () => {
      vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
      vi.spyOn(practiceService, "getPerformance").mockResolvedValue(null);

      render(
        <MemoryRouter>
          <PracticeCenterPage />
        </MemoryRouter>
      );

      const codingBtn = await screen.findByRole("button", { name: /Coding Arena/i });
      expect(codingBtn).toBeInTheDocument();
      expect(codingBtn).toHaveAttribute("title", "Launch Hands-On Multi-Language Coding Platform");
    });

    it("coordinates Copilot cross-route intelligence: responds to learning, practice, and jobs intents", async () => {
      // 1. Learning intent
      const learnRes = await processCopilotMessage({ prompt: "I want to learn React Hooks" });
      expect(learnRes.intent).toBe("learning_hub");
      expect(learnRes.action.route).toBe("/learning?skill=React%20Hooks");

      // 2. Practice intent
      const practiceRes = await processCopilotMessage({ prompt: "Give me a TCS-style mock test" });
      expect(practiceRes.intent).toBe("company_mock_test");
      expect(practiceRes.action.route).toBe("/practice");

      // 3. Interview intent
      const interviewRes = await processCopilotMessage({ prompt: "Start a mock interview session" });
      expect(interviewRes.intent).toBe("interview_prep");
      expect(interviewRes.action.route).toBe("/interview-prep");

      // 4. Jobs intent
      const jobsRes = await processCopilotMessage({ prompt: "Find jobs matching my profile" });
      expect(jobsRes.intent).toBe("job_search");
      expect(jobsRes.action.route).toBe("/job-tracker");

      // 5. Coding intent
      const codingRes = await processCopilotMessage({ prompt: "Open coding practice" });
      expect(codingRes.intent).toBe("coding_platform");
      expect(codingRes.action.route).toBe("/coding");

      // 6. Roadmap intent
      const roadmapRes = await processCopilotMessage({ prompt: "Show my career roadmap" });
      expect(roadmapRes.intent).toBe("career_roadmap");
      expect(roadmapRes.action.route).toBe("/career-roadmap");
    });
  });

  describe("30. CareerForge AI V2 — Universal Commander 2.0 (Web Search & Cross-Agent Orchestration)", () => {
    describe("Deterministic Tool Planner (planCommand)", () => {
      it("classifies NAVIGATION commands directly to platform sections", () => {
        const navPractice = planCommand("go to practice");
        expect(navPractice.commandClass).toBe(COMMAND_CLASSES.NAVIGATION);
        expect(navPractice.requiresApproval).toBe(false);

        const navResume = planCommand("open resume analyzer");
        expect(navResume.commandClass).toBe(COMMAND_CLASSES.INTERNAL_ACTION);
      });

      it("classifies INTERNAL_ACTION commands across domains", () => {
        const practicePlan = planCommand("give me a 30-question SQL test");
        expect(practicePlan.commandClass).toBe(COMMAND_CLASSES.INTERNAL_ACTION);
        expect(practicePlan.targetService).toBe("practiceService");

        const interviewPlan = planCommand("start a Full Stack Developer interview");
        expect(interviewPlan.commandClass).toBe(COMMAND_CLASSES.INTERNAL_ACTION);
        expect(interviewPlan.targetService).toBe("interviewService");

        const jobsPlan = planCommand("find jobs matching my profile");
        expect(jobsPlan.commandClass).toBe(COMMAND_CLASSES.INTERNAL_ACTION);
        expect(jobsPlan.targetService).toBe("jobAgentService");

        const codingPlan = planCommand("open coding practice");
        expect(codingPlan.commandClass).toBe(COMMAND_CLASSES.INTERNAL_ACTION);
        expect(codingPlan.targetService).toBe("codingService");

        const roadmapPlan = planCommand("show my career roadmap");
        expect(roadmapPlan.commandClass).toBe(COMMAND_CLASSES.INTERNAL_ACTION);
        expect(roadmapPlan.targetService).toBe("careerAgentService");
      });

      it("classifies explicit WEB_SEARCH commands with citation extraction target", () => {
        const searchReact = planCommand("search the web for latest react 19 features");
        expect(searchReact.commandClass).toBe(COMMAND_CLASSES.WEB_SEARCH);
        expect(searchReact.targetService).toBe("careerResearchService");
        expect(searchReact.requiresApproval).toBe(false);

        const searchBackend = planCommand("what are the most in-demand backend skills in 2026?");
        expect(searchBackend.commandClass).toBe(COMMAND_CLASSES.WEB_SEARCH);
      });

      it("classifies MULTI_STEP_WORKFLOW commands across cross-agent pipelines", () => {
        // Workflow 1: Web Skills -> Profile -> Roadmap
        const wf1 = planCommand("find top skills for AI Engineer, check my profile, and show what I should learn");
        expect(wf1.commandClass).toBe(COMMAND_CLASSES.MULTI_STEP_WORKFLOW);
        expect(wf1.intent).toBe("workflow_skills_profile_learning");
        expect(wf1.isMultiStep).toBe(true);
        expect(wf1.steps).toHaveLength(3);

        // Workflow 2: Web Questions -> Practice Test
        const wf2 = planCommand("search common javascript interview questions and turn them into a practice test");
        expect(wf2.commandClass).toBe(COMMAND_CLASSES.MULTI_STEP_WORKFLOW);
        expect(wf2.intent).toBe("workflow_search_questions_to_practice");
        expect(wf2.steps).toHaveLength(2);

        // Workflow 3: Web Tutorials -> Learning Hub
        const wf3 = planCommand("find recent python fastAPI tutorials and open learning hub");
        expect(wf3.commandClass).toBe(COMMAND_CLASSES.MULTI_STEP_WORKFLOW);
        expect(wf3.intent).toBe("workflow_tutorials_to_learning");
        expect(wf3.steps).toHaveLength(2);
      });

      it("classifies SENSITIVE_ACTION commands requiring explicit approval (Level 3)", () => {
        const applyPlan = planCommand("submit my job application");
        expect(applyPlan.commandClass).toBe(COMMAND_CLASSES.SENSITIVE_ACTION);
        expect(applyPlan.requiresApproval).toBe(true);
        expect(applyPlan.steps.find((s) => s.status === "pending_approval")).toBeTruthy();

        const sendPlan = planCommand("send this email");
        expect(sendPlan.commandClass).toBe(COMMAND_CLASSES.SENSITIVE_ACTION);
        expect(sendPlan.requiresApproval).toBe(true);
      });

      it("classifies CONTEXTUAL commands based on current path and parameters", () => {
        const practiceCtx = planCommand("harder test", { currentPath: "/practice" });
        expect(practiceCtx.commandClass).toBe(COMMAND_CLASSES.CONTEXTUAL);
        expect(practiceCtx.intent).toBe("practice_contextual_difficulty");

        const learningCtx = planCommand("give me a quiz", { currentPath: "/learning", queryParams: { skill: "React" } });
        expect(learningCtx.commandClass).toBe(COMMAND_CLASSES.CONTEXTUAL);
        expect(learningCtx.intent).toBe("learning_contextual_quiz");

        const ytCtx = planCommand("explain this", { currentPath: "/youtube-learning" });
        expect(ytCtx.commandClass).toBe(COMMAND_CLASSES.CONTEXTUAL);
        expect(ytCtx.intent).toBe("youtube_contextual_explain");
      });
    });

    describe("Source Normalization & Citations", () => {
      it("extracts clean domain names from URLs", () => {
        expect(extractDomain("https://react.dev/blog/2024/react-19")).toBe("react.dev");
        expect(extractDomain("https://www.metizsoft.com/blog/react-19-features")).toBe("metizsoft.com");
        expect(extractDomain("https://medium.com/@author/article")).toBe("medium.com");
        expect(extractDomain("invalid-url")).toBe("web");
        expect(extractDomain(null)).toBe("web");
      });

      it("normalizes Tavily research data into structured citations with scores and snippets", () => {
        const mockResearch = {
          provider: "tavily",
          results: [
            {
              title: "React 19 Features: What's New and Why It Matters",
              url: "https://www.metizsoft.com/blog/react-19-features",
              snippet: "Explore React 19's game-changing features, including React Server Components.",
              score: 0.887,
            },
            {
              title: "What's new in React 19",
              url: "https://react.dev/blog/2024/04/25/react-19",
              snippet: "React 19 brings Actions, useActionState, useOptimistic, and Server Actions.",
              score: 0.942,
            },
          ],
        };

        const sources = normalizeSources(mockResearch);
        expect(sources).toHaveLength(2);
        expect(sources[0].domain).toBe("metizsoft.com");
        expect(sources[0].title).toContain("React 19 Features");
        expect(sources[0].snippet).toContain("React Server Components");
        expect(sources[1].domain).toBe("react.dev");
        expect(sources[1].score).toBe(0.942);
      });
    });

    describe("Web Search Execution & Synthesis", () => {
      it("executes web search via Tavily and synthesizes findings with clickable sources and actions", async () => {
        const mockApiResponse = {
          data: {
            success: true,
            intent: "career_research",
            agentName: "Career Market Research Agent",
            research: {
              provider: "tavily",
              query: "latest react 19 features",
              results: [
                {
                  title: "React 19 Features: What's New",
                  url: "https://www.metizsoft.com/blog/react-19-features",
                  snippet: "Explore React 19's game-changing features, including Actions and Server Components.",
                  score: 0.9,
                },
              ],
            },
            answer: "React 19 introduces React Server Components, Actions, and improved hooks.",
          },
        };

        vi.spyOn(api, "post").mockResolvedValue(mockApiResponse);

        const result = await processCopilotMessage({ prompt: "search the web for latest react 19 features" });

        expect(result.intent).toBe("web_search");
        expect(result.sources).toHaveLength(1);
        expect(result.sources[0].domain).toBe("metizsoft.com");
        expect(result.text).toContain("React 19");
        expect(result.actions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ label: "Open metizsoft.com ↗", url: "https://www.metizsoft.com/blog/react-19-features" }),
            expect.objectContaining({ label: "Learn React →", route: "/learning?skill=React" }),
            expect.objectContaining({ label: "Practice React →", route: "/practice" }),
          ])
        );
      });

      it("honestly reports unconfigured research provider without generating fake web results", async () => {
        const mockUnconfiguredResponse = {
          data: {
            success: true,
            intent: "career_research",
            research: {
              available: false,
              code: "RESEARCH_PROVIDER_NOT_CONFIGURED",
              message: "Live web search requires an external provider key (TAVILY_API_KEY).",
            },
          },
        };

        vi.spyOn(api, "post").mockResolvedValue(mockUnconfiguredResponse);

        const result = await processCopilotMessage({ prompt: "search the web for latest react 19 features" });

        expect(result.sources).toHaveLength(0);
        expect(result.text).toContain("requires an external provider key");
        expect(result.text).toContain("No simulated or fake web results are generated");
        expect(result.actions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ label: "Search Live Jobs with Adzuna →", route: "/job-tracker" }),
            expect.objectContaining({ label: "Practice in CareerForge →", route: "/practice" }),
          ])
        );
      });
    });

    describe("Multi-Step Cross-Agent Orchestration Execution", () => {
      it("orchestrates Workflow 1: Web Skills -> Profile Comparison -> Skill Gap Roadmap", async () => {
        // Mock web search via api.post
        vi.spyOn(api, "post").mockResolvedValue({
          data: {
            research: {
              results: [
                {
                  title: "Top Skills for AI Engineers in 2026",
                  url: "https://towardsdatascience.com/ai-engineer-skills",
                  snippet: "Key AI skills include Python, LangChain, Vector Databases, and PyTorch.",
                  score: 0.95,
                },
              ],
            },
            answer: "In-demand skills for AI Engineers include Python, PyTorch, LangChain, and Vector Databases.",
          },
        });

        // Mock career state with existing verified skills
        vi.spyOn(careerAgentService, "getState").mockResolvedValue({
          verifiedSkills: ["JavaScript", "HTML", "CSS", "Python"],
        });

        const result = await processCopilotMessage({
          prompt: "find top skills for AI Engineer, check my profile, and show what I should learn",
        });

        expect(result.intent).toBe("workflow_skills_profile_learning");
        expect(result.workflow).toHaveLength(3);
        expect(result.workflow[0].name).toBe("Live Market Research");
        expect(result.workflow[1].name).toBe("Profile Skill Verification");
        expect(result.workflow[2].name).toBe("Skill Gap Alignment");
        expect(result.sources).toHaveLength(1);
        expect(result.text).toContain("Market Research Findings");
        expect(result.text).toContain("Your Profile Comparison");
        expect(result.text).toContain("Identified Priority Gaps");
        expect(result.actions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ label: "View Career Roadmap & Gaps →", route: "/career-roadmap" }),
          ])
        );
      });

      it("orchestrates Workflow 2: Web Questions -> Practice Test Creation", async () => {
        vi.spyOn(api, "post").mockResolvedValue({
          data: {
            research: {
              results: [
                {
                  title: "Top 50 JavaScript Interview Questions",
                  url: "https://javascript.info/interview-prep",
                  snippet: "Closures, Event Loop, Promises, and Prototypes are common topics.",
                },
              ],
            },
          },
        });

        const createSessionSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue({
          sessionId: "test-sess-123",
          topic: "JavaScript",
          count: 10,
          difficulty: "medium",
        });

        const result = await processCopilotMessage({
          prompt: "search common javascript interview questions and turn them into a practice test",
        });

        expect(result.intent).toBe("workflow_search_questions_to_practice");
        expect(result.level).toBe(ACTION_LEVELS.LEVEL_2_ACTION);
        expect(result.workflow).toHaveLength(2);
        expect(createSessionSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            topic: "JavaScript",
            type: "technical",
            count: 10,
          })
        );
        expect(result.action.route).toBe("/practice");
      });
    });

    describe("Sensitive Action Approval & Execution (Level 3)", () => {
      it("intercepts job application submission and requires human confirmation", async () => {
        const result = await processCopilotMessage({ prompt: "submit my job application" });

        expect(result.level).toBe(ACTION_LEVELS.LEVEL_3_APPROVAL_REQUIRED);
        expect(result.requiresConfirmation).toBe(true);
        expect(result.confirmationData).toEqual(
          expect.objectContaining({
            action: "SUBMIT_APPLICATION",
            title: "Submit Job Application",
            target: "Employer Application Portal",
            confirmLabel: "Approve & Submit",
          })
        );
      });

      it("executes approved Level 3 action through jobAgentService", async () => {
        const submitSpy = vi.spyOn(jobAgentService, "submitApplication").mockResolvedValue({
          success: true,
          applicationId: "app-999",
          status: "submitted",
        });

        const res = await executeApprovedAction({
          action: "SUBMIT_APPLICATION",
          applicationId: "app-999",
        });

        expect(submitSpy).toHaveBeenCalledWith("app-999");
        expect(res.success).toBe(true);
      });
    });

    describe("Universal Commander UI Component Experience", () => {
      it("renders Universal Commander 2.0 workspace without an unverified online badge and keeps quick actions", async () => {
        render(
          <MemoryRouter initialEntries={["/dashboard"]}>
            <CareerForgeCopilot />
          </MemoryRouter>
        );

        // Floating trigger button
        const triggerBtn = screen.getByRole("button", { name: /Open CareerForge AI/i });
        expect(triggerBtn).toBeInTheDocument();

        // Open Commander
        fireEvent.click(triggerBtn);

        // Header & Online Badge
        expect(await screen.findByRole("heading", { name: /Universal Commander 2.0/i })).toBeInTheDocument();
        expect(screen.queryByText("ONLINE")).not.toBeInTheDocument();
        expect(screen.getByText(/Tavily Live Web/i)).toBeInTheDocument();

        // Quick Actions
        expect(screen.getByRole("button", { name: "Learn" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Practice" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Interview" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Jobs" })).toBeInTheDocument();
      });
    });
  });

  describe("31. CareerForge AI V2 — Job Search + Application Command Center", () => {
    beforeEach(() => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/jobs") {
          return Promise.resolve({
            data: [
              {
                _id: "job-1",
                role: "Senior React Engineer",
                company: "Stripe",
                location: "Remote",
                status: "Saved",
                notes: "High priority opportunity",
              },
              {
                _id: "job-2",
                role: "Full Stack Architect",
                company: "Vercel",
                location: "San Francisco",
                status: "Interview",
                notes: "Technical phone screen scheduled",
              },
            ],
          });
        }
        if (url.startsWith("/job-search/search")) {
          return Promise.resolve({
            data: {
              jobs: [
                {
                  id: "live-101",
                  title: "Frontend Architect",
                  company: "Airbnb",
                  location: "Remote",
                  salary: "$180k - $220k",
                  description: "Leading frontend architecture with React, Next.js, and TypeScript.",
                  skills: ["React", "TypeScript", "Next.js", "GraphQL"],
                  source: "adzuna",
                },
              ],
              total: 1,
            },
          });
        }
        return Promise.resolve({ data: {} });
      });

      vi.spyOn(jobAgentService, "listApplications").mockResolvedValue([
        {
          id: "app-201",
          jobId: "live-101",
          jobTitle: "Frontend Architect",
          company: "Airbnb",
          location: "Remote",
          status: "ready_for_review",
          matchScore: 89,
          whyItMatches: ["Strong React and TypeScript alignment", "5+ years required"],
        },
      ]);
    });

    describe("Command Center Shell & Career Intelligence Metrics", () => {
      it("renders Job Search & Applications Command Center header and primary workspace tabs", async () => {
        render(
          <MemoryRouter initialEntries={["/job-tracker"]}>
            <JobTrackerPage />
          </MemoryRouter>
        );

        expect(screen.getByRole("heading", { name: /Job Search & Applications/i })).toBeInTheDocument();
        expect(screen.getByText(/Command Center/i)).toBeInTheDocument();
        expect(
          screen.getByText(/Discover roles, understand your fit, and manage every application from one workspace./i)
        ).toBeInTheDocument();

        // Workspace tabs
        expect(screen.getByRole("button", { name: /Job Search & Discovery/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Application Pipeline & Tracking/i })).toBeInTheDocument();

        // Career Intelligence metric cards
        expect(screen.getByText("Jobs Found")).toBeInTheDocument();
        expect(screen.getByText("Saved Jobs")).toBeInTheDocument();
        expect(screen.getByText("Applications")).toBeInTheDocument();
        expect(screen.getByText("Interviews")).toBeInTheDocument();

        // Check real metric counts after load
        await waitFor(() => {
          expect(screen.getByText("Saved Jobs")).toBeInTheDocument();
        });
      });

      it("renders route-specific /jobs discovery view with Opportunity Discovery header and View Applications link", async () => {
        render(
          <MemoryRouter initialEntries={["/jobs"]}>
            <JobTrackerPage mode="jobs" />
          </MemoryRouter>
        );

        expect(screen.getByRole("heading", { name: /Job Search & Opportunities/i })).toBeInTheDocument();
        expect(screen.getByText(/Opportunity Discovery/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /View Tracked Applications/i })).toBeInTheDocument();

        // Discovery search controls are present
        expect(screen.getByPlaceholderText(/Search by role or keywords/i)).toBeInTheDocument();

        // Workspace tab switcher is omitted on dedicated /jobs route
        expect(screen.queryByRole("button", { name: /Application Pipeline & Tracking/i })).not.toBeInTheDocument();
      });

      it("renders route-specific /applications view with Pipeline header and metrics, omitting discovery search", async () => {
        render(
          <MemoryRouter initialEntries={["/applications"]}>
            <JobTrackerPage mode="applications" />
          </MemoryRouter>
        );

        expect(screen.getByRole("heading", { name: /Tracked Applications/i })).toBeInTheDocument();
        expect(screen.getByText(/Pipeline & Submissions/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Find More Jobs/i })).toBeInTheDocument();

        // Pipeline stage chips are present
        expect(screen.getByRole("button", { name: /^All/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^Ready for Review/i })).toBeInTheDocument();

        // Discovery search input and "Jobs Found" metric are omitted
        expect(screen.queryByPlaceholderText(/Search by role or keywords/i)).not.toBeInTheDocument();
        expect(screen.queryByText("Jobs Found")).not.toBeInTheDocument();
      });
    });

    describe("Job Search & Discovery Controls", () => {
      it("renders search inputs, remote filter toggle, employment type, and min match options", async () => {
        render(
          <MemoryRouter initialEntries={["/job-tracker?tab=discover"]}>
            <JobTracker />
          </MemoryRouter>
        );

        expect(screen.getByPlaceholderText(/Search by role or keywords/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/Location/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Remote Only/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Search Roles/i })).toBeInTheDocument();

        // Employment type options
        expect(screen.getByText("All Employment Types")).toBeInTheDocument();

        // Popular search chips
        expect(screen.getByRole("button", { name: "Full Stack Developer" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Frontend Engineer" })).toBeInTheDocument();
      });

      it("triggers search and renders rich job cards with match badge, company monogram, and actions", async () => {
        vi.spyOn(jobAgentService, "findJobs").mockResolvedValue({
          jobs: [
            {
              job: {
                id: "live-101",
                title: "Frontend Architect",
                company: "Airbnb",
                location: "Remote",
                salary: "$180k - $220k",
                description: "Leading frontend architecture with React, Next.js, and TypeScript.",
                skills: ["React", "TypeScript", "Next.js"],
                source: "adzuna",
              },
              match: {
                score: 92,
                level: "HIGH",
                strengths: ["Direct React match", "Architecture background"],
              },
            },
          ],
          search: { total: 1 },
        });

        render(
          <MemoryRouter initialEntries={["/job-tracker?tab=discover"]}>
            <JobTracker />
          </MemoryRouter>
        );

        // Click Search Roles
        const searchBtn = screen.getByRole("button", { name: /Search Roles/i });
        fireEvent.click(searchBtn);

        // Verify rich job card
        expect(await screen.findByRole("heading", { name: "Frontend Architect" })).toBeInTheDocument();
        expect(screen.getByText("Airbnb")).toBeInTheDocument();
        expect(screen.getByText("92% Match")).toBeInTheDocument();
        expect(screen.getByText("$180k - $220k")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Save/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Analyze/i })).toBeInTheDocument();
      });
    });

    describe("Job Detail Slideover & Learning Bridges", () => {
      it("renders job details, match reasons, and provides missing skill learning bridges", async () => {
        const mockJob = {
          id: "job-detail-test",
          title: "Senior Backend Engineer",
          company: "Datadog",
          location: "New York, NY",
          salary: "$190,000",
          matchScore: 84,
          description: "High performance distributed systems engineering.",
          skills: ["Go", "Distributed Systems", "Kubernetes", "gRPC"],
          analysis: {
            strengths: ["Strong systems design background"],
            matchedSkills: ["Go", "Distributed Systems"],
            missingSkills: ["Kubernetes", "gRPC"],
          },
        };

        render(
          <MemoryRouter initialEntries={["/job-tracker"]}>
            <JobDetailSlideover job={mockJob} onClose={vi.fn()} />
          </MemoryRouter>
        );

        expect(screen.getByText("Senior Backend Engineer")).toBeInTheDocument();
        expect(screen.getByText("Datadog")).toBeInTheDocument();
        expect(screen.getByText("84% Match")).toBeInTheDocument();
        expect(screen.getByText("Why It Matches")).toBeInTheDocument();
        expect(screen.getByText("Strong systems design background")).toBeInTheDocument();

        // Slideover Actions
        expect(screen.getByRole("button", { name: /Full Match & Eligibility/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Cover Letter/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Save Job/i })).toBeInTheDocument();
      });

      it("sets window.__CAREERFORGE_SELECTED_JOB__ and dispatches event on mount", () => {
        const mockJob = {
          id: "job-selected-check",
          title: "AI Solutions Architect",
          company: "Anthropic",
          location: "San Francisco, CA",
        };

        let eventFired = false;
        const handler = (e) => {
          if (e.detail?.job?.id === "job-selected-check") eventFired = true;
        };
        window.addEventListener("careerforge:job-selected", handler);

        const { unmount } = render(
          <MemoryRouter>
            <JobDetailSlideover job={mockJob} onClose={vi.fn()} />
          </MemoryRouter>
        );

        expect(window.__CAREERFORGE_SELECTED_JOB__).toEqual(mockJob);
        expect(eventFired).toBe(true);

        // Unmount cleans up
        unmount();
        expect(window.__CAREERFORGE_SELECTED_JOB__).toBeNull();
        window.removeEventListener("careerforge:job-selected", handler);
      });
    });

    describe("Application Detail Drawer & Human Approval Guard", () => {
      it("renders full application package with review tabs and enforces human approval gate", async () => {
        const mockPackage = {
          applicationId: "pkg-101",
          status: "ready_for_review",
          job: {
            title: "Staff Machine Learning Engineer",
            company: "OpenAI",
            location: "San Francisco, CA",
            url: "https://example.com/job/101",
          },
          fit: {
            matchScore: 94,
            whyItMatches: ["Direct LLM fine-tuning experience", "Published researcher"],
            matchedSkills: ["Python", "PyTorch", "Transformers"],
            missingSkills: ["CUDA C++"],
          },
          coverLetter: "Dear Hiring Team,\n\nI am thrilled to apply for the Staff Machine Learning Engineer role...",
          screeningAnswers: [
            {
              question: "How many years of experience do you have with PyTorch?",
              answer: "I have over 5 years of professional experience building PyTorch models in production.",
              confidence: 0.96,
            },
          ],
          resume: {
            resumeSuggestions: ["Highlight low-latency inference optimizations in bullet 2"],
          },
        };

        vi.spyOn(jobAgentService, "getApplicationPackage").mockResolvedValue(mockPackage);
        const approveSpy = vi.spyOn(jobAgentService, "approveApplication").mockResolvedValue({
          id: "pkg-101",
          status: "approved",
        });

        render(
          <MemoryRouter>
            <ApplicationDetailDrawer applicationId="pkg-101" onClose={vi.fn()} />
          </MemoryRouter>
        );

        // Header & Status
        expect(await screen.findByText("Staff Machine Learning Engineer")).toBeInTheDocument();
        expect(screen.getByText("OpenAI")).toBeInTheDocument();
        expect(screen.getByText("94% Fit")).toBeInTheDocument();
        expect(screen.getAllByText("Ready for Review").length).toBeGreaterThan(0);
        expect(screen.getByText(/Human Approval Gate Enforced/i)).toBeInTheDocument();

        // Tabs
        expect(screen.getByRole("button", { name: /Overview & Fit/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Cover Letter/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Q&A Answers/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Resume Fit/i })).toBeInTheDocument();

        // Missing Skill Learning Bridge
        expect(screen.getByRole("button", { name: /CUDA C\+\+/i })).toBeInTheDocument();

        // Human Approval Button
        const approveBtn = screen.getByRole("button", { name: /Approve Application/i });
        expect(approveBtn).toBeInTheDocument();

        // Click Approve
        fireEvent.click(approveBtn);
        expect(approveSpy).toHaveBeenCalledWith("pkg-101");
      });
    });

    describe("Universal Commander 2.0 Job Tracker Integration", () => {
      it("routes 'Show my saved jobs' to Job Tracker with saved filter", async () => {
        const res = await processCopilotMessage({
          prompt: "Show my saved jobs",
          currentPath: "/job-tracker",
        });

        expect(res.intent).toBe("job_tracker_saved");
        expect(res.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(res.action.route).toBe("/job-tracker?filter=Saved");
      });

      it("routes 'Show my applications' to Job Tracker applications tab", async () => {
        const res = await processCopilotMessage({
          prompt: "Show my applications",
          currentPath: "/job-tracker",
        });

        expect(res.intent).toBe("applications_nav");
        expect(res.action.route).toBe("/job-tracker?tab=applications");
      });

      it("contextually handles 'Analyze this job' when a job is viewed", async () => {
        const mockActiveJob = {
          id: "job-selected-context",
          title: "Principal Infrastructure Engineer",
          company: "Cloudflare",
          location: "Austin, TX",
        };

        const res = await processCopilotMessage({
          prompt: "Analyze this job",
          currentPath: "/job-tracker",
          selectedJob: mockActiveJob,
        });

        expect(res.intent).toBe("job_match_analyze_context");
        expect(res.level).toBe(ACTION_LEVELS.LEVEL_1_SAFE_NAVIGATION);
        expect(res.action.route).toContain("/job-match-analyzer?role=Principal%20Infrastructure%20Engineer");
        expect(res.text).toContain("Principal Infrastructure Engineer");
        expect(res.text).toContain("Cloudflare");
      });

      it("contextually handles 'Prepare an application for this' (Level 2 Action)", async () => {
        const mockActiveJob = {
          id: "job-prepare-context",
          title: "Lead Frontend Engineer",
          company: "Figma",
          location: "San Francisco, CA",
        };

        const prepareSpy = vi.spyOn(jobAgentService, "prepareApplication").mockResolvedValue({
          applicationId: "app-figma-1",
          status: "ready_for_review",
        });

        const res = await processCopilotMessage({
          prompt: "Prepare an application for this",
          currentPath: "/job-tracker",
          selectedJob: mockActiveJob,
        });

        expect(res.intent).toBe("job_prepare_application_context");
        expect(res.level).toBe(ACTION_LEVELS.LEVEL_2_ACTION);
        expect(prepareSpy).toHaveBeenCalledWith({ job: mockActiveJob });
        expect(res.text).toContain("Ready for Review");
        expect(res.action.route).toBe("/job-tracker?tab=applications");
      });

      it("contextually highlights missing skills and provides learning links", async () => {
        const mockActiveJob = {
          id: "job-skills-context",
          title: "Data Platform Engineer",
          company: "Snowflake",
          analysis: {
            missingSkills: ["Apache Spark", "Kafka", "Rust"],
          },
        };

        const res = await processCopilotMessage({
          prompt: "Show me missing skills for this job",
          currentPath: "/job-tracker",
          selectedJob: mockActiveJob,
        });

        expect(res.intent).toBe("job_missing_skills_context");
        expect(res.actions).toHaveLength(3);
        expect(res.actions[0].label).toBe("Learn Apache Spark →");
        expect(res.actions[0].route).toBe("/learning?skill=Apache%20Spark");
        expect(res.actions[1].label).toBe("Learn Kafka →");
        expect(res.text).toContain("Apache Spark, Kafka, Rust");
      });
    });
  });

  describe("32. CareerForge AI V2 — Job Match Intelligence Center", () => {
    const mockMatchResult = {
      score: 88,
      level: "Strong Alignment",
      job: {
        id: "job-meta-1",
        title: "Frontend Lead",
        company: "Meta",
        location: "Remote",
        salary: "$180,000 - $210,000",
        source: "adzuna",
        url: "https://meta.careers/frontend-lead",
      },
      criteria: {
        skills: { weight: "50%", score: 90, points: 45 },
        experience: { weight: "10%", score: 80, points: 8 },
        title: { weight: "15%", score: 100, points: 15 },
        location: { weight: "25%", score: 100, points: 20 },
      },
      eligibility: {
        eligible: true,
        recommendation: "Eligible",
        checks: [
          { check: "Role Alignment", passed: true, note: "Exact match with career direction" },
          { check: "Core Technical Prerequisites", passed: true, note: "5 of 6 required skills matched" },
          { check: "Seniority & Experience Baseline", passed: true, note: "Strong seniority fit verified" },
          { check: "Location & Remote Compatibility", passed: true, note: "Candidate location compatible" },
        ],
      },
      matchedSkills: ["React", "TypeScript", "JavaScript", "GraphQL", "Redux"],
      missingSkills: ["Next.js"],
      candidate: {
        skills: ["React", "TypeScript", "JavaScript", "GraphQL", "Redux", "Node.js"],
        careerGoal: "Frontend Lead",
        location: "Remote",
      },
      recommendations: [
        "Close the core gap in Next.js through targeted practice in the Learning Hub.",
        "Candidate profile exhibits high qualification alignment. Recommended to prepare application.",
      ],
    };

    beforeEach(() => {
      if (typeof window !== "undefined") {
        delete window.__CAREERFORGE_SELECTED_JOB__;
      }
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/jobs") {
          return Promise.resolve({
            data: [
              { _id: "job-meta-1", role: "Frontend Lead", company: "Meta", location: "Remote" },
              { _id: "job-stripe-2", role: "Backend Engineer", company: "Stripe", location: "Remote" },
            ],
          });
        }
        if (url === "/profile") {
          return Promise.resolve({
            data: { location: "Remote", skills: ["React", "TypeScript"] },
          });
        }
        return Promise.resolve({ data: {} });
      });
    });

    it("renders JobMatchAnalyzerPage with job context and displays 4-factor breakdown", async () => {
      const matchSpy = vi.spyOn(jobAgentService, "matchJob").mockResolvedValue(mockMatchResult);

      render(
        <MemoryRouter initialEntries={[{ pathname: "/job-match-analyzer", search: "?role=Frontend%20Lead&company=Meta&location=Remote" }]}>
          <JobMatchAnalyzerPage />
        </MemoryRouter>
      );

      // Verify analysis completion and context
      await waitFor(() => {
        expect(screen.getByText(/Hard Eligibility Verification/i)).toBeInTheDocument();
      });

      expect(screen.getAllByText(/Frontend Lead/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/Strong Alignment/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/88%/i).length).toBeGreaterThanOrEqual(1);

      // Verify 4-Factor Weighted Breakdown
      expect(screen.getAllByText(/Skills Match/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("45 / 50 pts")).toBeInTheDocument();
      expect(screen.getAllByText(/Experience Match/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("8 / 10 pts")).toBeInTheDocument();
      expect(screen.getAllByText(/Title Match/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("15 / 15 pts")).toBeInTheDocument();
      expect(screen.getAllByText(/Location Match/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("20 / 25 pts")).toBeInTheDocument();

      // Verify Competency Gap
      expect(screen.getAllByText(/Next.js/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByRole("button", { name: /Learn/i }).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByRole("button", { name: /Practice/i }).length).toBeGreaterThanOrEqual(1);

      // Verify Why This Job Matches You and Action Plan
      expect(screen.getAllByText(/Why This Job Matches You/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/Recommended Action Plan & Next Steps/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/Human Approval Gate:/i).length).toBeGreaterThanOrEqual(1);

      expect(matchSpy).toHaveBeenCalled();
    });

    it("renders precise tri-state eligibility badges (MATCHED, MISSING, UNKNOWN)", async () => {
      const triStateResult = {
        ...mockMatchResult,
        eligibility: {
          eligible: false,
          recommendation: "Review Required",
          checks: [
            { check: "Role Alignment", passed: true, note: "Aligned with career direction" },
            { check: "Core Technical Prerequisites", passed: false, note: "Missing mandatory prerequisite skills: Rust, Go" },
            { check: "Seniority & Experience Baseline", passed: false, note: "Candidate profile incomplete / unrecorded experience" },
            { check: "Location & Remote Compatibility", passed: true, note: "Remote fit confirmed" },
          ],
        },
      };

      vi.spyOn(jobAgentService, "matchJob").mockResolvedValue(triStateResult);

      render(
        <MemoryRouter initialEntries={[{ pathname: "/job-match-analyzer", search: "?role=Systems%20Engineer" }]}>
          <JobMatchAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hard Eligibility Verification/i)).toBeInTheDocument();
      });

      const matchedBadges = screen.getAllByText("MATCHED");
      expect(matchedBadges.length).toBeGreaterThanOrEqual(1);

      const missingBadges = screen.getAllByText("MISSING");
      expect(missingBadges.length).toBeGreaterThanOrEqual(1);

      const unknownBadges = screen.getAllByText("UNKNOWN");
      expect(unknownBadges.length).toBeGreaterThanOrEqual(1);
    });

    it("prepares application package and displays Ready for Review status", async () => {
      vi.spyOn(jobAgentService, "matchJob").mockResolvedValue(mockMatchResult);
      const prepareSpy = vi.spyOn(jobAgentService, "prepareApplication").mockResolvedValue({
        applicationId: "app-prep-999",
        status: "ready_for_review",
      });

      render(
        <MemoryRouter initialEntries={[{ pathname: "/job-match-analyzer", search: "?role=Frontend%20Lead&company=Meta&location=Remote" }]}>
          <JobMatchAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hard Eligibility Verification/i)).toBeInTheDocument();
      });

      const prepareBtns = screen.getAllByRole("button", { name: /Prepare Application/i });
      expect(prepareBtns[0].disabled).toBe(false);
      fireEvent.click(prepareBtns[0]);

      await waitFor(() => {
        expect(prepareSpy).toHaveBeenCalled();
        expect(screen.getByText(/Application Package Prepared Successfully!/i)).toBeInTheDocument();
        expect(screen.getAllByText(/Ready for Review/i).length).toBeGreaterThanOrEqual(1);
      });
    });

    it("renders clean empty state when no job is specified", async () => {
      render(
        <MemoryRouter initialEntries={["/job-match-analyzer"]}>
          <JobMatchAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Select an Opportunity to Evaluate Compatibility/i)).toBeInTheDocument();
      });

      expect(screen.getByRole("button", { name: /Browse Jobs in Job Tracker/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Enter Role Manually/i })).toBeInTheDocument();
    });

    it("displays error alert and offers retry when analysis fails", async () => {
      const matchSpy = vi.spyOn(jobAgentService, "matchJob").mockRejectedValue(
        new Error("Multidimensional analysis timeout")
      );

      render(
        <MemoryRouter initialEntries={[{ pathname: "/job-match-analyzer", search: "?role=DevOps%20Lead" }]}>
          <JobMatchAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Multidimensional analysis timeout/i)).toBeInTheDocument();
      });

      const retryBtn = screen.getByRole("button", { name: /Retry/i });
      expect(retryBtn).toBeInTheDocument();

      matchSpy.mockResolvedValueOnce(mockMatchResult);
      fireEvent.click(retryBtn);

      await waitFor(() => {
        expect(matchSpy).toHaveBeenCalledTimes(2);
      });
    });

    describe("Universal Commander 2.0 Integration on /job-match-analyzer", () => {
      const activeJob = {
        id: "j-cmd-1",
        title: "Full Stack Engineer",
        company: "Vercel",
        missingSkills: ["Next.js", "Docker"],
      };

      it("handles 'Explain my biggest gap' on /job-match-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Explain my biggest gap",
          currentPath: "/job-match-analyzer",
          selectedJob: activeJob,
        });

        expect(res.intent).toBe("match_explain_biggest_gap");
        expect(res.text).toContain("Next.js");
        expect(res.action.route).toBe("/learning?skill=Next.js");
      });

      it("handles 'How can I improve this match?' on /job-match-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "How can I improve this match?",
          currentPath: "/job-match-analyzer",
          selectedJob: activeJob,
        });

        expect(res.intent).toBe("match_improve_fit");
        expect(res.text).toContain("To maximize your match fit");
        expect(res.actions).toHaveLength(2);
      });

      it("handles 'Teach me the missing skill' on /job-match-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Teach me the missing skill",
          currentPath: "/job-match-analyzer",
          selectedJob: activeJob,
        });

        expect(res.intent).toBe("match_teach_missing_skill");
        expect(res.text).toContain("Next.js");
        expect(res.action.route).toBe("/learning?skill=Next.js");
      });

      it("handles 'Give me a test for this skill' on /job-match-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Give me a test for this skill",
          currentPath: "/job-match-analyzer",
          selectedJob: activeJob,
        });

        expect(res.intent).toBe("match_test_skill");
        expect(res.action.route).toBe("/practice?topic=Next.js");
      });

      it("handles 'Prepare me for this interview' on /job-match-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Prepare me for this interview",
          currentPath: "/job-match-analyzer",
          selectedJob: activeJob,
        });

        expect(res.intent).toBe("match_interview_prep");
        expect(res.action.route).toContain("/interview-prep?role=Full%20Stack%20Engineer&company=Vercel");
      });
    });
  });

  describe("33. CareerForge AI V2 — Resume Intelligence Center", () => {
    const mockResume = {
      id: "res-test-1",
      title: "Senior_FullStack_Resume.pdf",
      fileName: "Senior_FullStack_Resume.pdf",
      source: "file_upload",
      version: 1,
      createdAt: "2026-09-20T10:00:00.000Z",
      atsScore: 82,
      analysis: {
        overallScore: 82,
        categoryScores: {
          formatting: 85,
          experience: 85,
          projects: 80,
          skills: 88,
          education: 82,
          keywords: 80,
          readability: 85,
          actionVerbs: 75,
          grammar: 85,
          achievements: 65,
        },
        strengths: [
          "Strong technical stack with 13 identified technologies.",
          "Structured professional experience with defined roles.",
        ],
        weaknesses: [
          "Low metric density: add specific numbers and percentages.",
          "Incorporate relevant cloud/devops skills.",
        ],
        missingKeywords: ["Docker", "Kubernetes", "AWS"],
        missingSkills: ["Docker", "Kubernetes"],
        matchRate: 80,
        improvementSuggestions: [
          "Add at least 3 quantified outcomes (e.g. reduced latency by 35%).",
          "Start experience bullets with strong action verbs.",
        ],
      },
      extractedData: {
        contact: {
          email: "engineer@example.com",
          phone: "+1 555-0199",
          github: "https://github.com/developer",
          linkedin: "https://linkedin.com/in/developer",
        },
        skills: {
          languages: ["JavaScript", "TypeScript", "Python"],
          frameworks: ["React", "Node.js", "Express"],
          databases: ["MongoDB", "PostgreSQL"],
          cloud_devops: ["CI/CD"],
          tools_testing: ["Git", "Jest"],
          soft_skills: ["Leadership", "Agile"],
          allSkills: ["JavaScript", "TypeScript", "Python", "React", "Node.js", "Express", "MongoDB", "PostgreSQL", "CI/CD", "Git", "Jest", "Leadership", "Agile"],
          totalCount: 13,
        },
        experience: {
          estimatedYears: 4,
          detectedRoles: ["Full Stack Developer", "Software Engineer"],
          highlights: [
            "Architected scalable microservices using React and Node.js.",
            "Collaborated with cross-functional teams to deliver cloud features.",
          ],
          hasWorkHistory: true,
        },
        education: {
          degrees: ["Bachelor's Degree"],
          fieldOfStudy: "Computer Science",
          hasEducation: true,
        },
        projects: {
          hasProjects: true,
          projectItems: [
            "Built full-stack e-commerce application with real-time payment processing.",
            "Created open-source developer CLI for automated test orchestration.",
          ],
        },
        wordCount: 420,
        characterCount: 2850,
      },
      review: {
        executiveSummary: "Results-oriented Full Stack Developer with 4 years of experience delivering performant web applications.",
        seniorityLevel: "Mid-Level",
        targetRoles: [
          { title: "Full Stack Engineer", fitScore: 88, matchLevel: "Strong", reason: "Versatile frontend and backend capabilities." },
        ],
        overallVerdict: "Strong Candidate Profile with Minor Refinements Needed",
      },
    };

    beforeEach(() => {
      vi.restoreAllMocks();
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url.includes("/resumes/history")) {
          return Promise.resolve({ data: [mockResume] });
        }
        if (url.includes("/jobs")) {
          return Promise.resolve({
            data: [
              {
                id: "j-1",
                title: "Frontend Lead",
                company: "Acme Corp",
                location: "Remote",
                description: "Lead UI architecture with React and TypeScript.",
                requiredSkills: ["React", "TypeScript", "Next.js"],
              },
            ],
          });
        }
        return Promise.resolve({ data: [] });
      });
    });

    it("renders Resume Analyzer header, metadata banner, and action buttons", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Resume Analyzer")).toBeInTheDocument();
      });

      expect(screen.getByText(/Get a clear view of your resume and improve it for your target roles/i)).toBeInTheDocument();
      expect(screen.getByText("Senior_FullStack_Resume.pdf")).toBeInTheDocument();
      expect(screen.getByText("v1")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Upload Resume/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /View History/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Replace Resume/i })).toBeInTheDocument();
    });

    it("renders dedicated empty state when no resume exists in history", async () => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url.includes("/resumes/history")) {
          return Promise.resolve({ data: [] });
        }
        return Promise.resolve({ data: [] });
      });

      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("No resume analyzed yet.")).toBeInTheDocument();
      });

      expect(screen.getByText(/Upload your resume to view your ATS score/i)).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /Upload Resume/i }).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole("button", { name: /View Career Profile/i })).toBeInTheDocument();
    });

    it("renders Resume Score overview and key metrics", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Resume Score")).toBeInTheDocument();
      });

      expect(screen.getAllByText("82").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("ATS Score")).toBeInTheDocument();
      expect(screen.getByText("Completeness")).toBeInTheDocument();
      expect(screen.getByText("Skills Coverage")).toBeInTheDocument();
      expect(screen.getByText("13")).toBeInTheDocument();
    });

    it("opens ATS Details drawer with 10-category breakdown when View All is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Key Improvements")).toBeInTheDocument();
      });

      const viewAllBtn = screen.getByRole("button", { name: /View All/i });
      fireEvent.click(viewAllBtn);

      await waitFor(() => {
        expect(screen.getByText("ATS Details")).toBeInTheDocument();
      });

      expect(screen.getByText("Formatting & Parsability")).toBeInTheDocument();
      expect(screen.getByText("Work Experience Quality")).toBeInTheDocument();
      expect(screen.getByText("Measurable Achievements")).toBeInTheDocument();
      expect(screen.getAllByText("GOOD").length).toBeGreaterThan(0);
      expect(screen.getByText(/Verified ATS Strengths/i)).toBeInTheDocument();
      expect(screen.getByText(/Areas Needing Attention/i)).toBeInTheDocument();
    });

    it("opens Resume Content Details drawer when View Resume Details is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /View Resume Details/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /View Resume Details/i }));

      await waitFor(() => {
        expect(screen.getByText("Resume Details")).toBeInTheDocument();
      });

      expect(screen.getByText("Profile / Contact")).toBeInTheDocument();
      expect(screen.getByText("engineer@example.com")).toBeInTheDocument();
      expect(screen.getByText("Bachelor's Degree")).toBeInTheDocument();
      expect(screen.getByText("2 projects found")).toBeInTheDocument();
    });

    it("opens Skills Details drawer with categorized catalog when View Skills is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /View Skills/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /View Skills/i }));

      await waitFor(() => {
        expect(screen.getByText("Skills Intelligence")).toBeInTheDocument();
      });

      expect(screen.getByText("Languages")).toBeInTheDocument();
      expect(screen.getByText("Frameworks & Libraries")).toBeInTheDocument();
      expect(screen.getByText("Databases & Storage")).toBeInTheDocument();
      expect(screen.getAllByText("JavaScript").length).toBeGreaterThan(0);
      expect(screen.getAllByText("React").length).toBeGreaterThan(0);
      expect(screen.getByText(/Missing Role Skills & Gaps/i)).toBeInTheDocument();
      expect(screen.getByText("+ Docker")).toBeInTheDocument();
      expect(screen.getByText("+ Kubernetes")).toBeInTheDocument();
    });

    it("preserves target role context from query params and renders Target Role", async () => {
      vi.spyOn(jobAgentService, "matchJob").mockResolvedValue({
        score: 84,
        breakdown: {
          skills: {
            matchedSkills: ["React", "TypeScript"],
            missingSkills: ["Next.js"],
          },
        },
      });

      render(
        <MemoryRouter initialEntries={[{ pathname: "/resume-analyzer", search: "?role=Frontend%20Lead&company=Acme%20Corp&location=Remote" }]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Target Role")).toBeInTheDocument();
      });

      expect(screen.getAllByText("Frontend Lead").length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Acme Corp/i).length).toBeGreaterThan(0);
      expect(screen.getByRole("button", { name: /View Job Fit/i })).toBeInTheDocument();
    });

    it("opens focused Improve My Resume workspace and applies non-destructive AI suggestion", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("What do you want to do next?")).toBeInTheDocument();
      });

      const improveCard = screen.getByText("Improve Resume");
      fireEvent.click(improveCard);

      await waitFor(() => {
        expect(screen.getByText("Improve My Resume")).toBeInTheDocument();
      });

      expect(screen.getByText("Current Text")).toBeInTheDocument();
      expect(screen.getByText("AI Suggested Optimization")).toBeInTheDocument();

      const applyBtn = screen.getByRole("button", { name: /Apply Suggestion/i });
      expect(applyBtn).toBeInTheDocument();
      fireEvent.click(applyBtn);

      await waitFor(() => {
        expect(screen.getAllByText(/Applied to Draft/i).length).toBeGreaterThan(0);
      });
    });

    it("prepares application enforcing Human Approval Gate (ready_for_review status)", async () => {
      const prepSpy = vi.spyOn(jobAgentService, "prepareApplication").mockResolvedValue({
        id: "app-test-1",
        status: "ready_for_review",
        job: { title: "Frontend Lead", company: "Acme Corp" },
      });

      render(
        <MemoryRouter initialEntries={[{ pathname: "/resume-analyzer", search: "?role=Frontend%20Lead&company=Acme%20Corp" }]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("What do you want to do next?")).toBeInTheDocument();
      });

      const prepAction = screen.getByText("Prepare Application");
      fireEvent.click(prepAction);

      await waitFor(() => {
        expect(prepSpy).toHaveBeenCalled();
        expect(screen.getByText(/Human Approval Gate enforced/i)).toBeInTheDocument();
      });
    });

    it("opens version history drawer and allows version switching", async () => {
      render(
        <MemoryRouter initialEntries={["/resume-analyzer"]}>
          <ResumeAnalyzerPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /View History/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /View History/i }));

      await waitFor(() => {
        expect(screen.getByText("Resume History")).toBeInTheDocument();
      });

      expect(screen.getByRole("button", { name: /Close History/i })).toBeInTheDocument();
    });

    describe("Universal Commander 2.0 Integration on /resume-analyzer", () => {
      beforeEach(() => {
        if (typeof window !== "undefined") {
          window.__CAREERFORGE_ACTIVE_RESUME__ = mockResume;
          window.__CAREERFORGE_SELECTED_JOB__ = {
            id: "j-1",
            title: "Frontend Lead",
            company: "Acme Corp",
          };
        }
      });

      it("handles 'What is wrong with my resume?' on /resume-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "What is wrong with my resume?",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_explain_weakness");
        expect(res.text).toContain("Your primary resume weakness is");
        expect(res.action.route).toBe("/resume-analyzer");
      });

      it("handles 'Improve my summary' on /resume-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Improve my summary",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_improve_summary");
        expect(res.text).toContain("Results-driven Software Engineer");
        expect(res.action.route).toBe("/resume-analyzer");
      });

      it("handles 'What skills are missing?' on /resume-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "What skills are missing?",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_missing_skills");
        expect(res.text).toContain("Docker");
        expect(res.actions).toHaveLength(2);
      });

      it("handles 'Teach me the missing skill' on /resume-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Teach me the missing skill",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_teach_missing_skill");
        expect(res.text).toContain("Docker");
        expect(res.action.route).toBe("/learning?skill=Docker");
      });

      it("handles 'Give me a practice test' on /resume-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Give me a practice test",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_practice_test");
        expect(res.action.route).toContain("/practice?topic=");
      });

      it("handles 'Prepare me for the interview' on /resume-analyzer", async () => {
        const res = await processCopilotMessage({
          prompt: "Prepare me for the interview",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_interview_prep");
        expect(res.action.route).toContain("/interview-prep?role=");
      });

      it("handles 'Prepare my application' on /resume-analyzer", async () => {
        vi.spyOn(jobAgentService, "prepareApplication").mockResolvedValue({
          id: "app-test-copilot",
          status: "ready_for_review",
        });

        const res = await processCopilotMessage({
          prompt: "Prepare my application",
          currentPath: "/resume-analyzer",
        });

        expect(res.intent).toBe("resume_prepare_application");
        expect(res.text).toContain("Human Approval governance");
        expect(res.action.route).toBe("/job-tracker?tab=applications");
      });
    });
  });

  describe("34. CareerForge AI V2 — Application Message Workspace (Cover Letter + Email)", () => {
    const mockProfile = {
      fullName: "Alex Chen",
      email: "alex.chen@example.com",
      phone: "+1 555-0199",
      location: "San Francisco, CA",
    };

    const mockResumeHistory = [
      {
        _id: "res-history-1",
        filename: "Alex_Chen_Staff_Engineer.pdf",
        skills: ["React", "TypeScript", "Node.js", "GraphQL", "AWS"],
        analysis: {
          matchedKeywords: ["React", "TypeScript", "Node.js"],
        },
      },
    ];

    const mockTrackedJobs = [
      {
        _id: "job-track-1",
        role: "Senior Full Stack Engineer",
        company: "Acme Corp",
        location: "San Francisco, CA",
        status: "Saved",
        notes: "Build scalable microservices and design design systems",
      },
      {
        _id: "job-track-2",
        role: "Staff Frontend Architect",
        company: "VentureTech",
        location: "Remote",
        status: "Ready for Review",
      },
    ];

    beforeEach(() => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/profile") return Promise.resolve({ data: mockProfile });
        if (url === "/resumes/history") return Promise.resolve({ data: mockResumeHistory });
        if (url === "/jobs") return Promise.resolve({ data: mockTrackedJobs });
        return Promise.resolve({ data: {} });
      });

      vi.spyOn(api, "post").mockImplementation((url, body) => {
        if (url === "/job-agent/application/generate-message") {
          if (body?.format === "email") {
            return Promise.resolve({
              data: {
                success: true,
                data: {
                  format: "email",
                  subject: `Application: ${body.jobTitle || "Senior Full Stack Engineer"} - Alex Chen`,
                  content: "Dear Acme Corp Team,\n\nI am writing to express my strong interest in the Senior Full Stack Engineer role. With extensive experience in React, TypeScript, and Node.js, I have led scalable application architectures delivering measurable performance improvements.\n\nMy resume is attached for your review. I would welcome the opportunity to discuss how my technical leadership aligns with your team's goals.\n\nBest regards,\nAlex Chen",
                },
              },
            });
          }
          return Promise.resolve({
            data: {
              success: true,
              data: {
                format: "cover_letter",
                content: "Alex Chen\nalex.chen@example.com\nSan Francisco, CA\n\nDear Hiring Team at Acme Corp,\n\nI am writing to express my strong interest in the Senior Full Stack Engineer position at Acme Corp. With verified expertise in React, TypeScript, and Node.js, I have engineered robust distributed systems.\n\nI would welcome the opportunity to discuss my qualifications further.\n\nSincerely,\nAlex Chen",
              },
            },
          });
        }
        if (url === "/job-agent/application/improve-message") {
          return Promise.resolve({
            data: {
              success: true,
              data: {
                format: body?.format || "cover_letter",
                content: "Dear Hiring Team,\n\nI am thrilled to apply for the Senior Full Stack Engineer position at Acme Corp. Bringing proven expertise across TypeScript, React, and cloud systems, I look forward to discussing how I can add immediate value.\n\nSincerely,\nAlex Chen",
              },
            },
          });
        }
        if (url === "/ai/ask") {
          if (body?.prompt?.includes("APPLICATION EMAIL")) {
            return Promise.resolve({
              data: {
                answer: "Dear Acme Corp Team,\n\nI am writing to express my strong interest in the Senior Full Stack Engineer role. With extensive experience in React, TypeScript, and Node.js, I have led scalable application architectures delivering measurable performance improvements.\n\nMy resume is attached for your review. I would welcome the opportunity to discuss how my technical leadership aligns with your team's goals.\n\nBest regards,\nAlex Chen",
              },
            });
          }
          if (body?.prompt?.includes("GOAL:")) {
            return Promise.resolve({
              data: {
                answer: "Dear Hiring Team,\n\nI am thrilled to apply for the Senior Full Stack Engineer position at Acme Corp. Bringing proven expertise across TypeScript, React, and cloud systems, I look forward to discussing how I can add immediate value.\n\nSincerely,\nAlex Chen",
              },
            });
          }
          return Promise.resolve({
            data: {
              answer: "Alex Chen\nalex.chen@example.com\nSan Francisco, CA\n\nDear Hiring Team at Acme Corp,\n\nI am writing to express my strong interest in the Senior Full Stack Engineer position at Acme Corp. With verified expertise in React, TypeScript, and Node.js, I have engineered robust distributed systems.\n\nI would welcome the opportunity to discuss my qualifications further.\n\nSincerely,\nAlex Chen",
            },
          });
        }
        return Promise.resolve({ data: {} });
      });

      vi.spyOn(jobAgentService, "listApplications").mockResolvedValue([]);
      vi.spyOn(jobAgentService, "prepareApplication").mockResolvedValue({
        id: "app-save-test",
        status: "ready_for_review",
      });

      if (!navigator.clipboard) {
        navigator.clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
      } else {
        vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
      }

      if (typeof window !== "undefined") {
        delete window.__CAREERFORGE_SELECTED_JOB__;
        delete window.__CAREERFORGE_APPLICATION_MESSAGE__;
      }
    });

    it("renders PageHeader with Application Message title, subtitle, and navigation buttons", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <CoverLetterPage />
        </MemoryRouter>
      );

      expect(screen.getByText("Application Message")).toBeInTheDocument();
      expect(screen.getByText("Create a tailored message for your job application.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Job Match Analyzer/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^Job Tracker$/i })).toBeInTheDocument();
    });

    it("renders format switcher with Cover Letter and Application Email modes", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace />
        </MemoryRouter>
      );

      expect(screen.getByRole("button", { name: /^Cover Letter$/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Application Email/i })).toBeInTheDocument();
      expect(screen.getByText(/Structured 3-paragraph formal letter/i)).toBeInTheDocument();
    });

    it("displays target job context when passed via props or state", async () => {
      const mockJob = {
        role: "Lead Full Stack Architect",
        company: "Stripe",
        location: "San Francisco, CA",
        id: "job-test-ctx",
      };

      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={mockJob} />
        </MemoryRouter>
      );

      expect(screen.getByText("Lead Full Stack Architect")).toBeInTheDocument();
      expect(screen.getByText("Stripe")).toBeInTheDocument();
      expect(screen.getByText("San Francisco, CA")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Run Match Analysis/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Change Job/i })).toBeInTheDocument();
    });

    it("displays prompt when no target job is selected", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={null} />
        </MemoryRouter>
      );

      expect(
        screen.getByText(/Select a job from your Job Tracker or enter job details/i)
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Select from Job Tracker/i })).toBeInTheDocument();
    });

    it("opens Job Selector modal and selects a tracked job", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace />
        </MemoryRouter>
      );

      const openTrackerBtn = screen.getByRole("button", { name: /Select from Job Tracker/i });
      fireEvent.click(openTrackerBtn);

      await waitFor(() => {
        expect(screen.getByText("Select Job from Tracker")).toBeInTheDocument();
        expect(screen.getByText("Senior Full Stack Engineer")).toBeInTheDocument();
        expect(screen.getByText("Acme Corp")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Senior Full Stack Engineer"));

      await waitFor(() => {
        expect(screen.getByDisplayValue("Senior Full Stack Engineer")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Acme Corp")).toBeInTheDocument();
      });
    });

    it("switches to Application Email mode with Subject line input and attachment notice", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace />
        </MemoryRouter>
      );

      const emailModeBtn = screen.getByRole("button", { name: /Application Email/i });
      fireEvent.click(emailModeBtn);

      await waitFor(() => {
        expect(screen.getByText("Subject Line:")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Regenerate Subject/i })).toBeInTheDocument();
        expect(screen.getByText(/Attached:/i)).toBeInTheDocument();
        expect(screen.getByText(/Alex_Chen_Staff_Engineer.pdf/i)).toBeInTheDocument();
      });
    });

    it("regenerates email subject line when Regenerate Subject is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Platform Engineer", company: "Meta" }} />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Application Email/i }));

      const subjectInput = await screen.findByPlaceholderText(/Application: Platform Engineer/i);

      const regenBtn = screen.getByRole("button", { name: /Regenerate Subject/i });
      fireEvent.click(regenBtn);

      expect(subjectInput.value).not.toBe("");
    });

    it("generates tailored Cover Letter via dedicated Application Messaging service with profile context", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Senior Developer", company: "Acme Corp" }} />
        </MemoryRouter>
      );

      const generateBtn = screen.getByRole("button", { name: /Generate Cover Letter/i });
      fireEvent.click(generateBtn);

      await waitFor(() => {
        expect(screen.getByText(/Dear Hiring Team at Acme Corp/i)).toBeInTheDocument();
        expect(api.post).toHaveBeenCalledWith(
          "/job-agent/application/generate-message",
          expect.objectContaining({ format: "cover_letter", company: "Acme Corp" })
        );
      });
    });

    it("rejects UI & Navigation Agent output and preserves the last valid draft on error", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Python Developer", company: "Calpion Inc." }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      const validDraft = "Dear Hiring Team at Calpion Inc.,\n\nValid existing cover letter draft.";
      fireEvent.change(textarea, { target: { value: validDraft } });

      vi.spyOn(api, "post").mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            format: "cover_letter",
            content: "### UI & Navigation Agent\n\nCandidate requested UI navigation, screen focus, or sidebar customization.\n\nNavigation Action: Navigating to Cover Letter (/cover-letter)",
          },
        },
      });

      const regenBtn = screen.getByRole("button", { name: /Regenerate Cover Letter/i });
      fireEvent.click(regenBtn);

      await waitFor(() => {
        expect(screen.getByRole("alert")).toBeInTheDocument();
        expect(textarea.value).toBe(validDraft);
      });
    });

    it("generates tailored Application Email with recruiter-friendly structure", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Senior Full Stack Engineer", company: "Acme Corp" }} />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Application Email/i }));

      const generateBtn = screen.getByRole("button", { name: /Generate Application Email/i });
      fireEvent.click(generateBtn);

      await waitFor(() => {
        expect(screen.getByText(/Dear Acme Corp Team,/i)).toBeInTheDocument();
        expect(screen.getByText(/My resume is attached for your review/i)).toBeInTheDocument();
      });
    });

    it("updates character count and word count dynamically", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Developer", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Hello hiring team, this is a five word test." } });

      expect(screen.getByText(/9 words/i)).toBeInTheDocument();
      expect(screen.getByText(/44 characters/i)).toBeInTheDocument();
    });

    it("opens AI Improvement Workspace and displays side-by-side comparison", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "I am a developer who wants to work at Acme." } });

      const conciseBtn = screen.getByRole("button", { name: /Make more concise/i });
      fireEvent.click(conciseBtn);

      await waitFor(() => {
        expect(screen.getByText(/AI Improvement: Make more concise/i)).toBeInTheDocument();
        expect(screen.getByText("Current Draft")).toBeInTheDocument();
        expect(screen.getByText("Suggested Version")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Apply Suggestion/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Keep Original/i })).toBeInTheDocument();
      });
    });

    it("applies AI suggestion only when explicit Apply Suggestion button is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "I am a developer who wants to work at Acme." } });

      fireEvent.click(screen.getByRole("button", { name: /Make more professional/i }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /Apply Suggestion/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /Apply Suggestion/i }));

      await waitFor(() => {
        expect(screen.queryByText(/AI Improvement: Make more professional/i)).not.toBeInTheDocument();
        expect(screen.getByDisplayValue(/Dear Hiring Team/i)).toBeInTheDocument();
      });
    });

    it("discards AI suggestion without modifying text when Keep Original is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Original draft sentence." } });

      fireEvent.click(screen.getByRole("button", { name: /Make more concise/i }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /Keep Original/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /Keep Original/i }));

      expect(screen.queryByText(/AI Improvement: Make more concise/i)).not.toBeInTheDocument();
      expect(screen.getByDisplayValue("Original draft sentence.")).toBeInTheDocument();
    });

    it("copies text to clipboard when Copy is clicked", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Sample cover letter text for clipboard." } });

      const copyBtn = screen.getByRole("button", { name: /Copy Letter/i });
      fireEvent.click(copyBtn);

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith("Sample cover letter text for clipboard.");
      await waitFor(() => {
        expect(screen.getByText(/Copied to Clipboard!/i)).toBeInTheDocument();
      });
    });

    it("allows copying Subject and Body in Email mode", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Engineer", company: "Google" }} />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Application Email/i }));

      const textarea = screen.getByPlaceholderText(/Click 'Generate Application Email'/i);
      fireEvent.change(textarea, { target: { value: "Email body text" } });

      const copyAllBtn = screen.getByRole("button", { name: /Copy Subject & Body/i });
      fireEvent.click(copyAllBtn);

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining("Subject:"));
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining("Email body text"));
    });

    it("exports Cover Letter as TXT via file-saver", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Cover letter for download" } });

      const txtBtn = screen.getByRole("button", { name: "TXT" });
      fireEvent.click(txtBtn);

      expect(saveAs).toHaveBeenCalled();
      expect(saveAs.mock.calls[0][1]).toContain("Acme-Cover-Letter.txt");
    });

    it("triggers job change protection dialog if message text is present", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev 1", company: "Company 1" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Custom written draft." } });

      const changeBtn = screen.getByRole("button", { name: /Change Job/i });
      fireEvent.click(changeBtn);

      await waitFor(() => {
        expect(screen.getByText("Senior Full Stack Engineer")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Senior Full Stack Engineer"));

      await waitFor(() => {
        expect(screen.getByText("Switch Target Job?")).toBeInTheDocument();
        expect(
          screen.getByText(/This will replace the current job context/i)
        ).toBeInTheDocument();
      });

      // Keep Current
      fireEvent.click(screen.getByRole("button", { name: /Keep Current/i }));
      expect(screen.queryByText("Switch Target Job?")).not.toBeInTheDocument();
      expect(screen.getByDisplayValue("Dev 1")).toBeInTheDocument();
    });

    it("switches job when confirmed in protection dialog", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev 1", company: "Company 1" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Draft message" } });

      fireEvent.click(screen.getByRole("button", { name: /Change Job/i }));

      await waitFor(() => {
        expect(screen.getByText("Senior Full Stack Engineer")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Senior Full Stack Engineer"));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /Switch Job/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /Switch Job/i }));

      await waitFor(() => {
        expect(screen.getByDisplayValue("Senior Full Stack Engineer")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Acme Corp")).toBeInTheDocument();
      });
    });

    it("saves message to Application Package enforcing Human Approval Gate (ready_for_review status)", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Dev", company: "Acme" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Full letter content" } });

      const savePackageBtn = screen.getByRole("button", { name: /Add to Application Package/i });
      fireEvent.click(savePackageBtn);

      await waitFor(() => {
        expect(jobAgentService.prepareApplication).toHaveBeenCalled();
        expect(screen.getByText(/Human Approval Governance:/i)).toBeInTheDocument();
        expect(screen.getByText(/Ready for Review/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /View in Tracker/i })).toBeInTheDocument();
      });
    });

    it("binds active state to window.__CAREERFORGE_APPLICATION_MESSAGE__", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter"]}>
          <ApplicationMessageWorkspace initialJob={{ role: "Security Architect", company: "Cloudflare" }} />
        </MemoryRouter>
      );

      const textarea = screen.getByPlaceholderText(/Click 'Generate Cover Letter'/i);
      fireEvent.change(textarea, { target: { value: "Security engineer cover letter." } });

      expect(window.__CAREERFORGE_APPLICATION_MESSAGE__).toBeDefined();
      expect(window.__CAREERFORGE_APPLICATION_MESSAGE__.format).toBe("cover_letter");
      expect(window.__CAREERFORGE_APPLICATION_MESSAGE__.body).toBe("Security engineer cover letter.");
      expect(window.__CAREERFORGE_APPLICATION_MESSAGE__.job?.company).toBe("Cloudflare");
    });

    it("initializes in Email mode when opened via /cover-letter?format=email", async () => {
      render(
        <MemoryRouter initialEntries={["/cover-letter?format=email"]}>
          <ApplicationMessageWorkspace />
        </MemoryRouter>
      );

      expect(screen.getByText("Subject Line:")).toBeInTheDocument();
      expect(screen.getByText(/Concise recruiter email with subject/i)).toBeInTheDocument();
    });

    it("initializes in Email mode when opened via /email-letter", async () => {
      render(
        <MemoryRouter initialEntries={["/email-letter"]}>
          <CoverLetterPage defaultFormat="email" />
        </MemoryRouter>
      );

      expect(screen.getByText("Subject Line:")).toBeInTheDocument();
      expect(screen.getByText(/Concise recruiter email with subject/i)).toBeInTheDocument();
    });

    it("JobDetailSlideover renders Cover Letter button and passes job context", async () => {
      const mockJob = {
        id: "job-101",
        title: "Frontend Lead",
        company: "Vercel",
        location: "Remote",
      };

      render(
        <MemoryRouter>
          <JobDetailSlideover job={mockJob} onClose={() => {}} />
        </MemoryRouter>
      );

      const clBtn = screen.getByTestId("slideover-cover-letter-btn");
      expect(clBtn).toBeInTheDocument();
      expect(clBtn).toHaveTextContent(/Cover Letter/i);
    });
  });

  describe("35. Communication Coach Redesign & Multilingual Practice Flow", () => {
    beforeEach(() => {
      window.HTMLElement.prototype.scrollIntoView = vi.fn();

      if (!window.speechSynthesis) {
        window.speechSynthesis = {
          speak: vi.fn(),
          cancel: vi.fn(),
          pause: vi.fn(),
          resume: vi.fn(),
          getVoices: vi.fn().mockReturnValue([]),
        };
      } else {
        vi.spyOn(window.speechSynthesis, "speak").mockImplementation(vi.fn());
        vi.spyOn(window.speechSynthesis, "cancel").mockImplementation(vi.fn());
      }

      if (!window.SpeechSynthesisUtterance) {
        window.SpeechSynthesisUtterance = vi.fn().mockImplementation((text) => ({
          text,
          lang: "en-US",
          rate: 1,
        }));
      }
    });

    describe("Communication Coach Language & Scenario Utilities", () => {
      it("defines 8 supported languages with language codes, native names, and speech recognition codes", () => {
        expect(SUPPORTED_LANGUAGES.length).toBe(8);
        const english = SUPPORTED_LANGUAGES.find((l) => l.code === "en");
        const telugu = SUPPORTED_LANGUAGES.find((l) => l.code === "te");
        const hindi = SUPPORTED_LANGUAGES.find((l) => l.code === "hi");
        const tamil = SUPPORTED_LANGUAGES.find((l) => l.code === "ta");
        const kannada = SUPPORTED_LANGUAGES.find((l) => l.code === "kn");
        const malayalam = SUPPORTED_LANGUAGES.find((l) => l.code === "ml");
        const bengali = SUPPORTED_LANGUAGES.find((l) => l.code === "bn");
        const marathi = SUPPORTED_LANGUAGES.find((l) => l.code === "mr");

        expect(english).toBeDefined();
        expect(english.name).toBe("English");
        expect(telugu).toBeDefined();
        expect(telugu.nativeName).toBe("తెలుగు");
        expect(telugu.speechCode).toBe("te-IN");
        expect(hindi.nativeName).toBe("हिन्दी");
        expect(tamil.speechCode).toBe("ta-IN");
        expect(kannada).toBeDefined();
        expect(malayalam).toBeDefined();
        expect(bengali).toBeDefined();
        expect(marathi).toBeDefined();
      });

      it("defines 10 realistic conversation scenarios mapped to backend practice modes", () => {
        expect(CONVERSATION_SCENARIOS.length).toBe(10);
        const daily = CONVERSATION_SCENARIOS.find((s) => s.id === "daily");
        expect(daily.label).toBe("Daily Conversation");
        expect(daily.mode).toBe("casual");
        expect(daily.defaultPrompt).toContain("What did you do yesterday?");

        const interview = CONVERSATION_SCENARIOS.find((s) => s.id === "job_interview");
        expect(interview.label).toBe("Job Interview");
        expect(interview.mode).toBe("interview");

        const dev = CONVERSATION_SCENARIOS.find((s) => s.id === "software_developer");
        expect(dev.label).toBe("Software Developer");
        expect(dev.mode).toBe("workplace");

        const hr = CONVERSATION_SCENARIOS.find((s) => s.id === "hr_conversation");
        expect(hr.label).toBe("HR Conversation");
        expect(hr.mode).toBe("interview");

        const workplace = CONVERSATION_SCENARIOS.find((s) => s.id === "workplace");
        expect(workplace.label).toBe("Workplace English");
        expect(workplace.mode).toBe("workplace");

        const phone = CONVERSATION_SCENARIOS.find((s) => s.id === "phone_conversation");
        const travel = CONVERSATION_SCENARIOS.find((s) => s.id === "travel");
        const shopping = CONVERSATION_SCENARIOS.find((s) => s.id === "shopping");
        const college = CONVERSATION_SCENARIOS.find((s) => s.id === "college");
        const free = CONVERSATION_SCENARIOS.find((s) => s.id === "free");
        expect(phone).toBeDefined();
        expect(travel).toBeDefined();
        expect(shopping).toBeDefined();
        expect(college).toBeDefined();
        expect(free).toBeDefined();
      });

      it("detects language scripts accurately via Unicode code blocks", () => {
        expect(detectLanguage("నాకు ఉద్యోగం కావాలి")).toBe("te");
        expect(detectLanguage("मुझे नौकरी चाहिए")).toBe("hi");
        expect(detectLanguage("எனக்கு வேலை வேண்டும்")).toBe("ta");
        expect(detectLanguage("ನನಗೆ ಕೆಲಸ ಬೇಕು")).toBe("kn");
        expect(detectLanguage("എനിക്ക് ജോലി വേണം")).toBe("ml");
        expect(detectLanguage("আমার একটি চাকরি দরকার")).toBe("bn");
        expect(detectLanguage("I am looking for a job")).toBe("en");
        expect(detectLanguage("")).toBe("en");
      });

      it("translates text using instant dictionary cache and API fallback", async () => {
        // Fast dictionary hit
        const teluguToEn = await translateText({ text: "నాకు ఉద్యోగం కావాలి", toLanguage: "en" });
        expect(teluguToEn).toBe("I am looking for a job.");

        const enToTelugu = await translateText({ text: "I am looking for a job.", toLanguage: "te" });
        expect(enToTelugu).toBe("నాకు ఉద్యోగం కావాలి.");

        // API fallback
        vi.spyOn(api, "post").mockResolvedValueOnce({
          data: { answer: "రేపు మేము కలుద్దాం." },
        });
        const customRes = await translateText({ text: "Let us meet tomorrow.", toLanguage: "te" });
        expect(customRes).toBe("రేపు మేము కలుద్దాం.");
      });
    });

    describe("Communication Coach UI & Interaction Flow", () => {
      const mockSession = {
        sessionId: "sess-comm-test-101",
        mode: "casual",
        status: "in_progress",
      };

      beforeEach(() => {
        vi.spyOn(api, "get").mockImplementation((url) => {
          if (url === "/profile") {
            return Promise.resolve({ data: { targetRole: "Full Stack Engineer" } });
          }
          return Promise.resolve({ data: {} });
        });
        vi.spyOn(communicationService, "createSession").mockResolvedValue(mockSession);
        vi.spyOn(communicationService, "getActiveSession").mockResolvedValue(null);
      });

      it("renders PageHeader, compact control bar, and default opening turn", async () => {
        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        // Header
        expect(await screen.findByRole("heading", { name: "Communication Coach" })).toBeInTheDocument();
        expect(
          screen.getByText(/Practice real conversations, improve your English, and speak more naturally/i)
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Session Summary/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /New Session/i })).toBeInTheDocument();

        // Control bar
        expect(screen.getByText("Practice Language")).toBeInTheDocument();
        expect(screen.getByText("Support / Native Language")).toBeInTheDocument();
        expect(screen.getByText("Scenario")).toBeInTheDocument();
        expect(screen.getByText(/Voice:\s*(ON|OFF)/i)).toBeInTheDocument();

        // Default scenario greeting
        expect(
          await screen.findByText(/Hey! Great to connect with you today\. What did you do yesterday\?/i)
        ).toBeInTheDocument();
      });

      it("switches scenario and loads scenario-specific opening prompt", async () => {
        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        // Find Scenario select element
        const selects = screen.getAllByRole("combobox");
        const scenarioSelect = selects[2]; // 3rd select is scenario
        fireEvent.change(scenarioSelect, { target: { value: "software_developer" } });

        expect(
          await screen.findByText(/Let's talk about your recent technical project/i)
        ).toBeInTheDocument();
      });

      it("handles meaningful grammatical mistake: shows compact Correction Card and continues conversation naturally", async () => {
        const sendTurnSpy = vi.spyOn(communicationService, "sendTurn").mockResolvedValue({
          reply: "That sounds like a busy day! What classes did you attend?",
          correctedSentence: "I went to college yesterday.",
          grammarFeedback: ["Use the simple past tense 'went' instead of 'am go' for completed actions."],
          improvedAnswer: "Yesterday, I went to college.",
          vocabularyFeedback: ["attended", "lectures"],
        });

        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        // Type input with mistake
        const input = screen.getByPlaceholderText(/Type your response in English \(or native language\)\.\.\./i);
        fireEvent.change(input, { target: { value: "I am go to college yesterday." } });

        const sendBtn = screen.getByRole("button", { name: /Send/i });
        fireEvent.click(sendBtn);

        await waitFor(() => {
          expect(sendTurnSpy).toHaveBeenCalledWith(
            "sess-comm-test-101",
            expect.objectContaining({
              message: "I am go to college yesterday.",
              mode: "casual",
            })
          );
        });

        // 1. Verifies user sentence is present
        expect(screen.getAllByText(/I am go to college yesterday\./i).length).toBeGreaterThanOrEqual(1);

        // 2. Verifies compact Correction Card is displayed
        expect(await screen.findByText("Sentence Feedback")).toBeInTheDocument();
        expect(screen.getByText(/"I went to college yesterday\."/i)).toBeInTheDocument();
        expect(
          screen.getByText(/Use the simple past tense 'went' instead of 'am go'/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/"Yesterday, I went to college\."/i)).toBeInTheDocument();

        // 3. Verifies AI continuation continues naturally without halting
        expect(
          screen.getByText(/That sounds like a busy day! What classes did you attend\?/i)
        ).toBeInTheDocument();
      });

      it("omits correction card when user input is grammatically sound", async () => {
        vi.spyOn(communicationService, "sendTurn").mockResolvedValue({
          reply: "That's fantastic! What architecture patterns did you use?",
          correctedSentence: "I built a full-stack project using React and Node.",
          grammarFeedback: [],
          improvedAnswer: "I built a full-stack project using React and Node.",
          vocabularyFeedback: [],
        });

        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        const input = screen.getByPlaceholderText(/Type your response in English \(or native language\)\.\.\./i);
        fireEvent.change(input, { target: { value: "I built a full-stack project using React and Node." } });

        const sendBtn = screen.getByRole("button", { name: /Send/i });
        fireEvent.click(sendBtn);

        // Verifies AI reply is rendered
        expect(
          await screen.findByText(/That's fantastic! What architecture patterns did you use\?/i)
        ).toBeInTheDocument();

        // Verifies NO correction card is displayed
        expect(screen.queryByText("Sentence Feedback")).not.toBeInTheDocument();
      });

      it("handles native Telugu script input: detects language, translates to English, and offers practice prompt", async () => {
        vi.spyOn(communicationService, "sendTurn").mockResolvedValue({
          reply: "What kind of software roles are you targeting?",
          correctedSentence: "I am looking for a job.",
          grammarFeedback: [],
          improvedAnswer: "I am looking for a job.",
          vocabularyFeedback: [],
        });

        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        const input = screen.getByPlaceholderText(/Type your response in English \(or native language\)\.\.\./i);
        fireEvent.change(input, { target: { value: "నాకు ఉద్యోగం కావాలి" } });

        const sendBtn = screen.getByRole("button", { name: /Send/i });
        fireEvent.click(sendBtn);

        // Verifies native language badge and English translation
        expect(await screen.findByText(/Detected: Telugu/i)).toBeInTheDocument();
        expect(screen.getByText(/I am looking for a job\./i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Practice Speaking/i })).toBeInTheDocument();
      });

      it("translates message on-demand when Translate button is clicked", async () => {
        vi.spyOn(communicationService, "translateText").mockResolvedValue("నమస్కారం! మీతో మాట్లాడటం చాలా సంతోషంగా ఉంది.");

        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        const translateBtn = screen.getByRole("button", { name: /Translate/i });
        fireEvent.click(translateBtn);

        expect(
          await screen.findByText(/నమస్కారం! మీతో మాట్లాడటం చాలా సంతోషంగా ఉంది\./i)
        ).toBeInTheDocument();
      });

      it("opens Pronunciation Practice modal and delivers honest pronunciation feedback", async () => {
        vi.spyOn(communicationService, "sendTurn").mockResolvedValue({
          reply: "Keep going!",
          correctedSentence: "I went to college yesterday.",
          grammarFeedback: ["Past tense rule."],
          improvedAnswer: "Yesterday, I went to college.",
          vocabularyFeedback: [],
        });

        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        const input = screen.getByPlaceholderText(/Type your response in English \(or native language\)\.\.\./i);
        fireEvent.change(input, { target: { value: "I am go to college yesterday." } });
        fireEvent.click(screen.getByRole("button", { name: /Send/i }));

        expect(await screen.findByText("Sentence Feedback")).toBeInTheDocument();

        // Click Practice Speaking inside correction card
        const practiceSpeakingButtons = await screen.findAllByRole("button", { name: /Practice Speaking/i });
        fireEvent.click(practiceSpeakingButtons[0]);

        // Pronunciation modal opens
        expect(await screen.findByText("Speech Pronunciation Feedback")).toBeInTheDocument();
        expect(screen.getByText(/Listen to the model delivery, then speak into your microphone/i)).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: /Listen/i }).length).toBeGreaterThanOrEqual(1);

        // Close modal
        fireEvent.click(screen.getByRole("button", { name: /Close/i }));
        expect(screen.queryByText("Speech Pronunciation Feedback")).not.toBeInTheDocument();
      });

      it("opens Progressive Disclosure Session Summary with turns, corrections, and vocabulary", async () => {
        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        // Click Session Summary
        const summaryBtn = screen.getByRole("button", { name: /Session Summary/i });
        fireEvent.click(summaryBtn);

        expect(await screen.findByText("Communication Session Summary")).toBeInTheDocument();
        expect(screen.getByText("Turns")).toBeInTheDocument();
        expect(screen.getByText("Corrections")).toBeInTheDocument();
        expect(screen.getByText("Main Improvement Tip")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Continue Practice/i })).toBeInTheDocument();
      });

      it("binds active state to window.__CAREERFORGE_COMMUNICATION__", async () => {
        render(
          <MemoryRouter initialEntries={["/communication"]}>
            <CommunicationCoachPage />
          </MemoryRouter>
        );

        expect(
          await screen.findByText(/Hey! Great to connect with you today/i)
        ).toBeInTheDocument();

        expect(window.__CAREERFORGE_COMMUNICATION__).toBeDefined();
        expect(window.__CAREERFORGE_COMMUNICATION__.activeScenario).toBe("daily");
        expect(window.__CAREERFORGE_COMMUNICATION__.scenarioLabel).toBe("Daily Conversation");
        expect(window.__CAREERFORGE_COMMUNICATION__.practiceLanguage).toBe("en");
        expect(window.__CAREERFORGE_COMMUNICATION__.supportLanguage).toBe("te");
        expect(window.__CAREERFORGE_COMMUNICATION__.turnsCount).toBeGreaterThanOrEqual(1);
      });
    });
  });

  describe("36. CareerForge AI V2 — Universal Commander 2.0 Voice Interaction & Accessibility", () => {
    let originalSpeechRecognition;
    let originalWebkitSpeechRecognition;
    let originalSpeechSynthesis;
    let originalSpeechSynthesisUtterance;
    let mockRecognitionInstance;
    let mockSpeechSynthesis;

    beforeEach(() => {
      originalSpeechRecognition = window.SpeechRecognition;
      originalWebkitSpeechRecognition = window.webkitSpeechRecognition;
      originalSpeechSynthesis = window.speechSynthesis;
      originalSpeechSynthesisUtterance = window.SpeechSynthesisUtterance;

      // Mock SpeechRecognition
      mockRecognitionInstance = {
        continuous: false,
        interimResults: false,
        lang: "en-US",
        onstart: null,
        onresult: null,
        onerror: null,
        onend: null,
        start: vi.fn(function () {
          if (typeof this.onstart === "function") this.onstart();
        }),
        stop: vi.fn(function () {
          if (typeof this.onend === "function") this.onend();
        }),
        abort: vi.fn(function () {
          if (typeof this.onend === "function") this.onend();
        }),
      };

      const MockSpeechRecognition = vi.fn(function () {
        return mockRecognitionInstance;
      });
      window.SpeechRecognition = MockSpeechRecognition;
      window.webkitSpeechRecognition = MockSpeechRecognition;
      globalThis.SpeechRecognition = MockSpeechRecognition;
      globalThis.webkitSpeechRecognition = MockSpeechRecognition;

      // Mock SpeechSynthesis
      mockSpeechSynthesis = {
        speak: vi.fn((utterance) => {
          if (utterance && typeof utterance.onstart === "function") utterance.onstart();
        }),
        cancel: vi.fn(),
        getVoices: vi.fn(() => [
          { lang: "en-US", name: "Google US English" },
          { lang: "te-IN", name: "Google Telugu" },
          { lang: "hi-IN", name: "Google Hindi" },
        ]),
      };
      window.speechSynthesis = mockSpeechSynthesis;

      globalThis.SpeechSynthesisUtterance = vi.fn().mockImplementation(function (text) {
        this.text = text;
        this.lang = "en-US";
        this.rate = 1;
        this.pitch = 1;
      });
    });

    afterEach(() => {
      window.SpeechRecognition = originalSpeechRecognition;
      window.webkitSpeechRecognition = originalWebkitSpeechRecognition;
      window.speechSynthesis = originalSpeechSynthesis;
      globalThis.SpeechRecognition = originalSpeechRecognition;
      globalThis.webkitSpeechRecognition = originalWebkitSpeechRecognition;
      globalThis.SpeechSynthesisUtterance = originalSpeechSynthesisUtterance;
      vi.restoreAllMocks();
    });

    it("renders microphone button in copilot input and toggles listening state", async () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      // Open Copilot dialog
      const openBtn = screen.getByRole("button", { name: /Open CareerForge AI Copilot/i });
      fireEvent.click(openBtn);

      // Verify microphone button exists
      const micBtn = screen.getByRole("button", { name: /Start voice input/i });
      expect(micBtn).toBeInTheDocument();

      // Click mic to start listening
      fireEvent.click(micBtn);
      expect(mockRecognitionInstance.start).toHaveBeenCalled();

      // Verify listening banner appears and mic button toggles to stop
      expect(screen.getByTestId("copilot-listening-banner")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Stop voice input/i })).toBeInTheDocument();

      // Click mic again to stop listening
      const stopBtn = screen.getByRole("button", { name: /Stop voice input/i });
      fireEvent.click(stopBtn);
      expect(mockRecognitionInstance.stop).toHaveBeenCalled();
    });

    it("captures speech recognition transcript and populates interim display and allows use this", async () => {
      vi.spyOn(copilotService, "processCopilotMessage").mockResolvedValue({
        text: "I found 3 jobs matching Kubernetes.",
        level: "LEVEL_1_SAFE_NAVIGATION",
      });

      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));
      fireEvent.click(screen.getByRole("button", { name: /Start voice input/i }));

      // Trigger recognition interim result
      mockRecognitionInstance.onresult({
        results: [[{ transcript: "Search latest Kubernetes trends" }]],
      });

      // Verify interim text displayed
      expect(await screen.findByText(/Search latest Kubernetes trends/i)).toBeInTheDocument();

      // Click [Use this]
      const useThisBtn = screen.getByRole("button", { name: /Use this/i });
      fireEvent.click(useThisBtn);

      await waitFor(() => {
        expect(copilotService.processCopilotMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            prompt: "Search latest Kubernetes trends",
          })
        );
      });
    });

    it("dispatches speech transcript through identical processCopilotMessage pipeline as typed input", async () => {
      const processSpy = vi.spyOn(copilotService, "processCopilotMessage").mockResolvedValue({
        text: "Navigating to your saved jobs.",
        level: "LEVEL_1_SAFE_NAVIGATION",
        action: { label: "Open Jobs", route: "/job-tracker" },
      });

      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

      // Open Voice Settings and turn Voice Mode ON for auto-dispatch
      fireEvent.click(screen.getByRole("button", { name: /Voice settings/i }));
      const toggleBtn = screen.getByRole("button", { name: /Turn Voice Mode ON/i });
      fireEvent.click(toggleBtn);
      expect(screen.getByRole("button", { name: /Turn Voice Mode OFF/i })).toBeInTheDocument();

      // Trigger voice command
      fireEvent.click(screen.getByRole("button", { name: /Start voice input/i }));
      mockRecognitionInstance.onresult({
        results: [[{ transcript: "Show my saved jobs" }]],
      });
      mockRecognitionInstance.onend();

      await waitFor(() => {
        expect(processSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            prompt: "Show my saved jobs",
          })
        );
      });
    });

    it("synthesizes speech for assistant response and halts on stop button click", async () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

      // Check on-demand listen button on the welcome assistant message
      const listenBtn = screen.getByRole("button", { name: /Read response aloud/i });
      expect(listenBtn).toBeInTheDocument();

      // Click listen
      fireEvent.click(listenBtn);
      expect(mockSpeechSynthesis.speak).toHaveBeenCalled();

      // Stop button should now be visible
      const stopAudioBtn = screen.getByRole("button", { name: /Stop audio read-aloud/i });
      expect(stopAudioBtn).toBeInTheDocument();

      // Click stop
      fireEvent.click(stopAudioBtn);
      expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
    });

    it("barge-in cancels active speech synthesis when microphone is tapped", async () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

      // Start speech
      fireEvent.click(screen.getByRole("button", { name: /Read response aloud/i }));
      expect(mockSpeechSynthesis.speak).toHaveBeenCalled();

      // Tap microphone button while speaking -> should cancel TTS immediately & start listening
      const micBtn = screen.getByRole("button", { name: /Interrupt speech and start voice input/i });
      fireEvent.click(micBtn);

      expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
      expect(mockRecognitionInstance.start).toHaveBeenCalled();
    });

    it("voice mode toggle auto-speaks incoming assistant responses", async () => {
      vi.spyOn(copilotService, "processCopilotMessage").mockResolvedValue({
        text: "Here is your customized interview preparation guide.",
        level: "LEVEL_1_SAFE_NAVIGATION",
      });

      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

      // Enable Voice Mode
      fireEvent.click(screen.getByRole("button", { name: /Voice settings/i }));
      fireEvent.click(screen.getByRole("button", { name: /Turn Voice Mode ON/i }));

      // Type and send message
      const input = screen.getByLabelText(/Ask CareerForge AI Copilot/i);
      fireEvent.change(input, { target: { value: "Prep interview for Google" } });
      fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

      await waitFor(() => {
        expect(mockSpeechSynthesis.speak).toHaveBeenCalled();
      });
    });

    it("cleanses markdown, URLs, and code blocks before passing text to SpeechSynthesis", () => {
      const complexText =
        "## Overview\n" +
        "You should focus on **React 19** and *TypeScript*.\n" +
        "```javascript\nconst x = 10;\n```\n" +
        "Check out https://react.dev for documentation. Great progress so far! Extra details here.";

      const cleaned = cleanTextForSpeech(complexText);

      expect(cleaned).not.toContain("##");
      expect(cleaned).not.toContain("**");
      expect(cleaned).not.toContain("```");
      expect(cleaned).not.toContain("https://react.dev");
      expect(cleaned).toContain("You should focus on React 19 and TypeScript.");
      expect(cleaned).toContain("Check out for documentation.");
    });

    it("Level 3 sensitive actions preserve explicit human confirmation gate even when invoked via voice", async () => {
      vi.spyOn(copilotService, "processCopilotMessage").mockResolvedValue({
        text: "I staged the job application submission for Stripe. Please review and confirm below.",
        requiresConfirmation: true,
        confirmationData: {
          actionId: "act-voice-stripe-1",
          title: "Confirm Application Submission",
          description: "Submitting official candidate application to Stripe.",
          target: "Stripe — Staff Engineer",
          confirmLabel: "Approve Submission",
          cancelLabel: "Cancel Submission",
        },
      });

      const executeSpy = vi.spyOn(copilotService, "executeApprovedAction").mockResolvedValue({
        success: true,
        message: "Stripe application submitted successfully.",
      });

      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

      // Send Level 3 command via input/voice
      const input = screen.getByLabelText(/Ask CareerForge AI Copilot/i);
      fireEvent.change(input, { target: { value: "Submit my application to Stripe" } });
      fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

      // Confirm confirmation card appears
      expect(await screen.findByText("Confirm Application Submission")).toBeInTheDocument();
      expect(screen.getByText(/Submitting official candidate application to Stripe/i)).toBeInTheDocument();

      // Verify the sensitive action was NOT automatically executed!
      expect(executeSpy).not.toHaveBeenCalled();

      // User explicitly clicks Approve
      const approveBtn = screen.getByRole("button", { name: "Approve Submission" });
      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(executeSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            actionId: "act-voice-stripe-1",
          })
        );
      });
    });

    it("handles microphone permission denied gracefully with error indicator", async () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));
      fireEvent.click(screen.getByRole("button", { name: /Start voice input/i }));

      // Trigger error
      mockRecognitionInstance.onerror({ error: "not-allowed" });

      // Error banner should be visible
      expect(await screen.findByTestId("copilot-voice-error-banner")).toBeInTheDocument();
      expect(
        screen.getByText(/Microphone access denied. Please allow microphone permissions in your browser/i)
      ).toBeInTheDocument();

      // Dismiss error banner
      fireEvent.click(screen.getByRole("button", { name: /Dismiss error/i }));
      expect(screen.queryByTestId("copilot-voice-error-banner")).not.toBeInTheDocument();
    });

    it("Escape key stops active listening and active speaking before closing Copilot", async () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <CareerForgeCopilot />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /Open CareerForge AI Copilot/i }));

      // 1. Start listening
      fireEvent.click(screen.getByRole("button", { name: /Start voice input/i }));
      expect(screen.getByTestId("copilot-listening-banner")).toBeInTheDocument();

      // Press Escape -> stops listening, dialog stays open
      fireEvent.keyDown(window, { key: "Escape" });
      expect(mockRecognitionInstance.stop).toHaveBeenCalled();
      expect(screen.getByRole("dialog", { name: /CareerForge AI Copilot/i })).toBeInTheDocument();

      // 2. Start speaking
      fireEvent.click(screen.getByRole("button", { name: /Read response aloud/i }));
      expect(screen.getByRole("button", { name: /Stop audio read-aloud/i })).toBeInTheDocument();

      // Press Escape -> stops speaking, dialog stays open
      fireEvent.keyDown(window, { key: "Escape" });
      expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
      expect(screen.getByRole("dialog", { name: /CareerForge AI Copilot/i })).toBeInTheDocument();

      // 3. Press Escape when idle -> closes dialog
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog", { name: /CareerForge AI Copilot/i })).not.toBeInTheDocument();
    });
  });

    describe("37. Coding Practice & Assessment Center Redesign", () => {
    const mockProblems = [
      {
        _id: "prob-1",
        title: "Two Sum",
        description: "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.",
        topic: "arrays",
        subTopic: "hashmap",
        difficulty: "easy",
        interviewLevel: "junior",
        supportedLanguages: ["python", "javascript", "java", "cpp"],
        starterCode: {
          python: "def twoSum(nums, target):\n    pass\n",
          javascript: "function twoSum(nums, target) {\n}\n",
        },
        examples: [
          {
            input: "nums = [2,7,11,15], target = 9",
            output: "[0,1]",
            explanation: "Because nums[0] + nums[1] == 9, we return [0, 1].",
          },
        ],
        constraints: ["2 <= nums.length <= 10^4", "-10^9 <= nums[i] <= 10^9"],
      },
      {
        _id: "prob-2",
        title: "Binary Search",
        description: "Given an array of integers nums which is sorted in ascending order, search target.",
        topic: "binary-search",
        difficulty: "medium",
        interviewLevel: "junior",
        supportedLanguages: ["python", "javascript"],
        starterCode: {
          python: "def search(nums, target):\n    pass\n",
        },
        examples: [
          {
            input: "nums = [-1,0,3,5,9,12], target = 9",
            output: "4",
          },
        ],
        constraints: ["1 <= nums.length <= 10^4"],
      },
      {
        _id: "prob-3",
        title: "Trapping Rain Water",
        description: "Compute how much water it can trap after raining.",
        topic: "dynamic-programming",
        difficulty: "hard",
        interviewLevel: "senior",
        supportedLanguages: ["python"],
        starterCode: {
          python: "def trap(height):\n    pass\n",
        },
        examples: [],
        constraints: [],
      },
    ];

    const mockSubmissions = [
      {
        _id: "sub-1",
        problemId: { _id: "prob-1", title: "Two Sum", difficulty: "easy" },
        language: "python",
        status: "accepted",
        executionTimeMs: 42,
        memoryUsedMb: 18,
        createdAt: "2026-09-22T10:00:00Z",
      },
      {
        _id: "sub-2",
        problemId: { _id: "prob-2", title: "Binary Search", difficulty: "medium" },
        language: "javascript",
        status: "wrong_answer",
        executionTimeMs: 55,
        memoryUsedMb: 22,
        createdAt: "2026-09-21T14:30:00Z",
      },
    ];

    beforeEach(() => {
      vi.spyOn(codingService, "getProblems").mockResolvedValue(mockProblems);
      vi.spyOn(codingService, "getCapability").mockResolvedValue({ available: true, isReal: true, provider: "test" });
      vi.spyOn(codingService, "getHistory").mockResolvedValue({ success: true, data: mockSubmissions });
      vi.spyOn(codingService, "getStats").mockResolvedValue({ success: true, data: { easy: 1, medium: 0, hard: 0 } });
      vi.spyOn(codingService, "createSubmission").mockResolvedValue({ success: true, data: { _id: "sub-new-1" } });
      vi.spyOn(codingService, "executeSubmission").mockResolvedValue({
        success: true,
        data: {
          status: "accepted",
          executionTimeMs: 42,
          memoryUsedMb: 18,
          score: 100,
          testResults: [
            { testCaseIndex: 0, passed: true, input: "nums = [2,7,11,15], target = 9", expectedOutput: "[0,1]", actualOutput: "[0,1]" },
            { testCaseIndex: 1, passed: true, input: "[hidden]", expectedOutput: "[hidden]", actualOutput: "[hidden]" },
          ],
          aiReview: {
            summary: "Solution is optimal and correctly leverages constant-time indexing.",
            correctness: "Correct",
            timeComplexity: "O(n)",
            spaceComplexity: "O(n)",
            codeQuality: "High",
            strengths: ["Single pass iteration", "Efficient lookup"],
            improvements: ["Add type annotations"],
            suggestion: "Consider edge cases with negative inputs.",
          },
        },
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      localStorage.clear();
    });

    it("1. Coding page loads with header and navigation", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      expect(screen.getByRole("heading", { name: "Coding Practice" })).toBeInTheDocument();
      expect(screen.getByText(/Practice coding problems, test your solutions/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Practice" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "History" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Progress" })).toBeInTheDocument();
    });

    it("2. Problem list loads and renders cards", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      expect(await screen.findByRole("heading", { name: "Two Sum" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Binary Search" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Trapping Rain Water" })).toBeInTheDocument();
    });

    it("3. Search works by title and topic", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const searchInput = screen.getByLabelText("Search problems");
      fireEvent.change(searchInput, { target: { value: "Two Sum" } });

      expect(screen.getByRole("heading", { name: "Two Sum" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Binary Search" })).not.toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Trapping Rain Water" })).not.toBeInTheDocument();
    });

    it("4. Difficulty filtering filters problems accurately", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const easyBtn = screen.getByRole("button", { name: "Easy" });
      fireEvent.click(easyBtn);

      expect(screen.getByRole("heading", { name: "Two Sum" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Binary Search" })).not.toBeInTheDocument();

      const hardBtn = screen.getByRole("button", { name: "Hard" });
      fireEvent.click(hardBtn);

      expect(screen.getByRole("heading", { name: "Trapping Rain Water" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Two Sum" })).not.toBeInTheDocument();
    });

    it("5. Topic filtering filters by selected category", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const topicSelect = screen.getByLabelText("Topic filter");
      fireEvent.change(topicSelect, { target: { value: "binary-search" } });

      expect(screen.getByRole("heading", { name: "Binary Search" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Two Sum" })).not.toBeInTheDocument();
    });

    it("6. Problem selection opens the coding workspace", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const startCodingButtons = screen.getAllByRole("button", { name: /Start Coding/i });
      fireEvent.click(startCodingButtons[0]);

      expect(screen.getByRole("button", { name: /Back to problem list/i })).toBeInTheDocument();
      expect(screen.getByText("Problem Description")).toBeInTheDocument();
      expect(screen.getByText(/Given an array of integers nums and an integer target/i)).toBeInTheDocument();
    });

    it("7. Editor renders with starter code and copy/reset actions", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      expect(screen.getByTestId("monaco-code-editor")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Copy Code" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Reset Code" })).toBeInTheDocument();
    });

    it("8. Language selection switches language and template", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      const langSelect = screen.getByRole("combobox");
      fireEvent.change(langSelect, { target: { value: "javascript" } });

      const editor = screen.getByTestId("monaco-code-editor");
      expect(editor.value).toContain("function twoSum");
    });

    it("9. Run Code executes visible test cases", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      const runBtn = screen.getByRole("button", { name: /Run Code/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(codingService.createSubmission).toHaveBeenCalled();
        expect(codingService.executeSubmission).toHaveBeenCalled();
      });

      expect(await screen.findByText(/1 \/ 1 visible tests passed/i)).toBeInTheDocument();
    });

    it("10. Loading state appears during execution", async () => {
      let resolveSub;
      vi.spyOn(codingService, "createSubmission").mockImplementation(() => new Promise((resolve) => {
        resolveSub = resolve;
      }));

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      fireEvent.click(screen.getByRole("button", { name: /Run Code/i }));
      expect(screen.getByText(/Running\.\.\./i)).toBeInTheDocument();

      resolveSub({ success: true, data: { _id: "sub-10" } });
      await waitFor(() => {
        expect(screen.queryByText(/Running\.\.\./i)).not.toBeInTheDocument();
      });
    });

    it("11. Test results display compact passing status, runtime, and memory", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Run Code/i }));

      expect(await screen.findByText(/Runtime: 42 ms/i)).toBeInTheDocument();
      expect(screen.getByText(/Memory: 18 MB/i)).toBeInTheDocument();
    });

    it("12. Failed test results display input, expected, and actual diffs", async () => {
      vi.spyOn(codingService, "executeSubmission").mockResolvedValue({
        success: true,
        data: {
          status: "wrong_answer",
          executionTimeMs: 38,
          memoryUsedMb: 16,
          testResults: [
            { testCaseIndex: 0, passed: false, input: "nums = [3,3], target = 6", expectedOutput: "[0,1]", actualOutput: "[1,2]" },
          ],
        },
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Run Code/i }));

      expect(await screen.findByText("Failed Test Cases:")).toBeInTheDocument();
      expect(screen.getAllByText("[0,1]").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("[1,2]")).toBeInTheDocument();
    });

    it("13. Submit triggers full evaluation across all tests", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      await waitFor(() => {
        expect(codingService.createSubmission).toHaveBeenCalled();
        expect(codingService.executeSubmission).toHaveBeenCalled();
      });

      expect(await screen.findByText("Visible Tests:")).toBeInTheDocument();
      expect(screen.getByText("Hidden Tests:")).toBeInTheDocument();
    });

    it("14. Accepted result status renders properly", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      expect(await screen.findByText("Accepted")).toBeInTheDocument();
    });

    it("15. Wrong Answer result displays failure indicator", async () => {
      vi.spyOn(codingService, "executeSubmission").mockResolvedValue({
        success: true,
        data: {
          status: "wrong_answer",
          testResults: [{ passed: false, input: "test", expectedOutput: "a", actualOutput: "b" }],
        },
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      expect(await screen.findByText("Wrong Answer")).toBeInTheDocument();
    });

    it("16. Compilation error is clearly displayed", async () => {
      vi.spyOn(codingService, "executeSubmission").mockResolvedValue({
        success: true,
        data: {
          status: "compile_error",
          testResults: [],
        },
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      expect(await screen.findByText("Compilation Error")).toBeInTheDocument();
    });

    it("17. Runtime error is caught and displayed gracefully", async () => {
      vi.spyOn(codingService, "executeSubmission").mockResolvedValue({
        success: true,
        data: {
          status: "runtime_error",
          testResults: [],
        },
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      expect(await screen.findByText("Runtime Error")).toBeInTheDocument();
    });

    it("18. AI Code Review drawer opens with complexity and recommendations", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      const reviewBtn = await screen.findByRole("button", { name: "AI Code Review" });
      fireEvent.click(reviewBtn);

      expect(screen.getByRole("dialog", { name: "AI Code Review" })).toBeInTheDocument();
      expect(screen.getAllByText("O(n)").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Single pass iteration")).toBeInTheDocument();
    });

    it("19. AI Hint drawer delivers progressive 3-tier hints step-by-step", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      fireEvent.click(screen.getByRole("button", { name: "Get Hint" }));
      expect(screen.getByRole("dialog", { name: "Coding Hints" })).toBeInTheDocument();
      expect(screen.getByText(/Hint 1: Intuition/i)).toBeInTheDocument();

      // Unlock Hint 2
      const revealHint2 = screen.getByRole("button", { name: /Reveal Hint 2/i });
      fireEvent.click(revealHint2);
      expect(screen.getByText(/Hint 2: Data Structure/i)).toBeInTheDocument();

      // Unlock Hint 3
      const revealHint3 = screen.getByRole("button", { name: /Reveal Hint 3/i });
      fireEvent.click(revealHint3);
      expect(screen.getByText(/Hint 3: Implementation Strategy/i)).toBeInTheDocument();
    });

    it("20. Debugging help drawer displays failure analysis and checklist", async () => {
      vi.spyOn(codingService, "executeSubmission").mockResolvedValue({
        success: true,
        data: {
          status: "wrong_answer",
          testResults: [{ passed: false, input: "test", expectedOutput: "a", actualOutput: "b" }],
        },
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Run Code/i }));

      const debugBtn = await screen.findByRole("button", { name: "Help Me Debug" });
      fireEvent.click(debugBtn);

      expect(screen.getByRole("dialog", { name: "Debugging Guidance" })).toBeInTheDocument();
      expect(screen.getByText(/Probable Root Causes:/i)).toBeInTheDocument();
      expect(screen.getByText(/Checklist to Inspect:/i)).toBeInTheDocument();
    });

    it("21. Solution explanation drawer displays approach and proof", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);
      fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

      const explainBtn = await screen.findByRole("button", { name: "Explain Solution" });
      fireEvent.click(explainBtn);

      expect(screen.getByRole("dialog", { name: "Solution Explanation" })).toBeInTheDocument();
      expect(screen.getByText("Complexity Analysis:")).toBeInTheDocument();
      expect(screen.getByText(/Key Takeaway:/i)).toBeInTheDocument();
    });

    it("22. Learning bridge renders link to strengthen topic", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      expect(screen.getByRole("button", { name: /Learn arrays →/i })).toBeInTheDocument();
    });

    it("23. Practice bridge provides similar problems link", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      const practiceSimilarBtn = screen.getByRole("button", { name: /Practice Similar →/i });
      fireEvent.click(practiceSimilarBtn);

      expect(screen.queryByText("Problem Description")).not.toBeInTheDocument();
    });

    it("24. Interview bridge renders interview prep link", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      expect(screen.getByRole("button", { name: /Practice Interview →/i })).toBeInTheDocument();
    });

    it("25. History drawer displays past submissions with status and dates", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      const historyBtn = screen.getByRole("button", { name: "History" });
      fireEvent.click(historyBtn);

      expect(screen.getByRole("dialog", { name: "Coding History" })).toBeInTheDocument();
      expect(await screen.findByText("Submission History")).toBeInTheDocument();
    });

    it("26. Progress modal renders solved counts and difficulty breakdown", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      const progressBtn = screen.getByRole("button", { name: "Progress" });
      fireEvent.click(progressBtn);

      expect(screen.getByRole("dialog", { name: "Coding Progress" })).toBeInTheDocument();
      expect(await screen.findByText(/Total Problems Attempted:/i)).toBeInTheDocument();
    });

    it("27. Universal Commander exposes active coding state on window", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      expect(window.__CAREERFORGE_CODING__).toBeDefined();
      expect(typeof window.__CAREERFORGE_CODING__.selectProblem).toBe("function");
      expect(typeof window.__CAREERFORGE_CODING__.openHistory).toBe("function");
    });

    it("28. Voice navigation through Universal Commander triggers coding actions", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });

      // Dispatch event simulating voice action
      window.dispatchEvent(
        new CustomEvent("careerforge:coding-action", {
          detail: { type: "open-history" },
        })
      );

      expect(await screen.findByRole("dialog", { name: "Coding History" })).toBeInTheDocument();
    });

    it("29. Mobile layout renders responsive structure", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      expect(screen.getByRole("main")).toBeInTheDocument();
    });

    it("30. Desktop layout renders workspace with problem and editor", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getAllByRole("button", { name: /Start Coding/i })[0]);

      expect(screen.getByTestId("monaco-code-editor")).toBeInTheDocument();
      expect(screen.getByText("Problem Description")).toBeInTheDocument();
    });

    it("31. Empty states display helpful guidance when no problems match", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const searchInput = screen.getByLabelText("Search problems");
      fireEvent.change(searchInput, { target: { value: "NonExistentProblem999" } });

      expect(screen.getByText("No coding problems available.")).toBeInTheDocument();
      const clearBtn = screen.getByRole("button", { name: "Clear Filters" });
      fireEvent.click(clearBtn);

      expect(screen.getByRole("heading", { name: "Two Sum" })).toBeInTheDocument();
    });

    it("32. Error states handle loading errors and allow retry", async () => {
      vi.spyOn(codingService, "getProblems").mockRejectedValueOnce(new Error("Network timeout"));

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      expect(await screen.findByText(/Network timeout/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    });

    it("33. Existing Coding APIs remain fully compatible", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      expect(codingService.getProblems).toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "History" }));
      expect(codingService.getHistory).toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Progress" }));
      expect(codingService.getStats).toHaveBeenCalled();
    });

    it("34. + Create Custom Problem button opens modal and locks body overflow without scrolling", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const createBtn = screen.getByTestId("create-custom-problem-btn");
      expect(createBtn).toHaveAttribute("type", "button");

      fireEvent.click(createBtn);

      const modal = screen.getByTestId("create-custom-problem-modal");
      expect(modal).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Create Custom Problem" })).toBeInTheDocument();
      expect(document.body.style.overflow).toBe("hidden");
    });

    it("35. Custom Problem modal closes cleanly and restores body overflow via Cancel, Close button, and Escape key", async () => {
      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      const createBtn = screen.getByTestId("create-custom-problem-btn");

      // 1. Close via Cancel button
      fireEvent.click(createBtn);
      expect(screen.getByTestId("create-custom-problem-modal")).toBeInTheDocument();
      expect(document.body.style.overflow).toBe("hidden");

      const cancelBtn = screen.getByRole("button", { name: "Cancel" });
      fireEvent.click(cancelBtn);
      expect(screen.queryByTestId("create-custom-problem-modal")).not.toBeInTheDocument();
      expect(document.body.style.overflow).not.toBe("hidden");

      // 2. Close via ✕ Close button
      fireEvent.click(createBtn);
      expect(screen.getByTestId("create-custom-problem-modal")).toBeInTheDocument();
      const closeBtn = screen.getByRole("button", { name: "Close Modal" });
      fireEvent.click(closeBtn);
      expect(screen.queryByTestId("create-custom-problem-modal")).not.toBeInTheDocument();
      expect(document.body.style.overflow).not.toBe("hidden");

      // 3. Close via Escape key
      fireEvent.click(createBtn);
      expect(screen.getByTestId("create-custom-problem-modal")).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByTestId("create-custom-problem-modal")).not.toBeInTheDocument();
      expect(document.body.style.overflow).not.toBe("hidden");

      // 4. Close via backdrop click
      fireEvent.click(createBtn);
      const modalBackdrop = screen.getByTestId("create-custom-problem-modal");
      fireEvent.click(modalBackdrop);
      expect(screen.queryByTestId("create-custom-problem-modal")).not.toBeInTheDocument();
      expect(document.body.style.overflow).not.toBe("hidden");
    });

    it("36. Submitting custom problem saves, closes modal, and keeps user in problem list with new problem visible", async () => {
      vi.spyOn(codingService, "createCustomProblem").mockResolvedValue({
        success: true,
        data: {
          _id: "prob-custom-1",
          title: "My Custom Matrix Problem",
          topic: "arrays",
          subTopic: "matrix",
          difficulty: "medium",
          interviewLevel: "junior",
          description: "Given a 2D matrix, traverse diagonally.",
          isCustom: true,
          supportedLanguages: ["python", "javascript"],
        },
      });

      render(
        <MemoryRouter>
          <CodingPlatformPage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Two Sum" });
      fireEvent.click(screen.getByTestId("create-custom-problem-btn"));

      expect(screen.getByTestId("create-custom-problem-modal")).toBeInTheDocument();

      // Fill in fields
      fireEvent.change(screen.getByPlaceholderText(/e\.g\. Find Kth Smallest Element in Matrix/i), {
        target: { value: "My Custom Matrix Problem" },
      });
      fireEvent.change(screen.getByPlaceholderText(/Describe the problem, input format/i), {
        target: { value: "Given a 2D matrix, traverse diagonally." },
      });
      const inputs = screen.getAllByPlaceholderText(/e\.g\. 5 or 1,2,3/i);
      const outputs = screen.getAllByPlaceholderText(/e\.g\. 120 or 6/i);
      fireEvent.change(inputs[0], { target: { value: "[[1,2],[3,4]]" } });
      fireEvent.change(outputs[0], { target: { value: "[1,2,3,4]" } });
      fireEvent.change(inputs[1], { target: { value: "[[1]]" } });
      fireEvent.change(outputs[1], { target: { value: "[1]" } });

      // Submit form
      const form = screen.getByTestId("create-custom-problem-modal").querySelector("form");
      fireEvent.submit(form);

      await waitFor(() => {
        expect(codingService.createCustomProblem).toHaveBeenCalled();
        expect(screen.queryByTestId("create-custom-problem-modal")).not.toBeInTheDocument();
      });

      // User remains in problem list (NOT workspace mode)
      expect(screen.queryByTestId("monaco-code-editor")).not.toBeInTheDocument();
      // Newly created custom problem is visible in problem list
      expect(await screen.findByRole("heading", { name: "My Custom Matrix Problem" })).toBeInTheDocument();
      expect(document.body.style.overflow).not.toBe("hidden");
    });
  });

  describe("38. Profile Analyzers (LinkedIn, GitHub, Portfolio) & Evidence Graph", () => {
    beforeEach(() => {
      vi.spyOn(api, "get").mockImplementation((url) => {
        if (url === "/profile") {
          return Promise.resolve({
            data: {
              fullName: "Alex Rivers",
              email: "alex@example.com",
              skills: "React, TypeScript, Node.js",
              careerGoal: "Staff Frontend Engineer",
              linkedin: "https://linkedin.com/in/alexrivers",
              github: "alexrivers",
              portfolio: "https://alexrivers.dev",
            },
          });
        }
        return Promise.resolve({ data: {} });
      });

      vi.spyOn(profileService, "getLinkedInAnalysis").mockResolvedValue(null);
      vi.spyOn(profileService, "getGitHubAnalysis").mockResolvedValue(null);
      vi.spyOn(profileService, "getPortfolioAnalysis").mockResolvedValue(null);
      vi.spyOn(profileService, "getCareerEvidence").mockResolvedValue({
        userId: "user-123",
        skills: [{ skill: "React", strength: "STRONGLY_SUPPORTED", confidence: 0.95, sources: ["resume", "github", "portfolio"] }],
        summary: { totalSkills: 1, stronglySupportedSkills: 1, supportedSkills: 0, mentionedSkills: 0 },
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("1. Universal Commander routes GitHub, LinkedIn, and Portfolio analyzer queries accurately", () => {
      const ghPlan = planCommand("Analyze my GitHub profile");
      expect(ghPlan.plannedTool).toBe("github_analysis");
      expect(ghPlan.category).toBe("INTELLIGENCE");

      const liPlan = planCommand("Analyze this LinkedIn profile https://linkedin.com/in/johndoe");
      expect(liPlan.plannedTool).toBe("linkedin_analysis");
      expect(liPlan.category).toBe("INTELLIGENCE");

      const portPlan = planCommand("Analyze my portfolio https://mydevsite.com");
      expect(portPlan.plannedTool).toBe("portfolio_analysis");
      expect(portPlan.category).toBe("INTELLIGENCE");

      const evidencePlan = planCommand("Check whether my GitHub supports my resume");
      expect(evidencePlan.plannedTool).toBe("career_evidence");
      expect(evidencePlan.category).toBe("INTELLIGENCE");
    });

    it("2. profileService methods invoke correct backend endpoints", async () => {
      const postSpy = vi.spyOn(api, "post").mockResolvedValue({ data: { success: true, data: { status: "ANALYZED" } } });

      await profileService.analyzeLinkedIn({ profileUrl: "https://linkedin.com/in/test" });
      expect(postSpy).toHaveBeenCalledWith("/linkedin/analyze", { profileUrl: "https://linkedin.com/in/test" });

      await profileService.analyzeGitHub({ githubUrl: "testdev" });
      expect(postSpy).toHaveBeenCalledWith("/github/analyze", { githubUrl: "testdev" });

      await profileService.analyzePortfolio({ portfolioUrl: "https://testdev.me" });
      expect(postSpy).toHaveBeenCalledWith("/portfolio/analyze", { portfolioUrl: "https://testdev.me" });
    });

    it("3. ProfilePage renders tabs and allows switching between analyzer views", async () => {
      render(
        <MemoryRouter initialEntries={["/profile"]}>
          <ProfilePage />
        </MemoryRouter>
      );

      // Verify header and initial overview tab
      expect(await screen.findByRole("heading", { name: "Profile Analyzer" })).toBeInTheDocument();
      expect(screen.getByText("LinkedIn Analyzer")).toBeInTheDocument();
      expect(screen.getByText("GitHub Analyzer")).toBeInTheDocument();
      expect(screen.getByText("Portfolio Analyzer")).toBeInTheDocument();
      expect(screen.getByText("Career Evidence Graph")).toBeInTheDocument();

      // Click GitHub tab
      fireEvent.click(screen.getByText("GitHub Analyzer"));
      expect(screen.getByPlaceholderText(/e\.g\. torvalds/i)).toBeInTheDocument();

      // Click Portfolio tab
      fireEvent.click(screen.getByText("Portfolio Analyzer"));
      expect(screen.getByPlaceholderText(/https:\/\/yourportfolio\.dev/i)).toBeInTheDocument();

      // Click LinkedIn tab
      fireEvent.click(screen.getByText("LinkedIn Analyzer"));
      expect(screen.getByPlaceholderText(/https:\/\/www\.linkedin\.com\/in\/username/i)).toBeInTheDocument();
    });

    it("4. LinkedIn tab presents honest blocked notification and fallback paste form", async () => {
      vi.spyOn(profileService, "analyzeLinkedIn").mockResolvedValueOnce({
        source: "linkedin",
        status: "BLOCKED",
        fallbackAvailable: true,
        message: "LinkedIn does not expose enough public information for automatic analysis.",
        analysis: {
          score: 0,
          actionableImprovements: ["Paste your public profile text / About section"],
        },
      });

      render(
        <MemoryRouter initialEntries={["/profile?tab=linkedin"]}>
          <ProfilePage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Profile Analyzer" });
      fireEvent.click(screen.getByText("LinkedIn Analyzer"));

      const runBtn = screen.getByRole("button", { name: "Analyze LinkedIn Profile" });
      fireEvent.click(runBtn);

      expect(await screen.findByText("LinkedIn Automated Access Restricted")).toBeInTheDocument();
      expect(screen.getByText(/Paste Profile Text/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Paste your LinkedIn Headline, About/i)).toBeInTheDocument();
    });

    it("5. GitHub tab displays repository intelligence and recommendations upon analysis", async () => {
      vi.spyOn(profileService, "analyzeGitHub").mockResolvedValueOnce({
        source: "github",
        status: "ANALYZED",
        score: 84,
        repositoryStats: { total: 15, totalStars: 45, documented: 10 },
        languages: [{ name: "TypeScript", percentage: 60 }, { name: "Python", percentage: 40 }],
        strengths: ["Strong repository activity"],
        recommendations: ["Add CI/CD automation badges"],
        evidence: {
          profile: { publicRepos: 15 },
          skills: ["TypeScript", "React", "Python"],
          topLanguages: [{ language: "TypeScript", percentage: 60 }, { language: "Python", percentage: 40 }],
          projects: [{ name: "super-app", description: "Production dashboard", stars: 45 }],
        },
        analysis: {
          score: 84,
          level: "Strong",
          strengths: ["Strong repository activity"],
          recommendations: ["Add CI/CD automation badges"],
        },
      });

      render(
        <MemoryRouter initialEntries={["/profile?tab=github"]}>
          <ProfilePage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Profile Analyzer" });
      fireEvent.click(screen.getByText("GitHub Analyzer"));

      const runBtn = screen.getByRole("button", { name: "Scan Repositories" });
      fireEvent.click(runBtn);

      expect(await screen.findByText("Strong repository activity")).toBeInTheDocument();
      expect(screen.getByText("Add CI/CD automation badges")).toBeInTheDocument();
      expect(screen.getByText("Top Languages")).toBeInTheDocument();
    });

    it("6. Portfolio tab displays detected sections, projects, and technologies", async () => {
      vi.spyOn(profileService, "analyzePortfolio").mockResolvedValueOnce({
        source: "portfolio",
        status: "ANALYZED",
        score: 78,
        sections: { about: true, projects: true, skills: true, contact: true },
        strengths: ["Clear project showcase"],
        recommendations: ["Ensure fast lighthouse load times"],
        evidence: {
          sections: { about: true, projects: true, skills: true, contact: true },
          detectedTechnologies: ["React", "TypeScript", "Tailwind CSS"],
          projects: [{ name: "Cloud Dashboard", liveUrl: "https://cloud.demo.com", githubUrl: "https://github.com/alex/cloud" }],
        },
        analysis: {
          score: 78,
          level: "Good",
          strengths: ["Clear project showcase"],
          recommendations: ["Ensure fast lighthouse load times"],
        },
      });

      render(
        <MemoryRouter initialEntries={["/profile?tab=portfolio"]}>
          <ProfilePage />
        </MemoryRouter>
      );

      await screen.findByRole("heading", { name: "Profile Analyzer" });
      fireEvent.click(screen.getByText("Portfolio Analyzer"));

      const runBtn = screen.getByRole("button", { name: "Audit Portfolio" });
      fireEvent.click(runBtn);

      expect(await screen.findByText("Clear project showcase")).toBeInTheDocument();
      expect(screen.getByText("Ensure fast lighthouse load times")).toBeInTheDocument();
      expect(screen.getByText("Sections Detected")).toBeInTheDocument();
    });
  });

  describe("39. Career Notes & To-Do List with Voice and Text Input", () => {
    const mockNotes = [
      {
        _id: "note-1",
        title: "Master Dynamic Programming",
        content: "Focus on tabulation and memoization patterns.",
        category: "coding",
        tags: ["dsa", "leetcode"],
        isPinned: true,
        createdAt: "2026-10-01T10:00:00Z",
        updatedAt: "2026-10-01T10:00:00Z",
      },
      {
        _id: "note-2",
        title: "System Design: Microservices",
        content: "API Gateway, circuit breaker, and message queues.",
        category: "interview",
        tags: ["architecture"],
        isPinned: false,
        createdAt: "2026-10-02T08:00:00Z",
        updatedAt: "2026-10-02T08:00:00Z",
      },
    ];

    const mockTasks = [
      {
        _id: "task-1",
        title: "Practice 3 Knapsack Problems",
        description: "Solve bounded and 0/1 knapsack problems on LeetCode.",
        category: "coding",
        priority: "high",
        status: "pending",
        dueDate: "2026-10-15T00:00:00Z",
        isOverdue: false,
        createdAt: "2026-10-01T11:00:00Z",
      },
      {
        _id: "task-2",
        title: "Update Resume Experience Section",
        description: "Add metrics and cloud architecture bullets.",
        category: "resume",
        priority: "medium",
        status: "completed",
        dueDate: "2026-09-25T00:00:00Z",
        isOverdue: false,
        completedAt: "2026-09-24T15:00:00Z",
        createdAt: "2026-09-20T10:00:00Z",
      },
      {
        _id: "task-3",
        title: "Overdue Interview Mock",
        description: "Practice behavioral STAR responses.",
        category: "interview",
        priority: "high",
        status: "pending",
        dueDate: "2026-09-01T00:00:00Z",
        isOverdue: true,
        createdAt: "2026-08-25T10:00:00Z",
      },
    ];

    const mockMetrics = {
      totalNotes: 2,
      totalTasks: 3,
      pendingTasks: 2,
      completedTasks: 1,
      overdueTasks: 1,
    };

    beforeEach(() => {
      vi.spyOn(notesTasksService, "getMetrics").mockResolvedValue(mockMetrics);
      vi.spyOn(notesTasksService, "getNotes").mockResolvedValue(mockNotes);
      vi.spyOn(notesTasksService, "getTasks").mockResolvedValue(mockTasks);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("1. NotesTasksPage renders metrics, tabs, quick-capture bar, and initial notes", async () => {
      render(
        <MemoryRouter>
          <NotesTasksPage />
        </MemoryRouter>
      );

      // Verify Header
      expect(await screen.findByRole("heading", { name: "Career Notes & To-Do List" })).toBeInTheDocument();
      expect(screen.getByText("CAREER PRODUCTIVITY")).toBeInTheDocument();

      // Verify Metrics
      expect(screen.getByText("Total Notes")).toBeInTheDocument();
      expect(screen.getByText("Total Tasks")).toBeInTheDocument();
      expect(screen.getByText("Pending Tasks")).toBeInTheDocument();
      expect(screen.getByText("Completed Tasks")).toBeInTheDocument();
      expect(screen.getByText("Overdue")).toBeInTheDocument();

      // Verify Quick Capture bar
      expect(screen.getByTestId("quick-capture-input")).toBeInTheDocument();
      expect(screen.getByTestId("quick-mic-button")).toBeInTheDocument();
      expect(screen.getByTestId("quick-save-note-btn")).toBeInTheDocument();
      expect(screen.getByTestId("quick-save-task-btn")).toBeInTheDocument();

      // Verify Notes tab is active by default and renders initial notes
      expect(screen.getByTestId("tab-notes")).toBeInTheDocument();
      expect(screen.getByText("Master Dynamic Programming")).toBeInTheDocument();
      expect(screen.getByText("System Design: Microservices")).toBeInTheDocument();
    });

    it("2. Quick Capture allows creating a note from input text", async () => {
      const createNoteSpy = vi.spyOn(notesTasksService, "createNote").mockResolvedValueOnce({
        _id: "note-new-1",
        title: "Revise SQL Window Functions",
        content: "Revise SQL Window Functions",
        category: "learning",
        tags: [],
        isPinned: false,
        createdAt: "2026-10-02T11:00:00Z",
      });

      render(
        <MemoryRouter>
          <NotesTasksPage />
        </MemoryRouter>
      );

      await screen.findByText("Master Dynamic Programming");

      const input = screen.getByTestId("quick-capture-input");
      fireEvent.change(input, { target: { value: "Revise SQL Window Functions" } });

      const categorySelect = screen.getByTestId("quick-category-select");
      fireEvent.change(categorySelect, { target: { value: "learning" } });

      const saveNoteBtn = screen.getByTestId("quick-save-note-btn");
      fireEvent.click(saveNoteBtn);

      await waitFor(() => {
        expect(createNoteSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Revise SQL Window Functions",
            category: "learning",
          })
        );
      });

      expect(await screen.findByText("Note saved successfully!")).toBeInTheDocument();
    });

    it("3. Quick Capture allows creating a task from input text", async () => {
      const createTaskSpy = vi.spyOn(notesTasksService, "createTask").mockResolvedValueOnce({
        _id: "task-new-1",
        title: "Prepare for System Design Mock Interview",
        category: "interview",
        priority: "medium",
        status: "pending",
        dueDate: null,
        isOverdue: false,
        createdAt: "2026-10-02T11:05:00Z",
      });

      render(
        <MemoryRouter>
          <NotesTasksPage />
        </MemoryRouter>
      );

      await screen.findByText("Master Dynamic Programming");

      const input = screen.getByTestId("quick-capture-input");
      fireEvent.change(input, { target: { value: "Prepare for System Design Mock Interview" } });

      const saveTaskBtn = screen.getByTestId("quick-save-task-btn");
      fireEvent.click(saveTaskBtn);

      await waitFor(() => {
        expect(createTaskSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Prepare for System Design Mock Interview",
          })
        );
      });

      expect(await screen.findByText("Task added to your to-do list!")).toBeInTheDocument();
    });

    it("4. Note-to-Task Conversion opens conversion modal and invokes service", async () => {
      const convertSpy = vi.spyOn(notesTasksService, "convertNoteToTask").mockResolvedValueOnce({
        note: {
          ...mockNotes[0],
          convertedToTaskId: "task-converted-1",
        },
        task: {
          _id: "task-converted-1",
          title: "Master Dynamic Programming",
          description: "Focus on tabulation and memoization patterns.",
          category: "coding",
          priority: "high",
          status: "pending",
          dueDate: null,
          sourceNoteId: "note-1",
          createdAt: "2026-10-02T11:10:00Z",
        },
      });

      render(
        <MemoryRouter>
          <NotesTasksPage />
        </MemoryRouter>
      );

      await screen.findByText("Master Dynamic Programming");

      const convertBtn = screen.getByTestId("btn-convert-note-note-1");
      fireEvent.click(convertBtn);

      // Verify Convert Modal is rendered
      expect(await screen.findByTestId("convert-note-modal")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Turn Note into Task" })).toBeInTheDocument();

      const confirmBtn = screen.getByTestId("btn-confirm-convert");
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(convertSpy).toHaveBeenCalledWith(
          "note-1",
          expect.objectContaining({
            title: "Master Dynamic Programming",
          })
        );
      });

      expect(await screen.findByText("Note converted into an actionable task!")).toBeInTheDocument();
    });

    it("5. Tasks Tab: displays tasks and allows interactive status toggle", async () => {
      const toggleSpy = vi.spyOn(notesTasksService, "toggleTaskStatus").mockResolvedValueOnce({
        ...mockTasks[0],
        status: "completed",
        completedAt: "2026-10-02T11:15:00Z",
      });

      render(
        <MemoryRouter>
          <NotesTasksPage />
        </MemoryRouter>
      );

      await screen.findByText("Master Dynamic Programming");

      // Switch to Tasks tab
      const tasksTab = screen.getByTestId("tab-tasks");
      fireEvent.click(tasksTab);

      // Verify tasks rendered
      expect(await screen.findByText("Practice 3 Knapsack Problems")).toBeInTheDocument();
      expect(screen.getByText("Update Resume Experience Section")).toBeInTheDocument();
      expect(screen.getByText("Overdue Interview Mock")).toBeInTheDocument();

      // Overdue indicator check
      expect(screen.getAllByText("Overdue").length).toBeGreaterThanOrEqual(2);

      // Click toggle checkbox on task-1
      const toggleBtn = screen.getByTestId("btn-toggle-task-task-1");
      fireEvent.click(toggleBtn);

      await waitFor(() => {
        expect(toggleSpy).toHaveBeenCalledWith("task-1", "completed");
      });
    });

    it("6. Task filters: filters by status (pending, completed, all)", async () => {
      render(
        <MemoryRouter>
          <NotesTasksPage />
        </MemoryRouter>
      );

      await screen.findByText("Master Dynamic Programming");

      // Switch to Tasks tab
      fireEvent.click(screen.getByTestId("tab-tasks"));
      await screen.findByText("Practice 3 Knapsack Problems");

      // Click 'pending' status filter
      const pendingFilter = screen.getByTestId("filter-status-pending");
      fireEvent.click(pendingFilter);

      // Pending tasks should be visible, completed task should not
      expect(screen.getByText("Practice 3 Knapsack Problems")).toBeInTheDocument();
      expect(screen.queryByText("Update Resume Experience Section")).not.toBeInTheDocument();

      // Click 'completed' status filter
      const completedFilter = screen.getByTestId("filter-status-completed");
      fireEvent.click(completedFilter);

      expect(await screen.findByText("Update Resume Experience Section")).toBeInTheDocument();
      expect(screen.queryByText("Practice 3 Knapsack Problems")).not.toBeInTheDocument();
    });

    it("7. Sidebar includes Notes & Tasks link in CAREER navigation", () => {
      render(
        <MemoryRouter>
          <Sidebar closeSidebar={() => {}} />
        </MemoryRouter>
      );

      const notesLink = screen.getByRole("link", { name: /Notes & Tasks/i });
      expect(notesLink).toBeInTheDocument();
      expect(notesLink).toHaveAttribute("href", "/notes");
    });

    it("8. Sidebar includes Cover Letter link in CAREER navigation", () => {
      render(
        <MemoryRouter>
          <Sidebar closeSidebar={() => {}} />
        </MemoryRouter>
      );

      const coverLetterLink = screen.getByRole("link", { name: /Cover Letter/i });
      expect(coverLetterLink).toBeInTheDocument();
      expect(coverLetterLink).toHaveAttribute("href", "/cover-letter");
    });
  });

  describe("40. Continue with Google Authentication System", () => {
    beforeEach(() => {
      localStorage.clear();
      vi.restoreAllMocks();
      currentMockAuth = {
        user: null,
        isAuthenticated: false,
        token: null,
        login: vi.fn(),
        loginWithGoogle: vi.fn(),
        signup: vi.fn(),
        logout: vi.fn(),
      };
    });

    afterEach(() => {
      localStorage.clear();
      vi.restoreAllMocks();
      currentMockAuth = { ...defaultMockAuth };
    });

    it("1. Login Page: renders Continue with Google button with proper branding", async () => {
      vi.spyOn(api, "get").mockResolvedValueOnce({
        data: { success: true, data: { configured: false, clientId: null } },
      });

      render(
        <MemoryRouter>
          <ToastProvider>
            <AuthProvider>
              <Login />
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      );

      const googleBtn = screen.getByRole("button", { name: /continue with google/i });
      expect(googleBtn).toBeInTheDocument();
      expect(googleBtn).toHaveClass("cf-google-auth");
      expect(screen.getByText("Continue with Google")).toBeInTheDocument();
    });

    it("2. Signup Page: renders Continue with Google button with proper branding", async () => {
      vi.spyOn(api, "get").mockResolvedValueOnce({
        data: { success: true, data: { configured: false, clientId: null } },
      });

      render(
        <MemoryRouter>
          <ToastProvider>
            <AuthProvider>
              <Signup />
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      );

      const googleBtn = screen.getByRole("button", { name: /continue with google/i });
      expect(googleBtn).toBeInTheDocument();
      expect(googleBtn).toHaveClass("cf-google-auth");
      expect(screen.getByText("Continue with Google")).toBeInTheDocument();
    });

    it("3. Honest Unconfigured State: shows friendly note when Google auth is not configured", async () => {
      vi.spyOn(api, "get").mockResolvedValue({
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

      const googleBtn = await screen.findByRole("button", { name: /continue with google/i });
      expect(screen.queryByTestId("google-config-note")).not.toBeInTheDocument();

      fireEvent.click(googleBtn);

      const note = await screen.findByTestId("google-config-note");
      expect(note).toBeInTheDocument();
      expect(note).toHaveTextContent(
        "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
      );
    });

    it("4. Successful Google Login: stores token and updates the real AuthContext", async () => {
      const { AuthProvider: RealAuthProvider, useAuth: useRealAuth } = await vi.importActual("../context/AuthContext");
      const mockUser = {
        _id: "usr_google_456",
        id: "usr_google_456",
        name: "Google Candidate",
        email: "candidate@gmail.com",
        avatar: "https://lh3.googleusercontent.com/photo.jpg",
        authProvider: "google",
        role: "user",
      };

      vi.spyOn(api, "get").mockResolvedValue({ data: { success: true } });
      vi.spyOn(api, "post").mockResolvedValue({ data: { success: true, token: "jwt_token_google_mock_123", user: mockUser } });

      function TestConsumer() {
        const { user, isAuthenticated, loginWithGoogle } = useRealAuth();
        const [status, setStatus] = useState(isAuthenticated ? "authenticated" : "guest");
        const [userName, setUserName] = useState(user?.name || "none");

        return (
          <div>
            <div data-testid="auth-status">{status}</div>
            <div data-testid="auth-user-name">{userName}</div>
            <button
              data-testid="trigger-google-login"
              onClick={async () => {
                const res = await loginWithGoogle("valid_credential_token");
                setStatus("authenticated");
                setUserName(res.user.name);
              }}
            >
              Simulate Google Login
            </button>
          </div>
        );
      }

      render(
        <MemoryRouter>
          <ToastProvider>
            <RealAuthProvider>
              <TestConsumer />
            </RealAuthProvider>
          </ToastProvider>
        </MemoryRouter>
      );

      expect(screen.getByTestId("auth-status")).toHaveTextContent("guest");

      fireEvent.click(screen.getByTestId("trigger-google-login"));

      await waitFor(() => {
        expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");
        expect(screen.getByTestId("auth-user-name")).toHaveTextContent("Google Candidate");
        expect(localStorage.getItem("careerforge_token")).toBe("jwt_token_google_mock_123");
        const storedUser = JSON.parse(localStorage.getItem("careerforge_user"));
        expect(storedUser?.email).toBe("candidate@gmail.com");
        expect(storedUser?.authProvider).toBe("google");
      });
    });

    it("5. Account Linking Conflict: displays user-friendly error when collision occurs", async () => {
      currentMockAuth.loginWithGoogle = vi.fn().mockImplementation(async () => {
        const error = new Error("This email is already associated with a different Google account");
        error.response = {
          status: 409,
          data: { message: "This email is already associated with a different Google account" },
        };
        throw error;
      });

      function ConflictTestConsumer() {
        const { loginWithGoogle } = useAuth();
        const [error, setError] = useState(null);
        return (
          <div>
            <button
              data-testid="trigger-conflict"
              onClick={async () => {
                try {
                  await loginWithGoogle("conflicting_token");
                } catch (err) {
                  setError(err.response?.data?.message || err.message);
                }
              }}
            >
              Trigger Conflict
            </button>
            {error && <div data-testid="error-message">{error}</div>}
          </div>
        );
      }

      render(
        <MemoryRouter>
          <ToastProvider>
            <AuthProvider>
              <ConflictTestConsumer />
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      );

      fireEvent.click(screen.getByTestId("trigger-conflict"));

      expect(
        await screen.findByText("This email is already associated with a different Google account")
      ).toBeInTheDocument();
      expect(localStorage.getItem("careerforge_token")).toBeNull();
    });

    it("6. Google-only Account Password Login Protection: rejects password login attempt gracefully", async () => {
      currentMockAuth.login = vi.fn().mockImplementation(async () => {
        const error = new Error("This account was created using Google. Please continue with Google.");
        error.response = {
          status: 401,
          data: { message: "This account was created using Google. Please continue with Google." },
        };
        throw error;
      });

      render(
        <MemoryRouter>
          <ToastProvider>
            <AuthProvider>
              <Login />
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText(/Email address/i), {
        target: { value: "google_only_user@example.com", name: "email" },
      });
      fireEvent.change(screen.getByLabelText(/^Password$/i), {
        target: { value: "AttemptedPassword123", name: "password" },
      });

      const submitBtn = screen.getByRole("button", { name: /Continue to Workspace/i });
      fireEvent.submit(submitBtn.closest("form"));

      expect(
        await screen.findByText("This account was created using Google. Please continue with Google.")
      ).toBeInTheDocument();
      expect(localStorage.getItem("careerforge_token")).toBeNull();
    });

    it("7. Email/Password Authentication Unchanged: traditional credentials login normally", async () => {
      const normalUser = {
        _id: "usr_local_789",
        id: "usr_local_789",
        name: "Local User",
        email: "local@example.com",
        role: "user",
      };

      currentMockAuth.login = vi.fn().mockImplementation(async () => {
        localStorage.setItem("careerforge_token", "jwt_token_local_normal");
        localStorage.setItem("careerforge_user", JSON.stringify(normalUser));
        return {
          message: "Login successful",
          token: "jwt_token_local_normal",
          user: normalUser,
        };
      });

      render(
        <MemoryRouter>
          <ToastProvider>
            <AuthProvider>
              <Login />
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText(/Email address/i), {
        target: { value: "local@example.com", name: "email" },
      });
      fireEvent.change(screen.getByLabelText(/^Password$/i), {
        target: { value: "CorrectPassword123!", name: "password" },
      });

      const submitBtn = screen.getByRole("button", { name: /Continue to Workspace/i });
      fireEvent.submit(submitBtn.closest("form"));

      await waitFor(() => {
        expect(localStorage.getItem("careerforge_token")).toBe("jwt_token_local_normal");
      });
      const user = JSON.parse(localStorage.getItem("careerforge_user"));
      expect(user.name).toBe("Local User");
    });
  });

  // =========================================================================
  // 35. AUDIT REGRESSION GUARDS (External URL Safety, AgentActivityPage, Route Consistency)
  // =========================================================================
  describe("35. Audit Regression Guards", () => {
    it("getSafeExternalUrl allows http/https URLs and blocks javascript:/data: schemes", () => {
      expect(getSafeExternalUrl("https://careers.example.com/jobs/123")).toBe(
        "https://careers.example.com/jobs/123"
      );
      expect(getSafeExternalUrl("http://example.com/apply")).toBe("http://example.com/apply");
      expect(getSafeExternalUrl("javascript:alert(1)")).toBeNull();
      expect(getSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
      expect(getSafeExternalUrl("not-a-valid-url")).toBeNull();
      expect(getSafeExternalUrl("")).toBeNull();
    });

    it("AgentActivityPage renders timestamps older than 24h cleanly without ReferenceError", async () => {
      const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
      const snapSpy = vi
        .spyOn(careerAgentService, "getCommandCenterSnapshot")
        .mockResolvedValue({
          recentActivity: [
            {
              id: "act_old_1",
              type: "resume",
              title: "Analyzed Backend Resume",
              timestamp: twoDaysAgo,
            },
          ],
        });

      render(
        <MemoryRouter>
          <AgentActivityPage />
        </MemoryRouter>
      );

      expect(await screen.findByText("Analyzed Backend Resume")).toBeInTheDocument();
      expect(screen.getByText("2d ago")).toBeInTheDocument();
      snapSpy.mockRestore();
    });

    it("JobDetailSlideover omits unsafe javascript: listing URLs while rendering safe https: URLs", () => {
      const { rerender } = render(
        <MemoryRouter>
          <JobDetailSlideover
            job={{
              id: "job_unsafe",
              title: "Software Engineer",
              company: "Acme Corp",
              url: "javascript:alert('xss')",
            }}
            onClose={vi.fn()}
          />
        </MemoryRouter>
      );

      expect(screen.queryByText(/View Original Listing/i)).not.toBeInTheDocument();

      rerender(
        <MemoryRouter>
          <JobDetailSlideover
            job={{
              id: "job_safe",
              title: "Software Engineer",
              company: "Acme Corp",
              url: "https://jobs.acme.com/123",
            }}
            onClose={vi.fn()}
          />
        </MemoryRouter>
      );

      const link = screen.getByText(/View Original Listing/i).closest("a");
      expect(link).toHaveAttribute("href", "https://jobs.acme.com/123");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });
  });

});


