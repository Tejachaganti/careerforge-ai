"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { learningResourceService } = require("../services/learning/learningResource.service");
const { normalizeCanonicalSkill } = require("../utils/canonicalSkill");
const { transcriptService } = require("../services/learning/content/transcript.service");

test("Test 1: Skill normalization resolves variations of Git to canonical skill", () => {
  const variations = ["git", "Git", "GIT", "git/github", "Git & GitHub", "github"];

  for (const v of variations) {
    const { key, display } = normalizeCanonicalSkill(v);
    assert.equal(key, "git");
    assert.equal(display, "Git");
  }
});

test("Test 2: Git returns valid documentation resources", () => {
  const resources = learningResourceService.getResources({ skill: "git" });
  const docs = resources.filter((r) => r.type === "documentation");

  assert.ok(docs.length > 0, "Git should have documentation resources");
  assert.ok(docs.some((d) => d.url.includes("git-scm.com")));
});

test("Test 3: Git returns YouTube resources", () => {
  const resources = learningResourceService.getResources({ skill: "Git" });
  const yt = resources.filter((r) => r.type === "youtube");

  assert.ok(yt.length > 0, "Git should have YouTube resources");
  assert.ok(yt.some((y) => y.url.includes("youtube.com")));
});

test("Test 4: Git returns practice resources", () => {
  const resources = learningResourceService.getResources({ skill: "GIT" });
  const practice = resources.filter((r) => r.type === "practice");

  assert.ok(practice.length > 0, "Git should have practice resources");
});

test("Test 5: Git returns project resources", () => {
  const resources = learningResourceService.getResources({ skill: "git/github" });
  const projects = resources.filter((r) => r.type === "project");

  assert.ok(projects.length > 0, "Git should have project resources");
});

test("Test 6: JavaScript returns JavaScript-specific resources", () => {
  const resources = learningResourceService.getResources({ skill: "JavaScript" });

  assert.ok(resources.length >= 3);
  for (const r of resources) {
    assert.equal(r.canonicalKey, "javascript");
    assert.equal(r.canonicalSkill, "JavaScript");
  }
  assert.ok(resources.some((r) => r.url && r.url.includes("developer.mozilla.org")));
});

test("Test 7: React returns React-specific resources", () => {
  const resources = learningResourceService.getResources({ skill: "react.js" });

  assert.ok(resources.length >= 3);
  for (const r of resources) {
    assert.equal(r.canonicalKey, "react");
    assert.equal(r.canonicalSkill, "React");
  }
  assert.ok(resources.some((r) => r.url && r.url.includes("react.dev")));
});

test("Test 8: Resource filtering works across all supported types", () => {
  const all = learningResourceService.getResources({ skill: "Git", limit: 20 });
  const types = new Set(all.map((r) => r.type));

  assert.ok(types.has("documentation"));
  assert.ok(types.has("youtube"));
  assert.ok(types.has("practice"));
  assert.ok(types.has("project"));
});

test("Test 9: No resource from one skill incorrectly appears under another skill", () => {
  const gitResources = learningResourceService.getResources({ skill: "Git" });
  const reactResources = learningResourceService.getResources({ skill: "React" });

  const gitUrls = gitResources.map((r) => r.url).filter(Boolean);
  const reactUrls = reactResources.map((r) => r.url).filter(Boolean);

  for (const url of gitUrls) {
    assert.ok(!reactUrls.includes(url), `Git URL ${url} should not be in React resources`);
  }
});

test("Test 10: All external resources have valid URLs and providers", () => {
  const skills = ["Git", "JavaScript", "React", "HTML", "CSS", "APIs", "Node.js", "SQL", "Python", "Docker"];

  for (const skill of skills) {
    const resources = learningResourceService.getResources({ skill });
    assert.ok(resources.length > 0, `${skill} must have resources`);

    for (const res of resources) {
      assert.ok(res.id, "Resource must have an id");
      assert.ok(res.title, "Resource must have a title");
      assert.ok(res.provider, "Resource must have a provider");
      assert.ok(res.type, "Resource must have a type");
      if (res.url) {
        assert.ok(res.url.startsWith("http://") || res.url.startsWith("https://"), `URL must be valid HTTP/HTTPS: ${res.url}`);
      }
    }
  }
});

test("Test 11: getResourcesForPlan generates plan-wide resources matching LearningHubPage requirements", () => {
  const plan = [
    { skill: "html", priority: "HIGH", level: "foundation" },
    { skill: "css", priority: "HIGH", level: "foundation" },
    { skill: "javascript", priority: "HIGH", level: "intermediate" },
    { skill: "react", priority: "HIGH", level: "intermediate" },
    { skill: "git", priority: "HIGH", level: "beginner" },
  ];

  const planResources = learningResourceService.getResourcesForPlan(plan);

  assert.equal(planResources.length, 5);
  for (const item of planResources) {
    assert.ok(item.skill);
    assert.ok(item.canonicalKey);
    assert.ok(Array.isArray(item.resources));
    assert.ok(item.resources.length > 0, `Plan item for ${item.skill} must contain resources`);
  }
});

test("Test 12: Skill-gap to Learning handoff preserves canonical skill key", () => {
  const { key: gitKey, display: gitDisplay } = normalizeCanonicalSkill("git");
  const { key: reactKey, display: reactDisplay } = normalizeCanonicalSkill("reactjs");
  const { key: apiKey, display: apiDisplay } = normalizeCanonicalSkill("rest apis");

  assert.equal(gitKey, "git");
  assert.equal(gitDisplay, "Git");
  assert.equal(reactKey, "react");
  assert.equal(reactDisplay, "React");
  assert.equal(apiKey, "apis");
  assert.equal(apiDisplay, "APIs");
});

test("Test 13: YouTube transcript service validates standard and short URLs strictly", () => {
  assert.equal(
    transcriptService.validateSource("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    true
  );
  assert.equal(
    transcriptService.validateSource("https://youtu.be/dQw4w9WgXcQ"),
    true
  );
  assert.equal(
    transcriptService.validateSource("https://m.youtube.com/watch?v=dQw4w9WgXcQ"),
    true
  );
});

test("Test 14: YouTube transcript service rejects invalid URLs", () => {
  assert.equal(
    transcriptService.validateSource("https://vimeo.com/123456"),
    false
  );
  assert.equal(
    transcriptService.validateSource("https://notyoutube.com/watch?v=123"),
    false
  );
  assert.equal(
    transcriptService.validateSource("invalid-string"),
    false
  );
});
