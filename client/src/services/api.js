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

export const getApiError = (error, fallback = "Something went wrong") => {
  if (error?.code === "ECONNABORTED") {
    return "Request timed out. The server may be waking up—please try again.";
  }
  return error?.response?.data?.message || error?.message || fallback;
};

export default api;
