import { useCallback, useEffect, useRef, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import api, { getApiError } from "../../services/api";

const GIS_SCRIPT_ID = "google-identity-services-client";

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

  const [configured, setConfigured] = useState(
    typeof propConfigured === "boolean" ? propConfigured : null
  );
  const [clientId, setClientId] = useState(propClientId || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfigNote, setShowConfigNote] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const gisHiddenRef = useRef(null);

  const effectiveConfigured =
    typeof propConfigured === "boolean" ? propConfigured : configured;
  const effectiveClientId = propClientId || clientId;

  // 1. Fetch Google Auth configuration from backend
  useEffect(() => {
    if (typeof propConfigured === "boolean") return;

    let isMounted = true;
    const fetchConfig = async () => {
      try {
        const { data } = await api.get("/auth/google/config");
        if (!isMounted) return;
        const configData = data?.data || data || {};
        setConfigured(Boolean(configData.configured && configData.clientId));
        setClientId(configData.clientId || null);
      } catch {
        if (!isMounted) return;
        setConfigured(false);
        setClientId(null);
      }
    };

    fetchConfig();
    return () => {
      isMounted = false;
    };
  }, [propConfigured]);

  // 2. Handle verified credential callback
  const handleCredentialResponse = useCallback(
    async (response) => {
      if (!response || !response.credential) {
        showToast({
          message: "Google sign-in did not return a credential.",
          type: "error",
        });
        return;
      }

      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        const result = await loginWithGoogle(response.credential);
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
        const msg = getApiError(
          err,
          "Google authentication failed. Please try again or use email and password."
        );
        setErrorMessage(msg);
        showToast({ message: msg, type: "error" });
        if (onError) onError(err);
      } finally {
        setIsSubmitting(false);
      }
    },
    [loginWithGoogle, showToast, onSuccess, location.state, navigate, onError]
  );

  // 3. Load GIS Script & Initialize when configured
  useEffect(() => {
    if (!effectiveConfigured || !effectiveClientId) return;

    let isMounted = true;

    const initializeGis = () => {
      if (!window.google?.accounts?.id) return;

      try {
        window.google.accounts.id.initialize({
          client_id: effectiveClientId,
          callback: handleCredentialResponse,
          cancel_on_tap_outside: true,
          auto_select: false,
        });

        if (gisHiddenRef.current) {
          window.google.accounts.id.renderButton(gisHiddenRef.current, {
            theme: "outline",
            size: "large",
            type: "standard",
            text: "continue_with",
            shape: "rectangular",
            logo_alignment: "left",
            width: 320,
          });
        }
      } catch (err) {
        console.warn("GIS initialization warning:", err);
      }
    };

    if (window.google?.accounts?.id) {
      initializeGis();
      return;
    }

    let script = document.getElementById(GIS_SCRIPT_ID);
    if (!script) {
      script = document.createElement("script");
      script.id = GIS_SCRIPT_ID;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (isMounted) initializeGis();
      };
      script.onerror = () => {
        if (isMounted) {
          console.warn("Failed to load Google Identity Services script.");
        }
      };
      document.body.appendChild(script);
    } else {
      script.addEventListener("load", initializeGis);
      return () => {
        script.removeEventListener("load", initializeGis);
      };
    }

    return () => {
      isMounted = false;
    };
  }, [effectiveConfigured, effectiveClientId, handleCredentialResponse]);

  // 4. Button click handler
  const handleClick = () => {
    if (!effectiveConfigured) {
      setShowConfigNote(true);
      return;
    }

    if (window.google?.accounts?.id) {
      // Trigger prompt
      window.google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          const innerBtn = gisHiddenRef.current?.querySelector("div[role=button]");
          if (innerBtn) {
            innerBtn.click();
          }
        }
      });

      // Also trigger inner rendered button directly
      const innerBtn = gisHiddenRef.current?.querySelector("div[role=button]");
      if (innerBtn) {
        innerBtn.click();
      }
    } else {
      setShowConfigNote(true);
    }
  };

  return (
    <div className="cf-google-auth-wrap" data-testid="google-auth-wrap">
      {/* Hidden GIS container for Google Identity Services renderer */}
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
        disabled={isSubmitting}
        aria-label="Continue with Google"
      >
        <FcGoogle aria-hidden="true" />
        <span>{isSubmitting ? "Signing in with Google..." : "Continue with Google"}</span>
      </button>

      {showConfigNote && (
        <p
          className="cf-google-config-note"
          role="status"
          data-testid="google-config-note"
        >
          Google sign-in is not configured for this environment. Use your email and password, or contact your administrator.
        </p>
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
