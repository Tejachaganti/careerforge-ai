import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  ALL_ROLES,
  getQuestionBankStats,
  getRoleById,
  getAllQuestionsFlat,
} from "../data/questionBank/index.js";
import questionBankService from "../services/questionBank.service.js";
import QuestionCard from "../components/learning/questionBank/QuestionCard.jsx";
import QuestionBankHub from "../components/learning/questionBank/QuestionBankHub.jsx";

describe("Question Bank - Data Integrity & Stats", () => {
  it("verifies all roles have valid structure and non-empty topics", () => {
    expect(ALL_ROLES.length).toBeGreaterThanOrEqual(20);

    ALL_ROLES.forEach((role) => {
      expect(role.id).toBeDefined();
      expect(role.title).toBeTruthy();
      expect(role.category).toBeTruthy();
      expect(role.icon).toBeTruthy();
      expect(Array.isArray(role.topics)).toBe(true);
      expect(role.topics.length).toBeGreaterThan(0);
    });
  });

  it("verifies all questions have verified structure, correct types, and answers", () => {
    const allQuestions = getAllQuestionsFlat();
    expect(allQuestions.length).toBeGreaterThan(50);

    allQuestions.forEach((q) => {
      expect(q.id).toBeTruthy();
      expect(q.question).toBeTruthy();
      expect(["mcq", "descriptive"]).toContain(q.type);
      expect(["Easy", "Medium", "Hard"]).toContain(q.difficulty);

      if (q.type === "mcq") {
        expect(Array.isArray(q.options)).toBe(true);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(typeof q.correctAnswer).toBe("number");
        expect(q.correctAnswer).toBeGreaterThanOrEqual(0);
        expect(q.correctAnswer).toBeLessThan(q.options.length);
        expect(q.explanation).toBeTruthy();
      } else {
        expect(q.modelAnswer).toBeTruthy();
      }
    });
  });

  it("verifies the 6 primary tracks exist with verified questions", () => {
    const primaryTrackIds = [
      "software-engineer",
      "full-stack-developer",
      "java-developer",
      "python-developer",
      "qa-engineer",
      "aptitude",
    ];

    primaryTrackIds.forEach((trackId) => {
      const role = getRoleById(trackId);
      expect(role, `Role ${trackId} should exist`).not.toBeNull();
      const questionCount = (role.topics || []).reduce(
        (sum, t) => sum + (t.questions?.length || 0),
        0
      );
      expect(questionCount, `Role ${trackId} should have verified questions`).toBeGreaterThan(0);
    });
  });

  it("calculates accurate statistics derived strictly from actual question data", () => {
    const stats = getQuestionBankStats();
    expect(stats.totalRoles).toBe(ALL_ROLES.length);
    expect(stats.totalQuestions).toBe(stats.mcqCount + stats.descriptiveCount);
    expect(stats.totalQuestions).toBeGreaterThan(50);
  });
});

describe("Question Bank - Service Layer", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("retrieves filtered roles by category and search keyword", () => {
    const techRoles = questionBankService.getRoles({ category: "technical" });
    expect(techRoles.length).toBeGreaterThan(5);

    const csRoles = questionBankService.getRoles({ category: "core-cs" });
    expect(csRoles.length).toBeGreaterThan(3);

    const searchMatch = questionBankService.getRoles({ search: "python" });
    expect(searchMatch.length).toBeGreaterThanOrEqual(1);
    expect(searchMatch[0].title.toLowerCase()).toContain("python");
  });

  it("manages browser-local bookmarks in localStorage", () => {
    expect(questionBankService.getBookmarks()).toEqual([]);
    expect(questionBankService.isBookmarked("q-1")).toBe(false);

    questionBankService.toggleBookmark("q-1");
    expect(questionBankService.isBookmarked("q-1")).toBe(true);
    expect(questionBankService.getBookmarks()).toContain("q-1");

    questionBankService.toggleBookmark("q-1");
    expect(questionBankService.isBookmarked("q-1")).toBe(false);
  });

  it("records browser-local practice attempts", () => {
    const attempt = questionBankService.recordAttempt("q-101", {
      type: "mcq",
      selectedOption: 2,
      isCorrect: true,
    });

    expect(attempt.isCorrect).toBe(true);
    expect(attempt.selectedOption).toBe(2);

    const saved = questionBankService.getAttempt("q-101");
    expect(saved.isCorrect).toBe(true);
  });

  it("resolves Custom Role matching curated questions with honest fallback", async () => {
    const custom = await questionBankService.resolveCustomRole("Distributed Systems Engineer", {
      useAi: false,
    });

    expect(custom.id).toContain("custom-distributed-systems-engineer");
    expect(custom.title).toBe("Distributed Systems Engineer");
    expect(custom.topics.length).toBeGreaterThan(0);
    expect(custom.topics[0].questions.length).toBeGreaterThan(0);
  });
});

describe("Question Bank - UI Components", () => {
  const sampleMcq = {
    id: "test-mcq-1",
    type: "mcq",
    question: "What is 2 + 2?",
    options: ["3", "4", "5", "6"],
    correctAnswer: 1,
    explanation: "Basic addition: 2 plus 2 equals 4.",
    difficulty: "Easy",
    topic: "Math",
  };

  const sampleDescriptive = {
    id: "test-desc-1",
    type: "descriptive",
    question: "Explain the ACID properties of databases.",
    modelAnswer: "Atomicity, Consistency, Isolation, and Durability.",
    difficulty: "Medium",
    topic: "Databases",
    keyPoints: ["Atomicity: all or nothing", "Isolation: concurrent safety"],
    interviewTip: "Mention isolation levels like Serializable.",
  };

  it("renders MCQ question in Study Mode with correct answer highlighted", () => {
    render(
      <QuestionCard
        question={sampleMcq}
        mode="study"
        isBookmarked={false}
      />
    );

    expect(screen.getByText("What is 2 + 2?")).toBeTruthy();
    expect(screen.getByText("Correct Answer")).toBeTruthy();
    expect(screen.getByText("Basic addition: 2 plus 2 equals 4.")).toBeTruthy();
  });

  it("renders MCQ question in Practice Mode and handles option selection", () => {
    let recorded = null;
    render(
      <QuestionCard
        question={sampleMcq}
        mode="practice"
        isBookmarked={false}
        onRecordAttempt={(id, d) => {
          recorded = d;
        }}
      />
    );

    // Should NOT show explanation initially
    expect(screen.queryByText("Basic addition: 2 plus 2 equals 4.")).toBeNull();

    // Select option 4 (index 1)
    const optionBtn = screen.getByText("4");
    fireEvent.click(optionBtn);

    // Click Check Answer
    const submitBtn = screen.getByText(/Check Answer/i);
    fireEvent.click(submitBtn);

    // Now explanation is revealed and Correct banner shown
    expect(screen.getByText("Correct!")).toBeTruthy();
    expect(screen.getByText("Basic addition: 2 plus 2 equals 4.")).toBeTruthy();
    expect(recorded).not.toBeNull();
    expect(recorded.isCorrect).toBe(true);
  });

  it("renders Descriptive question with model answer and tips in Study Mode", () => {
    render(
      <QuestionCard
        question={sampleDescriptive}
        mode="study"
        isBookmarked={false}
      />
    );

    expect(screen.getByText("Explain the ACID properties of databases.")).toBeTruthy();
    expect(screen.getByText("Atomicity, Consistency, Isolation, and Durability.")).toBeTruthy();
    expect(screen.getByText("Atomicity: all or nothing")).toBeTruthy();
    expect(screen.getByText(/Mention isolation levels like Serializable/)).toBeTruthy();
  });

  it("renders QuestionBankHub landing page with heading, stats, and role cards", () => {
    render(<QuestionBankHub />);

    expect(screen.getByText("Professional Question Bank")).toBeTruthy();
    expect(
      screen.getByText(
        "Prepare for interviews and assessments with organized questions, answers, explanations, and examples."
      )
    ).toBeTruthy();
    expect(screen.getByPlaceholderText(/Search by role, topic/i)).toBeTruthy();

    // Custom Role card present
    expect(screen.getByText("Custom Role")).toBeTruthy();
    // Software Engineer card present
    expect(screen.getByText("Software Engineer")).toBeTruthy();
  });
});

