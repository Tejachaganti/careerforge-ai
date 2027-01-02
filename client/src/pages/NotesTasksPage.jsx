import { useEffect, useMemo, useState } from "react"
import {
  FiAlertCircle,
  FiBookmark,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiCheckSquare,
  FiClock,
  FiEdit2,
  FiFileText,
  FiMic,
  FiMicOff,
  FiPlus,
  FiSearch,
  FiTag,
  FiTrash2,
  FiX,
} from "react-icons/fi"

import EmptyState from "../components/ui/EmptyState"
import PageHeader from "../components/ui/PageHeader"
import { TableSkeleton } from "../components/ui/Skeleton"
import StatCard from "../components/ui/StatCard"
import { useToast } from "../context/ToastContext"
import useSpeechToText from "../hooks/useSpeechToText"
import { getApiError } from "../services/api"
import notesTasksService from "../services/notesTasks.service"

const CATEGORIES = [
  { id: "all", label: "All Categories", badge: "bg-slate-100 text-slate-700 border-slate-200" },
  { id: "learning", label: "Learning", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { id: "coding", label: "Coding", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { id: "interview", label: "Interview", badge: "bg-violet-50 text-violet-700 border-violet-200" },
  { id: "applications", label: "Applications", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { id: "resume", label: "Resume", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  { id: "general", label: "General", badge: "bg-slate-100 text-slate-700 border-slate-200" },
]

const PRIORITIES = [
  { id: "all", label: "All Priorities" },
  { id: "high", label: "High", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  { id: "medium", label: "Medium", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { id: "low", label: "Low", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
]

function getCategoryBadge(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId)?.badge || "bg-slate-100 text-slate-700 border-slate-200"
}

function getPriorityBadge(priority) {
  return PRIORITIES.find((p) => p.id === priority)?.badge || "bg-slate-100 text-slate-700 border-slate-200"
}

function formatDate(isoString) {
  if (!isoString) return ""
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export default function NotesTasksPage() {
  const { showToast } = useToast()

  const [activeTab, setActiveTab] = useState("notes")
  const [metrics, setMetrics] = useState({
    totalNotes: 0,
    totalTasks: 0,
    pendingTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
  })
  const [notes, setNotes] = useState([])
  const [tasks, setTasks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState("")

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [taskStatusFilter, setTaskStatusFilter] = useState("all")
  const [taskPriorityFilter, setTaskPriorityFilter] = useState("all")
  const [taskSortBy, setTaskSortBy] = useState("dueDate")

  // Quick capture + voice input
  const [captureText, setCaptureText] = useState("")
  const [captureCategory, setCaptureCategory] = useState("general")
  const [captureDueDate, setCaptureDueDate] = useState("")
  const [capturePriority, setCapturePriority] = useState("medium")
  const [isSubmittingCapture, setIsSubmittingCapture] = useState(false)

  const {
    isSupported: isSpeechSupported,
    isListening,
    interimTranscript,
    error: speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechToText({
    onTranscriptChange: (current) => {
      setCaptureText(current)
    },
  })

  // Note modal state
  const [noteModalOpen, setNoteModalOpen] = useState(false)
  const [editingNote, setEditingNote] = useState(null)
  const [isSavingNote, setIsSavingNote] = useState(false)
  const [noteForm, setNoteForm] = useState({
    title: "",
    content: "",
    category: "general",
    tags: "",
    isPinned: false,
  })

  // Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [isSavingTask, setIsSavingTask] = useState(false)
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    category: "general",
    priority: "medium",
    dueDate: "",
    status: "pending",
  })

  // Convert note -> task modal state
  const [convertModalOpen, setConvertModalOpen] = useState(false)
  const [noteToConvert, setNoteToConvert] = useState(null)
  const [isConverting, setIsConverting] = useState(false)
  const [convertForm, setConvertForm] = useState({
    title: "",
    description: "",
    category: "general",
    priority: "medium",
    dueDate: "",
  })

  const refreshMetrics = async () => {
    try {
      const data = await notesTasksService.getMetrics()
      if (data && typeof data.totalNotes === "number") {
        setMetrics(data)
      }
    } catch {
      // keep existing metrics if refresh fails transiently
    }
  }

  useEffect(() => {
    let active = true

    Promise.all([
      notesTasksService.getMetrics(),
      notesTasksService.getNotes(),
      notesTasksService.getTasks(),
    ])
      .then(([metricsData, notesData, tasksData]) => {
        if (!active) return
        if (metricsData && typeof metricsData.totalNotes === "number") {
          setMetrics(metricsData)
        }
        setNotes(Array.isArray(notesData) ? notesData : [])
        setTasks(Array.isArray(tasksData) ? tasksData : [])
        setLoadError("")
      })
      .catch((error) => {
        if (!active) return
        const msg = getApiError(error, "Failed to load notes and tasks")
        setLoadError(msg)
        showToast({ message: msg, type: "error" })
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [showToast])

  const handleQuickSaveNote = async () => {
    if (!captureText.trim()) {
      showToast({ message: "Enter or dictate text before saving a note.", type: "error" })
      return
    }
    setIsSubmittingCapture(true)
    try {
      const lines = captureText.trim().split("\n")
      const title = lines[0].slice(0, 120)
      const content = lines.length > 1 ? lines.slice(1).join("\n").trim() : captureText.trim()

      const created = await notesTasksService.createNote({
        title,
        content: content || title,
        category: captureCategory,
      })

      setNotes((prev) => [created, ...prev])
      setMetrics((prev) => ({ ...prev, totalNotes: prev.totalNotes + 1 }))
      setCaptureText("")
      resetTranscript()
      setActiveTab("notes")
      showToast({ message: "Note saved.", type: "success" })
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to save note"), type: "error" })
    } finally {
      setIsSubmittingCapture(false)
    }
  }

  const handleQuickSaveTask = async () => {
    if (!captureText.trim()) {
      showToast({ message: "Enter or dictate text before adding a task.", type: "error" })
      return
    }
    setIsSubmittingCapture(true)
    try {
      const created = await notesTasksService.createTask({
        title: captureText.trim().slice(0, 250),
        category: captureCategory,
        priority: capturePriority,
        dueDate: captureDueDate || null,
      })

      setTasks((prev) => [created, ...prev])
      setMetrics((prev) => ({
        ...prev,
        totalTasks: prev.totalTasks + 1,
        pendingTasks: prev.pendingTasks + 1,
        overdueTasks: prev.overdueTasks + (created.isOverdue ? 1 : 0),
      }))
      setCaptureText("")
      setCaptureDueDate("")
      resetTranscript()
      setActiveTab("tasks")
      showToast({ message: "Task created.", type: "success" })
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to create task"), type: "error" })
    } finally {
      setIsSubmittingCapture(false)
    }
  }

  const openCreateNote = () => {
    setEditingNote(null)
    setNoteForm({
      title: "",
      content: "",
      category: selectedCategory !== "all" ? selectedCategory : "general",
      tags: "",
      isPinned: false,
    })
    setNoteModalOpen(true)
  }

  const openEditNote = (note) => {
    setEditingNote(note)
    setNoteForm({
      title: note.title || "",
      content: note.content || "",
      category: note.category || "general",
      tags: Array.isArray(note.tags) ? note.tags.join(", ") : "",
      isPinned: Boolean(note.isPinned),
    })
    setNoteModalOpen(true)
  }

  const handleSaveNoteModal = async (event) => {
    event.preventDefault()
    if (!noteForm.title.trim() || !noteForm.content.trim()) {
      showToast({ message: "Title and content are required.", type: "error" })
      return
    }

    setIsSavingNote(true)
    try {
      const payload = {
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        category: noteForm.category,
        tags: noteForm.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        isPinned: noteForm.isPinned,
      }

      if (editingNote) {
        const updated = await notesTasksService.updateNote(editingNote._id, payload)
        setNotes((prev) => prev.map((n) => (n._id === updated._id ? updated : n)))
        showToast({ message: "Note updated.", type: "success" })
      } else {
        const created = await notesTasksService.createNote(payload)
        setNotes((prev) => [created, ...prev])
        setMetrics((prev) => ({ ...prev, totalNotes: prev.totalNotes + 1 }))
        showToast({ message: "Note created.", type: "success" })
      }
      setNoteModalOpen(false)
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to save note"), type: "error" })
    } finally {
      setIsSavingNote(false)
    }
  }

  const handleDeleteNote = async (noteId) => {
    if (!window.confirm("Delete this note?")) return
    try {
      await notesTasksService.deleteNote(noteId)
      setNotes((prev) => prev.filter((n) => n._id !== noteId))
      setMetrics((prev) => ({ ...prev, totalNotes: Math.max(0, prev.totalNotes - 1) }))
      showToast({ message: "Note deleted.", type: "success" })
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to delete note"), type: "error" })
    }
  }

  const handleTogglePinNote = async (note) => {
    try {
      const updated = await notesTasksService.updateNote(note._id, {
        isPinned: !note.isPinned,
      })
      setNotes((prev) =>
        prev
          .map((n) => (n._id === updated._id ? updated : n))
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned)),
      )
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to update pin status"), type: "error" })
    }
  }

  const openConvertModal = (note) => {
    setNoteToConvert(note)
    setConvertForm({
      title: note.title || "",
      description: note.content || "",
      category: note.category || "general",
      priority: "medium",
      dueDate: "",
    })
    setConvertModalOpen(true)
  }

  const handleConfirmConvert = async (event) => {
    event.preventDefault()
    if (!noteToConvert || !convertForm.title.trim()) return

    setIsConverting(true)
    try {
      const result = await notesTasksService.convertNoteToTask(noteToConvert._id, {
        title: convertForm.title.trim(),
        description: convertForm.description.trim(),
        category: convertForm.category,
        priority: convertForm.priority,
        dueDate: convertForm.dueDate || null,
      })

      setNotes((prev) =>
        prev.map((n) =>
          n._id === noteToConvert._id ? { ...n, convertedToTaskId: result.task._id } : n,
        ),
      )
      setTasks((prev) => [result.task, ...prev])
      await refreshMetrics()
      setConvertModalOpen(false)
      setNoteToConvert(null)
      setActiveTab("tasks")
      showToast({ message: "Note converted to task.", type: "success" })
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to convert note"), type: "error" })
    } finally {
      setIsConverting(false)
    }
  }

  const openCreateTask = () => {
    setEditingTask(null)
    setTaskForm({
      title: "",
      description: "",
      category: selectedCategory !== "all" ? selectedCategory : "general",
      priority: "medium",
      dueDate: "",
      status: "pending",
    })
    setTaskModalOpen(true)
  }

  const openEditTask = (task) => {
    setEditingTask(task)
    setTaskForm({
      title: task.title || "",
      description: task.description || "",
      category: task.category || "general",
      priority: task.priority || "medium",
      dueDate: task.dueDate ? String(task.dueDate).slice(0, 10) : "",
      status: task.status || "pending",
    })
    setTaskModalOpen(true)
  }

  const handleSaveTaskModal = async (event) => {
    event.preventDefault()
    if (!taskForm.title.trim()) {
      showToast({ message: "Task title is required.", type: "error" })
      return
    }

    setIsSavingTask(true)
    try {
      const payload = {
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        category: taskForm.category,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || null,
        status: taskForm.status,
      }

      if (editingTask) {
        const updated = await notesTasksService.updateTask(editingTask._id, payload)
        setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)))
        showToast({ message: "Task updated.", type: "success" })
      } else {
        const created = await notesTasksService.createTask(payload)
        setTasks((prev) => [created, ...prev])
        showToast({ message: "Task created.", type: "success" })
      }

      await refreshMetrics()
      setTaskModalOpen(false)
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to save task"), type: "error" })
    } finally {
      setIsSavingTask(false)
    }
  }

  const handleToggleTaskStatus = async (task) => {
    const nextStatus = task.status === "completed" ? "pending" : "completed"
    setTasks((prev) =>
      prev.map((t) =>
        t._id === task._id
          ? {
              ...t,
              status: nextStatus,
              isOverdue: nextStatus === "completed" ? false : t.isOverdue,
            }
          : t,
      ),
    )

    try {
      const updated = await notesTasksService.toggleTaskStatus(task._id, nextStatus)
      setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)))
      await refreshMetrics()
    } catch (error) {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)))
      showToast({ message: getApiError(error, "Failed to update task status"), type: "error" })
    }
  }

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm("Delete this task?")) return
    try {
      await notesTasksService.deleteTask(taskId)
      setTasks((prev) => prev.filter((t) => t._id !== taskId))
      await refreshMetrics()
      showToast({ message: "Task deleted.", type: "success" })
    } catch (error) {
      showToast({ message: getApiError(error, "Failed to delete task"), type: "error" })
    }
  }

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return notes
      .filter((note) => {
        if (selectedCategory !== "all" && note.category !== selectedCategory) return false
        if (!q) return true
        const titleMatch = String(note.title || "").toLowerCase().includes(q)
        const contentMatch = String(note.content || "").toLowerCase().includes(q)
        const tagsMatch = Array.isArray(note.tags)
          ? note.tags.some((t) => String(t).toLowerCase().includes(q))
          : false
        return titleMatch || contentMatch || tagsMatch
      })
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)))
  }, [notes, searchQuery, selectedCategory])

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const priorityRank = { high: 0, medium: 1, low: 2 }

    return tasks
      .filter((task) => {
        if (selectedCategory !== "all" && task.category !== selectedCategory) return false
        if (taskStatusFilter !== "all" && task.status !== taskStatusFilter) return false
        if (taskPriorityFilter !== "all" && task.priority !== taskPriorityFilter) return false
        if (!q) return true
        return (
          String(task.title || "").toLowerCase().includes(q) ||
          String(task.description || "").toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        if (taskSortBy === "priority") {
          return (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1)
        }
        if (taskSortBy === "newest") {
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        }
        if (a.status !== b.status) return a.status === "pending" ? -1 : 1
        if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate)
        if (a.dueDate) return -1
        if (b.dueDate) return 1
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      })
  }, [tasks, searchQuery, selectedCategory, taskStatusFilter, taskPriorityFilter, taskSortBy])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Productivity"
        title="Notes & Tasks"
        description="Capture study notes with text or voice, organize action items by priority and due date, and turn ideas into tracked tasks."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openCreateNote}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
            >
              <FiPlus className="h-4 w-4" />
              New Note
            </button>
            <button
              type="button"
              onClick={openCreateTask}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              <FiPlus className="h-4 w-4" />
              New Task
            </button>
          </div>
        }
      />

      {/* Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FiFileText} label="Total Notes" tone="sky" value={metrics.totalNotes} />
        <StatCard icon={FiClock} label="Pending Tasks" tone="amber" value={metrics.pendingTasks} />
        <StatCard icon={FiCheckCircle} label="Completed Tasks" tone="emerald" value={metrics.completedTasks} />
        <StatCard icon={FiAlertCircle} label="Overdue Tasks" tone="rose" value={metrics.overdueTasks} />
      </section>

      {/* Quick Capture & Voice Input */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Quick Capture</h2>
            <p className="text-xs text-slate-500">
              Type or dictate a note or task. The first line becomes the note title when saved as a note.
            </p>
          </div>
          <button
            type="button"
            onClick={isListening ? stopListening : startListening}
            aria-label={isListening ? "Stop voice input" : "Start voice input"}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              isListening
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : isSpeechSupported
                  ? "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border border-slate-200 bg-slate-100 text-slate-500"
            }`}
          >
            {isListening ? <FiMicOff className="h-4 w-4" /> : <FiMic className="h-4 w-4" />}
            {isListening ? "Stop Dictation" : isSpeechSupported ? "Voice Note" : "Voice Unavailable"}
          </button>
        </div>

        <textarea
          rows={3}
          value={interimTranscript ? `${captureText} ${interimTranscript}`.trim() : captureText}
          onChange={(e) => setCaptureText(e.target.value)}
          placeholder="Capture interview takeaways, coding reminders, or a task..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
        />

        {!isSpeechSupported && (
          <p className="mt-2 text-xs text-slate-500">
            Voice-to-text uses the browser Web Speech API, which is unavailable in this browser. Text capture remains fully functional.
          </p>
        )}

        {speechError && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800" role="alert">
            {speechError}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Capture category"
              value={captureCategory}
              onChange={(e) => setCaptureCategory(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-sky-500"
            >
              {CATEGORIES.filter((c) => c.id !== "all").map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Capture task priority"
              value={capturePriority}
              onChange={(e) => setCapturePriority(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-sky-500"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>

            <input
              type="date"
              aria-label="Capture due date"
              value={captureDueDate}
              onChange={(e) => setCaptureDueDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isSubmittingCapture}
              onClick={handleQuickSaveNote}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              <FiFileText className="h-3.5 w-3.5" />
              Save as Note
            </button>
            <button
              type="button"
              disabled={isSubmittingCapture}
              onClick={handleQuickSaveTask}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <FiCheckSquare className="h-3.5 w-3.5" />
              Add as Task
            </button>
          </div>
        </div>
      </section>

      {/* Tabs & Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("notes")}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition ${
                activeTab === "notes"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FiFileText className="h-4 w-4" />
              Notes ({filteredNotes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("tasks")}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition ${
                activeTab === "tasks"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FiCheckSquare className="h-4 w-4" />
              Tasks ({filteredTasks.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:min-w-[220px]">
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === "notes" ? "Search notes or tags..." : "Search tasks..."}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-sky-500"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-500"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            {activeTab === "tasks" && (
              <>
                <select
                  aria-label="Filter by status"
                  value={taskStatusFilter}
                  onChange={(e) => setTaskStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-500"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                </select>

                <select
                  aria-label="Filter by priority"
                  value={taskPriorityFilter}
                  onChange={(e) => setTaskPriorityFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-500"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort tasks"
                  value={taskSortBy}
                  onChange={(e) => setTaskSortBy(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-500"
                >
                  <option value="dueDate">Sort: Due Date</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="newest">Sort: Newest</option>
                </select>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Content */}
      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : loadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800" role="alert">
          {loadError}
        </div>
      ) : activeTab === "notes" ? (
        filteredNotes.length === 0 ? (
          <EmptyState
            icon={FiFileText}
            title="No notes match your current filter"
            description="Create a career note above or via the New Note button to organize interview prep, learning highlights, and application details."
            action={
              <button
                type="button"
                onClick={openCreateNote}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                <FiPlus className="h-4 w-4" />
                Create Note
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredNotes.map((note) => (
              <article
                key={note._id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-sm transition hover:shadow-md ${
                  note.isPinned ? "border-sky-300 ring-1 ring-sky-100" : "border-slate-200"
                }`}
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadge(
                        note.category,
                      )}`}
                    >
                      {note.category || "general"}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={note.isPinned ? "Unpin note" : "Pin note"}
                        onClick={() => handleTogglePinNote(note)}
                        className={`rounded-lg p-1.5 transition ${
                          note.isPinned
                            ? "bg-sky-50 text-sky-600"
                            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        }`}
                      >
                        <FiBookmark className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Edit note"
                        onClick={() => openEditNote(note)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <FiEdit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={() => handleDeleteNote(note._id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <FiTrash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{note.title}</h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600 line-clamp-5">
                    {note.content}
                  </p>

                  {Array.isArray(note.tags) && note.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {note.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                        >
                          <FiTag className="h-3 w-3" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{formatDate(note.updatedAt || note.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() => openConvertModal(note)}
                    className="font-semibold text-sky-600 hover:text-sky-700"
                  >
                    {note.convertedToTaskId ? "Convert Again" : "Convert to Task"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={FiCheckSquare}
          title="No tasks match your current filter"
          description="Add a task with a priority and optional due date to stay on top of applications, coding practice, and interview prep."
          action={
            <button
              type="button"
              onClick={openCreateTask}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <FiPlus className="h-4 w-4" />
              Create Task
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === "completed"
            return (
              <article
                key={task._id}
                className={`flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm transition sm:flex-row sm:items-center sm:justify-between ${
                  isCompleted ? "border-slate-200 bg-slate-50/70" : "border-slate-200 hover:shadow-md"
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    aria-label={isCompleted ? "Mark task pending" : "Mark task completed"}
                    onClick={() => handleToggleTaskStatus(task)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                      isCompleted
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white text-transparent hover:border-sky-500"
                    }`}
                  >
                    <FiCheck className="h-3.5 w-3.5" />
                  </button>

                  <div>
                    <h3
                      className={`text-sm font-bold ${
                        isCompleted ? "text-slate-500 line-through" : "text-slate-900"
                      }`}
                    >
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="mt-1 text-xs leading-5 text-slate-600">{task.description}</p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${getCategoryBadge(
                          task.category,
                        )}`}
                      >
                        {task.category || "general"}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${getPriorityBadge(
                          task.priority,
                        )}`}
                      >
                        {task.priority || "medium"} priority
                      </span>
                      {task.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            task.isOverdue && !isCompleted ? "text-rose-600" : "text-slate-500"
                          }`}
                        >
                          <FiCalendar className="h-3.5 w-3.5" />
                          {task.isOverdue && !isCompleted ? "Overdue: " : "Due: "}
                          {formatDate(task.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 self-end sm:self-center">
                  <button
                    type="button"
                    aria-label="Edit task"
                    onClick={() => openEditTask(task)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <FiEdit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete task"
                    onClick={() => handleDeleteTask(task._id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <FiTrash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Note Create/Edit Modal */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingNote ? "Edit Note" : "Create Note"}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setNoteModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNoteModal} className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">
                Title
                <input
                  required
                  maxLength={200}
                  value={noteForm.title}
                  onChange={(e) => setNoteForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Content
                <textarea
                  required
                  rows={5}
                  value={noteForm.content}
                  onChange={(e) => setNoteForm((prev) => ({ ...prev, content: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-slate-700">
                  Category
                  <select
                    value={noteForm.category}
                    onChange={(e) => setNoteForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  >
                    {CATEGORIES.filter((c) => c.id !== "all").map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm font-semibold text-slate-700">
                  Tags (comma-separated)
                  <input
                    value={noteForm.tags}
                    onChange={(e) => setNoteForm((prev) => ({ ...prev, tags: e.target.value }))}
                    placeholder="react, system-design"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={noteForm.isPinned}
                  onChange={(e) => setNoteForm((prev) => ({ ...prev, isPinned: e.target.checked }))}
                />
                Pin this note
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingNote}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {isSavingNote ? "Saving..." : "Save Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Create/Edit Modal */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingTask ? "Edit Task" : "Create Task"}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setTaskModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTaskModal} className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">
                Task Title
                <input
                  required
                  maxLength={250}
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Description
                <textarea
                  rows={3}
                  value={taskForm.description}
                  onChange={(e) => setTaskForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-sm font-semibold text-slate-700">
                  Category
                  <select
                    value={taskForm.category}
                    onChange={(e) => setTaskForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  >
                    {CATEGORIES.filter((c) => c.id !== "all").map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm font-semibold text-slate-700">
                  Priority
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm((prev) => ({ ...prev, priority: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>

                <label className="block text-sm font-semibold text-slate-700">
                  Due Date
                  <input
                    type="date"
                    value={taskForm.dueDate}
                    onChange={(e) => setTaskForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingTask}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {isSavingTask ? "Saving..." : "Save Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert Note to Task Modal */}
      {convertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Convert Note to Task</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setConvertModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmConvert} className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">
                Task Title
                <input
                  required
                  maxLength={250}
                  value={convertForm.title}
                  onChange={(e) => setConvertForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Description
                <textarea
                  rows={3}
                  value={convertForm.description}
                  onChange={(e) => setConvertForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-slate-700">
                  Priority
                  <select
                    value={convertForm.priority}
                    onChange={(e) => setConvertForm((prev) => ({ ...prev, priority: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>

                <label className="block text-sm font-semibold text-slate-700">
                  Due Date
                  <input
                    type="date"
                    value={convertForm.dueDate}
                    onChange={(e) => setConvertForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConvertModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isConverting}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {isConverting ? "Converting..." : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
