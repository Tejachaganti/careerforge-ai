"use strict";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { Judge0ExecutionProvider } = require("../services/coding/execution/judge0ExecutionProvider");
const emailService = require("../services/email/email.service");
const { EmailService } = emailService;
const authService = require("../services/auth.service");
const userRepository = require("../repositories/user.repository");
const { loadPhase5Environment } = require("../config/phase5Env");
const { buildAIConfig } = require("../ai/config/ai.config");

describe("Stage 2.1 — Provider Reliability & Isolation Hardening", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) {
        delete process.env[key];
      }
    }
    Object.assign(process.env, originalEnv);
  });

  describe("1. Judge0 timeouts and error mapping", () => {
    it("times out cleanly during language retrieval and triggers AbortSignal", async () => {
      process.env.JUDGE0_RAPID_API_KEY = "test-j0-key";
      let signalAborted = false;

      const provider = new Judge0ExecutionProvider({
        requestTimeoutMs: 40,
        fetchImpl: (_url, opts) =>
          new Promise((_resolve) => {
            opts.signal?.addEventListener("abort", () => {
              signalAborted = true;
            });
          }),
      });

      await assert.rejects(
        () => provider.getLanguages(),
        (err) => err.code === "JUDGE0_TIMEOUT" && err.statusCode === 504 && /timed out/i.test(err.message)
      );
      assert.equal(signalAborted, true);
    });

    it("times out cleanly during submission creation without hanging", async () => {
      process.env.JUDGE0_RAPID_API_KEY = "test-j0-key";
      const provider = new Judge0ExecutionProvider({
        requestTimeoutMs: 40,
        fetchImpl: () => new Promise(() => {}),
      });

      await assert.rejects(
        () =>
          provider.createSubmission({
            sourceCode: "console.log(1)",
            languageId: 63,
            input: "",
            expectedOutput: "1",
            problem: { timeLimitSeconds: 5, memoryLimitMb: 256 },
          }),
        (err) => err.code === "JUDGE0_TIMEOUT" && err.statusCode === 504
      );
    });

    it("times out cleanly during submission-result polling and enforces poll limit", async () => {
      process.env.JUDGE0_RAPID_API_KEY = "test-j0-key";

      const hangingPoller = new Judge0ExecutionProvider({
        requestTimeoutMs: 40,
        fetchImpl: () => new Promise(() => {}),
      });
      await assert.rejects(
        () => hangingPoller.getSubmissionResult("tok-1"),
        (err) => err.code === "JUDGE0_TIMEOUT" && err.statusCode === 504
      );

      let pollCount = 0;
      const exhaustedPoller = new Judge0ExecutionProvider({
        requestTimeoutMs: 500,
        pollIntervalMs: 5,
        maxPollAttempts: 3,
        fetchImpl: async () => {
          pollCount += 1;
          return {
            ok: true,
            status: 200,
            json: async () => ({ status: { id: 1 } }),
          };
        },
      });
      await assert.rejects(
        () => exhaustedPoller.getSubmissionResult("tok-2"),
        (err) => err.code === "JUDGE0_EXECUTION_TIMEOUT" && err.statusCode === 504
      );
      assert.equal(pollCount, 3);
    });

    it("maps Judge0 auth, rate-limit, unavailable, and network failures accurately", async () => {
      process.env.JUDGE0_RAPID_API_KEY = "test-j0-key";

      const makeProvider = (impl) =>
        new Judge0ExecutionProvider({ requestTimeoutMs: 500, fetchImpl: impl });

      await assert.rejects(
        () =>
          makeProvider(async () => ({ ok: false, status: 401, text: async () => "Unauthorized" })).getLanguages(),
        (err) => err.code === "JUDGE0_AUTH_ERROR" && err.statusCode === 502
      );

      await assert.rejects(
        () =>
          makeProvider(async () => ({ ok: false, status: 429, text: async () => "Quota exceeded" })).getLanguages(),
        (err) => err.code === "JUDGE0_RATE_LIMITED" && err.statusCode === 429
      );

      await assert.rejects(
        () =>
          makeProvider(async () => ({ ok: false, status: 503, text: async () => "Backend down" })).getLanguages(),
        (err) => err.code === "JUDGE0_UNAVAILABLE" && err.statusCode === 503
      );

      await assert.rejects(
        () => makeProvider(async () => { throw new Error("ECONNREFUSED"); }).getLanguages(),
        (err) => err.code === "JUDGE0_UNAVAILABLE" && err.statusCode === 503
      );
    });

    it("executes valid Judge0 submissions end-to-end cleanly", async () => {
      process.env.JUDGE0_RAPID_API_KEY = "test-j0-key";
      const provider = new Judge0ExecutionProvider({
        requestTimeoutMs: 1000,
        pollIntervalMs: 5,
        fetchImpl: async (url, opts) => {
          if (url.endsWith("/languages")) {
            return { ok: true, status: 200, json: async () => [{ id: 63, name: "JavaScript (Node.js)" }] };
          }
          if (url.includes("/submissions?base64_encoded=false&wait=false") && opts.method === "POST") {
            return { ok: true, status: 201, json: async () => ({ token: "sub-tok-99" }) };
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ status: { id: 3 }, stdout: "42\n", time: "0.025", memory: 2048 }),
          };
        },
      });

      const result = await provider.execute({
        problem: { testCases: [{ input: "", expectedOutput: "42" }] },
        submission: { language: "javascript", sourceCode: "console.log(42)" },
      });

      assert.equal(result.status, "accepted");
      assert.equal(result.executionTimeMs, 25);
      assert.equal(result.memoryUsedMb, 2);
      assert.equal(result.testResults[0].passed, true);
    });
  });

  describe("2. Resend email timeout, error mapping, and duplicate prevention", () => {
    it("times out with EMAIL_TIMEOUT (504), aborts signal, and never retries to avoid duplicate sends", async () => {
      let attempts = 0;
      let signalAborted = false;
      const svc = new EmailService({
        timeoutMs: 40,
        resendClient: {
          emails: {
            send: (_payload, opts) => {
              attempts += 1;
              return new Promise(() => {
                opts?.signal?.addEventListener("abort", () => {
                  signalAborted = true;
                });
              });
            },
          },
        },
      });

      await assert.rejects(
        () => svc.sendEmail({ to: "user@example.invalid", subject: "Test", html: "<p>Hi</p>", idempotencyKey: "k-1" }),
        (err) => err.code === "EMAIL_TIMEOUT" && err.statusCode === 504
      );
      assert.equal(attempts, 1);
      assert.equal(signalAborted, true);
    });

    it("throws structured sanitized errors for Resend { data: null, error } responses and avoids unkeyed retries", async () => {
      let transientAttempts = 0;
      const unkeyedSvc = new EmailService({
        timeoutMs: 500,
        resendClient: {
          emails: {
            send: async () => {
              transientAttempts += 1;
              return { data: null, error: { statusCode: 503, message: "Service unavailable re_secret_abc12345" } };
            },
          },
        },
      });

      await assert.rejects(
        () => unkeyedSvc.sendEmail({ to: "u@example.invalid", subject: "Sub", html: "<p>x</p>" }),
        (err) => err.code === "EMAIL_PROVIDER_UNAVAILABLE" && err.statusCode === 503 && !err.message.includes("re_secret_")
      );
      assert.equal(transientAttempts, 1, "Must not retry email dispatch without idempotencyKey");

      let idempotentAttempts = 0;
      const idempotentSvc = new EmailService({
        timeoutMs: 500,
        retryDelayMs: 5,
        resendClient: {
          emails: {
            send: async () => {
              idempotentAttempts += 1;
              if (idempotentAttempts === 1) {
                return { data: null, error: { statusCode: 429, message: "Too many requests" } };
              }
              return { data: { id: "em_verified_123" }, error: null };
            },
          },
        },
      });

      const okRes = await idempotentSvc.sendEmail({
        to: "u@example.invalid",
        subject: "Sub",
        html: "<p>x</p>",
        idempotencyKey: "reset-123",
      });
      assert.equal(idempotentAttempts, 2);
      assert.equal(okRes.id, "em_verified_123");
    });

    it("preserves skipped_no_api_key fallback when RESEND_API_KEY is unconfigured", async () => {
      delete process.env.RESEND_API_KEY;
      const svc = new EmailService();
      const res = await svc.sendEmail({ to: "u@example.invalid", subject: "Sub", html: "<p>x</p>" });
      assert.deepEqual(res, { id: "skipped_no_api_key" });
    });
  });

  describe("3. Password-reset frontend origin selection & forgotPassword provider resilience", () => {
    it("parses single, comma-separated, and trailing-slash origins and skips malformed/unsafe candidates", () => {
      assert.equal(
        authService.resolvePasswordResetOrigin("http://localhost:5173"),
        "http://localhost:5173"
      );
      assert.equal(
        authService.resolvePasswordResetOrigin("https://app.example.com/"),
        "https://app.example.com"
      );
      assert.equal(
        authService.resolvePasswordResetOrigin("http://localhost:5173/, https://staging.example.com"),
        "http://localhost:5173"
      );
      assert.equal(
        authService.resolvePasswordResetOrigin("javascript:alert(1), ftp://bad.invalid, https://user:pass@bad.invalid, https://valid.example.com///"),
        "https://valid.example.com"
      );
    });

    it("rejects blank and completely invalid origins rather than using an arbitrary production domain", () => {
      for (const bad of ["", "   ", "not-a-url", "javascript:alert(1)", "https://user:pass@example.com", "https://example.com/path?a=1"]) {
        assert.throws(
          () => authService.resolvePasswordResetOrigin(bad),
          (err) => err.statusCode === 500
        );
      }
    });

    it("forgotPassword rolls back reset token cleanly and returns sanitized 503 on email outage", async () => {
      process.env.CLIENT_URL = "http://localhost:5173/, https://careerforge-ai-one.vercel.app";
      const origFind = userRepository.findByEmail;
      const origSave = userRepository.save;
      const origSend = emailService.sendEmail;

      const fakeUser = { _id: "u1", name: "Test User", email: "user@example.invalid" };
      let saveCalls = 0;

      userRepository.findByEmail = async () => fakeUser;
      userRepository.save = async (u) => {
        saveCalls += 1;
        return u;
      };
      emailService.sendEmail = async () => {
        const err = new Error("Internal Resend key re_secret_leak failed");
        err.code = "EMAIL_PROVIDER_UNAVAILABLE";
        err.statusCode = 503;
        throw err;
      };

      try {
        await assert.rejects(
          () => authService.forgotPassword("user@example.invalid"),
          (err) =>
            err.statusCode === 503 &&
            /temporarily unavailable/i.test(err.message) &&
            !err.message.includes("re_secret") &&
            !err.message.includes("user@example.invalid")
        );
        assert.equal(saveCalls, 2);
        assert.equal(fakeUser.passwordResetToken, undefined);
        assert.equal(fakeUser.passwordResetExpires, undefined);
      } finally {
        userRepository.findByEmail = origFind;
        userRepository.save = origSave;
        emailService.sendEmail = origSend;
      }
    });
  });

  describe("4. Phase 5 provider-variable isolation", () => {
    it("clears inherited provider and execution aliases unless explicitly defined in .env.phase5", () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "p5-providers-"));
      try {
        const envPath = path.join(tmpDir, ".env.phase5");
        fs.writeFileSync(
          envPath,
          "MONGO_URI=mongodb+srv://u:p@cluster0.mongodb.net/careerforge_test?retryWrites=true\nJWT_SECRET=phase5_super_secure_test_jwt_secret_123456\nCODE_EXECUTION_PROVIDER=judge0\n"
        );

        const targetEnv = {
          JUDGE0_RAPID_API_KEY: "host-j0-secret",
          JUDGE0_RAPIDAPI_KEY: "host-j0-alias",
          RAPIDAPI_KEY: "host-rapidapi-key",
          JUDGE0_BASE_URL: "https://host-judge0.example.invalid",
          JUDGE0_API_URL: "https://host-judge0-alt.example.invalid",
          CODE_EXECUTION_PROVIDER: "docker",
          EMAIL_FROM: "host@example.invalid",
          GREENHOUSE_API_TOKEN: "gh-secret",
          LEVER_API_KEY: "lever-secret",
          GITHUB_TOKEN: "ghp_hosttoken123",
          SPEECH_SERVICE_PROVIDER: "whisper",
          OPENROUTER_API_KEY: "sk-or-host",
          PATH: process.env.PATH,
        };

        loadPhase5Environment({ envPath, targetEnv });

        assert.equal(targetEnv.CODE_EXECUTION_PROVIDER, "judge0");
        for (const clearedKey of [
          "JUDGE0_RAPID_API_KEY",
          "JUDGE0_RAPIDAPI_KEY",
          "RAPIDAPI_KEY",
          "JUDGE0_BASE_URL",
          "JUDGE0_API_URL",
          "EMAIL_FROM",
          "GREENHOUSE_API_TOKEN",
          "LEVER_API_KEY",
          "GITHUB_TOKEN",
          "SPEECH_SERVICE_PROVIDER",
          "OPENROUTER_API_KEY",
        ]) {
          assert.equal(targetEnv[clearedKey], undefined, `${clearedKey} must be cleared`);
        }
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  describe("5. OpenRouter fallback model documentation & config contract", () => {
    it("documents a verified live fallback model in .env.example and preserves buildAIConfig behavior", () => {
      const envExamplePath = path.join(__dirname, "../.env.example");
      const content = fs.readFileSync(envExamplePath, "utf8");
      assert.ok(!content.includes("meta-llama/llama-3.1-8b-instruct:free"), "Stale unverified fallback model must not remain");
      assert.ok(content.includes("AI_FALLBACK_MODEL=openrouter/free"), "Verified fallback router must be documented");

      process.env.OPENROUTER_API_KEY = "sk-or-test-123";
      process.env.OPENROUTER_MODEL = "openrouter/free";
      process.env.AI_FALLBACK_MODEL = "openrouter/free";
      const cfg = buildAIConfig();
      assert.equal(cfg.model, "openrouter/free");
      assert.equal(cfg.fallbackModel, "openrouter/free");
    });
  });
});
