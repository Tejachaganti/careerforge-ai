import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import ConversationalTutor from "../components/learning/ConversationalTutor"
import learningService from "../services/learning.service"

describe("Conversational Learning Hub", () => {
  beforeEach(() => {
    vi.spyOn(learningService, "getTutorConversations").mockResolvedValue([])
    vi.spyOn(learningService, "getTutorConversation").mockResolvedValue(null)
  })

  afterEach(() => vi.restoreAllMocks())

  it("starts a custom topic and renders the saved tutor response", async () => {
    const conversation = { sessionId: "tutor-1", topic: "Compound interest", messages: [{ role: "user", content: "Teach me compound interest", kind: "message" }, { role: "assistant", content: "Interest can earn interest over time.", kind: "message" }] }
    vi.spyOn(learningService, "startTutorConversation").mockResolvedValue({ sessionId: "tutor-1", topic: "Compound interest", messages: [] })
    vi.spyOn(learningService, "sendTutorMessage").mockResolvedValue({ conversation, answer: "Interest can earn interest over time." })
    render(<MemoryRouter><ConversationalTutor /></MemoryRouter>)
    fireEvent.change(await screen.findByLabelText("Topic or question"), { target: { value: "Compound interest" } })
    fireEvent.click(screen.getByRole("button", { name: /Start learning/i }))
    expect(await screen.findByText("Interest can earn interest over time.")).toBeInTheDocument()
    expect(learningService.startTutorConversation).toHaveBeenCalledWith({ topic: "Compound interest", level: "beginner" })
    expect(learningService.sendTutorMessage).toHaveBeenCalledWith(expect.objectContaining({ sessionId: "tutor-1" }))
  })

  it("opens a saved conversation and supports follow-up context", async () => {
    const conversation = { sessionId: "tutor-2", topic: "Recursion", messages: [{ role: "assistant", content: "A function can call itself.", kind: "message" }] }
    learningService.getTutorConversations.mockResolvedValue([{ sessionId: "tutor-2", topic: "Recursion", preview: "A function can call itself.", messageCount: 1 }])
    learningService.getTutorConversation.mockResolvedValue(conversation)
    vi.spyOn(learningService, "sendTutorMessage").mockResolvedValue({ conversation: { ...conversation, messages: [...conversation.messages, { role: "user", content: "Show an example", kind: "message" }, { role: "assistant", content: "Here is a base case and recursive step.", kind: "message" }] } })
    render(<MemoryRouter><ConversationalTutor /></MemoryRouter>)
    fireEvent.click(await screen.findByRole("button", { name: /Recursion/ }))
    expect(await screen.findByText("A function can call itself.")).toBeInTheDocument()
    fireEvent.change(screen.getByRole("textbox", { name: "Message your tutor" }), { target: { value: "Show an example" } })
    fireEvent.click(screen.getByRole("button", { name: "Send message" }))
    expect(await screen.findByText("Here is a base case and recursive step.")).toBeInTheDocument()
  })

  it("submits tutor quiz answers and shows feedback", async () => {
    const conversation = { sessionId: "tutor-3", topic: "Arrays", messages: [], quiz: [{ question: "What is indexed?", options: ["Array", "Cloud", "Tree", "Socket"] }] }
    vi.spyOn(learningService, "startTutorConversation").mockResolvedValue(conversation)
    vi.spyOn(learningService, "sendTutorMessage").mockResolvedValue({ conversation })
    vi.spyOn(learningService, "createTutorActivity").mockResolvedValue({ kind: "quiz", quiz: conversation.quiz })
    learningService.getTutorConversation.mockResolvedValue(conversation)
    learningService.evaluateSession = vi.fn().mockResolvedValue({ evaluation: { score: 100, results: [{ questionIndex: 0, correct: true, explanation: "Arrays use indexes." }] } })
    render(<MemoryRouter><ConversationalTutor /></MemoryRouter>)
    fireEvent.change(await screen.findByLabelText("Topic or question"), { target: { value: "Arrays" } })
    fireEvent.click(screen.getByRole("button", { name: /Start learning/i }))
    await waitFor(() => expect(screen.getByRole("button", { name: "Quiz" })).toBeEnabled())
    fireEvent.click(screen.getByRole("button", { name: "Quiz" }))
    await screen.findByLabelText("Tutor quiz")
    fireEvent.click(screen.getByLabelText("Array"))
    fireEvent.click(screen.getByRole("button", { name: /Submit answers/i }))
    expect(await screen.findByText(/Score: 100%/)).toBeInTheDocument()
    expect(learningService.evaluateSession).toHaveBeenCalledWith(expect.objectContaining({ sessionId: "tutor-3" }))
  })

  it("starts a conversation with a verified course lesson context", async () => {
    const context = { courseSessionId: "course-9", moduleId: "module-2", lessonId: "lesson-4", lessonTitle: "Transactions", level: "intermediate" }
    const conversation = { sessionId: "tutor-course-9", topic: "Transactions", messages: [{ role: "user", content: "I am studying Transactions.", kind: "message" }, { role: "assistant", content: "A transaction groups operations.", kind: "message" }] }
    vi.spyOn(learningService, "startTutorConversation").mockResolvedValue({ sessionId: conversation.sessionId })
    vi.spyOn(learningService, "sendTutorMessage").mockResolvedValue({ conversation })
    render(<MemoryRouter><ConversationalTutor initialCourseContext={context} /></MemoryRouter>)
    expect(await screen.findByText("A transaction groups operations.")).toBeInTheDocument()
    expect(learningService.startTutorConversation).toHaveBeenCalledWith(expect.objectContaining({ topic: "Transactions", courseContext: context }))
  })
})
