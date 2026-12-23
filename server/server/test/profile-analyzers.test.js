"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  LinkedInAnalyzerService,
  cleanLinkedInUrl,
  parseFallbackText,
} = require("../services/linkedin/linkedinAnalyzer.service");

const {
  GitHubAnalyzerService,
} = require("../services/github/githubAnalyzer.service");

const {
  PortfolioAnalyzerService,
} = require("../services/portfolio/portfolioAnalyzer.service");

const {
  isPrivateIPv4,
  isPrivateIPv6,
  verifySafeHost,
  parsePortfolioHtml,
} = require("../services/portfolio/portfolioExtractor.service");

const {
  CareerEvidenceService,
} = require("../services/career/careerEvidence.service");

// Mock Analysis Model that avoids real MongoDB writes during unit tests
function createMockModel() {
  return {
    async findOneAndUpdate(query, update) {
      return { ...query, ...update, toObject: () => ({ ...query, ...update }) };
    },
    async findOne() {
      return null;
    },
  };
}

// -----------------------------------------------------------------------------
// 1. LINKEDIN ANALYZER TESTS
// -----------------------------------------------------------------------------

test("LinkedIn: URL validation & canonical normalization", () => {
  const norm1 = cleanLinkedInUrl("https://www.linkedin.com/in/satyanadella/");
  assert.equal(norm1.handle, "satyanadella");
  assert.equal(norm1.canonicalUrl, "https://www.linkedin.com/in/satyanadella");

  const norm2 = cleanLinkedInUrl("https://linkedin.com/in/john-doe-123?trk=profile-share");
  assert.equal(norm2.handle, "john-doe-123");
  assert.equal(norm2.canonicalUrl, "https://www.linkedin.com/in/john-doe-123");

  const norm3 = cleanLinkedInUrl("alexrivers");
  assert.equal(norm3.handle, "alexrivers");
  assert.equal(norm3.canonicalUrl, "https://www.linkedin.com/in/alexrivers");
});

test("LinkedIn: Rejects invalid or non-profile LinkedIn URLs", () => {
  assert.throws(() => cleanLinkedInUrl("https://www.linkedin.com/feed/"), /system route/i);
  assert.throws(() => cleanLinkedInUrl("https://www.linkedin.com/jobs/view/123"), /system route/i);
  assert.throws(() => cleanLinkedInUrl("https://www.linkedin.com/company/google"), /system route/i);
  assert.throws(() => cleanLinkedInUrl("https://google.com/in/satyanadella"), /must be a linkedin\.com/i);
  assert.throws(() => cleanLinkedInUrl(""), /required/i);
});

test("LinkedIn: Detects blocked / authwalled profiles honestly without fake data", async () => {
  const mockHttp = {
    async get(url) {
      return {
        status: 999,
        data: "<html><head><title>LinkedIn</title></head><body>Sign in to view full profile</body></html>",
        headers: { "content-type": "text/html" },
        request: { res: { responseUrl: "https://www.linkedin.com/authwall" } },
      };
    },
  };

  const service = new LinkedInAnalyzerService({
    analysisModel: createMockModel(),
    httpClient: mockHttp,
  });

  const res = await service.analyze({
    userId: "test-user-1",
    profileUrl: "https://www.linkedin.com/in/blocked-profile",
  });

  assert.equal(res.status, "BLOCKED");
  assert.equal(res.source, "linkedin");
  assert.equal(res.fallbackAvailable, true);
  assert.ok(res.message.includes("automatic analysis"));
  assert.equal(res.analysis.score, 0); // NO fake score!
  assert.ok(res.fallback.prompt.includes("Paste your public profile text"));
});

test("LinkedIn: Fallback text parsing provides genuine structured analysis", async () => {
  const service = new LinkedInAnalyzerService({
    analysisModel: createMockModel(),
  });

  const fallbackText = `
Headline: Senior Staff Frontend Architect | React, TypeScript, Next.js
About: Over 10 years of experience designing scalable web architectures, design systems, and frontend infrastructure.
Experience:
- Principal Engineer at Acme Cloud (2021 - Present)
- Senior Software Engineer at Tech Global (2017 - 2021)
Skills: React, TypeScript, Next.js, Node.js, GraphQL, Webpack, Tailwind CSS, JavaScript, HTML, CSS, Git
Education: B.S. in Computer Science, Stanford University
Projects:
- Enterprise Design System: Scalable design system adopted by 50+ engineers.
  `;

  const res = await service.analyze({
    userId: "test-user-2",
    profileData: {
      fallbackText,
    },
    careerGoal: "frontend developer",
  });

  assert.equal(res.status, "ANALYZED");
  assert.equal(res.source, "linkedin");
  assert.ok(res.score >= 50, "Should score well with complete fallback sections");
  assert.equal(res.evidence.profile.headline, "Senior Staff Frontend Architect | React, TypeScript, Next.js");
  assert.ok(res.evidence.skills.includes("React"));
  assert.ok(res.evidence.skills.includes("TypeScript"));
  assert.equal(res.evidence.experience.length, 2);
  assert.equal(res.analysis.missingEvidence.length, 1); // Certifications missing
});

test("LinkedIn: Alias analyzeProfile method works for agent tools", async () => {
  const service = new LinkedInAnalyzerService({
    analysisModel: createMockModel(),
  });

  const res = await service.analyzeProfile("https://www.linkedin.com/in/test-handle", {
    userId: "test-user-3",
    profileData: {
      fallbackText: "Headline: Software Engineer\nAbout: Building web apps.\nSkills: JavaScript, HTML, CSS",
    },
  });

  assert.equal(res.status, "ANALYZED");
});

// -----------------------------------------------------------------------------
// 2. GITHUB ANALYZER TESTS
// -----------------------------------------------------------------------------

test("GitHub: Username and URL extraction & normalization", () => {
  const service = new GitHubAnalyzerService();
  assert.equal(service.extractUsername("torvalds"), "torvalds");
  assert.equal(service.extractUsername("https://github.com/torvalds"), "torvalds");
  assert.equal(service.extractUsername("https://github.com/torvalds/"), "torvalds");
  assert.equal(service.extractUsername("@torvalds"), "torvalds");
  assert.equal(service.extractUsername("github.com/torvalds"), "torvalds");
  assert.equal(service.extractUsername("https://github.com/settings"), null); // Reserved path rejected
});

test("GitHub: Analyzes public profile with repos, languages, and quality metrics", async () => {
  const mockHttp = {
    async get(url) {
      if (url.includes("/users/octocat/repos")) {
        return {
          data: [
            {
              name: "super-app",
              description: "Production web application built with React and Node.js",
              language: "TypeScript",
              stargazers_count: 42,
              forks_count: 12,
              topics: ["react", "nodejs", "typescript"],
              updated_at: new Date().toISOString(),
              fork: false,
              html_url: "https://github.com/octocat/super-app",
            },
            {
              name: "api-backend",
              description: "High-performance microservice in Go",
              language: "Go",
              stargazers_count: 15,
              forks_count: 3,
              topics: ["go", "docker"],
              updated_at: new Date().toISOString(),
              fork: false,
              html_url: "https://github.com/octocat/api-backend",
            },
          ],
        };
      }
      if (url.includes("/users/octocat")) {
        return {
          data: {
            login: "octocat",
            name: "The Octocat",
            bio: "Building open source tools",
            public_repos: 2,
            followers: 120,
            following: 10,
            avatar_url: "https://avatars.githubusercontent.com/u/583231",
          },
        };
      }
      if (url.includes("/readme")) {
        return { data: { name: "README.md" } };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  };

  const service = new GitHubAnalyzerService({
    analysisModel: createMockModel(),
    httpClient: mockHttp,
  });

  const res = await service.analyze({
    userId: "test-user-gh",
    githubUrl: "https://github.com/octocat",
  });

  assert.equal(res.status, "ANALYZED");
  assert.equal(res.source, "github");
  assert.equal(res.evidence.profile.name, "The Octocat");
  assert.equal(res.evidence.projects.length, 2);
  assert.ok(res.evidence.detectedTechnologies.includes("TypeScript"));
  assert.ok(res.evidence.detectedTechnologies.includes("React"));
  assert.ok(res.analysis.score > 0);
});

test("GitHub: Handles rate limits gracefully with RATE_LIMITED status", async () => {
  const mockHttp = {
    async get() {
      const err = new Error("Rate limit exceeded");
      err.response = { status: 403 };
      throw err;
    },
  };

  const service = new GitHubAnalyzerService({
    analysisModel: createMockModel(),
    httpClient: mockHttp,
  });

  const res = await service.analyze({
    userId: "test-user-rate",
    githubUrl: "octocat",
  });

  assert.equal(res.status, "RATE_LIMITED");
  assert.equal(res.analysis.score, 0);
  assert.ok(res.message.includes("rate limit"));
});

test("GitHub: Handles user not found with NOT_FOUND status", async () => {
  const mockHttp = {
    async get() {
      const err = new Error("Not Found");
      err.response = { status: 404 };
      throw err;
    },
  };

  const service = new GitHubAnalyzerService({
    analysisModel: createMockModel(),
    httpClient: mockHttp,
  });

  const res = await service.analyze({
    userId: "test-user-404",
    githubUrl: "nonexistent-username-99999",
  });

  assert.equal(res.status, "NOT_FOUND");
  assert.equal(res.analysis.score, 0);
});

test("GitHub: In-memory cache returns cached result on repeated calls", async () => {
  let callCount = 0;
  const mockHttp = {
    async get(url) {
      callCount += 1;
      if (url.includes("/users/testdev/repos")) return { data: [] };
      if (url.includes("/users/testdev")) {
        return { data: { login: "testdev", public_repos: 0, followers: 0 } };
      }
      return { data: {} };
    },
  };

  const service = new GitHubAnalyzerService({
    analysisModel: createMockModel(),
    httpClient: mockHttp,
  });

  const res1 = await service.analyze({ userId: "user-cache", githubUrl: "testdev" });
  const res2 = await service.analyze({ userId: "user-cache", githubUrl: "testdev" });

  assert.equal(res1.status, "ANALYZED");
  assert.equal(res2.status, "ANALYZED");
  assert.equal(callCount, 2, "Second call should be served from memory cache without new HTTP requests");
});

test("GitHub: Alias analyzeUser works for agent tools", async () => {
  const service = new GitHubAnalyzerService({
    analysisModel: createMockModel(),
  });
  service.analyze = async ({ githubUrl }) => ({ status: "ANALYZED", url: githubUrl });
  const res = await service.analyzeUser("octocat");
  assert.equal(res.status, "ANALYZED");
});

// -----------------------------------------------------------------------------
// 3. PORTFOLIO SSRF, PARSER & ANALYZER TESTS
// -----------------------------------------------------------------------------

test("Portfolio SSRF: Blocks localhost, loopback, and IPv6 loopback", async () => {
  await assert.rejects(() => verifySafeHost("localhost"), /blocked for security/);
  await assert.rejects(() => verifySafeHost("127.0.0.1"), /blocked for security/);
  await assert.rejects(() => verifySafeHost("::1"), /blocked for security/);
  await assert.rejects(() => verifySafeHost("app.localhost"), /blocked for security/);
  await assert.rejects(() => verifySafeHost("server.local"), /blocked for security/);
  await assert.rejects(() => verifySafeHost("backend.internal"), /blocked for security/);
});

test("Portfolio SSRF: Blocks private RFC-1918 and AWS metadata ranges", () => {
  assert.equal(isPrivateIPv4("10.0.0.1"), true);
  assert.equal(isPrivateIPv4("10.255.255.255"), true);
  assert.equal(isPrivateIPv4("172.16.0.1"), true);
  assert.equal(isPrivateIPv4("172.31.255.255"), true);
  assert.equal(isPrivateIPv4("192.168.1.1"), true);
  assert.equal(isPrivateIPv4("169.254.169.254"), true); // AWS metadata
  assert.equal(isPrivateIPv4("127.0.0.1"), true);
  assert.equal(isPrivateIPv4("0.0.0.0"), true);

  // Valid public IPs should be allowed
  assert.equal(isPrivateIPv4("8.8.8.8"), false);
  assert.equal(isPrivateIPv4("104.20.23.154"), false);
  assert.equal(isPrivateIPv4("172.66.147.243"), false); // Public Cloudflare (172.66 != 172.16-31)
});

test("Portfolio SSRF: Helper functions correctly identify IPv6 ranges", () => {
  assert.equal(isPrivateIPv6("::1"), true);
  assert.equal(isPrivateIPv6("fc00::1"), true);
  assert.equal(isPrivateIPv6("fe80::1"), true);
  assert.equal(isPrivateIPv6("2001:4860:4860::8888"), false); // Public Google DNS IPv6
});

test("Portfolio Extractor: Parses title, meta description, sections, and tech stack from HTML", () => {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Alex Rivers | Senior Full-Stack Engineer</title>
        <meta name="description" content="Experienced software engineer building scalable web applications with React, Node.js, and TypeScript.">
      </head>
      <body>
        <header>
          <h1>Alex Rivers</h1>
          <p>Full-Stack Developer based in San Francisco</p>
        </header>
        <section id="about">
          <h2>About Me</h2>
          <p>I have built cloud infrastructure and web apps for over 8 years, working with PostgreSQL, Docker, and AWS.</p>
        </section>
        <section id="projects">
          <h2>Featured Work</h2>
          <div class="project-card">
            <h3>Cloud Analytics Dashboard</h3>
            <p>Real-time analytics portal processing 10k events/sec using React and WebSockets.</p>
            <a href="https://github.com/alex/cloud-dashboard">GitHub Repo</a>
            <a href="https://cloud-dashboard-demo.app">Live Demo</a>
          </div>
          <div class="project-card">
            <h3>E-Commerce Microservices</h3>
            <p>Scalable backend services deployed with Kubernetes and Docker.</p>
            <a href="https://github.com/alex/ecommerce-api">Source Code</a>
          </div>
        </section>
        <section id="contact">
          <h2>Contact</h2>
          <a href="mailto:alex@example.com">Email Me</a>
          <a href="https://linkedin.com/in/alexrivers">LinkedIn Profile</a>
          <a href="/resume.pdf">Download Resume</a>
        </section>
      </body>
    </html>
  `;

  const parsed = parsePortfolioHtml(html, "https://alexrivers.dev");

  assert.equal(parsed.title, "Alex Rivers | Senior Full-Stack Engineer");
  assert.ok(parsed.metaDescription.includes("React, Node.js, and TypeScript"));
  assert.equal(parsed.sections.about, true);
  assert.equal(parsed.sections.projects, true);
  assert.equal(parsed.sections.contact, true);
  assert.equal(parsed.sections.resume, true);
  assert.equal(parsed.projects.length, 2);
  assert.equal(parsed.projects[0].name, "Cloud Analytics Dashboard");
  assert.equal(parsed.projects[0].liveUrl, "https://cloud-dashboard-demo.app");
  assert.equal(parsed.projects[0].githubUrl, "https://github.com/alex/cloud-dashboard");
  assert.ok(parsed.technologies.includes("React"));
  assert.ok(parsed.technologies.includes("Node.js"));
  assert.ok(parsed.technologies.includes("Docker"));
  assert.ok(parsed.technologies.includes("Kubernetes"));
  assert.equal(parsed.contactEmail, "alex@example.com");
  assert.equal(parsed.isJavaScriptOnly, false);
});

test("Portfolio Analyzer: Evaluates portfolio quality and generates score and feedback", async () => {
  const service = new PortfolioAnalyzerService({
    analysisModel: createMockModel(),
    validateUrlFn: async () => true, // Mock host validation
    fetchPageFn: async (url) => ({
      html: `
        <html>
          <head><title>Jane Dev | Portfolio</title><meta name="description" content="Software Architect"></head>
          <body>
            <h1>Jane Dev</h1>
            <h2>About Me</h2><p>Senior engineer with 6 years experience.</p>
            <h2>Projects</h2>
            <div class="project"><h3>Portal</h3><p>Production dashboard with React.</p><a href="https://github.com/jane/portal">Code</a><a href="https://portal.dev">Live</a></div>
            <h2>Contact</h2><a href="mailto:jane@dev.com">Contact Me</a><a href="/cv.pdf">Resume</a>
          </body>
        </html>
      `,
      finalUrl: url,
      statusCode: 200,
      contentType: "text/html",
    }),
  });

  const res = await service.analyze({
    userId: "user-pf",
    portfolioUrl: "https://janedev.com",
    careerGoal: "fullstack",
  });

  assert.equal(res.status, "ANALYZED");
  assert.equal(res.source, "portfolio");
  assert.ok(res.score >= 60, "Expected good score for complete portfolio");
  assert.equal(res.evidence.projects.length, 1);
  assert.equal(res.evidence.sections.about, true);
  assert.equal(res.evidence.sections.projects, true);
  assert.equal(res.evidence.sections.contact, true);
  assert.ok(res.analysis.strengths.length > 0);
});

test("Portfolio Analyzer: Detects JavaScript-only SPAs and returns PARTIAL status honestly", async () => {
  const service = new PortfolioAnalyzerService({
    analysisModel: createMockModel(),
    validateUrlFn: async () => true,
    fetchPageFn: async (url) => ({
      html: `
        <!DOCTYPE html>
        <html>
          <head><title>My SPA Portfolio</title></head>
          <body>
            <noscript>You need to enable JavaScript to run this app.</noscript>
            <div id="root"></div>
          </body>
        </html>
      `,
      finalUrl: url,
      statusCode: 200,
      contentType: "text/html",
    }),
  });

  const res = await service.analyze({
    userId: "user-spa",
    portfolioUrl: "https://myspa-portfolio.dev",
  });

  assert.equal(res.status, "PARTIAL");
  assert.ok(res.analysis.weaknesses.some((w) => w.includes("JavaScript rendering")));
  assert.equal(res.fallback.type, "js_rendering_notice");
});

test("Portfolio Analyzer: Alias analyzeUrl works for agent tools", async () => {
  const service = new PortfolioAnalyzerService({
    analysisModel: createMockModel(),
    validateUrlFn: async () => true,
    fetchPageFn: async (url) => ({
      html: `<html><head><title>Dev Site</title></head><body><h1>Dev</h1></body></html>`,
      finalUrl: url,
      statusCode: 200,
      contentType: "text/html",
    }),
  });

  const res = await service.analyzeUrl("https://devsite.org");
  assert.ok(res.status === "ANALYZED" || res.status === "PARTIAL");
});

// -----------------------------------------------------------------------------
// 4. NORMALIZED EVIDENCE & CAREER EVIDENCE GRAPH TESTS
// -----------------------------------------------------------------------------

test("Normalized Evidence: All analyzers return consistent top-level contract", async () => {
  const ghService = new GitHubAnalyzerService({
    analysisModel: createMockModel(),
    httpClient: {
      async get(url) {
        if (url.includes("/repos")) return { data: [] };
        return { data: { login: "contractuser", public_repos: 0, followers: 0 } };
      },
    },
  });

  const liService = new LinkedInAnalyzerService({
    analysisModel: createMockModel(),
  });

  const pfService = new PortfolioAnalyzerService({
    analysisModel: createMockModel(),
    validateUrlFn: async () => true,
    fetchPageFn: async (url) => ({
      html: "<html><head><title>Test</title></head><body><h1>Hello</h1></body></html>",
      finalUrl: url,
      statusCode: 200,
      contentType: "text/html",
    }),
  });

  const gh = await ghService.analyze({ githubUrl: "contractuser" });
  const li = await liService.analyze({
    profileData: { fallbackText: "Headline: Dev\nAbout: Software Engineer\nSkills: React" },
  });
  const pf = await pfService.analyze({ portfolioUrl: "https://testcontract.com" });

  for (const item of [gh, li, pf]) {
    assert.ok(item.source, "Must define source");
    assert.ok(item.url, "Must define url");
    assert.ok(item.status, "Must define status");
    assert.ok(item.extractedAt, "Must define extractedAt");
    assert.ok(item.evidence && typeof item.evidence === "object", "Must define evidence object");
    assert.ok(item.analysis && typeof item.analysis === "object", "Must define analysis object");
    assert.ok(Array.isArray(item.analysis.strengths), "analysis.strengths must be an array");
    assert.ok(Array.isArray(item.analysis.weaknesses), "analysis.weaknesses must be an array");
    assert.ok(Array.isArray(item.analysis.recommendations), "analysis.recommendations must be an array");
  }
});

test("Career Evidence: Cross-source graph executes cleanly with analyzer data", async () => {
  const mockUserId = new mongoose.Types.ObjectId();
  const service = new CareerEvidenceService({
    profileModel: {
      findOne: () => ({ lean: async () => ({ skills: "React, TypeScript, Node.js" }) }),
    },
    resumeModel: {
      findOne: () => ({
        sort: () => ({
          lean: async () => ({
            createdAt: new Date(),
            ats: { skills: ["React", "TypeScript", "Node.js"] },
            parsedData: {
              projects: [{ name: "TechApp", technologies: ["React"] }],
            },
          }),
        }),
      }),
    },
    githubModel: {
      findOne: () => ({
        sort: () => ({
          lean: async () => ({
            status: "ANALYZED",
            username: "testdev",
            languages: [{ name: "TypeScript" }],
            repositories: [{ name: "frontend-app", language: "TypeScript", topics: ["react"] }],
          }),
        }),
      }),
    },
    portfolioModel: {
      findOne: () => ({
        lean: async () => ({
          status: "ANALYZED",
          portfolioUrl: "https://myportfolio.dev",
          technologies: ["React", "Node.js"],
          projects: [{ name: "portfolio-app", technologies: ["React", "Node.js"] }],
        }),
      }),
    },
    linkedinModel: {
      findOne: () => ({
        lean: async () => ({
          status: "ANALYZED",
          profile: { headline: "Senior Developer" },
          skills: ["React", "TypeScript", "Node.js"],
        }),
      }),
    },
  });

  const graph = await service.getEvidenceGraph(mockUserId);

  assert.ok(graph.skills.length >= 3);
  const reactSkill = graph.skills.find((s) => s.skill.toLowerCase() === "react");
  assert.ok(reactSkill);
  assert.equal(reactSkill.strength, "STRONGLY_SUPPORTED", "React is verified across Resume, GitHub, Portfolio, and LinkedIn");
  assert.ok(reactSkill.confidence >= 0.85);
});

// -----------------------------------------------------------------------------
// 5. HTML PARSING HARDENING REGRESSION TESTS (STAGE 2.17M.4M)
// -----------------------------------------------------------------------------

function withMockedCheerioLoad(fn) {
  const Module = require("node:module");
  const path = require("node:path");
  const realCheerio = require("cheerio");
  const extractorPath = path.resolve(__dirname, "../services/portfolio/portfolioExtractor.service.js");
  const linkedinPath = path.resolve(__dirname, "../services/linkedin/linkedinAnalyzer.service.js");

  let cheerioCalls = 0;
  const cheerioProxy = new Proxy(realCheerio, {
    get(target, prop) {
      if (prop === "load") {
        return (...args) => {
          cheerioCalls += 1;
          return realCheerio.load(...args);
        };
      }
      return Reflect.get(target, prop);
    },
  });

  const origLoad = Module._load;
  delete require.cache[extractorPath];
  delete require.cache[linkedinPath];

  Module._load = function (request, parent, isMain) {
    if (request === "cheerio") return cheerioProxy;
    return origLoad.apply(this, arguments);
  };

  let extractor;
  let linkedin;
  try {
    extractor = require(extractorPath);
    linkedin = require(linkedinPath);
  } finally {
    Module._load = origLoad;
  }

  return Promise.resolve(fn({ extractor, linkedin, getCheerioCalls: () => cheerioCalls })).finally(() => {
    delete require.cache[extractorPath];
    delete require.cache[linkedinPath];
  });
}

test("Portfolio Extractor Hardening: accepts text/html; charset=utf-8 and application/xhtml+xml", async () => {
  const axios = require("axios");
  const dns = require("dns").promises;
  const { fetchSafePage, parsePortfolioHtml } = require("../services/portfolio/portfolioExtractor.service");

  const origGet = axios.get;
  const origLookup = dns.lookup;
  dns.lookup = async () => [{ address: "93.184.216.34", family: 4 }];

  try {
    for (const ct of ["text/html; charset=utf-8", "application/xhtml+xml"]) {
      axios.get = async (_url, opts) => {
        assert.equal(opts.maxContentLength, 512 * 1024);
        assert.equal(opts.timeout, 10000);
        assert.equal(opts.maxRedirects, 0);
        return {
          status: 200,
          headers: { "content-type": ct },
          data: "<html><head><title>Jane Doe</title></head><body><h1>Portfolio</h1> <p>Built with React and Node.js.</p></body></html>",
        };
      };

      const fetched = await fetchSafePage("https://example.com");
      const parsed = parsePortfolioHtml(fetched.html, fetched.finalUrl);
      assert.equal(parsed.title, "Jane Doe");
      assert.ok(parsed.headings.includes("Portfolio"));
      assert.ok(parsed.technologies.includes("React"));
    }
  } finally {
    axios.get = origGet;
    dns.lookup = origLookup;
  }
});

test("Portfolio Extractor Hardening: rejects missing or unsupported Content-Type before cheerio.load()", async () => {
  const axios = require("axios");
  const dns = require("dns").promises;
  const origGet = axios.get;
  const origLookup = dns.lookup;
  dns.lookup = async () => [{ address: "93.184.216.34", family: 4 }];

  try {
    await withMockedCheerioLoad(async ({ extractor, getCheerioCalls }) => {
      for (const headers of [{}, { "content-type": "application/pdf" }, { "content-type": "application/json" }]) {
        axios.get = async () => ({
          status: 200,
          headers,
          data: "<html><body>Not allowed</body></html>",
        });

        await assert.rejects(
          () => extractor.fetchSafePage("https://example.com"),
          /Unsupported Content-Type/
        );
      }
      assert.equal(getCheerioCalls(), 0);
    });
  } finally {
    axios.get = origGet;
    dns.lookup = origLookup;
  }
});

test("Portfolio Extractor Hardening: rejects HTML > 512 KB and > 25,000 '<' chars before cheerio.load()", async () => {
  await withMockedCheerioLoad(({ extractor, getCheerioCalls }) => {
    const oversizedHtml = `<html><body>${"a".repeat(extractor.DEFAULT_MAX_HTML_BYTES + 100)}</body></html>`;
    assert.throws(
      () => extractor.parsePortfolioHtml(oversizedHtml, "https://example.com"),
      /exceeds maximum allowed size/
    );

    const tagBombHtml = `<html><body>${"<div>".repeat(extractor.MAX_TAG_OPENINGS + 5)}</body></html>`;
    assert.throws(
      () => extractor.parsePortfolioHtml(tagBombHtml, "https://example.com"),
      /exceeds maximum tag-opening limit/
    );

    assert.equal(getCheerioCalls(), 0);
  });
});

test("LinkedIn Analyzer Hardening: accepts HTML/XHTML and missing Content-Type; rejects non-HTML and > 1 MB before cheerio.load()", async () => {
  await withMockedCheerioLoad(async ({ linkedin, getCheerioCalls }) => {
    for (const headers of [
      { "content-type": "text/html; charset=utf-8" },
      { "content-type": "application/xhtml+xml" },
      {},
    ]) {
      const service = new linkedin.LinkedInAnalyzerService({
        analysisModel: createMockModel(),
        httpClient: {
          async get(_url, opts) {
            assert.equal(opts.maxContentLength, 1024 * 1024);
            assert.equal(opts.responseType, "text");
            assert.equal(opts.timeout, 10000);
            assert.equal(opts.maxRedirects, 4);
            return {
              status: 200,
              headers,
              data: '<html><head><meta property="og:title" content="Ada Lovelace - Engineer" /></head><body><h1>Ada Lovelace</h1></body></html>',
            };
          },
        },
      });
      const res = await service.analyzeProfile("https://www.linkedin.com/in/adalovelace");
      assert.equal(res.status, "PARTIAL");
      assert.equal(res.evidence.profile.name, "Ada Lovelace");
    }

    const callsBeforeRejected = getCheerioCalls();

    const jsonService = new linkedin.LinkedInAnalyzerService({
      analysisModel: createMockModel(),
      httpClient: {
        async get() {
          return {
            status: 200,
            headers: { "content-type": "application/json" },
            data: '{"ok":true}',
          };
        },
      },
    });
    const jsonRes = await jsonService.analyzeProfile("https://www.linkedin.com/in/jsonuser");
    assert.equal(jsonRes.status, "BLOCKED");
    assert.equal(jsonRes.fallbackAvailable, true);
    assert.equal(jsonRes.fallback?.type, "PASTE_TEXT");

    const largeService = new linkedin.LinkedInAnalyzerService({
      analysisModel: createMockModel(),
      httpClient: {
        async get() {
          return {
            status: 200,
            headers: { "content-type": "text/html" },
            data: `<html><body>${"x".repeat(1024 * 1024 + 50)}</body></html>`,
          };
        },
      },
    });
    const largeRes = await largeService.analyzeProfile("https://www.linkedin.com/in/largeuser");
    assert.equal(largeRes.status, "BLOCKED");
    assert.equal(largeRes.fallbackAvailable, true);
    assert.equal(getCheerioCalls(), callsBeforeRejected);
  });
});
