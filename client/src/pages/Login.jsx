import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowRight,
  FiEye,
  FiEyeOff,
  FiLoader,
  FiLock,
  FiMail,
  FiShield,
  FiTarget,
  FiTrendingUp,
} from "react-icons/fi";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getApiError } from "../services/api";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState({ email: "", password: "" });

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (formError) setFormError("");
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!formData.email.trim() || !formData.password) {
      setFormError("Please enter both your email address and password.");
      return;
    }
    setIsSubmitting(true);
    try {
      await login(formData);
      showToast({ message: "Welcome back. Your workspace is ready.", type: "success" });
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (error) {
      showToast({ message: getApiError(error, "Login failed"), type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="cf-auth-page">
      {/* Brand & Storytelling Panel */}
      <aside className="cf-auth-story">
        <Link to="/" className="cf-wordmark">
          <span className="cf-brand-mark">C</span>
          <span>
            CareerForge<span className="cf-brand-suffix">.ai</span>
          </span>
        </Link>

        <div className="cf-auth-story-body">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            CAREER INTELLIGENCE SYSTEM
          </div>

          <h1>
            Turn career preparation into
            <br />
            <span>a deliberate system.</span>
          </h1>

          <p>
            One unified workspace connecting your verified skills, targeted opportunities, practice
            arenas, and tracked applications.
          </p>

          <div className="cf-auth-benefits">
            <div className="cf-benefit-item">
              <div className="cf-benefit-icon">
                <FiTarget />
              </div>
              <div>
                <strong>Understand Your Evidence</strong>
                <small>Objective readiness scoring grounded in actual profile artifacts.</small>
              </div>
            </div>

            <div className="cf-benefit-item">
              <div className="cf-benefit-icon">
                <FiTrendingUp />
              </div>
              <div>
                <strong>Next Best Action Guidance</strong>
                <small>Prioritized recommendations derived from target role benchmarks.</small>
              </div>
            </div>

            <div className="cf-benefit-item">
              <div className="cf-benefit-icon">
                <FiShield />
              </div>
              <div>
                <strong>Zero Fabrication</strong>
                <small>All intelligence is calculated from verifiable technical data.</small>
              </div>
            </div>
          </div>
        </div>

        <div className="cf-auth-story-footer">
          <span>CAREER OPERATING SYSTEM</span>
          <span>AUTHENTICATION</span>
        </div>

        <div className="cf-auth-grid" aria-hidden="true" />
      </aside>

      {/* Main Authentication Form */}
      <section className="cf-auth-main">
        <Link to="/" className="cf-auth-back">
          <FiArrowLeft />
          <span>Back to CareerForge</span>
        </Link>

        <div className="cf-auth-form-wrap">
          <div className="cf-auth-mobile-brand">
            <Link to="/" className="cf-wordmark">
              <span className="cf-brand-mark">C</span>
              <span>
                CareerForge<span className="cf-brand-suffix">.ai</span>
              </span>
            </Link>
          </div>

          <div className="cf-auth-overline">WELCOME BACK</div>
          <h2>Sign in to your workspace</h2>
          <p className="cf-auth-lede">
            Continue where you left off in your career command center.
          </p>

          <form onSubmit={handleSubmit} className="cf-auth-form" noValidate>
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-400"
              >
                {formError}
              </div>
            )}
            <div className="cf-form-group">
              <label htmlFor="login-email">Email address</label>
              <div className="cf-auth-input">
                <FiMail className="cf-input-icon" />
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@domain.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="cf-form-group">
              <div className="cf-auth-password-label">
                <label htmlFor="login-password">Password</label>
                <Link to="/forgot-password" className="cf-forgot-link">
                  Forgot password
                </Link>
              </div>
              <div className="cf-auth-input">
                <FiLock className="cf-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Enter your account password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
                <button
                  type="button"
                  className="cf-pw-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            <button
              className="cf-auth-submit"
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              <span>{isSubmitting ? "Signing in..." : "Continue to Workspace"}</span>
              {isSubmitting ? <FiLoader className="animate-spin" /> : <FiArrowRight />}
            </button>
          </form>

          <div className="cf-auth-divider">
            <span>or continue with</span>
          </div>

          <GoogleAuthButton />

          <p className="cf-auth-switch">
            New to CareerForge? <Link to="/signup">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
