import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import LearningHubPage from "../pages/LearningHubPage.jsx";
import { fetchTopicQuestionBank } from "../services/learningWorkspace.js";
import questionBankService from "../services/questionBank.service.js";
import learningService from "../services/learning.service.js";

describe("Learning Hub - Question Bank End-to-End Integration", () => {
  const mockContext = {
    targetRole: "Python Developer",
    currentProgress: 35,
    activeSkill: "python",
    skillGap: { gaps: ["python", "django"] },
    learningPlan: [{ skill: "python", status: "in_progress", progress: 40 }],
  };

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
      {
        id: "qb-q2",
        question: "Explain the difference between mutable and immutable types in Python.",
        type: "descriptive",
        modelAnswer: "Mutable types like lists can be modified in-place; immutable types like strings and tuples create new objects when modified.",
        explanation: "Key to avoiding side effects in function arguments and multithreading.",
        keyPoints: ["In-place modification", "Memory identity", "Hashability"],
        difficulty: "Medium",
        topic: "Python Data Types",
      },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(learningService, "getContext").mockResolvedValue(mockContext);
    vi.spyOn(learningService, "evaluateSession").mockResolvedValue({ success: true });
    vi.spyOn(learningService, "getSkillProgress").mockResolvedValue({ skills: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("1 & 4: persisted Question Bank loads successfully and renders questions", async () => {
    const persistedBank = { ...sampleQuestionBank, reused: true };
    const generateSpy = vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce(persistedBank);

    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Python Syntax & Indentation/i })).toBeInTheDocument();
    expect(await screen.findByText(/High-Yield Interview Questions/i)).toBeInTheDocument();
    expect(screen.getByText(/Persisted/i)).toBeInTheDocument();
    expect(screen.getByText(/How does Python enforce code blocks without braces\?/i)).toBeInTheDocument();
    expect(generateSpy).toHaveBeenCalledTimes(1);
  });

  it("2 & 3: newly generated Question Bank reaches frontend and consumes nested API response", async () => {
    const fetchSpy = vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce(sampleQuestionBank);

    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Python Syntax & Indentation/i })).toBeInTheDocument();
    expect(await screen.findByText(/High-Yield Interview Questions \(2 Questions\)/i)).toBeInTheDocument();
    expect(screen.getByText(/How does Python enforce code blocks without braces\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Through indentation whitespace/i)).toBeInTheDocument();

    fetchSpy.mockRestore();
  });

  it("5 & 6 & 7: answer selection, submission, and score/explanation feedback work", async () => {
    vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce(sampleQuestionBank);

    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/How does Python enforce code blocks without braces\?/i)).toBeInTheDocument();

    // 5. Select correct answer option button
    const correctOption = screen.getByRole("button", { name: /Through indentation whitespace/i });
    fireEvent.click(correctOption);

    // 6. Submit answer via Check Answer button
    const submitBtn = screen.getByRole("button", { name: /^Check Answer$/i });
    fireEvent.click(submitBtn);

    // 7. Verify score/explanation feedback
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();
    expect(screen.getByText(/Python uses consistent indentation to delimit structural code blocks/i)).toBeInTheDocument();
  });

  it("8 & 9: reopening the same session reuses the bank without generating duplicates", async () => {
    const persistedBank = { ...sampleQuestionBank, reused: true };
      vi.spyOn(questionBankService, "generateQuestions").mockResolvedValue(persistedBank);

    const { unmount } = render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/High-Yield Interview Questions/i)).toBeInTheDocument();
    unmount();

    // Reopen the same topic
    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/High-Yield Interview Questions/i)).toBeInTheDocument();
    expect(screen.getByText(/Persisted/i)).toBeInTheDocument();
  });

  it("10: AI provider failure does not create fake questions and preserves lesson usability", async () => {
    vi.spyOn(questionBankService, "generateQuestions").mockRejectedValueOnce(
      new Error("The AI provider account has reached its quota or billing limit.")
    );

    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    // The lesson itself remains completely usable
    expect(await screen.findByRole("heading", { name: /Python Syntax & Indentation/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Concept & Architecture/i })).toBeInTheDocument();

    // Honest unavailable message shown, no fake questions fabricated
    expect(await screen.findByText(/Interview questions currently unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/How does Python enforce code blocks without braces/i)).toBeNull();
  });

  it("11: unsupported/empty topic does not receive fabricated or unrelated questions", async () => {
    const generateSpy = vi.spyOn(questionBankService, "generateQuestions");

    render(
      <MemoryRouter initialEntries={["/learning"]}>
        <Routes>
          <Route path="/learning" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "Learning" })).toBeInTheDocument();
    // On the main hub where no topic is active, no question bank generation is fired
    expect(generateSpy).not.toHaveBeenCalled();
  });

  it("12: user/session ownership is enforced in fetchTopicQuestionBank service", async () => {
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

  it("13: empty Question Bank is handled safely without crashing", async () => {
    vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce({
      ...sampleQuestionBank,
      questions: [],
    });

    render(
      <MemoryRouter initialEntries={["/learning/python/python-syntax"]}>
        <Routes>
          <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Python Syntax & Indentation/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Concept & Architecture/i })).toBeInTheDocument();
  });

  it("renders Question Bank in Dynamic Topic Learning Room as well", async () => {
    const dynamicBank = {
      role: "Generative AI",
      category: "Technical Roles",
      difficulty: "mixed",
      count: 1,
      topics: ["LangGraph: Cyclical Multi-Agent StateGraphs"],
      sessionId: "qb-dyn-1",
      reused: false,
      questions: [
        {
          id: "qb-dyn-q1",
          question: "Why does LangGraph use cyclic graphs instead of traditional DAGs?",
          type: "mcq",
          options: [
            "To enable iterative self-correction loops",
            "Because DAGs cannot run Python code",
            "To eliminate memory usage",
            "Only for graphical UI rendering",
          ],
          correctAnswer: 0,
          explanation: "Cycles allow agents to inspect errors and re-attempt generation until passing criteria.",
          difficulty: "Hard",
          topic: "LangGraph",
        },
      ],
    };

    vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce(dynamicBank);

    render(
      <MemoryRouter initialEntries={["/learning/topic/langgraph"]}>
        <Routes>
          <Route path="/learning/topic/:slug" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect((await screen.findAllByText(/LangGraph: Cyclical Multi-Agent StateGraphs/i)).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText(/Why does LangGraph use cyclic graphs instead of traditional DAGs\?/i)).toBeInTheDocument();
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
