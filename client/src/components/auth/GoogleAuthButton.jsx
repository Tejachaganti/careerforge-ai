import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getApiError } from "../../services/api";
import {
  clampGisButtonWidth,
  clearGoogleAuthConfigCache,
  initializeGoogleIdentityClient,
  prepareGoogleAuth,
  releaseCredentialHandler,
} from "../../services/googleIdentity";

export const GOOGLE_DISCLOSURE_TEXT =
  "Continue with Google. CareerForge AI receives your name, email address and profile picture to create or access your account.";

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

  const [initState, setInitState] = useState("loading");
  const [statusMessage, setStatusMessage] = useState("Loading Google sign-in…");
  const [initError, setInitError] = useState("");
  const [clientId, setClientId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const containerRef = useRef(null);
  const gisSlotRef = useRef(null);
  const identityApiRef = useRef(null);
  const renderedWidthRef = useRef(0);
  const mountedRef = useRef(false);
  const submittingRef = useRef(false);
  const credentialOwnerRef = useRef(Symbol("google-auth-button"));

  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const locationRef = useRef(location);
  const navigateRef = useRef(navigate);
  const loginWithGoogleRef = useRef(loginWithGoogle);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
    locationRef.current = location;
    navigateRef.current = navigate;
    loginWithGoogleRef.current = loginWithGoogle;
    showToastRef.current = showToast;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleCredentialResponse = useCallback(async (response) => {
    if (submittingRef.current) return;

    if (!response || !response.credential) {
      showToastRef.current({
        message: "Google sign-in did not return a credential.",
        type: "error",
      });
      return;
    }

    if (!mountedRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await loginWithGoogleRef.current(response.credential);
      if (!mountedRef.current) return;
      showToastRef.current({
        message: "Welcome back! Google sign-in successful.",
        type: "success",
      });

      if (onSuccessRef.current) {
        onSuccessRef.current(result);
      } else {
        const destination = locationRef.current?.state?.from?.pathname || "/dashboard";
        navigateRef.current(destination, { replace: true });
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const msg = getApiError(
        err,
        "Google authentication failed. Please try again or use email and password."
      );
      setErrorMessage(msg);
      showToastRef.current({ message: msg, type: "error" });
      if (onErrorRef.current) onErrorRef.current(err);
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
    }
  }, []);

  const renderOfficialButton = useCallback((identityApi, widthPx) => {
    const slot = gisSlotRef.current;
    if (!identityApi || !slot) return;
    const clampedWidth = clampGisButtonWidth(widthPx);
    if (renderedWidthRef.current === clampedWidth && slot.childElementCount > 0) {
      return;
    }
    renderedWidthRef.current = clampedWidth;
    slot.replaceChildren();
    identityApi.renderButton(slot, {
      theme: "outline",
      size: "large",
      type: "standard",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "left",
      width: clampedWidth,
    });
  }, []);

  useEffect(() => {
    let isMounted = true;
    const owner = credentialOwnerRef.current;
    let slowNoticeTimer = null;

    const runInit = async () => {
      await Promise.resolve();
      if (!isMounted) return;

      setInitState("loading");
      setStatusMessage("Loading Google sign-in…");
      setInitError("");
      setErrorMessage(null);
      renderedWidthRef.current = 0;

      slowNoticeTimer = setTimeout(() => {
        if (isMounted) {
          setStatusMessage(
            "Connecting to authentication server (this may take a few seconds)…"
          );
        }
      }, 2500);

      try {
        const prepared = await prepareGoogleAuth({
          propConfigured,
          propClientId,
          forceRefresh: retryCount > 0,
        });

        if (!isMounted) return;
        clearTimeout(slowNoticeTimer);

        if (!prepared.configured || !prepared.clientId) {
          setClientId(null);
          identityApiRef.current = null;
          setInitError(
            "Google sign-in is not configured for this environment. Use your email and password, or contact your administrator."
          );
          setInitState("configuration_error");
          return;
        }

        const identityApi = initializeGoogleIdentityClient(
          prepared.clientId,
          handleCredentialResponse,
          owner
        );
        identityApiRef.current = identityApi;
        setClientId(prepared.clientId);
        setInitState("ready");
        setStatusMessage("");

        const containerWidth = containerRef.current?.getBoundingClientRect?.().width;
        renderOfficialButton(identityApi, containerWidth);
      } catch (err) {
        if (!isMounted) return;
        clearTimeout(slowNoticeTimer);
        releaseCredentialHandler(owner);
        identityApiRef.current = null;
        setClientId(null);

        if (err?.phase === "config") {
          const msg = getApiError(
            err,
            "Google sign-in configuration could not be reached. Check your connection and retry."
          );
          setInitError(msg);
          setInitState("configuration_error");
        } else {
          setInitError(
            err?.message || "Google sign-in could not load. Check your connection and retry."
          );
          setInitState("script_error");
        }
      }
    };

    void runInit();

    return () => {
      isMounted = false;
      if (slowNoticeTimer) clearTimeout(slowNoticeTimer);
      releaseCredentialHandler(owner);
    };
  }, [propConfigured, propClientId, retryCount, handleCredentialResponse, renderOfficialButton]);

  useEffect(() => {
    if (initState !== "ready" || !identityApiRef.current || !containerRef.current) {
      return undefined;
    }

    const element = containerRef.current;
    renderOfficialButton(
      identityApiRef.current,
      element.getBoundingClientRect?.().width
    );

    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver((entries) => {
      const width = entries?.[0]?.contentRect?.width;
      if (width && identityApiRef.current) {
        renderOfficialButton(identityApiRef.current, width);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [initState, clientId, renderOfficialButton]);

  const handleRetry = () => {
    clearGoogleAuthConfigCache();
    setRetryCount((count) => count + 1);
  };

  return (
    <div ref={containerRef} className="space-y-2.5" data-testid="google-auth-wrap">
      {initState === "loading" && (
        <div
          className="flex h-11 w-full items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-medium text-slate-200 animate-pulse"
          role="status"
          aria-live="polite"
          data-testid="google-auth-status"
        >
          {statusMessage}
        </div>
      )}

      <div
        className={initState === "ready" ? "relative flex flex-col items-center" : "hidden"}
        aria-busy={isSubmitting}
        data-testid="google-auth-button"
      >
        <div
          ref={gisSlotRef}
          className={`flex min-h-[44px] w-full items-center justify-center transition ${
            isSubmitting ? "pointer-events-none opacity-55" : ""
          }`}
        />
        {isSubmitting && (
          <p
            className="mt-1.5 text-center text-xs font-medium text-blue-200"
            role="status"
            aria-live="polite"
          >
            Signing in with Google…
          </p>
        )}
      </div>

      {initState === "configuration_error" && (
        <p
          className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          role="alert"
          data-testid="google-config-note"
        >
          {initError}
        </p>
      )}

      {initState === "script_error" && (
        <p
          className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          role="alert"
          data-testid="google-script-note"
        >
          {initError}
        </p>
      )}

      {(initState === "configuration_error" || initState === "script_error") && (
        <button
          type="button"
          data-testid="google-auth-retry"
          onClick={handleRetry}
          className="w-full text-center text-xs font-medium text-blue-300 underline-offset-2 hover:text-blue-200 hover:underline cursor-pointer"
        >
          Retry Google sign-in
        </button>
      )}

      {errorMessage && (
        <p
          className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          role="alert"
          data-testid="google-error-note"
        >
          {errorMessage}
        </p>
      )}

      <p
        className="text-center text-[11px] leading-relaxed text-slate-400"
        data-testid="google-auth-disclosure"
      >
        {GOOGLE_DISCLOSURE_TEXT}
      </p>
    </div>
  );
}
