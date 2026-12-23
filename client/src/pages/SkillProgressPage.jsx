import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
  Card,
  Badge,
  Button,
  StatCard,
  Skeleton,
} from "../components/ui/DesignSystem";
import {
  FiAward,
  FiCode,
  FiCheckCircle,
  FiBookOpen,
  FiArrowRight,
  FiTarget,
} from "react-icons/fi";

export function SkillProgressPage() {
  const navigate = useNavigate();
  const [unifiedData, setUnifiedData] = useState(null);
  const [learningContext, setLearningContext] = useState(null);
  const [practiceStats, setPracticeStats] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);

        // 1. Fetch unified skill progress source of truth first
        let unified = null;
        try {
          const res = await api.get("/skills/progress");
          if (res.data?.success && res.data?.data) {
            unified = res.data.data;
          }
        } catch {
          // Continue to the profile-based fallback when unified progress is unavailable.
        }

        if (unified) {
          setUnifiedData(unified);
          if (unified.practiceStats) setPracticeStats(unified.practiceStats);
          if (unified.profile) setProfile(unified.profile);
          setLearningContext({
            learningPlan: unified.milestones || [],
            progress: {
              completedSkills: unified.summary?.completedMilestones || 0,
              totalSkills: unified.summary?.totalMilestones || 0,
              overallProgress: unified.summary?.overallProgress || 0,
              skills: unified.skills || [],
            },
          });
        } else {
          // Fallback to individual endpoints
          const [learnRes, pracRes, profRes] = await Promise.allSettled([
            api.get("/learning-agent/context"),
            api.get("/practice/performance"),
            api.get("/profile"),
          ]);

          if (learnRes.status === "fulfilled" && learnRes.value.data) {
            const lData = learnRes.value.data.data || learnRes.value.data;
            setLearningContext(lData);
          }
          if (pracRes.status === "fulfilled" && pracRes.value.data) {
            setPracticeStats(pracRes.value.data);
          }
          if (profRes.status === "fulfilled" && profRes.value.data) {
            setProfile(profRes.value.data);
          }
        }
      } catch (err) {
        console.warn("Skill progress data fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-1/3 rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  // Normalize profile skills safely whether string or array
  const rawProfileSkills = Array.isArray(profile?.skills)
    ? profile.skills
    : typeof profile?.skills === "string"
    ? profile.skills.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const progressSkillsList =
    unifiedData?.skills || learningContext?.progress?.skills || [];

  // Build a lookup map of progress by normalized skill name
  const skillEvidenceMap = {};
  for (const item of progressSkillsList) {
    if (item?.skill) {
      skillEvidenceMap[String(item.skill).toLowerCase().trim()] = item;
    }
    if (item?.displayName) {
      skillEvidenceMap[String(item.displayName).toLowerCase().trim()] = item;
    }
  }

  // Combined verified competencies list (profile skills + any tracked progress skills)
  const competenciesSet = new Set();
  const verifiedSkills = [];

  // 1. Add profile skills first
  for (const s of rawProfileSkills) {
    const name = typeof s === "string" ? s : (s.displayName || s.skill || s.name || "");
    const clean = name.trim();
    if (clean && !competenciesSet.has(clean.toLowerCase())) {
      competenciesSet.add(clean.toLowerCase());
      const evidence = skillEvidenceMap[clean.toLowerCase()];
      verifiedSkills.push({
        name: clean,
        displayName: evidence?.displayName || clean,
        masteryScore: evidence?.masteryScore ?? evidence?.progress ?? 0,
        progress: evidence?.progress ?? 0,
        practiceCompleted: evidence?.practiceCompleted ?? 0,
        practiceScore: evidence?.practiceScore ?? null,
        quizScore: evidence?.quizScore ?? null,
        status: evidence?.status || "not_started",
      });
    }
  }

  // 2. Also include any progress skills from DB not yet in profile
  for (const item of progressSkillsList) {
    const name = item.displayName || item.skill;
    const clean = String(name || "").trim();
    if (clean && !competenciesSet.has(clean.toLowerCase())) {
      competenciesSet.add(clean.toLowerCase());
      verifiedSkills.push({
        name: clean,
        displayName: item.displayName || clean,
        masteryScore: item.masteryScore ?? item.progress ?? 0,
        progress: item.progress ?? 0,
        practiceCompleted: item.practiceCompleted ?? 0,
        practiceScore: item.practiceScore ?? null,
        quizScore: item.quizScore ?? null,
        status: item.status || "not_started",
      });
    }
  }

  const milestones = learningContext?.learningPlan || unifiedData?.milestones || [];
  const totalMilestones = milestones.length;
  const completedMilestones =
    learningContext?.progress?.completedSkills ??
    unifiedData?.summary?.completedMilestones ??
    0;
  const milestonePct =
    totalMilestones > 0
      ? Math.round((completedMilestones / totalMilestones) * 100)
      : 0;

  const quizAccuracy =
    practiceStats?.accuracy ??
    practiceStats?.details?.overall?.accuracy ??
    null;
  const quizSessions =
    practiceStats?.sessions ??
    practiceStats?.totalSessions ??
    practiceStats?.attempts ??
    0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-0.5">
          <span className="text-xs font-black uppercase tracking-wider text-indigo-600">
            COMPETENCY INTELLIGENCE
          </span>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
            Skill Progress & Mastery
          </h1>
          <p className="text-xs md:text-sm text-slate-500">
            Evidence-based mastery tracking, milestone progression, and targeted competency reinforcement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => navigate("/practice")}>
            <FiCheckCircle className="mr-1.5" /> Practice Quizzes
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/coding")}>
            <FiCode className="mr-1.5" /> Coding Practice
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={FiAward}
          color="blue"
          title="Verified Skills"
          value={verifiedSkills.length}
          subtitle="Recorded in active profile"
          onClick={() => navigate("/profile-analyzer")}
        />

        <StatCard
          icon={FiBookOpen}
          color="purple"
          title="Plan Completion"
          value={`${milestonePct}%`}
          progress={milestonePct}
          subtitle={`${completedMilestones} of ${totalMilestones} milestones`}
          onClick={() => navigate("/learning")}
        />

        <StatCard
          icon={FiCheckCircle}
          color="emerald"
          title="Quiz Accuracy"
          value={quizAccuracy !== null ? `${quizAccuracy}%` : "Calibrating"}
          progress={quizAccuracy}
          subtitle={`${quizSessions} verified quiz sessions`}
          onClick={() => navigate("/practice")}
        />

        <StatCard
          icon={FiCode}
          color="amber"
          title="Practice Velocity"
          value={quizSessions}
          subtitle="Total verified drill sessions"
          badgeText="Active"
          badgeTone="amber"
          onClick={() => navigate("/practice")}
        />
      </div>

      {/* Verified Skills Grid */}
      <Card variant="default" className="p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <FiCheckCircle className="text-emerald-600" /> Active Verified Competencies
            </h3>
            <p className="text-xs text-slate-500">
              Skills mapped to your current target role benchmark.
            </p>
          </div>
          <Badge tone="emerald" size="xs">
            {verifiedSkills.length} Skills
          </Badge>
        </div>

        {verifiedSkills.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {verifiedSkills.map((skill, idx) => {
              const skillName = skill.displayName || skill.name || skill;
              const mastery = Math.min(100, Math.max(0, Number(skill.masteryScore || 0)));
              const drills = Number(skill.practiceCompleted || 0);
              const status = skill.status || "not_started";
              const badgeTone =
                status === "mastered"
                  ? "emerald"
                  : status === "completed"
                  ? "emerald"
                  : status === "practicing"
                  ? "indigo"
                  : status === "in_progress"
                  ? "blue"
                  : "slate";
              const badgeLabel =
                status === "mastered"
                  ? "Mastered"
                  : status === "completed"
                  ? "Completed"
                  : status === "practicing"
                  ? "Practicing"
                  : status === "in_progress"
                  ? "In Progress"
                  : "Verified";

              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-indigo-300 transition space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 truncate mr-2">{skillName}</span>
                    <Badge tone={badgeTone} size="xs">{badgeLabel}</Badge>
                  </div>
                  <div className="w-full bg-slate-200/80 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${mastery}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>
                      {mastery > 0
                        ? `${mastery}% Mastery • ${drills} drill${drills === 1 ? "" : "s"}`
                        : drills > 0
                        ? `${drills} drill${drills === 1 ? "" : "s"} completed`
                        : "Profile Assessment"}
                    </span>
                    <button
                      onClick={() => navigate(`/practice?skill=${encodeURIComponent(skillName)}`)}
                      className="text-indigo-600 hover:text-indigo-700 font-bold cursor-pointer"
                    >
                      Drill Skill →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400">
            No skills recorded yet. Complete onboarding or add skills in Profile Analyzer.
          </div>
        )}
      </Card>

      {/* Structured Milestones */}
      <Card variant="default" className="p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <FiTarget className="text-indigo-600" /> Learning Plan Progression
            </h3>
            <p className="text-xs text-slate-500">
              Curated roadmap milestones generated for your target role.
            </p>
          </div>
          <Button variant="secondary" size="xs" onClick={() => navigate("/learning")}>
            Full Learning Hub <FiArrowRight className="ml-1" />
          </Button>
        </div>

        {milestones.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {milestones.map((m, idx) => {
              const mSkillName = (m.skill || m.title || "").toLowerCase().trim();
              const matchedEvidence = skillEvidenceMap[mSkillName];
              const isCompleted =
                Boolean(m.completed) ||
                m.status === "completed" ||
                m.status === "mastered" ||
                Boolean(
                  matchedEvidence &&
                    (matchedEvidence.status === "completed" ||
                      matchedEvidence.status === "mastered" ||
                      matchedEvidence.progress >= 100)
                ) ||
                idx < completedMilestones;

              return (
                <div key={idx} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      isCompleted
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}>
                      {isCompleted ? "✓" : idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {m.skill || m.title || `Milestone ${idx + 1}`}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {m.description || m.focus || "Core competency reinforcement"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={isCompleted ? "emerald" : "indigo"} size="xs">
                      {isCompleted ? "Completed" : "In Progress"}
                    </Badge>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => navigate(`/learning?skill=${encodeURIComponent(m.skill || "")}`)}
                    >
                      Study
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400">
            No active learning plan found. Initialize your roadmap in Career Roadmap to populate milestones.
          </div>
        )}
      </Card>
    </div>
  );
}

export default SkillProgressPage;
