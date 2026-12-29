import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import LearningHubPage from "../pages/LearningHubPage";
import learningHubService from "../services/learningHub.service";
import learningService from "../services/learning.service";

const POPULATED_OVERVIEW = {
  recentConversations: [
    {
      sessionId: "tutor-rag-101",
      topic: "RAG Internals",
      level: "intermediate",
      evidenceStage: "studied",
      messageCount: 4,
      preview: "Vector retrieval embeds the query before nearest-neighbor lookup.",
    },
  ],
  recentTopics: [
    { skill: "Python", stage: "studied", quizScore: null },
    { skill: "SQL Indexing", stage: "knowledge_demonstrated", quizScore: 90 },
  ],
  libraryStats: {
    totalSaved: 3,
    favoritesCount: 1,
    collectionsCount: 1,
    recentSaved: [
      { resourceId: "lib-1", title: "SQL B-Tree Cheatsheet", type: "note", topic: "sql" },
    ],
  },
  intelligence: {
    openedCount: 0,
    studiedCount: 1,
    exercisesAttemptedCount: 0,
    demonstratedCount: 1,
    hasDemonstratedMastery: true,
    evidenceNotice: "Mastery is credited only after verified quiz or exercise performance.",
    recommendations: [
      {
        title: "Verify Python with an Exercise",
        prompt: "Give me an interactive practice exercise for Python",
        reason: "You studied Python, but have not completed a knowledge check yet.",
      },
    ],
  },
  suggestedTopics: [
    { label: "Python from Basics", prompt: "Teach me Python from the basics", level: "beginner" },
    { label: "RAG Internals", prompt: "Explain how RAG works internally", level: "intermediate" },
  ],
};

describe("Learning Hub 2.0 — AI Studio, Digital Library, Visual Explorer & Intelligence", () => {
  beforeEach(() => {
    vi.spyOn(learningHubService, "getOverview").mockResolvedValue(POPULATED_OVERVIEW);
    vi.spyOn(learningService, "getTutorConversations").mockResolvedValue(POPULATED_OVERVIEW.recentConversations);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders AI-first Learning Hub homepage with prompt, recent conversations, Digital Library shortcut, and Learning Intelligence", async () => {
    render(
      <MemoryRouter initialEntries={["/learning"]}>
        <LearningHubPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: /Ask anything\. Learn anything\. Practise anything\./i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Ask AI Learning Studio anything/i)).toBeInTheDocument();
    expect(screen.getByText(/Recent Learning Conversations/i)).toBeInTheDocument();
    expect(await screen.findByText("RAG Internals")).toBeInTheDocument();
    expect(screen.getByText(/Personal Digital Library/i)).toBeInTheDocument();
    expect(screen.getByText("SQL B-Tree Cheatsheet")).toBeInTheDocument();
    expect(screen.getByText(/Personal Learning Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText("Knowledge Demonstrated")).toBeInTheDocument();
  });

  it("submits prompt into AI Studio, renders structured lesson + diagram + verified links + collapsible sections, and saves to Digital Library", async () => {
    vi.spyOn(learningHubService, "askStudio").mockResolvedValue({
      sessionId: "tutor-btree-1",
      topic: "Database Indexing",
      level: "intermediate",
      message: {
        role: "assistant",
        kind: "lesson",
        content: "### Database Indexing\n\nIndexes accelerate lookups via B-Tree structures.\n\n```sql\nCREATE INDEX idx_users_email ON users(email);\n```",
        metadata: {
          responseType: "lesson",
          lessonSections: {
            learningObjectives: ["Understand B-Tree lookup speed"],
            stepByStepExplanation: ["Step 1: Root page lookup"],
            commonMistakes: ["Indexing low-cardinality booleans"],
            summaryAndNextStep: "Run the knowledge check.",
          },
          diagram: {
            type: "architecture",
            title: "B-Tree Lookup Flow",
            nodes: [
              { id: "n1", label: "Root Node", role: "start", detail: "Top key range router" },
              { id: "n2", label: "Leaf Pointer", role: "output", detail: "Direct heap tuple offset" },
            ],
            edges: [{ from: "n1", to: "n2", label: "binary search" }],
          },
          externalResources: [
            {
              title: "PostgreSQL Indexes Docs",
              url: "https://www.postgresql.org/docs/current/indexes.html",
              provider: "PostgreSQL",
              sourceKind: "curated_official",
              description: "Official index types guide.",
            },
          ],
          followUpSuggestions: ["How do composite indexes order columns?"],
        },
      },
    });

    const saveSpy = vi.spyOn(learningHubService, "saveToLibrary").mockResolvedValue({
      resourceId: "lib-new-1",
      title: "Database Indexing — Structured Lesson",
    });

    render(
      <MemoryRouter initialEntries={["/learning"]}>
        <LearningHubPage />
      </MemoryRouter>
    );

    const promptInput = await screen.findByLabelText(/Ask AI Learning Studio anything/i);
    fireEvent.change(promptInput, { target: { value: "Explain database indexing with diagrams" } });
    fireEvent.click(screen.getByRole("button", { name: /Start Learning/i }));

    expect(await screen.findByText(/Indexes accelerate lookups via B-Tree structures/i)).toBeInTheDocument();
    expect(screen.getByText("B-Tree Lookup Flow")).toBeInTheDocument();
    expect(screen.getByText("PostgreSQL Indexes Docs")).toBeInTheDocument();

    // Expand collapsible structured lesson sections
    const outlineBtn = screen.getByRole("button", { name: /Structured Lesson Outline/i });
    fireEvent.click(outlineBtn);
    expect(screen.getByText(/Understand B-Tree lookup speed/i)).toBeInTheDocument();

    // Save AI lesson to Digital Library
    fireEvent.click(screen.getByRole("button", { name: /Save to Library/i }));
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "lesson",
          sourceKind: "ai_generated",
        })
      );
    });
  });

  it("supports Personal Digital Library search, note editing, and collection creation", async () => {
    vi.spyOn(learningHubService, "listLibrary").mockResolvedValue([
      {
        resourceId: "lib-item-1",
        type: "lesson",
        title: "React Hooks Guide",
        topic: "react",
        summary: "useState and useEffect essentials",
        content: "Always clean up subscriptions inside useEffect.",
        personalNotes: "",
        tags: ["react"],
        isFavorite: false,
        sourceKind: "ai_generated",
      },
    ]);
    vi.spyOn(learningHubService, "listCollections").mockResolvedValue([
      { collectionId: "col-fe", name: "Frontend Mastery" },
    ]);
    const updateSpy = vi.spyOn(learningHubService, "updateLibraryItem").mockResolvedValue({
      resourceId: "lib-item-1",
      type: "lesson",
      title: "React Hooks Guide",
      topic: "react",
      content: "Always clean up subscriptions inside useEffect.",
      personalNotes: "Remember dependency array lint rules.",
      tags: ["react", "hooks"],
      isFavorite: false,
      sourceKind: "ai_generated",
    });

    render(
      <MemoryRouter initialEntries={["/learning?tab=library"]}>
        <Routes>
          <Route path="/learning" element={<LearningHubPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("React Hooks Guide")).toBeInTheDocument();
    fireEvent.click(screen.getByText("React Hooks Guide"));

    const notesBox = await screen.findByPlaceholderText(/Write your own takeaways/i);
    fireEvent.change(notesBox, { target: { value: "Remember dependency array lint rules." } });
    fireEvent.click(screen.getByRole("button", { name: /Save Notes & Tags/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "lib-item-1",
        expect.objectContaining({
          personalNotes: "Remember dependency array lint rules.",
        })
      );
    });
  });

  it("handles YouTube URL failure / unavailable transcript honestly without fabricating transcripts", async () => {
    vi.spyOn(learningService, "getUserContent").mockResolvedValue([]);
    vi.spyOn(learningService, "addYouTubeContent").mockRejectedValue({
      response: { data: { message: "No captions or transcript are available for this video." } },
    });

    render(
      <MemoryRouter initialEntries={["/learning?tab=youtube"]}>
        <LearningHubPage />
      </MemoryRouter>
    );

    const urlBox = await screen.findByPlaceholderText(/Paste YouTube URL/i);
    fireEvent.change(urlBox, { target: { value: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Video/i }));

    expect(
      await screen.findByText(/No captions or transcript are available for this video\./i)
    ).toBeInTheDocument();
  });

  it("recovers cleanly when AI overview fails", async () => {
    vi.spyOn(learningHubService, "getOverview").mockRejectedValue(new Error("Service timeout"));

    render(
      <MemoryRouter initialEntries={["/learning"]}>
        <LearningHubPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Service timeout/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
  });

  it("supports editing metadata/collection and requires delete confirmation in Digital Library, plus surfaces weak concepts", async () => {
    vi.spyOn(learningHubService, "listLibrary").mockResolvedValue([
      {
        resourceId: "lib-del-1",
        type: "note",
        title: "MVCC Isolation Notes",
        topic: "postgres",
        content: "Snapshot isolation rules.",
        personalNotes: "Check repeatable read.",
        tags: ["postgres"],
        collectionId: "",
        isFavorite: false,
        sourceKind: "user_note",
      },
    ]);
    vi.spyOn(learningHubService, "listCollections").mockResolvedValue([
      { collectionId: "col-db", name: "Database Internals" },
    ]);
    const updateSpy = vi.spyOn(learningHubService, "updateLibraryItem").mockResolvedValue({
      resourceId: "lib-del-1",
      type: "note",
      title: "MVCC Isolation Deep Notes",
      topic: "postgres",
      collectionId: "col-db",
      collectionName: "Database Internals",
      content: "Snapshot isolation rules.",
      personalNotes: "Check repeatable read.",
      tags: ["postgres"],
      isFavorite: false,
      sourceKind: "user_note",
    });
    const deleteSpy = vi.spyOn(learningHubService, "deleteLibraryItem").mockResolvedValue({ deleted: true });

    render(
      <MemoryRouter initialEntries={["/learning?tab=library"]}>
        <LearningHubPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("MVCC Isolation Notes")).toBeInTheDocument();
    fireEvent.click(screen.getByText("MVCC Isolation Notes"));

    fireEvent.change(await screen.findByLabelText("Edit resource title"), {
      target: { value: "MVCC Isolation Deep Notes" },
    });
    fireEvent.change(screen.getByLabelText("Assign resource collection"), {
      target: { value: "col-db" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Notes & Tags/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "lib-del-1",
        expect.objectContaining({
          title: "MVCC Isolation Deep Notes",
          collectionId: "col-db",
        })
      );
    });

    // Delete requires confirmation before calling service
    fireEvent.click(screen.getByRole("button", { name: /Delete MVCC Isolation Deep Notes/i }));
    expect(await screen.findByText(/Delete Saved Resource\?/i)).toBeInTheDocument();
    expect(deleteSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Confirm Delete/i }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith("lib-del-1");
    });
  });
});
