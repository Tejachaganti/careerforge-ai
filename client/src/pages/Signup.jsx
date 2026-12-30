import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiEye,
  FiEyeOff,
  FiLoader,
  FiLock,
  FiMail,
  FiShield,
  FiTarget,
  FiUser,
} from "react-icons/fi";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getApiError } from "../services/api";

export default function Signup() {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const { showToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (formError) setFormError("");
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (formData.name.trim().length < 2) {
      setFormError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!formData.email.trim()) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (formData.password.length < 6) {
      setFormError("Password must be at least 6 characters long.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await signup({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });
      showToast({ message: "Account created successfully. Please sign in.", type: "success" });
      navigate("/login");
    } catch (error) {
      showToast({ message: getApiError(error, "Signup failed"), type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordChecks = [
    { label: "At least 6 characters", valid: formData.password.length >= 6 },
    {
      label: "Passwords match",
      valid:
        formData.confirmPassword.length > 0 &&
        formData.password === formData.confirmPassword,
    },
  ];

  return (
    <main className="cf-auth-page">
      {/* Brand & Storytelling Panel */}
      <aside className="cf-auth-story cf-auth-story-signup">
        <Link to="/" className="cf-wordmark">
          <span className="cf-brand-mark">C</span>
          <span>
            CareerForge<span className="cf-brand-suffix">.ai</span>
          </span>
        </Link>

        <div className="cf-auth-story-body">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            CREATE YOUR ACCOUNT
          </div>

          <h1>
            Start with an objective view
            <br />
            <span>of your trajectory.</span>
          </h1>

          <p>
            Build stronger career evidence, develop practical skills, and prepare for your next role
            with one connected workspace.
          </p>

          <div className="cf-auth-benefits">
            <div className="cf-benefit-item">
              <div className="cf-benefit-icon">
                <FiTarget />
              </div>
              <div>
                <strong>Evidence Graph Engine</strong>
                <small>Connect your GitHub, portfolio, and resume to discover real gaps.</small>
              </div>
            </div>

            <div className="cf-benefit-item">
              <div className="cf-benefit-icon">
                <FiCheck />
              </div>
              <div>
                <strong>Structured Learning Paths</strong>
                <small>Technical lessons with practice questions and progress tracking.</small>
              </div>
            </div>

            <div className="cf-benefit-item">
              <div className="cf-benefit-icon">
                <FiShield />
              </div>
              <div>
                <strong>Universal Copilot Assistant</strong>
                <small>Evidence-grounded guidance that shows its sources and limitations.</small>
              </div>
            </div>
          </div>
        </div>

        <div className="cf-auth-story-footer">
          <span>CAREER OPERATING SYSTEM</span>
          <span>REGISTRATION</span>
        </div>

        <div className="cf-auth-grid" aria-hidden="true" />
      </aside>

      {/* Registration Form */}
      <section className="cf-auth-main">
        <Link to="/" className="cf-auth-back">
          <FiArrowLeft />
          <span>Back to CareerForge</span>
        </Link>

        <div className="cf-auth-form-wrap cf-signup-form-wrap">
          <div className="cf-auth-mobile-brand">
            <Link to="/" className="cf-wordmark">
              <span className="cf-brand-mark">C</span>
              <span>
                CareerForge<span className="cf-brand-suffix">.ai</span>
              </span>
            </Link>
          </div>

          <div className="cf-auth-overline">GET STARTED</div>
          <h2>Create your workspace</h2>
          <p className="cf-auth-lede">
            Set up your profile to start calculating your Career Readiness Index.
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
              <label htmlFor="signup-name">Full name</label>
              <div className="cf-auth-input">
                <FiUser className="cf-input-icon" />
                <input
                  id="signup-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  minLength={2}
                />
              </div>
            </div>

            <div className="cf-form-group">
              <label htmlFor="signup-email">Email address</label>
              <div className="cf-auth-input">
                <FiMail className="cf-input-icon" />
                <input
                  id="signup-email"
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
              <label htmlFor="signup-password">Password</label>
              <div className="cf-auth-input">
                <FiLock className="cf-input-icon" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
                  placeholder="Create a strong password (6+ chars)"
                  value={formData.password}
                  onChange={handleChange}
                  minLength={6}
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

            <div className="cf-form-group">
              <label htmlFor="signup-confirm">Confirm password</label>
              <div className="cf-auth-input">
                <FiLock className="cf-input-icon" />
                <input
                  id="signup-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                />
                <button
                  type="button"
                  className="cf-pw-toggle"
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                >
                  {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            <div className="cf-password-checks" aria-live="polite">
              {passwordChecks.map((check) => (
                <span key={check.label} className={check.valid ? "is-valid" : ""}>
                  {check.valid ? <FiCheck /> : <i />}
                  {check.label}
                </span>
              ))}
            </div>

            {formData.confirmPassword &&
              formData.confirmPassword !== formData.password && (
                <span className="cf-password-error" role="status">
                  Passwords do not match yet.
                </span>
              )}

            <button
              className="cf-auth-submit"
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              <span>{isSubmitting ? "Creating workspace..." : "Create Account"}</span>
              {isSubmitting ? <FiLoader className="animate-spin" /> : <FiArrowRight />}
            </button>
          </form>

          <div className="cf-auth-divider">
            <span>or register with</span>
          </div>

          <GoogleAuthButton />

          <p className="cf-auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
