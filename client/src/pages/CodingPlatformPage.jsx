import { useEffect, useMemo, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import CodeEditor, { LANGUAGE_CONFIG } from "../components/coding/CodeEditor";
import codingService from "../services/coding.service";
import { getApiError } from "../services/api";

/*
|--------------------------------------------------------------------------
| Constants & Configurations
|--------------------------------------------------------------------------
*/

const DIFFICULTIES = [
  { value: "", label: "All Difficulties" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

const TOPICS = [
  { value: "", label: "All Topics" },
  { value: "patterns", label: "Patterns" },
  { value: "custom", label: "My Custom Problems" },
  { value: "arrays", label: "Arrays" },
  { value: "strings", label: "Strings" },
  { value: "two-pointers", label: "Two Pointers" },
  { value: "sliding-window", label: "Sliding Window" },
  { value: "numbers", label: "Numbers & Math" },
  { value: "binary-search", label: "Binary Search" },
  { value: "sorting", label: "Sorting" },
  { value: "hashmap", label: "HashMap" },
  { value: "stack", label: "Stack" },
  { value: "queue", label: "Queue" },
  { value: "linked-list", label: "Linked List" },
  { value: "recursion", label: "Recursion" },
  { value: "trees", label: "Trees" },
  { value: "graphs", label: "Graphs" },
  { value: "dynamic-programming", label: "Dynamic Programming" },
  { value: "sql", label: "SQL" },
  { value: "basics", label: "Basics" },
];

const LANGUAGES = [
  { value: "python", label: "Python" },
  { value: "javascript", label: "JavaScript" },
  { value: "java", label: "Java" },
  { value: "cpp", label: "C++" },
];

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function getDifficultyBadge(difficulty) {
  const d = String(difficulty || "").toLowerCase();
  switch (d) {
    case "easy":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "medium":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "hard":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function getStatusBadge(status) {
  const s = String(status || "").toLowerCase();
  switch (s) {
    case "accepted":
      return { text: "Accepted", class: "bg-emerald-100 text-emerald-800 border-emerald-300", icon: "✓" };
    case "wrong_answer":
      return { text: "Wrong Answer", class: "bg-rose-100 text-rose-800 border-rose-300", icon: "✗" };
    case "compile_error":
      return { text: "Compilation Error", class: "bg-amber-100 text-amber-800 border-amber-300", icon: "!" };
    case "runtime_error":
      return { text: "Runtime Error", class: "bg-orange-100 text-orange-800 border-orange-300", icon: "!" };
    case "time_limit":
      return { text: "Time Limit Exceeded", class: "bg-purple-100 text-purple-800 border-purple-300", icon: "⏱" };
    default:
      return { text: status || "Submitted", class: "bg-slate-100 text-slate-800 border-slate-300", icon: "•" };
  }
}

function getProblemStorageKey(problemId, language) {
  return `cf_code_${problemId}_${language}`;
}

export default function CodingPlatformPage() {
  const navigate = useNavigate();

  // Navigation views: "practice" | "history" | "progress"
  const [activeView, setActiveView] = useState("practice");

  // Problem discovery
  const [problems, setProblems] = useState([]);
  const [loadingProblems, setLoadingProblems] = useState(true);
  const [problemsError, setProblemsError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [topicFilter, setTopicFilter] = useState("");

  // Workspace
  const [selectedProblem, setSelectedProblem] = useState(null);
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("");
  const [isExecuting, setIsExecuting] = useState(false);
  const [executingAction, setExecutingAction] = useState(""); // "run" | "submit"
  const [executionResult, setExecutionResult] = useState(null);
  const [executionError, setExecutionError] = useState("");
  const [executionCapability, setExecutionCapability] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Progressive Drawers & Modals
  const [isAiReviewOpen, setIsAiReviewOpen] = useState(false);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const [currentHintTier, setCurrentHintTier] = useState(1);
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isExplainOpen, setIsExplainOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isProgressOpen, setIsProgressOpen] = useState(false);

  // Custom Problem Creation Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creatingCustomProblem, setCreatingCustomProblem] = useState(false);
  const [createCustomError, setCreateCustomError] = useState("");
  const [customProblemForm, setCustomProblemForm] = useState({
    title: "",
    topic: "arrays",
    subTopic: "",
    difficulty: "medium",
    interviewLevel: "junior",
    description: "",
    inputFormat: "",
    outputFormat: "",
    constraints: "",
    pythonStarter: "def solve():\n    # Write your solution here\n    pass",
    javascriptStarter: "function solve() {\n  // Write your solution here\n}",
    testCases: [
      { input: "", expectedOutput: "", isHidden: false },
      { input: "", expectedOutput: "", isHidden: true },
    ],
  });

  // History & Progress Data
  const [historyData, setHistoryData] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [statsData, setStatsData] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);

  /*
  |--------------------------------------------------------------------------
  | 1. Fetch Problems
  |--------------------------------------------------------------------------
  */
  useEffect(() => {
    let active = true;
    codingService.getProblems()
      .then((data) => { if (active) setProblems(Array.isArray(data) ? data : []); })
      .catch((err) => {
        console.error("Failed to load problems:", err);
        if (active) setProblemsError(getApiError(err, "Unable to load coding problems at this time."));
      })
      .finally(() => { if (active) setLoadingProblems(false); });
    return () => { active = false; };
  }, []);

  const loadProblems = async () => {
    setLoadingProblems(true);
    setProblemsError("");
    try {
      const data = await codingService.getProblems();
      setProblems(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load problems:", err);
      setProblemsError(getApiError(err, "Unable to load coding problems at this time."));
    } finally {
      setLoadingProblems(false);
    }
  };

  useEffect(() => {
    let active = true;
    codingService.getCapability()
      .then((capability) => { if (active) setExecutionCapability(capability); })
      .catch(() => { if (active) setExecutionCapability({ available: false, isReal: false, warning: "Code execution capability could not be loaded." }); });
    return () => { active = false; };
  }, []);

  /*
  |--------------------------------------------------------------------------
  | 2. Fetch History & Stats
  |--------------------------------------------------------------------------
  */
  const loadHistory = useCallback(async () => {
    const res = await codingService.getHistory();
    return res?.data || (Array.isArray(res) ? res : []);
  }, []);

  const loadStats = useCallback(async () => {
    const response = await codingService.getStats();
    return response?.data || response || null;
  }, []);

  useEffect(() => {
    let active = true;
    if (activeView === "history" || isHistoryOpen || activeView === "progress" || isProgressOpen) {
      loadHistory().then((history) => { if (active) setHistoryData(history); })
        .catch((err) => console.error("Failed to load coding history:", err))
        .finally(() => { if (active) setLoadingHistory(false); });
    }
    if (activeView === "progress" || isProgressOpen) {
      loadStats().then((stats) => { if (active) setStatsData(stats); })
        .catch((err) => console.error("Failed to load coding stats:", err))
        .finally(() => { if (active) setLoadingStats(false); });
    }
    return () => { active = false; };
  }, [activeView, isHistoryOpen, isProgressOpen, loadHistory, loadStats]);

  // Lock background scroll when custom problem modal is open & handle Escape key
  useEffect(() => {
    if (!isCreateModalOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsCreateModalOpen(false);
        setCreateCustomError("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCreateModalOpen]);

  /*
  |--------------------------------------------------------------------------
  | 3. Code Draft Management (Preserve candidate code)
  |--------------------------------------------------------------------------
  */
  const getInitialCode = useCallback((problem, lang) => {
    if (!problem) return "";
    const pId = problem._id || problem.problemId || problem.id;
    const storageKey = getProblemStorageKey(pId, lang);
    const savedDraft = localStorage.getItem(storageKey);
    if (savedDraft !== null && savedDraft.trim() !== "") {
      return savedDraft;
    }
    if (problem.starterCode && typeof problem.starterCode === "object") {
      if (problem.starterCode[lang]) return problem.starterCode[lang];
      if (problem.starterCode.get && typeof problem.starterCode.get === "function") {
        const val = problem.starterCode.get(lang);
        if (val) return val;
      }
    }
    const defaultTemplate = LANGUAGE_CONFIG[lang]?.starterCode;
    return defaultTemplate || "# Write your solution here\n";
  }, []);

  const handleSelectProblem = useCallback((problem) => {
    setSelectedProblem(problem);
    const supported = Array.isArray(problem.supportedLanguages)
      ? problem.supportedLanguages.map((item) => String(item).toLowerCase())
      : [];
    const nextLanguage = !supported.length || supported.includes(language)
      ? language
      : LANGUAGES.find((item) => supported.includes(item.value))?.value || language;
    setLanguage(nextLanguage);
    const initialCode = getInitialCode(problem, nextLanguage);
    setCode(initialCode);
    setExecutionResult(null);
    setExecutionError("");
    setIsAiReviewOpen(false);
    setIsHintOpen(false);
    setIsDebugOpen(false);
    setIsExplainOpen(false);
    setCurrentHintTier(1);
  }, [getInitialCode, language]);

  const handleLanguageChange = (newLang) => {
    if (selectedProblem) {
      const pId = selectedProblem._id || selectedProblem.problemId || selectedProblem.id;
      localStorage.setItem(getProblemStorageKey(pId, language), code);
      setLanguage(newLang);
      const newCode = getInitialCode(selectedProblem, newLang);
      setCode(newCode);
    } else {
      setLanguage(newLang);
    }
  };

  const handleCodeChange = (newCode) => {
    setCode(newCode);
    if (selectedProblem) {
      const pId = selectedProblem._id || selectedProblem.problemId || selectedProblem.id;
      localStorage.setItem(getProblemStorageKey(pId, language), newCode);
    }
  };

  const handleResetCode = () => {
    if (!selectedProblem) return;
    const defaultTemplate =
      (selectedProblem.starterCode && selectedProblem.starterCode[language]) ||
      LANGUAGE_CONFIG[language]?.starterCode ||
      "";
    setCode(defaultTemplate);
    const pId = selectedProblem._id || selectedProblem.problemId || selectedProblem.id;
    localStorage.removeItem(getProblemStorageKey(pId, language));
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error("Clipboard copy failed", err);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Custom Problem Handlers
  |--------------------------------------------------------------------------
  */
  const handleCustomFormChange = (field, value) => {
    setCustomProblemForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleTestCaseChange = (index, field, value) => {
    setCustomProblemForm((prev) => {
      const nextTestCases = [...prev.testCases];
      nextTestCases[index] = { ...nextTestCases[index], [field]: value };
      return { ...prev, testCases: nextTestCases };
    });
  };

  const handleAddTestCase = () => {
    setCustomProblemForm((prev) => ({
      ...prev,
      testCases: [
        ...prev.testCases,
        { input: "", expectedOutput: "", isHidden: prev.testCases.length >= 1 },
      ],
    }));
  };

  const handleRemoveTestCase = (index) => {
    setCustomProblemForm((prev) => {
      if (prev.testCases.length <= 2) return prev;
      return {
        ...prev,
        testCases: prev.testCases.filter((_, i) => i !== index),
      };
    });
  };

  const handleResetCustomForm = () => {
    setCustomProblemForm({
      title: "",
      topic: "arrays",
      subTopic: "",
      difficulty: "medium",
      interviewLevel: "junior",
      description: "",
      inputFormat: "",
      outputFormat: "",
      constraints: "",
      pythonStarter: "def solve():\n    # Write your solution here\n    pass",
      javascriptStarter: "function solve() {\n  // Write your solution here\n}",
      testCases: [
        { input: "", expectedOutput: "", isHidden: false },
        { input: "", expectedOutput: "", isHidden: true },
      ],
    });
    setCreateCustomError("");
  };

  const handleCreateCustomProblemSubmit = async (e) => {
    e?.preventDefault?.();
    setCreateCustomError("");

    if (!customProblemForm.title.trim()) {
      setCreateCustomError("Problem title is required.");
      return;
    }
    if (!customProblemForm.description.trim()) {
      setCreateCustomError("Problem description is required.");
      return;
    }

    const validTestCases = customProblemForm.testCases.filter(
      (tc) => tc.input.trim() && tc.expectedOutput.trim()
    );

    if (validTestCases.length === 0) {
      setCreateCustomError("At least one test case with both input and expected output is required.");
      return;
    }

    setCreatingCustomProblem(true);
    try {
      const payload = {
        title: customProblemForm.title.trim(),
        topic: customProblemForm.topic,
        subTopic: customProblemForm.subTopic.trim(),
        difficulty: customProblemForm.difficulty,
        interviewLevel: customProblemForm.interviewLevel,
        description: customProblemForm.description.trim(),
        inputFormat: customProblemForm.inputFormat.trim(),
        outputFormat: customProblemForm.outputFormat.trim(),
        constraints: customProblemForm.constraints
          ? customProblemForm.constraints.split("\n").map((s) => s.trim()).filter(Boolean)
          : [],
        starterCode: {
          python: customProblemForm.pythonStarter,
          javascript: customProblemForm.javascriptStarter,
        },
        testCases: validTestCases.map((tc) => ({
          input: tc.input.trim(),
          expectedOutput: tc.expectedOutput.trim(),
          isHidden: Boolean(tc.isHidden),
        })),
        sampleInput: validTestCases[0].input,
        sampleOutput: validTestCases[0].expectedOutput,
      };

      const res = await codingService.createCustomProblem(payload);
      const createdProblem = res?.data || res;

      if (createdProblem) {
        setProblems((prev) => [createdProblem, ...prev]);
        setSelectedProblem(null);
        setActiveView("practice");
        setIsCreateModalOpen(false);
        handleResetCustomForm();
      }
    } catch (err) {
      console.error("Failed to create custom problem:", err);
      setCreateCustomError(getApiError(err, "Failed to create custom problem."));
    } finally {
      setCreatingCustomProblem(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | 4. Run vs Submit Execution Pipeline
  |--------------------------------------------------------------------------
  */
  const handleExecute = useCallback(async (mode) => {
    if (!selectedProblem) return;
    if (!executionCapability?.available || !executionCapability?.isReal) {
      setExecutionError(executionCapability?.warning || "A real code execution provider is not configured.");
      return;
    }
    if (!code.trim()) {
      setExecutionError("Please write code before running or submitting.");
      return;
    }

    setIsExecuting(true);
    setExecutingAction(mode);
    setExecutionError("");
    setExecutionResult(null);

    try {
      const pId = selectedProblem._id || selectedProblem.problemId || selectedProblem.id;
      // Step 1: Create submission
      const subRes = await codingService.createSubmission({
        problemId: pId,
        language,
        sourceCode: code,
        executionMode: mode,
      });

      const submission = subRes?.data || subRes;
      const subId = submission?._id || submission?.submissionId;
      if (!subId) {
        throw new Error("Server did not return a valid submission identifier.");
      }

      // Step 2: Execute submission
      const execRes = await codingService.executeSubmission(subId);
      const result = execRes?.data || execRes;

      const testResults = Array.isArray(result.testResults) ? result.testResults : [];
      const visibleTests = testResults.filter((t) => t.input !== "[hidden]" && t.expectedOutput !== "[hidden]");
      const hiddenTests = testResults.filter((t) => t.input === "[hidden]" || t.expectedOutput === "[hidden]");

      const visiblePassed = visibleTests.filter((t) => t.passed).length;
      const hiddenPassed = hiddenTests.filter((t) => t.passed).length;

      setExecutionResult({
        ...result,
        mode,
        visibleTests,
        hiddenTests,
        visiblePassed,
        visibleTotal: visibleTests.length,
        hiddenPassed,
        hiddenTotal: hiddenTests.length,
      });

      // Refresh history in background
      loadHistory().then(setHistoryData).catch((err) => console.error("Failed to refresh coding history:", err));
    } catch (err) {
      console.error("Execution error:", err);
      setExecutionError(getApiError(err, "Execution failed. Please check your syntax or execution environment."));
    } finally {
      setIsExecuting(false);
      setExecutingAction("");
    }
  }, [selectedProblem, executionCapability, code, language, loadHistory]);

  /*
  |--------------------------------------------------------------------------
  | 5. Universal Commander & Voice Compatibility
  |--------------------------------------------------------------------------
  */
  useEffect(() => {
    window.__CAREERFORGE_CODING__ = {
      activeProblem: selectedProblem,
      currentLanguage: language,
      isExecuting,
      lastResult: executionResult,
      filterTopic: topicFilter,
      filterDifficulty: difficultyFilter,
      selectProblem: (problemIdOrTitle) => {
        const found = problems.find(
          (p) =>
            (p._id && p._id === problemIdOrTitle) ||
            (p.title && p.title.toLowerCase().includes(String(problemIdOrTitle).toLowerCase()))
        );
        if (found) handleSelectProblem(found);
      },
      setFilter: ({ topic, difficulty }) => {
        if (topic !== undefined) setTopicFilter(topic);
        if (difficulty !== undefined) setDifficultyFilter(difficulty);
      },
      openHistory: () => {
        setActiveView("history");
        setIsHistoryOpen(true);
      },
      openProgress: () => {
        setActiveView("progress");
        setIsProgressOpen(true);
      },
      runCode: () => handleExecute("run"),
      submitCode: () => handleExecute("submit"),
    };

    const handleCodingEvent = (e) => {
      const { type, payload } = e.detail || {};
      if (type === "select-problem" && payload) {
        window.__CAREERFORGE_CODING__.selectProblem(payload.problemId || payload.title);
      } else if (type === "open-history") {
        window.__CAREERFORGE_CODING__.openHistory();
      } else if (type === "open-progress") {
        window.__CAREERFORGE_CODING__.openProgress();
      } else if (type === "filter" && payload) {
        window.__CAREERFORGE_CODING__.setFilter(payload);
      }
    };

    window.addEventListener("careerforge:coding-action", handleCodingEvent);
    return () => {
      window.removeEventListener("careerforge:coding-action", handleCodingEvent);
      delete window.__CAREERFORGE_CODING__;
    };
  }, [
    selectedProblem,
    language,
    isExecuting,
    executionResult,
    topicFilter,
    difficultyFilter,
    problems,
    handleSelectProblem,
    handleExecute,
  ]);

  /*
  |--------------------------------------------------------------------------
  | 6. Problem Filtering
  |--------------------------------------------------------------------------
  */
  const filteredProblems = useMemo(() => {
    return problems.filter((prob) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = prob.title?.toLowerCase().includes(q);
        const matchDesc = prob.description?.toLowerCase().includes(q);
        const matchTopic = prob.topic?.toLowerCase().includes(q);
        const matchSubTopic = prob.subTopic?.toLowerCase().includes(q);
        const matchConcepts =
          Array.isArray(prob.concepts) &&
          prob.concepts.some((c) => String(c).toLowerCase().includes(q));
        if (!matchTitle && !matchDesc && !matchTopic && !matchSubTopic && !matchConcepts) {
          return false;
        }
      }
      if (difficultyFilter && prob.difficulty?.toLowerCase() !== difficultyFilter.toLowerCase()) {
        return false;
      }
      if (topicFilter) {
        if (topicFilter === "custom") {
          if (!prob.isCustom) return false;
        } else {
          const pTopic = (prob.topic || "").toLowerCase();
          const pSub = (prob.subTopic || "").toLowerCase();
          const target = topicFilter.toLowerCase();
          if (!pTopic.includes(target) && !pSub.includes(target)) return false;
        }
      }
      return true;
    });
  }, [problems, searchQuery, difficultyFilter, topicFilter]);

  const availableLanguages = useMemo(() => {
    const supported = selectedProblem?.supportedLanguages;
    if (!Array.isArray(supported) || !supported.length) return LANGUAGES;
    const normalized = new Set(supported.map((item) => String(item).toLowerCase()));
    return LANGUAGES.filter((item) => normalized.has(item.value));
  }, [selectedProblem]);

  /*
  |--------------------------------------------------------------------------
  | 7. Progressive Hints Data
  |--------------------------------------------------------------------------
  */
  const problemHints = useMemo(() => {
    if (!selectedProblem) return [];
    return [
      `Think about the problem from first principles. How can you break down the input into smaller steps without doing redundant work?`,
      `Consider which data structure allows you to query previously seen elements or states in optimal time (such as a HashMap, pointer pairs, or sorted order).`,
      `Iterate through the elements once. Store current lookups as you progress so each subsequent element can check complement conditions in constant time.`,
    ];
  }, [selectedProblem]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* ========================================================================= */}
      {/* PAGE HEADER                                                               */}
      {/* ========================================================================= */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-lg shadow-sm">
                &lt;/&gt;
              </span>
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Coding Practice</h1>
                <p className="text-xs text-slate-500">
                  Practice coding problems, test your solutions, and improve your problem-solving skills.
                </p>
              </div>
            </div>
          </div>

          {/* Top Actions: Practice / History / Progress + Create Custom Problem */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setCreateCustomError("");
                setIsCreateModalOpen(true);
              }}
              data-testid="create-custom-problem-btn"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs transition whitespace-nowrap"
            >
              <span className="text-sm font-bold leading-none">+</span>
              <span>Create Custom Problem</span>
            </button>
            <button
              onClick={() => {
                setActiveView("practice");
                setIsHistoryOpen(false);
                setIsProgressOpen(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeView === "practice" && !isHistoryOpen && !isProgressOpen
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              Practice
            </button>
            <button
              onClick={() => {
                setIsHistoryOpen(true);
                setIsProgressOpen(false);
                setLoadingHistory(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                isHistoryOpen
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              History
            </button>
            <button
              onClick={() => {
                setIsProgressOpen(true);
                setIsHistoryOpen(false);
                setLoadingStats(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                isProgressOpen
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              Progress
            </button>
          </div>
        </div>
      </header>

      {executionCapability && (!executionCapability.available || !executionCapability.isReal) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Code execution is unavailable.</strong>{" "}
            {executionCapability.warning || "Configure CODE_EXECUTION_PROVIDER as docker or judge0 to run real code."}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MAIN CONTAINER                                                            */}
      {/* ========================================================================= */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Workspace Mode: When a problem is selected */}
        {selectedProblem ? (
          <div className="space-y-6">
            {/* Top Workspace Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedProblem(null)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition"
                  aria-label="Back to problem list"
                >
                  <span className="text-base">&larr;</span> Back to Problems
                </button>
                <span className="text-slate-300">|</span>
                <h2 className="text-base font-bold text-slate-900">{selectedProblem.title}</h2>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-medium border ${getDifficultyBadge(
                    selectedProblem.difficulty
                  )}`}
                >
                  {selectedProblem.difficulty || "medium"}
                </span>
                {selectedProblem.isCustom && (
                  <span className="text-xs px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-semibold">
                    Custom
                  </span>
                )}
                {selectedProblem.topic && (
                  <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                    {selectedProblem.topic}
                  </span>
                )}
              </div>

              {/* Language Selector & Editor Actions */}
              <div className="flex items-center gap-2">
                <label htmlFor="language-select" className="text-xs font-medium text-slate-500 sr-only">
                  Language
                </label>
                <select
                  id="language-select"
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="text-xs font-semibold rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
                >
                  {availableLanguages.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>

                <button
                  onClick={handleCopyCode}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                  title="Copy code to clipboard"
                  aria-label="Copy Code"
                >
                  {copySuccess ? "Copied!" : "Copy"}
                </button>

                <button
                  onClick={handleResetCode}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                  title="Reset code to starter template"
                  aria-label="Reset Code"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Split Pane: Problem Panel (Left) & Code Editor (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* LEFT: PROBLEM DETAILS PANEL */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5 max-h-[750px] overflow-y-auto">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Problem Description</h3>
                  <div className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {selectedProblem.description}
                  </div>
                </div>

                {/* Examples */}
                {Array.isArray(selectedProblem.examples) && selectedProblem.examples.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Examples</h4>
                    {selectedProblem.examples.map((ex, idx) => (
                      <div key={idx} className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 space-y-1.5">
                        <div className="text-xs font-semibold text-slate-800">Example {idx + 1}:</div>
                        <div className="text-xs font-mono text-slate-700">
                          <span className="font-bold text-slate-500">Input: </span>
                          {ex.input || "N/A"}
                        </div>
                        <div className="text-xs font-mono text-slate-700">
                          <span className="font-bold text-slate-500">Output: </span>
                          {ex.output || "N/A"}
                        </div>
                        {ex.explanation && (
                          <div className="text-xs text-slate-600 italic mt-1">
                            <span className="font-semibold text-slate-500">Explanation: </span>
                            {ex.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Constraints */}
                {Array.isArray(selectedProblem.constraints) && selectedProblem.constraints.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Constraints</h4>
                    <ul className="mt-2 list-disc list-inside space-y-1 text-xs text-slate-600 font-mono">
                      {selectedProblem.constraints.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* System Bridges */}
                <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                  {selectedProblem.topic && (
                    <button
                      onClick={() => navigate("/learning", { state: { topic: selectedProblem.topic } })}
                      className="text-xs px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-medium transition"
                    >
                      Learn {selectedProblem.topic} &rarr;
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setTopicFilter(selectedProblem.topic || "");
                      setSelectedProblem(null);
                    }}
                    className="text-xs px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium transition"
                  >
                    Practice Similar &rarr;
                  </button>
                  <button
                    onClick={() => navigate("/interview-prep")}
                    className="text-xs px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium transition"
                  >
                    Practice Interview &rarr;
                  </button>
                </div>
              </div>

              {/* RIGHT: CODE EDITOR & EXECUTION RESULTS */}
              <div className="space-y-4">
                {/* Code Editor Container */}
                <div className="relative">
                  <CodeEditor
                    language={language}
                    value={code}
                    onChange={handleCodeChange}
                    height="420px"
                  />
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleExecute("run")}
                      disabled={isExecuting || !executionCapability?.available || !executionCapability?.isReal}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition shadow-2xs flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {isExecuting && executingAction === "run" ? (
                        <>
                          <span className="animate-spin text-sm">⌛</span> Running...
                        </>
                      ) : (
                        <>
                          <span>▶</span> Run Code
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => handleExecute("submit")}
                      disabled={isExecuting || !executionCapability?.available || !executionCapability?.isReal}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {isExecuting && executingAction === "submit" ? (
                        <>
                          <span className="animate-spin text-sm">⌛</span> Submitting...
                        </>
                      ) : (
                        <>
                          <span>✔</span> Submit
                        </>
                      )}
                    </button>
                  </div>

                  {/* AI Support Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsHintOpen(true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition"
                      aria-label="Get Hint"
                    >
                      💡 Get Hint
                    </button>

                    {executionResult && (
                      <button
                        onClick={() => setIsAiReviewOpen(true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition"
                        aria-label="AI Code Review"
                      >
                        ⭐ AI Code Review
                      </button>
                    )}

                    {executionResult && executionResult.status !== "accepted" && (
                      <button
                        onClick={() => setIsDebugOpen(true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition"
                        aria-label="Help Me Debug"
                      >
                        🔍 Help Me Debug
                      </button>
                    )}

                    {executionResult && executionResult.status === "accepted" && (
                      <button
                        onClick={() => setIsExplainOpen(true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition"
                        aria-label="Explain Solution"
                      >
                        📖 Explain Solution
                      </button>
                    )}
                  </div>
                </div>

                {/* Error Banner */}
                {executionError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <span>⚠️</span> Execution Failed
                    </div>
                    <div>{executionError}</div>
                  </div>
                )}

                {/* Test Results Panel */}
                {executionResult && (
                  <div
                    className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-4"
                    data-testid="test-results-panel"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        {executionResult.mode === "submit" ? (
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                              getStatusBadge(executionResult.status).class
                            }`}
                          >
                            <span>{getStatusBadge(executionResult.status).icon}</span>
                            <span>{getStatusBadge(executionResult.status).text}</span>
                          </span>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                              executionResult.visiblePassed === executionResult.visibleTotal &&
                              executionResult.visibleTotal > 0
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {executionResult.visiblePassed === executionResult.visibleTotal &&
                            executionResult.visibleTotal > 0
                              ? `✅ ${executionResult.visiblePassed} / ${executionResult.visibleTotal} visible tests passed`
                              : `❌ ${executionResult.visiblePassed} / ${executionResult.visibleTotal} visible tests passed`}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
                        {executionResult.executionTimeMs !== null && (
                          <span>Runtime: {executionResult.executionTimeMs} ms</span>
                        )}
                        {executionResult.memoryUsedMb !== null && (
                          <span>Memory: {executionResult.memoryUsedMb} MB</span>
                        )}
                      </div>
                    </div>

                    {/* Submit Breakdown: Visible vs Hidden */}
                    {executionResult.mode === "submit" && (
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                          <span className="text-slate-500">Visible Tests: </span>
                          <span className="font-bold text-slate-800">
                            {executionResult.visiblePassed} / {executionResult.visibleTotal}
                          </span>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                          <span className="text-slate-500">Hidden Tests: </span>
                          <span className="font-bold text-slate-800">
                            {executionResult.hiddenPassed} / {executionResult.hiddenTotal}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Failed Test Cases Progressive Detail */}
                    {Array.isArray(executionResult.visibleTests) &&
                      executionResult.visibleTests.some((t) => !t.passed) && (
                        <div className="space-y-3 pt-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-rose-600">
                            Failed Test Cases:
                          </div>
                          {executionResult.visibleTests
                            .filter((t) => !t.passed)
                            .map((t, idx) => (
                              <div
                                key={idx}
                                className="bg-rose-50/60 rounded-xl p-3 border border-rose-200 space-y-1.5 text-xs font-mono"
                              >
                                <div className="font-bold text-rose-800">
                                  Test Case {t.testCaseIndex !== undefined ? t.testCaseIndex + 1 : idx + 1}
                                </div>
                                <div>
                                  <span className="text-slate-500">Input: </span>
                                  <span className="text-slate-900">{t.input || "N/A"}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Expected: </span>
                                  <span className="text-emerald-700">{t.expectedOutput || "N/A"}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Actual: </span>
                                  <span className="text-rose-700">{t.actualOutput || "None"}</span>
                                </div>
                                {t.error && (
                                  <div className="text-rose-600 font-sans text-2xs pt-1">
                                    <strong>Error:</strong> {t.error}
                                  </div>
                                )}
                              </div>
                            ))}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* PROBLEM DISCOVERY VIEW (Default)                                         */
          /* ========================================================================= */
          <div className="space-y-6">
            {/* Search & Compact Filter Controls */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-wrap items-center justify-between gap-4">
              {/* Search Bar */}
              <div className="w-full min-w-0 sm:flex-1 sm:min-w-[240px]">
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-sm">
                    🔍
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search problems by title, topic, or keyword..."
                    aria-label="Search problems"
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none transition"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto min-w-0">
                {/* Difficulty Pills */}
                <div className="flex flex-wrap items-center rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-semibold max-w-full">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.value}
                      onClick={() => setDifficultyFilter(d.value)}
                      className={`px-2.5 sm:px-3 py-1 rounded-lg transition whitespace-nowrap ${
                        difficultyFilter === d.value
                          ? "bg-white text-indigo-700 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                {/* Topic Dropdown */}
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  aria-label="Topic filter"
                  className="w-full sm:w-auto min-w-0 max-w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
                >
                  {TOPICS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Problem List Grid */}
            {loadingProblems ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center space-y-3">
                <div className="animate-spin text-2xl text-indigo-600">⌛</div>
                <div className="text-sm font-semibold text-slate-700">Loading coding problems...</div>
              </div>
            ) : problemsError ? (
              <div className="bg-rose-50 rounded-2xl border border-rose-200 p-8 text-center space-y-3">
                <div className="text-xl">⚠️</div>
                <div className="text-sm font-semibold text-rose-800">{problemsError}</div>
                <button
                  onClick={loadProblems}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                >
                  Retry
                </button>
              </div>
            ) : filteredProblems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center space-y-3">
                <div className="text-3xl text-slate-400">📂</div>
                <h3 className="text-sm font-bold text-slate-800">No coding problems available.</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Try adjusting your search query, difficulty, or topic filter to find available practice problems.
                </p>
                {(searchQuery || difficultyFilter || topicFilter) && (
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setDifficultyFilter("");
                      setTopicFilter("");
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProblems.map((prob) => {
                  const pId = prob._id || prob.problemId || prob.id;
                  return (
                    <div
                      key={pId}
                      className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between hover:border-indigo-300 hover:shadow-sm transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900 line-clamp-1">{prob.title}</h3>
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-medium border shrink-0 ${getDifficultyBadge(
                              prob.difficulty
                            )}`}
                          >
                            {prob.difficulty || "medium"}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {prob.description}
                        </p>

                        <div className="flex flex-wrap gap-1.5">
                          {prob.isCustom && (
                            <span className="text-2xs px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-semibold">
                              Custom
                            </span>
                          )}
                          {prob.topic && (
                            <span className="text-2xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                              {prob.topic}
                            </span>
                          )}
                          {prob.subTopic && (
                            <span className="text-2xs px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600 font-medium">
                              {prob.subTopic}
                            </span>
                          )}
                          {prob.interviewLevel && (
                            <span className="text-2xs px-2 py-0.5 rounded-md bg-slate-50 text-slate-500 font-medium">
                              {prob.interviewLevel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-2xs text-slate-400">
                          {Array.isArray(prob.supportedLanguages) && prob.supportedLanguages.length > 0
                            ? prob.supportedLanguages.join(", ")
                            : "Multi-language"}
                        </span>
                        <button
                          onClick={() => handleSelectProblem(prob)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white transition shadow-2xs"
                        >
                          Start Coding &rarr;
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* DRAWER: AI CODE REVIEW                                                    */}
      {/* ========================================================================= */}
      {isAiReviewOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-label="AI Code Review"
        >
          <div className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⭐</span>
                  <h3 className="text-base font-bold text-slate-900">AI Code Review</h3>
                </div>
                <button
                  onClick={() => setIsAiReviewOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                  aria-label="Close Review"
                >
                  ✕
                </button>
              </div>

              {executionResult?.aiReview && !executionResult.aiReview.error ? (
                <div className="space-y-4 text-xs">
                  {/* Summary */}
                  {executionResult.aiReview.summary && (
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                      <div className="font-bold text-slate-800 mb-1">Correctness & Overview</div>
                      <div className="text-slate-600 leading-relaxed">{executionResult.aiReview.summary}</div>
                    </div>
                  )}

                  {/* Complexity */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                      <div className="text-2xs font-bold text-blue-800 uppercase">Time Complexity</div>
                      <div className="text-sm font-black text-blue-950 mt-0.5">
                        {executionResult.aiReview.timeComplexity || "O(n)"}
                      </div>
                    </div>
                    <div className="bg-purple-50 p-3 rounded-xl border border-purple-200">
                      <div className="text-2xs font-bold text-purple-800 uppercase">Space Complexity</div>
                      <div className="text-sm font-black text-purple-950 mt-0.5">
                        {executionResult.aiReview.spaceComplexity || "O(n)"}
                      </div>
                    </div>
                  </div>

                  {/* Code Quality */}
                  {executionResult.aiReview.codeQuality && (
                    <div>
                      <span className="font-bold text-slate-700">Code Quality: </span>
                      <span className="text-slate-600">{executionResult.aiReview.codeQuality}</span>
                    </div>
                  )}

                  {/* Strengths */}
                  {Array.isArray(executionResult.aiReview.strengths) &&
                    executionResult.aiReview.strengths.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-bold text-emerald-800">Strengths:</div>
                        <ul className="space-y-1 text-slate-700">
                          {executionResult.aiReview.strengths.map((s, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-emerald-600 font-bold">✓</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {/* Key Improvements */}
                  {Array.isArray(executionResult.aiReview.improvements) &&
                    executionResult.aiReview.improvements.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-bold text-amber-800">Potential Improvements:</div>
                        <ul className="space-y-1 text-slate-700">
                          {executionResult.aiReview.improvements.map((imp, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-amber-600 font-bold">•</span>
                              <span>{imp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {/* Recommendation */}
                  {executionResult.aiReview.suggestion && (
                    <div className="bg-indigo-50 p-3.5 rounded-xl border border-indigo-200 text-indigo-950">
                      <span className="font-bold">Suggestion: </span>
                      <span>{executionResult.aiReview.suggestion}</span>
                    </div>
                  )}
                </div>
              ) : executionResult ? (
                <div className="space-y-4 text-xs">
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="font-bold text-slate-800 mb-1">Correctness & Overview</div>
                    <div className="text-slate-600 leading-relaxed">
                      {executionResult.status === "accepted"
                        ? "Your solution passed all validation constraints and demonstrates a solid algorithmic foundation."
                        : "Your solution has been evaluated. Review the failed test cases to refine edge case handling and data structure lookups."}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                      <div className="text-2xs font-bold text-blue-800 uppercase">Estimated Time</div>
                      <div className="text-sm font-black text-blue-950 mt-0.5">O(n)</div>
                    </div>
                    <div className="bg-purple-50 p-3 rounded-xl border border-purple-200">
                      <div className="text-2xs font-bold text-purple-800 uppercase">Estimated Space</div>
                      <div className="text-sm font-black text-purple-950 mt-0.5">O(n)</div>
                    </div>
                  </div>
                  <div className="bg-indigo-50 p-3.5 rounded-xl border border-indigo-200 text-indigo-950">
                    <span className="font-bold">Recommendation: </span>
                    <span>Leverage a lookup table or single-pass iteration to minimize traversal overhead.</span>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-6 text-center">
                  Review will be generated automatically upon code evaluation.
                </div>
              )}

            </div>

            {/* Drawer Actions */}
            <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
              <button
                onClick={() => {
                  setIsAiReviewOpen(false);
                  setIsExplainOpen(true);
                }}
                className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                Explain More &rarr;
              </button>
              <button
                onClick={() => {
                  setIsAiReviewOpen(false);
                  setIsHintOpen(true);
                }}
                className="w-full py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100"
              >
                Show Hint &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DRAWER: PROGRESSIVE 3-TIER HINT                                           */}
      {/* ========================================================================= */}
      {isHintOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-label="Coding Hints"
        >
          <div className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">💡</span>
                  <h3 className="text-base font-bold text-slate-900">Progressive Hints</h3>
                </div>
                <button
                  onClick={() => setIsHintOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                  aria-label="Close Hints"
                >
                  ✕
                </button>
              </div>

              <div className="text-xs text-slate-500">
                Unlock hints step-by-step to build your problem-solving instinct without spoiling the full solution.
              </div>

              {/* Tiers List */}
              <div className="space-y-3">
                {/* Hint 1 */}
                <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200 space-y-1">
                  <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <span>Hint 1: Intuition</span>
                  </div>
                  <div className="text-xs text-amber-950 leading-relaxed">{problemHints[0]}</div>
                </div>

                {/* Hint 2 */}
                {currentHintTier >= 2 ? (
                  <div className="bg-indigo-50/70 rounded-xl p-3.5 border border-indigo-200 space-y-1">
                    <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      <span>Hint 2: Data Structure</span>
                    </div>
                    <div className="text-xs text-indigo-950 leading-relaxed">{problemHints[1]}</div>
                  </div>
                ) : (
                  <button
                    onClick={() => setCurrentHintTier(2)}
                    className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:border-indigo-400 hover:text-indigo-600 transition"
                  >
                    + Reveal Hint 2 (Data Structure)
                  </button>
                )}

                {/* Hint 3 */}
                {currentHintTier >= 3 ? (
                  <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200 space-y-1">
                    <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <span>Hint 3: Implementation Strategy</span>
                    </div>
                    <div className="text-xs text-emerald-950 leading-relaxed">{problemHints[2]}</div>
                  </div>
                ) : (
                  currentHintTier >= 2 && (
                    <button
                      onClick={() => setCurrentHintTier(3)}
                      className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:border-emerald-400 hover:text-emerald-600 transition"
                    >
                      + Reveal Hint 3 (Algorithm Strategy)
                    </button>
                  )
                )}
              </div>
            </div>

            <button
              onClick={() => setIsHintOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              Close Hints
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DRAWER: DEBUGGING HELP                                                    */}
      {/* ========================================================================= */}
      {isDebugOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-label="Debugging Guidance"
        >
          <div className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">🔍</span>
                  <h3 className="text-base font-bold text-slate-900">Debugging Guidance</h3>
                </div>
                <button
                  onClick={() => setIsDebugOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                  aria-label="Close Debugging"
                >
                  ✕
                </button>
              </div>

              {/* What Failed */}
              <div className="bg-rose-50 p-3.5 rounded-xl border border-rose-200 space-y-1.5 text-xs text-rose-950">
                <div className="font-bold flex items-center gap-1.5 text-rose-800">
                  <span>What Failed?</span>
                </div>
                <div>
                  Your solution did not match the expected output on one or more test cases. CareerForge does not
                  automatically rewrite your code—use the checklist below to pinpoint the bug.
                </div>
              </div>

              {/* Why it may be happening */}
              <div className="space-y-2 text-xs">
                <div className="font-bold text-slate-800">Probable Root Causes:</div>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>Off-by-one errors in loop boundaries or slices.</li>
                  <li>Edge cases: empty inputs, duplicate numbers, or single-element arrays.</li>
                  <li>Returning elements instead of required indices, or 1-indexed vs 0-indexed values.</li>
                  <li>Mutable state carrying over between iterations or helper calls.</li>
                </ul>
              </div>

              {/* What to Inspect */}
              <div className="space-y-2 text-xs">
                <div className="font-bold text-slate-800">Checklist to Inspect:</div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-slate-700">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="rounded text-indigo-600" />
                    <span>Does it handle negative target values or zeroes?</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="rounded text-indigo-600" />
                    <span>Are keys in your lookup structure collision-safe?</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="rounded text-indigo-600" />
                    <span>Is the return type an array/list matching the signature?</span>
                  </label>
                </div>
              </div>

              {/* Recommended Approach */}
              <div className="bg-indigo-50 p-3.5 rounded-xl border border-indigo-100 text-xs text-indigo-900 space-y-1">
                <div className="font-bold">Suggested Debugging Steps:</div>
                <div>1. Trace the failing test case step-by-step with pen and paper.</div>
                <div>2. Verify what values are stored in your lookup structure on each step.</div>
                <div>3. Re-run after applying your correction.</div>
              </div>
            </div>

            <button
              onClick={() => setIsDebugOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              Back to Code
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DRAWER: SOLUTION EXPLANATION                                              */}
      {/* ========================================================================= */}
      {isExplainOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-label="Solution Explanation"
        >
          <div className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">📖</span>
                  <h3 className="text-base font-bold text-slate-900">Solution Explanation</h3>
                </div>
                <button
                  onClick={() => setIsExplainOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                  aria-label="Close Explanation"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-800">Approach</div>
                  <div className="text-slate-600 leading-relaxed">
                    By maintaining a lookup table (Hash Map) as we traverse the collection, we achieve linear time
                    complexity. For each element, we immediately check if its complement exists in our table before
                    storing the current index.
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-slate-800">Complexity Analysis:</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-100">
                      <div className="text-2xs font-bold text-blue-800 uppercase">Time</div>
                      <div className="text-xs font-semibold text-blue-900">O(n) - Single pass</div>
                    </div>
                    <div className="bg-purple-50 p-2.5 rounded-xl border border-purple-100">
                      <div className="text-2xs font-bold text-purple-800 uppercase">Space</div>
                      <div className="text-xs font-semibold text-purple-900">O(n) - Hash table</div>
                    </div>
                  </div>
                </div>

                <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-emerald-950 space-y-1">
                  <div className="font-bold">Key Takeaway:</div>
                  <div>Trading space for time using a hash map turns an O(n²) brute-force search into O(n).</div>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsExplainOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              Done Reading
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DRAWER: CODING HISTORY                                                    */}
      {/* ========================================================================= */}
      {isHistoryOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-label="Coding History"
        >
          <div className="w-full max-w-lg bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">📜</span>
                  <h3 className="text-base font-bold text-slate-900">Submission History</h3>
                </div>
                <button
                  onClick={() => setIsHistoryOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                  aria-label="Close History"
                >
                  ✕
                </button>
              </div>

              {loadingHistory ? (
                <div className="text-center py-12 text-slate-400 text-xs">Loading history...</div>
              ) : historyData.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs space-y-2">
                  <div className="text-2xl">📝</div>
                  <div>Your solved problems and submissions will appear here.</div>
                </div>
              ) : (
                <div className="space-y-3">
                  {historyData.map((sub, idx) => {
                    const badge = getStatusBadge(sub.status);
                    const subId = sub._id || sub.submissionId || idx;
                    const date = sub.createdAt || sub.submittedAt ? new Date(sub.createdAt || sub.submittedAt).toLocaleDateString() : "Recent";
                    return (
                      <div
                        key={subId}
                        className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="font-bold text-slate-800">
                            {sub.problemId?.title || sub.title || "Coding Problem"}
                          </div>
                          <div className="text-2xs text-slate-500 flex items-center gap-2">
                            <span className="font-medium text-slate-600 uppercase">{sub.language}</span>
                            <span>•</span>
                            <span>{date}</span>
                            {sub.executionTimeMs !== null && sub.executionTimeMs !== undefined && (
                              <>
                                <span>•</span>
                                <span>{sub.executionTimeMs} ms</span>
                              </>
                            )}
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-2xs font-bold border shrink-0 ${badge.class}`}
                        >
                          {badge.text}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              onClick={() => setIsHistoryOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CODING PROGRESS                                                    */}
      {/* ========================================================================= */}
      {isProgressOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-label="Coding Progress"
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">📊</span>
                <h3 className="text-base font-bold text-slate-900">Coding Progress</h3>
              </div>
              <button
                onClick={() => setIsProgressOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                aria-label="Close Progress"
              >
                ✕
              </button>
            </div>

            {loadingStats || loadingHistory ? (
              <div className="text-center py-8 text-xs text-slate-400">Loading progress...</div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Stats Breakdown */}
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100">
                    <div className="text-2xs font-bold text-emerald-800 uppercase">Easy</div>
                    <div className="text-lg font-black text-emerald-950 mt-1">
                      {statsData?.easy ?? historyData.filter((h) => h.status === "accepted" && h.problemId?.difficulty === "easy").length}
                    </div>
                  </div>
                  <div className="bg-amber-50 p-3 rounded-xl border border-amber-100">
                    <div className="text-2xs font-bold text-amber-800 uppercase">Medium</div>
                    <div className="text-lg font-black text-amber-950 mt-1">
                      {statsData?.medium ?? historyData.filter((h) => h.status === "accepted" && h.problemId?.difficulty === "medium").length}
                    </div>
                  </div>
                  <div className="bg-rose-50 p-3 rounded-xl border border-rose-100">
                    <div className="text-2xs font-bold text-rose-800 uppercase">Hard</div>
                    <div className="text-lg font-black text-rose-950 mt-1">
                      {statsData?.hard ?? historyData.filter((h) => h.status === "accepted" && h.problemId?.difficulty === "hard").length}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                  <span className="font-medium text-slate-700">Total Problems Attempted:</span>
                  <span className="font-bold text-slate-900 text-sm">{statsData?.totalAttempts ?? historyData.length}</span>
                </div>

                <div className="bg-indigo-50 p-3.5 rounded-xl border border-indigo-100 flex items-center justify-between">
                  <span className="font-medium text-indigo-900">Total Accepted Solutions:</span>
                  <span className="font-bold text-indigo-950 text-sm">
                    {statsData?.accepted ?? historyData.filter((h) => h.status === "accepted").length}
                  </span>
                </div>
              </div>
            )}

            <button
              onClick={() => setIsProgressOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CREATE CUSTOM PROBLEM                                              */}
      {/* ========================================================================= */}
      {isCreateModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Create Custom Problem"
            data-testid="create-custom-problem-modal"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsCreateModalOpen(false);
                setCreateCustomError("");
              }
            }}
          >
          <div
            className="flex flex-col w-full sm:max-w-2xl bg-white shadow-2xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] sm:max-h-[85vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header (Pinned) */}
            <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 font-bold text-base">
                  +
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Create Custom Problem</h3>
                  <p className="text-xs text-slate-500">
                    Define custom test cases, format rules, and starter templates.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setCreateCustomError("");
                }}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1.5 rounded-lg hover:bg-slate-100 transition"
                aria-label="Close Modal"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleCreateCustomProblemSubmit}
              className="flex flex-col flex-1 min-h-0 overflow-hidden"
            >
              {/* Scrollable Form Body */}
              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 text-xs">
                {/* Error Alert */}
                {createCustomError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center gap-2">
                    <span>⚠️</span>
                    <span>{createCustomError}</span>
                  </div>
                )}
              {/* Title */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Problem Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Find Kth Smallest Element in Matrix"
                  value={customProblemForm.title}
                  onChange={(e) => handleCustomFormChange("title", e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800"
                />
              </div>

              {/* Topic & Subtopic */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Topic / Category</label>
                  <select
                    value={customProblemForm.topic}
                    onChange={(e) => handleCustomFormChange("topic", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 bg-white"
                  >
                    <option value="arrays">Arrays</option>
                    <option value="strings">Strings</option>
                    <option value="patterns">Patterns</option>
                    <option value="numbers">Numbers & Math</option>
                    <option value="two-pointers">Two Pointers</option>
                    <option value="sliding-window">Sliding Window</option>
                    <option value="binary-search">Binary Search</option>
                    <option value="sorting">Sorting</option>
                    <option value="hashmap">HashMap</option>
                    <option value="stack">Stack</option>
                    <option value="queue">Queue</option>
                    <option value="linked-list">Linked List</option>
                    <option value="recursion">Recursion</option>
                    <option value="trees">Trees</option>
                    <option value="graphs">Graphs</option>
                    <option value="dynamic-programming">Dynamic Programming</option>
                    <option value="sql">SQL</option>
                    <option value="basics">Basics</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subtopic (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. matrix-traversal"
                    value={customProblemForm.subTopic}
                    onChange={(e) => handleCustomFormChange("subTopic", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800"
                  />
                </div>
              </div>

              {/* Difficulty & Level */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={customProblemForm.difficulty}
                    onChange={(e) => handleCustomFormChange("difficulty", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 bg-white"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Level</label>
                  <select
                    value={customProblemForm.interviewLevel}
                    onChange={(e) => handleCustomFormChange("interviewLevel", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 bg-white"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="junior">Junior</option>
                    <option value="mid">Mid-Level</option>
                    <option value="senior">Senior</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Problem Statement <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Describe the problem, input format, constraints, and requirements..."
                  value={customProblemForm.description}
                  onChange={(e) => handleCustomFormChange("description", e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 font-sans"
                />
              </div>

              {/* Formats & Constraints */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Input Format (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Comma-separated integers"
                    value={customProblemForm.inputFormat}
                    onChange={(e) => handleCustomFormChange("inputFormat", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Output Format (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Integer result"
                    value={customProblemForm.outputFormat}
                    onChange={(e) => handleCustomFormChange("outputFormat", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Constraints (one per line)</label>
                <textarea
                  rows={2}
                  placeholder="1 <= n <= 10^5&#10;-1000 <= nums[i] <= 1000"
                  value={customProblemForm.constraints}
                  onChange={(e) => handleCustomFormChange("constraints", e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 font-mono text-2xs"
                />
              </div>

              {/* Starter Code */}
              <div className="space-y-3 pt-1">
                <div className="font-semibold text-slate-800">Starter Code Templates</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-2xs font-semibold text-slate-500 mb-1">Python Template</label>
                    <textarea
                      rows={3}
                      value={customProblemForm.pythonStarter}
                      onChange={(e) => handleCustomFormChange("pythonStarter", e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 font-mono text-2xs bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-semibold text-slate-500 mb-1">JavaScript Template</label>
                    <textarea
                      rows={3}
                      value={customProblemForm.javascriptStarter}
                      onChange={(e) => handleCustomFormChange("javascriptStarter", e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none text-slate-800 font-mono text-2xs bg-slate-50"
                    />
                  </div>
                </div>
              </div>

              {/* Test Cases */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-800">Test Cases</div>
                    <p className="text-2xs text-slate-500">
                      Provide at least one visible test case and one hidden evaluation test case.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTestCase}
                    className="px-2.5 py-1 text-2xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                  >
                    + Add Test Case
                  </button>
                </div>

                <div className="space-y-3">
                  {customProblemForm.testCases.map((tc, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200 space-y-2 relative"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 text-2xs uppercase tracking-wider">
                          Test Case #{idx + 1} {tc.isHidden ? "(Hidden)" : "(Visible)"}
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 cursor-pointer text-2xs text-slate-600 font-medium">
                            <input
                              type="checkbox"
                              checked={tc.isHidden}
                              onChange={(e) => handleTestCaseChange(idx, "isHidden", e.target.checked)}
                              className="rounded text-indigo-600 focus:ring-indigo-500"
                            />
                            Hidden Test Case
                          </label>
                          {customProblemForm.testCases.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTestCase(idx)}
                              className="text-slate-400 hover:text-rose-600 font-bold text-xs"
                              title="Remove test case"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-2xs text-slate-500 mb-0.5">Input (stdin / arguments)</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. 5 or 1,2,3"
                            value={tc.input}
                            onChange={(e) => handleTestCaseChange(idx, "input", e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-2xs text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-2xs text-slate-500 mb-0.5">Expected Output (stdout)</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. 120 or 6"
                            value={tc.expectedOutput}
                            onChange={(e) => handleTestCaseChange(idx, "expectedOutput", e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-2xs text-slate-800"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              </div>

              {/* Modal Actions Footer (Pinned) */}
              <div className="flex-shrink-0 flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 bg-slate-50/80">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setCreateCustomError("");
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCustomProblem}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {creatingCustomProblem ? (
                    <>
                      <span className="animate-spin text-xs">⌛</span>
                      <span>Creating...</span>
                    </>
                  ) : (
                    <span>Create Problem</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
