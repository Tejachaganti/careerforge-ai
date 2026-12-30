import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import InterviewPrepPage from "../pages/InterviewPrepPage";
import interviewService from "../services/interview.service";
import { ToastProvider } from "../context/ToastContext";

vi.mock("../hooks/useCareerAgent", () => ({
  useCareerAgent: () => ({
    career: { targetRole: "Backend Engineer", profile: { careerGoal: "Backend Engineer" } },
    loading: false,
  }),
}));

describe("Mock Interview Studio — Configuration, Adaptive Turn Flow & Final Report", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders full Studio configurator (experience level, specialization, coding category, resume checkbox) and submits dynamic session without static bypass", async () => {
    vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
    vi.spyOn(interviewService, "getContext").mockResolvedValue({
      targetRole: "Backend Engineer",
      experienceLevel: "senior",
      resumeAvailable: true,
      resumeSummary: { fileName: "resume_v3.pdf", skills: ["Node.js", "PostgreSQL", "Redis"] },
      weakSkills: ["Distributed Locking"],
      masteredSkills: ["REST Basics"],
    });
    vi.spyOn(interviewService, "getPerformance").mockResolvedValue({
      available: true,
      sessions: 2,
      overall: { score: 82, level: "good" },
      criteriaBreakdown: {
        technicalCorrectness: 84,
        relevance: 88,
        conceptualUnderstanding: 80,
        communicationClarity: 79,
        explanationQuality: 81,
        problemSolving: 83,
      },
      progression: [
        { sessionId: "s1", type: "technical", targetRole: "Backend Engineer", overallScore: 76 },
        { sessionId: "s2", type: "coding", targetRole: "Backend Engineer", overallScore: 88 },
      ],
      skillTracking: {
        weak: [{ skill: "Distributed Locking", masteryScore: 54, attemptCount: 2 }],
        mastered: [{ skill: "REST Basics", masteryScore: 91, attemptCount: 3 }],
        developing: [],
        proficient: [],
      },
      byType: { technical: { score: 76 }, coding: { score: 88 } },
    });
    vi.spyOn(interviewService, "getHistory").mockResolvedValue([]);

    const createSpy = vi.spyOn(interviewService, "createSession").mockResolvedValue({
      sessionId: "sess-studio-1",
      type: "coding",
      targetRole: "Backend Engineer",
      experienceLevel: "senior",
      difficulty: "medium",
      resumeContextUsed: true,
      questions: [
        {
          questionId: "q_dyn_1",
          question: "Design an LRU Cache with O(1) get/put.",
          category: "coding",
          difficulty: "medium",
          expectedTopics: ["hash map", "doubly linked list"],
          conceptTag: "LRU Cache",
        },
        {
          questionId: "q_dyn_2",
          question: "How do you prevent cache stampede in Redis?",
          category: "coding",
          difficulty: "hard",
          expectedTopics: ["singleflight", "probabilistic expiration"],
        },
      ],
    });
    vi.spyOn(interviewService, "startSession").mockResolvedValue({ status: "in_progress" });

    render(
      <MemoryRouter>
        <ToastProvider>
          <InterviewPrepPage />
        </ToastProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Using resume_v3.pdf/i)).toBeInTheDocument();
    expect(screen.getByText(/Exposure vs\. Mastery Tracker/i)).toBeInTheDocument();
    expect(screen.getByText(/Distributed Locking · 54%/i)).toBeInTheDocument();
    expect(screen.getByText(/✓ REST Basics · 91%/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByText("Coding & Problem Solving")[0]);
    fireEvent.change(screen.getByLabelText(/3\. Experience Level/i), { target: { value: "senior" } });
    fireEvent.change(screen.getByLabelText(/4\. Technical Specialization/i), {
      target: { value: "Distributed Systems" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Start AI Interview/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    const callArg = createSpy.mock.calls[0][0];
    expect(callArg.type).toBe("coding");
    expect(callArg.experienceLevel).toBe("senior");
    expect(callArg.specialization).toBe("Distributed Systems");
    expect(callArg.useResume).toBe(true);
    expect(callArg.adaptiveEnabled).toBe(true);
    expect(callArg.questions).toBeUndefined();
  });

  it("displays turn-by-turn adaptive feedback, adapts upcoming question, and renders 6-criteria report", async () => {
    vi.spyOn(interviewService, "getActiveSession").mockResolvedValue(null);
    vi.spyOn(interviewService, "getContext").mockResolvedValue({
      resumeAvailable: false,
      weakSkills: [],
      masteredSkills: [],
    });
    vi.spyOn(interviewService, "getPerformance").mockResolvedValue(null);
    vi.spyOn(interviewService, "getHistory").mockResolvedValue([]);

    vi.spyOn(interviewService, "createSession").mockResolvedValue({
      sessionId: "sess-adapt-2",
      type: "technical",
      targetRole: "Backend Engineer",
      experienceLevel: "mid",
      difficulty: "medium",
      questions: [
        {
          questionId: "q1",
          question: "Explain database indexing trade-offs.",
          category: "technical",
          difficulty: "medium",
          expectedTopics: ["B-Tree", "write amplification"],
        },
        {
          questionId: "q2",
          question: "Old static question 2",
          category: "technical",
          difficulty: "medium",
        },
      ],
    });
    vi.spyOn(interviewService, "startSession").mockResolvedValue({ status: "in_progress" });
    vi.spyOn(interviewService, "submitAnswer").mockResolvedValue({
      turnEvaluation: {
        questionId: "q1",
        score: 52,
        missingConcepts: ["write amplification"],
      },
      adaptation: {
        mode: "explore_missing_concept",
        reason: "Answer scored 52% — pivoting to explore write amplification.",
      },
      session: {
        sessionId: "sess-adapt-2",
        questions: [
          {
            questionId: "q1",
            question: "Explain database indexing trade-offs.",
            category: "technical",
            difficulty: "medium",
          },
          {
            questionId: "q2_adapted",
            question: "How does write amplification affect heavy insert throughput with multiple secondary indexes?",
            category: "technical",
            difficulty: "medium",
            conceptTag: "write amplification",
            adaptiveReason: "Probing missed concept from turn 1",
          },
        ],
      },
    });
    vi.spyOn(interviewService, "completeSession").mockResolvedValue({
      sessionId: "sess-adapt-2",
      type: "technical",
      targetRole: "Backend Engineer",
      difficulty: "medium",
      questions: [
        { questionId: "q1", question: "Explain database indexing trade-offs.", category: "technical" },
      ],
      answers: [{ questionId: "q1", answer: "Indexes speed up reads." }],
      evaluation: {
        overallScore: 68,
        technicalCorrectnessScore: 70,
        relevanceScore: 80,
        conceptualUnderstandingScore: 65,
        communicationClarityScore: 72,
        explanationQualityScore: 66,
        problemSolvingScore: 64,
        missingConcepts: ["write amplification"],
        repeatedMistakes: ["write amplification"],
        strengths: ["Clear summary of read speedups."],
        weakAreas: ["write amplification"],
        recommendations: ["Practice write-vs-read indexing trade-offs."],
        questionReviews: [
          {
            questionId: "q1",
            score: 68,
            whatWasGood: "Clear summary of read speedups.",
            whatWasMissing: "Missed write amplification cost.",
            suggestedImprovedAnswer: "Compare B-Tree read latency wins against WAL and index maintenance overhead.",
          },
        ],
        evaluationMetadata: {
          isAiEstimate: false,
          audioVoiceAnalyzed: false,
        },
        recommendedNextInterview: {
          type: "technical",
          difficulty: "medium",
          specialization: "write amplification",
          reason: "Reinforce missed indexing concepts.",
        },
      },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <InterviewPrepPage />
        </ToastProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Start AI Interview/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Start Interview/i }));

    // Turn 1 short answer (<10 words -> proceeds cleanly without follow-up)
    fireEvent.change(screen.getByPlaceholderText(/Type or speak your structured answer here/i), {
      target: { value: "Indexes use B-Trees to speed up read queries." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Answer/i }));

    // Adaptive feedback & adapted Question 2 appear
    expect(await screen.findByText(/Answer scored 52% — pivoting to explore write amplification/i)).toBeInTheDocument();
    expect(screen.getByText(/How does write amplification affect heavy insert throughput/i)).toBeInTheDocument();

    // Complete final question
    fireEvent.change(screen.getByPlaceholderText(/Type or speak your structured answer here/i), {
      target: { value: "Each extra index requires B-Tree page updates on inserts." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit & Finish Interview/i }));

    // Final 6-criteria report appears with honest non-biometric notice
    expect(await screen.findByText(/Interview Evaluation Report/i)).toBeInTheDocument();
    expect(screen.getByText(/Written Text Analysis Only/i)).toBeInTheDocument();
    expect(screen.getByText("Technical Correctness")).toBeInTheDocument();
    expect(screen.getByText("Conceptual Understanding")).toBeInTheDocument();
    expect(screen.getByText("Explanation Quality")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start Next Interview/i })).toBeInTheDocument();
  });
});
