import { useNavigate } from "react-router-dom";
import {
  FiBookOpen,
  FiCode,
  FiAward,
  FiMessageSquare,
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiTrendingUp,
} from "react-icons/fi";
import { Card, Badge, Button } from "../ui/DesignSystem";

export function LearningPracticeCard({
  learning,
  practice,
  interview,
  communication,
  codingScore,
}) {
  const navigate = useNavigate();

  const progress = learning?.progress ?? 0;
  const currentFocus = learning?.currentFocus || null;
  const masteredSkills = learning?.masteredSkills ?? 0;
  const totalHours = learning?.totalLearningHours ?? 0;

  const practiceScore = typeof practice?.score === "number" ? practice.score : null;
  const practiceSessions = practice?.totalSessions ?? 0;

  const interviewScore = typeof interview?.recentScore === "number"
    ? interview.recentScore
    : (typeof interview?.averageScore === "number" ? interview.averageScore : null);
  const interviewSessions = interview?.totalSessions ?? 0;

  const commScore = typeof communication?.fluency === "number"
    ? communication.fluency
    : (typeof communication?.recentScore === "number" ? communication.recentScore : null);
  const commSessions = communication?.totalSessions ?? 0;

  const coding = typeof codingScore === "number" ? codingScore : null;

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 text-sm font-bold">
            <FiBookOpen />
          </span>
          <div>
            <h3 className="text-base font-black text-slate-900 leading-tight">
              Learning & Multi-Agent Practice
            </h3>
            <p className="text-xs text-slate-500">
              Personalized skill drills, algorithm tests, and AI mock evaluations
            </p>
          </div>
        </div>

        <Button
          size="xs"
          variant="outline"
          onClick={() => navigate("/learning")}
        >
          <span>Learning Hub</span>
          <FiArrowRight className="ml-1" />
        </Button>
      </div>

      {/* Top Banner: Active Learning Progress */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50/70 to-purple-50/50 border border-indigo-100 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">
              {currentFocus ? `Active Focus: ${currentFocus}` : "Skill Roadmap Progression"}
            </span>
            {currentFocus && (
              <Badge tone="indigo" size="xs">
                In Progress
              </Badge>
            )}
          </div>
          <span className="font-black text-indigo-700">{progress}% Complete</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-indigo-100/70 h-2 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 rounded-full transition-all duration-500"
            style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
          />
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-0.5">
          <span className="flex items-center gap-1 font-semibold text-slate-700">
            <FiCheckCircle className="text-emerald-500" />
            {masteredSkills} Skills Mastered
          </span>
          {totalHours > 0 && (
            <span className="flex items-center gap-1">
              <FiClock className="text-slate-400" />
              {totalHours} Hours Logged
            </span>
          )}
          <span className="flex items-center gap-1 ml-auto text-indigo-600 font-semibold cursor-pointer" onClick={() => navigate("/learning")}>
            <span>View Roadmap</span>
            <FiArrowRight className="text-[10px]" />
          </span>
        </div>
      </div>

      {/* 4 Practice Modules Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Module 1: Skill Practice */}
        <div
          onClick={() => navigate("/practice")}
          className="p-3.5 rounded-xl border border-slate-200/80 hover:border-purple-300 bg-slate-50/60 hover:bg-purple-50/30 transition-all cursor-pointer flex flex-col justify-between space-y-2 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FiTrendingUp className="text-purple-600 shrink-0" />
              <span>Skill Drills</span>
            </div>
            <FiArrowRight className="text-slate-400 group-hover:text-purple-600 text-xs transition-colors" />
          </div>

          <div>
            <div className="text-lg font-black text-slate-900">
              {practiceScore !== null ? `${practiceScore}%` : "Not Assessed"}
            </div>
            <p className="text-[10px] text-slate-400">
              {practiceSessions > 0 ? `${practiceSessions} sessions completed` : "Start quick test"}
            </p>
          </div>
        </div>

        {/* Module 2: Coding Challenges */}
        <div
          onClick={() => navigate("/coding")}
          className="p-3.5 rounded-xl border border-slate-200/80 hover:border-blue-300 bg-slate-50/60 hover:bg-blue-50/30 transition-all cursor-pointer flex flex-col justify-between space-y-2 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FiCode className="text-blue-600 shrink-0" />
              <span>Coding Arena</span>
            </div>
            <FiArrowRight className="text-slate-400 group-hover:text-blue-600 text-xs transition-colors" />
          </div>

          <div>
            <div className="text-lg font-black text-slate-900">
              {coding !== null ? `${coding}%` : "Pending"}
            </div>
            <p className="text-[10px] text-slate-400">
              {coding !== null ? "LeetCode & sandbox score" : "Solve coding problem"}
            </p>
          </div>
        </div>

        {/* Module 3: Mock Interview */}
        <div
          onClick={() => navigate("/interview-prep")}
          className="p-3.5 rounded-xl border border-slate-200/80 hover:border-emerald-300 bg-slate-50/60 hover:bg-emerald-50/30 transition-all cursor-pointer flex flex-col justify-between space-y-2 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FiAward className="text-emerald-600 shrink-0" />
              <span>Interview Prep</span>
            </div>
            <FiArrowRight className="text-slate-400 group-hover:text-emerald-600 text-xs transition-colors" />
          </div>

          <div>
            <div className="text-lg font-black text-slate-900">
              {interviewScore !== null ? `${interviewScore}%` : "Not Assessed"}
            </div>
            <p className="text-[10px] text-slate-400">
              {interviewSessions > 0 ? `${interviewSessions} mock drills` : "Simulate interview"}
            </p>
          </div>
        </div>

        {/* Module 4: Communication Fluency */}
        <div
          onClick={() => navigate("/communication")}
          className="p-3.5 rounded-xl border border-slate-200/80 hover:border-cyan-300 bg-slate-50/60 hover:bg-cyan-50/30 transition-all cursor-pointer flex flex-col justify-between space-y-2 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FiMessageSquare className="text-cyan-600 shrink-0" />
              <span>Speech Coach</span>
            </div>
            <FiArrowRight className="text-slate-400 group-hover:text-cyan-600 text-xs transition-colors" />
          </div>

          <div>
            <div className="text-lg font-black text-slate-900">
              {commScore !== null ? `${commScore}%` : "Not Assessed"}
            </div>
            <p className="text-[10px] text-slate-400">
              {commSessions > 0 ? `${commSessions} voice evaluations` : "Record speech check"}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default LearningPracticeCard;

