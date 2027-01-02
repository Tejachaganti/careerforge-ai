"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/careerNotesTasksController");

const router = express.Router();

// Enforce authentication across all notes & tasks endpoints
router.use(protect);

// Metrics
router.get("/metrics", (req, res) => controller.getMetrics(req, res));

// Notes routes
router.get("/notes", (req, res) => controller.getNotes(req, res));
router.post("/notes", (req, res) => controller.createNote(req, res));
router.get("/notes/:id", (req, res) => controller.getNoteById(req, res));
router.put("/notes/:id", (req, res) => controller.updateNote(req, res));
router.delete("/notes/:id", (req, res) => controller.deleteNote(req, res));
router.post("/notes/:id/convert-to-task", (req, res) => controller.convertNoteToTask(req, res));

// Tasks routes
router.get("/tasks", (req, res) => controller.getTasks(req, res));
router.post("/tasks", (req, res) => controller.createTask(req, res));
router.get("/tasks/:id", (req, res) => controller.getTaskById(req, res));
router.put("/tasks/:id", (req, res) => controller.updateTask(req, res));
router.patch("/tasks/:id/status", (req, res) => controller.toggleTaskStatus(req, res));
router.delete("/tasks/:id", (req, res) => controller.deleteTask(req, res));

module.exports = router;
