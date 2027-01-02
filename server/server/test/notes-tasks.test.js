"use strict";

const { afterEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const app = require("../index");
const User = require("../models/User");
const { CareerNote } = require("../models/CareerNote");
const { CareerTask } = require("../models/CareerTask");
const careerNotesTasksService = require("../services/career/careerNotesTasks.service");
const { CareerNotesTasksService } = careerNotesTasksService;

function httpRequest(baseUrl, path, { method = "GET", headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(path, baseUrl), { method, headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        resolve({ status: res.statusCode, headers: res.headers, body: data });
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

function createInMemoryStores() {
  const notes = [];
  const tasks = [];

  const matchesFilter = (doc, query = {}) => {
    return Object.entries(query).every(([key, val]) => {
      if (key === "$or") {
        return val.some((branch) => matchesFilter(doc, branch));
      }
      if (val instanceof RegExp) {
        const field = doc[key];
        if (Array.isArray(field)) return field.some((item) => val.test(String(item)));
        return val.test(String(field || ""));
      }
      return String(doc[key]) === String(val);
    });
  };

  const makeNoteInstance = (data) => {
    const record = {
      _id: data._id || new mongoose.Types.ObjectId(),
      userId: data.userId,
      title: data.title,
      content: data.content,
      category: data.category || "general",
      tags: data.tags || [],
      isPinned: Boolean(data.isPinned),
      convertedToTaskId: data.convertedToTaskId || null,
      createdAt: data.createdAt || new Date(),
      updatedAt: data.updatedAt || new Date(),
      toObject() {
        const { toObject, save, ...rest } = this;
        return { ...rest };
      },
      async save() {
        this.updatedAt = new Date();
        const idx = notes.findIndex((n) => String(n._id) === String(this._id));
        if (idx >= 0) notes[idx] = this;
        return this;
      },
    };
    return record;
  };

  const makeTaskInstance = (data) => {
    const record = {
      _id: data._id || new mongoose.Types.ObjectId(),
      userId: data.userId,
      title: data.title,
      description: data.description || "",
      category: data.category || "general",
      priority: data.priority || "medium",
      status: data.status || "pending",
      dueDate: data.dueDate || null,
      completedAt: data.completedAt || null,
      sourceNoteId: data.sourceNoteId || null,
      createdAt: data.createdAt || new Date(),
      updatedAt: data.updatedAt || new Date(),
      toObject() {
        const { toObject, save, ...rest } = this;
        return { ...rest };
      },
      async save() {
        this.updatedAt = new Date();
        const idx = tasks.findIndex((t) => String(t._id) === String(this._id));
        if (idx >= 0) tasks[idx] = this;
        return this;
      },
    };
    return record;
  };

  const NoteModel = {
    async create(data) {
      const doc = makeNoteInstance(data);
      notes.push(doc);
      return doc;
    },
    find(query) {
      const matched = notes.filter((n) => matchesFilter(n, query));
      return {
        sort() { return this; },
        lean: async () => matched.map((n) => n.toObject()),
      };
    },
    findOne(query) {
      const found = notes.find((n) => matchesFilter(n, query)) || null;
      return {
        lean: async () => (found ? found.toObject() : null),
        then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
      };
    },
    async findOneAndDelete(query) {
      const idx = notes.findIndex((n) => matchesFilter(n, query));
      if (idx === -1) return null;
      const [removed] = notes.splice(idx, 1);
      return removed;
    },
    async updateOne(query, update) {
      const found = notes.find((n) => matchesFilter(n, query));
      if (found && update.$set) Object.assign(found, update.$set);
    },
    async countDocuments(query) {
      return notes.filter((n) => matchesFilter(n, query)).length;
    },
  };

  const TaskModel = {
    async create(data) {
      const doc = makeTaskInstance(data);
      tasks.push(doc);
      return doc;
    },
    find(query) {
      const matched = tasks.filter((t) => matchesFilter(t, query));
      return {
        sort() { return this; },
        select() { return this; },
        lean: async () => matched.map((t) => t.toObject()),
      };
    },
    findOne(query) {
      const found = tasks.find((t) => matchesFilter(t, query)) || null;
      return {
        lean: async () => (found ? found.toObject() : null),
        then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
      };
    },
    async findOneAndDelete(query) {
      const idx = tasks.findIndex((t) => matchesFilter(t, query));
      if (idx === -1) return null;
      const [removed] = tasks.splice(idx, 1);
      return removed;
    },
  };

  return { notes, tasks, NoteModel, TaskModel };
}

describe("Phase C: Notes & Tasks Backend Integration", () => {
  const origEnv = { ...process.env };
  const origUserFindById = User.findById;
  const origNoteCreate = CareerNote.create;
  const origNoteFind = CareerNote.find;
  const origNoteFindOne = CareerNote.findOne;
  const origNoteDelete = CareerNote.findOneAndDelete;
  const origNoteUpdateOne = CareerNote.updateOne;
  const origNoteCount = CareerNote.countDocuments;
  const origTaskCreate = CareerTask.create;
  const origTaskFind = CareerTask.find;
  const origTaskFindOne = CareerTask.findOne;
  const origTaskDelete = CareerTask.findOneAndDelete;
  const servers = [];

  afterEach(async () => {
    for (const key of Object.keys(process.env)) {
      if (!(key in origEnv)) delete process.env[key];
    }
    Object.assign(process.env, origEnv);

    User.findById = origUserFindById;
    CareerNote.create = origNoteCreate;
    CareerNote.find = origNoteFind;
    CareerNote.findOne = origNoteFindOne;
    CareerNote.findOneAndDelete = origNoteDelete;
    CareerNote.updateOne = origNoteUpdateOne;
    CareerNote.countDocuments = origNoteCount;
    CareerTask.create = origTaskCreate;
    CareerTask.find = origTaskFind;
    CareerTask.findOne = origTaskFindOne;
    CareerTask.findOneAndDelete = origTaskDelete;

    while (servers.length) {
      const server = servers.pop();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("supports note CRUD, regex-safe search, pinning, and converting notes to tasks", async () => {
    const { NoteModel, TaskModel } = createInMemoryStores();
    const svc = new CareerNotesTasksService({
      noteModel: NoteModel,
      taskModel: TaskModel,
      notificationSync: async () => {
        throw new Error("Notification subsystem unavailable");
      },
    });
    const userId = new mongoose.Types.ObjectId();

    const created = await svc.createNote({
      userId,
      title: "C++ Concurrency Notes",
      content: "Review mutex and condition_variable patterns",
      category: "coding",
      tags: "cpp, interview",
      isPinned: true,
    });
    assert.equal(created.title, "C++ Concurrency Notes");
    assert.deepEqual(created.tags, ["cpp", "interview"]);
    assert.equal(created.isPinned, true);

    // Regex special characters in search must not throw
    const searched = await svc.getNotes({ userId, search: "C++" });
    assert.equal(searched.length, 1);

    const updated = await svc.updateNote({
      userId,
      noteId: created._id,
      updates: { title: "Updated C++ Notes", isPinned: false },
    });
    assert.equal(updated.title, "Updated C++ Notes");
    assert.equal(updated.isPinned, false);

    // Convert note to task (notification sync failure must not break conversion)
    const converted = await svc.convertNoteToTask({
      userId,
      noteId: created._id,
      taskOverrides: { priority: "high", dueDate: "2027-02-01" },
    });
    assert.equal(converted.task.priority, "high");
    assert.equal(String(converted.task.sourceNoteId), String(created._id));
    assert.equal(String(converted.note.convertedToTaskId), String(converted.task._id));

    const deleted = await svc.deleteNote({ userId, noteId: created._id });
    assert.equal(deleted.success, true);
  });

  it("supports task CRUD, priority, due dates, overdue detection, completion toggle, and metrics", async () => {
    const { NoteModel, TaskModel } = createInMemoryStores();
    const svc = new CareerNotesTasksService({ noteModel: NoteModel, taskModel: TaskModel });
    const userId = new mongoose.Types.ObjectId();

    const pastDue = new Date(Date.now() - 86_400_000).toISOString();
    const overdueTask = await svc.createTask({
      userId,
      title: "Submit system design prep",
      priority: "high",
      category: "interview",
      dueDate: pastDue,
    });
    assert.equal(overdueTask.isOverdue, true);
    assert.equal(overdueTask.status, "pending");

    const toggled = await svc.toggleTaskStatus({ userId, taskId: overdueTask._id });
    assert.equal(toggled.status, "completed");
    assert.equal(toggled.isOverdue, false);
    assert.ok(toggled.completedAt);

    const metricsAfterComplete = await svc.getMetrics({ userId });
    assert.equal(metricsAfterComplete.totalTasks, 1);
    assert.equal(metricsAfterComplete.completedTasks, 1);
    assert.equal(metricsAfterComplete.pendingTasks, 0);
    assert.equal(metricsAfterComplete.overdueTasks, 0);

    const edited = await svc.updateTask({
      userId,
      taskId: overdueTask._id,
      updates: { title: "Revised system design prep", priority: "low", status: "pending" },
    });
    assert.equal(edited.title, "Revised system design prep");
    assert.equal(edited.priority, "low");
    assert.equal(edited.status, "pending");

    const del = await svc.deleteTask({ userId, taskId: overdueTask._id });
    assert.equal(del.success, true);
  });

  it("enforces strict user ownership isolation across all note and task operations", async () => {
    const { NoteModel, TaskModel } = createInMemoryStores();
    const svc = new CareerNotesTasksService({ noteModel: NoteModel, taskModel: TaskModel });
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();

    const noteA = await svc.createNote({ userId: userA, title: "Private Note", content: "Secret" });
    const taskA = await svc.createTask({ userId: userA, title: "Private Task" });

    assert.equal((await svc.getNotes({ userId: userB })).length, 0);
    assert.equal((await svc.getTasks({ userId: userB })).length, 0);

    await assert.rejects(() => svc.getNoteById({ userId: userB, noteId: noteA._id }), (e) => e.statusCode === 404);
    await assert.rejects(() => svc.updateNote({ userId: userB, noteId: noteA._id, updates: { title: "Hack" } }), (e) => e.statusCode === 404);
    await assert.rejects(() => svc.deleteNote({ userId: userB, noteId: noteA._id }), (e) => e.statusCode === 404);
    await assert.rejects(() => svc.convertNoteToTask({ userId: userB, noteId: noteA._id }), (e) => e.statusCode === 404);

    await assert.rejects(() => svc.getTaskById({ userId: userB, taskId: taskA._id }), (e) => e.statusCode === 404);
    await assert.rejects(() => svc.updateTask({ userId: userB, taskId: taskA._id, updates: { title: "Hack" } }), (e) => e.statusCode === 404);
    await assert.rejects(() => svc.toggleTaskStatus({ userId: userB, taskId: taskA._id }), (e) => e.statusCode === 404);
    await assert.rejects(() => svc.deleteTask({ userId: userB, taskId: taskA._id }), (e) => e.statusCode === 404);

    // User A's records remain completely unchanged
    const stillNoteA = await svc.getNoteById({ userId: userA, noteId: noteA._id });
    assert.equal(stillNoteA.title, "Private Note");
  });

  it("rejects invalid inputs with 400 status codes", async () => {
    const { NoteModel, TaskModel } = createInMemoryStores();
    const svc = new CareerNotesTasksService({ noteModel: NoteModel, taskModel: TaskModel });
    const userId = new mongoose.Types.ObjectId();

    await assert.rejects(() => svc.createNote({ userId, title: "", content: "ok" }), (e) => e.statusCode === 400);
    await assert.rejects(() => svc.createNote({ userId, title: "ok", content: "  " }), (e) => e.statusCode === 400);
    await assert.rejects(() => svc.createNote({ userId, title: "ok", content: "ok", category: "invalid_cat" }), (e) => e.statusCode === 400);
    await assert.rejects(() => svc.getNoteById({ userId, noteId: "not-an-object-id" }), (e) => e.statusCode === 400);

    await assert.rejects(() => svc.createTask({ userId, title: "" }), (e) => e.statusCode === 400);
    await assert.rejects(() => svc.createTask({ userId, title: "ok", priority: "urgent" }), (e) => e.statusCode === 400);
    await assert.rejects(() => svc.createTask({ userId, title: "ok", dueDate: "not-a-date" }), (e) => e.statusCode === 400);
    await assert.rejects(() => svc.getTaskById({ userId, taskId: "bad-id" }), (e) => e.statusCode === 400);
  });

  it("enforces authentication on /api/notes-tasks and /api/jobs, serves CRUD over HTTP, and handles errors", async () => {
    process.env.JWT_SECRET = "phase-c-test-secret";
    const { NoteModel, TaskModel } = createInMemoryStores();
    CareerNote.create = NoteModel.create;
    CareerNote.find = NoteModel.find;
    CareerNote.findOne = NoteModel.findOne;
    CareerNote.findOneAndDelete = NoteModel.findOneAndDelete;
    CareerNote.updateOne = NoteModel.updateOne;
    CareerNote.countDocuments = NoteModel.countDocuments;
    CareerTask.create = TaskModel.create;
    CareerTask.find = TaskModel.find;
    CareerTask.findOne = TaskModel.findOne;
    CareerTask.findOneAndDelete = TaskModel.findOneAndDelete;

    const userId = new mongoose.Types.ObjectId();
    User.findById = () => ({
      select: async () => ({ _id: userId, name: "Phase C User", email: "phasec@example.com" }),
    });
    const token = jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, { expiresIn: "1h" });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    servers.push(server);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    // 1. Unauthenticated requests rejected with 401
    assert.equal((await httpRequest(baseUrl, "/api/notes-tasks/notes")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/notes-tasks/tasks")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/notes-tasks/metrics")).status, 401);
    // Existing dashboard/jobs/profile routes remain protected
    assert.equal((await httpRequest(baseUrl, "/api/jobs")).status, 401);
    assert.equal((await httpRequest(baseUrl, "/api/profile")).status, 401);

    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // 2. Create, fetch, update, delete note over HTTP
    const createNoteRes = await httpRequest(baseUrl, "/api/notes-tasks/notes", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ title: "HTTP Note", content: "Body", category: "interview" }),
    });
    assert.equal(createNoteRes.status, 201);
    const noteId = JSON.parse(createNoteRes.body).data._id;

    const invalidNoteRes = await httpRequest(baseUrl, "/api/notes-tasks/notes", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ title: "", content: "Body" }),
    });
    assert.equal(invalidNoteRes.status, 400);

    // 3. Create task and toggle status over HTTP
    const createTaskRes = await httpRequest(baseUrl, "/api/notes-tasks/tasks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ title: "HTTP Task", priority: "high" }),
    });
    assert.equal(createTaskRes.status, 201);
    const taskId = JSON.parse(createTaskRes.body).data._id;

    const toggleRes = await httpRequest(baseUrl, `/api/notes-tasks/tasks/${taskId}/status`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "completed" }),
    });
    assert.equal(toggleRes.status, 200);
    assert.equal(JSON.parse(toggleRes.body).data.status, "completed");

    // 4. API error handling (500 on unexpected DB error)
    CareerNote.find = () => ({
      sort() { return this; },
      lean: async () => {
        throw new Error("Simulated DB failure");
      },
    });
    const dbErrRes = await httpRequest(baseUrl, "/api/notes-tasks/notes", {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(dbErrRes.status, 500);
    assert.equal(JSON.parse(dbErrRes.body).success, false);

    // Cleanup via HTTP
    const delNoteRes = await httpRequest(baseUrl, `/api/notes-tasks/notes/${noteId}`, {
      method: "DELETE",
      headers: authHeaders,
    });
    assert.equal(delNoteRes.status, 200);
  });
});
