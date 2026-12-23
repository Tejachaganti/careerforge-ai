import api from "./api";

function unwrap(res) {
  if (res && res.data && res.data.data !== undefined) {
    return res.data.data;
  }
  return res.data;
}

const notesTasksService = {
  // Metrics
  async getMetrics() {
    const res = await api.get("/notes-tasks/metrics");
    return unwrap(res);
  },

  // Notes
  async getNotes({ category, search } = {}) {
    const params = {};
    if (category && category !== "all") params.category = category;
    if (search && search.trim()) params.search = search.trim();

    const res = await api.get("/notes-tasks/notes", { params });
    return unwrap(res);
  },

  async getNoteById(noteId) {
    const res = await api.get(`/notes-tasks/notes/${noteId}`);
    return unwrap(res);
  },

  async createNote({ title, content, category = "general", tags = [], isPinned = false }) {
    const res = await api.post("/notes-tasks/notes", {
      title,
      content,
      category,
      tags,
      isPinned,
    });
    return unwrap(res);
  },

  async updateNote(noteId, updates) {
    const res = await api.put(`/notes-tasks/notes/${noteId}`, updates);
    return unwrap(res);
  },

  async deleteNote(noteId) {
    const res = await api.delete(`/notes-tasks/notes/${noteId}`);
    return unwrap(res);
  },

  async convertNoteToTask(noteId, taskOverrides = {}) {
    const res = await api.post(`/notes-tasks/notes/${noteId}/convert-to-task`, taskOverrides);
    return unwrap(res);
  },

  // Tasks
  async getTasks({ status, category, priority, search, sortBy } = {}) {
    const params = {};
    if (status && status !== "all") params.status = status;
    if (category && category !== "all") params.category = category;
    if (priority && priority !== "all") params.priority = priority;
    if (search && search.trim()) params.search = search.trim();
    if (sortBy) params.sortBy = sortBy;

    const res = await api.get("/notes-tasks/tasks", { params });
    return unwrap(res);
  },

  async getTaskById(taskId) {
    const res = await api.get(`/notes-tasks/tasks/${taskId}`);
    return unwrap(res);
  },

  async createTask({
    title,
    description = "",
    category = "general",
    priority = "medium",
    dueDate = null,
    sourceNoteId = null,
  }) {
    const res = await api.post("/notes-tasks/tasks", {
      title,
      description,
      category,
      priority,
      dueDate,
      sourceNoteId,
    });
    return unwrap(res);
  },

  async updateTask(taskId, updates) {
    const res = await api.put(`/notes-tasks/tasks/${taskId}`, updates);
    return unwrap(res);
  },

  async toggleTaskStatus(taskId, status) {
    const res = await api.patch(`/notes-tasks/tasks/${taskId}/status`, { status });
    return unwrap(res);
  },

  async deleteTask(taskId) {
    const res = await api.delete(`/notes-tasks/tasks/${taskId}`);
    return unwrap(res);
  },
};

export default notesTasksService;
