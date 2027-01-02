import api from "./api.js";

export const GIS_SCRIPT_ID = "google-identity-services-client";
export const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
export const DEFAULT_GIS_SCRIPT_TIMEOUT_MS = 10000;
export const DEFAULT_CONFIG_TIMEOUT_MS = 25000;
export const DEFAULT_CONFIG_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedConfig = null;
let inFlightConfigPromise = null;
let googleScriptLoadPromise = null;
let initializedGoogleApi = null;
let initializedClientId = null;

const credentialHandlers = new Map();
let activeCredentialOwner = null;

export function getGoogleIdentityApi(win = globalThis.window) {
  return win?.google?.accounts?.id || null;
}

export function clampGisButtonWidth(rawWidth) {
  const parsed = Number(rawWidth);
  if (!Number.isFinite(parsed) || parsed <= 0) return 320;
  return Math.max(200, Math.min(400, Math.floor(parsed)));
}

export function dispatchGoogleCredential(response) {
  const handler = activeCredentialOwner
    ? credentialHandlers.get(activeCredentialOwner)
    : Array.from(credentialHandlers.values())[0];

  activeCredentialOwner = null;
  if (typeof handler === "function") {
    handler(response);
  }
}

export function registerCredentialHandler(owner, callback) {
  credentialHandlers.set(owner, callback);
  activeCredentialOwner = owner;
}

export function releaseCredentialHandler(owner) {
  credentialHandlers.delete(owner);
  if (activeCredentialOwner === owner) {
    activeCredentialOwner = null;
  }
}

export function clearGoogleAuthConfigCache() {
  cachedConfig = null;
  inFlightConfigPromise = null;
}

export function resetGoogleIdentityStateForTests() {
  cachedConfig = null;
  inFlightConfigPromise = null;
  googleScriptLoadPromise = null;
  initializedGoogleApi = null;
  initializedClientId = null;
  credentialHandlers.clear();
  activeCredentialOwner = null;
}

export async function getGoogleAuthConfig({
  fetcher,
  forceRefresh = false,
  timeoutMs = DEFAULT_CONFIG_TIMEOUT_MS,
  cacheTtlMs = DEFAULT_CONFIG_CACHE_TTL_MS,
} = {}) {
  if (
    !forceRefresh &&
    cachedConfig &&
    Date.now() - cachedConfig.cachedAt < cacheTtlMs
  ) {
    return cachedConfig.value;
  }

  if (!forceRefresh && inFlightConfigPromise) {
    return inFlightConfigPromise;
  }

  const runFetch =
    fetcher ||
    (() => api.get("/auth/google/config", { timeout: timeoutMs }));

  inFlightConfigPromise = Promise.resolve()
    .then(() => runFetch({ timeout: timeoutMs }))
    .then((response) => {
      const payload = response?.data?.data || response?.data || response || {};
      const clientId = String(payload.clientId || "").trim() || null;
      const value = {
        configured: Boolean(payload.configured === true && clientId),
        clientId,
      };
      if (value.configured) {
        cachedConfig = { value, cachedAt: Date.now() };
      }
      return value;
    })
    .finally(() => {
      inFlightConfigPromise = null;
    });

  return inFlightConfigPromise;
}

export function loadGoogleIdentityServices({
  timeoutMs = DEFAULT_GIS_SCRIPT_TIMEOUT_MS,
  doc = globalThis.document,
  win = globalThis.window,
} = {}) {
  const loadedApi = getGoogleIdentityApi(win);
  if (loadedApi) return Promise.resolve(loadedApi);

  if (googleScriptLoadPromise) {
    return googleScriptLoadPromise.then(() => {
      const currentApi = getGoogleIdentityApi(win);
      if (currentApi) return currentApi;
      googleScriptLoadPromise = null;
      return loadGoogleIdentityServices({ timeoutMs, doc, win });
    });
  }

  if (!doc) {
    return Promise.reject(new Error("Document is unavailable to load Google Sign-In."));
  }

  let script = doc.getElementById(GIS_SCRIPT_ID);
  if (script?.dataset?.careerforgeGisState === "failed") {
    script.remove();
    script = null;
  }

  if (!script) {
    script = doc.createElement("script");
    script.id = GIS_SCRIPT_ID;
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    if (!script.dataset) {
      script.dataset = {};
    }
    script.dataset.careerforgeGisState = "loading";
  }

  const scriptElement = script;

  googleScriptLoadPromise = new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId = null;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      scriptElement.removeEventListener("load", onLoad);
      scriptElement.removeEventListener("error", onError);
    };

    const fail = (message) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (scriptElement.dataset) {
        scriptElement.dataset.careerforgeGisState = "failed";
      }
      if (typeof scriptElement.remove === "function") {
        scriptElement.remove();
      }
      reject(new Error(message));
    };

    const onLoad = () => {
      if (settled) return;
      const identityApi = getGoogleIdentityApi(win);
      if (!identityApi) {
        fail("Google Identity Services did not initialize.");
        return;
      }
      settled = true;
      cleanup();
      if (scriptElement.dataset) {
        scriptElement.dataset.careerforgeGisState = "loaded";
      }
      resolve(identityApi);
    };

    const onError = () => {
      fail("Google Identity Services failed to load.");
    };

    scriptElement.addEventListener("load", onLoad);
    scriptElement.addEventListener("error", onError);

    if (
      scriptElement.dataset?.careerforgeGisState === "loaded" ||
      scriptElement.readyState === "complete" ||
      scriptElement.readyState === "loaded"
    ) {
      onLoad();
      return;
    }

    if (timeoutMs > 0) {
      timeoutId = setTimeout(() => {
        fail("Google sign-in timed out while loading. Please retry.");
      }, timeoutMs);
    }

    if (!scriptElement.isConnected) {
      const target = doc.head || doc.body;
      target?.appendChild?.(scriptElement);
    }
  }).catch((error) => {
    googleScriptLoadPromise = null;
    throw error;
  });

  return googleScriptLoadPromise;
}

export function initializeGoogleIdentityClient(clientId, callback, owner, win = globalThis.window) {
  const identityApi = getGoogleIdentityApi(win);
  if (!identityApi) {
    throw new Error("Google Identity Services is not available.");
  }

  registerCredentialHandler(owner, callback);

  if (initializedGoogleApi !== identityApi || initializedClientId !== clientId) {
    identityApi.initialize({
      client_id: clientId,
      callback: dispatchGoogleCredential,
      cancel_on_tap_outside: true,
      auto_select: false,
    });
    initializedGoogleApi = identityApi;
    initializedClientId = clientId;
  }

  return identityApi;
}

/**
 * Concurrently fetches backend OAuth config and loads the Google Identity Services script.
 */
export async function prepareGoogleAuth({
  propConfigured,
  propClientId,
  fetchConfig,
  forceRefresh = false,
  scriptTimeoutMs = DEFAULT_GIS_SCRIPT_TIMEOUT_MS,
  configTimeoutMs = DEFAULT_CONFIG_TIMEOUT_MS,
  doc = globalThis.document,
  win = globalThis.window,
} = {}) {
  if (propConfigured === false) {
    return { configured: false, clientId: null, identityApi: null };
  }

  const configPromise =
    typeof propConfigured === "boolean"
      ? Promise.resolve({
          configured: propConfigured && Boolean(String(propClientId || "").trim()),
          clientId: String(propClientId || "").trim() || null,
        })
      : getGoogleAuthConfig({
          fetcher: fetchConfig,
          forceRefresh,
          timeoutMs: configTimeoutMs,
        }).catch((err) => {
          const tagged = err instanceof Error ? err : new Error(String(err || "Config error"));
          tagged.phase = "config";
          throw tagged;
        });

  const scriptPromise = loadGoogleIdentityServices({
    timeoutMs: scriptTimeoutMs,
    doc,
    win,
  }).catch((err) => {
    const tagged = err instanceof Error ? err : new Error(String(err || "Script error"));
    tagged.phase = "script";
    throw tagged;
  });

  const [config, identityApi] = await Promise.all([configPromise, scriptPromise]);

  if (!config.configured || !config.clientId) {
    return { configured: false, clientId: null, identityApi: null };
  }

  return {
    configured: true,
    clientId: config.clientId,
    identityApi,
  };
}
