"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const linkedinRoutes = require("../routes/linkedinRoutes");
const githubRoutes = require("../routes/githubRoutes");
const portfolioRoutes = require("../routes/portfolioRoutes");

const linkedinController = require("../controllers/linkedinController");
const githubController = require("../controllers/githubController");
const portfolioController = require("../controllers/portfolioController");

const { linkedInAnalyzerService } = require("../services/linkedin/linkedinAnalyzer.service");
const { githubAnalyzerService } = require("../services/github/githubAnalyzer.service");
const { portfolioAnalyzerService } = require("../services/portfolio/portfolioAnalyzer.service");

// Mock Response Helper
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
test("LinkedIn Routes: imports without throwing and defines expected endpoints", () => {
  assert.ok(linkedinRoutes, "linkedinRoutes router should be defined");
  assert.ok(Array.isArray(linkedinRoutes.stack), "router stack must be an array");

  const routes = [];
  for (const layer of linkedinRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    }
  }

  assert.ok(
    routes.some((r) => r.method === "POST" && r.path === "/analyze"),
    "Must register POST /analyze"
  );
  assert.ok(
    routes.some((r) => r.method === "GET" && (r.path === "/latest" || r.path === "/")),
    "Must register GET /latest or GET /"
  );
});

test("GitHub Routes: imports without throwing and defines expected endpoints", () => {
  assert.ok(githubRoutes, "githubRoutes router should be defined");
  assert.ok(Array.isArray(githubRoutes.stack), "router stack must be an array");

  const routes = [];
  for (const layer of githubRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    }
  }

  assert.ok(
    routes.some((r) => r.method === "POST" && r.path === "/analyze"),
    "Must register POST /analyze"
  );
  assert.ok(
    routes.some((r) => r.method === "GET" && (r.path === "/latest" || r.path === "/")),
    "Must register GET /latest or GET /"
  );
});

test("Portfolio Routes: imports without throwing and defines expected endpoints", () => {
  assert.ok(portfolioRoutes, "portfolioRoutes router should be defined");
  assert.ok(Array.isArray(portfolioRoutes.stack), "router stack must be an array");

  const routes = [];
  for (const layer of portfolioRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    }
  }

  assert.ok(
    routes.some((r) => r.method === "POST" && r.path === "/analyze"),
    "Must register POST /analyze"
  );
  assert.ok(
    routes.some((r) => r.method === "GET" && (r.path === "/latest" || r.path === "/")),
    "Must register GET /latest or GET /"
  );
});

// -----------------------------------------------------------------------------
// 2. LINKEDIN CONTROLLER TESTS
// -----------------------------------------------------------------------------
test("LinkedIn Controller: analyze rejects unauthenticated request with 401", async () => {
  const req = { user: null, body: { profileData: {} } };
  const res = createMockRes();
  await linkedinController.analyze(req, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test("LinkedIn Controller: analyze rejects empty/invalid input with 400", async () => {
  const req = { user: { _id: "user123" }, body: {} };
  const res = createMockRes();
  await linkedinController.analyze(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("LinkedIn Controller: analyze executes service and returns 200 on valid input", async () => {
  const originalAnalyze = linkedInAnalyzerService.analyze;
  const mockResult = {
    userId: "user123",
    score: 82,
    level: "Strong",
    strengths: ["Clear headline"],
    weaknesses: [],
    recommendations: [],
  };

  linkedInAnalyzerService.analyze = async () => mockResult;

  try {
    const req = {
      user: { _id: "user123" },
      body: {
        profileData: {
          headline: "Senior Software Engineer",
          skills: ["Node.js", "TypeScript"],
        },
      },
    };
    const res = createMockRes();
    await linkedinController.analyze(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, mockResult);
  } finally {
    linkedInAnalyzerService.analyze = originalAnalyze;
  }
});

test("LinkedIn Controller: analyze handles analyzer service failure with 500", async () => {
  const originalAnalyze = linkedInAnalyzerService.analyze;
  linkedInAnalyzerService.analyze = async () => {
    throw new Error("Internal database failure");
  };

  try {
    const req = {
      user: { _id: "user123" },
      body: { profileUrl: "https://linkedin.com/in/testuser" },
    };
    const res = createMockRes();
    await linkedinController.analyze(req, res);

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes("Internal database failure"));
  } finally {
    linkedInAnalyzerService.analyze = originalAnalyze;
  }
});

// -----------------------------------------------------------------------------
// 3. GITHUB CONTROLLER TESTS
// -----------------------------------------------------------------------------
test("GitHub Controller: analyze rejects unauthenticated request with 401", async () => {
  const req = { user: null, body: { username: "octocat" } };
  const res = createMockRes();
  await githubController.analyze(req, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test("GitHub Controller: analyze rejects empty/invalid input with 400", async () => {
  const req = { user: { _id: "user123" }, body: { username: "   " } };
  const res = createMockRes();
  await githubController.analyze(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("GitHub Controller: analyze executes service and returns 200 on valid username", async () => {
  const originalAnalyze = githubAnalyzerService.analyze;
  const mockResult = {
    userId: "user123",
    username: "octocat",
    score: 88,
    level: "Excellent",
    repositoryStats: { total: 8 },
  };

  githubAnalyzerService.analyze = async () => mockResult;

  try {
    const req = {
      user: { _id: "user123" },
      body: { githubUrl: "https://github.com/octocat" },
    };
    const res = createMockRes();
    await githubController.analyze(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, mockResult);
  } finally {
    githubAnalyzerService.analyze = originalAnalyze;
  }
});

test("GitHub Controller: analyze handles 404 user not found gracefully", async () => {
  const originalAnalyze = githubAnalyzerService.analyze;
  githubAnalyzerService.analyze = async () => {
    const err = new Error("Request failed with status code 404");
    err.response = { status: 404 };
    throw err;
  };

  try {
    const req = {
      user: { _id: "user123" },
      body: { username: "nonexistent-user-12345678" },
    };
    const res = createMockRes();
    await githubController.analyze(req, res);

    assert.equal(res.statusCode, 404);
    assert.equal(res.body.success, false);
    assert.ok(/not found/i.test(res.body.message));
  } finally {
    githubAnalyzerService.analyze = originalAnalyze;
  }
});

test("GitHub Controller: analyze handles 403/429 rate limits with 429", async () => {
  const originalAnalyze = githubAnalyzerService.analyze;
  githubAnalyzerService.analyze = async () => {
    const err = new Error("API rate limit exceeded");
    err.response = { status: 403 };
    throw err;
  };

  try {
    const req = {
      user: { _id: "user123" },
      body: { username: "busy-dev" },
    };
    const res = createMockRes();
    await githubController.analyze(req, res);

    assert.equal(res.statusCode, 429);
    assert.equal(res.body.success, false);
    assert.ok(/rate limit/i.test(res.body.message));
  } finally {
    githubAnalyzerService.analyze = originalAnalyze;
  }
});

// -----------------------------------------------------------------------------
// 4. PORTFOLIO CONTROLLER & SSRF PROTECTION TESTS
// -----------------------------------------------------------------------------
test("Portfolio Controller: SSRF protection blocks localhost, private IPs, and invalid protocols", () => {
  const { validatePortfolioUrl } = portfolioController;

  // Valid URLs should pass
  assert.equal(
    validatePortfolioUrl("https://myportfolio.dev"),
    "https://myportfolio.dev/"
  );
  assert.equal(
    validatePortfolioUrl("http://developer.example.com/projects"),
    "http://developer.example.com/projects"
  );

  // Non-http protocols must be rejected
  assert.throws(() => validatePortfolioUrl("ftp://portfolio.com"), /http or https/);
  assert.throws(() => validatePortfolioUrl("file:///etc/passwd"), /http or https/);
  assert.throws(() => validatePortfolioUrl("javascript:alert(1)"), /http or https/);

  // Localhost & loopback must be rejected
  assert.throws(() => validatePortfolioUrl("http://localhost"), /internal or localhost/);
  assert.throws(() => validatePortfolioUrl("http://127.0.0.1"), /internal or localhost/);
  assert.throws(() => validatePortfolioUrl("http://localhost:3000"), /internal or localhost/);

  // Private network ranges must be rejected
  assert.throws(() => validatePortfolioUrl("http://10.0.0.1"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://192.168.1.100"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://172.16.0.1"), /private or internal/);
  assert.throws(() => validatePortfolioUrl("http://169.254.169.254"), /private or internal/); // Cloud metadata

  // Single-label internal hosts
  assert.throws(() => validatePortfolioUrl("http://internal-db"), /valid domain/);
});

test("Portfolio Controller: analyze rejects unauthenticated request with 401", async () => {
  const req = { user: null, body: { portfolioUrl: "https://myportfolio.dev" } };
  const res = createMockRes();
  await portfolioController.analyze(req, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
});

test("Portfolio Controller: analyze rejects SSRF/invalid URL with 400", async () => {
  const req = { user: { _id: "user123" }, body: { portfolioUrl: "http://127.0.0.1:8080" } };
  const res = createMockRes();
  await portfolioController.analyze(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.ok(/cannot point to internal/i.test(res.body.message));
});

test("Portfolio Controller: analyze executes service and returns 200 on valid input", async () => {
  const originalAnalyze = portfolioAnalyzerService.analyze;
  const mockResult = {
    userId: "user123",
    portfolioUrl: "https://myportfolio.dev/",
    score: 85,
    level: "Excellent",
    technologies: ["React", "TypeScript", "TailwindCSS"],
  };

  portfolioAnalyzerService.analyze = async () => mockResult;

  try {
    const req = {
      user: { _id: "user123" },
      body: {
        portfolioUrl: "https://myportfolio.dev",
        portfolioData: {
          projects: [
            { name: "Project Alpha", description: "Production cloud application with high throughput." },
          ],
        },
      },
    };
    const res = createMockRes();
    await portfolioController.analyze(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, mockResult);
  } finally {
    portfolioAnalyzerService.analyze = originalAnalyze;
  }
});

test("Portfolio Controller: analyze handles analyzer service failure with 500", async () => {
  const originalAnalyze = portfolioAnalyzerService.analyze;
  portfolioAnalyzerService.analyze = async () => {
    throw new Error("Persistence error during portfolio analysis");
  };

  try {
    const req = {
      user: { _id: "user123" },
      body: { portfolioUrl: "https://myportfolio.dev" },
    };
    const res = createMockRes();
    await portfolioController.analyze(req, res);

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.success, false);
    assert.ok(res.body.message.includes("Persistence error"));
  } finally {
    portfolioAnalyzerService.analyze = originalAnalyze;
  }
});

// -----------------------------------------------------------------------------
// 5. ROUTE RATE-LIMIT & AUTH CONTRACT TESTS (STAGE 2.17M.4M)
// -----------------------------------------------------------------------------
test("Portfolio & LinkedIn Routes: POST /analyze uses aiLimiter while GET routes remain unaffected and protect stays active", () => {
  const portfolioRouter = require("../routes/portfolioRoutes");
  const linkedinRouter = require("../routes/linkedinRoutes");
  const { protect } = require("../middleware/authMiddleware");
  const { aiLimiter } = require("../middleware/rateLimiters");

  for (const [label, router] of [
    ["portfolioRoutes", portfolioRouter],
    ["linkedinRoutes", linkedinRouter],
  ]) {
    const stack = router.stack || [];
    const hasProtect = stack.some((layer) => layer.handle === protect);
    assert.equal(hasProtect, true, `${label} must retain protect authentication middleware`);

    const postAnalyzeLayer = stack.find(
      (layer) => layer.route && layer.route.path === "/analyze" && layer.route.methods.post
    );
    assert.ok(postAnalyzeLayer, `${label} must mount POST /analyze`);
    const postHandlers = postAnalyzeLayer.route.stack.map((s) => s.handle);
    assert.ok(postHandlers.includes(aiLimiter), `${label} POST /analyze must use aiLimiter`);

    for (const getPath of ["/latest", "/"]) {
      const getLayer = stack.find(
        (layer) => layer.route && layer.route.path === getPath && layer.route.methods.get
      );
      assert.ok(getLayer, `${label} must mount GET ${getPath}`);
      const getHandlers = getLayer.route.stack.map((s) => s.handle);
      assert.equal(getHandlers.includes(aiLimiter), false, `${label} GET ${getPath} must not use aiLimiter`);
    }
  }
});

