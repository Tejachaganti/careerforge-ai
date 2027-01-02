"use strict";

const mongoose = require("mongoose");
const { CareerNote, NOTE_CATEGORIES } = require("../../models/CareerNote");
const {
  CareerTask,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} = require("../../models/CareerTask");
const ApiError = require("../../utils/ApiError");

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertValidObjectId(id, label) {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
    throw new ApiError(400, `Invalid ${label} ID`);
  }
}

function normalizeEnum(value, allowed, fallback, label) {
  const candidate = value === undefined || value === null || value === ""
    ? fallback
    : String(value).toLowerCase().trim();
  if (!allowed.includes(candidate)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
  return candidate;
}

function parseOptionalDate(value, label = "dueDate") {
  if (value === undefined || value === null || value === "") return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `Invalid ${label}`);
  }
  return parsed;
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function computeIsOverdue(task, now = new Date()) {
  return Boolean(
    task.dueDate && task.status === "pending" && new Date(task.dueDate) < now
  );
}

class CareerNotesTasksService {
  constructor({
    noteModel = CareerNote,
    taskModel = CareerTask,
    notificationSync = null,
  } = {}) {
    this.noteModel = noteModel;
    this.taskModel = taskModel;
    this.notificationSync = notificationSync;
  }

  async syncTaskReminder(task, options = {}) {
    if (typeof this.notificationSync !== "function") return;
    try {
      await this.notificationSync(task, options);
    } catch (err) {
      console.warn(
        "[CareerNotesTasksService] Optional notification sync failed:",
        err?.message || "Unknown error"
      );
    }
  }

  /*
  |--------------------------------------------------------------------------
  | NOTES METHODS
  |--------------------------------------------------------------------------
  */

  async getNotes({ userId, category, search } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");

    const query = { userId };

    if (category && category !== "all") {
      query.category = normalizeEnum(category, NOTE_CATEGORIES, "general", "note category");
    }

    if (typeof search === "string" && search.trim()) {
      const re = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [{ title: re }, { content: re }, { tags: re }];
    }

    return this.noteModel.find(query).sort({ isPinned: -1, updatedAt: -1 }).lean();
  }

  async getNoteById({ userId, noteId } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    assertValidObjectId(noteId, "note");

    const note = await this.noteModel.findOne({ _id: noteId, userId }).lean();
    if (!note) {
      throw new ApiError(404, "Note not found or unauthorized");
    }
    return note;
  }

  async createNote({ userId, title, content, category, tags, isPinned } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    if (typeof title !== "string" || !title.trim()) {
      throw new ApiError(400, "Note title is required");
    }
    if (title.trim().length > 200) {
      throw new ApiError(400, "Note title cannot exceed 200 characters");
    }
    if (typeof content !== "string" || !content.trim()) {
      throw new ApiError(400, "Note content is required");
    }

    const cleanCategory = normalizeEnum(category, NOTE_CATEGORIES, "general", "note category");
    const cleanTags = normalizeTags(tags);

    const note = await this.noteModel.create({
      userId,
      title: title.trim(),
      content: content.trim(),
      category: cleanCategory,
      tags: cleanTags,
      isPinned: Boolean(isPinned),
    });

    return typeof note.toObject === "function" ? note.toObject() : note;
  }

  async updateNote({ userId, noteId, updates = {} } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    assertValidObjectId(noteId, "note");

    const note = await this.noteModel.findOne({ _id: noteId, userId });
    if (!note) {
      throw new ApiError(404, "Note not found or unauthorized");
    }

    if (updates.title !== undefined) {
      if (typeof updates.title !== "string" || !updates.title.trim()) {
        throw new ApiError(400, "Note title cannot be empty");
      }
      if (updates.title.trim().length > 200) {
        throw new ApiError(400, "Note title cannot exceed 200 characters");
      }
      note.title = updates.title.trim();
    }

    if (updates.content !== undefined) {
      if (typeof updates.content !== "string" || !updates.content.trim()) {
        throw new ApiError(400, "Note content cannot be empty");
      }
      note.content = updates.content.trim();
    }

    if (updates.category !== undefined) {
      note.category = normalizeEnum(updates.category, NOTE_CATEGORIES, "general", "note category");
    }

    if (updates.tags !== undefined) {
      note.tags = normalizeTags(updates.tags);
    }

    if (updates.isPinned !== undefined) {
      note.isPinned = Boolean(updates.isPinned);
    }

    await note.save();
    return typeof note.toObject === "function" ? note.toObject() : note;
  }

  async deleteNote({ userId, noteId } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    assertValidObjectId(noteId, "note");

    const result = await this.noteModel.findOneAndDelete({ _id: noteId, userId });
    if (!result) {
      throw new ApiError(404, "Note not found or unauthorized");
    }
    return { success: true, deletedNoteId: noteId };
  }

  async convertNoteToTask({ userId, noteId, taskOverrides = {} } = {}) {
    const note = await this.getNoteById({ userId, noteId });

    const taskTitle =
      typeof taskOverrides.title === "string" && taskOverrides.title.trim()
        ? taskOverrides.title.trim()
        : note.title;
    if (taskTitle.length > 250) {
      throw new ApiError(400, "Task title cannot exceed 250 characters");
    }

    const taskDescription =
      taskOverrides.description !== undefined
        ? String(taskOverrides.description || "").trim()
        : note.content;
    const taskCategory = normalizeEnum(
      taskOverrides.category || note.category,
      TASK_CATEGORIES,
      "general",
      "task category"
    );
    const taskPriority = normalizeEnum(
      taskOverrides.priority,
      TASK_PRIORITIES,
      "medium",
      "task priority"
    );
    const taskDueDate = parseOptionalDate(taskOverrides.dueDate);

    const task = await this.taskModel.create({
      userId,
      title: taskTitle,
      description: taskDescription,
      category: taskCategory,
      priority: taskPriority,
      dueDate: taskDueDate,
      status: "pending",
      sourceNoteId: note._id,
    });
    await this.syncTaskReminder(task);

    await this.noteModel.updateOne(
      { _id: note._id, userId },
      { $set: { convertedToTaskId: task._id } }
    );

    const taskObj = typeof task.toObject === "function" ? task.toObject() : task;
    return {
      note: { ...note, convertedToTaskId: task._id },
      task: { ...taskObj, isOverdue: computeIsOverdue(taskObj) },
    };
  }

  /*
  |--------------------------------------------------------------------------
  | TASKS METHODS
  |--------------------------------------------------------------------------
  */

  async getTasks({ userId, status, category, priority, search, sortBy } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");

    const query = { userId };

    if (status && status !== "all") {
      query.status = normalizeEnum(status, TASK_STATUSES, "pending", "task status");
    }

    if (category && category !== "all") {
      query.category = normalizeEnum(category, TASK_CATEGORIES, "general", "task category");
    }

    if (priority && priority !== "all") {
      query.priority = normalizeEnum(priority, TASK_PRIORITIES, "medium", "task priority");
    }

    if (typeof search === "string" && search.trim()) {
      const re = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [{ title: re }, { description: re }];
    }

    let sort = { status: 1, dueDate: 1, createdAt: -1 };
    if (sortBy === "dueDate") {
      sort = { dueDate: 1, createdAt: -1 };
    } else if (sortBy === "priority") {
      sort = { priority: 1, createdAt: -1 };
    } else if (sortBy === "newest") {
      sort = { createdAt: -1 };
    }

    const tasks = await this.taskModel.find(query).sort(sort).lean();
    const now = new Date();

    return tasks.map((task) => ({
      ...task,
      isOverdue: computeIsOverdue(task, now),
    }));
  }

  async getTaskById({ userId, taskId } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    assertValidObjectId(taskId, "task");

    const task = await this.taskModel.findOne({ _id: taskId, userId }).lean();
    if (!task) {
      throw new ApiError(404, "Task not found or unauthorized");
    }
    return {
      ...task,
      isOverdue: computeIsOverdue(task),
    };
  }

  async createTask({
    userId,
    title,
    description,
    category,
    priority,
    dueDate,
    sourceNoteId,
  } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    if (typeof title !== "string" || !title.trim()) {
      throw new ApiError(400, "Task title is required");
    }
    if (title.trim().length > 250) {
      throw new ApiError(400, "Task title cannot exceed 250 characters");
    }

    const cleanCategory = normalizeEnum(category, TASK_CATEGORIES, "general", "task category");
    const cleanPriority = normalizeEnum(priority, TASK_PRIORITIES, "medium", "task priority");
    const cleanDueDate = parseOptionalDate(dueDate);
    if (sourceNoteId !== undefined && sourceNoteId !== null && sourceNoteId !== "") {
      assertValidObjectId(sourceNoteId, "sourceNote");
    }

    const task = await this.taskModel.create({
      userId,
      title: title.trim(),
      description: typeof description === "string" ? description.trim() : "",
      category: cleanCategory,
      priority: cleanPriority,
      dueDate: cleanDueDate,
      status: "pending",
      sourceNoteId: sourceNoteId || null,
    });
    await this.syncTaskReminder(task);

    const taskObj = typeof task.toObject === "function" ? task.toObject() : task;
    return {
      ...taskObj,
      isOverdue: computeIsOverdue(taskObj),
    };
  }

  async updateTask({ userId, taskId, updates = {} } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    assertValidObjectId(taskId, "task");

    const task = await this.taskModel.findOne({ _id: taskId, userId });
    if (!task) {
      throw new ApiError(404, "Task not found or unauthorized");
    }

    if (updates.title !== undefined) {
      if (typeof updates.title !== "string" || !updates.title.trim()) {
        throw new ApiError(400, "Task title cannot be empty");
      }
      if (updates.title.trim().length > 250) {
        throw new ApiError(400, "Task title cannot exceed 250 characters");
      }
      task.title = updates.title.trim();
    }

    if (updates.description !== undefined) {
      task.description = String(updates.description || "").trim();
    }

    if (updates.category !== undefined) {
      task.category = normalizeEnum(updates.category, TASK_CATEGORIES, "general", "task category");
    }

    if (updates.priority !== undefined) {
      task.priority = normalizeEnum(updates.priority, TASK_PRIORITIES, "medium", "task priority");
    }

    if (updates.dueDate !== undefined) {
      task.dueDate = parseOptionalDate(updates.dueDate);
    }

    if (updates.status !== undefined) {
      const nextStatus = normalizeEnum(updates.status, TASK_STATUSES, "pending", "task status");
      task.status = nextStatus;
      task.completedAt = nextStatus === "completed" ? new Date() : null;
    }

    await task.save();
    if (updates.dueDate !== undefined || updates.status !== undefined) {
      await this.syncTaskReminder(task);
    }

    const taskObj = typeof task.toObject === "function" ? task.toObject() : task;
    return {
      ...taskObj,
      isOverdue: computeIsOverdue(taskObj),
    };
  }

  async toggleTaskStatus({ userId, taskId, status } = {}) {
    const task = await this.getTaskById({ userId, taskId });
    const nextStatus =
      status !== undefined && status !== null && status !== ""
        ? normalizeEnum(status, TASK_STATUSES, task.status, "task status")
        : task.status === "completed"
        ? "pending"
        : "completed";

    return this.updateTask({ userId, taskId, updates: { status: nextStatus } });
  }

  async deleteTask({ userId, taskId } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");
    assertValidObjectId(taskId, "task");

    const result = await this.taskModel.findOneAndDelete({ _id: taskId, userId });
    if (!result) {
      throw new ApiError(404, "Task not found or unauthorized");
    }
    await this.syncTaskReminder(result, { cancel: true });
    return { success: true, deletedTaskId: taskId };
  }

  /*
  |--------------------------------------------------------------------------
  | SUMMARY METRICS
  |--------------------------------------------------------------------------
  */

  async getMetrics({ userId } = {}) {
    if (!userId) throw new ApiError(400, "User ID is required");

    const [totalNotes, allTasks] = await Promise.all([
      this.noteModel.countDocuments({ userId }),
      this.taskModel.find({ userId }).select("status dueDate").lean(),
    ]);

    const now = new Date();
    let pendingTasks = 0;
    let completedTasks = 0;
    let overdueTasks = 0;

    for (const t of allTasks) {
      if (t.status === "completed") {
        completedTasks += 1;
      } else {
        pendingTasks += 1;
        if (t.dueDate && new Date(t.dueDate) < now) {
          overdueTasks += 1;
        }
      }
    }

    return {
      totalNotes,
      totalTasks: allTasks.length,
      pendingTasks,
      completedTasks,
      overdueTasks,
    };
  }
}

module.exports = new CareerNotesTasksService();
module.exports.CareerNotesTasksService = CareerNotesTasksService;
