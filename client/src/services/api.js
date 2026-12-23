import axios from "axios"

const SHARED_READ_CACHE_TTL_MS = {
  "/profile": 15_000,
  "/navigation/preferences": 30_000,
  "/notifications/unread-count": 10_000,
}

const inFlightGetRequests = new Map()
const sharedReadCache = new Map()

function getAuthCacheScope() {
  if (typeof localStorage === "undefined") return "anon"
  const token = localStorage.getItem("careerforge_token") || ""
  return token ? token.slice(-16) : "anon"
}

function normalizeCachePath(url) {
  const raw = String(url || "").split("?")[0]
  return raw.startsWith("/") ? raw : `/${raw}`
}

function serializeParams(params) {
  if (!params || typeof params !== "object") return ""
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
  return entries.length ? JSON.stringify(entries) : ""
}

function getRequestCacheKey(url, config) {
  const scope = getAuthCacheScope()
  const path = normalizeCachePath(url)
  const query = String(url || "").includes("?") ? String(url).slice(String(url).indexOf("?")) : ""
  const paramsKey = serializeParams(config?.params)
  return `${scope}::${path}${query}::${paramsKey}`
}

function getSharedCacheTtl(url, config) {
  if (config?.cache === false) return 0
  const isVitest = typeof import.meta !== "undefined" && import.meta.env?.MODE === "test"
  if (isVitest && !config?.useCache) return 0
  if (typeof config?.cacheTtlMs === "number") return config.cacheTtlMs
  return SHARED_READ_CACHE_TTL_MS[normalizeCachePath(url)] || 0
}

export function clearApiCache(pathPrefix = "") {
  if (!pathPrefix) {
    inFlightGetRequests.clear()
    sharedReadCache.clear()
    return
  }
  const normalizedPrefix = normalizeCachePath(pathPrefix)
  for (const key of sharedReadCache.keys()) {
    const [, cachedPath = ""] = key.split("::")
    if (cachedPath.startsWith(normalizedPrefix)) {
      sharedReadCache.delete(key)
    }
  }
  for (const key of inFlightGetRequests.keys()) {
    const [, cachedPath = ""] = key.split("::")
    if (cachedPath.startsWith(normalizedPrefix)) {
      inFlightGetRequests.delete(key)
    }
  }
}

function invalidateCacheForMutation(url) {
  const normalized = normalizeCachePath(url)
  if (normalized.startsWith("/profile")) clearApiCache("/profile")
  if (normalized.startsWith("/navigation")) clearApiCache("/navigation")
  if (normalized.startsWith("/notifications")) clearApiCache("/notifications")
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
})

api.interceptors.request.use((config) => {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("careerforge_token") : null

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => {
    const method = String(response?.config?.method || "get").toUpperCase()
    if (method !== "GET" && method !== "HEAD") {
      invalidateCacheForMutation(response?.config?.url)
    }
    return response
  },
  (error) => {
    if (error.response?.status === 401) {
      clearApiCache()
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem("careerforge_token")
        localStorage.removeItem("careerforge_user")
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("careerforge:logout"))
      }
    }

    return Promise.reject(error)
  },
)

const rawGet = api.get.bind(api)

api.get = function deduplicatedGet(url, config = {}) {
  const canDedupe = !config?.signal && config?.dedupe !== false && (!config?.responseType || config.responseType === "json")
  if (!canDedupe) {
    return rawGet(url, config)
  }

  const key = getRequestCacheKey(url, config)
  const ttlMs = getSharedCacheTtl(url, config)

  if (ttlMs > 0) {
    const cached = sharedReadCache.get(key)
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.response)
    }
    if (cached) {
      sharedReadCache.delete(key)
    }
  }

  if (inFlightGetRequests.has(key)) {
    return inFlightGetRequests.get(key)
  }

  const requestPromise = rawGet(url, config)
    .then((response) => {
      if (ttlMs > 0) {
        sharedReadCache.set(key, {
          response,
          expiresAt: Date.now() + ttlMs,
        })
      }
      return response
    })
    .finally(() => {
      inFlightGetRequests.delete(key)
    })

  inFlightGetRequests.set(key, requestPromise)
  return requestPromise
}

if (typeof window !== "undefined") {
  window.addEventListener("careerforge:logout", () => clearApiCache())
  window.addEventListener("careerforge:nav-updated", () => clearApiCache("/navigation"))
  window.addEventListener("careerforge:notifications-updated", () => clearApiCache("/notifications"))
  window.addEventListener("careerforge:profile-updated", () => clearApiCache("/profile"))
}

export const getApiError = (error, fallback = "Something went wrong") =>
  error.response?.data?.message || error.message || fallback

export default api
