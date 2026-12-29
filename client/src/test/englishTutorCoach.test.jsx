import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import api from "../services/api";
import CommunicationCoachPage from "../pages/CommunicationCoachPage";
import communicationService, { translateText } from "../services/communication.service";

describe("Communication & English Bilingual Tutor UI & Service Hardening", () => {
  beforeEach(() => {
    vi.spyOn(api, "get").mockImplementation((url) => {
      if (url === "/profile") {
        return Promise.resolve({ data: { targetRole: "Software Developer" } });
      }
      return Promise.resolve({ data: {} });
    });
    vi.spyOn(communicationService, "getPerformance").mockResolvedValue({
      available: false,
      completedSessions: 0,
      vocabularyCount: 0,
      trendStatus: "insufficient_data",
      speakingFluencyAvailable: false,
    });
    vi.spyOn(communicationService, "createSession").mockResolvedValue({
      sessionId: "comm-bilingual-1",
      mode: "casual",
      scenarioId: "daily",
      supportLanguage: "te",
      difficultyLevel: "beginner",
      openingMessage: "Hey! Great to connect with you today. What did you do yesterday?",
      openingMessageTranslation: "హాయ్! ఈ రోజు మీతో మాట్లాడటం చాలా బాగుంది. నిన్న మీరు ఏం చేశారు?",
      status: "in_progress",
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("calls dedicated /communication/translate endpoint instead of /ai/ask and strips leaked routing metadata", async () => {
    const postSpy = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: {
        translatedText:
          "General Career Assistant — No domain-specific trigger matched with sufficient confidence; routing safely to general career assistant. Target Role: Not specified Verified Skills: None recorded",
      },
    });

    const sanitized = await translateText({
      text: "Good morning! Let us review the architecture.",
      toLanguage: "te",
    });

    expect(postSpy).toHaveBeenCalledWith(
      "/communication/translate",
      expect.objectContaining({
        text: "Good morning! Let us review the architecture.",
        toLanguage: "te",
      })
    );
    expect(sanitized).not.toMatch(/General Career Assistant|No domain-specific trigger|Target Role:|Verified Skills:/i);
    expect(sanitized).toBe("Good morning! Let us review the architecture.");
  });

  it("displays English question + natural Telugu translation, expandable mistake details, and honest text-only mode indicator", async () => {
    vi.spyOn(communicationService, "sendTurn").mockResolvedValue({
      reply: "Sounds productive! What topic did you study in class?",
      replyTranslation: "చాలా బాగుంది! మీరు క్లాసులో ఏ అంశం చదివారు?",
      nextQuestion: "What topic did you study in class?",
      nextQuestionTranslation: "మీరు క్లాసులో ఏ అంశం చదివారు?",
      correctedSentence: "Yesterday I went to college.",
      correctedSentenceTranslation: "నిన్న నేను కాలేజీకి వెళ్ళాను.",
      improvedAnswer: "Yesterday, I attended all my college classes.",
      corrections: [
        {
          originalPhrase: "am go",
          correctedPhrase: "went",
          category: "tense",
          whyIncorrect: "'am go' cannot be used for past time actions.",
          grammarExplanation: "Use simple past 'went' for yesterday or completed past events.",
          example: "Last week, I went to the library.",
          explanationTranslation: "'yesterday' వంటి గతాన్ని సూచించే వాక్యాలలో 'went' ఉపయోగించాలి.",
        },
      ],
      grammarFeedback: ["Use simple past 'went' for yesterday or completed past events."],
      vocabularyFeedback: ["attended classes"],
      learningTip: "Match verb tense with time markers like yesterday.",
      learningTipTranslation: "సమయాన్ని సూచించే పదాలకు తగిన క్రియా కాలం వాడండి.",
      grammarScore: 84,
      vocabularyScore: 80,
      sentenceConstructionScore: 82,
      difficultyLevel: "beginner",
      fluencyEvaluatedFromSpeech: false,
      inputMode: "text",
    });

    render(
      <MemoryRouter initialEntries={["/communication"]}>
        <CommunicationCoachPage />
      </MemoryRouter>
    );

    // Initial AI English question + natural Telugu translation underneath
    expect(
      await screen.findByText(/Hey! Great to connect with you today\. What did you do yesterday\?/i)
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/హాయ్! ఈ రోజు మీతో మాట్లాడటం చాలా బాగుంది\. నిన్న మీరు ఏం చేశారు\?/i)
    ).toBeInTheDocument();

    // Honest text-only indicator (never fakes speaking fluency from text)
    expect(
      screen.getByText(/Text Practice \(Speak with Mic for fluency\)/i)
    ).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Type your response in English/i);
    fireEvent.change(input, { target: { value: "Yesterday I am go to college." } });
    fireEvent.click(screen.getByRole("button", { name: /Send/i }));

    // Corrected sentence + Telugu translation of corrected sentence appear
    expect(await screen.findByText("Sentence Feedback")).toBeInTheDocument();
    expect(screen.getByText(/"Yesterday I went to college\."/i)).toBeInTheDocument();
    expect(screen.getByText(/నిన్న నేను కాలేజీకి వెళ్ళాను\./i)).toBeInTheDocument();

    // Next AI question + Telugu translation appear
    expect(await screen.findByText(/Sounds productive! What topic did you study in class\?/i)).toBeInTheDocument();
    expect(screen.getByText(/చాలా బాగుంది! మీరు క్లాసులో ఏ అంశం చదివారు\?/i)).toBeInTheDocument();

    // Expandable mistake explanation details reveal rule, extra example, and Telugu explanation
    const detailsBtn = screen.getByRole("button", { name: /Mistake Explanation & Examples/i });
    expect(detailsBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(detailsBtn);
    expect(detailsBtn).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByText(/Last week, I went to the library\./i)).toBeInTheDocument();
    expect(screen.getByText(/'yesterday' వంటి గతాన్ని సూచించే వాక్యాలలో/i)).toBeInTheDocument();
  });

  it("recovers gracefully without internal leaks when sendTurn throws an error", async () => {
    vi.spyOn(communicationService, "sendTurn").mockRejectedValueOnce(
      new Error("Provider unavailable")
    );

    render(
      <MemoryRouter initialEntries={["/communication"]}>
        <CommunicationCoachPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Hey! Great to connect with you today/i)
    ).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Type your response in English/i);
    fireEvent.change(input, { target: { value: "I reviewed API logs yesterday." } });
    fireEvent.click(screen.getByRole("button", { name: /Send/i }));

    await waitFor(() => {
      expect(screen.getByText(/Could you share a bit more detail about that\?/i)).toBeInTheDocument();
    });
    expect(document.body.textContent).not.toMatch(/General Career Assistant|Target Role: Not specified|Verified Skills: None recorded/i);
  });
});
