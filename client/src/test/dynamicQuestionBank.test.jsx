import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  QUESTION_BANK_ROLES,
  CATEGORIES,
  getRolesByCategory,
  searchRoles,
  getRoleMetaById,
} from "../data/questionBankRoles.js";
import questionBankService from "../services/questionBank.service.js";
import GenerationControlsModal from "../components/learning/questionBank/GenerationControlsModal.jsx";
import GeneratedQuestionListView from "../components/learning/questionBank/GeneratedQuestionListView.jsx";

// Mock jsPDF
vi.mock("jspdf", () => {
  return {
    default: class MockJsPDF {
      constructor() {
        this.internal = {
          pageSize: { getWidth: () => 210, getHeight: () => 297 },
          getNumberOfPages: () => 2,
        };
        this.textCalls = [];
      }
      setFont() {}
      setFontSize() {}
      setTextColor() {}
      setDrawColor() {}
      setLineWidth() {}
      line() {}
      addPage() {}
      setPage() {}
      splitTextToSize(text) {
        return [text];
      }
      text(str) {
        this.textCalls.push(str);
      }
      save(filename) {
        this.savedFilename = filename;
      }
    },
  };
});

describe("Dynamic AI Question Bank - Role Metadata Registry", () => {
  it("defines all required categories and technical, CS, and placement roles", () => {
    expect(CATEGORIES.length).toBe(4);
    expect(QUESTION_BANK_ROLES.length).toBeGreaterThanOrEqual(28);

    // Verify key tracks
    const seRole = getRoleMetaById("software-engineer");
    expect(seRole).not.toBeNull();
    expect(seRole.title).toBe("Software Engineer");
    expect(seRole.suggestedTopics.length).toBeGreaterThan(0);

    const fullStack = getRoleMetaById("full-stack-developer");
    expect(fullStack).not.toBeNull();

    const dsaRole = getRoleMetaById("dsa");
    expect(dsaRole).not.toBeNull();
    expect(dsaRole.category).toBe("Core Computer Science");

    const aptitude = getRoleMetaById("aptitude");
    expect(aptitude).not.toBeNull();
    expect(aptitude.category).toBe("Placement Preparation");
  });

  it("filters roles by category correctly", () => {
    const tech = getRolesByCategory("technical");
    expect(tech.every((r) => r.category === "Technical Roles")).toBe(true);

    const cs = getRolesByCategory("core-cs");
    expect(cs.every((r) => r.category === "Core Computer Science")).toBe(true);

    const placement = getRolesByCategory("placement");
    expect(placement.every((r) => r.category === "Placement Preparation")).toBe(true);
  });

  it("searches roles by keyword across titles and suggested topics", () => {
    const py = searchRoles("python");
    expect(py.length).toBeGreaterThanOrEqual(1);
    expect(py[0].title).toBe("Python Developer");

    const topicSearch = searchRoles("TCP 3-Way Handshake");
    expect(topicSearch.length).toBeGreaterThanOrEqual(1);
    expect(topicSearch[0].id).toBe("computer-networks");
  });
});

describe("Dynamic AI Question Bank - PDF Export & Practice Mode Protection", () => {
  const sampleQuestions = [
    {
      id: "q-dyn-1",
      type: "mcq",
      difficulty: "Medium",
      topic: "System Design",
      question: "Which pattern provides horizontal read scaling?",
      options: ["Master-Slave Replication", "Monolithic DB", "Single Node", "No Indexing"],
      correctAnswer: 0,
      explanation: "Replicating data across read replicas distributes query load.",
      interviewTip: "Highlight read/write latency trade-offs.",
    },
    {
      id: "q-dyn-2",
      type: "descriptive",
      difficulty: "Hard",
      topic: "Concurrency",
      question: "Explain optimistic locking and when you would prefer it over pessimistic locking.",
      modelAnswer: "Optimistic locking checks version numbers on commit without acquiring exclusive row locks.",
      explanation: "Ideal for read-heavy systems with low collision frequency.",
      keyPoints: ["Version checks", "Non-blocking", "Retry mechanism"],
      interviewTip: "Mention ABA problem and database collision handling.",
    },
  ];

  it("exports PDF with clean sanitized filename and complete questions", () => {
    const result = questionBankService.exportQuestionsPDF({
      role: "Backend Developer",
      experienceLevel: "Intermediate",
      difficulty: "Hard",
      questions: sampleQuestions,
      includeAnswers: true,
    });

    expect(result.success).toBe(true);
    expect(result.filename).toBe("CareerForge-QuestionBank-BackendDeveloper.pdf");
  });

  it("throws clear error when attempting to export without questions", () => {
    expect(() => {
      questionBankService.exportQuestionsPDF({
        role: "Frontend Developer",
        questions: [],
      });
    }).toThrow(/No questions available to export/i);
  });
});

describe("Dynamic AI Question Bank - GenerationControlsModal", () => {
  const mockRole = {
    id: "software-engineer",
    title: "Software Engineer",
    category: "Technical Roles",
    icon: "FiCode",
    description: "System design, core data structures, algorithms.",
    suggestedTopics: ["System Design", "DSA & Algorithms", "Clean Code"],
  };

  it("renders configuration modal with suggested topic chips and selectors", () => {
    render(
      <GenerationControlsModal
        isOpen={true}
        onClose={vi.fn()}
        roleMeta={mockRole}
        onGenerated={vi.fn()}
      />
    );

    expect(screen.getByText("Software Engineer")).toBeTruthy();
    expect(screen.getByText("System Design")).toBeTruthy();
    expect(screen.getByText("DSA & Algorithms")).toBeTruthy();
    expect(screen.getByText("Intermediate")).toBeTruthy();
    expect(screen.getByText("Generate AI Questions")).toBeTruthy();
  });

  it("allows selecting topic chips and adding custom topics", () => {
    render(
      <GenerationControlsModal
        isOpen={true}
        onClose={vi.fn()}
        roleMeta={mockRole}
        onGenerated={vi.fn()}
      />
    );

    const topicChip = screen.getByText("System Design");
    fireEvent.click(topicChip);
    expect(screen.getByText("✓ System Design")).toBeTruthy();

    const customInput = screen.getByPlaceholderText(/Add custom topic/i);
    fireEvent.change(customInput, { target: { value: "Kafka Event Streaming" } });
    fireEvent.keyDown(customInput, { key: "Enter" });

    expect(screen.getByText(/Kafka Event Streaming/i)).toBeTruthy();
  });

  it("allows selecting question type (MCQ Only / Descriptive) and submits correct parameters", async () => {
    const mockGenerate = vi.spyOn(questionBankService, "generateQuestions").mockResolvedValueOnce({
      role: "Software Engineer",
      category: "Technical Roles",
      count: 5,
      questions: [{ id: "q1", question: "Test MCQ", type: "mcq" }],
    });
    const onGeneratedMock = vi.fn();

    render(
      <GenerationControlsModal
        isOpen={true}
        onClose={vi.fn()}
        roleMeta={mockRole}
        onGenerated={onGeneratedMock}
      />
    );

    // Select MCQ Only
    const mcqBtn = screen.getByText("MCQ Only");
    fireEvent.click(mcqBtn);

    // Click submit
    const submitBtn = screen.getByText("Generate AI Questions");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({
          role: "Software Engineer",
          category: "Technical Roles",
          questionType: "mcq",
        })
      );
      expect(onGeneratedMock).toHaveBeenCalled();
    });

    mockGenerate.mockRestore();
  });

  it("shows an actionable provider error without exposing provider diagnostics", async () => {
    vi.spyOn(questionBankService, "generateQuestions").mockRejectedValueOnce({
      response: { data: { code: "AI_CREDITS_EXHAUSTED", message: "The AI provider account has reached its quota or billing limit. Check the provider account and configured model.", providerCode: "insufficient_quota" } },
    });
    render(<GenerationControlsModal isOpen={true} onClose={vi.fn()} roleMeta={mockRole} onGenerated={vi.fn()} />);
    fireEvent.click(screen.getByText("Generate AI Questions"));
    await waitFor(() => expect(screen.getByText(/quota or billing limit/i)).toBeTruthy());
    expect(screen.queryByText(/insufficient_quota|authorization|bearer|sk-or-v1/i)).toBeNull();
  });
});

describe("Dynamic AI Question Bank - GeneratedQuestionListView & Practice Protection", () => {
  const mockGeneratedSet = {
    role: "Full Stack Developer",
    experienceLevel: "Intermediate",
    difficulty: "Mixed",
    count: 2,
    topics: ["React", "Node.js"],
    generatedAt: new Date().toISOString(),
    questions: [
      {
        id: "gen-1",
        type: "mcq",
        difficulty: "Medium",
        topic: "React",
        question: "What is the purpose of useEffect dependency array?",
        options: ["Trigger renders", "Control execution frequency", "Delete state", "Define routes"],
        correctAnswer: 1,
        explanation: "The dependency array determines when the effect hook should re-run.",
        interviewTip: "Explain stale closure risks with missing dependencies.",
      },
      {
        id: "gen-2",
        type: "descriptive",
        difficulty: "Hard",
        topic: "Node.js",
        question: "Explain the libuv threadpool and event loop relationship.",
        modelAnswer: "libuv offloads asynchronous I/O and CPU intensive operations to a background threadpool.",
        explanation: "Prevents blocking of the single JavaScript execution thread.",
        keyPoints: ["UV_THREADPOOL_SIZE", "File I/O", "Crypto & DNS"],
      },
    ],
  };

  it("renders generated questions list with Study and Practice mode buttons and Download PDF", () => {
    render(
      <GeneratedQuestionListView
        generatedSet={mockGeneratedSet}
        onBack={vi.fn()}
        onRegenerate={vi.fn()}
      />
    );

    expect(screen.getByText("Full Stack Developer Interview Questions")).toBeTruthy();
    expect(screen.getByText("Study Mode")).toBeTruthy();
    expect(screen.getByText("Practice Mode")).toBeTruthy();
    expect(screen.getByText("Download PDF")).toBeTruthy();
    expect(screen.getByText("Regenerate Questions")).toBeTruthy();
    expect(screen.getByText("What is the purpose of useEffect dependency array?")).toBeTruthy();
  });

  it("switches to Practice Mode and protects answers on Download PDF click", async () => {
    render(
      <GeneratedQuestionListView
        generatedSet={mockGeneratedSet}
        onBack={vi.fn()}
        onRegenerate={vi.fn()}
      />
    );

    // Switch to Practice Mode
    const practiceBtn = screen.getByText("Practice Mode");
    fireEvent.click(practiceBtn);

    // Click Download PDF
    const downloadBtn = screen.getByText("Download PDF");
    fireEvent.click(downloadBtn);

    // Verify Practice Mode Protection dialog appears
    expect(screen.getByText(/You are currently in/i)).toBeTruthy();
    expect(screen.getByText("Questions Only")).toBeTruthy();
    expect(screen.getByText("Questions + Answers")).toBeTruthy();
    expect(screen.getByText(/Protection Notice:/i)).toBeTruthy();
  });

  it("filters generated questions by Question Type (All, MCQ, Descriptive)", () => {
    render(
      <GeneratedQuestionListView
        generatedSet={mockGeneratedSet}
        onBack={vi.fn()}
        onRegenerate={vi.fn()}
      />
    );

    // Initial count: 2 questions
    expect(screen.getByText(/Showing 2 of 2 questions/i)).toBeTruthy();

    const typeFilter = screen.getByTestId("type-filter");
    expect(typeFilter).toBeTruthy();

    // Filter to MCQ only
    fireEvent.change(typeFilter, { target: { value: "mcq" } });
    expect(screen.getByText(/Showing 1 of 2 questions/i)).toBeTruthy();
    expect(screen.getByText("What is the purpose of useEffect dependency array?")).toBeTruthy();
    expect(screen.queryByText("Explain the libuv threadpool and event loop relationship.")).toBeNull();

    // Filter to Descriptive only
    fireEvent.change(typeFilter, { target: { value: "descriptive" } });
    expect(screen.getByText(/Showing 1 of 2 questions/i)).toBeTruthy();
    expect(screen.getByText("Explain the libuv threadpool and event loop relationship.")).toBeTruthy();
    expect(screen.queryByText("What is the purpose of useEffect dependency array?")).toBeNull();

    // Switch back to All
    fireEvent.change(typeFilter, { target: { value: "all" } });
    expect(screen.getByText(/Showing 2 of 2 questions/i)).toBeTruthy();
  });

  it("passes previousQuestions, category, and questionType on regenerate click", () => {
    const onRegenerateMock = vi.fn();
    render(
      <GeneratedQuestionListView
        generatedSet={{
          ...mockGeneratedSet,
          category: "Technical Roles",
          questionType: "all",
        }}
        onBack={vi.fn()}
        onRegenerate={onRegenerateMock}
      />
    );

    const regenBtn = screen.getByText("Regenerate Questions");
    fireEvent.click(regenBtn);

    expect(onRegenerateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "Full Stack Developer",
        category: "Technical Roles",
        previousQuestions: [
          "What is the purpose of useEffect dependency array?",
          "Explain the libuv threadpool and event loop relationship.",
        ],
      })
    );
  });

  it("displays partial warning notice honestly when present in generatedSet", () => {
    render(
      <GeneratedQuestionListView
        generatedSet={{
          ...mockGeneratedSet,
          warning: "Generated 2 strictly verified questions for your selection.",
        }}
        onBack={vi.fn()}
        onRegenerate={vi.fn()}
      />
    );

    expect(
      screen.getByText("Generated 2 strictly verified questions for your selection.")
    ).toBeTruthy();
  });
});

