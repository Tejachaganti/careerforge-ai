"use strict";

const { CareerNote } = require("../../models/CareerNote");
const { CareerTask } = require("../../models/CareerTask");
const { notificationService } = require("../notification/notification.service");

async function syncTaskReminder(task, { cancel = false } = {}) {
  const taskId = task._id.toString();
  await require("../../models/Notification").updateMany(
    { userId: task.userId, "metadata.taskId": taskId, status: "pending" },
    { $set: { status: "cancelled" } }
  );
  if (!cancel && task.status === "pending" && task.dueDate && new Date(task.dueDate) > new Date()) {
    await notificationService.createNotification(task.userId.toString(), {
      type: "reminder",
      category: "tasks",
      priority: task.priority === "high" ? "high" : "normal",
      title: `Task due: ${task.title}`,
      message: "Your career task is due. Open it to review or update its status.",
      scheduledFor: task.dueDate,
      idempotencyKey: `task:${taskId}:due:${new Date(task.dueDate).toISOString()}:rev:${task.updatedAt?.getTime() || 0}`,
      metadata: { taskId, route: "/notes", action: "open_task" },
    });
  }
}

class CareerNotesTasksService {
  /*
  |--------------------------------------------------------------------------
  | NOTES METHODS
  |--------------------------------------------------------------------------
  */

  async getNotes({ userId, category, search }) {
    if (!userId) throw new Error("User ID is required");

    const query = { userId };

    if (category && category !== "all") {
      query.category = category.toLowerCase().trim();
    }

    if (search && search.trim()) {
      const re = new RegExp(search.trim(), "i");
      query.$or = [{ title: re }, { content: re }, { tags: re }];
    }

    const notes = await CareerNote.find(query)
      .sort({ isPinned: -1, updatedAt: -1 })
      .lean();

    return notes;
  }

  async getNoteById({ userId, noteId }) {
    if (!userId || !noteId) throw new Error("User ID and Note ID are required");
    const note = await CareerNote.findOne({ _id: noteId, userId }).lean();
    if (!note) {
      const err = new Error("Note not found or unauthorized");
      err.statusCode = 404;
      throw err;
    }
    return note;
  }

  async createNote({ userId, title, content, category, tags, isPinned }) {
    if (!userId) throw new Error("User ID is required");
    if (!title || !title.trim()) {
      const err = new Error("Note title is required");
      err.statusCode = 400;
      throw err;
    }
    if (!content || !content.trim()) {
      const err = new Error("Note content is required");
      err.statusCode = 400;
      throw err;
    }

    const cleanCategory = (category || "general").toLowerCase().trim();
    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof tags === "string"
      ? tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

    const note = await CareerNote.create({
      userId,
      title: title.trim(),
      content: content.trim(),
      category: cleanCategory,
      tags: cleanTags,
      isPinned: Boolean(isPinned),
    });

    return note.toObject();
  }

  async updateNote({ userId, noteId, updates = {} }) {
    if (!userId || !noteId) throw new Error("User ID and Note ID are required");

    const note = await CareerNote.findOne({ _id: noteId, userId });
    if (!note) {
      const err = new Error("Note not found or unauthorized");
      err.statusCode = 404;
      throw err;
    }

    if (updates.title !== undefined) {
      if (!updates.title.trim()) {
        const err = new Error("Note title cannot be empty");
        err.statusCode = 400;
        throw err;
      }
      note.title = updates.title.trim();
    }

    if (updates.content !== undefined) {
      if (!updates.content.trim()) {
        const err = new Error("Note content cannot be empty");
        err.statusCode = 400;
        throw err;
      }
      note.content = updates.content.trim();
    }

    if (updates.category !== undefined) {
      note.category = updates.category.toLowerCase().trim();
    }

    if (updates.tags !== undefined) {
      note.tags = Array.isArray(updates.tags)
        ? updates.tags.map((t) => String(t).trim()).filter(Boolean)
        : typeof updates.tags === "string"
        ? updates.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];
    }

    if (updates.isPinned !== undefined) {
      note.isPinned = Boolean(updates.isPinned);
    }

    await note.save();
    return note.toObject();
  }

  async deleteNote({ userId, noteId }) {
    if (!userId || !noteId) throw new Error("User ID and Note ID are required");
    const result = await CareerNote.findOneAndDelete({ _id: noteId, userId });
    if (!result) {
      const err = new Error("Note not found or unauthorized");
      err.statusCode = 404;
      throw err;
    }
    return { success: true, deletedNoteId: noteId };
  }

  async convertNoteToTask({ userId, noteId, taskOverrides = {} }) {
    const note = await this.getNoteById({ userId, noteId });

    const taskTitle = taskOverrides.title?.trim() || note.title;
    const taskDescription = taskOverrides.description !== undefined
      ? taskOverrides.description?.trim()
      : note.content;
    const taskCategory = taskOverrides.category?.toLowerCase()?.trim() || note.category || "general";
    const taskPriority = taskOverrides.priority?.toLowerCase()?.trim() || "medium";
    const taskDueDate = taskOverrides.dueDate ? new Date(taskOverrides.dueDate) : null;

    const task = await CareerTask.create({
      userId,
      title: taskTitle,
      description: taskDescription,
      category: taskCategory,
      priority: taskPriority,
      dueDate: taskDueDate,
      status: "pending",
      sourceNoteId: note._id,
    });
    await syncTaskReminder(task);

    await CareerNote.updateOne(
      { _id: note._id },
      { $set: { convertedToTaskId: task._id } }
    );

    return {
      note: { ...note, convertedToTaskId: task._id },
      task: task.toObject(),
    };
  }

  /*
  |--------------------------------------------------------------------------
  | TASKS METHODS
  |--------------------------------------------------------------------------
  */

  async getTasks({ userId, status, category, priority, search, sortBy }) {
    if (!userId) throw new Error("User ID is required");

    const query = { userId };

    if (status && status !== "all") {
      query.status = status.toLowerCase().trim();
    }

    if (category && category !== "all") {
      query.category = category.toLowerCase().trim();
    }

    if (priority && priority !== "all") {
      query.priority = priority.toLowerCase().trim();
    }

    if (search && search.trim()) {
      const re = new RegExp(search.trim(), "i");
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

    const tasks = await CareerTask.find(query).sort(sort).lean();
    const now = new Date();

    return tasks.map((task) => {
      const isOverdue = Boolean(
        task.dueDate && task.status === "pending" && new Date(task.dueDate) < now
      );
      return { ...task, isOverdue };
    });
  }

  async getTaskById({ userId, taskId }) {
    if (!userId || !taskId) throw new Error("User ID and Task ID are required");
    const task = await CareerTask.findOne({ _id: taskId, userId }).lean();
    if (!task) {
      const err = new Error("Task not found or unauthorized");
      err.statusCode = 404;
      throw err;
    }
    const isOverdue = Boolean(
      task.dueDate && task.status === "pending" && new Date(task.dueDate) < new Date()
    );
    return { ...task, isOverdue };
  }

  async createTask({ userId, title, description, category, priority, dueDate, sourceNoteId }) {
    if (!userId) throw new Error("User ID is required");
    if (!title || !title.trim()) {
      const err = new Error("Task title is required");
      err.statusCode = 400;
      throw err;
    }

    const cleanCategory = (category || "general").toLowerCase().trim();
    const cleanPriority = (priority || "medium").toLowerCase().trim();
    const cleanDueDate = dueDate ? new Date(dueDate) : null;

    const task = await CareerTask.create({
      userId,
      title: title.trim(),
      description: description ? description.trim() : "",
      category: cleanCategory,
      priority: cleanPriority,
      dueDate: cleanDueDate,
      status: "pending",
      sourceNoteId: sourceNoteId || null,
    });
    await syncTaskReminder(task);

    const taskObj = task.toObject();
    const isOverdue = Boolean(
      taskObj.dueDate && new Date(taskObj.dueDate) < new Date()
    );
    return { ...taskObj, isOverdue };
  }

  async updateTask({ userId, taskId, updates = {} }) {
    if (!userId || !taskId) throw new Error("User ID and Task ID are required");

    const task = await CareerTask.findOne({ _id: taskId, userId });
    if (!task) {
      const err = new Error("Task not found or unauthorized");
      err.statusCode = 404;
      throw err;
    }

    if (updates.title !== undefined) {
      if (!updates.title.trim()) {
        const err = new Error("Task title cannot be empty");
        err.statusCode = 400;
        throw err;
      }
      task.title = updates.title.trim();
    }

    if (updates.description !== undefined) {
      task.description = updates.description.trim();
    }

    if (updates.category !== undefined) {
      task.category = updates.category.toLowerCase().trim();
    }

    if (updates.priority !== undefined) {
      task.priority = updates.priority.toLowerCase().trim();
    }

    if (updates.dueDate !== undefined) {
      task.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    }

    if (updates.status !== undefined) {
      const nextStatus = updates.status.toLowerCase().trim();
      task.status = nextStatus;
      if (nextStatus === "completed") {
        task.completedAt = new Date();
      } else {
        task.completedAt = null;
      }
    }

    await task.save();
    if (updates.dueDate !== undefined || updates.status !== undefined) {
      await syncTaskReminder(task);
    }
    const taskObj = task.toObject();
    const isOverdue = Boolean(
      taskObj.dueDate && taskObj.status === "pending" && new Date(taskObj.dueDate) < new Date()
    );
    return { ...taskObj, isOverdue };
  }

  async toggleTaskStatus({ userId, taskId, status }) {
    const task = await this.getTaskById({ userId, taskId });
    const nextStatus = status
      ? status.toLowerCase().trim()
      : task.status === "completed"
      ? "pending"
      : "completed";

    return this.updateTask({ userId, taskId, updates: { status: nextStatus } });
  }

  async deleteTask({ userId, taskId }) {
    if (!userId || !taskId) throw new Error("User ID and Task ID are required");
    const result = await CareerTask.findOneAndDelete({ _id: taskId, userId });
    if (!result) {
      const err = new Error("Task not found or unauthorized");
      err.statusCode = 404;
      throw err;
    }
    await syncTaskReminder(result, { cancel: true });
    return { success: true, deletedTaskId: taskId };
  }

  /*
  |--------------------------------------------------------------------------
  | SUMMARY METRICS
  |--------------------------------------------------------------------------
  */

  async getMetrics({ userId }) {
    if (!userId) throw new Error("User ID is required");

    const [totalNotes, allTasks] = await Promise.all([
      CareerNote.countDocuments({ userId }),
      CareerTask.find({ userId }).select("status dueDate").lean(),
    ]);

    const now = new Date();
    let pendingTasks = 0;
    let completedTasks = 0;
    let overdueTasks = 0;

    for (const t of allTasks) {
      if (t.status === "completed") {
        completedTasks++;
      } else {
        pendingTasks++;
        if (t.dueDate && new Date(t.dueDate) < now) {
          overdueTasks++;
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
