"use strict";

class AIProviderError extends Error {
  constructor(code, message, status, cause, diagnostics = {}) {
    super(message);
    this.name = "AIProviderError";
    this.code = code;
    this.status = status;
    this.cause = cause;
    this.retryable = Boolean(diagnostics.retryable);
    this.retryAfterMs = diagnostics.retryAfterMs ?? null;
    this.providerStatus = diagnostics.providerStatus ?? status ?? null;
    this.providerCode = diagnostics.providerCode || null;
    this.safeDetails = diagnostics.safeDetails || null;
  }
}

function redactDiagnostic(value) {
  return String(value || "")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{8,}|sk-or-v1-[A-Za-z0-9_-]{8,})\b/g, "[REDACTED_KEY]")
    .replace(/(api[_-]?key|authorization|token)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 300);
}

function header(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === "function") return headers.get(name) || headers.get(name.toLowerCase()) || null;
  const key = Object.keys(headers).find((entry) => entry.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : null;
}

function parseRetryAfter(value, now = Date.now()) {
  if (value === undefined || value === null || value === "") return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const date = Date.parse(String(value));
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

function toAIProviderError(error) {
  if (error instanceof AIProviderError) return error;
  const response = error?.response || error?.cause?.response;
  const payload = response?.data?.error || response?.data || error?.error || {};
  const status = Number(error?.status || error?.statusCode || response?.status || error?.cause?.status || 0) || null;
  const providerCode = redactDiagnostic(payload?.code || payload?.type || error?.providerCode || error?.code || error?.cause?.code || "").slice(0, 100) || null;
  const originalMessage = payload?.message || error?.message || error?.cause?.message || "";
  const text = String(originalMessage).toLowerCase();
  const code = String(providerCode || "").toLowerCase();

  const headers = response?.headers || error?.headers;
  let retryAfterMs = parseRetryAfter(header(headers, "retry-after"));
  const xReset = header(headers, "x-ratelimit-reset");
  let resetMs = null;
  if (xReset) {
    const resetNum = Number(xReset);
    if (Number.isFinite(resetNum)) {
      const epochMs = resetNum < 1e11 ? resetNum * 1000 : resetNum;
      resetMs = Math.max(0, epochMs - Date.now());
    }
  }
  if (retryAfterMs === null && resetMs !== null && resetMs < 600_000) {
    retryAfterMs = resetMs;
  }

  const metadata = payload?.metadata || response?.data?.error?.metadata || {};
  const limitSource = String(metadata?.limit_source || "").toLowerCase();
  const safeDetails = redactDiagnostic(originalMessage);
  const diagnostics = { providerStatus: status, providerCode, safeDetails, retryAfterMs };
  const make = (codeName, message, retryable = false, mappedStatus = status || 502) =>
    new AIProviderError(codeName, message, mappedStatus, error, { ...diagnostics, retryable });

  // 1. Daily Quota Exhaustion (e.g. OpenRouter free-models-per-day, daily limits)
  const isDailyQuota =
    limitSource.includes("daily") ||
    limitSource.includes("free_tier") ||
    /free[-_ ]models?[-_ ]per[-_ ]day|daily[-_ ]quota|requests?[-_ ]per[-_ ]day|daily[-_ ]limit|free[-_ ]tier[-_ ]daily|quota[-_ ]exhausted/i.test(text) ||
    /free[-_ ]models?[-_ ]per[-_ ]day|daily[-_ ]quota|per[-_ ]day|quota[-_ ]exhausted/i.test(code) ||
    (status === 429 && resetMs !== null && resetMs > 600_000);
  if (isDailyQuota) {
    return make(
      "AI_DAILY_QUOTA_EXHAUSTED",
      "The AI provider's free-tier daily request quota has been exhausted. Please wait for the daily reset (midnight UTC) or add credits to the provider account to increase your limit.",
      false,
      429
    );
  }

  // 2. Billing & Credit limits (HTTP 402 or explicit balance/quota exhaustion)
  const isCreditsExhausted =
    status === 402 ||
    /insufficient[_ -]quota|billing[_ -](?:hard[_ -])?limit|quota[_ -]exceeded/i.test(code) ||
    /insufficient (?:credits|quota|funds)|billing (?:limit|hard limit)|quota exceeded|current quota|quota.{0,20}(?:exceeded|limit)|credits exhausted|prompt tokens limit|in_flight_budget/i.test(text);
  if (isCreditsExhausted) {
    return make(
      "AI_CREDITS_EXHAUSTED",
      "The AI provider account has insufficient credits or exceeded token limits for this request. Check provider billing or balance.",
      false,
      402
    );
  }

  // 3. Prompt or Context length exceeded
  const isContextLength =
    /context_length_exceeded|maximum_context_length|prompt_too_large|prompt_too_long/.test(code) ||
    /context length exceeded|maximum context length|prompt is too long|too many tokens|too large for the configured ai prompt budget/.test(text);
  if (isContextLength) {
    return make(
      "AI_CONTEXT_LENGTH_EXCEEDED",
      "This request exceeds the AI model's prompt or context length limit.",
      false,
      400
    );
  }

  // 4. Authentication & Authorization
  if (status === 401 || /invalid_api_key|unauthorized/.test(code)) {
    return make("AI_AUTH_FAILED", "The AI provider rejected this server's credentials.", false, 401);
  }
  if (status === 403) return make("AI_FORBIDDEN", "The AI provider denied this request.", false, 403);
  if (status === 404 || /model_not_found/.test(code)) {
    return make("AI_MODEL_NOT_FOUND", "The configured AI model is unavailable.", false, 404);
  }

  // 5. Genuine transient rate limit (retryable)
  if (status === 429 || (!status && /^(?:rate_limit_exceeded|too_many_requests)$/.test(code))) {
    return make("AI_RATE_LIMITED", "The AI provider is temporarily rate limiting requests. Please try again shortly.", true, 429);
  }

  // 6. Timeouts (retryable)
  if (status === 408 || /timeout|timed out|etimedout/.test(text) || error?.code === "ETIMEDOUT") {
    return make("AI_TIMEOUT", "The AI provider timed out. Please try again shortly.", true, 408);
  }

  // 7. Temporary provider outages & network connection failures (retryable)
  if ([500, 502, 503, 504].includes(status) || /econnreset|enotfound|eai_again|network error/.test(text) || ["ECONNRESET", "ENOTFOUND", "EAI_AGAIN"].includes(error?.code)) {
    return make("AI_PROVIDER_UNAVAILABLE", "The AI provider is temporarily unavailable. Please try again shortly.", true, 503);
  }

  // 8. Other 4xx client errors (non-retryable)
  if (status && status >= 400 && status < 500) {
    return make("AI_INVALID_REQUEST", "The AI provider rejected this request. Check the selected model and generation settings.", false, status);
  }

  return make("AI_PROVIDER_ERROR", "The AI provider could not complete this request.");
}

function getProviderDiagnostics(error) {
  const mapped = error instanceof AIProviderError ? error : toAIProviderError(error);
  return { code: mapped.code, status: mapped.status, providerStatus: mapped.providerStatus, providerCode: mapped.providerCode, safeDetails: mapped.safeDetails };
}

module.exports = { AIProviderError, toAIProviderError, getProviderDiagnostics, parseRetryAfter, redactDiagnostic };
