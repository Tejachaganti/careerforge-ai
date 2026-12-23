import { useState, useMemo } from "react";
import {
  FiArrowLeft,
  FiSearch,
  FiBookmark,
  FiDownload,
  FiRefreshCw,
  FiBookOpen,
  FiEdit3,
  FiCheckCircle,
  FiAlertTriangle,
} from "react-icons/fi";
import QuestionCard from "./QuestionCard";
import PdfExportModal from "./PdfExportModal";
import questionBankService from "../../../services/questionBank.service";

export default function GeneratedQuestionListView({
  generatedSet,
  onBack,
  onRegenerate,
}) {
  const {
    role = "Software Engineer",
    category,
    experienceLevel = "Intermediate",
    difficulty = "Mixed",
    count = 5,
    questionType = "all",
    questions = [],
    topics = [],
    warning,
  } = generatedSet || {};

  const [mode, setMode] = useState("study"); // "study" | "practice"
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState(null);

  // Local storage bookmarks & practice attempts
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

  // Filter questions for display without modifying the full underlying generated question set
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
        const inTopic = q.topic?.toLowerCase().includes(query);
        const inOptions = (q.options || []).some((opt) =>
          opt.toLowerCase().includes(query)
        );
        return inQuestion || inModel || inExpl || inTopic || inOptions;
      }
      return true;
    });
  }, [questions, searchQuery, difficultyFilter, typeFilter, bookmarkedOnly, bookmarks]);

  // Practice completion progress
  const totalQuestions = questions.length;
  const attemptedCount = questions.filter((q) => !!attempts[q.id]).length;
  const progressPercent = totalQuestions > 0 ? Math.round((attemptedCount / totalQuestions) * 100) : 0;

  // PDF Export Trigger
  const handlePdfClick = () => {
    if (mode === "practice") {
      // Practice Mode Protection: Open modal to let user choose questions-only or with answers
      setIsPdfModalOpen(true);
    } else {
      // In Study Mode, export complete study guide with answers
      executePdfExport(true);
    }
  };

  const executePdfExport = (includeAnswers) => {
    try {
      const res = questionBankService.exportQuestionsPDF({
        role,
        experienceLevel,
        difficulty,
        questions, // ALWAYS export the complete generated question set regardless of current filter/search
        includeAnswers,
      });

      setPdfSuccessMessage(`Saved: ${res.filename}`);
      setTimeout(() => setPdfSuccessMessage(null), 4000);
    } catch (err) {
      console.error("[GeneratedQuestionListView] PDF export error:", err);
      alert(err.message || "Failed to download PDF.");
    }
  };

  return (
    <div className="space-y-6 text-slate-900 animate-fadeIn">
      {/* 1. Breadcrumbs and Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs md:text-sm text-slate-500 font-medium">
          <button
            type="button"
            onClick={onBack}
            className="hover:text-indigo-600 transition-colors flex items-center gap-1.5"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span>Question Bank</span>
          </button>
          <span>/</span>
          <span className="text-slate-900 font-bold">{role}</span>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 transition"
        >
          Change Role
        </button>
      </div>

      {/* 2. Set Metadata Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-7 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                AI Generated
              </span>
              {category && (
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {category}
                </span>
              )}
              {questionType && questionType !== "all" && (
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {questionType === "mcq" ? "MCQ Only" : "Descriptive Only"}
                </span>
              )}
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {experienceLevel} Level
              </span>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                Difficulty: {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
              </span>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {questions.length} Questions
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
              {role} Interview Questions
            </h1>

            {topics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-slate-400 font-medium">Focus:</span>
                {topics.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200/80"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons: Mode Switcher, Download PDF, Regenerate */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {/* Study Mode vs Practice Mode Selector */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => setMode("study")}
                className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  mode === "study"
                    ? "bg-white text-indigo-600 shadow-2xs font-black"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FiBookOpen className="w-3.5 h-3.5" />
                Study Mode
              </button>
              <button
                type="button"
                onClick={() => setMode("practice")}
                className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  mode === "practice"
                    ? "bg-white text-indigo-600 shadow-2xs font-black"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FiEdit3 className="w-3.5 h-3.5" />
                Practice Mode
              </button>
            </div>

            {/* Secondary: Download PDF */}
            <button
              type="button"
              onClick={handlePdfClick}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-indigo-600 hover:border-indigo-300 flex items-center justify-center gap-2 shadow-2xs transition"
              title="Download currently generated questions as PDF"
            >
              <FiDownload className="w-4 h-4 text-slate-500" />
              Download PDF
            </button>

            {/* Regenerate Questions */}
            <button
              type="button"
              onClick={() => {
                if (onRegenerate) {
                  onRegenerate({
                    role,
                    category,
                    topics,
                    difficulty,
                    experienceLevel,
                    count: questions.length || count,
                    questionType,
                    previousQuestions: questions.map((q) => q.question),
                  });
                }
              }}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-2 shadow-xs transition"
            >
              <FiRefreshCw className="w-3.5 h-3.5" />
              Regenerate Questions
            </button>
          </div>
        </div>

        {/* Warning notification for partial or strictly verified question sets */}
        {warning && (
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-semibold flex items-center gap-2 animate-fadeIn">
            <FiAlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{warning}</span>
          </div>
        )}

        {/* Practice Mode Progress Bar */}
        {mode === "practice" && (
          <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-32 bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-700">
                {attemptedCount} of {totalQuestions} answered ({progressPercent}%)
              </span>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              💡 Practice Mode keeps answers hidden until you test yourself.
            </div>
          </div>
        )}

        {/* Success toast notification for PDF */}
        {pdfSuccessMessage && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2 animate-fadeIn">
            <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{pdfSuccessMessage}</span>
          </div>
        )}
      </div>

      {/* 3. Search and Filters Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search within these generated questions..."
            className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs md:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
            >
              Clear
            </button>
          )}
        </div>

        {/* Difficulty Filter */}
        <div className="flex items-center gap-2">
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="px-3 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition shadow-2xs"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy Only</option>
            <option value="medium">Medium Only</option>
            <option value="hard">Hard Only</option>
          </select>

          {/* Type Filter */}
          <select
            data-testid="type-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition shadow-2xs"
          >
            <option value="all">All Types</option>
            <option value="mcq">MCQ Only</option>
            <option value="descriptive">Descriptive Only</option>
          </select>

          {/* Bookmarks Toggle */}
          <button
            type="button"
            onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition shadow-2xs ${
              bookmarkedOnly
                ? "bg-amber-50 text-amber-800 border-amber-300 font-black"
                : "bg-white text-slate-600 hover:text-slate-900 border-slate-200"
            }`}
          >
            <FiBookmark
              className={`w-3.5 h-3.5 ${
                bookmarkedOnly ? "fill-amber-500 text-amber-500" : "text-slate-400"
              }`}
            />
            <span>Saved</span>
          </button>
        </div>
      </div>

      {/* 4. Filter count status */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
        <span>
          Showing {filteredQuestions.length} of {questions.length} questions
        </span>
        {bookmarkedOnly && (
          <span className="text-amber-700 font-semibold">Filtered by saved questions</span>
        )}
      </div>

      {/* 5. Render Question Cards Stack */}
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
              initialAttempt={attempts[q.id]}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 px-4 bg-white border border-slate-200 rounded-3xl">
          <p className="text-slate-900 font-bold mb-1">No matching questions</p>
          <p className="text-xs text-slate-500 mb-4">
            Try adjusting your search query, difficulty, or bookmark filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setDifficultyFilter("all");
              setTypeFilter("all");
              setBookmarkedOnly(false);
            }}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Practice Mode PDF Export Protection Modal */}
      <PdfExportModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        roleTitle={role}
        onExport={executePdfExport}
      />
    </div>
  );
}

