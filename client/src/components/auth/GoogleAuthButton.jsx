import { useCallback, useEffect, useRef, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import api, { getApiError } from "../../services/api";

const GIS_SCRIPT_ID = "google-identity-services-client";

let googleScriptLoadPromise = null;
let initializedGoogleApi = null;
let initializedClientId = null;
const credentialHandlers = new Map();
let activeCredentialOwner = null;
let discardNextCredential = false;

function getGoogleIdentityApi() {
  return window.google?.accounts?.id || null;
}

function dispatchGoogleCredential(response) {
  if (discardNextCredential) {
    discardNextCredential = false;
    return;
  }

  const owner = activeCredentialOwner;
  activeCredentialOwner = null;
  if (!owner) return;
  credentialHandlers.get(owner)?.(response);
}

function registerCredentialHandler(owner, callback) {
  credentialHandlers.set(owner, callback);
}

function releaseCredentialHandler(owner, discardPending = true) {
  credentialHandlers.delete(owner);
  if (activeCredentialOwner === owner) {
    activeCredentialOwner = null;
    // GIS does not include an attempt ID in credential responses. Discard one
    // late response before allowing another component to own a credential.
    if (discardPending) discardNextCredential = true;
  }
}

function beginCredentialAttempt(owner) {
  if (discardNextCredential) return false;
  if (activeCredentialOwner && activeCredentialOwner !== owner) return false;
  activeCredentialOwner = owner;
  return true;
}

function endCredentialAttempt(owner) {
  if (activeCredentialOwner === owner) activeCredentialOwner = null;
}

function loadGoogleIdentityServices() {
  const loadedApi = getGoogleIdentityApi();
  if (loadedApi) return Promise.resolve(loadedApi);

  if (googleScriptLoadPromise) {
    return googleScriptLoadPromise.then(() => {
      const currentApi = getGoogleIdentityApi();
      if (currentApi) return currentApi;
      googleScriptLoadPromise = null;
      return loadGoogleIdentityServices();
    });
  }

  let script = document.getElementById(GIS_SCRIPT_ID);
  if (script?.dataset.careerforgeGisState === "failed") {
    script.remove();
    script = null;
  }

  if (!script) {
    script = document.createElement("script");
    script.id = GIS_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.dataset.careerforgeGisState = "loading";
  }

  const scriptElement = script;
  googleScriptLoadPromise = new Promise((resolve, reject) => {
    let settled = false;

    const cleanupListeners = () => {
      scriptElement.removeEventListener("load", onLoad);
      scriptElement.removeEventListener("error", onError);
    };

    const onLoad = () => {
      if (settled) return;
      settled = true;
      cleanupListeners();
      const identityApi = getGoogleIdentityApi();
      if (!identityApi) {
        scriptElement.dataset.careerforgeGisState = "failed";
        reject(new Error("Google Identity Services did not initialize."));
        return;
      }
      scriptElement.dataset.careerforgeGisState = "loaded";
      resolve(identityApi);
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      cleanupListeners();
      scriptElement.dataset.careerforgeGisState = "failed";
      reject(new Error("Google Identity Services failed to load."));
    };

    scriptElement.addEventListener("load", onLoad);
    scriptElement.addEventListener("error", onError);

    if (
      scriptElement.dataset.careerforgeGisState === "loaded" ||
      scriptElement.readyState === "complete" ||
      scriptElement.readyState === "loaded"
    ) {
      onLoad();
      return;
    }

    if (!scriptElement.isConnected) {
      (document.head || document.body).appendChild(scriptElement);
    }
  }).catch((error) => {
    if (scriptElement.dataset.careerforgeGisState === "failed") {
      scriptElement.remove();
    }
    googleScriptLoadPromise = null;
    throw error;
  });

  return googleScriptLoadPromise;
}

function initializeGoogleIdentityServices(clientId, callback, owner) {
  const identityApi = getGoogleIdentityApi();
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

export default function GoogleAuthButton({
  onSuccess,
  onError,
  isConfigured: propConfigured,
  clientId: propClientId,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [initializationState, setInitializationState] = useState("loading_config");
  const [initializationMessage, setInitializationMessage] = useState("");
  const [clientId, setClientId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const gisHiddenRef = useRef(null);
  const mountedRef = useRef(false);
  const credentialOwnerRef = useRef(Symbol("google-auth-button"));

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleCredentialResponse = useCallback(
    async (response) => {
      if (!response || !response.credential) {
        showToast({
          message: "Google sign-in did not return a credential.",
          type: "error",
        });
        return;
      }

      if (!mountedRef.current) return;
      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        const result = await loginWithGoogle(response.credential);
        if (!mountedRef.current) return;
        showToast({
          message: "Welcome back! Google sign-in successful.",
          type: "success",
        });

        if (onSuccess) {
          onSuccess(result);
        } else {
          const destination = location.state?.from?.pathname || "/dashboard";
          navigate(destination, { replace: true });
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const msg = getApiError(
          err,
          "Google authentication failed. Please try again or use email and password."
        );
        setErrorMessage(msg);
        showToast({ message: msg, type: "error" });
        if (onError) onError(err);
      } finally {
        if (mountedRef.current) setIsSubmitting(false);
      }
    },
    [loginWithGoogle, showToast, onSuccess, location.state, navigate, onError]
  );

  useEffect(() => {
    let isMounted = true;
    const owner = credentialOwnerRef.current;

    const failConfiguration = (message) => {
      if (!isMounted) return;
      setClientId(null);
      setInitializationMessage(message);
      setInitializationState("configuration_error");
    };

    const initialize = async () => {
      setErrorMessage(null);
      setInitializationMessage("");

      let resolvedClientId;
      if (typeof propConfigured === "boolean") {
        if (!propConfigured) {
          failConfiguration(
            "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
          );
          return;
        }
        resolvedClientId = String(propClientId || "").trim();
      } else {
        setInitializationState("loading_config");
        try {
          const response = await api.get("/auth/google/config");
          if (!isMounted) return;
          const configData = response?.data?.data || response?.data || {};
          resolvedClientId = String(propClientId || configData.clientId || "").trim();
          if (configData.configured !== true || !resolvedClientId) {
            failConfiguration(
              "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
            );
            return;
          }
        } catch {
          failConfiguration(
            "Google sign-in configuration could not be reached. Check your connection and retry."
          );
          return;
        }
      }

      if (!resolvedClientId) {
        failConfiguration(
          "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
        );
        return;
      }

      if (!isMounted) return;
      setClientId(resolvedClientId);
      setInitializationState("loading_google_script");

      try {
        await loadGoogleIdentityServices();
        if (!isMounted) return;

        const identityApi = initializeGoogleIdentityServices(
          resolvedClientId,
          handleCredentialResponse,
          owner
        );
        if (gisHiddenRef.current) {
          gisHiddenRef.current.replaceChildren();
          identityApi.renderButton(gisHiddenRef.current, {
            theme: "outline",
            size: "large",
            type: "standard",
            text: "continue_with",
            shape: "rectangular",
            logo_alignment: "left",
            width: 320,
          });
        }

        setInitializationState("ready");
      } catch {
        releaseCredentialHandler(owner);
        if (!isMounted) return;
        setInitializationMessage(
          "Google sign-in could not load. Check your connection and retry."
        );
        setInitializationState("script_error");
      }
    };

    void initialize();

    return () => {
      isMounted = false;
      releaseCredentialHandler(owner);
    };
  }, [
    propConfigured,
    propClientId,
    retryCount,
    handleCredentialResponse,
  ]);

  const handleClick = () => {
    if (initializationState !== "ready") return;

    const owner = credentialOwnerRef.current;
    if (!beginCredentialAttempt(owner)) {
      setErrorMessage("Another Google sign-in attempt is in progress. Please try again shortly.");
      return;
    }
    setErrorMessage(null);

    const identityApi = getGoogleIdentityApi();
    if (!identityApi) {
      releaseCredentialHandler(owner, false);
      setInitializationMessage(
        "Google sign-in could not load. Check your connection and retry."
      );
      setInitializationState("script_error");
      return;
    }

    try {
      identityApi.prompt((notification) => {
        if (notification.isDismissedMoment?.()) {
          endCredentialAttempt(owner);
          return;
        }
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          const innerButton = gisHiddenRef.current?.querySelector("div[role=button]");
          innerButton?.click();
        }
      });

    } catch {
      releaseCredentialHandler(owner, false);
      setInitializationMessage(
        "Google sign-in could not load. Check your connection and retry."
      );
      setInitializationState("script_error");
    }
  };

  const isReady = initializationState === "ready" && Boolean(clientId);
  const loadingMessage =
    initializationState === "loading_config"
      ? "Checking Google sign-in availability…"
      : initializationState === "loading_google_script"
        ? "Loading Google sign-in…"
        : "";

  return (
    <div className="cf-google-auth-wrap" data-testid="google-auth-wrap">
      <div
        ref={gisHiddenRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          opacity: 0.0001,
          pointerEvents: "none",
          zIndex: -1,
          width: 0,
          height: 0,
          overflow: "hidden",
        }}
      />

      <button
        type="button"
        className="cf-google-auth"
        data-testid="google-auth-button"
        onClick={handleClick}
        disabled={isSubmitting || !isReady}
        aria-label="Continue with Google"
      >
        <FcGoogle aria-hidden="true" />
        <span>{isSubmitting ? "Signing in with Google..." : "Continue with Google"}</span>
      </button>

      {loadingMessage && (
        <p className="cf-google-config-note" role="status" data-testid="google-auth-status">
          {loadingMessage}
        </p>
      )}

      {initializationState === "configuration_error" && (
        <p
          className="cf-google-config-note"
          role="alert"
          data-testid="google-config-note"
        >
          {initializationMessage}
        </p>
      )}

      {initializationState === "script_error" && (
        <p
          className="cf-google-config-note is-error"
          role="alert"
          data-testid="google-script-note"
        >
          {initializationMessage}
        </p>
      )}

      {(initializationState === "configuration_error" ||
        initializationState === "script_error") && (
        <button
          type="button"
          className="cf-google-auth-retry"
          data-testid="google-auth-retry"
          onClick={() => setRetryCount((count) => count + 1)}
        >
          Retry Google sign-in
        </button>
      )}

      {errorMessage && (
        <p
          className="cf-google-config-note is-error"
          role="alert"
          data-testid="google-error-note"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
