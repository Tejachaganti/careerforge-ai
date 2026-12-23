import { useNavigate } from "react-router-dom";
import { Badge, ProgressRing } from "../ui/DesignSystem";
import { FiArrowRight, FiZap, FiTarget, FiCompass, FiMessageSquare } from "react-icons/fi";

export function CareerStatusHero({ snapshot, firstName, onAskAssistant }) {
  const navigate = useNavigate();

  const readiness = snapshot?.readiness || {};
  const readinessScore = readiness.score;
  const isCalibrating = readinessScore === null || readiness.status === "insufficient_data";

  const targetRole = snapshot?.targetRole;
  const targetRoleSource = snapshot?.targetRoleSource;
  const careerGoal = snapshot?.careerGoal || targetRole || "Career Growth";

  const lifecycle = snapshot?.lifecycle || { currentStage: "assess" };
  const currentStageName = (lifecycle.currentStage || "assess").toUpperCase();

  const nextBestAction = snapshot?.nextBestAction;

  const getReadinessTone = (score) => {
    if (score == null) return "slate";
    if (score >= 80) return "emerald";
    if (score >= 65) return "indigo";
    if (score >= 45) return "amber";
    return "rose";
  };

  const readinessTone = getReadinessTone(readinessScore);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#0B0F19] text-white p-6 md:p-8 border border-slate-800/90 shadow-xl">
      {/* Background ambient radial gradients */}
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left: User identity & career stage */}
        <div className="space-y-3 max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-400 bg-blue-950/60 border border-blue-800/60 px-2.5 py-0.5 rounded-full">
              CAREER COMMAND CENTER
            </span>
            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1 bg-slate-800/60 px-2.5 py-0.5 rounded-full border border-slate-700/50">
              <FiCompass className="text-indigo-400" /> Stage: {currentStageName}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
            Welcome Back, {firstName} 🚀
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {targetRole ? (
              <>
                Targeting <strong className="text-white font-bold">{targetRole}</strong>. Here is your real-time career readiness, active workflow state, and next highest-impact move.
              </>
            ) : (
              "Track your career progress, verify readiness scores, and orchestrate autonomous job actions from one unified command center."
            )}
          </p>

          {/* Goal & Source Tags */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-slate-400 text-[11px]">Primary Goal:</span>
            <span className="text-white font-bold text-[11px] bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700/80 flex items-center gap-1.5">
              <FiTarget className="text-purple-400" /> {careerGoal}
            </span>
            {targetRoleSource && (
              <Badge tone="indigo" size="xs">
                {targetRoleSource.replace("_", " ")}
              </Badge>
            )}
          </div>
        </div>

        {/* Right: Readiness Score Dial & Next Best Action Box */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5 bg-slate-900/80 border border-slate-800 p-4 sm:p-5 rounded-2xl backdrop-blur-xs">
          {/* Circular Score Gauge */}
          <div className="flex flex-col items-center justify-center shrink-0 min-w-[110px] text-center border-b sm:border-b-0 sm:border-r border-slate-800 pb-3 sm:pb-0 sm:pr-5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Readiness Score
            </span>
            <ProgressRing
              value={isCalibrating ? 0 : readinessScore}
              size={76}
              strokeWidth={8}
              color={readinessTone}
            />
            <span className="mt-1.5 text-[10px] font-bold text-slate-300">
              {isCalibrating ? "Calibrating" : `${readinessScore}% Match`}
            </span>
          </div>

          {/* Next Action Priority Box */}
          <div className="space-y-2.5 max-w-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1">
                <FiZap className="text-amber-400" /> Next Best Action
              </span>
              <Badge tone="purple" size="xs">
                {nextBestAction?.priority?.toUpperCase() || "HIGH IMPACT"}
              </Badge>
            </div>

            <p className="text-xs font-bold text-white line-clamp-1">
              {nextBestAction?.title || "Continue Your Career Development Plan"}
            </p>
            <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
              {nextBestAction?.reason || "Execute calibrated drills and review verified job matches to advance your pipeline."}
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => navigate(nextBestAction?.route || "/career-roadmap")}
                className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span>{nextBestAction?.action ? nextBestAction.action.slice(0, 24) : "Take Action"}</span>
                <FiArrowRight />
              </button>

              <button
                onClick={() => {
                  if (onAskAssistant) onAskAssistant();
                  else navigate("/ai-assistant");
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-lg text-xs transition border border-slate-700 flex items-center gap-1 cursor-pointer"
                title="Ask CareerForge Assistant"
              >
                <FiMessageSquare className="text-indigo-400" />
                <span>Ask AI</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
