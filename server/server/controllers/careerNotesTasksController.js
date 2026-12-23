"use strict";

const service = require("../services/career/careerNotesTasks.service");

class CareerNotesTasksController {
  // NOTES
  async getNotes(req, res) {
    try {
      const userId = req.user._id;
      const { category, search } = req.query;
      const notes = await service.getNotes({ userId, category, search });
      return res.status(200).json({ success: true, count: notes.length, data: notes });
    } catch (err) {
      console.error("[CareerNotesTasksController] getNotes error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to retrieve notes",
      });
    }
  }

  async getNoteById(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const note = await service.getNoteById({ userId, noteId: id });
      return res.status(200).json({ success: true, data: note });
    } catch (err) {
      console.error("[CareerNotesTasksController] getNoteById error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to retrieve note",
      });
    }
  }

  async createNote(req, res) {
    try {
      const userId = req.user._id;
      const { title, content, category, tags, isPinned } = req.body;
      const note = await service.createNote({
        userId,
        title,
        content,
        category,
        tags,
        isPinned,
      });
      return res.status(201).json({ success: true, data: note });
    } catch (err) {
      console.error("[CareerNotesTasksController] createNote error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to create note",
      });
    }
  }

  async updateNote(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const note = await service.updateNote({ userId, noteId: id, updates: req.body });
      return res.status(200).json({ success: true, data: note });
    } catch (err) {
      console.error("[CareerNotesTasksController] updateNote error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to update note",
      });
    }
  }

  async deleteNote(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const result = await service.deleteNote({ userId, noteId: id });
      return res.status(200).json(result);
    } catch (err) {
      console.error("[CareerNotesTasksController] deleteNote error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to delete note",
      });
    }
  }

  async convertNoteToTask(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const result = await service.convertNoteToTask({
        userId,
        noteId: id,
        taskOverrides: req.body,
      });
      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      console.error("[CareerNotesTasksController] convertNoteToTask error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to convert note to task",
      });
    }
  }

  // TASKS
  async getTasks(req, res) {
    try {
      const userId = req.user._id;
      const { status, category, priority, search, sortBy } = req.query;
      const tasks = await service.getTasks({
        userId,
        status,
        category,
        priority,
        search,
        sortBy,
      });
      return res.status(200).json({ success: true, count: tasks.length, data: tasks });
    } catch (err) {
      console.error("[CareerNotesTasksController] getTasks error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to retrieve tasks",
      });
    }
  }

  async getTaskById(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const task = await service.getTaskById({ userId, taskId: id });
      return res.status(200).json({ success: true, data: task });
    } catch (err) {
      console.error("[CareerNotesTasksController] getTaskById error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to retrieve task",
      });
    }
  }

  async createTask(req, res) {
    try {
      const userId = req.user._id;
      const { title, description, category, priority, dueDate, sourceNoteId } = req.body;
      const task = await service.createTask({
        userId,
        title,
        description,
        category,
        priority,
        dueDate,
        sourceNoteId,
      });
      return res.status(201).json({ success: true, data: task });
    } catch (err) {
      console.error("[CareerNotesTasksController] createTask error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to create task",
      });
    }
  }

  async updateTask(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const task = await service.updateTask({ userId, taskId: id, updates: req.body });
      return res.status(200).json({ success: true, data: task });
    } catch (err) {
      console.error("[CareerNotesTasksController] updateTask error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to update task",
      });
    }
  }

  async toggleTaskStatus(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const { status } = req.body;
      const task = await service.toggleTaskStatus({ userId, taskId: id, status });
      return res.status(200).json({ success: true, data: task });
    } catch (err) {
      console.error("[CareerNotesTasksController] toggleTaskStatus error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to toggle task status",
      });
    }
  }

  async deleteTask(req, res) {
    try {
      const userId = req.user._id;
      const { id } = req.params;
      const result = await service.deleteTask({ userId, taskId: id });
      return res.status(200).json(result);
    } catch (err) {
      console.error("[CareerNotesTasksController] deleteTask error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to delete task",
      });
    }
  }

  // METRICS
  async getMetrics(req, res) {
    try {
      const userId = req.user._id;
      const metrics = await service.getMetrics({ userId });
      return res.status(200).json({ success: true, data: metrics });
    } catch (err) {
      console.error("[CareerNotesTasksController] getMetrics error:", err);
      return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Failed to retrieve notes & tasks metrics",
      });
    }
  }
}

module.exports = new CareerNotesTasksController();
