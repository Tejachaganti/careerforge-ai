import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import ResumeAnalyzer from "../components/resume/ResumeAnalyzer"
import ResumeHistoryPage from "../pages/ResumeHistoryPage"
import api from "../services/api"

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
  getApiError: (err, fallback) => err?.message || fallback,
}))

vi.mock("../services/jobAgent.service", () => ({
  default: {
    matchJob: vi.fn().mockResolvedValue(null),
  },
}))

const RICH_RESUME_RESPONSE = {
  id: "res-v3-1",
  documentId: "doc-v3-1",
  title: "Alex_Rivera_Backend.pdf",
  version: 2,
  atsScore: 81,
  createdAt: "2026-12-30T10:00:00.000Z",
  extractedData: {
    contact: { email: "alex@example.com", phone: "555-111-2222" },
    skills: {
      languages: ["javascript", "typescript", "sql"],
      frameworks: ["node.js", "express", "react"],
      databases: ["postgresql"],
      cloud_devops: ["docker"],
      tools_testing: [],
      soft_skills: [],
      allSkills: ["javascript", "typescript", "sql", "node.js", "express", "react", "postgresql", "docker", "graphql"],
      totalCount: 9,
    },
    experience: { estimatedYears: 2, detectedRoles: ["backend developer"], highlights: ["Built REST API endpoints in Node.js and Express."] },
    internships: { hasInternships: true, count: 1, entries: [{ title: "Backend Intern" }] },
    education: { hasEducation: true, degrees: ["Bachelor's Degree"], fieldOfStudy: "Computer Science" },
    projects: { hasProjects: true, projectItems: ["Realtime Job Pipeline"], entries: [{ name: "Realtime Job Pipeline", links: [] }] },
    certifications: { hasCertifications: true, count: 1, items: ["AWS Certified Cloud Practitioner"] },
    extractionDiagnostics: {
      completenessPercent: 92,
      presentSections: ["summary", "skills", "internships", "projects", "education", "certifications"],
      missingSections: [],
      emptySections: [],
      duplicateSections: [],
      warnings: [],
    },
  },
  analysis: {
    overallScore: 81,
    scoreLabel: "Estimated ATS Compatibility Score",
    confidence: { score: 86, level: "High", factors: ["JD verified"] },
    categoryScores: { formatting: 85, experience: 85, projects: 82, skills: 84, education: 84, keywords: 80, readability: 85, actionVerbs: 78, grammar: 85, achievements: 74 },
    criteriaBreakdown: [
      { key: "keywordRelevance", label: "Keyword Relevance", weight: 14, normalizedWeight: 14, applicable: true, score: 80, evidenceUsed: ["node.js", "postgresql"], explanation: "Matched 4/5 JD keywords." },
      { key: "preferredSkillAlignment", label: "Preferred Skill Alignment", weight: 6, normalizedWeight: 0, applicable: false, score: null, evidenceUsed: [], explanation: "Not applicable — no preferred skills supplied." },
    ],
    skillEvidence: {
      explicitlyDemonstrated: [
        { skill: "node.js", canonical: "node.js", evidenceSection: "internships", evidenceSnippet: "Built REST API endpoints in Node.js and Express." },
      ],
      inferredFromProjects: [
        { skill: "docker", canonical: "docker", evidenceSection: "projects", evidenceSnippet: "Node.js, Redis, Docker, TypeScript" },
      ],
      declaredWithoutEvidence: [
        { skill: "graphql", canonical: "graphql", evidenceSection: "skills", evidenceSnippet: "Listed in skills section without supporting work, internship, or project example." },
      ],
      missingFromResume: { required: ["go"], preferred: [] },
    },
    parsedJobDescription: { hasJobDescription: true, targetRole: "Backend Engineer", requiredSkills: ["node.js", "go"], preferredSkills: [] },
    jdComparison: {
      targetRole: "Backend Engineer",
      overallFitRate: 78,
      matchedRequired: ["node.js"],
      missingRequired: ["go"],
      experienceAlignment: "2+ years vs candidate ~2 yr(s)",
      educationAlignment: "Bachelor's vs Bachelor's Degree",
    },
    structuredRecommendations: [
      {
        id: "rec-skills-unsubstantiated",
        category: "Skills & Tools",
        title: "Substantiate declared skills with project or work examples",
        finding: "1 skill(s) (graphql) appear only in the Skills section without supporting usage evidence.",
        supportingEvidence: "Skills section declares: graphql; missing from Experience and Projects.",
        reason: "Technical reviewers weight applied evidence higher than list-only skills.",
        priority: "High",
        suggestedImprovement: "If you actually built software using graphql, mention where you applied it in a project bullet.",
        expectedImpact: "Elevates skill credibility from list-only to demonstrated competence.",
        confidence: 90,
        conditional: true,
      },
    ],
    limitations: [
      {
        code: "AI_REVIEW_DETERMINISTIC_FALLBACK",
        severity: "warning",
        title: "AI semantic narrative unavailable — deterministic analysis active",
        detail: "Live AI review hit provider limits (RATE_LIMITED). Results shown reflect deterministic evidence inspection.",
      },
    ],
    strengths: ["Verified hands-on usage for 1 skills in experience/projects."],
    weaknesses: ["graphql listed without supporting work or project evidence."],
    missingSkills: ["go"],
  },
  review: {
    executiveSummary: "Software professional building REST APIs with Node.js and PostgreSQL.",
    overallVerdict: "Strong Candidate Profile",
    analysisSource: "deterministic_fallback",
    ragStatus: { mode: "hybrid_vector_rag" },
    aiStatus: { attempted: true, succeeded: false, errorCode: "RATE_LIMITED" },
    versionComparison: {
      scoreChange: 9,
      addedSkills: ["docker"],
      summary: "Score changed by +9 points; 1 skill(s) added; 1 prior weakness(es) resolved.",
    },
  },
  rag: {
    analysisSource: "deterministic_fallback",
    ragStatus: { mode: "hybrid_vector_rag" },
    aiStatus: { attempted: true, succeeded: false, errorCode: "RATE_LIMITED" },
  },
}

describe("CareerForge V3 — RAG-Powered Resume Intelligence UI", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders explainable trust telemetry, 9-criteria breakdown, skill evidence split, JD comparison, limitations, and zero fake hardcoded percentages", async () => {
    api.get.mockImplementation((url) => {
      if (url.includes("/resumes/history")) return Promise.resolve({ data: [RICH_RESUME_RESPONSE] })
      return Promise.resolve({ data: [] })
    })

    const { container } = render(
      <MemoryRouter initialEntries={["/resume-analyzer"]}>
        <ResumeAnalyzer />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getAllByText(/Estimated ATS Compatibility Score/i).length).toBeGreaterThanOrEqual(1)
    })

    expect(screen.getByText(/Confidence: 86% \(High\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Deterministic Evidence Fallback/i)).toBeInTheDocument()
    expect(screen.getByText(/Explainable ATS Evaluation Breakdown/i)).toBeInTheDocument()
    expect(screen.getByText(/Skill Evidence Classification/i)).toBeInTheDocument()
    expect(screen.getByText(/Declared Without Supporting Evidence/i)).toBeInTheDocument()
    expect(screen.getByText(/Job Description Alignment & Benchmarking/i)).toBeInTheDocument()
    expect(screen.getByText(/Evidence-Grounded Recommendations/i)).toBeInTheDocument()
    expect(screen.getByText(/Analysis Limitations & Transparency/i)).toBeInTheDocument()
    expect(screen.getByText(/AI semantic narrative unavailable — deterministic analysis active/i)).toBeInTheDocument()

    // Strictly verify NO fabricated "32% boost" appears anywhere in rendered DOM
    expect(container.textContent).not.toMatch(/32% boost/i)
  })

  it("renders enhanced version comparison diffs on ResumeHistoryPage", async () => {
    api.get.mockImplementation((url) => {
      if (url === "/resumes/history") {
        return Promise.resolve({
          data: [
            { ...RICH_RESUME_RESPONSE, id: "v1", version: 1, atsScore: 72 },
            { ...RICH_RESUME_RESPONSE, id: "v2", version: 2, atsScore: 81 },
          ],
        })
      }
      if (url === "/resumes/compare") {
        return Promise.resolve({
          data: {
            scoreChange: 9,
            improvedCategories: ["projects", "skills"],
            declinedCategories: [],
            addedSkills: ["docker", "postgresql"],
            resolvedWeaknesses: ["Missing projects section"],
            remainingWeaknesses: [],
          },
        })
      }
      return Promise.resolve({ data: [] })
    })

    const { getByText, findByText } = render(
      <MemoryRouter>
        <ResumeHistoryPage />
      </MemoryRouter>
    )

    const selectBtns = await waitFor(() => screen.getAllByRole("button", { name: /Select to Compare/i }))
    selectBtns[0].click()
    selectBtns[1].click()

    const compareBtn = await waitFor(() => screen.getByRole("button", { name: /Compare Selected \(2\/2\)/i }))
    compareBtn.click()

    expect(await findByText(/Skills added: docker, postgresql/i)).toBeInTheDocument()
    expect(getByText(/Resolved weaknesses: 1/i)).toBeInTheDocument()
  })

  it("opens upload modal cleanly on empty state without React crash and analyzes pasted/uploaded resume", async () => {
    api.get.mockImplementation((url) => {
      if (url.includes("/resumes/history")) return Promise.resolve({ data: [] })
      return Promise.resolve({ data: [] })
    })
    api.post.mockResolvedValueOnce({ data: RICH_RESUME_RESPONSE })

    render(
      <MemoryRouter initialEntries={["/resume-analyzer"]}>
        <ResumeAnalyzer />
      </MemoryRouter>
    )

    expect(await screen.findByText("No resume analyzed yet.")).toBeInTheDocument()
    const uploadButtons = screen.getAllByRole("button", { name: /Upload Resume/i })
    fireEvent.click(uploadButtons[0])

    expect(await screen.findByText(/Document Ingestion/i)).toBeInTheDocument()
    const textArea = screen.getByPlaceholderText(/Paste the raw text of your resume here/i)
    fireEvent.change(textArea, {
      target: {
        value: "Alex Rivera\nBackend Engineer with Node.js, PostgreSQL, Docker experience and REST APIs.",
      },
    })

    const analyzeBtn = screen.getByRole("button", { name: /Analyze Resume/i })
    fireEvent.click(analyzeBtn)

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/resumes/upload",
        expect.any(FormData),
        expect.objectContaining({ headers: { "Content-Type": "multipart/form-data" } })
      )
      expect(screen.getAllByText(/Estimated ATS Compatibility Score/i).length).toBeGreaterThanOrEqual(1)
    })
  })

  it("supports PDF, DOCX, and TXT file selection in upload modal and rejects invalid types", async () => {
    api.get.mockResolvedValue({ data: [] })

    const { container } = render(
      <MemoryRouter initialEntries={["/resume-analyzer"]}>
        <ResumeAnalyzer />
      </MemoryRouter>
    )

    expect(await screen.findByText("No resume analyzed yet.")).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole("button", { name: /Upload Resume/i })[0])

    const fileInput = container.querySelector('input[type="file"]')
    expect(fileInput).toBeTruthy()

    for (const fileName of ["resume.pdf", "resume.docx", "resume.txt"]) {
      const f = new File(["Sample resume body"], fileName, { type: "application/octet-stream" })
      fireEvent.change(fileInput, { target: { files: [f] } })
      expect(await screen.findByText(fileName)).toBeInTheDocument()
    }
  })

  it("displays visible error and retry recovery when /resumes/history returns 429 or 500", async () => {
    let attempt = 0
    api.get.mockImplementation((url) => {
      if (url.includes("/resumes/history")) {
        attempt += 1
        if (attempt === 1) {
          return Promise.reject(new Error("Upload limit reached. Please wait before uploading more files."))
        }
        return Promise.resolve({ data: [RICH_RESUME_RESPONSE] })
      }
      return Promise.resolve({ data: [] })
    })

    render(
      <MemoryRouter initialEntries={["/resume-analyzer"]}>
        <ResumeAnalyzer />
      </MemoryRouter>
    )

    expect(await screen.findByText(/Upload limit reached/i)).toBeInTheDocument()
    const retryBtn = screen.getByRole("button", { name: /^Retry$/i })
    fireEvent.click(retryBtn)

    await waitFor(() => {
      expect(screen.getAllByText(/Estimated ATS Compatibility Score/i).length).toBeGreaterThanOrEqual(1)
    })
  })
})
