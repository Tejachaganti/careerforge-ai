import { useState } from "react";
import { FiX, FiZap, FiSearch, FiLoader } from "react-icons/fi";
import questionBankService from "../../../services/questionBank.service";

const QUICK_SUGGESTIONS = [
  "Golang Backend Developer",
  "iOS / Swift Engineer",
  "Cybersecurity Analyst",
  "Salesforce Developer",
  "Embedded C++ Engineer",
  "Android Kotlin Developer",
];

export default function CustomRoleModal({ isOpen, onClose, onSelectCustomRole }) {
  const [roleTitle, setRoleTitle] = useState("");
  const [useAi, setUseAi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const clean = roleTitle.trim();
    if (!clean) {
      setError("Please enter a role title or job profile name.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await questionBankService.resolveCustomRole(clean, {
        useAi,
      });
      setLoading(false);
      onSelectCustomRole(result);
      onClose();
    } catch (err) {
      setLoading(false);
      setError(err.message || "Failed to organize custom role questions.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
              <FiZap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Custom Role Questions
              </h3>
              <p className="text-xs text-slate-500">
                Curate or generate interview questions for any specialized track
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Target Role or Specialized Track
            </label>
            <div className="relative">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => {
                  setRoleTitle(e.target.value);
                  if (error) setError(null);
                }}
                disabled={loading}
                placeholder="e.g. Golang Backend Developer, Cloud Security..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Quick suggestions */}
          <div>
            <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider block mb-2">
              Quick Suggestions:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRoleTitle(s)}
                  disabled={loading}
                  className="px-2.5 py-1 text-xs rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 font-medium transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* AI Generation Toggle */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
            <input
              type="checkbox"
              id="ai-toggle"
              checked={useAi}
              onChange={(e) => setUseAi(e.target.checked)}
              disabled={loading}
              className="mt-1 w-4 h-4 text-indigo-600 bg-white border-slate-300 rounded focus:ring-indigo-500"
            />
            <label htmlFor="ai-toggle" className="text-xs cursor-pointer">
              <span className="font-bold text-slate-900 block">
                Generate tailored questions with AI
              </span>
              <span className="text-slate-600 leading-relaxed block mt-0.5">
                Uses the AI assistant to formulate role-specific questions. If AI is offline, automatically falls back to matching curated questions.
              </span>
            </label>
          </div>

          {/* Loading Indicator */}
          {loading && (
            <div className="py-2 flex items-center justify-center gap-2.5 text-xs text-indigo-600 font-semibold">
              <FiLoader className="w-4 h-4 animate-spin" />
              <span>Analyzing role profile and organizing questions...</span>
            </div>
          )}

          {/* Modal Actions */}
          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs md:text-sm font-semibold rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !roleTitle.trim()}
              className={`px-5 py-2 text-xs md:text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-xs ${
                loading || !roleTitle.trim()
                  ? "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20"
              }`}
            >
              {loading ? (
                <>
                  <FiLoader className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <FiZap className="w-4 h-4" />
                  <span>Curate Questions</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

