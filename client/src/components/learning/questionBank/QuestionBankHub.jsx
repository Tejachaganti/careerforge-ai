import { useState, useMemo, useEffect } from "react";
import {
  FiSearch,
  FiChevronRight,
  FiZap,
  FiLayers,
  FiHelpCircle,
  FiBookmark,
  FiLoader,
  FiX,
} from "react-icons/fi";
import RoleIcon from "./RoleIcon";
import GenerationControlsModal from "./GenerationControlsModal";
import GeneratedQuestionListView from "./GeneratedQuestionListView";
import QuestionCard from "./QuestionCard";
import questionBankService from "../../../services/questionBank.service";

export default function QuestionBankHub({ initialTopic = "" }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [modalRole, setModalRole] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [generatedResultSet, setGeneratedResultSet] = useState(null);
  const [searchMode, setSearchMode] = useState("roles"); // "roles" | "questions"

  // Persisted banks state
  const [savedBanks, setSavedBanks] = useState([]);
  const [loadingSaved, setLoadingSaved] = useState(true);

  // Quick topic generator state
  const [selectedTopic, setSelectedTopic] = useState(initialTopic || "Java");
  const [selectedDifficulty, setSelectedDifficulty] = useState("medium");
  const [generatingQuick, setGeneratingQuick] = useState(false);
  const [quickError, setQuickError] = useState(null);

  // Live real data & statistics
  const categories = useMemo(() => questionBankService.getCategories(), []);
  const stats = useMemo(() => questionBankService.getStats(), []);

  // Filtered roles based on category and search query
  const filteredRoles = useMemo(() => {
    return questionBankService.getRoles({
      category: activeCategory,
      search: searchQuery,
    });
  }, [activeCategory, searchQuery]);

  // Questions matching search when searchMode === "questions" or query is present
  const searchedQuestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return questionBankService.searchQuestions(searchQuery, {
      category: activeCategory,
    });
  }, [searchQuery, activeCategory]);

  // Fetch persisted question banks for the current user
  useEffect(() => {
    let active = true;
    questionBankService
      .getSavedBanks()
      .then((banks) => {
        if (active) setSavedBanks(Array.isArray(banks) ? banks : []);
      })
      .catch((err) => {
        console.warn("[QuestionBankHub] Failed to fetch saved question banks:", err);
      })
      .finally(() => {
        if (active) setLoadingSaved(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Handle clicking a role card -> opens dynamic generation controls modal
  const handleRoleClick = (role) => {
    setModalRole(role);
    setIsModalOpen(true);
  };

  const handleGenerationSuccess = (result) => {
    if (result?.sessionId) {
      setSavedBanks((prev) => {
        const exists = prev.some((b) => b.sessionId === result.sessionId);
        if (!exists) {
          return [
            {
              sessionId: result.sessionId,
              title: `Question Bank: ${result.role}`,
              role: result.role,
              difficulty: result.difficulty,
              totalQuestions: result.questions?.length || 5,
              updatedAt: new Date().toISOString(),
              questionBankState: result,
            },
            ...prev,
          ];
        }
        return prev;
      });
    }
    setGeneratedResultSet(result);
  };

  // Open an existing persisted bank immediately without regeneration
  const handleOpenSavedBank = (bank) => {
    const bankData = bank.questionBankState || bank;
    setGeneratedResultSet({
      role: bank.role || bankData.role || "Technical Role",
      sessionId: bank.sessionId || bankData.sessionId,
      category: bank.category || bankData.category || "Technical Roles",
      topics: bank.topics || bankData.topics || [],
      difficulty: bank.difficulty || bankData.difficulty || "mixed",
      experienceLevel: bank.experienceLevel || bankData.experienceLevel || "Intermediate",
      count: bankData.questions?.length || bank.totalQuestions || 5,
      questionType: bankData.questionType || "all",
      questions: bankData.questions || [],
      warning: bankData.warning || null,
      generatedAt: bank.updatedAt || bankData.generatedAt || new Date().toISOString(),
      reused: true,
    });
  };

  // Quick topic-based generation
  const handleStartTopicBank = async (e) => {
    if (e) e.preventDefault();
    const cleanTopic = selectedTopic.trim();
    if (!cleanTopic) return;

    setGeneratingQuick(true);
    setQuickError(null);

    try {
      const result = await questionBankService.generateQuestions({
        role: cleanTopic,
        topics: [cleanTopic],
        difficulty: selectedDifficulty,
        experienceLevel: "Intermediate",
        count: 5,
        questionType: "all",
      });

      if (result?.sessionId) {
        setSavedBanks((prev) => {
          const exists = prev.some((b) => b.sessionId === result.sessionId);
          if (!exists) {
            return [
              {
                sessionId: result.sessionId,
                title: `Question Bank: ${cleanTopic}`,
                role: cleanTopic,
                difficulty: selectedDifficulty,
                totalQuestions: result.questions?.length || 5,
                updatedAt: new Date().toISOString(),
                questionBankState: result,
              },
              ...prev,
            ];
          }
          return prev;
        });
      }

      setGeneratedResultSet({
        role: cleanTopic,
        sessionId: result.sessionId,
        category: result.category || "Technical Roles",
        topics: result.topics || [cleanTopic],
        difficulty: selectedDifficulty,
        experienceLevel: result.experienceLevel || "Intermediate",
        count: result.questions?.length || 5,
        questionType: result.questionType || "all",
        questions: result.questions || [],
        warning: result.warning,
        generatedAt: result.generatedAt || new Date().toISOString(),
        reused: result.reused || false,
      });
    } catch (err) {
      console.error("[QuestionBankHub] Topic generation error:", err);
      const message =
        err.response?.data?.message ||
        err.message ||
        "Failed to generate question bank. Please retry.";
      setQuickError(message);
    } finally {
      setGeneratingQuick(false);
    }
  };

  // =========================================================================
  // VIEW: DYNAMIC AI GENERATED QUESTIONS LIST
  // =========================================================================
  if (generatedResultSet) {
    return (
      <div className="py-2">
        <GeneratedQuestionListView
          generatedSet={generatedResultSet}
          onBack={() => setGeneratedResultSet(null)}
          onRegenerate={(regenParams) => {
            const roleForModal = {
              ...(generatedResultSet.roleMeta || {}),
              title: regenParams?.role || generatedResultSet.role,
              category: regenParams?.category || generatedResultSet.category || "Technical Roles",
              icon: generatedResultSet.roleMeta?.icon || "FiCode",
              suggestedTopics: regenParams?.topics || generatedResultSet.topics || [],
              difficulty: regenParams?.difficulty || generatedResultSet.difficulty,
              experienceLevel: regenParams?.experienceLevel || generatedResultSet.experienceLevel,
              questionType: regenParams?.questionType || generatedResultSet.questionType || "all",
              previousQuestions: regenParams?.previousQuestions || [],
              lessonSessionId: generatedResultSet.sessionId || null,
            };
            setModalRole(roleForModal);
            setIsModalOpen(true);
          }}
        />
        {/* Modal for regeneration */}
        <GenerationControlsModal
          key={`${modalRole?.title || "none"}:${isModalOpen}`}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          roleMeta={modalRole}
          onGenerated={handleGenerationSuccess}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW: LANDING PAGE (Role Cards Grid)
  // =========================================================================
  return (
    <div className="space-y-7 py-2 text-slate-900">
      {/* 1. Page Header & Description */}
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1.5">
            <FiZap className="w-3 h-3 text-indigo-600" /> Dynamic AI Powered
          </span>
          <span className="text-xs text-slate-500 font-medium">
            Curated & Verified
          </span>
        </div>

        <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
          Professional Question Bank
        </h1>

        <p className="text-sm md:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
          Choose your career role and get personalized interview questions with answers, explanations, and examples.
        </p>
        <p className="text-xs text-slate-500 mt-1 max-w-3xl">
          Prepare for interviews and assessments with organized questions, answers, explanations, and examples.
        </p>

        {/* Minimal Statistics derived strictly from real question data */}
        <div className="flex flex-wrap items-center gap-2 md:gap-3 mt-4 pt-3 border-t border-slate-200 text-xs text-slate-600 font-medium">
          <span className="bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/80">
            <strong className="text-slate-900 font-bold">{stats.totalRoles}</strong> Prep Tracks
          </span>
          <span className="bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/80">
            <strong className="text-slate-900 font-bold">{stats.totalTopics}</strong> Topics
          </span>
          <span className="bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/80">
            <strong className="text-slate-900 font-bold">{stats.totalQuestions}</strong> Verified Questions
          </span>
          <span className="hidden sm:inline-block bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/80">
            <strong className="text-slate-900 font-bold">{stats.mcqCount}</strong> MCQs ·{" "}
            <strong className="text-slate-900 font-bold">{stats.descriptiveCount}</strong> Descriptive
          </span>
        </div>
      </div>

      {/* 2. Quick Topic-Based Generation Panel */}
      <div className="p-5 md:p-6 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FiZap className="text-indigo-600" /> Start Question Bank by Topic
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a core skill or enter a custom topic to generate tailored interview questions and practice.
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            AI Grounded & Reusable
          </span>
        </div>

        <form onSubmit={handleStartTopicBank} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5 space-y-1">
            <label htmlFor="qb-topic-input" className="text-xs font-bold text-slate-700">Choose Topic</label>
            <div className="relative">
              <input
                id="qb-topic-input"
                type="text"
                list="popular-topics-list"
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                placeholder="e.g. Java, Python, React, System Design"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                required
              />
              <datalist id="popular-topics-list">
                <option value="Java" />
                <option value="Python" />
                <option value="React" />
                <option value="JavaScript" />
                <option value="Node.js" />
                <option value="TypeScript" />
                <option value="SQL" />
                <option value="System Design" />
                <option value="Docker" />
                <option value="Data Structures" />
              </datalist>
            </div>
          </div>

          <div className="sm:col-span-4 space-y-1">
            <label htmlFor="qb-difficulty-select" className="text-xs font-bold text-slate-700">Difficulty</label>
            <select
              id="qb-difficulty-select"
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="easy">Easy (Fundamentals)</option>
              <option value="medium">Medium (Standard)</option>
              <option value="hard">Hard (Advanced / Scale)</option>
              <option value="mixed">Mixed (Balanced)</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={generatingQuick || !selectedTopic.trim()}
              className="w-full px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl shadow-xs transition flex items-center justify-center gap-2"
            >
              {generatingQuick ? (
                <>
                  <FiLoader className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <FiZap className="w-4 h-4" />
                  <span>Start Question Bank</span>
                </>
              )}
            </button>
          </div>
        </form>

        {quickError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between">
            <span>{quickError}</span>
            <button
              type="button"
              onClick={() => setQuickError(null)}
              className="text-rose-500 hover:text-rose-800 p-0.5"
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* 3. Saved Question Banks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FiBookmark className="text-indigo-600" />
            <span>Saved Question Banks</span>
            {savedBanks.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                {savedBanks.length}
              </span>
            )}
          </h2>
        </div>

        {loadingSaved ? (
          <div className="p-6 bg-white border border-slate-200/80 rounded-2xl flex items-center justify-center text-xs text-slate-400 gap-2">
            <FiLoader className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Loading saved question banks...</span>
          </div>
        ) : savedBanks.length === 0 ? (
          <div className="p-6 bg-slate-50 border border-slate-200/80 rounded-2xl text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
              <FiHelpCircle className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">No question banks yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Generate your first interview question bank above or choose a role below to start practicing.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
            {savedBanks.map((bank) => (
              <div
                key={bank.sessionId || bank._id}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs transition flex flex-col justify-between text-left"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                      {bank.difficulty ? String(bank.difficulty).toUpperCase() : "MIXED"}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {bank.totalQuestions || bank.questionBankState?.questions?.length || 5} Questions
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    {bank.title || bank.role}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-1">
                    {bank.category || "Technical Interview Practice"}
                  </p>
                </div>
                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">
                    {bank.updatedAt ? new Date(bank.updatedAt).toLocaleDateString() : "Saved"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenSavedBank(bank)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition"
                  >
                    Open Bank →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Explore Curated Role Tracks */}
      <div className="pt-2">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <FiLayers className="text-indigo-600" /> Explore Prep Tracks by Career Role
        </h2>
      </div>

      {/* 5. Global Search Bar */}
      <div className="relative">
        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by role, topic, algorithm, keyword (e.g., 'React', 'ACID', 'Aptitude', 'Kafka')..."
          className="w-full pl-12 pr-16 py-3 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl text-sm md:text-base text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs transition"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded-md transition"
          >
            Clear
          </button>
        )}
      </div>

      {/* 3. Category Selector Filter Chips & View Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs md:text-sm font-semibold transition-all ${
                activeCategory === cat.id
                  ? "bg-indigo-600 text-white shadow-xs font-bold"
                  : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* When search query is entered: toggle between Roles view and direct Questions view */}
        {searchQuery.trim() && (
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setSearchMode("roles")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                searchMode === "roles"
                  ? "bg-white text-slate-900 shadow-2xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Roles ({filteredRoles.length})
            </button>
            <button
              type="button"
              onClick={() => setSearchMode("questions")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                searchMode === "questions"
                  ? "bg-white text-slate-900 shadow-2xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Questions ({searchedQuestions.length})
            </button>
          </div>
        )}
      </div>

      {/* 4. Display Content: Direct Questions List or Roles Grid */}
      {searchQuery.trim() && searchMode === "questions" ? (
        <div className="space-y-4">
          <div className="text-xs font-medium text-slate-500">
            Found {searchedQuestions.length} questions matching "{searchQuery}"
          </div>
          {searchedQuestions.length > 0 ? (
            <div className="space-y-4">
              {searchedQuestions.map((q) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  mode="study"
                  isBookmarked={questionBankService.isBookmarked(q.id)}
                  onToggleBookmark={(id) => questionBankService.toggleBookmark(id)}
                  onRecordAttempt={(id, d) => questionBankService.recordAttempt(id, d)}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white border border-slate-200 rounded-2xl text-slate-500 text-sm">
              No individual questions found matching "{searchQuery}". Try searching role titles or reset search.
            </div>
          )}
        </div>
      ) : (
        /* 5. Responsive Role Cards Grid matching reference format */
        <div>
          {filteredRoles.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {filteredRoles.map((role) => {
                const topicCount = role.topics?.length || role.suggestedTopics?.length || 4;
                const isCustom = role.isCustom;

                return (
                  <div
                    key={role.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleRoleClick(role)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleRoleClick(role);
                      }
                    }}
                    className={`group relative p-5 md:p-6 rounded-2xl border transition-all duration-200 text-left flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${
                      isCustom
                        ? "bg-gradient-to-br from-indigo-50/70 via-purple-50/40 to-white hover:border-indigo-400 hover:shadow-md border-indigo-200 shadow-2xs"
                        : "bg-white hover:border-indigo-300 hover:shadow-md border-slate-200/80 shadow-2xs"
                    }`}
                  >
                    <div>
                      {/* Top icon and topic count badge */}
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                            isCustom
                              ? "bg-purple-100 text-purple-700 border border-purple-200"
                              : "bg-indigo-50 text-indigo-600 border border-indigo-100"
                          }`}
                        >
                          <RoleIcon
                            name={role.icon}
                            className={`w-5 h-5 ${
                              isCustom ? "text-purple-600" : "text-indigo-600"
                            }`}
                          />
                        </div>

                        {isCustom ? (
                          <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-700 border border-purple-200 flex items-center gap-1">
                            <FiZap className="w-3 h-3 text-purple-600" /> AI / Curate
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200 group-hover:bg-indigo-50 group-hover:text-indigo-700 group-hover:border-indigo-200 transition-colors">
                            {topicCount} {topicCount === 1 ? "Topic" : "Topics"}
                          </span>
                        )}
                      </div>

                      {/* Role Name */}
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors mb-1.5 leading-snug">
                        {role.title}
                      </h3>

                      {/* Role Description */}
                      <p className="text-xs md:text-sm text-slate-500 line-clamp-2 leading-relaxed">
                        {role.description}
                      </p>
                    </div>

                    {/* Bottom Action Row */}
                    <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-500 group-hover:text-indigo-600 transition-colors">
                      <span>{isCustom ? "Generate Custom Track" : "Generate Questions"}</span>
                      <FiChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform text-slate-400 group-hover:text-indigo-600" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 px-4 bg-white border border-slate-200 rounded-2xl">
              <p className="text-slate-900 font-bold mb-1">
                No roles found matching "{searchQuery}"
              </p>
              <p className="text-xs text-slate-500 mb-4">
                You can generate questions for this custom role using our AI generator.
              </p>
              <button
                type="button"
                onClick={() =>
                  handleRoleClick({
                    id: "custom-role",
                    title: searchQuery.trim(),
                    category: "Technical Roles",
                    icon: "FiZap",
                    isCustom: true,
                    suggestedTopics: ["System Design", "Core Concepts", "Problem Solving"],
                  })
                }
                className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-2 shadow-xs transition"
              >
                <FiZap className="w-3.5 h-3.5" /> Generate for "{searchQuery.trim()}"
              </button>
            </div>
          )}
        </div>
      )}

      {/* Generation Controls Modal */}
      <GenerationControlsModal
        key={`${modalRole?.title || "none"}:${isModalOpen}`}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        roleMeta={modalRole}
        onGenerated={handleGenerationSuccess}
      />
    </div>
  );
}
