"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const careerNotesTasksRoutes = require("../routes/careerNotesTasksRoutes");
const careerNotesTasksController = require("../controllers/careerNotesTasksController");
const careerNotesTasksService = require("../services/career/careerNotesTasks.service");
const { CareerNote } = require("../models/CareerNote");
const { CareerTask } = require("../models/CareerTask");
const Notification = require("../models/Notification");
const { NotificationService } = require("../services/notification/notification.service");

// Helper to create mock response object
function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

// -----------------------------------------------------------------------------
// 1. ROUTE CONTRACT & REGISTRATION TESTS
// -----------------------------------------------------------------------------
test("Notes & Tasks Routes: registers protect middleware and all required endpoints", () => {
  assert.ok(careerNotesTasksRoutes, "careerNotesTasksRoutes router should be defined");
  assert.ok(Array.isArray(careerNotesTasksRoutes.stack), "router stack must be an array");

  const routes = [];
  let hasProtectMiddleware = false;

  for (const layer of careerNotesTasksRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    } else if (layer.name === "protect") {
      hasProtectMiddleware = true;
    }
  }

  assert.ok(hasProtectMiddleware, "careerNotesTasksRoutes must enforce protect middleware globally");

  // Notes endpoints
  assert.ok(routes.some((r) => r.method === "GET" && r.path === "/notes"), "Must register GET /notes");
  assert.ok(routes.some((r) => r.method === "POST" && r.path === "/notes"), "Must register POST /notes");
  assert.ok(routes.some((r) => r.method === "GET" && r.path === "/notes/:id"), "Must register GET /notes/:id");
  assert.ok(routes.some((r) => r.method === "PUT" && r.path === "/notes/:id"), "Must register PUT /notes/:id");
  assert.ok(routes.some((r) => r.method === "DELETE" && r.path === "/notes/:id"), "Must register DELETE /notes/:id");
  assert.ok(routes.some((r) => r.method === "POST" && r.path === "/notes/:id/convert-to-task"), "Must register POST /notes/:id/convert-to-task");

  // Tasks endpoints
  assert.ok(routes.some((r) => r.method === "GET" && r.path === "/tasks"), "Must register GET /tasks");
  assert.ok(routes.some((r) => r.method === "POST" && r.path === "/tasks"), "Must register POST /tasks");
  assert.ok(routes.some((r) => r.method === "GET" && r.path === "/tasks/:id"), "Must register GET /tasks/:id");
  assert.ok(routes.some((r) => r.method === "PUT" && r.path === "/tasks/:id"), "Must register PUT /tasks/:id");
  assert.ok(routes.some((r) => r.method === "PATCH" && r.path === "/tasks/:id/status"), "Must register PATCH /tasks/:id/status");
  assert.ok(routes.some((r) => r.method === "DELETE" && r.path === "/tasks/:id"), "Must register DELETE /tasks/:id");

  // Metrics endpoint
  assert.ok(routes.some((r) => r.method === "GET" && r.path === "/metrics"), "Must register GET /metrics");
});

// -----------------------------------------------------------------------------
// 2. CONTROLLER VALIDATION TESTS
// -----------------------------------------------------------------------------
test("Controller Validation: returns 400 when creating note without title or content", async () => {
  const reqNoTitle = {
    user: { _id: new mongoose.Types.ObjectId() },
    body: { content: "Some content without a title" },
  };
  const res1 = createMockRes();
  await careerNotesTasksController.createNote(reqNoTitle, res1);
  assert.equal(res1.statusCode, 400);
  assert.ok(/title is required/i.test(res1.body.message));

  const reqNoContent = {
    user: { _id: new mongoose.Types.ObjectId() },
    body: { title: "Title with no content" },
  };
  const res2 = createMockRes();
  await careerNotesTasksController.createNote(reqNoContent, res2);
  assert.equal(res2.statusCode, 400);
  assert.ok(/content is required/i.test(res2.body.message));
});

test("Controller Validation: returns 400 when creating task without title", async () => {
  const req = {
    user: { _id: new mongoose.Types.ObjectId() },
    body: { description: "Missing title" },
  };
  const res = createMockRes();
  await careerNotesTasksController.createTask(req, res);
  assert.equal(res.statusCode, 400);
  assert.ok(/title is required/i.test(res.body.message));
});

// -----------------------------------------------------------------------------
// 3. DATABASE E2E CRUD & CONVERSION TESTS
// -----------------------------------------------------------------------------
test("End-to-End Service: Note and Task lifecycle with multi-tenant isolation", async (t) => {
  if (mongoose.connection.readyState !== 1) {
    if (process.env.MONGO_URI) {
      try {
        await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 1500 });
      } catch {
        t.skip("MONGO_URI is configured but the database is unavailable from this environment");
        return;
      }
    } else {
      t.skip("No MONGO_URI available for live database test");
      return;
    }
  }

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  try {
    // 1. User A creates a note
    const noteA = await careerNotesTasksService.createNote({
      userId: userA,
      title: "Master Dynamic Programming",
      content: "Focus on memoization and tabulation patterns. Practice Fibonacci and Knapsack.",
      category: "coding",
      tags: ["algorithms", "dsa", "interview-prep"],
      isPinned: true,
    });

    assert.ok(noteA._id, "Note should have an _id");
    assert.equal(noteA.title, "Master Dynamic Programming");
    assert.equal(noteA.category, "coding");
    assert.equal(noteA.isPinned, true);
    assert.equal(noteA.tags.length, 3);

    // 2. User A updates note
    const updatedNoteA = await careerNotesTasksService.updateNote({
      userId: userA,
      noteId: noteA._id,
      updates: {
        title: "Master Dynamic Programming (Rev 2)",
      },
    });
    assert.equal(updatedNoteA.title, "Master Dynamic Programming (Rev 2)");

    // 3. User A converts note to a task
    const tomorrow = new Date(Date.now() + 86400000);
    const conversionResult = await careerNotesTasksService.convertNoteToTask({
      userId: userA,
      noteId: noteA._id,
      taskOverrides: {
        title: "Complete 3 DP Knapsack Problems",
        priority: "high",
        dueDate: tomorrow.toISOString(),
      },
    });

    assert.ok(conversionResult.task, "Conversion should return a created task");
    assert.equal(conversionResult.task.title, "Complete 3 DP Knapsack Problems");
    assert.equal(conversionResult.task.priority, "high");
    assert.equal(String(conversionResult.task.sourceNoteId), String(noteA._id));
    assert.equal(String(conversionResult.note.convertedToTaskId), String(conversionResult.task._id));

    // 4. User A toggles task status to completed
    const completedTask = await careerNotesTasksService.toggleTaskStatus({
      userId: userA,
      taskId: conversionResult.task._id,
      status: "completed",
    });
    assert.equal(completedTask.status, "completed");
    assert.ok(completedTask.completedAt, "Completed task should have completedAt timestamp");
    const completedReminder = await Notification.findOne({ userId: userA, "metadata.taskId": String(conversionResult.task._id) }).lean();
    assert.equal(completedReminder.status, "cancelled", "Completing a task cancels its pending reminder");

    // 5. User A creates a pending task directly
    const directTask = await careerNotesTasksService.createTask({
      userId: userA,
      title: "Revise System Design Basics",
      description: "Review load balancers and caching strategies.",
      category: "interview",
      priority: "medium",
    });
    assert.equal(directTask.status, "pending");

    // 6. User A metrics calculation
    const metricsA = await careerNotesTasksService.getMetrics({ userId: userA });
    assert.equal(metricsA.totalNotes, 1);
    assert.equal(metricsA.totalTasks, 2);
    assert.equal(metricsA.completedTasks, 1);
    assert.equal(metricsA.pendingTasks, 1);

    // 7. Multi-tenant isolation: User B should NOT see User A's data
    const notesB = await careerNotesTasksService.getNotes({ userId: userB });
    const tasksB = await careerNotesTasksService.getTasks({ userId: userB });
    assert.equal(notesB.length, 0, "User B should have 0 notes");
    assert.equal(tasksB.length, 0, "User B should have 0 tasks");

    // User B attempting to access User A's note should throw 404
    await assert.rejects(
      () => careerNotesTasksService.getNoteById({ userId: userB, noteId: noteA._id }),
      (err) => err.statusCode === 404
    );

    // User B attempting to delete User A's task should throw 404
    await assert.rejects(
      () => careerNotesTasksService.deleteTask({ userId: userB, taskId: directTask._id }),
      (err) => err.statusCode === 404
    );

    // 8. Editing a due date replaces its pending reminder, and deletion cancels it.
    const editableDue = new Date(Date.now() + 60 * 60 * 1000);
    const editableTask = await careerNotesTasksService.createTask({
      userId: userA, title: "Edit reminder coverage", dueDate: editableDue.toISOString(),
    });
    const oldReminder = await Notification.findOne({ userId: userA, "metadata.taskId": String(editableTask._id), status: "pending" }).lean();
    assert.ok(oldReminder, "A future task due date creates a persisted pending reminder");
    await careerNotesTasksService.updateTask({
      userId: userA,
      taskId: editableTask._id,
      updates: { dueDate: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() },
    });
    const replacedReminder = await Notification.find({ userId: userA, "metadata.taskId": String(editableTask._id) }).lean();
    assert.equal(replacedReminder.filter((item) => item.status === "pending").length, 1);
    assert.equal(replacedReminder.find((item) => String(item._id) === String(oldReminder._id)).status, "cancelled");
    await careerNotesTasksService.deleteTask({ userId: userA, taskId: editableTask._id });
    assert.equal(await Notification.countDocuments({ userId: userA, "metadata.taskId": String(editableTask._id), status: "pending" }), 0);

    // 9. A due reminder is delivered once from persisted state, including after a fresh service instance runs.
    const dueTask = await careerNotesTasksService.createTask({
      userId: userA,
      title: "Due reminder delivery fixture",
      dueDate: new Date(Date.now() + 1800).toISOString(),
    });
    const dueReminder = await Notification.findOne({ userId: userA, "metadata.taskId": String(dueTask._id), status: "pending" }).lean();
    assert.ok(dueReminder, "Due reminder exists in MongoDB before its scheduled time");
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await mongoose.disconnect();
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    await new NotificationService().processDueNotifications();
    const firstDelivery = await Notification.findById(dueReminder._id).lean();
    assert.equal(firstDelivery.status, "sent", "A fresh worker sweep sends the persisted reminder after its due time");
    await new NotificationService().processDueNotifications();
    const afterRestartSweep = await Notification.find({ userId: userA, "metadata.taskId": String(dueTask._id) }).lean();
    assert.equal(afterRestartSweep.length, 1, "A fresh worker service does not create duplicate reminder records");
    assert.equal(afterRestartSweep[0].status, "sent", "A repeated sweep leaves the reminder delivered once");
    await careerNotesTasksService.deleteTask({ userId: userA, taskId: dueTask._id });

    // 10. User A deletes note and tasks cleanly
    await careerNotesTasksService.deleteNote({ userId: userA, noteId: noteA._id });
    await careerNotesTasksService.deleteTask({ userId: userA, taskId: conversionResult.task._id });
    await careerNotesTasksService.deleteTask({ userId: userA, taskId: directTask._id });

    const postDeleteMetrics = await careerNotesTasksService.getMetrics({ userId: userA });
    assert.equal(postDeleteMetrics.totalNotes, 0);
    assert.equal(postDeleteMetrics.totalTasks, 0);

  } finally {
    // Cleanup any lingering test data
    await CareerNote.deleteMany({ userId: { $in: [userA, userB] } });
    await CareerTask.deleteMany({ userId: { $in: [userA, userB] } });
    await Notification.deleteMany({ userId: { $in: [userA, userB] } });
    await mongoose.disconnect();
  }
});

