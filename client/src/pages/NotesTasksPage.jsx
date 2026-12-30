import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  FiFileText,
  FiCheckSquare,
  FiMic,
  FiMicOff,
  FiPlus,
  FiSearch,
  FiCalendar,
  FiClock,
  FiAlertCircle,
  FiEdit2,
  FiTrash2,
  FiBookmark,
  FiTag,
  FiX,
  FiCheck,
  FiRefreshCw,
} from "react-icons/fi";
import notesTasksService from "../services/notesTasks.service";
import useSpeechToText from "../hooks/useSpeechToText";

const CATEGORIES = [
  { id: "all", label: "All Categories", color: "bg-slate-100 text-slate-700 border-slate-200" },
  { id: "learning", label: "Learning", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { id: "coding", label: "Coding", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { id: "interview", label: "Interview", color: "bg-purple-50 text-purple-700 border-purple-200" },
  { id: "applications", label: "Applications", color: "bg-amber-50 text-amber-700 border-amber-200" },
  { id: "resume", label: "Resume", color: "bg-sky-50 text-sky-700 border-sky-200" },
  { id: "general", label: "General", color: "bg-slate-100 text-slate-700 border-slate-200" },
];

const PRIORITIES = [
  { id: "all", label: "All Priorities" },
  { id: "high", label: "High", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  { id: "medium", label: "Medium", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { id: "low", label: "Low", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
];

function getCategoryBadge(categoryId) {
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  return cat ? cat.color : "bg-slate-100 text-slate-700 border-slate-200";
}

function getPriorityBadge(priority) {
  const p = PRIORITIES.find((item) => item.id === priority);
  return p ? p.badge : "bg-slate-100 text-slate-700 border-slate-200";
}

function formatDate(isoString) {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return "";
  }
}

export default function NotesTasksPage() {
  // Navigation / Tabs: 'notes' | 'tasks'
  const [activeTab, setActiveTab] = useState("notes");

  // Metrics
  const [metrics, setMetrics] = useState({
    totalNotes: 0,
    totalTasks: 0,
    pendingTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
  });

  // State
  const [notes, setNotes] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [taskStatusFilter, setTaskStatusFilter] = useState("all"); // 'all' | 'pending' | 'completed'
  const [taskPriorityFilter, setTaskPriorityFilter] = useState("all");
  const [taskSortBy, setTaskSortBy] = useState("dueDate");

  // Quick Capture Bar
  const [refreshKey, setRefreshKey] = useState(0)
  const [captureText, setCaptureText] = useState("");
  const [captureCategory, setCaptureCategory] = useState("general");
  const [captureDueDate, setCaptureDueDate] = useState("");
  const [isSubmittingCapture, setIsSubmittingCapture] = useState(false);

  // Speech Recognition Hook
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
      setCaptureText(current);
    },
  });

  // Modals
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [noteForm, setNoteForm] = useState({
    title: "",
    content: "",
    category: "general",
    tags: "",
    isPinned: false,
  });

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    category: "general",
    priority: "medium",
    dueDate: "",
    status: "pending",
    sourceNoteId: null,
  });

  // Convert note modal
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [noteToConvert, setNoteToConvert] = useState(null);
  const [convertForm, setConvertForm] = useState({
    title: "",
    description: "",
    category: "general",
    priority: "medium",
    dueDate: "",
  });

  // Fetch metrics & data
  useEffect(() => {
    let active = true;
    Promise.all([
        notesTasksService.getMetrics(),
        notesTasksService.getNotes(),
        notesTasksService.getTasks(),
      ]).then(([metricsData, notesData, tasksData]) => {
      if (!active) return;

      const rawMetrics = metricsData?.data || metricsData;
      setMetrics(
        rawMetrics && typeof rawMetrics.totalNotes === "number"
          ? rawMetrics
          : {
              totalNotes: 0,
              totalTasks: 0,
              pendingTasks: 0,
              completedTasks: 0,
              overdueTasks: 0,
            }
      );
      const rawNotes = Array.isArray(notesData)
        ? notesData
        : Array.isArray(notesData?.data)
        ? notesData.data
        : [];
      const rawTasks = Array.isArray(tasksData)
        ? tasksData
        : Array.isArray(tasksData?.data)
        ? tasksData.data
        : [];
      setNotes(rawNotes);
      setTasks(rawTasks);
    }).catch((err) => {
      console.error("Failed to load notes and tasks:", err);
      setErrorMsg("Failed to load your career notes and tasks. Please try again.");
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [refreshKey]);

  // Toast feedback helper
  const notifySuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  // Quick Capture Handlers
  const handleQuickSaveNote = async () => {
    if (!captureText.trim()) return;
    setIsSubmittingCapture(true);
    try {
      // First line as title, rest as content (or whole text as title if short)
      const lines = captureText.trim().split("\n");
      const title = lines[0].slice(0, 100);
      const content = lines.length > 1 ? lines.slice(1).join("\n").trim() : captureText.trim();

      const created = await notesTasksService.createNote({
        title,
        content: content || title,
        category: captureCategory,
      });

      setNotes((prev) => [created, ...prev]);
      setMetrics((prev) => ({ ...prev, totalNotes: prev.totalNotes + 1 }));
      setCaptureText("");
      resetTranscript();
      notifySuccess("Note saved successfully!");
    } catch (err) {
      console.error("Save note error:", err);
      setErrorMsg(err.response?.data?.message || "Failed to save note");
    } finally {
      setIsSubmittingCapture(false);
    }
  };

  const handleQuickSaveTask = async () => {
    if (!captureText.trim()) return;
    setIsSubmittingCapture(true);
    try {
      const title = captureText.trim();
      const created = await notesTasksService.createTask({
        title,
        category: captureCategory,
        dueDate: captureDueDate || null,
        priority: "medium",
      });

      setTasks((prev) => [created, ...prev]);
      setMetrics((prev) => ({
        ...prev,
        totalTasks: prev.totalTasks + 1,
        pendingTasks: prev.pendingTasks + 1,
        ...(created.isOverdue ? { overdueTasks: prev.overdueTasks + 1 } : {}),
      }));
      setCaptureText("");
      setCaptureDueDate("");
      resetTranscript();
      notifySuccess("Task added to your to-do list!");
    } catch (err) {
      console.error("Save task error:", err);
      setErrorMsg(err.response?.data?.message || "Failed to save task");
    } finally {
      setIsSubmittingCapture(false);
    }
  };

  // Note Modal Actions
  const handleOpenCreateNote = () => {
    setEditingNote(null);
    setNoteForm({
      title: "",
      content: "",
      category: selectedCategory !== "all" ? selectedCategory : "general",
      tags: "",
      isPinned: false,
    });
    setNoteModalOpen(true);
  };

  const handleOpenEditNote = (note) => {
    setEditingNote(note);
    setNoteForm({
      title: note.title,
      content: note.content,
      category: note.category || "general",
      tags: Array.isArray(note.tags) ? note.tags.join(", ") : "",
      isPinned: Boolean(note.isPinned),
    });
    setNoteModalOpen(true);
  };

  const handleSaveNoteModal = async (e) => {
    e.preventDefault();
    if (!noteForm.title.trim() || !noteForm.content.trim()) return;

    try {
      const payload = {
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        category: noteForm.category,
        tags: noteForm.tags.split(",").map((t) => t.trim()).filter(Boolean),
        isPinned: noteForm.isPinned,
      };

      if (editingNote) {
        const updated = await notesTasksService.updateNote(editingNote._id, payload);
        setNotes((prev) => prev.map((n) => (n._id === updated._id ? updated : n)));
        notifySuccess("Note updated!");
      } else {
        const created = await notesTasksService.createNote(payload);
        setNotes((prev) => [created, ...prev]);
        setMetrics((prev) => ({ ...prev, totalNotes: prev.totalNotes + 1 }));
        notifySuccess("Note created!");
      }

      setNoteModalOpen(false);
    } catch (err) {
      console.error("Save note error:", err);
      alert(err.response?.data?.message || "Failed to save note");
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;
    try {
      await notesTasksService.deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n._id !== noteId));
      setMetrics((prev) => ({ ...prev, totalNotes: Math.max(0, prev.totalNotes - 1) }));
      notifySuccess("Note deleted");
    } catch (err) {
      console.error("Delete note error:", err);
      alert(err.response?.data?.message || "Failed to delete note");
    }
  };

  const handleTogglePinNote = async (note) => {
    try {
      const updated = await notesTasksService.updateNote(note._id, {
        isPinned: !note.isPinned,
      });
      setNotes((prev) =>
        prev
          .map((n) => (n._id === updated._id ? updated : n))
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
      );
    } catch (err) {
      console.error("Pin note error:", err);
    }
  };

  // Convert Note to Task
  const handleOpenConvertModal = (note) => {
    setNoteToConvert(note);
    setConvertForm({
      title: note.title,
      description: note.content,
      category: note.category || "general",
      priority: "medium",
      dueDate: "",
    });
    setConvertModalOpen(true);
  };

  const handleConfirmConvert = async (e) => {
    e.preventDefault();
    if (!noteToConvert) return;

    try {
      const result = await notesTasksService.convertNoteToTask(noteToConvert._id, {
        title: convertForm.title.trim(),
        description: convertForm.description.trim(),
        category: convertForm.category,
        priority: convertForm.priority,
        dueDate: convertForm.dueDate || null,
      });

      // Update notes list with convertedToTaskId
      setNotes((prev) =>
        prev.map((n) => (n._id === noteToConvert._id ? { ...n, convertedToTaskId: result.task._id } : n))
      );

      // Add task to tasks list
      setTasks((prev) => [result.task, ...prev]);
      setMetrics((prev) => ({
        ...prev,
        totalTasks: prev.totalTasks + 1,
        pendingTasks: prev.pendingTasks + 1,
      }));

      setConvertModalOpen(false);
      setNoteToConvert(null);
      notifySuccess("Note converted into an actionable task!");
    } catch (err) {
      console.error("Convert note error:", err);
      alert(err.response?.data?.message || "Failed to convert note to task");
    }
  };

  // Task Actions
  const handleOpenCreateTask = () => {
    setEditingTask(null);
    setTaskForm({
      title: "",
      description: "",
      category: selectedCategory !== "all" ? selectedCategory : "general",
      priority: "medium",
      dueDate: "",
      status: "pending",
      sourceNoteId: null,
    });
    setTaskModalOpen(true);
  };

  const handleOpenEditTask = (task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || "",
      category: task.category || "general",
      priority: task.priority || "medium",
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
      status: task.status || "pending",
      sourceNoteId: task.sourceNoteId || null,
    });
    setTaskModalOpen(true);
  };

  const handleSaveTaskModal = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;

    try {
      const payload = {
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        category: taskForm.category,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || null,
        status: taskForm.status,
      };

      if (editingTask) {
        const updated = await notesTasksService.updateTask(editingTask._id, payload);
        setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
        // Refresh metrics
        const m = await notesTasksService.getMetrics();
        setMetrics(m);
        notifySuccess("Task updated!");
      } else {
        const created = await notesTasksService.createTask(payload);
        setTasks((prev) => [created, ...prev]);
        setMetrics((prev) => ({
          ...prev,
          totalTasks: prev.totalTasks + 1,
          pendingTasks: prev.pendingTasks + 1,
          ...(created.isOverdue ? { overdueTasks: prev.overdueTasks + 1 } : {}),
        }));
        notifySuccess("Task created!");
      }

      setTaskModalOpen(false);
    } catch (err) {
      console.error("Save task error:", err);
      alert(err.response?.data?.message || "Failed to save task");
    }
  };

  const handleToggleTaskStatus = async (task) => {
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) =>
        t._id === task._id
          ? {
              ...t,
              status: nextStatus,
              isOverdue: nextStatus === "completed" ? false : t.isOverdue,
            }
          : t
      )
    );

    try {
      const updated = await notesTasksService.toggleTaskStatus(task._id, nextStatus);
      setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      // Refresh summary metrics
      const m = await notesTasksService.getMetrics();
      setMetrics(m);
    } catch (err) {
      console.error("Toggle task error:", err);
      // Revert on error
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
      alert("Failed to update task status.");
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    try {
      await notesTasksService.deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      const m = await notesTasksService.getMetrics();
      setMetrics(m);
      notifySuccess("Task deleted");
    } catch (err) {
      console.error("Delete task error:", err);
      alert(err.response?.data?.message || "Failed to delete task");
    }
  };

  // Filtered Notes
  const filteredNotes = useMemo(() => {
    return notes.filter((note) => {
      if (selectedCategory !== "all" && note.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = note.title?.toLowerCase().includes(q);
        const matchesContent = note.content?.toLowerCase().includes(q);
        const matchesTags = Array.isArray(note.tags) && note.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesContent && !matchesTags) return false;
      }
      return true;
    });
  }, [notes, selectedCategory, searchQuery]);

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (taskStatusFilter !== "all" && task.status !== taskStatusFilter) {
          return false;
        }
        if (selectedCategory !== "all" && task.category !== selectedCategory) {
          return false;
        }
        if (taskPriorityFilter !== "all" && task.priority !== taskPriorityFilter) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchesTitle = task.title?.toLowerCase().includes(q);
          const matchesDesc = task.description?.toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (taskSortBy === "dueDate") {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate) - new Date(b.dueDate);
        }
        if (taskSortBy === "priority") {
          const pOrder = { high: 1, medium: 2, low: 3 };
          return (pOrder[a.priority] || 4) - (pOrder[b.priority] || 4);
        }
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
  }, [tasks, taskStatusFilter, selectedCategory, taskPriorityFilter, taskSortBy, searchQuery]);

  return (
    <div className="cf-dashboard min-h-screen pb-16" data-testid="notes-tasks-page">
      {/* Toast Alert */}
      {successMsg && (
        <div className="fixed top-6 right-6 z-50 rounded-xl bg-emerald-600 px-4 py-3 text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <FiCheck className="shrink-0 text-white" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header */}
      <header className="cf-dash-heading mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-indigo-600" />
            <span className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
              CAREER PRODUCTIVITY
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            Career Notes & To-Do List
          </h1>
          <p className="text-sm text-slate-600">
            Capture thoughts, interview preparation notes, and track actionable tasks with voice and text.
          </p>
        </div>
      </header>

      {/* Error alert banner */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center gap-2 mb-6">
          <FiAlertCircle className="shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
          <button
            type="button"
            className="ml-auto underline cursor-pointer"
            onClick={() => setRefreshKey((key) => key + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Banner */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 mb-6" aria-label="Notes and Tasks Overview">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Total Notes
          </span>
          <div className="flex items-center justify-between">
            <span className="text-2xl font-bold text-slate-900">{metrics.totalNotes}</span>
            <FiFileText className="text-indigo-500 text-lg" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Total Tasks
          </span>
          <div className="flex items-center justify-between">
            <span className="text-2xl font-bold text-slate-900">{metrics.totalTasks}</span>
            <FiCheckSquare className="text-slate-500 text-lg" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Pending Tasks
          </span>
          <div className="flex items-center justify-between">
            <span className="text-2xl font-bold text-indigo-600">{metrics.pendingTasks}</span>
            <FiClock className="text-indigo-400 text-lg" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Completed Tasks
          </span>
          <div className="flex items-center justify-between">
            <span className="text-2xl font-bold text-emerald-600">{metrics.completedTasks}</span>
            <FiCheck className="text-emerald-500 text-lg" />
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 shadow-xs col-span-2 sm:col-span-1 ${
            metrics.overdueTasks > 0
              ? "border-rose-300 bg-rose-50/50"
              : "border-slate-200 bg-white"
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Overdue
          </span>
          <div className="flex items-center justify-between">
            <span
              className={`text-2xl font-bold ${
                metrics.overdueTasks > 0 ? "text-rose-600" : "text-slate-700"
              }`}
            >
              {metrics.overdueTasks}
            </span>
            <FiAlertCircle
              className={`text-lg ${
                metrics.overdueTasks > 0 ? "text-rose-500" : "text-slate-400"
              }`}
            />
          </div>
        </div>
      </section>

      {/* Quick Voice & Text Capture Box */}
      <section
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs mb-8"
        aria-label="Quick capture voice and text bar"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 text-xs font-bold">
              ⚡
            </span>
            <h2 className="text-sm font-bold text-slate-900">
              Quick Capture (Voice or Text)
            </h2>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            {isListening ? (
              <span className="inline-flex items-center gap-1.5 text-rose-600 font-semibold animate-pulse">
                <span className="w-2 h-2 rounded-full bg-rose-600" />
                Listening... Speak naturally
              </span>
            ) : !isSpeechSupported ? (
              <span className="text-slate-400">Microphone unavailable in this browser (use text below)</span>
            ) : (
              <span>Click mic to dictate, review, and save as Note or Task</span>
            )}
          </div>
        </div>

        {speechError && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 mb-3 flex items-center gap-2">
            <FiAlertCircle className="shrink-0 text-amber-600" />
            <span>{speechError}</span>
          </div>
        )}

        <div className="space-y-3">
          {/* Main Input row with mic */}
          <div className="relative flex items-center">
            <input
              type="text"
              className={`w-full rounded-xl border px-4 py-3 pl-11 pr-28 text-sm placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                isListening
                  ? "border-rose-400 bg-rose-50/20"
                  : "border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500"
              }`}
              placeholder={
                isListening
                  ? interimTranscript || "Listening to speech..."
                  : "E.g. 'Practice Java tomorrow', 'Revise SQL joins', 'Prepare for technical interview'..."
              }
              value={captureText}
              onChange={(e) => setCaptureText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (activeTab === "notes") handleQuickSaveNote();
                  else handleQuickSaveTask();
                }
              }}
              data-testid="quick-capture-input"
            />

            {/* Mic Toggle Button inside input */}
            <button
              type="button"
              className={`absolute left-3 p-1.5 rounded-lg text-sm transition-all cursor-pointer ${
                isListening
                  ? "bg-rose-600 text-white animate-pulse"
                  : isSpeechSupported
                  ? "text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                  : "text-slate-300 cursor-not-allowed"
              }`}
              title={
                !isSpeechSupported
                  ? "Speech recognition is not supported in this browser. Please type directly."
                  : isListening
                  ? "Stop listening"
                  : "Start dictation with microphone"
              }
              disabled={!isSpeechSupported}
              onClick={() => {
                if (isListening) {
                  stopListening();
                } else {
                  startListening();
                }
              }}
              data-testid="quick-mic-button"
            >
              {isListening ? <FiMicOff /> : <FiMic />}
            </button>

            {/* Clear Input Button */}
            {captureText && (
              <button
                type="button"
                className="absolute right-3 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                title="Clear text"
                onClick={() => {
                  setCaptureText("");
                  resetTranscript();
                }}
              >
                <FiX />
              </button>
            )}
          </div>

          {/* Quick controls & actions bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {/* Category picker */}
              <select
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
                value={captureCategory}
                onChange={(e) => setCaptureCategory(e.target.value)}
                data-testid="quick-category-select"
              >
                {CATEGORIES.filter((c) => c.id !== "all").map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>

              {/* Optional Due Date for quick task */}
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
                <FiCalendar className="text-slate-400 text-xs" />
                <input
                  type="date"
                  className="border-none bg-transparent p-0 text-xs text-slate-700 focus:outline-none cursor-pointer"
                  value={captureDueDate}
                  onChange={(e) => setCaptureDueDate(e.target.value)}
                  title="Optional Due Date"
                />
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-50 cursor-pointer"
                disabled={!captureText.trim() || isSubmittingCapture}
                onClick={handleQuickSaveNote}
                data-testid="quick-save-note-btn"
              >
                <FiBookmark className="text-xs" />
                <span>Save as Note</span>
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                disabled={!captureText.trim() || isSubmittingCapture}
                onClick={handleQuickSaveTask}
                data-testid="quick-save-task-btn"
              >
                <FiCheckSquare className="text-xs" />
                <span>Save as Task</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Tabs Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 mb-6">
        <div className="flex items-center gap-8">
          <button
            type="button"
            className={`flex items-center gap-2 pb-3.5 text-sm font-semibold transition-all border-b-2 cursor-pointer ${
              activeTab === "notes"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
            onClick={() => setActiveTab("notes")}
            data-testid="tab-notes"
          >
            <FiFileText />
            <span>Notes</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                activeTab === "notes"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {filteredNotes.length}
            </span>
          </button>

          <button
            type="button"
            className={`flex items-center gap-2 pb-3.5 text-sm font-semibold transition-all border-b-2 cursor-pointer ${
              activeTab === "tasks"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
            onClick={() => setActiveTab("tasks")}
            data-testid="tab-tasks"
          >
            <FiCheckSquare />
            <span>Tasks</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                activeTab === "tasks"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {metrics.pendingTasks} pending
            </span>
          </button>
        </div>

        {/* Create modal triggers */}
        <div className="pb-2">
          {activeTab === "notes" ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
              onClick={handleOpenCreateNote}
              data-testid="btn-new-note"
            >
              <FiPlus />
              <span>New Note</span>
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
              onClick={handleOpenCreateTask}
              data-testid="btn-new-task"
            >
              <FiPlus />
              <span>New Task</span>
            </button>
          )}
        </div>
      </div>

      {/* Shared Filter Bar */}
      <section className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-6">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
          <input
            type="text"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
            placeholder={activeTab === "notes" ? "Search notes by title, content, or tags..." : "Search tasks..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="search-input"
          />
        </div>

        {/* Filters according to active tab */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            data-testid="filter-category"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          {activeTab === "tasks" && (
            <>
              {/* Task Status Filter */}
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                {["all", "pending", "completed"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`rounded-lg px-2.5 py-1 capitalize cursor-pointer transition-colors ${
                      taskStatusFilter === st
                        ? "bg-white text-slate-900 shadow-xs font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    onClick={() => setTaskStatusFilter(st)}
                    data-testid={`filter-status-${st}`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Priority Filter */}
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
                value={taskPriorityFilter}
                onChange={(e) => setTaskPriorityFilter(e.target.value)}
                data-testid="filter-priority"
              >
                {PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>

              {/* Sort By */}
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
                value={taskSortBy}
                onChange={(e) => setTaskSortBy(e.target.value)}
                data-testid="filter-sort"
              >
                <option value="dueDate">Sort by Due Date</option>
                <option value="priority">Sort by Priority</option>
                <option value="newest">Sort by Newest</option>
              </select>
            </>
          )}
        </div>
      </section>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <FiRefreshCw className="cf-spin text-indigo-600 text-2xl" />
        </div>
      )}

      {/* TAB 1: NOTES CONTENT */}
      {!isLoading && activeTab === "notes" && (
        <>
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 mb-3">
                <FiFileText className="text-xl" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">No notes found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                {searchQuery || selectedCategory !== "all"
                  ? "Try adjusting your search query or category filters."
                  : "Start by writing or dictating career notes, interview answers, or concepts to remember."}
              </p>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
                onClick={handleOpenCreateNote}
              >
                <FiPlus />
                <span>Create Your First Note</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="notes-grid">
              {filteredNotes.map((note) => (
                <article
                  key={note._id}
                  className={`group relative rounded-2xl border bg-white p-5 shadow-xs transition-all hover:shadow-md flex flex-col justify-between ${
                    note.isPinned ? "border-indigo-300 ring-1 ring-indigo-200" : "border-slate-200"
                  }`}
                  data-testid={`note-card-${note._id}`}
                >
                  <div>
                    {/* Header: Category + Pin + Date */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${getCategoryBadge(
                          note.category
                        )}`}
                      >
                        {note.category || "General"}
                      </span>

                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-400">
                          {formatDate(note.updatedAt || note.createdAt)}
                        </span>
                        <button
                          type="button"
                          className={`p-1 rounded-md text-xs cursor-pointer transition-colors ${
                            note.isPinned
                              ? "text-indigo-600 hover:text-indigo-700"
                              : "text-slate-300 hover:text-slate-600"
                          }`}
                          title={note.isPinned ? "Unpin note" : "Pin note to top"}
                          onClick={() => handleTogglePinNote(note)}
                        >
                          <FiBookmark className={note.isPinned ? "fill-indigo-600" : ""} />
                        </button>
                      </div>
                    </div>

                    {/* Title */}
                    <h3 className="text-sm font-bold text-slate-900 mb-2 leading-snug line-clamp-2">
                      {note.title}
                    </h3>

                    {/* Content Preview */}
                    <p className="text-xs text-slate-600 whitespace-pre-line line-clamp-4 leading-relaxed mb-3">
                      {note.content}
                    </p>

                    {/* Tags */}
                    {Array.isArray(note.tags) && note.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {note.tags.map((tag, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 text-[10px] text-slate-600"
                          >
                            <FiTag className="text-[9px] text-slate-400" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Converted to Task indicator */}
                    {note.convertedToTaskId && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md mb-2">
                        <FiCheck className="text-[10px]" />
                        <span>Action item created</span>
                      </div>
                    )}
                  </div>

                  {/* Actions footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-2">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      title="Convert this note into a to-do item"
                      onClick={() => handleOpenConvertModal(note)}
                      data-testid={`btn-convert-note-${note._id}`}
                    >
                      <FiCheckSquare className="text-xs" />
                      <span>Turn into Task</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 text-xs cursor-pointer"
                        title="Edit note"
                        onClick={() => handleOpenEditNote(note)}
                        data-testid={`btn-edit-note-${note._id}`}
                      >
                        <FiEdit2 />
                      </button>
                      <button
                        type="button"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-xs cursor-pointer"
                        title="Delete note"
                        onClick={() => handleDeleteNote(note._id)}
                        data-testid={`btn-delete-note-${note._id}`}
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: TASKS CONTENT */}
      {!isLoading && activeTab === "tasks" && (
        <>
          {filteredTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 mb-3">
                <FiCheckSquare className="text-xl" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">No tasks found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                {searchQuery || selectedCategory !== "all" || taskStatusFilter !== "all"
                  ? "Try changing your status or category filters."
                  : "You have no active tasks. Create one or dictate with voice above."}
              </p>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
                onClick={handleOpenCreateTask}
              >
                <FiPlus />
                <span>Create a Task</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5" data-testid="tasks-list">
              {filteredTasks.map((task) => {
                const isCompleted = task.status === "completed";
                const isOverdue = task.isOverdue && !isCompleted;

                return (
                  <article
                    key={task._id}
                    className={`group rounded-xl border bg-white p-4 shadow-xs transition-all hover:shadow-sm flex items-start gap-3.5 ${
                      isCompleted
                        ? "border-slate-200 bg-slate-50/40"
                        : isOverdue
                        ? "border-rose-300 ring-1 ring-rose-100"
                        : "border-slate-200"
                    }`}
                    data-testid={`task-item-${task._id}`}
                  >
                    {/* Interactive Checkbox */}
                    <button
                      type="button"
                      className={`shrink-0 mt-0.5 rounded-lg p-1 transition-colors cursor-pointer ${
                        isCompleted
                          ? "bg-emerald-600 text-white"
                          : "border border-slate-300 text-slate-400/60 hover:border-indigo-500 hover:text-indigo-400"
                      }`}
                      title={isCompleted ? "Mark task pending" : "Mark task completed"}
                      onClick={() => handleToggleTaskStatus(task)}
                      data-testid={`btn-toggle-task-${task._id}`}
                    >
                      <FiCheck className="text-xs" />
                    </button>

                    {/* Task Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`text-sm font-semibold ${
                            isCompleted ? "line-through text-slate-400" : "text-slate-900"
                          }`}
                        >
                          {task.title}
                        </span>

                        {/* Priority Badge */}
                        <span
                          className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold border uppercase ${getPriorityBadge(
                            task.priority
                          )}`}
                        >
                          {task.priority || "Medium"}
                        </span>

                        {/* Category Badge */}
                        <span
                          className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium border capitalize ${getCategoryBadge(
                            task.category
                          )}`}
                        >
                          {task.category || "General"}
                        </span>

                        {/* Overdue Badge */}
                        {isOverdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white animate-pulse">
                            <FiAlertCircle className="text-[10px]" />
                            <span>Overdue</span>
                          </span>
                        )}
                      </div>

                      {/* Description */}
                      {task.description && (
                        <p
                          className={`text-xs mb-2 leading-relaxed ${
                            isCompleted ? "text-slate-400 line-through" : "text-slate-600"
                          }`}
                        >
                          {task.description}
                        </p>
                      )}

                      {/* Meta: Due Date + Source Note */}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        {task.dueDate && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isOverdue ? "text-rose-600 font-semibold" : "text-slate-500"
                            }`}
                          >
                            <FiCalendar className="text-xs" />
                            <span>Due: {formatDate(task.dueDate)}</span>
                          </span>
                        )}

                        {task.sourceNoteId && (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <FiFileText className="text-xs" />
                            <span>Converted from note</span>
                          </span>
                        )}

                        {isCompleted && task.completedAt && (
                          <span className="text-emerald-600">
                            Completed {formatDate(task.completedAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 text-xs cursor-pointer"
                        title="Edit task"
                        onClick={() => handleOpenEditTask(task)}
                        data-testid={`btn-edit-task-${task._id}`}
                      >
                        <FiEdit2 />
                      </button>
                      <button
                        type="button"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-xs cursor-pointer"
                        title="Delete task"
                        onClick={() => handleDeleteTask(task._id)}
                        data-testid={`btn-delete-task-${task._id}`}
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* 1. NOTE CREATE/EDIT MODAL                                                 */}
      {/* ========================================================================= */}
      {noteModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={editingNote ? "Edit Note" : "Create Note"}
            data-testid="note-modal"
            onClick={(e) => {
              if (e.target === e.currentTarget) setNoteModalOpen(false);
            }}
          >
            <div
              className="flex flex-col w-full sm:max-w-xl bg-white shadow-2xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] sm:max-h-[85vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-white">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 font-bold">
                    <FiFileText />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {editingNote ? "Edit Note" : "Create Career Note"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Save learning ideas, interview preparation answers, or reminders.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                  onClick={() => setNoteModalOpen(false)}
                >
                  <FiX className="text-base" />
                </button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSaveNoteModal} className="flex-1 overflow-y-auto p-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    placeholder="E.g., Star pattern logic, SQL window functions, System design tips"
                    value={noteForm.title}
                    onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                    data-testid="note-form-title"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                      value={noteForm.category}
                      onChange={(e) => setNoteForm({ ...noteForm, category: e.target.value })}
                    >
                      {CATEGORIES.filter((c) => c.id !== "all").map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tags (Comma-separated)
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      placeholder="react, dsa, frontend"
                      value={noteForm.tags}
                      onChange={(e) => setNoteForm({ ...noteForm, tags: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Content <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={6}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none leading-relaxed font-sans"
                    placeholder="Enter your detailed notes, code snippets, reminders, or bullet points here..."
                    value={noteForm.content}
                    onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                    data-testid="note-form-content"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="pinNoteCheck"
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    checked={noteForm.isPinned}
                    onChange={(e) => setNoteForm({ ...noteForm, isPinned: e.target.checked })}
                  />
                  <label htmlFor="pinNoteCheck" className="text-xs font-semibold text-slate-700 cursor-pointer">
                    Pin this note to the top of the list
                  </label>
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    onClick={() => setNoteModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
                    data-testid="btn-save-note-modal"
                  >
                    {editingNote ? "Update Note" : "Save Note"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ========================================================================= */}
      {/* 2. TASK CREATE/EDIT MODAL                                                 */}
      {/* ========================================================================= */}
      {taskModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={editingTask ? "Edit Task" : "Create Task"}
            data-testid="task-modal"
            onClick={(e) => {
              if (e.target === e.currentTarget) setTaskModalOpen(false);
            }}
          >
            <div
              className="flex flex-col w-full sm:max-w-xl bg-white shadow-2xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] sm:max-h-[85vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-white">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 font-bold">
                    <FiCheckSquare />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {editingTask ? "Edit Task" : "Create Action Item"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Track your career tasks, coding practice, and deadlines.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                  onClick={() => setTaskModalOpen(false)}
                >
                  <FiX className="text-base" />
                </button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSaveTaskModal} className="flex-1 overflow-y-auto p-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Task Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    placeholder="E.g., Complete 3 LeetCode pattern questions, Update LinkedIn experience"
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                    data-testid="task-form-title"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    rows={3}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none leading-relaxed"
                    placeholder="Add details, criteria for completion, or resource links..."
                    value={taskForm.description}
                    onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                      value={taskForm.category}
                      onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value })}
                    >
                      {CATEGORIES.filter((c) => c.id !== "all").map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Priority
                    </label>
                    <select
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none capitalize"
                      value={taskForm.priority}
                      onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                      value={taskForm.dueDate}
                      onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                      data-testid="task-form-due-date"
                    />
                  </div>
                </div>

                {editingTask && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none capitalize"
                      value={taskForm.status}
                      onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                    >
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    onClick={() => setTaskModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
                    data-testid="btn-save-task-modal"
                  >
                    {editingTask ? "Update Task" : "Save Task"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ========================================================================= */}
      {/* 3. CONVERT NOTE TO TASK MODAL                                             */}
      {/* ========================================================================= */}
      {convertModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Convert Note to Task"
            data-testid="convert-note-modal"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConvertModalOpen(false);
            }}
          >
            <div
              className="flex flex-col w-full sm:max-w-md bg-white shadow-2xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] sm:max-h-[85vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-white">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 font-bold">
                    <FiCheckSquare />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Turn Note into Task</h3>
                    <p className="text-xs text-slate-500">
                      Convert your note into a prioritized action item.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                  onClick={() => setConvertModalOpen(false)}
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handleConfirmConvert} className="p-5 space-y-3.5 overflow-y-auto">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Task Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                    value={convertForm.title}
                    onChange={(e) => setConvertForm({ ...convertForm, title: e.target.value })}
                    data-testid="convert-form-title"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Priority
                    </label>
                    <select
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none capitalize"
                      value={convertForm.priority}
                      onChange={(e) => setConvertForm({ ...convertForm, priority: e.target.value })}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Due Date (Optional)
                    </label>
                    <input
                      type="date"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                      value={convertForm.dueDate}
                      onChange={(e) => setConvertForm({ ...convertForm, dueDate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    onClick={() => setConvertModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-xs cursor-pointer"
                    data-testid="btn-confirm-convert"
                  >
                    Convert to Task
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
