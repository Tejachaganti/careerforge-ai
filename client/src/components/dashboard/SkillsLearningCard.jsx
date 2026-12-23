import { useNavigate } from "react-router-dom";
import { Card, Badge, Button, ProgressBar } from "../ui/DesignSystem";
import {
  FiBookOpen,
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiAward,
  FiPlayCircle,
} from "react-icons/fi";

export function SkillsLearningCard({ learning = {}, skillGap = {} }) {
  const navigate = useNavigate();

  const progress = learning.progress ?? 0;
  const currentFocus = learning.currentFocus || skillGap.topGaps?.[0]?.skill || null;
  const topGaps = skillGap.topGaps || [];
  const completedSkills = learning.completedSkills ?? 0;
  const masteredSkills = learning.masteredSkills ?? 0;
  const totalSkills = learning.totalSkills ?? (completedSkills + topGaps.length);
  const learningHours = learning.totalLearningHours ?? 0;

  const getPriorityTone = (priority = "") => {
    switch (String(priority).toLowerCase()) {
      case "critical":
      case "high":
        return "rose";
      case "medium":
        return "amber";
      case "low":
      default:
        return "slate";
    }
  };

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 font-bold">
            <FiBookOpen className="text-lg" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Skills & Learning Pathway</h3>
            <p className="text-xs text-slate-500">
              Curated roadmap progression and high-priority skill acquisition
            </p>
          </div>
        </div>

        <Badge
          tone={progress > 0 ? "indigo" : topGaps.length > 0 ? "amber" : "slate"}
          size="xs"
        >
          {progress > 0 ? `${progress}% Completed` : topGaps.length > 0 ? "Roadmap Active" : "Not Started"}
        </Badge>
      </div>

      {/* Progress & Stats overview */}
      <div className="space-y-2 bg-slate-50/70 p-4 rounded-xl border border-slate-200/60">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Syllabus Completion</span>
          <span className="font-extrabold text-indigo-600">{progress}%</span>
        </div>
        <ProgressBar progress={progress} tone="indigo" size="sm" />

        <div className="grid grid-cols-3 gap-2 pt-2 text-center">
          <div className="rounded-lg bg-white p-2 border border-slate-200/60 shadow-2xs">
            <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-800">
              <FiCheckCircle className="text-emerald-500 text-xs" />
              <span>{completedSkills}</span>
              {totalSkills > 0 && <span className="text-slate-400 font-normal">/{totalSkills}</span>}
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Completed</p>
          </div>

          <div className="rounded-lg bg-white p-2 border border-slate-200/60 shadow-2xs">
            <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-800">
              <FiAward className="text-amber-500 text-xs" />
              <span>{masteredSkills}</span>
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Mastered</p>
          </div>

          <div className="rounded-lg bg-white p-2 border border-slate-200/60 shadow-2xs">
            <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-800">
              <FiClock className="text-blue-500 text-xs" />
              <span>{learningHours > 0 ? `${learningHours}h` : "--"}</span>
            </div>
            <p className="text-[10px] text-slate-400 font-semibold">Time Invested</p>
          </div>
        </div>
      </div>

      {/* Current Focus Highlight */}
      {currentFocus && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-100">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                CURRENT FOCUS
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse" />
            </div>
            <p className="text-xs font-bold text-slate-900">
              Mastering <span className="text-indigo-900 underline decoration-indigo-300">{currentFocus}</span>
            </p>
          </div>

          <Button
            variant="primary"
            size="xs"
            onClick={() => navigate(`/learning?skill=${encodeURIComponent(currentFocus)}`)}
            className="shrink-0 gap-1.5"
          >
            <FiPlayCircle className="text-xs" />
            <span>Continue Learning</span>
          </Button>
        </div>
      )}

      {/* Top Priority Gaps List */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
          Target Skill Gaps to Close
        </span>

        {topGaps.length > 0 ? (
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {topGaps.slice(0, 4).map((gap, index) => (
              <div
                key={gap.skill || index}
                className="p-2.5 rounded-lg border border-slate-200/70 bg-white hover:border-indigo-200 transition-colors flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 truncate">{gap.skill}</span>
                    <Badge tone={getPriorityTone(gap.priority)} size="xs">
                      {String(gap.priority || "gap").toUpperCase()}
                    </Badge>
                  </div>
                  {gap.reason && (
                    <p className="text-[11px] text-slate-500 truncate">{gap.reason}</p>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => navigate(`/learning?skill=${encodeURIComponent(gap.skill)}`)}
                  className="shrink-0 text-[11px] py-1 px-2"
                >
                  Start
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic py-2 text-center bg-slate-50 rounded-lg">
            No priority skill gaps detected. You are aligned with your configured goals!
          </p>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
        <button
          onClick={() => navigate("/career-roadmap")}
          className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
        >
          View Full Roadmap
        </button>

        <button
          onClick={() => navigate("/learning")}
          className="text-indigo-600 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
        >
          <span>All Courses & Videos</span>
          <FiArrowRight className="text-xs" />
        </button>
      </div>
    </Card>
  );
}

export default SkillsLearningCard;

