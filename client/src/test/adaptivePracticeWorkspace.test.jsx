import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PracticeCenterPage from "../pages/PracticeCenterPage";
import practiceService from "../services/practice.service";
import careerAgentService from "../services/careerAgent.service";
import { QUICK_PRACTICE_PRESETS } from "../services/practiceCenter";

const EMPTY_ADAPTIVE_OVERVIEW = {
  available: false,
  evidenceThreshold: { minAnswers: 5, minSessions: 2 },
  coachSummary: {
    headline: "Let's establish your Node.js baseline.",
    message: "I don't fabricate scores or mastery without completed attempts. Take a short baseline session so I can identify concept gaps and tailor difficulty.",
    actionLabel: "Start Node.js Baseline",
    confidence: "insufficient",
    whyThisPractice: {
      topicReason: "Selected Node.js as your starting focus aligned to Backend Engineer.",
      difficultyReason: "Insufficient practice history to adapt difficulty automatically.",
      weakConcepts: [],
      evidenceSummary: "0/5 answers · 0/2 sessions",
    },
  },
  learningProgress: {
    available: false,
    sessionsCount: 0,
    timeline: [],
    delta: null,
    direction: "unknown",
    headline: "Complete your first session to start tracking progress across attempts.",
  },
  overview: {
    hasHistory: false,
    sessions: 0,
    totalQuestions: 0,
    attemptedQuestions: 0,
    correctAnswers: 0,
    overallScore: null,
    overallAccuracy: null,
    trend: { available: false, direction: "unknown" },
    targetRole: "Backend Engineer",
    currentFocus: "Node.js",
    currentAdaptation: {
      topic: "Node.js",
      answered: 0,
      sessions: 0,
      requiredAnswers: 5,
      requiredSessions: 2,
      baseDifficulty: "medium",
      recommendedDifficulty: "medium",
      decision: "insufficient_evidence",
      evidenceSufficient: false,
      reason: "Complete at least 5 answered questions across 2 sessions in this topic before changing difficulty.",
    },
  },
  skillIntelligence: {
    strongSkills: [],
    improvingSkills: [
      {
        skill: "Node.js",
        type: "technical",
        questions: 0,
        answered: 0,
        score: null,
        accuracy: null,
        lastPracticedAt: null,
        evidenceSource: "Career Context Gap",
        needsBaseline: true,
      },
    ],
    weakConcepts: [],
    practicedTopics: [],
  },
  nextRecommendation: {
    topic: "Node.js",
    type: "technical",
    recommendedDifficulty: "medium",
    decision: "insufficient_evidence",
    evidenceSufficient: false,
    insufficientHistory: true,
    evidenceProgress: { answered: 0, requiredAnswers: 5, sessions: 0, requiredSessions: 2 },
    reason: "Insufficient practice history to adapt difficulty automatically.",
    previousPerformance: { available: false, score: null, accuracy: null, questions: 0, answered: 0, sessions: 0 },
    learningObjective: "Establish a verified Node.js baseline for Backend Engineer.",
  },
};

const POPULATED_ADAPTIVE_OVERVIEW = {
  available: true,
  evidenceThreshold: { minAnswers: 5, minSessions: 2 },
  coachSummary: {
    headline: "Let's reinforce SQL before raising the bar.",
    message: "Based on 6 answered questions across 2 sessions in SQL (33% accuracy at medium), I selected easy difficulty and prioritized Window Functions.",
    actionLabel: "Start SQL Reinforcement",
    confidence: "developing",
    whyThisPractice: {
      topicReason: "Chosen because your measured accuracy in SQL is 33% across 6 answered questions (especially Window Functions).",
      difficultyReason: "4 incorrect responses across 2 sessions indicate SQL needs reinforcement before increasing difficulty.",
      weakConcepts: ["Window Functions"],
      evidenceSummary: "6/5 answers · 2/2 sessions",
    },
  },
  learningProgress: {
    available: true,
    sessionsCount: 3,
    delta: 12,
    direction: "improving",
    headline: "Accuracy improved by +12% compared to your earlier sessions.",
    timeline: [
      { sessionId: "s-0", topic: "SQL", type: "technical", difficulty: "medium", score: 25, accuracy: 25, completedAt: "2026-12-25T10:00:00.000Z" },
      { sessionId: "s-1", topic: "SQL", type: "technical", difficulty: "medium", score: 33, accuracy: 33, completedAt: "2026-12-27T10:00:00.000Z" },
    ],
  },
  overview: {
    hasHistory: true,
    sessions: 3,
    totalQuestions: 15,
    attemptedQuestions: 15,
    correctAnswers: 11,
    overallScore: 73,
    overallAccuracy: 73,
    trend: { available: true, direction: "improving", difference: 12 },
    targetRole: "Full Stack Engineer",
    currentFocus: "SQL",
    currentAdaptation: {
      topic: "SQL",
      answered: 6,
      sessions: 2,
      requiredAnswers: 5,
      requiredSessions: 2,
      baseDifficulty: "medium",
      recommendedDifficulty: "easy",
      decision: "decrease",
      evidenceSufficient: true,
      reason: "4 incorrect responses across 2 sessions indicate SQL needs reinforcement before increasing difficulty.",
    },
  },
  skillIntelligence: {
    strongSkills: [
      {
        skill: "JavaScript",
        type: "technical",
        questions: 6,
        answered: 6,
        score: 100,
        accuracy: 100,
        lastPracticedAt: "2026-12-26T10:00:00.000Z",
        evidenceSource: "Practice History",
        adaptation: {
          topic: "JavaScript",
          answered: 6,
          sessions: 2,
          requiredAnswers: 5,
          requiredSessions: 2,
          recommendedDifficulty: "hard",
          decision: "increase",
          evidenceSufficient: true,
          reason: "Accuracy is 100% across 2 sessions.",
        },
      },
    ],
    improvingSkills: [
      {
        skill: "SQL",
        type: "technical",
        questions: 6,
        answered: 6,
        score: 33,
        accuracy: 33,
        lastPracticedAt: "2026-12-27T10:00:00.000Z",
        evidenceSource: "Practice History",
        adaptation: {
          topic: "SQL",
          answered: 6,
          sessions: 2,
          requiredAnswers: 5,
          requiredSessions: 2,
          recommendedDifficulty: "easy",
          decision: "decrease",
          evidenceSufficient: true,
          reason: "4 incorrect responses across 2 sessions indicate SQL needs reinforcement.",
        },
      },
    ],
    weakConcepts: [
      {
        concept: "Window Functions",
        topic: "SQL",
        type: "technical",
        incorrectCount: 3,
        answered: 4,
        accuracy: 25,
        lastPracticedAt: "2026-12-27T10:00:00.000Z",
      },
    ],
    practicedTopics: [
      {
        skill: "JavaScript",
        type: "technical",
        questions: 6,
        answered: 6,
        score: 100,
        accuracy: 100,
        lastPracticedAt: "2026-12-26T10:00:00.000Z",
        adaptation: {
          topic: "JavaScript",
          answered: 6,
          sessions: 2,
          requiredAnswers: 5,
          requiredSessions: 2,
          recommendedDifficulty: "hard",
          decision: "increase",
          evidenceSufficient: true,
          reason: "Accuracy is 100% across 2 sessions.",
        },
      },
      {
        skill: "SQL",
        type: "technical",
        questions: 6,
        answered: 6,
        score: 33,
        accuracy: 33,
        lastPracticedAt: "2026-12-27T10:00:00.000Z",
        adaptation: {
          topic: "SQL",
          answered: 6,
          sessions: 2,
          requiredAnswers: 5,
          requiredSessions: 2,
          recommendedDifficulty: "easy",
          decision: "decrease",
          evidenceSufficient: true,
          reason: "4 incorrect responses across 2 sessions indicate SQL needs reinforcement.",
        },
      },
    ],
  },
  nextRecommendation: {
    topic: "SQL",
    type: "technical",
    recommendedDifficulty: "easy",
    decision: "decrease",
    evidenceSufficient: true,
    insufficientHistory: false,
    evidenceProgress: { answered: 6, requiredAnswers: 5, sessions: 2, requiredSessions: 2 },
    reason: "4 incorrect responses across 2 sessions indicate SQL needs reinforcement before increasing difficulty.",
    previousPerformance: { available: true, score: 33, accuracy: 33, questions: 6, answered: 6, sessions: 2 },
    learningObjective: "Reinforce Window Functions in SQL to raise concept accuracy above 80%.",
  },
};

describe("Adaptive Practice Workspace (V3)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(careerAgentService, "getState").mockResolvedValue({
      targetRole: "Full Stack Engineer",
      analysis: { skillGaps: [{ skill: "SQL" }] },
    });
  });

  it("renders honest empty and insufficient-history state without fabricating scores", async () => {
    vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
    vi.spyOn(practiceService, "getPerformance").mockResolvedValue({ available: false, sessions: 0 });
    vi.spyOn(practiceService, "getAdaptiveOverview").mockResolvedValue(EMPTY_ADAPTIVE_OVERVIEW);

    render(
      <MemoryRouter>
        <PracticeCenterPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Personalized Practice")).toBeInTheDocument();
    expect(screen.getByText("AI Practice Coach")).toBeInTheDocument();
    expect(screen.getByText("Why This Practice?")).toBeInTheDocument();
    expect(screen.getByText("Your Skill Intelligence")).toBeInTheDocument();
    expect(screen.getByText("Calibrating Baseline")).toBeInTheDocument();
    expect(screen.getByText("0/5 answers · 0/2 sessions")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole("button", { name: /Start Node\.js Baseline/i }).length).toBeGreaterThanOrEqual(1);
  });

  it("displays populated skill intelligence, weak concepts, learning progress, and updates recommendation when selecting a skill", async () => {
    vi.spyOn(practiceService, "getHistory").mockResolvedValue([
      { sessionId: "s-1", type: "technical", topic: "SQL", difficulty: "medium", score: 33, correctAnswers: 2, totalQuestions: 6 },
    ]);
    vi.spyOn(practiceService, "getPerformance").mockResolvedValue({ available: true, sessions: 3, attemptedQuestions: 15, score: 73, accuracy: 73 });
    vi.spyOn(practiceService, "getAdaptiveOverview").mockResolvedValue(POPULATED_ADAPTIVE_OVERVIEW);

    render(
      <MemoryRouter>
        <PracticeCenterPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Reinforcement Step-Down")).toBeInTheDocument();
    expect(screen.getByText("6/5 answers · 2/2 sessions")).toBeInTheDocument();
    expect(screen.getByText("+12% across sessions")).toBeInTheDocument();
    expect(screen.getByText("Learning Progress")).toBeInTheDocument();

    // Switch to Weak Concepts tab
    fireEvent.click(screen.getByRole("tab", { name: /Weak Concepts \(1\)/i }));
    expect(await screen.findByText("Window Functions")).toBeInTheDocument();

    // Switch to Strong Skills tab and select JavaScript
    fireEvent.click(screen.getByRole("tab", { name: /Strong Skills \(1\)/i }));
    const panel = screen.getByRole("tabpanel");
    const jsButton = await within(panel).findByRole("button", { name: "JavaScript" });
    fireEvent.click(jsButton);

    expect(await screen.findByText("Stepping Up Difficulty")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start Adaptive JavaScript/i })).toBeInTheDocument();
  });

  it("supports immediate concept feedback, adaptive next-question replacement, and separated final evaluation", async () => {
    vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
    vi.spyOn(practiceService, "getPerformance").mockResolvedValue(null);
    vi.spyOn(practiceService, "getAdaptiveOverview").mockResolvedValue(POPULATED_ADAPTIVE_OVERVIEW);

    const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue({
      sessionId: "adaptive-sess-1",
      type: "technical",
      topic: "SQL",
      difficulty: "easy",
      adaptiveMode: true,
      questionSource: "AI",
      adaptation: POPULATED_ADAPTIVE_OVERVIEW.overview.currentAdaptation,
      questions: [
        {
          questionId: "sq-1",
          concept: "Window Functions",
          difficulty: "easy",
          question: "Which clause assigns an output window partition?",
          options: ["OVER (PARTITION BY ...)", "GROUP BY", "HAVING", "JOIN"],
        },
        {
          questionId: "sq-2",
          concept: "Joins",
          difficulty: "easy",
          question: "Initial placeholder next question?",
          options: ["INNER", "OUTER", "LEFT", "CROSS"],
        },
      ],
    });

    const answerSpy = vi.spyOn(practiceService, "submitAnswer").mockResolvedValue({
      sessionId: "adaptive-sess-1",
      questionId: "sq-1",
      selectedOption: "OVER (PARTITION BY ...)",
      correct: true,
      correctAnswer: "OVER (PARTITION BY ...)",
      concept: "Window Functions",
      explanation: "Window functions compute aggregates across partitions defined by OVER (PARTITION BY ...).",
      whyIncorrect: null,
      adaptationUpdate: {
        difficultyChanged: true,
        fromDifficulty: "easy",
        toDifficulty: "medium",
        reason: "Sustained accuracy on Window Functions — stepping up to medium difficulty.",
        nextQuestionReplaced: true,
        nextQuestionIndex: 1,
        nextQuestion: {
          questionId: "sq-adapted-2",
          type: "technical",
          topic: "SQL",
          difficulty: "medium",
          concept: "Window Frames",
          question: "Adapted medium question: What defines rows relative to current row in OVER()?",
          options: ["ROWS BETWEEN", "ORDER GROUP", "LIMIT BY", "HAVING OVER"],
        },
      },
    });

    const submitSpy = vi.spyOn(practiceService, "submitSession").mockResolvedValue({
      sessionId: "adaptive-sess-1",
      type: "technical",
      topic: "SQL",
      difficulty: "medium",
      score: 100,
      accuracy: 100,
      totalQuestions: 2,
      attemptedQuestions: 2,
      correctAnswers: 2,
      recommendedDifficulty: "medium",
      adaptation: {
        answered: 8,
        sessions: 3,
        requiredAnswers: 5,
        requiredSessions: 2,
        decision: "increase",
        evidenceSufficient: true,
        recommendedDifficulty: "medium",
        reason: "Accuracy improved across 3 sessions; ready to step up to medium.",
      },
      recommendations: ["Try medium difficulty or apply SQL in Coding Platform practice."],
      results: [
        {
          questionId: "sq-1",
          question: "Which clause assigns an output window partition?",
          options: ["OVER (PARTITION BY ...)", "GROUP BY", "HAVING", "JOIN"],
          selectedOption: "OVER (PARTITION BY ...)",
          correctAnswer: "OVER (PARTITION BY ...)",
          correct: true,
          isCorrect: true,
          explanation: "Window functions compute aggregates across partitions defined by OVER (PARTITION BY ...).",
        },
      ],
    });

    render(
      <MemoryRouter>
        <PracticeCenterPage />
      </MemoryRouter>
    );

    const startBtn = await screen.findByRole("button", { name: /Start Adaptive SQL/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "technical",
          topic: "SQL",
          difficulty: "adaptive",
          adaptiveMode: true,
          count: 10,
        })
      );
    });

    expect(await screen.findByText("Which clause assigns an output window partition?")).toBeInTheDocument();
    fireEvent.click(screen.getByText("OVER (PARTITION BY ...)"));

    const checkBtn = await screen.findByRole("button", { name: /Check Answer & Feedback/i });
    fireEvent.click(checkBtn);

    await waitFor(() => {
      expect(answerSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: "adaptive-sess-1",
          questionId: "sq-1",
          selectedOption: "OVER (PARTITION BY ...)",
        })
      );
    });

    expect(await screen.findByText(/Correct ✓ Concept Verified/i)).toBeInTheDocument();
    expect(screen.getByText(/Sustained accuracy on Window Functions/i)).toBeInTheDocument();

    // Advance to the dynamically replaced next question
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(await screen.findByText(/Adapted medium question: What defines rows relative to current row/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("ROWS BETWEEN"));
    fireEvent.click(screen.getByRole("button", { name: /Submit Test/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalled();
    });

    expect(await screen.findByText("Test Evaluation Complete")).toBeInTheDocument();
    expect(screen.getByText("AI Adaptation & Next Practice Recommendation")).toBeInTheDocument();
    expect(screen.getByText(/Accuracy improved across 3 sessions/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start Recommended Next Session/i })).toBeInTheDocument();

    // Dashboard stays hidden in dedicated workspace until user exits results
    expect(screen.queryByRole("button", { name: /Create Custom Test/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Done & Return/i })[0]);

    // Supporting controls remain preserved upon returning to dashboard
    expect(await screen.findByRole("button", { name: /Coding Arena/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create Custom Test/i })).toBeInTheDocument();
  });

  it("preserves Quick Practice presets, Create Custom Test builder, and Coding Arena navigation", async () => {
    vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
    vi.spyOn(practiceService, "getPerformance").mockResolvedValue({ available: false, sessions: 0 });
    vi.spyOn(practiceService, "getAdaptiveOverview").mockResolvedValue(EMPTY_ADAPTIVE_OVERVIEW);

    const createSpy = vi.spyOn(practiceService, "createSession").mockResolvedValue({
      sessionId: "quick-sess-1",
      type: QUICK_PRACTICE_PRESETS[0].type,
      topic: QUICK_PRACTICE_PRESETS[0].topic,
      difficulty: QUICK_PRACTICE_PRESETS[0].difficulty,
      questions: [
        {
          questionId: "qp-1",
          question: "Sample quick preset question?",
          options: ["A", "B", "C", "D"],
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/practice"]}>
        <Routes>
          <Route path="/practice" element={<PracticeCenterPage />} />
          <Route path="/coding" element={<div>Coding Arena Route Reached</div>} />
        </Routes>
      </MemoryRouter>
    );

    const firstPreset = QUICK_PRACTICE_PRESETS[0];
    const presetBtn = await screen.findByRole("button", {
      name: new RegExp(`${firstPreset.category}.*${firstPreset.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"),
    });
    fireEvent.click(presetBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: firstPreset.type,
          topic: firstPreset.topic,
          difficulty: firstPreset.difficulty || "medium",
        })
      );
    });

    expect(await screen.findByText("Sample quick preset question?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Exit Test/i }));
    expect(await screen.findByText("Exit Assessment?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Confirm Exit/i }));

    // Open Create Custom Test modal from the dashboard header and close it
    fireEvent.click(await screen.findByRole("button", { name: /Create Custom Test/i }));
    expect(await screen.findByRole("button", { name: /Generate Test/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));

    // Click Coding Arena CTA to verify route navigation remains intact
    fireEvent.click(screen.getByRole("button", { name: /Coding Arena/i }));
    expect(await screen.findByText("Coding Arena Route Reached")).toBeInTheDocument();
  });

  it("renders dedicated full-viewport assessment workspace with dashboard hidden, exit confirmation cancel/confirm, mobile navigator toggle, and keyboard radio selection", async () => {
    vi.spyOn(practiceService, "getHistory").mockResolvedValue([]);
    vi.spyOn(practiceService, "getPerformance").mockResolvedValue({ available: false, sessions: 0 });
    vi.spyOn(practiceService, "getAdaptiveOverview").mockResolvedValue(POPULATED_ADAPTIVE_OVERVIEW);
    vi.spyOn(practiceService, "createSession").mockResolvedValue({
      sessionId: "workspace-qa-1",
      type: "technical",
      topic: "SQL",
      difficulty: "adaptive",
      adaptiveMode: true,
      timeLimitMinutes: 10,
      questions: [
        {
          questionId: "wq-1",
          question: "What does DISTINCT do in SQL?",
          concept: "Query Basics",
          options: ["Deduplicates rows", "Sorts rows", "Joins tables", "Drops tables"],
        },
        {
          questionId: "wq-2",
          question: "Which join keeps unmatched left rows?",
          concept: "Joins",
          options: ["LEFT JOIN", "INNER JOIN", "CROSS JOIN", "SELF JOIN"],
        },
      ],
    });

    render(
      <MemoryRouter>
        <PracticeCenterPage />
      </MemoryRouter>
    );

    const startBtn = await screen.findByRole("button", { name: /Start Adaptive SQL/i });
    fireEvent.click(startBtn);

    const workspace = await screen.findByTestId("active-assessment-workspace");
    expect(workspace).toBeInTheDocument();
    expect(workspace.className).toMatch(/fixed/);
    expect(workspace.className).toMatch(/inset-0/);
    expect(workspace.className).toMatch(/h-\[100dvh\]/);
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));

    // Background Practice Center dashboard is hidden while session is active
    expect(screen.queryByText("Practice Categories")).not.toBeInTheDocument();
    expect(screen.queryByText("Practice History")).not.toBeInTheDocument();

    // Mobile collapsible Question Navigator toggle
    const mobileNavBtn = screen.getByRole("button", { name: /Question Navigator \(0\/2 Answered\)/i });
    expect(mobileNavBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(mobileNavBtn);
    expect(mobileNavBtn).toHaveAttribute("aria-expanded", "true");

    // Accessible radio selection via keyboard ArrowDown + Enter
    const firstOption = screen.getByRole("radio", { name: /Deduplicates rows/i });
    firstOption.focus();
    fireEvent.keyDown(firstOption, { key: "ArrowDown" });
    const secondOption = screen.getByRole("radio", { name: /Sorts rows/i });
    expect(document.activeElement).toBe(secondOption);
    fireEvent.keyDown(secondOption, { key: "Enter" });
    expect(secondOption).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /Question Navigator \(1\/2 Answered\)/i })).toBeInTheDocument();

    // Exit confirmation dialog: Continue Assessment keeps session open
    fireEvent.click(screen.getByRole("button", { name: /Exit Test/i }));
    expect(await screen.findByText("Exit Assessment?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continue Assessment/i }));
    expect(screen.queryByText("Exit Assessment?")).not.toBeInTheDocument();
    expect(screen.getByTestId("active-assessment-workspace")).toBeInTheDocument();

    // Confirm Exit restores dashboard and releases scroll lock
    fireEvent.click(screen.getByRole("button", { name: /Exit Test/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm Exit/i }));
    expect(await screen.findByText("Practice Categories")).toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});
