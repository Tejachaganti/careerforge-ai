import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "../context/ToastContext";
import authService from "../services/auth.service";

function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const getStrength = (pwd) => {
    let score = 0;

    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 2) return "Weak";
    if (score <= 4) return "Medium";
    return "Strong";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!password || !confirmPassword) {
      return showToast({
        message: "All fields are required.",
        type: "error",
      });
    }

    if (password.length < 6) {
      return showToast({
        message: "Password must be at least 6 characters.",
        type: "error",
      });
    }

    if (password !== confirmPassword) {
      return showToast({
        message: "Passwords do not match.",
        type: "error",
      });
    }

    try {
  setLoading(true);

  const result = await authService.resetPassword(
    token,
    password
  );

  showToast({
    message: result.message,
    type: "success",
  });

  setTimeout(() => {
    navigate("/login");
  }, 1500);

} catch (error) {
  showToast({
    message:
      error.message || "Failed to reset password.",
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
        <p className="lp-section-kicker">SECURE ACCOUNT RECOVERY</p>

        <h1 className="text-3xl font-black text-white">
          Reset Password
        </h1>

        <p className="mt-2 text-sm text-gray-300">
          Enter your new password below.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">

          <div>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="New Password"
              value={password}
              disabled={loading}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-gray-400"
            />

            {password && (
              <p className="mt-2 text-sm text-blue-300">
                Strength: {getStrength(password)}
              </p>
            )}
          </div>

          <div>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Confirm Password"
              value={confirmPassword}
              disabled={loading}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-gray-400"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={() => setShowPassword(!showPassword)}
            />
            Show Password
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3 font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Updating..." : "Reset Password"}
          </button>

          <div className="text-center">
            <Link
              to="/login"
              className="text-blue-400 hover:text-blue-300"
            >
              Back to Login
            </Link>
          </div>

        </form>
      </div>
    </main>
  );
}

export default ResetPassword;
