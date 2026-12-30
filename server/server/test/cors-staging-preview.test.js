"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cors = require("cors");

const { corsOptions, isOriginAllowed } = require("../config/cors");

function withEnv(vars, fn) {
  const saved = {};
  for (const key of Object.keys(vars)) {
    saved[key] = process.env[key];
    if (vars[key] === undefined) delete process.env[key];
    else process.env[key] = vars[key];
  }
  return Promise.resolve()
    .then(() => fn())
    .finally(() => {
      for (const key of Object.keys(vars)) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    });
}

describe("Staging Vercel Preview CORS Security", () => {
  const stagingEnv = {
    NODE_ENV: "production",
    RENDER_GIT_BRANCH: "staging",
    RENDER_SERVICE_NAME: "careerforge-ai-staging",
    RENDER_EXTERNAL_HOSTNAME: "careerforge-ai-staging.onrender.com",
    CLIENT_URL: "https://careerforge-ai-one.vercel.app",
    ALLOW_VERCEL_PREVIEW_ORIGINS: undefined,
  };

  const productionEnv = {
    NODE_ENV: "production",
    RENDER_GIT_BRANCH: "main",
    RENDER_SERVICE_NAME: "careerforge-ai-kb00",
    RENDER_EXTERNAL_HOSTNAME: "careerforge-ai-kb00.onrender.com",
    CLIENT_URL: "https://careerforge-ai-one.vercel.app",
    ALLOW_VERCEL_PREVIEW_ORIGINS: undefined,
  };

  it("allows authorized staging branch preview and deployment-specific preview origins", async () => {
    await withEnv(stagingEnv, () => {
      assert.equal(isOriginAllowed("https://careerforge-ai-git-staging-teja-s-projects10.vercel.app"), true);
      assert.equal(isOriginAllowed("https://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app"), true);
      assert.equal(isOriginAllowed("https://careerforge-gi20mf90u-teja-s-projects10.vercel.app"), true);
      assert.equal(isOriginAllowed("https://careerforge-ai-one.vercel.app"), true);
    });
  });

  it("rejects unrelated Vercel projects, other teams, and random *.vercel.app origins", async () => {
    await withEnv(stagingEnv, () => {
      assert.equal(isOriginAllowed("https://otherproject-m6e7e3rhq-teja-s-projects10.vercel.app"), false);
      assert.equal(isOriginAllowed("https://careerforge-m6e7e3rhq-other-team.vercel.app"), false);
      assert.equal(isOriginAllowed("https://some-random-app.vercel.app"), false);
      assert.equal(isOriginAllowed("https://careerforge-ai.other-site.com"), false);
    });
  });

  it("rejects malicious, spoofed, subdomain-nested, and non-HTTPS lookalike origins", async () => {
    await withEnv(stagingEnv, () => {
      assert.equal(isOriginAllowed("https://careerforge-ai-staging.vercel.app.evil.com"), false);
      assert.equal(isOriginAllowed("https://evil.careerforge-m6e7e3rhq-teja-s-projects10.vercel.app"), false);
      assert.equal(isOriginAllowed("http://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app"), false);
      assert.equal(isOriginAllowed("https://careerforge-aiattacker.vercel.app"), false);
      assert.equal(isOriginAllowed("https://notcareerforge-ai.vercel.app"), false);
      assert.equal(isOriginAllowed("https://attacker.com"), false);
    });
  });

  it("preserves strict production origin policy when running in production on main branch", async () => {
    await withEnv(productionEnv, () => {
      assert.equal(isOriginAllowed("https://careerforge-ai-one.vercel.app"), true);
      assert.equal(isOriginAllowed("https://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app"), false);
      assert.equal(isOriginAllowed("https://careerforge-ai-git-staging-teja-s-projects10.vercel.app"), false);
      assert.equal(isOriginAllowed("https://evil-site.vercel.app"), false);
    });
  });

  it("supports OPTIONS preflight and GET over Express CORS in staging and rejects unauthorized origins with 403", async () => {
    const app = express();
    app.use(cors(corsOptions));
    app.get("/api/auth/google/config", (_req, res) => res.status(200).json({ ok: true }));
    app.use((err, _req, res, _next) => {
      if (err.message === "Not allowed by CORS") {
        return res.status(403).json({ message: "Not allowed by CORS" });
      }
      return res.status(500).json({ message: err.message });
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });

    try {
      const { port } = server.address();
      const base = `http://127.0.0.1:${port}/api/auth/google/config`;

      await withEnv(stagingEnv, async () => {
        for (const origin of [
          "https://careerforge-ai-git-staging-teja-s-projects10.vercel.app",
          "https://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app",
        ]) {
          const pre = await fetch(base, {
            method: "OPTIONS",
            headers: {
              Origin: origin,
              "Access-Control-Request-Method": "POST",
              "Access-Control-Request-Headers": "Authorization, Content-Type",
            },
          });
          assert.equal(pre.status, 204);
          assert.equal(pre.headers.get("access-control-allow-origin"), origin);
          assert.equal(pre.headers.get("access-control-allow-credentials"), "true");
          assert.match(pre.headers.get("access-control-allow-methods") || "", /POST/);
          assert.match(pre.headers.get("access-control-allow-headers") || "", /Authorization/);

          const getRes = await fetch(base, { headers: { Origin: origin } });
          assert.equal(getRes.status, 200);
          assert.equal(getRes.headers.get("access-control-allow-origin"), origin);
        }

        const blocked = await fetch(base, {
          headers: { Origin: "https://unrelated-project-123.vercel.app" },
        });
        assert.equal(blocked.status, 403);
        assert.equal(blocked.headers.get("access-control-allow-origin"), null);
      });
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
