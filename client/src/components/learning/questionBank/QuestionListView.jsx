import { useState, useMemo } from "react";
import {
  FiArrowLeft,
  FiSearch,
  FiBookmark,
  FiCheckCircle,
  FiBookOpen,
  FiEdit3,
} from "react-icons/fi";
import QuestionCard from "./QuestionCard";
import questionBankService from "../../../services/questionBank.service";

export default function QuestionListView({
  role,
  topic,
  questions = [],
  onBack,
  onNavigateHub,
}) {
  const [mode, setMode] = useState("study"); // "study" | "practice"
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  // Local storage bookmarks & attempts
  const [bookmarks, setBookmarks] = useState(() =>
    questionBankService.getBookmarks()
  );
  const [attempts, setAttempts] = useState(() =>
    questionBankService.getAttempts()
  );

  const handleToggleBookmark = (id) => {
    const updated = questionBankService.toggleBookmark(id);
    setBookmarks(updated);
  };

  const handleRecordAttempt = (id, attemptData) => {
    const updated = questionBankService.recordAttempt(id, attemptData);
    setAttempts((prev) => ({ ...prev, [id]: updated }));
  };

  // Filter questions
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      // Bookmark filter
      if (bookmarkedOnly && !bookmarks.includes(q.id)) {
        return false;
      }
      // Difficulty filter
      if (
        difficultyFilter !== "all" &&
        q.difficulty?.toLowerCase() !== difficultyFilter.toLowerCase()
      ) {
        return false;
      }
      // Type filter
      if (typeFilter !== "all" && q.type?.toLowerCase() !== typeFilter.toLowerCase()) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const inQuestion = q.question?.toLowerCase().includes(query);
        const inModel = q.modelAnswer?.toLowerCase().includes(query);
        const inExpl = q.explanation?.toLowerCase().includes(query);
        const inOptions = (q.options || []).some((opt) =>
          opt.toLowerCase().includes(query)
        );
        return inQuestion || inModel || inExpl || inOptions;
      }
      return true;
    });
  }, [questions, searchQuery, difficultyFilter, typeFilter, bookmarkedOnly, bookmarks]);

  // Attempt progress calculations
  const totalInTopic = questions.length;
  const attemptedInTopic = questions.filter((q) => !!attempts[q.id]).length;
  const percentComplete =
    totalInTopic > 0 ? Math.round((attemptedInTopic / totalInTopic) * 100) : 0;

  return (
    <div className="space-y-6 text-slate-900">
      {/* Navigation Breadcrumbs & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs md:text-sm text-slate-500 font-medium">
          <button
            type="button"
            onClick={onNavigateHub}
            className="hover:text-indigo-600 transition-colors"
          >
            Question Bank
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={onBack}
            className="hover:text-indigo-600 transition-colors"
          >
            {role.title}
          </button>
          <span>/</span>
          <span className="text-slate-900 font-bold truncate max-w-[200px] md:max-w-none">
            {topic.title}
          </span>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-semibold rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors shadow-2xs"
        >
          <FiArrowLeft className="w-4 h-4 text-slate-500" /> Back to Topics
        </button>
      </div>

      {/* Header Info & Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              {role.title}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {questions.length} Verified {questions.length === 1 ? "Question" : "Questions"}
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-black text-slate-900">
            {topic.title}
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            {topic.description}
          </p>
        </div>

        {/* Study Mode vs Practice Mode Switch */}
        <div className="flex-shrink-0 self-start md:self-auto bg-slate-100 p-1.5 rounded-2xl border border-slate-200 flex items-center shadow-2xs">
          <button
            type="button"
            onClick={() => setMode("study")}
            className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 transition-all ${
              mode === "study"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiBookOpen className="w-4 h-4" /> Study Mode
          </button>
          <button
            type="button"
            onClick={() => setMode("practice")}
            className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 transition-all ${
              mode === "practice"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiEdit3 className="w-4 h-4" /> Practice Mode
          </button>
        </div>
      </div>

      {/* Progress & Persistence Notice Bar */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <FiCheckCircle className="w-4 h-4 text-emerald-600" />
            <span>
              Progress: {attemptedInTopic} of {totalInTopic} attempted ({percentComplete}%)
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-24 md:w-32 bg-slate-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${percentComplete}%` }}
            />
          </div>
        </div>

        <span className="text-slate-500 font-medium">
          Saved locally in your browser
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions, code, concepts..."
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
          />
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Difficulty Dropdown */}
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs md:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          {/* Type Dropdown */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs md:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
          >
            <option value="all">All Types</option>
            <option value="mcq">Multiple Choice</option>
            <option value="descriptive">Descriptive</option>
          </select>

          {/* Bookmarked Filter Button */}
          <button
            type="button"
            onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
            className={`px-3.5 py-2 rounded-xl text-xs md:text-sm font-semibold border flex items-center gap-1.5 transition-colors shadow-2xs ${
              bookmarkedOnly
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            <FiBookmark className={`w-3.5 h-3.5 ${bookmarkedOnly ? "fill-current text-amber-600" : "text-slate-400"}`} />
            <span>Bookmarked</span>
          </button>
        </div>
      </div>

      {/* Questions Stack */}
      {filteredQuestions.length > 0 ? (
        <div className="space-y-4">
          {filteredQuestions.map((q) => (
            <QuestionCard
              key={`${q.id}:${attempts[q.id]?.timestamp || "new"}`}
              question={q}
              mode={mode}
              isBookmarked={bookmarks.includes(q.id)}
              onToggleBookmark={handleToggleBookmark}
              onRecordAttempt={handleRecordAttempt}
              initialAttempt={attempts[q.id] || null}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 px-4 bg-white border border-slate-200 rounded-2xl">
          <p className="text-slate-600 text-sm mb-2 font-medium">
            No questions match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setDifficultyFilter("all");
              setTypeFilter("all");
              setBookmarkedOnly(false);
            }}
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 underline underline-offset-4"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
}

