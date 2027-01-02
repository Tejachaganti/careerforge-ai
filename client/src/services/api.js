import axios from "axios";

export const DEFAULT_API_TIMEOUT_MS = 35000;

export const AUTH_ENTRY_PATHS = Object.freeze([
  "/auth/login",
  "/auth/signup",
  "/auth/google",
  "/auth/google/config",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

export function shouldTriggerSessionLogout(error) {
  if (error?.response?.status !== 401) {
    return false;
  }

  const requestUrl = String(error?.config?.url || "").toLowerCase();
  if (AUTH_ENTRY_PATHS.some((path) => requestUrl.includes(path))) {
    return false;
  }

  return true;
}

const api = axios.create({
  baseURL: (import.meta.env && import.meta.env.VITE_API_URL) || "http://localhost:5000/api",
  timeout: DEFAULT_API_TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (typeof localStorage !== "undefined") {
    const token = localStorage.getItem("careerforge_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (shouldTriggerSessionLogout(error) && typeof localStorage !== "undefined") {
      localStorage.removeItem("careerforge_token");
      localStorage.removeItem("careerforge_user");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("careerforge:logout"));
      }
    }

    return Promise.reject(error);
  },
);

export function classifyApiFailure(error) {
  if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError" || error?.name === "AbortError") {
    return {
      kind: "cancelled",
      label: "Request Cancelled",
      message: "Request was cancelled.",
      retryable: true,
    };
  }

  if (error?.code === "ECONNABORTED") {
    return {
      kind: "frontend_timeout",
      label: "Browser Timeout",
      message: "Browser request timed out before the server responded. The backend may be waking up or stalled—please try again.",
      retryable: true,
    };
  }

  if (!error?.response) {
    return {
      kind: "network_error",
      label: "Network Error",
      message: error?.message || "Unable to reach the server. Check your connection and try again.",
      retryable: true,
    };
  }

  const status = error.response.status;
  const data = error.response.data || {};
  const code = String(data.code || "");
  const serverMessage = data.message || error.message || "Request failed.";

  if (code === "AI_TIMEOUT" || status === 408 || status === 504) {
    return {
      kind: "provider_timeout",
      label: "AI Provider Timeout",
      message: serverMessage,
      retryable: true,
      requestId: data.requestId || null,
    };
  }

  if (code === "AI_RATE_LIMITED" || code === "AI_DAILY_QUOTA_EXHAUSTED" || status === 429) {
    return {
      kind: "provider_rate_limit",
      label: "AI Rate Limit",
      message: serverMessage,
      retryable: code !== "AI_DAILY_QUOTA_EXHAUSTED",
      retryAfterSeconds: data.retryAfterSeconds ?? null,
      requestId: data.requestId || null,
    };
  }

  if (code === "AI_CREDITS_EXHAUSTED" || status === 402) {
    return {
      kind: "provider_credits",
      label: "AI Credits Exhausted",
      message: serverMessage,
      retryable: false,
      requestId: data.requestId || null,
    };
  }

  if (code === "AI_TRUNCATED_RESPONSE") {
    return {
      kind: "provider_truncated",
      label: "AI Response Truncated",
      message: serverMessage,
      retryable: true,
      requestId: data.requestId || null,
    };
  }

  if (code === "AI_CONTENT_REFUSED" || code === "AI_CONTENT_FILTERED") {
    return {
      kind: "provider_policy",
      label: "AI Content Policy",
      message: serverMessage,
      retryable: false,
      requestId: data.requestId || null,
    };
  }

  return {
    kind: "provider_error",
    label: status >= 500 ? "AI Provider Unavailable" : "AI Request Error",
    message: serverMessage,
    retryable: Boolean(data.retryable ?? status >= 500),
    requestId: data.requestId || null,
  };
}

export const getApiError = (error, fallback = "Something went wrong") => {
  const classified = classifyApiFailure(error);
  return classified.message || fallback;
};

export default api;
