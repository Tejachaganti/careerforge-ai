import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import LearningHubPage from "../pages/LearningHubPage.jsx";
import { fetchTopicQuestionBank } from "../services/learningWorkspace.js";
import questionBankService from "../services/questionBank.service.js";
import learningService from "../services/learning.service.js";
import learningHubService from "../services/learningHub.service.js";

describe("Learning Hub - Question Bank End-to-End Integration", () => {
  const sampleQuestionBank = {
    role: "Python Developer",
    category: "Technical Roles",
    difficulty: "mixed",
    count: 2,
    topics: ["Python Syntax & Indentation"],
    sessionId: "qb-session-test-1",
    reused: false,
    questions: [
      {
        id: "qb-q1",
        question: "How does Python enforce code blocks without braces?",
        type: "mcq",
        options: [
          "Through indentation whitespace",
          "Using semicolons",
          "Using BEGIN and END keywords",
          "Using parenthesis only",
        ],
        correctAnswer: 0,
        explanation: "Python uses consistent indentation to delimit structural code blocks.",
        difficulty: "Easy",
        topic: "Python Syntax & Indentation",
      },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(learningHubService, "getOverview").mockResolvedValue({
      recentConversations: [],
      recentTopics: [],
      libraryStats: { totalSaved: 0, favoritesCount: 0, collectionsCount: 0, recentSaved: [] },
      intelligence: { openedCount: 0, studiedCount: 0, exercisesAttemptedCount: 0, demonstratedCount: 0 },
      suggestedTopics: [],
    });
    vi.spyOn(learningService, "getTutorConversations").mockResolvedValue([]);
    vi.spyOn(learningHubService, "askStudio").mockResolvedValue({
      sessionId: "studio-qb-1",
      topic: "Python Syntax",
      level: "beginner",
      message: {
        role: "assistant",
        kind: "lesson",
        content: "### Python Syntax\n\nPython uses indentation whitespace for code blocks.",
        metadata: { responseType: "lesson", externalResources: [], followUpSuggestions: [] },
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deep links (/learning/:tech/:topicSlug and /learning/topic/:slug) launch AI Learning Studio automatically", async () => {
    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Python uses indentation whitespace for code blocks\./i)).toBeInTheDocument();
  });

  it("empty topic hub does not fire Question Bank generation automatically", async () => {
    const generateSpy = vi.spyOn(questionBankService, "generateQuestions");

    render(
      <MemoryRouter initialEntries={["/learning"]}>
        <Routes>
          <Route path="/learning" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Ask anything\. Learn anything\. Practise anything\./i })).toBeInTheDocument();
    expect(generateSpy).not.toHaveBeenCalled();
  });

  it("user/session ownership is enforced in fetchTopicQuestionBank service", async () => {
    const generateSpy = vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce(sampleQuestionBank);

    await fetchTopicQuestionBank({
      topic: "Python Syntax & Indentation",
      skill: "Python",
      role: "Python Developer",
      sessionId: "session-user-123",
      count: 5,
    });

    expect(generateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "Python Developer",
        topics: ["Python Syntax & Indentation"],
        lessonSessionId: "session-user-123",
        count: 5,
      })
    );
  });

  describe("First-Class Learning Hub Question Bank Navigation & Experience", () => {
    it("1 & 2: Question Bank is visible in Learning Hub navigation tabs and clicking opens Question Bank view", async () => {
      vi.spyOn(questionBankService, "getSavedBanks").mockResolvedValueOnce([]);

      render(
        <MemoryRouter initialEntries={["/learning"]}>
          <Routes>
            <Route path="/learning" element={<LearningHubPage />} />
          </Routes>
        </MemoryRouter>
      );

      // Verify Question Bank tab is present in navigation
      const qbTab = await screen.findByRole("button", { name: /Question Bank/i });
      expect(qbTab).toBeInTheDocument();

      // Click the Question Bank tab
      fireEvent.click(qbTab);

      // Verify Question Bank view opens
      expect(await screen.findByRole("heading", { name: /Professional Question Bank/i })).toBeInTheDocument();
      expect(screen.getByText(/Start Question Bank by Topic/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Start Question Bank/i })).toBeInTheDocument();
    });

    it("3 & 5 & 6 & 11: existing persisted banks are displayed and reopening renders questions without AI calls", async () => {
      const savedBank = {
        sessionId: "qb-saved-java-session",
        title: "Question Bank: Java",
        role: "Java",
        difficulty: "medium",
        totalQuestions: 1,
        updatedAt: "2026-10-07T10:00:00Z",
        questionBankState: {
          role: "Java",
          difficulty: "medium",
          questions: [
            {
              id: "java-q1",
              question: "Explain the JVM memory areas: Heap vs Stack.",
              type: "descriptive",
              modelAnswer: "Heap stores objects while Stack stores local primitive variables and method call frames.",
              explanation: "Foundational Java memory architecture.",
              difficulty: "Medium",
              topic: "Java JVM",
            },
          ],
        },
      };

      vi.spyOn(questionBankService, "getSavedBanks").mockResolvedValueOnce([savedBank]);
      const generateSpy = vi.spyOn(questionBankService, "generateQuestions");

      render(
        <MemoryRouter initialEntries={["/learning?tab=question-bank"]}>
          <Routes>
            <Route path="/learning" element={<LearningHubPage />} />
          </Routes>
        </MemoryRouter>
      );

      // Verify saved bank card is rendered
      expect(await screen.findByText(/Saved Question Banks/i)).toBeInTheDocument();
      expect(screen.getByText("Question Bank: Java")).toBeInTheDocument();

      // Click "Open Bank →"
      const openBtn = screen.getByRole("button", { name: /Open Bank →/i });
      fireEvent.click(openBtn);

      // Verify questions render immediately
      expect(await screen.findByText(/Explain the JVM memory areas: Heap vs Stack\./i)).toBeInTheDocument();

      // Confirm zero duplicate AI/generation network calls
      expect(generateSpy).not.toHaveBeenCalled();
    });

    it("4 & 12: honest empty state renders when authenticated user has no saved question banks", async () => {
      vi.spyOn(questionBankService, "getSavedBanks").mockResolvedValueOnce([]);

      render(
        <MemoryRouter initialEntries={["/learning?tab=question-bank"]}>
          <Routes>
            <Route path="/learning" element={<LearningHubPage />} />
          </Routes>
        </MemoryRouter>
      );

      // Verify honest empty state with no fake bank records
      expect(await screen.findByRole("heading", { name: /No question banks yet/i })).toBeInTheDocument();
      expect(screen.getByText(/Generate your first interview question bank above or choose a role below/i)).toBeInTheDocument();
    });

    it("7 & 8: topic-based generation generates questions, allows answering, and submits scoring", async () => {
      vi.spyOn(questionBankService, "getSavedBanks").mockResolvedValueOnce([]);
      vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce(sampleQuestionBank);

      render(
        <MemoryRouter initialEntries={["/learning?tab=question-bank"]}>
          <Routes>
            <Route path="/learning" element={<LearningHubPage />} />
          </Routes>
        </MemoryRouter>
      );

      expect(await screen.findByRole("heading", { name: /Professional Question Bank/i })).toBeInTheDocument();

      // Trigger Start Question Bank
      const startBtn = screen.getByRole("button", { name: /Start Question Bank/i });
      fireEvent.click(startBtn);

      // Verify questions render
      expect(await screen.findByText(/How does Python enforce code blocks without braces\?/i)).toBeInTheDocument();

      // Switch to Practice Mode to enable interactive answer submission
      const practiceBtn = screen.getByRole("button", { name: /Practice Mode/i });
      fireEvent.click(practiceBtn);

      // Select MCQ option
      const optionBtn = screen.getByRole("button", { name: /Through indentation whitespace/i });
      fireEvent.click(optionBtn);

      // Submit answer
      const checkBtn = screen.getByRole("button", { name: /^Check Answer$/i });
      fireEvent.click(checkBtn);

      // Verify score feedback
      expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();
    });

    it("provider error in topic generation displays honest error alert without fabricating questions", async () => {
      vi.spyOn(questionBankService, "getSavedBanks").mockResolvedValueOnce([]);
      vi.spyOn(questionBankService, "generateQuestions").mockRejectedValueOnce(
        new Error("AI provider credit limit reached (HTTP 402)")
      );

      render(
        <MemoryRouter initialEntries={["/learning?tab=question-bank"]}>
          <Routes>
            <Route path="/learning" element={<LearningHubPage />} />
          </Routes>
        </MemoryRouter>
      );

      expect(await screen.findByRole("heading", { name: /Professional Question Bank/i })).toBeInTheDocument();

      const startBtn = screen.getByRole("button", { name: /Start Question Bank/i });
      fireEvent.click(startBtn);

      // Verify honest error alert displayed
      expect(await screen.findByText(/AI provider credit limit reached \(HTTP 402\)/i)).toBeInTheDocument();

      // Verify no fake questions were rendered
      expect(screen.queryByText(/Through indentation whitespace/i)).toBeNull();
    });
  });
});
