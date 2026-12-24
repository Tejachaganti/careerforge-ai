import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import StructuredLearningHub from "../components/learning/StructuredLearningHub"
import learningService from "../services/learning.service"

function enrolledCourse() {
  return {
    sessionId: "course-1", type: "course", title: "Everyday Statistics", status: "in_progress", catalogId: null,
    progress: { enrollmentStatus: "enrolled", progress: 0, completedLessonIds: [], completedModuleIds: [], assessmentAttempts: [], assessmentPassed: false },
    data: { id: "course-1", title: "Everyday Statistics", description: "Learn statistical reasoning.", skill: "Statistics", level: "beginner", estimatedHours: 3, prerequisites: [], objectives: ["Interpret a distribution"], resources: [], assessment: [], modules: [{ id: "module-1", title: "Foundations", objective: "Start with data", lessons: [{ id: "lesson-1", title: "Distributions", explanation: "A distribution describes how values appear across a range.", examples: [{ title: "Example", explanation: "Compare the frequency of each value." }], keyTakeaways: ["Shape matters"], knowledgeCheck: [], exercise: "Describe a distribution.", codeExample: null }] }] },
  }
}

describe("Structured Learning Hub", () => {
  beforeEach(() => vi.spyOn(learningService, "getStructuredLearning").mockResolvedValue([]))
  afterEach(() => vi.restoreAllMocks())

  it("generates a course, saves it, and completes lessons only after a reflection", async () => {
    const course = enrolledCourse()
    const generated = { ...course, progress: { ...course.progress, enrollmentStatus: "generated" } }
    const updated = { ...course, progress: { ...course.progress, progress: 100, completedLessonIds: ["lesson-1"], completedModuleIds: ["module-1"] }, status: "completed" }
    vi.spyOn(learningService, "generateStructuredCourse").mockResolvedValue(generated)
    vi.spyOn(learningService, "enrollStructuredItem").mockResolvedValue(course)
    vi.spyOn(learningService, "completeStructuredLesson").mockResolvedValue({ course: updated, completed: true })
    vi.spyOn(learningService, "getStructuredItem").mockResolvedValueOnce(generated).mockResolvedValue(course)

    render(<MemoryRouter><StructuredLearningHub /></MemoryRouter>)
    fireEvent.change(await screen.findByPlaceholderText("Course topic (any subject)"), { target: { value: "Everyday statistics" } })
    fireEvent.click(screen.getAllByRole("button", { name: "Generate course" }).at(-1))
    await screen.findByRole("heading", { name: "Everyday Statistics" })
    expect(learningService.generateStructuredCourse).toHaveBeenCalledWith(expect.objectContaining({ topic: "Everyday statistics" }))

    fireEvent.click(screen.getByRole("button", { name: "Enroll in course" }))
    fireEvent.click(await screen.findByRole("button", { name: /Distributions/ }))
    fireEvent.change(screen.getByLabelText(/What did you learn or apply/), { target: { value: "I compared the distribution shape and described what the spread means." } })
    fireEvent.click(screen.getByRole("button", { name: "Complete lesson" }))
    await waitFor(() => expect(screen.getByText(/Lesson completion and progress saved/)).toBeInTheDocument())
    expect(learningService.completeStructuredLesson).toHaveBeenCalledWith(expect.objectContaining({ sessionId: "course-1", lessonId: "lesson-1" }))
  })

  it("opens a saved course lesson and provides lesson-scoped tutor context", async () => {
    const course = enrolledCourse()
    const onAskTutor = vi.fn()
    vi.spyOn(learningService, "getStructuredLearning").mockResolvedValue([course])
    vi.spyOn(learningService, "getStructuredItem").mockResolvedValue(course)
    render(<MemoryRouter><StructuredLearningHub onAskTutor={onAskTutor} /></MemoryRouter>)
    fireEvent.click(await screen.findByRole("button", { name: /Everyday Statistics/ }))
    fireEvent.click(await screen.findByRole("button", { name: /Distributions/ }))
    fireEvent.click(screen.getByRole("button", { name: /Ask tutor about this lesson/ }))
    expect(onAskTutor).toHaveBeenCalledWith(expect.objectContaining({ courseSessionId: "course-1", moduleId: "module-1", lessonId: "lesson-1" }))
  })
})
