"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

test("Interview routes: module imports without throwing", () => {
  let interviewRoutes;
  assert.doesNotThrow(() => {
    interviewRoutes = require("../routes/interviewRoutes");
  }, "Importing interviewRoutes must not throw any exception");
  assert.ok(interviewRoutes, "interviewRoutes router should be defined");
});

test("Interview routes: all registered route handlers and middlewares are functions", () => {
  const interviewRoutes = require("../routes/interviewRoutes");

  assert.ok(Array.isArray(interviewRoutes.stack), "router.stack must be an array");
  assert.ok(interviewRoutes.stack.length > 0, "router.stack must not be empty");

  for (const layer of interviewRoutes.stack) {
    if (layer.route) {
      assert.ok(layer.route.path, "Route must have a defined path");
      assert.ok(Array.isArray(layer.route.stack), "layer.route.stack must be an array");
      assert.ok(layer.route.stack.length > 0, `Route ${layer.route.path} must have at least one handler`);

      for (const handlerLayer of layer.route.stack) {
        assert.equal(
          typeof handlerLayer.handle,
          "function",
          `Route handler for ${layer.route.path} must be a function, but received ${typeof handlerLayer.handle}`
        );
      }
    } else if (layer.handle) {
      assert.equal(
        typeof layer.handle,
        "function",
        `Middleware handler must be a function, but received ${typeof layer.handle}`
      );
    }
  }
});

test("Interview routes: registers all required API contract endpoints", () => {
  const interviewRoutes = require("../routes/interviewRoutes");

  const registered = [];
  for (const layer of interviewRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        registered.push({
          method,
          path: layer.route.path,
        });
      }
    }
  }

  const expectedContracts = [
    { method: "POST", path: "/session" },
    { method: "GET", path: "/session/active" },
    { method: "GET", path: "/session/:id" },
    { method: "POST", path: "/session/:id/start" },
    { method: "POST", path: "/session/:id/submit" },
    { method: "POST", path: "/session/:id/follow-up" },
    { method: "POST", path: "/session/:id/complete" },
    { method: "GET", path: "/history" },
    { method: "GET", path: "/performance" },
  ];

  for (const contract of expectedContracts) {
    const found = registered.find(
      (r) => r.method === contract.method && r.path === contract.path
    );
    assert.ok(
      found,
      `Expected interview route ${contract.method} ${contract.path} was not found in registered routes: ${JSON.stringify(registered)}`
    );
  }
});

test("Interview controller: exports all required functions and contract aliases", () => {
  const controller = require("../controllers/interviewController");

  const requiredFunctions = [
    "createSession",
    "startSession",
    "submitTurn",
    "completeSession",
    "finishSession",
    "getSession",
    "getResult",
    "getActiveSession",
    "generateFollowUp",
    "history",
    "listSessions",
    "performance",
    "getPerformance",
    "generateInterviewQuestions",
  ];

  for (const fnName of requiredFunctions) {
    assert.equal(
      typeof controller[fnName],
      "function",
      `Controller export '${fnName}' must be a function, but was ${typeof controller[fnName]}`
    );
  }
});
