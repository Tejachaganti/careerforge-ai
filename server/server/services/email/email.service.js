"use strict";

const { Resend } = require("resend");

const DEFAULT_EMAIL_TIMEOUT_MS = 10000;
const TRANSIENT_STATUS_CODES = new Set([429, 502, 503, 504]);

function createEmailError(message, { code = "EMAIL_SEND_FAILED", statusCode = 502, retryable = false, cause } = {}) {
  const err = new Error(message);
  err.name = "EmailDeliveryError";
  err.code = code;
  err.statusCode = statusCode;
  err.retryable = retryable;
  if (cause) err.cause = cause;
  return err;
}

function sanitizeEmailProviderMessage(raw) {
  return String(raw || "")
    .replace(/\bre_[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_KEY]")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 160);
}

function mapResendError(errorObj) {
  const status = Number(errorObj?.statusCode || errorObj?.status || 0) || null;
  const safeMsg = sanitizeEmailProviderMessage(errorObj?.message || "");
  if (status === 401 || status === 403 || /invalid api key|unauthorized/i.test(safeMsg)) {
    return createEmailError("Email provider authentication failed.", {
      code: "EMAIL_AUTH_FAILED",
      statusCode: 502,
      retryable: false,
      cause: errorObj,
    });
  }
  if (status === 429 || /rate[_ ]limit|too many requests/i.test(safeMsg)) {
    return createEmailError("Email provider rate limit exceeded. Please try again later.", {
      code: "EMAIL_RATE_LIMITED",
      statusCode: 429,
      retryable: true,
      cause: errorObj,
    });
  }
  if (TRANSIENT_STATUS_CODES.has(status)) {
    return createEmailError(`Email provider temporarily unavailable (${status}).`, {
      code: "EMAIL_PROVIDER_UNAVAILABLE",
      statusCode: 503,
      retryable: true,
      cause: errorObj,
    });
  }
  return createEmailError(safeMsg || "Email delivery failed.", {
    code: "EMAIL_SEND_FAILED",
    statusCode: status && status >= 400 && status < 500 ? status : 502,
    retryable: false,
    cause: errorObj,
  });
}

class EmailService {
  constructor({ resendClient = null, timeoutMs = DEFAULT_EMAIL_TIMEOUT_MS, retryDelayMs = 250 } = {}) {
    this.resend = resendClient;
    this.timeoutMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : DEFAULT_EMAIL_TIMEOUT_MS;
    this.retryDelayMs = Number.isFinite(Number(retryDelayMs)) && Number(retryDelayMs) >= 0 ? Number(retryDelayMs) : 250;
  }

  getClient() {
    if (this.resend) return this.resend;
    if (!process.env.RESEND_API_KEY) return null;
    this.resend = new Resend(process.env.RESEND_API_KEY);
    return this.resend;
  }

  async _sendOnce(client, payload, { idempotencyKey, timeoutMs }) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer = null;
    const requestOptions = {
      ...(idempotencyKey ? { idempotencyKey } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    };

    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (controller) {
          try {
            controller.abort();
          } catch (_) {}
        }
        reject(
          createEmailError(`Email delivery timed out after ${timeoutMs}ms.`, {
            code: "EMAIL_TIMEOUT",
            statusCode: 504,
            retryable: false,
          })
        );
      }, timeoutMs);
      timer.unref?.();
    });

    try {
      const response = await Promise.race([
        Promise.resolve().then(() => client.emails.send(payload, requestOptions)),
        timeoutPromise,
      ]);

      if (response?.error) {
        throw mapResendError(response.error);
      }

      const id = response?.data?.id || response?.id || "sent";
      return { id, ...(response?.data ? { data: response.data } : {}) };
    } catch (error) {
      if (error?.name === "EmailDeliveryError") throw error;
      if (error?.name === "AbortError" || error?.code === "ABORT_ERR" || error?.code === "ETIMEDOUT") {
        throw createEmailError(`Email delivery timed out after ${timeoutMs}ms.`, {
          code: "EMAIL_TIMEOUT",
          statusCode: 504,
          retryable: false,
          cause: error,
        });
      }
      throw mapResendError(error);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async sendEmail({ to, subject, html, idempotencyKey, timeoutMs }) {
    const client = this.getClient();
    if (!client) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("RESEND_API_KEY is not configured; email send skipped.");
      }
      return { id: "skipped_no_api_key" };
    }

    const safeSubject = String(subject || "").replace(/[\r\n]+/g, " ").trim();
    const safeTo = Array.isArray(to) ? to.map((v) => String(v || "").trim()) : String(to || "").trim();
    const safeFrom = String(process.env.EMAIL_FROM || "onboarding@resend.dev").trim();

    const toList = Array.isArray(safeTo) ? safeTo : [safeTo];
    const hasInvalidRecipient =
      toList.length === 0 ||
      toList.some((addr) => !addr || /[\r\n]/.test(addr) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr));
    if (hasInvalidRecipient) {
      throw createEmailError("Invalid email recipient address.", {
        code: "EMAIL_INVALID_RECIPIENT",
        statusCode: 400,
        retryable: false,
      });
    }
    if (!safeFrom || /[\r\n]/.test(safeFrom)) {
      throw createEmailError("Invalid email sender configuration.", {
        code: "EMAIL_INVALID_SENDER",
        statusCode: 500,
        retryable: false,
      });
    }
    if (!safeSubject) {
      throw createEmailError("Email subject is required.", {
        code: "EMAIL_INVALID_SUBJECT",
        statusCode: 400,
        retryable: false,
      });
    }

    const effectiveTimeoutMs =
      Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : this.timeoutMs;
    const payload = {
      from: safeFrom,
      to: safeTo,
      subject: safeSubject,
      html,
    };

    try {
      return await this._sendOnce(client, payload, { idempotencyKey, timeoutMs: effectiveTimeoutMs });
    } catch (error) {
      // Never retry timeouts or unknown-outcome calls; allow at most 1 retry for explicit transient responses when idempotencyKey protects against duplicate delivery.
      if (error.retryable && idempotencyKey) {
        if (this.retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs));
        }
        return await this._sendOnce(client, payload, { idempotencyKey, timeoutMs: effectiveTimeoutMs });
      }
      console.warn("Email delivery error:", { code: error.code, statusCode: error.statusCode });
      throw error;
    }
  }
}

const singleton = new EmailService();
singleton.EmailService = EmailService;
module.exports = singleton;