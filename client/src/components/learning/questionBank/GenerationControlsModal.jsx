import { useState } from "react";
import { createPortal } from "react-dom";
import {
  FiX,
  FiLoader,
  FiPlus,
  FiStar,
} from "react-icons/fi";
import RoleIcon from "./RoleIcon";
import questionBankService from "../../../services/questionBank.service";

const EXPERIENCE_LEVELS = [
  { id: "Fresher", label: "Fresher", sub: "0-1 Years" },
  { id: "Intermediate", label: "Intermediate", sub: "2-4 Years" },
  { id: "Experienced", label: "Experienced", sub: "5+ Years" },
];

const DIFFICULTIES = [
  { id: "mixed", label: "Mixed", desc: "Balanced mix of foundational and deep questions" },
  { id: "easy", label: "Easy", desc: "Core fundamentals and basic definitions" },
  { id: "medium", label: "Medium", desc: "Standard industry technical questions" },
  { id: "hard", label: "Hard", desc: "Deep edge-cases, scale, and architecture" },
];

const QUESTION_COUNTS = [5, 10, 15, 20];

const CUSTOM_QUICK_SUGGESTIONS = [
  "Golang Backend Developer",
  "iOS / Swift Engineer",
  "Cybersecurity Analyst",
  "Salesforce Developer",
  "Embedded C++ Engineer",
  "Cloud Solutions Architect",
];

export default function GenerationControlsModal({
  isOpen,
  onClose,
  roleMeta,
  onGenerated,
}) {
  const isCustom = roleMeta?.isCustom;
  const [roleTitle, setRoleTitle] = useState(() => roleMeta?.isCustom ? "" : roleMeta?.title || "");
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [customTopicInput, setCustomTopicInput] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Intermediate");
  const [difficulty, setDifficulty] = useState("mixed");
  const [count, setCount] = useState(5);
  const [questionType, setQuestionType] = useState(roleMeta?.questionType || "all"); // "all" | "descriptive" | "mcq"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !roleMeta) return null;

  const handleToggleTopic = (topic) => {
    if (selectedTopics.includes(topic)) {
      setSelectedTopics(selectedTopics.filter((t) => t !== topic));
    } else {
      setSelectedTopics([...selectedTopics, topic]);
    }
  };

  const handleAddCustomTopic = (e) => {
    if (e) e.preventDefault();
    const clean = customTopicInput.trim();
    if (!clean) return;
    if (!selectedTopics.includes(clean)) {
      setSelectedTopics([...selectedTopics, clean]);
    }
    setCustomTopicInput("");
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const activeRoleName = (isCustom ? roleTitle : roleMeta.title || roleTitle).trim();
    if (!activeRoleName) {
      setError("Please specify a role title.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await questionBankService.generateQuestions({
        role: activeRoleName,
        category: roleMeta?.category,
        topics: selectedTopics,
        difficulty,
        experienceLevel,
        count,
        questionType,
        previousQuestions: roleMeta?.previousQuestions || [],
        lessonSessionId: roleMeta?.lessonSessionId || null,
      });

      onGenerated({
        role: activeRoleName,
        sessionId: result.sessionId,
        category: roleMeta?.category || result.category,
        roleMeta,
        topics: selectedTopics,
        difficulty,
        experienceLevel,
        count: result.count || result.questions.length,
        questionType,
        questions: result.questions,
        warning: result.warning,
        generatedAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      console.error("[GenerationControlsModal] Generation error:", err);
      const message =
        err.response?.data?.message ||
        err.message ||
        "Failed to generate questions. Please verify your connection and try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="relative w-full max-w-xl bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 via-white to-indigo-50/30">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center border shadow-2xs ${
                isCustom
                  ? "bg-purple-100 text-purple-700 border-purple-200"
                  : "bg-indigo-50 text-indigo-600 border-indigo-200"
              }`}
            >
              <RoleIcon name={roleMeta.icon || "FiZap"} className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {roleMeta.category || "Technical Roles"}
                </span>
                <span className="text-[11px] text-slate-400 font-medium">Dynamic AI Generation</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 leading-tight">
                {isCustom ? "Custom Role Question Bank" : roleMeta.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition"
            aria-label="Close"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 font-medium">
              <strong className="font-bold">Generation Failed: </strong>
              {error}
            </div>
          )}

          {/* Role Title input if Custom */}
          {isCustom && (
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Target Role / Job Title *
              </label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g. Golang Backend Engineer, AI Safety Researcher, iOS Specialist..."
                disabled={loading}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 rounded-xl text-sm font-medium text-slate-900 transition"
              />
              {/* Quick suggestions */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                <span className="text-[11px] text-slate-400 font-medium mr-1">Popular:</span>
                {CUSTOM_QUICK_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setRoleTitle(sug)}
                    className="px-2 py-0.5 text-[11px] font-medium rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 border border-slate-200/80 transition"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Topics / Skills Focus */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Topic & Skill Focus <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              {selectedTopics.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTopics([])}
                  className="text-[11px] text-indigo-600 hover:underline font-medium"
                >
                  Clear all ({selectedTopics.length})
                </button>
              )}
            </div>

            {/* Suggested & Added Topic Chips */}
            {(() => {
              const allDisplayTopics = Array.from(
                new Set([...(roleMeta.suggestedTopics || []), ...selectedTopics])
              );
              if (allDisplayTopics.length === 0) return null;
              return (
                <div className="flex flex-wrap gap-2 mb-3">
                  {allDisplayTopics.map((topic) => {
                    const isSelected = selectedTopics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => handleToggleTopic(topic)}
                        disabled={loading}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          isSelected
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs font-bold"
                            : "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200"
                        }`}
                      >
                        {isSelected ? `✓ ${topic}` : topic}
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            {/* Custom Topic Input */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customTopicInput}
                onChange={(e) => setCustomTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTopic();
                  }
                }}
                placeholder="Add custom topic (e.g., 'Kafka', 'OAuth2', 'System Design')..."
                disabled={loading}
                className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 rounded-xl text-xs text-slate-900 transition"
              />
              <button
                type="button"
                onClick={handleAddCustomTopic}
                disabled={loading || !customTopicInput.trim()}
                className="px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded-xl flex items-center gap-1 transition"
              >
                <FiPlus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Experience Level Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Experience Level
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {EXPERIENCE_LEVELS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setExperienceLevel(lvl.id)}
                  disabled={loading}
                  className={`p-3 rounded-2xl border text-center transition-all ${
                    experienceLevel === lvl.id
                      ? "bg-indigo-50 border-indigo-600 text-indigo-900 ring-1 ring-indigo-500/20 font-bold"
                      : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <div className="text-xs font-bold">{lvl.label}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{lvl.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Question Type Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Question Type
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "all", label: "All Types", desc: "MCQ & Descriptive" },
                { id: "descriptive", label: "Descriptive", desc: "Scenario & Interview" },
                { id: "mcq", label: "MCQ Only", desc: "4 Options + Answer" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQuestionType(t.id)}
                  disabled={loading}
                  className={`p-2.5 rounded-2xl border text-center transition-all ${
                    questionType === t.id
                      ? "bg-indigo-50 border-indigo-600 text-indigo-900 ring-1 ring-indigo-500/20 font-bold"
                      : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <div className="text-xs font-bold">{t.label}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty & Question Count in 2 columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Difficulty Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                disabled={loading}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 rounded-xl text-xs font-semibold text-slate-800 transition"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} — {d.desc}
                  </option>
                ))}
              </select>
            </div>

            {/* Question Count Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Questions Count
              </label>
              <div className="flex items-center gap-2">
                {QUESTION_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    disabled={loading}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                      count === n
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                        : "bg-white text-slate-700 hover:bg-slate-50 border-slate-200"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Loading status info banner */}
          {loading && (
            <div className="p-4 bg-indigo-50/80 border border-indigo-200/80 rounded-2xl flex items-center gap-3 animate-pulse">
              <FiLoader className="w-5 h-5 text-indigo-600 animate-spin shrink-0" />
              <div className="text-xs text-indigo-900 leading-relaxed">
                <strong>Generating personalized question bank...</strong>
                <p className="text-[11px] text-indigo-700 mt-0.5">
                  Our AI is curating MCQs and descriptive questions with verified answers, explanations, and code examples.
                </p>
              </div>
            </div>
          )}
        </form>

        {/* Modal Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl flex items-center gap-2 shadow-sm transition"
          >
            {loading ? (
              <>
                <FiLoader className="w-4 h-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <FiStar className="w-4 h-4 text-indigo-200 fill-indigo-200" />
                Generate AI Questions
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}
