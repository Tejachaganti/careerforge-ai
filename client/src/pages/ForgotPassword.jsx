import { useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../context/ToastContext";
import authService from "../services/auth.service";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const { showToast } = useToast();

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      showToast({
        message: "Please enter your email.",
        type: "error",
      });
      return;
    }

    try {
      setLoading(true);

      const result = await authService.forgotPassword(email);
      showToast({
        message: result.message,
        type: "success",
      });

      setEmail("");
    } catch (error) {
      showToast({
        message: error.message || "Something went wrong.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-simple">
      <div className="auth-simple-card">
        <Link to="/" className="auth-simple-brand"><span className="lp-brand-mark">C</span> careerforge<span className="lp-brand-ai">.ai</span></Link>
        <p className="lp-section-kicker">ACCOUNT RECOVERY</p>
        <h1 className="text-3xl font-black text-white">
          Forgot Password
        </h1>

        <input
          type="email"
          value={email}
          disabled={loading}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-6 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-gray-400 disabled:opacity-50"
          placeholder="Enter your email"
        />

        <button
          type="button"
          onClick={handleForgotPassword}
          disabled={loading}
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3 font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Sending..." : "Send Reset Link"}
        </button>

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="text-blue-400 hover:text-blue-300"
          >
            Back to Login
          </Link>
        </div>
      </div>
    </main>
  );
}

export default ForgotPassword;
