import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams, useLocation, useParams } from "react-router-dom";
import {
  FiActivity,
  FiArrowRight,
  FiBookOpen,
  FiBookmark,
  FiCompass,
  FiCpu,
  FiExternalLink,
  FiGitBranch,
  FiGlobe,
  FiHome,
  FiLayers,
  FiMenu,
  FiMessageCircle,
  FiPlus,
  FiRefreshCw,
  FiSend,
  FiStar,
  FiVideo,
  FiX,
  FiZap,
} from "react-icons/fi";
import learningHubService from "../services/learningHub.service";
import learningService from "../services/learning.service";
import { Button, Badge, Card } from "../components/ui/DesignSystem";
import DynamicLessonBlock from "../components/learningHub/DynamicLessonBlock";
import VisualKnowledgeExplorer from "../components/learningHub/VisualKnowledgeExplorer";
import LearningActivityPanel from "../components/learningHub/LearningActivityPanel";
import DigitalLibraryView from "../components/learningHub/DigitalLibraryView";
import YouTubeLearningPanel from "../components/learningHub/YouTubeLearningPanel";
import QuestionBankHub from "../components/learning/questionBank/QuestionBankHub";
import { validateYouTubeUrl } from "../services/youtubeTutor";
import { getSafeExternalUrl } from "../utils/safeExternalUrl";

const STAGE_META = {
  knowledge_demonstrated: { label: "Knowledge Demonstrated", tone: "emerald" },
  assessment_completed: { label: "Assessment Completed", tone: "indigo" },
  exercise_attempted: { label: "Exercise Attempted", tone: "amber" },
  studied: { label: "Studied", tone: "slate" },
  opened: { label: "Opened", tone: "slate" },
  none: { label: "Not Started", tone: "slate" },
};

const NAV_TABS = [
  { id: "home", label: "Home", icon: FiHome },
  { id: "studio", label: "AI Studio", icon: FiMessageCircle },
  { id: "library", label: "Digital Library", icon: FiBookmark },
  { id: "explore", label: "Visuals & Explore", icon: FiCompass },
  { id: "youtube", label: "YouTube Agent", icon: FiVideo },
  { id: "question-bank", label: "Question Bank", icon: FiLayers },
];

export function LearningHubPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { tech, topicSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const queryTab = searchParams.get("tab") || "";
  const querySkill = searchParams.get("skill") || location.state?.topic || "";
  const dynamicTopic = topicSlug || tech || "";

  const validTabs = ["home", "studio", "library", "explore", "youtube", "question-bank"];
  const [fallbackView, setFallbackView] = useState(() => {
    if (queryTab && validTabs.includes(queryTab)) return queryTab;
    if (dynamicTopic || querySkill) return "studio";
    return "home";
  });
  const activeView = queryTab && validTabs.includes(queryTab) ? queryTab : fallbackView;

  // Overview / Personal Intelligence state
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");

  // Home AI Prompt
  const [homePrompt, setHomePrompt] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("auto");

  // Studio conversation state
  const [conversations, setConversations] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [studioInput, setStudioInput] = useState("");
  const [studioLoading, setStudioLoading] = useState(false);
  const [studioError, setStudioError] = useState("");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Active inline Learn-by-Doing runner inside Studio
  const [activeActivity, setActiveActivity] = useState(null);
  const [activityGenerating, setActivityGenerating] = useState(false);
  const [showActivityPanel, setShowActivityPanel] = useState(false);

  // Explore & Visuals tab state
  const [exploreQuery, setExploreQuery] = useState("");
  const [exploreDiagramType, setExploreDiagramType] = useState("concept_map");
  const [exploreDiagram, setExploreDiagram] = useState(null);
  const [exploreResources, setExploreResources] = useState([]);
  const [exploreLiveMsg, setExploreLiveMsg] = useState("");
  const [exploreLoading, setExploreLoading] = useState(false);

  // YouTube handoff URL if user pasted a YT link into main AI prompt
  const [pendingYoutubeUrl, setPendingYoutubeUrl] = useState("");

  const studioBottomRef = useRef(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(""), 3000);
  };

  const loadOverviewAndHistory = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const [ov, convs] = await Promise.all([
        learningHubService.getOverview(),
        learningService.getTutorConversations().catch(() => []),
      ]);
      setOverview(ov || null);
      setConversations(
        Array.isArray(convs) && convs.length > 0
          ? convs
          : ov?.recentConversations || []
      );
    } catch (err) {
      setOverviewError(
        err?.response?.data?.message || err?.message || "Unable to load Learning Hub overview."
      );
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadOverviewAndHistory();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOverviewAndHistory]);

  const handleSwitchView = (viewId) => {
    setFallbackView(viewId);
    const nextParams = new URLSearchParams(searchParams);
    if (viewId === "home") nextParams.delete("tab");
    else nextParams.set("tab", viewId);
    setSearchParams(nextParams, { replace: true });
  };

  const handleAskStudio = async (promptText, options = {}) => {
    const text = String(promptText || "").trim();
    if (!text || studioLoading) return;

    // Detect YouTube URL pasted directly into prompt
    if (/youtube\.com\/|youtu\.be\//i.test(text)) {
      const ytCheck = validateYouTubeUrl(text);
      if (ytCheck.isValid) {
        setPendingYoutubeUrl(text);
        handleSwitchView("youtube");
        return;
      }
    }

    handleSwitchView("studio");
    setStudioLoading(true);
    setStudioError("");
    setShowActivityPanel(false);

    const targetSessionId =
      options.newSession === true ? null : options.sessionId ?? activeSession?.sessionId ?? null;

    // Optimistic append when continuing existing session
    if (targetSessionId && activeSession) {
      setActiveSession((prev) =>
        prev
          ? {
              ...prev,
              conversationMessages: [
                ...(prev.conversationMessages || prev.messages || []),
                { role: "user", content: text, kind: "message", createdAt: new Date().toISOString() },
              ],
            }
          : prev
      );
    }

    try {
      const res = await learningHubService.askStudio({
        sessionId: targetSessionId,
        message: text,
        topic: options.topic || (options.newSession ? "" : activeSession?.title || activeSession?.topic || ""),
        level: options.level || selectedLevel,
        mode: options.mode || "auto",
        includeResources: true,
      });

      const updatedConv = res?.conversation || {
        sessionId: res?.sessionId,
        title: res?.topic,
        topic: res?.topic,
        level: res?.level || "beginner",
        conversationMessages: [
          { role: "user", content: text, kind: "message", createdAt: new Date().toISOString() },
          res?.message,
        ].filter(Boolean),
      };

      setActiveSession(updatedConv);
      setStudioInput("");
      await loadOverviewAndHistory();
      window.setTimeout(() => {
        studioBottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
      }, 60);
    } catch (err) {
      setStudioError(
        err?.response?.data?.message || err?.message || "The AI tutor could not answer right now. Please try again."
      );
    } finally {
      setStudioLoading(false);
    }
  };

  // Auto-seed Studio when deep-linked with /learning/topic/:slug or ?skill=...
  const seededRouteRef = useRef("");
  useEffect(() => {
    const targetSeed = (dynamicTopic || querySkill || "").replace(/-/g, " ").trim();
    if (!targetSeed || queryTab === "question-bank") return;
    if (seededRouteRef.current === targetSeed) return;
    seededRouteRef.current = targetSeed;
    const timer = window.setTimeout(() => {
      handleAskStudio(`Teach me ${targetSeed} step by step with practical examples`, {
        newSession: true,
        topic: targetSeed,
      });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dynamicTopic, querySkill, queryTab]);

  const handleOpenConversation = async (sessionId) => {
    setStudioLoading(true);
    setStudioError("");
    handleSwitchView("studio");
    setMobileSidebarOpen(false);
    try {
      const conv = await learningService.getTutorConversation(sessionId);
      setActiveSession(conv);
    } catch (err) {
      setStudioError(err?.response?.data?.message || "Unable to open this learning session.");
    } finally {
      setStudioLoading(false);
    }
  };

  const handleSaveToLibrary = async ({ type, title, topic, content, codeLanguage = "", diagramData = null }) => {
    try {
      const saved = await learningHubService.saveToLibrary({
        type,
        title,
        topic: topic || activeSession?.title || activeSession?.skill || "general",
        content,
        codeLanguage,
        diagramData,
        sourceKind: "ai_generated",
        linkedSessionId: activeSession?.sessionId || null,
      });
      showToast(
        saved?.duplicatePrevented
          ? `"${title}" is already in your Digital Library`
          : `Saved "${title}" to your Digital Library`
      );
      loadOverviewAndHistory();
    } catch (err) {
      setStudioError(err?.response?.data?.message || "Could not save item to Digital Library.");
    }
  };

  const handleStartActivity = async (activityType = "quiz") => {
    const topic = activeSession?.title || activeSession?.topic || "Programming";
    setActiveActivity(null);
    setActivityGenerating(true);
    setShowActivityPanel(true);
    try {
      const act = await learningHubService.generateActivity({
        sessionId: activeSession?.sessionId || null,
        activityType,
        topic,
        level: activeSession?.level || "beginner",
      });
      setActiveActivity(act);
    } catch (err) {
      setStudioError(err?.response?.data?.message || "Unable to start learning activity.");
    } finally {
      setActivityGenerating(false);
    }
  };

  const handleExploreSubmit = async (e, overrideType) => {
    e?.preventDefault?.();
    const q = exploreQuery.trim();
    if (!q) return;
    const targetType = overrideType || exploreDiagramType;
    setExploreLoading(true);
    setExploreLiveMsg("");
    try {
      const [visRes, discRes] = await Promise.all([
        learningHubService.generateVisual({ topic: q, diagramType: targetType, level: selectedLevel === "auto" ? "intermediate" : selectedLevel }),
        learningHubService.discoverResources({ query: q, topic: q, maxResults: 6, liveWeb: true }),
      ]);
      setExploreDiagram(visRes?.diagram || null);
      setExploreResources(discRes?.resources || []);
      setExploreLiveMsg(discRes?.disclaimer || "");
    } catch (err) {
      setExploreLiveMsg(err?.response?.data?.message || "Discovery encountered an error.");
    } finally {
      setExploreLoading(false);
    }
  };

  const suggestedTopics = overview?.suggestedTopics || [
    { label: "Python from Basics", prompt: "Teach me Python from the basics" },
    { label: "RAG Internals", prompt: "Explain how RAG works internally" },
    { label: "React Hooks", prompt: "Teach me React hooks with practical examples" },
    { label: "Database Indexing", prompt: "Explain database indexing with diagrams" },
    { label: "System Design", prompt: "Help me understand system design" },
    { label: "English Communication", prompt: "Teach me English communication" },
    { label: "Transformer Architecture", prompt: "Explain transformer architecture" },
    { label: "Production Node.js API", prompt: "Help me build a production-ready Node.js API" },
  ];

  const studioMessages = activeSession?.conversationMessages || activeSession?.messages || [];
  const studioTopic = activeSession?.title || activeSession?.topic || "New Learning Session";
  const intelligence = overview?.intelligence || {};
  const libraryStats = overview?.libraryStats || {};

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 text-slate-100">
      {/* Top Learning Hub Header & Primary Navigation */}
      <header className="rounded-2xl border border-slate-800 bg-[#0e1118] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-violet-400">
              LEARNING HUB 2.0 · DIGITAL LEARNING LIBRARY
            </p>
            <h1 className="text-xl sm:text-2xl font-black text-slate-100 mt-0.5">
              Ask anything. Learn anything. Practise anything.
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              AI Learning Studio, visual knowledge maps, verified external references, and your personal knowledge library.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="xs"
              className="!border-slate-700 !text-slate-200 hover:!bg-slate-800 w-full sm:w-auto"
              onClick={() => navigate("/practice")}
            >
              Adaptive Practice <FiArrowRight className="ml-1" />
            </Button>
            <Button
              variant="primary"
              size="xs"
              className="w-full sm:w-auto"
              onClick={() => {
                setActiveSession(null);
                handleSwitchView("studio");
              }}
            >
              <FiPlus className="mr-1" /> New Studio Session
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Learning Hub sections" className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchView(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#7659cf] text-white shadow-xs"
                    : "bg-[#141923] text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {toastMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-2.5 text-xs font-semibold text-emerald-200 flex items-center justify-between"
        >
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg("")} className="cursor-pointer">
            <FiX />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. AI-FIRST LEARNING HUB HOMEPAGE                                 */}
      {/* ================================================================= */}
      {activeView === "home" && (
        <div className="space-y-6">
          {/* Prominent AI Learning Prompt Hero */}
          <section className="rounded-2xl border border-violet-500/30 bg-[#101420] p-5 sm:p-7 space-y-5">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                <FiCpu /> AI Personal Tutor
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-100">
                What would you like to learn or master today?
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Ask any concept, paste a YouTube tutorial URL, request diagrams, or start an interactive lesson at your level.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskStudio(homePrompt, { newSession: true });
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                aria-label="Ask AI Learning Studio anything"
                value={homePrompt}
                onChange={(e) => setHomePrompt(e.target.value)}
                placeholder="Ask anything (e.g. Explain how RAG works internally, or paste a YouTube URL)..."
                className="flex-1 min-w-0 rounded-xl border border-slate-700 bg-[#0b0e14] px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <select
                aria-label="Target difficulty level"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#141923] px-3 py-3 text-xs font-semibold text-slate-200"
              >
                <option value="auto">Adaptive Level</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <Button variant="primary" size="md" type="submit" disabled={!homePrompt.trim() || studioLoading}>
                <FiSend className="mr-1.5" /> Start Learning
              </Button>
            </form>

            {/* Suggested Learning Prompts */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                Suggested Learning Prompts
              </span>
              <div className="flex flex-wrap gap-2">
                {suggestedTopics.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAskStudio(item.prompt, { newSession: true, level: item.level || "auto" })}
                    className="px-3 py-1.5 rounded-xl border border-slate-700/80 bg-[#141923] hover:border-violet-400 hover:bg-[#1a2030] text-xs font-semibold text-slate-200 transition cursor-pointer"
                  >
                    {item.prompt}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {overviewError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span>{overviewError}</span>
              <Button
                variant="outline"
                size="xs"
                className="!border-rose-400/50 !text-rose-100"
                onClick={loadOverviewAndHistory}
              >
                <FiRefreshCw className="mr-1" /> Retry
              </Button>
            </div>
          )}

          {/* Two-Column Continue Learning, Digital Library & Learning Intelligence */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5">
            {/* Left: Recent Conversations & Topics */}
            <div className="space-y-5">
              <Card className="p-5 border-slate-800 bg-[#0e1118] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-slate-100 flex items-center gap-2">
                    <FiMessageCircle className="text-violet-400" /> Recent Learning Conversations
                  </h3>
                  <Button
                    variant="outline"
                    size="xs"
                    className="!border-slate-700 !text-slate-300"
                    onClick={() => handleSwitchView("studio")}
                  >
                    Open Studio
                  </Button>
                </div>

                {overviewLoading ? (
                  <p className="text-xs text-slate-400">Loading recent sessions...</p>
                ) : (overview?.recentConversations || []).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No learning conversations yet. Ask your first question above to begin building persistent study memory.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(overview?.recentConversations || []).slice(0, 5).map((conv) => {
                      const stage = STAGE_META[conv.evidenceStage || "opened"] || STAGE_META.opened;
                      return (
                        <div
                          key={conv.sessionId}
                          className="rounded-xl border border-slate-800 bg-[#141923] p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-100 truncate">
                                {conv.topic}
                              </span>
                              <Badge tone={stage.tone} size="xs">
                                {stage.label}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {conv.preview}
                            </p>
                          </div>
                          <Button
                            variant="secondary"
                            size="xs"
                            className="shrink-0"
                            onClick={() => handleOpenConversation(conv.sessionId)}
                          >
                            Continue
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Recently Studied Topics */}
              <Card className="p-5 border-slate-800 bg-[#0e1118] space-y-3">
                <h3 className="text-sm font-black text-slate-100 flex items-center gap-2">
                  <FiBookOpen className="text-sky-400" /> Recently Studied Topics
                </h3>
                {(overview?.recentTopics || []).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Topics appear automatically as you study lessons and complete knowledge checks.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(overview?.recentTopics || []).slice(0, 6).map((t, i) => {
                      const st = STAGE_META[t.stage] || STAGE_META.opened;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            handleAskStudio(`Continue studying ${t.skill}`, {
                              newSession: true,
                              topic: t.skill,
                            })
                          }
                          className="text-left rounded-xl border border-slate-800 bg-[#141923] hover:border-violet-400/60 p-3 space-y-1 cursor-pointer transition"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-slate-100 truncate">
                              {t.skill}
                            </span>
                            <Badge tone={st.tone} size="xs">
                              {st.label}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {t.quizScore != null ? `Latest Check: ${t.quizScore}%` : "No knowledge check yet"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            {/* Right: Digital Library Shortcut & Personal Learning Intelligence */}
            <div className="space-y-5">
              <Card className="p-5 border-slate-800 bg-[#0e1118] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-slate-100 flex items-center gap-2">
                    <FiBookmark className="text-amber-400" /> Personal Digital Library
                  </h3>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => handleSwitchView("library")}
                  >
                    Open Library
                  </Button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2.5">
                    <span className="text-lg font-black text-slate-100 block">
                      {libraryStats.totalSaved ?? 0}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Saved Items
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2.5">
                    <span className="text-lg font-black text-amber-300 block">
                      {libraryStats.favoritesCount ?? 0}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Favorites
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2.5">
                    <span className="text-lg font-black text-violet-300 block">
                      {libraryStats.collectionsCount ?? 0}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Collections
                    </span>
                  </div>
                </div>

                {(libraryStats.recentSaved || []).length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {libraryStats.recentSaved.map((item) => (
                      <button
                        key={item.resourceId}
                        type="button"
                        onClick={() => handleSwitchView("library")}
                        className="w-full text-left px-3 py-2 rounded-lg bg-[#141923] hover:bg-[#1a2030] border border-slate-800 text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate font-semibold text-slate-200">{item.title}</span>
                        <Badge tone="slate" size="xs">
                          {item.type}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5 border-slate-800 bg-[#0e1118] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-slate-100 flex items-center gap-2">
                    <FiActivity className="text-emerald-400" /> Personal Learning Intelligence
                  </h3>
                  <Badge tone={intelligence.hasDemonstratedMastery ? "emerald" : "slate"} size="xs">
                    {intelligence.demonstratedCount ?? 0} Verified
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2">
                    <span className="text-base font-black text-slate-100 block">
                      {intelligence.openedCount ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400">Opened</span>
                  </div>
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2">
                    <span className="text-base font-black text-slate-100 block">
                      {intelligence.studiedCount ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400">Studied</span>
                  </div>
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2">
                    <span className="text-base font-black text-amber-300 block">
                      {intelligence.exercisesAttemptedCount ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400">Practiced</span>
                  </div>
                  <div className="rounded-xl bg-[#141923] border border-slate-800 p-2">
                    <span className="text-base font-black text-emerald-300 block">
                      {intelligence.demonstratedCount ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400">Demonstrated</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {intelligence.evidenceNotice ||
                    "Opening or reading lessons logs study activity only. Complete quizzes or exercises to demonstrate mastery."}
                </p>

                {Array.isArray(intelligence.weakConcepts) && intelligence.weakConcepts.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                      Weak Concepts Detected (Needs Practice)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {intelligence.weakConcepts.slice(0, 6).map((wc, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAskStudio(`Explain and quiz me on weak concept: ${wc}`, { newSession: true })}
                          className="px-2.5 py-1 rounded-lg bg-amber-950/50 border border-amber-500/30 text-[11px] text-amber-200 hover:border-amber-400 cursor-pointer text-left"
                        >
                          {wc}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(intelligence.recommendations || []).length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300 block">
                      Recommended Next Steps
                    </span>
                    {intelligence.recommendations.slice(0, 2).map((rec, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAskStudio(rec.prompt, { newSession: true })}
                        className="w-full text-left rounded-xl border border-slate-800 bg-[#141923] hover:border-violet-400 p-2.5 text-xs cursor-pointer"
                      >
                        <strong className="text-slate-100 block">{rec.title}</strong>
                        <span className="text-[11px] text-slate-400">{rec.reason}</span>
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 2. AI LEARNING STUDIO (CHATGPT-STYLE WORKSPACE)                   */}
      {/* ================================================================= */}
      {activeView === "studio" && (
        <div className="rounded-2xl border border-slate-800 bg-[#0b0d12] overflow-hidden grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] min-h-[640px]">
          {/* Mobile Sidebar Toggle Bar */}
          <div className="lg:hidden flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-[#0e1118]">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((p) => !p)}
              aria-expanded={mobileSidebarOpen}
              aria-label="Open learning history drawer"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <FiMenu /> Conversations ({conversations.length})
            </button>
            <Button
              variant="primary"
              size="xs"
              onClick={() => {
                setActiveSession(null);
                setMobileSidebarOpen(false);
              }}
            >
              <FiPlus className="mr-1" /> New
            </Button>
          </div>

          {/* Conversation History Sidebar */}
          <aside
            className={`${
              mobileSidebarOpen ? "block" : "hidden"
            } lg:block border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0e1118] p-3.5 space-y-3 overflow-y-auto max-h-[340px] lg:max-h-[760px]`}
          >
            <Button
              variant="primary"
              size="xs"
              className="w-full"
              onClick={() => {
                setActiveSession(null);
                setMobileSidebarOpen(false);
              }}
            >
              <FiPlus className="mr-1" /> New Learning Chat
            </Button>

            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1 block">
                Saved Sessions
              </span>
              {conversations.length === 0 ? (
                <p className="text-[11px] text-slate-500 px-1">
                  Your learning conversations appear here.
                </p>
              ) : (
                conversations.map((conv) => {
                  const active = activeSession?.sessionId === conv.sessionId;
                  return (
                    <button
                      key={conv.sessionId}
                      type="button"
                      onClick={() => handleOpenConversation(conv.sessionId)}
                      className={`w-full text-left rounded-xl px-3 py-2 transition cursor-pointer ${
                        active
                          ? "bg-violet-600/25 border border-violet-500/40 text-white"
                          : "hover:bg-[#141923] text-slate-300 border border-transparent"
                      }`}
                    >
                      <span className="text-xs font-bold block truncate">{conv.topic}</span>
                      <span className="text-[10px] text-slate-400">
                        {conv.level || "beginner"} · {conv.messageCount || 0} msgs
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Main Studio Thread & Composer */}
          <div className="flex flex-col min-w-0">
            {/* Studio Context Bar */}
            <div className="border-b border-slate-800 bg-[#0e1118] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-black text-slate-100 truncate">{studioTopic}</span>
                {activeSession?.level && (
                  <Badge tone="indigo" size="xs">
                    {activeSession.level}
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="outline"
                  size="xs"
                  className="!border-slate-700 !text-slate-200 hover:!bg-slate-800"
                  disabled={studioLoading || !activeSession}
                  onClick={() =>
                    handleAskStudio(`Create a visual diagram explaining ${studioTopic}`, {
                      mode: "diagram",
                    })
                  }
                >
                  <FiGitBranch className="mr-1" /> Visual Map
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  className="!border-violet-500/40 !text-violet-200 hover:!bg-violet-950/60"
                  onClick={() => handleStartActivity("quiz")}
                >
                  <FiZap className="mr-1" /> Quiz Me
                </Button>
              </div>
            </div>

            {studioError && (
              <div className="m-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between">
                <span>{studioError}</span>
                <button type="button" onClick={() => setStudioError("")} className="cursor-pointer">
                  <FiX />
                </button>
              </div>
            )}

            {/* Message Stream */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 max-h-[620px]">
              {studioMessages.length === 0 ? (
                <div className="max-w-2xl mx-auto py-8 text-center space-y-4">
                  <h3 className="text-lg font-black text-slate-100">
                    Start a Conversation in AI Learning Studio
                  </h3>
                  <p className="text-xs text-slate-400">
                    Ask a concise question for a direct answer, or request a full lesson with step-by-step code examples, diagrams, and interactive checkpoints.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {suggestedTopics.slice(0, 6).map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAskStudio(s.prompt, { newSession: true })}
                        className="px-3 py-1.5 rounded-xl border border-slate-700 bg-[#141923] hover:border-violet-400 text-xs text-slate-200 cursor-pointer"
                      >
                        {s.prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-5">
                  {studioMessages.map((msg, idx) => {
                    const isUser = msg.role === "user";
                    return (
                      <div key={idx} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                        {isUser ? (
                          <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#7659cf] text-white px-4 py-3 text-sm leading-relaxed">
                            {msg.content}
                          </div>
                        ) : (
                          <div className="w-full rounded-2xl border border-slate-800 bg-[#11151e] p-4 sm:p-5 space-y-2">
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-violet-300">
                              <span>AI Studio Tutor</span>
                              {msg.metadata?.responseType && (
                                <Badge tone="slate" size="xs">
                                  {msg.metadata.responseType}
                                </Badge>
                              )}
                            </div>
                            <DynamicLessonBlock
                              message={msg}
                              topic={studioTopic}
                              onFollowUp={(q) => handleAskStudio(q)}
                              onSaveToLibrary={(m) =>
                                handleSaveToLibrary({
                                  type: m.kind === "lesson" ? "lesson" : "explanation",
                                  title: `${studioTopic} — ${m.kind === "lesson" ? "Structured Lesson" : "Tutor Note"}`,
                                  content: m.content,
                                  diagramData: m.metadata?.diagram || null,
                                })
                              }
                              onSaveSnippet={({ code, language }) =>
                                handleSaveToLibrary({
                                  type: "snippet",
                                  title: `${studioTopic} (${language || "code"}) snippet`,
                                  content: code,
                                  codeLanguage: language,
                                })
                              }
                              onSaveVisual={(diag) =>
                                handleSaveToLibrary({
                                  type: "diagram",
                                  title: diag.title || `${studioTopic} Diagram`,
                                  content: diag.summary || "",
                                  diagramData: diag,
                                })
                              }
                              onRunActivity={(kind) => handleStartActivity(kind)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {studioLoading && (
                    <div className="rounded-xl border border-slate-800 bg-[#11151e] px-4 py-3 text-xs text-slate-400">
                      Thinking and structuring your explanation...
                    </div>
                  )}

                  {showActivityPanel && (
                    <LearningActivityPanel
                      key={activeActivity?.activityId || activeActivity?.activityType || "pending"}
                      sessionId={activeSession?.sessionId || null}
                      topic={studioTopic}
                      level={activeSession?.level || "beginner"}
                      initialActivity={activeActivity}
                      externalLoading={activityGenerating}
                      onCompleted={() => loadOverviewAndHistory()}
                      onPracticeBridge={(skill) => navigate(`/practice?skill=${encodeURIComponent(skill)}`)}
                      onClose={() => setShowActivityPanel(false)}
                    />
                  )}
                  <div ref={studioBottomRef} />
                </div>
              )}
            </div>

            {/* Bottom Studio Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskStudio(studioInput);
              }}
              className="border-t border-slate-800 bg-[#0e1118] p-3 sm:p-4 flex items-center gap-2.5"
            >
              <input
                type="text"
                aria-label="Ask a follow-up question in AI Learning Studio"
                value={studioInput}
                onChange={(e) => setStudioInput(e.target.value)}
                placeholder="Ask a follow-up, request a deeper example, or ask for a diagram..."
                className="flex-1 min-w-0 rounded-xl border border-slate-700 bg-[#141923] px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <Button variant="primary" size="sm" type="submit" disabled={!studioInput.trim() || studioLoading}>
                <FiSend className="mr-1" /> Send
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. PERSONAL DIGITAL LIBRARY                                       */}
      {/* ================================================================= */}
      {activeView === "library" && (
        <DigitalLibraryView
          onReopenTopicInStudio={(item) => {
            if (item.linkedSessionId) {
              handleOpenConversation(item.linkedSessionId);
            } else {
              handleAskStudio(`Continue learning ${item.title || item.topic}`, {
                newSession: true,
                topic: item.topic || item.title,
              });
            }
          }}
        />
      )}

      {/* ================================================================= */}
      {/* 4. VISUAL KNOWLEDGE EXPLORER & EXTERNAL RESOURCE DISCOVERY        */}
      {/* ================================================================= */}
      {activeView === "explore" && (
        <div className="space-y-5">
          <Card className="p-5 border-slate-800 bg-[#0e1118] space-y-4">
            <div>
              <h2 className="text-base font-black text-slate-100 flex items-center gap-2">
                <FiCompass className="text-violet-400" /> Visual Explorer & Verified Resource Discovery
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Generate concept maps, architecture flowcharts, and comparison matrices alongside verified official docs & repositories.
              </p>
            </div>

            <form onSubmit={handleExploreSubmit} className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2.5">
              <input
                type="text"
                aria-label="Topic for visual diagram and resource discovery"
                value={exploreQuery}
                onChange={(e) => setExploreQuery(e.target.value)}
                placeholder="Enter any topic (e.g. Database Indexing, Transformer Architecture, RAG)..."
                className="rounded-xl border border-slate-700 bg-[#141923] px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500"
              />
              <select
                aria-label="Select visual diagram type"
                value={exploreDiagramType}
                onChange={(e) => setExploreDiagramType(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#141923] px-3 py-2.5 text-xs text-slate-200"
              >
                <option value="concept_map">Concept Map</option>
                <option value="mind_map">Mind Map</option>
                <option value="architecture">Architecture Diagram</option>
                <option value="flowchart">Process Flowchart</option>
                <option value="sequence">Sequence Diagram</option>
                <option value="comparison">Comparison Visualization</option>
              </select>
              <Button variant="primary" size="sm" type="submit" disabled={!exploreQuery.trim() || exploreLoading}>
                {exploreLoading ? "Exploring..." : "Explore Topic"}
              </Button>
            </form>
          </Card>

          {exploreDiagram && (
            <VisualKnowledgeExplorer
              diagram={exploreDiagram}
              loading={exploreLoading}
              onChangeType={(newType) => {
                setExploreDiagramType(newType);
                handleExploreSubmit(null, newType);
              }}
              onSelectNodeTopic={(nodeLabel) =>
                handleAskStudio(`Explain ${nodeLabel} in ${exploreQuery}`, { newSession: true, topic: exploreQuery })
              }
              onSaveDiagram={(diag) =>
                handleSaveToLibrary({
                  type: "diagram",
                  title: diag.title || `${exploreQuery} Visual`,
                  topic: exploreQuery,
                  content: diag.summary || "",
                  diagramData: diag,
                })
              }
            />
          )}

          {exploreResources.length > 0 && (
            <Card className="p-5 border-slate-800 bg-[#0e1118] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-black text-slate-100 flex items-center gap-2">
                  <FiGlobe className="text-sky-400" /> Verified External Learning Resources
                </h3>
                {exploreLiveMsg && <span className="text-[11px] text-slate-400">{exploreLiveMsg}</span>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {exploreResources.map((res, idx) => {
                  const safeHref = getSafeExternalUrl(res.url);
                  return safeHref ? (
                    <div
                      key={`${safeHref}-${idx}`}
                      className="rounded-xl border border-slate-800 bg-[#141923] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone="indigo" size="xs">
                            {res.type}
                          </Badge>
                          <span className="text-[10px] font-semibold text-sky-300">
                            {res.provider} · {res.sourceKind === "external_live" ? "Live Search" : "Official Source"}
                          </span>
                        </div>
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-slate-100 hover:text-violet-300 mt-1.5 inline-flex items-center gap-1"
                        >
                          {res.title} <FiExternalLink />
                        </a>
                        {res.description && (
                          <p className="text-[11px] text-slate-400 mt-1">{res.description}</p>
                        )}
                      </div>
                      <Button
                        variant="outline"
                        size="xs"
                        className="!border-slate-700 !text-slate-200 hover:!bg-slate-800 w-fit"
                        onClick={() =>
                          learningHubService
                            .saveToLibrary({
                              type: res.type === "youtube" ? "youtube" : "documentation",
                              title: res.title,
                              topic: exploreQuery || "general",
                              summary: res.description,
                              content: res.description,
                              externalUrl: safeHref,
                              provider: res.provider,
                              sourceKind: "external_verified",
                            })
                            .then(() => showToast(`Saved "${res.title}" to Digital Library`))
                        }
                      >
                        <FiStar className="mr-1" /> Save Reference
                      </Button>
                    </div>
                  ) : null;
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* 5. YOUTUBE LEARNING AGENT                                         */}
      {/* ================================================================= */}
      {activeView === "youtube" && (
        <YouTubeLearningPanel
          initialUrl={pendingYoutubeUrl}
          onSavedToLibrary={() => showToast("YouTube study notes saved to Digital Library")}
        />
      )}

      {/* ================================================================= */}
      {/* 6. QUESTION BANK (PRESERVED ?tab=question-bank INTEGRATION)       */}
      {/* ================================================================= */}
      {activeView === "question-bank" && <QuestionBankHub />}
    </div>
  );
}

export default LearningHubPage;
