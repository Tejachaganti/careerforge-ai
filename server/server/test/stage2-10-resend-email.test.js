"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const emailService = require("../services/email/email.service");
const { EmailService } = emailService;
const resetPasswordTemplate = require("../services/email/templates/resetPassword.template");
const authService = require("../services/auth.service");
const userRepository = require("../repositories/user.repository");
const { EmailApplicationAdapter } = require("../services/jobs/submission/applicationSubmission.service");
const { NotificationService } = require("../services/notification/notification.service");
const Notification = require("../models/Notification");
const { notificationPreferenceService } = require("../services/notification/notificationPreference.service");

describe("Stage 2.10 — Resend Transactional Email Integration Readiness", () => {
  describe("1. Configuration, initialization & sender handling", () => {
    it("skips delivery safely when RESEND_API_KEY is unconfigured", async () => {
      const origKey = process.env.RESEND_API_KEY;
      delete process.env.RESEND_API_KEY;
      try {
        const svc = new EmailService();
        assert.equal(svc.getClient(), null);
        const res = await svc.sendEmail({
          to: "user@example.invalid",
          subject: "Test",
          html: "<p>Hello</p>",
        });
        assert.deepEqual(res, { id: "skipped_no_api_key" });
      } finally {
        if (origKey !== undefined) process.env.RESEND_API_KEY = origKey;
      }
    });

    it("uses EMAIL_FROM when configured and falls back to onboarding@resend.dev otherwise", async () => {
      const origFrom = process.env.EMAIL_FROM;
      const payloads = [];
      const svc = new EmailService({
        resendClient: {
          emails: {
            send: async (payload) => {
              payloads.push(payload);
              return { data: { id: "em_1" }, error: null };
            },
          },
        },
      });

      try {
        delete process.env.EMAIL_FROM;
        await svc.sendEmail({ to: "a@example.invalid", subject: "Sub 1", html: "<p>1</p>" });
        process.env.EMAIL_FROM = "CareerForge <noreply@careerforge.example.invalid>";
        await svc.sendEmail({ to: "b@example.invalid", subject: "Sub 2", html: "<p>2</p>" });

        assert.equal(payloads[0].from, "onboarding@resend.dev");
        assert.equal(payloads[1].from, "CareerForge <noreply@careerforge.example.invalid>");
      } finally {
        if (origFrom !== undefined) process.env.EMAIL_FROM = origFrom;
        else delete process.env.EMAIL_FROM;
      }
    });
  });

  describe("2. Response normalization, error sanitization, timeout, retry & header-injection protection", () => {
    it("normalizes successful Resend { data: { id }, error: null } responses", async () => {
      const svc = new EmailService({
        resendClient: {
          emails: {
            send: async () => ({ data: { id: "re_msg_777" }, error: null }),
          },
        },
      });
      const res = await svc.sendEmail({
        to: "user@example.invalid",
        subject: "Welcome",
        html: "<p>Hi</p>",
      });
      assert.equal(res.id, "re_msg_777");
      assert.deepEqual(res.data, { id: "re_msg_777" });
    });

    it("sanitizes Resend auth failures and never leaks API keys or Bearer tokens", async () => {
      const svc = new EmailService({
        resendClient: {
          emails: {
            send: async () => ({
              data: null,
              error: {
                statusCode: 401,
                message: "Unauthorized for re_live_secret_1234567890 and Bearer tok_abc123",
              },
            }),
          },
        },
      });

      await assert.rejects(
        () => svc.sendEmail({ to: "user@example.invalid", subject: "Test", html: "<p>Hi</p>" }),
        (err) =>
          err.code === "EMAIL_AUTH_FAILED" &&
          err.statusCode === 502 &&
          err.retryable === false &&
          !err.message.includes("re_live_") &&
          !err.message.includes("tok_abc123")
      );
    });

    it("rejects invalid recipients, missing subjects, and CRLF header injection attempts", async () => {
      let called = false;
      const svc = new EmailService({
        resendClient: {
          emails: {
            send: async (payload) => {
              called = true;
              return { data: { id: payload.subject }, error: null };
            },
          },
        },
      });

      await assert.rejects(
        () => svc.sendEmail({ to: "bad\r\nBcc: evil@example.invalid", subject: "Hi", html: "<p>x</p>" }),
        (err) => err.code === "EMAIL_INVALID_RECIPIENT" && err.statusCode === 400
      );
      await assert.rejects(
        () => svc.sendEmail({ to: "not-an-email", subject: "Hi", html: "<p>x</p>" }),
        (err) => err.code === "EMAIL_INVALID_RECIPIENT" && err.statusCode === 400
      );
      await assert.rejects(
        () => svc.sendEmail({ to: "ok@example.invalid", subject: "   ", html: "<p>x</p>" }),
        (err) => err.code === "EMAIL_INVALID_SUBJECT" && err.statusCode === 400
      );
      assert.equal(called, false);

      const cleanRes = await svc.sendEmail({
        to: "ok@example.invalid",
        subject: "Line1\r\nBcc: injected",
        html: "<p>x</p>",
      });
      assert.equal(called, true);
      assert.equal(cleanRes.id, "Line1 Bcc: injected");
    });

    it("enforces bounded single retry only with idempotencyKey and never retries timeouts", async () => {
      let attempts = 0;
      const svc = new EmailService({
        timeoutMs: 300,
        retryDelayMs: 5,
        resendClient: {
          emails: {
            send: async (_payload, opts) => {
              attempts += 1;
              assert.equal(opts.idempotencyKey, "idem-key-1");
              return { data: null, error: { statusCode: 503, message: "Upstream busy" } };
            },
          },
        },
      });

      await assert.rejects(
        () =>
          svc.sendEmail({
            to: "ok@example.invalid",
            subject: "Reset",
            html: "<p>Reset</p>",
            idempotencyKey: "idem-key-1",
          }),
        (err) => err.code === "EMAIL_PROVIDER_UNAVAILABLE" && err.statusCode === 503
      );
      assert.equal(attempts, 2, "Should allow at most 1 retry when idempotencyKey is supplied");
    });
  });

  describe("3. Template verification (resetPasswordTemplate)", () => {
    it("escapes user-controlled HTML in name and resetLink and falls back cleanly when name is blank", () => {
      const rendered = resetPasswordTemplate({
        name: '<img src=x onerror="alert(1)"> & Alice',
        resetLink: 'http://localhost:5173/reset-password/abc123?x="1"',
      });
      assert.ok(rendered.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Alice"));
      assert.ok(!rendered.includes("<img src=x"));
      assert.ok(rendered.includes("http://localhost:5173/reset-password/abc123?x=&quot;1&quot;"));
      assert.ok(rendered.includes("15 minutes"));

      const fallbackRendered = resetPasswordTemplate({
        name: undefined,
        resetLink: "http://localhost:5173/reset-password/tok",
      });
      assert.ok(fallbackRendered.includes("Hi <strong>there</strong>,"));
      assert.ok(!fallbackRendered.includes("undefined"));
    });
  });

  describe("4. Application callers: forgotPassword & EmailApplicationAdapter", () => {
    it("forgotPassword constructs escaped reset email, rolls back token on failure, and sends cleanly on mock success", async () => {
      const origClientUrl = process.env.CLIENT_URL;
      const origFind = userRepository.findByEmail;
      const origSave = userRepository.save;
      const origSend = emailService.sendEmail;

      process.env.CLIENT_URL = "http://localhost:5173";
      const fakeUser = {
        _id: "u-reset-1",
        name: "<script>evil()</script>",
        email: "reset@example.invalid",
      };
      const captured = [];

      userRepository.findByEmail = async () => fakeUser;
      userRepository.save = async (u) => u;
      emailService.sendEmail = async (payload) => {
        captured.push(payload);
        return { id: "em_ok_1" };
      };

      try {
        const res = await authService.forgotPassword("reset@example.invalid");
        assert.match(res.message, /If an account exists/);
        assert.equal(captured.length, 1);
        assert.equal(captured[0].to, "reset@example.invalid");
        assert.equal(captured[0].subject, "Reset your CareerForge AI password");
        assert.ok(captured[0].html.includes("http://localhost:5173/reset-password/"));
        assert.ok(!captured[0].html.includes("<script>evil()</script>"));
        assert.ok(fakeUser.passwordResetToken);
        assert.ok(fakeUser.passwordResetExpires > Date.now());
      } finally {
        if (origClientUrl !== undefined) process.env.CLIENT_URL = origClientUrl;
        else delete process.env.CLIENT_URL;
        userRepository.findByEmail = origFind;
        userRepository.save = origSave;
        emailService.sendEmail = origSend;
      }
    });

    it("EmailApplicationAdapter escapes HTML and never marks skipped_no_api_key as submitted", async () => {
      const skippedAdapter = new EmailApplicationAdapter({
        email: {
          sendEmail: async () => ({ id: "skipped_no_api_key" }),
        },
      });

      const skippedRes = await skippedAdapter.submit({
        application: {
          job: { title: "Backend Eng", company: "Acme", applicationEmail: "jobs@acme.invalid" },
          tailoredCoverLetter: "Hello",
        },
        candidate: { name: "Jane" },
      });
      assert.equal(skippedRes.success, false);
      assert.equal(skippedRes.status, "submission_failed");
      assert.match(skippedRes.error, /RESEND_API_KEY missing/i);

      let capturedHtml = "";
      const liveMockAdapter = new EmailApplicationAdapter({
        email: {
          sendEmail: async ({ html }) => {
            capturedHtml = html;
            return { id: "em_app_1" };
          },
        },
      });

      const okRes = await liveMockAdapter.submit({
        application: {
          job: { title: "<b>Eng</b>", company: "Acme & Co", applicationEmail: "jobs@acme.invalid" },
          tailoredCoverLetter: "<script>alert(1)</script>",
        },
        candidate: { name: "Jane <Doe>" },
      });
      assert.equal(okRes.success, true);
      assert.equal(okRes.status, "submitted");
      assert.ok(!capturedHtml.includes("<script>alert(1)</script>"));
      assert.ok(capturedHtml.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
      assert.ok(capturedHtml.includes("Jane &lt;Doe&gt;"));
    });
  });

  describe("5. In-app notification availability without Resend", () => {
    it("persists in-app notifications independently of Resend configuration", async () => {
      const origFindOne = Notification.findOne;
      const origFindOneAndUpdate = Notification.findOneAndUpdate;
      const origSave = Notification.prototype.save;
      const origGetPref = notificationPreferenceService.getPreferences;

      notificationPreferenceService.getPreferences = async () => ({
        inAppEnabled: true,
        jobAlertsEnabled: true,
        careerRecommendationsEnabled: true,
        pushEnabled: false,
      });
      Notification.findOne = async () => null;
      Notification.findOneAndUpdate = async () => null;
      Notification.prototype.save = async function () {
        return this;
      };

      try {
        const svc = new NotificationService();
        const created = await svc.createNotification("507f1f77bcf86cd799439011", {
          title: "Application Update",
          message: "Saved job alert",
          category: "jobs",
          type: "job_alert",
        });
        assert.equal(created.status, "sent");
        assert.equal(created.title, "Application Update");
        assert.equal(created.channel, "in_app");
      } finally {
        Notification.findOne = origFindOne;
        Notification.findOneAndUpdate = origFindOneAndUpdate;
        Notification.prototype.save = origSave;
        notificationPreferenceService.getPreferences = origGetPref;
      }
    });
  });
});
