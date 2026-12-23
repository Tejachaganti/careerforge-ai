import { describe, expect, it, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import YouTubeLearningPage from "../pages/YouTubeLearningPage"
import learningService from "../services/learning.service"

describe("YouTube Visible Full Transcript Component", () => {
  const mockA9Video = {
    _id: "yt-a9savjihnpo-test",
    contentId: "yt-a9savjihnpo-test",
    title: "SQL Full Course in Telugu | Complete SQL in 3.5 Hours | Vamsi Bhavani",
    skill: "sql",
    sourceUrl: "https://www.youtube.com/watch?v=A9SavjIHNPo",
    durationSeconds: 12116,
    processingStatus: "completed",
    metadata: {
      channel: "Vamsi Bhavani",
      language: "te",
      youtubeTutorIndex: {
        version: 2,
        source: "ai",
        videoId: "A9SavjIHNPo",
        conceptsExtracted: true,
      },
    },
    structuredSummary: {
      overview: "SQL Full Course in Telugu covering MySQL, table design, CRUD and constraints.",
      concepts: [
        "Database Management Systems (DBMS): Software to manage data in databases.",
        "Relational Data Model: Structured tables with rows and columns.",
      ],
      takeaways: ["Learn MySQL operations from scratch to hero."],
    },
    transcript: "4A మోటివేషన్ తో వచ్చి నేను స్టార్ట్ చేశాను. ఈరోజు మనం SQL నేర్చుకుందాం. MySQL Workbench install చేసుకుందాం.",
    segments: Array.from({ length: 120 }, (_, idx) => ({
      start: idx * 10,
      duration: 10,
      text:
        idx === 0
          ? "4A మోటివేషన్ తో వచ్చి నేను స్టార్ట్ చేశాను."
          : idx === 1
          ? "ఈరోజు మనం SQL నేర్చుకుందాం."
          : idx === 20
          ? "Relational databases use structured tables and primary keys."
          : idx === 50
          ? "MySQL Workbench download and installation on port 3306."
          : `Segment ${idx + 1} of SQL course explaining database operations.`,
    })),
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(learningService, "getUserContent").mockResolvedValue([mockA9Video])
    vi.spyOn(learningService, "getContent").mockResolvedValue(mockA9Video)
  })

  it("renders the dedicated transcript tab with accurate segment count and language badge", async () => {
    render(
      <MemoryRouter>
        <YouTubeLearningPage />
      </MemoryRouter>
    )

    // Wait for video title to appear
    expect((await screen.findAllByText(/SQL Full Course in Telugu/i)).length).toBeGreaterThanOrEqual(1)

    // Switch to Transcript Tab (5. Search Transcript)
    const transcriptTabBtn = screen.getByRole("button", { name: /5\. Search Transcript/i })
    expect(transcriptTabBtn).toBeInTheDocument()
    fireEvent.click(transcriptTabBtn)

    // Verify Transcript Header & Badges
    expect(screen.getByText("Original Video Transcript")).toBeInTheDocument()
    expect(screen.getAllByText("Telugu").length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText("120 Segments")).toBeInTheDocument()

    // Verifies original Telugu text is displayed on page 1
    expect(screen.getByText("4A మోటివేషన్ తో వచ్చి నేను స్టార్ట్ చేశాను.")).toBeInTheDocument()
    expect(screen.getByText("ఈరోజు మనం SQL నేర్చుకుందాం.")).toBeInTheDocument()
  })

  it("supports pagination across long transcripts without overloading DOM", async () => {
    render(
      <MemoryRouter>
        <YouTubeLearningPage />
      </MemoryRouter>
    )

    expect((await screen.findAllByText(/SQL Full Course in Telugu/i)).length).toBeGreaterThanOrEqual(1)
    const transcriptTabBtn = screen.getByRole("button", { name: /5\. Search Transcript/i })
    fireEvent.click(transcriptTabBtn)

    // Page 1 shows first 50 segments
    expect(screen.getByText("Showing 1–50 of 120 segments")).toBeInTheDocument()
    expect(screen.getAllByText("Page 1 of 3").length).toBeGreaterThanOrEqual(1)

    // Next page button navigation
    const nextBtns = screen.getAllByRole("button", { name: /Next/i })
    fireEvent.click(nextBtns[0])

    // Page 2 shows next 50 segments (51 to 100)
    expect(screen.getByText("Showing 51–100 of 120 segments")).toBeInTheDocument()
    expect(screen.getAllByText("Page 2 of 3").length).toBeGreaterThanOrEqual(1)
  })

  it("filters segments by search query and highlights matching text", async () => {
    render(
      <MemoryRouter>
        <YouTubeLearningPage />
      </MemoryRouter>
    )

    expect((await screen.findAllByText(/SQL Full Course in Telugu/i)).length).toBeGreaterThanOrEqual(1)
    const transcriptTabBtn = screen.getByRole("button", { name: /5\. Search Transcript/i })
    fireEvent.click(transcriptTabBtn)

    // Search for 'Primary'
    const searchInput = screen.getByPlaceholderText(/Search transcript text/i)
    fireEvent.change(searchInput, { target: { value: "Primary" } })

    // Matches segment 20
    expect(await screen.findByText(/matching "Primary"/i)).toBeInTheDocument()
    expect(screen.getByText(/Relational databases use structured tables and/i)).toBeInTheDocument()

    // Highlight mark element
    const markEl = document.querySelector("mark")
    expect(markEl).toBeInTheDocument()
    expect(markEl.textContent.toLowerCase()).toBe("primary")
  })

  it("makes every timestamp clickable and seeks embedded YouTube player", async () => {
    render(
      <MemoryRouter>
        <YouTubeLearningPage />
      </MemoryRouter>
    )

    expect((await screen.findAllByText(/SQL Full Course in Telugu/i)).length).toBeGreaterThanOrEqual(1)
    const transcriptTabBtn = screen.getByRole("button", { name: /5\. Search Transcript/i })
    fireEvent.click(transcriptTabBtn)

    // Timestamp button for segment 2 (at 0:10)
    const playButtons = screen.getAllByRole("button", { name: /Play video at/i })
    expect(playButtons.length).toBeGreaterThan(0)

    // Click play on segment 2
    fireEvent.click(playButtons[1])

    // Verifies iframe reloads with start parameter
    const iframe = document.querySelector("iframe")
    expect(iframe).toBeInTheDocument()
    expect(iframe.src).toMatch(/start=10/)
    expect(iframe.src).toMatch(/autoplay=1/)
  })
})
